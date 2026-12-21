-- Magic of Reading: organizations, the MOR super admin, assessments, tutor schedules,
-- home-reader recordings and parent sign-off.
-- Run AFTER schema.sql, roles.sql and invites.sql, in the Supabase SQL Editor. Safe to run again.
-- If you ever re-run roles.sql or invites.sql, run this file again afterwards.
-- At the very bottom, put your own email in the make_super line before running.

-- ============ Organizations ============
create table if not exists public.orgs (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 80),
  is_default  boolean not null default false,   -- new sign-ups without an invite or tutor code land here
  created_at  timestamptz not null default now()
);
create unique index if not exists orgs_one_default on public.orgs (is_default) where is_default;

alter table public.profiles add column if not exists org_id   uuid references public.orgs(id) on delete set null;
alter table public.profiles add column if not exists is_super boolean not null default false;
alter table public.kids     add column if not exists org_id   uuid references public.orgs(id) on delete set null;
alter table public.kids     add column if not exists grade    text check (grade is null or grade in ('PK','K','1','2','3','4','5','6','7','8','9+'));
alter table public.logins   add column if not exists org_id   uuid references public.orgs(id) on delete set null;
alter table public.messages add column if not exists org_id   uuid references public.orgs(id) on delete set null;
alter table public.invites  add column if not exists org_id   uuid references public.orgs(id) on delete cascade;
create index if not exists profiles_org_idx on public.profiles(org_id);
create index if not exists kids_org_idx on public.kids(org_id);
create index if not exists logins_org_idx on public.logins(org_id, at desc);

-- today's people and students become the first organization
insert into public.orgs(name, is_default)
select 'Dyslexia Center of Utah', true where not exists (select 1 from public.orgs);
-- the Dyslexia Center of Utah locations (added only if missing; rename them in the app)
insert into public.orgs(name) select n from unnest(array['DCU AF','DCU SJ','DCU SV','DCU LH','DCU WX']) as n
  where not exists (select 1 from public.orgs o where o.name = n);
update public.profiles set org_id = (select id from public.orgs where is_default) where org_id is null;
update public.kids k set org_id = p.org_id from public.profiles p where p.id = k.owner and k.org_id is null;
update public.logins l set org_id = p.org_id from public.profiles p where p.id = l.user_id and l.org_id is null;
update public.messages m set org_id = p.org_id from public.profiles p where p.id = m.from_user and m.org_id is null;
update public.invites i set org_id = p.org_id from public.profiles p where p.id = i.created_by and i.org_id is null;

-- ============ Helpers ============
create or replace function public.my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.profiles where id = auth.uid() $$;
create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super from public.profiles where id = auth.uid()), false) $$;
-- "admin" now means: the super admin, or an admin of an organization
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super or role = 'admin' from public.profiles where id = auth.uid()), false) $$;
-- may the signed-in person administer this organization?
create or replace function public.admin_of(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super or (role = 'admin' and org_id is not distinct from o) from public.profiles where id = auth.uid()), false) $$;
create or replace function public.org_of(person uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.profiles where id = person $$;
create or replace function public.kid_org(k uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.kids where id = k $$;

-- new sign-ups join the default organization (an invite or a tutor code can move them)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, display_name, org_id)
  values (new.id, new.email, split_part(new.email, '@', 1), (select id from public.orgs where is_default limit 1))
  on conflict (id) do nothing;
  return new;
end $$;

-- roles, codes, organization and super flag are protected
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare trusted boolean := auth.uid() is null or current_setting('mor.invite', true) = 'on'
                           or public.admin_of(case when tg_op = 'UPDATE' then old.org_id else new.org_id end);
        superok boolean := auth.uid() is null or public.is_super() or current_setting('mor.invite', true) = 'on';
begin
  if tg_op = 'UPDATE' and new.role is distinct from old.role and not trusted then
    raise exception 'Only an admin can change roles.';
  end if;
  if tg_op = 'UPDATE' and new.tutor_code is distinct from old.tutor_code and not trusted then new.tutor_code := old.tutor_code; end if;
  if tg_op = 'UPDATE' and new.org_id is distinct from old.org_id and not superok then new.org_id := old.org_id; end if;
  if tg_op = 'UPDATE' and new.is_super is distinct from old.is_super and not (auth.uid() is null or public.is_super()) then new.is_super := old.is_super; end if;
  if tg_op = 'INSERT' and auth.uid() is not null and not public.is_super() then new.is_super := false; end if;
  if new.role = 'tutor' and new.tutor_code is null then new.tutor_code := public.new_tutor_code(); end if;
  if tg_op = 'UPDATE' and new.email is distinct from old.email then new.email := old.email; end if;
  return new;
end $$;

-- a child belongs to its parent's organization; the tutor link and organization change only through functions
create or replace function public.kids_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('mor.trusted', true) = 'on' or auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.tutor_id := null;
    new.org_id := (select org_id from public.profiles where id = new.owner);
  else
    if new.tutor_id is distinct from old.tutor_id then raise exception 'Use a tutor code to connect a tutor.'; end if;
    new.org_id := old.org_id;
  end if;
  return new;
end $$;
drop trigger if exists kids_guard on public.kids;
create trigger kids_guard before insert or update on public.kids
  for each row execute function public.kids_guard();

-- logins and messages remember the organization they happened in
create or replace function public.stamp_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'logins' then new.org_id := (select org_id from public.profiles where id = new.user_id);
  elsif tg_table_name = 'messages' then new.org_id := (select org_id from public.profiles where id = new.from_user);
  end if;
  return new;
end $$;
drop trigger if exists logins_org on public.logins;
create trigger logins_org before insert on public.logins for each row execute function public.stamp_org();
drop trigger if exists messages_org on public.messages;
create trigger messages_org before insert on public.messages for each row execute function public.stamp_org();

-- ============ Re-scope the existing rules to organizations ============
create or replace function public.can_see_kid(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and (owner = auth.uid() or tutor_id = auth.uid() or public.admin_of(org_id))) $$;

drop policy if exists "kids: owner, tutor or admin reads" on public.kids;
create policy "kids: owner, tutor or admin reads" on public.kids for select to authenticated
  using (owner = auth.uid() or tutor_id = auth.uid() or public.admin_of(org_id));
drop policy if exists "kids: owner or admin deletes" on public.kids;
create policy "kids: owner or admin deletes" on public.kids for delete to authenticated
  using (owner = auth.uid() or public.admin_of(org_id));

-- a tutor code connects the child to that tutor; a family joins the tutor's organization
create or replace function public.link_tutor(kid uuid, code text) returns text
language plpgsql security definer set search_path = public as $$
declare t public.profiles; me public.profiles;
begin
  if not exists (select 1 from public.kids where id = kid and owner = auth.uid()) then raise exception 'Not your child.'; end if;
  select * into t from public.profiles where tutor_code = upper(trim(code)) and role = 'tutor';
  if t.id is null then raise exception 'No tutor has that code.'; end if;
  select * into me from public.profiles where id = auth.uid();
  perform set_config('mor.trusted', 'on', true);
  if t.org_id is distinct from me.org_id then
    if me.role <> 'parent' then raise exception 'That tutor is in another organization.'; end if;
    perform set_config('mor.invite', 'on', true);
    update public.profiles set org_id = t.org_id where id = me.id;
    update public.kids set org_id = t.org_id, tutor_id = null where owner = me.id and id <> kid;
    perform set_config('mor.invite', 'off', true);
  end if;
  update public.kids set tutor_id = t.id, org_id = t.org_id where id = kid;
  perform set_config('mor.trusted', 'off', true);
  return coalesce(t.display_name, 'your tutor');
end $$;
create or replace function public.unlink_tutor(kid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.kids where id = kid and (owner = auth.uid() or public.admin_of(org_id))) then raise exception 'Not allowed.'; end if;
  perform set_config('mor.trusted', 'on', true);
  update public.kids set tutor_id = null where id = kid;
  perform set_config('mor.trusted', 'off', true);
end $$;
create or replace function public.admin_assign_tutor(kid uuid, tutor uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid := public.kid_org(kid);
begin
  if not public.admin_of(o) then raise exception 'Admins only.'; end if;
  if tutor is not null and not exists (select 1 from public.profiles where id = tutor and role = 'tutor' and org_id is not distinct from o) then
    raise exception 'That person is not a tutor in this organization.'; end if;
  perform set_config('mor.trusted', 'on', true);
  update public.kids set tutor_id = tutor where id = kid;
  perform set_config('mor.trusted', 'off', true);
end $$;

drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles for update to authenticated
  using (id = auth.uid() or public.admin_of(org_id)) with check (id = auth.uid() or public.admin_of(org_id) or public.is_super());

create or replace function public.admin_set_role(person uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_of(public.org_of(person)) then raise exception 'Admins only.'; end if;
  if person = auth.uid() and new_role <> 'admin' then raise exception 'You cannot remove your own admin role.'; end if;
  update public.profiles set role = new_role where id = person;
  if new_role <> 'tutor' then
    perform set_config('mor.trusted', 'on', true);
    update public.kids set tutor_id = null where tutor_id = person;
    perform set_config('mor.trusted', 'off', true);
  end if;
end $$;

-- the super admin moves a person (and their children) to another organization
create or replace function public.super_move_person(person uuid, new_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super() then raise exception 'Only the MOR super admin can move people between organizations.'; end if;
  perform set_config('mor.trusted', 'on', true);
  update public.profiles set org_id = new_org where id = person;
  update public.kids set org_id = new_org, tutor_id = null where owner = person;
  update public.kids set tutor_id = null where tutor_id = person;
  perform set_config('mor.trusted', 'off', true);
end $$;

drop policy if exists "logins: admin reads" on public.logins;
create policy "logins: admin reads" on public.logins for select to authenticated using (public.admin_of(org_id));

create or replace function public.can_message(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.is_super() then exists (select 1 from public.profiles where id = target)
    when public.my_role() = 'admin' then exists (select 1 from public.profiles where id = target and org_id is not distinct from public.my_org())
    when public.my_role() = 'tutor' then exists (select 1 from public.kids where tutor_id = auth.uid() and owner = target)
    else false end $$;
drop policy if exists "messages: read" on public.messages;
create policy "messages: read" on public.messages for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid() or public.admin_of(org_id));

create or replace function public.can_see_profile(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p = auth.uid() or public.admin_of(public.org_of(p))
      or exists (select 1 from public.kids where tutor_id = auth.uid() and owner = p)
      or exists (select 1 from public.kids where owner = auth.uid() and tutor_id = p)
      or exists (select 1 from public.messages where to_user = auth.uid() and from_user = p) $$;

-- settings apply to the whole app, so only the super admin changes them
drop policy if exists "settings: admin writes" on public.app_settings;
create policy "settings: admin writes" on public.app_settings for all to authenticated using (public.is_super()) with check (public.is_super());

-- organizations: everyone reads their own; the super admin manages all
alter table public.orgs enable row level security;
drop policy if exists "orgs: read" on public.orgs;
drop policy if exists "orgs: super manages" on public.orgs;
create policy "orgs: read" on public.orgs for select to authenticated using (id = public.my_org() or public.is_super());
create policy "orgs: super manages" on public.orgs for all to authenticated using (public.is_super()) with check (public.is_super());
revoke all on public.orgs from anon;
grant select, insert, update, delete on public.orgs to authenticated;

-- invites belong to an organization
alter table public.invites alter column org_id set default public.my_org();
drop policy if exists "invites: admins manage" on public.invites;
drop policy if exists "invites: tutors invite families" on public.invites;
create policy "invites: admins manage" on public.invites for all to authenticated
  using (public.admin_of(org_id)) with check (public.admin_of(org_id) and created_by = auth.uid());
create policy "invites: tutors invite families" on public.invites for insert to authenticated
  with check (public.my_role() = 'tutor' and role = 'parent' and tutor_id = auth.uid() and created_by = auth.uid() and org_id is not distinct from public.my_org());

create or replace function public.redeem_invite(invite_code text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.invites; me public.profiles; t public.profiles; ranks text[] := array['parent','tutor','admin'];
begin
  if auth.uid() is null then return null; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return null; end if;
  if invite_code is not null and length(trim(invite_code)) > 0 then
    select * into i from public.invites where code = upper(trim(invite_code)) and used_by is null and expires_at > now() for update;
    if i.code is not null and i.email is not null and lower(i.email) <> lower(me.email) then
      raise exception 'This invite was sent to a different email address. Sign in with that address.';
    end if;
  end if;
  if i.code is null then
    select * into i from public.invites where lower(email) = lower(me.email) and used_by is null and expires_at > now()
      order by created_at desc limit 1 for update;
  end if;
  if i.code is null then return null; end if;
  update public.invites set used_by = me.id, used_at = now() where code = i.code;
  perform set_config('mor.invite', 'on', true);
  perform set_config('mor.trusted', 'on', true);
  -- joining another organization (a parent with any invite, or anyone with a staff invite); children move too
  if i.org_id is not null and i.org_id is distinct from me.org_id and (me.role = 'parent' or i.role <> 'parent') and not me.is_super then
    update public.profiles set org_id = i.org_id where id = me.id;
    update public.kids set org_id = i.org_id, tutor_id = null where owner = me.id;
    me.role := 'parent';  -- a new organization: they get exactly the invite's role
    update public.profiles set role = me.role where id = me.id;
  end if;
  if array_position(ranks, i.role) > array_position(ranks, me.role) then update public.profiles set role = i.role where id = me.id; end if;
  if i.name is not null and me.display_name is null then update public.profiles set display_name = i.name where id = me.id; end if;
  perform set_config('mor.invite', 'off', true);
  perform set_config('mor.trusted', 'off', true);
  if i.tutor_id is not null then select * into t from public.profiles where id = i.tutor_id and role = 'tutor'; end if;
  return jsonb_build_object(
    'role', case when array_position(ranks, i.role) > array_position(ranks, me.role) then i.role else me.role end,
    'tutor_code', t.tutor_code, 'tutor_name', t.display_name);
end $$;

-- ============ Reading assessments (initial onboarding and quarterly) ============
create table if not exists public.assessments (
  id           uuid primary key default gen_random_uuid(),
  kid_id       uuid not null references public.kids(id) on delete cascade,
  kind         text not null check (kind in ('initial','quarterly')),
  version      text not null default 'std-1',
  given_by     uuid not null default auth.uid() references public.profiles(id) on delete set null,
  given_at     timestamptz not null default now(),
  grade        text,
  scores       jsonb not null default '{}',   -- section scores, words correct per minute, etc.
  level        text,                          -- estimated reading level
  need         text check (need is null or need in ('low','moderate','high','intensive')),
  notes        text check (notes is null or char_length(notes) <= 4000),
  progress     jsonb,                         -- quarterly: lessons, strengths, goals
  preferences  jsonb,                         -- initial: the family's preferred lesson times
  status       text not null default 'submitted' check (status in ('submitted','approved','returned')),
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  review_note  text check (review_note is null or char_length(review_note) <= 1000)
);
alter table public.assessments alter column given_by drop not null;
create index if not exists assessments_kid_idx on public.assessments(kid_id, given_at desc);
alter table public.assessments enable row level security;
drop policy if exists "assessments: read" on public.assessments;
drop policy if exists "assessments: staff add" on public.assessments;
drop policy if exists "assessments: giver edits" on public.assessments;
create policy "assessments: read" on public.assessments for select to authenticated using (public.can_see_kid(kid_id));
create policy "assessments: staff add" on public.assessments for insert to authenticated
  with check (given_by = auth.uid() and status = 'submitted'
    and exists (select 1 from public.kids where id = kid_id and (tutor_id = auth.uid() or public.admin_of(org_id))));
create policy "assessments: giver edits" on public.assessments for update to authenticated
  using (given_by = auth.uid() and status <> 'approved') with check (given_by = auth.uid() and status = 'submitted');
revoke all on public.assessments from anon;
grant select, insert, update on public.assessments to authenticated;

-- an admin approves (or returns) an assessment
create or replace function public.review_assessment(aid uuid, approve boolean, note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.assessments a join public.kids k on k.id = a.kid_id where a.id = aid and public.admin_of(k.org_id)) then
    raise exception 'Admins only.'; end if;
  update public.assessments set status = case when approve then 'approved' else 'returned' end,
    reviewed_by = auth.uid(), reviewed_at = now(), review_note = note where id = aid;
end $$;

-- staff may record a student's grade
create or replace function public.set_grade(kid uuid, g text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.kids where id = kid and (owner = auth.uid() or tutor_id = auth.uid() or public.admin_of(org_id))) then raise exception 'Not allowed.'; end if;
  perform set_config('mor.trusted', 'on', true);
  update public.kids set grade = g where id = kid;
  perform set_config('mor.trusted', 'off', true);
end $$;

-- ============ Tutor availability, skills and lessons ============
create table if not exists public.tutor_info (
  tutor_id      uuid primary key references public.profiles(id) on delete cascade,
  availability  jsonb not null default '[]',   -- [{d:1,s:900,e:1080}] weekday 0-6, start and end in minutes after midnight
  needs         text[] not null default array['low','moderate','high','intensive'],
  max_students  smallint not null default 15 check (max_students between 1 and 200),
  lesson_min    smallint not null default 45 check (lesson_min between 15 and 180),
  about         text check (about is null or char_length(about) <= 600),
  updated_at    timestamptz not null default now()
);
alter table public.tutor_info enable row level security;
drop policy if exists "tutor_info: read" on public.tutor_info;
drop policy if exists "tutor_info: edit" on public.tutor_info;
create policy "tutor_info: read" on public.tutor_info for select to authenticated
  using (tutor_id = auth.uid() or public.admin_of(public.org_of(tutor_id)));
create policy "tutor_info: edit" on public.tutor_info for all to authenticated
  using (tutor_id = auth.uid() or public.admin_of(public.org_of(tutor_id)))
  with check (tutor_id = auth.uid() or public.admin_of(public.org_of(tutor_id)));
revoke all on public.tutor_info from anon;
grant select, insert, update, delete on public.tutor_info to authenticated;

create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  kid_id      uuid not null references public.kids(id) on delete cascade,
  tutor_id    uuid not null references public.profiles(id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6),
  start_min   smallint not null check (start_min between 0 and 1439),
  minutes     smallint not null default 45 check (minutes between 15 and 180),
  starts_on   date not null default current_date,
  active      boolean not null default true,
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
-- times a tutor doesn't want anything booked: [{id, d:0-6 (every week) or date:'YYYY-MM-DD' (one day), s, e (minutes; none = all day), note}]
alter table public.tutor_info add column if not exists blocks jsonb not null default '[]';
create index if not exists lessons_tutor_idx on public.lessons(tutor_id) where active;
alter table public.lessons enable row level security;
drop policy if exists "lessons: read" on public.lessons;
drop policy if exists "lessons: admin edits" on public.lessons;
create policy "lessons: read" on public.lessons for select to authenticated
  using (tutor_id = auth.uid() or public.can_see_kid(kid_id));
create policy "lessons: admin edits" on public.lessons for update to authenticated
  using (public.admin_of(public.kid_org(kid_id))) with check (public.admin_of(public.kid_org(kid_id)));
revoke all on public.lessons from anon;
grant select, update on public.lessons to authenticated;

-- an admin books a weekly lesson: assigns the tutor and checks the time is free
drop function if exists public.schedule_lesson(uuid, uuid, smallint, smallint, smallint, date);
create or replace function public.schedule_lesson(kid uuid, tutor uuid, wd int, start_at int, mins int, first_day date default current_date, replace_existing boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid := public.kid_org(kid); lid uuid;
begin
  if wd not between 0 and 6 or start_at not between 0 and 1439 or mins not between 15 and 180 then raise exception 'That is not a valid lesson time.'; end if;
  if exists (select 1 from public.tutor_info ti, jsonb_array_elements(ti.blocks) b where ti.tutor_id = tutor and (b->>'d')::int = wd
             and (b->>'s' is null or (start_at < (b->>'e')::int and (b->>'s')::int < start_at + mins))) then
    raise exception 'The tutor has blocked that time.'; end if;
  if exists (select 1 from public.lessons where kid_id = kid and active and weekday = wd and not replace_existing
             and start_at < start_min + minutes and start_min < start_at + mins) then
    raise exception 'That student already has a lesson at that time.'; end if;
  if not public.admin_of(o) then raise exception 'Admins only.'; end if;
  if not exists (select 1 from public.profiles where id = tutor and role = 'tutor' and org_id is not distinct from o) then
    raise exception 'That person is not a tutor in this organization.'; end if;
  if exists (select 1 from public.lessons where tutor_id = tutor and active and weekday = wd
             and start_at < start_min + minutes and start_min < start_at + mins) then
    raise exception 'That tutor already has a lesson at that time.'; end if;
  if replace_existing then update public.lessons set active = false where kid_id = kid and active; end if;
  insert into public.lessons(kid_id, tutor_id, weekday, start_min, minutes, starts_on) values (kid, tutor, wd, start_at, mins, first_day) returning id into lid;
  perform set_config('mor.trusted', 'on', true);
  update public.kids set tutor_id = tutor where id = kid;
  perform set_config('mor.trusted', 'off', true);
  return lid;
end $$;

-- ============ Home reader: recordings, feedback and parent sign-off ============
create table if not exists public.reading_tasks (
  id           uuid primary key default gen_random_uuid(),
  kid_id       uuid not null references public.kids(id) on delete cascade,
  story_id     text not null check (char_length(story_id) <= 40),
  note         text check (note is null or char_length(note) <= 500),
  assigned_by  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  done_reading uuid
);
alter table public.reading_tasks enable row level security;
drop policy if exists "reading_tasks: read" on public.reading_tasks;
drop policy if exists "reading_tasks: staff assign" on public.reading_tasks;
drop policy if exists "reading_tasks: staff cancel" on public.reading_tasks;
create policy "reading_tasks: read" on public.reading_tasks for select to authenticated using (public.can_see_kid(kid_id));
create policy "reading_tasks: staff assign" on public.reading_tasks for insert to authenticated
  with check (assigned_by = auth.uid() and exists (select 1 from public.kids where id = kid_id and (tutor_id = auth.uid() or public.admin_of(org_id))));
create policy "reading_tasks: staff cancel" on public.reading_tasks for delete to authenticated
  using (done_reading is null and (assigned_by = auth.uid() or public.admin_of(public.kid_org(kid_id))));
revoke all on public.reading_tasks from anon;
grant select, insert, delete on public.reading_tasks to authenticated;

create table if not exists public.readings (
  id                 uuid primary key default gen_random_uuid(),
  kid_id             uuid not null references public.kids(id) on delete cascade,
  story_id           text not null check (char_length(story_id) <= 40),
  task_id            uuid references public.reading_tasks(id) on delete set null,
  audio_path         text check (audio_path is null or char_length(audio_path) <= 200),
  audio_type         text check (audio_type is null or char_length(audio_type) <= 60),
  seconds            real check (seconds is null or seconds between 0 and 1800),
  words_total        smallint,
  words_correct      smallint,
  wcpm               real,
  accuracy           real check (accuracy is null or accuracy between 0 and 1),
  listened           boolean not null default false,   -- false when the device could not listen along
  details            jsonb,                            -- words to practise, help given
  created_by         uuid not null default auth.uid() references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  parent_signed_at   timestamptz,
  parent_signed_name text check (parent_signed_name is null or char_length(parent_signed_name) <= 80),
  parent_note        text check (parent_note is null or char_length(parent_note) <= 1000),
  tutor_reviewed_at  timestamptz,
  tutor_note         text check (tutor_note is null or char_length(tutor_note) <= 2000)
);
-- a person can be deleted without losing the readings and assessments they made
alter table public.readings alter column created_by drop not null;
create index if not exists readings_kid_idx on public.readings(kid_id, created_at desc);
alter table public.readings enable row level security;
drop policy if exists "readings: read" on public.readings;
drop policy if exists "readings: family adds" on public.readings;
create policy "readings: read" on public.readings for select to authenticated using (public.can_see_kid(kid_id));
create policy "readings: family adds" on public.readings for insert to authenticated
  with check (created_by = auth.uid() and parent_signed_at is null and tutor_reviewed_at is null
    and exists (select 1 from public.kids where id = kid_id and owner = auth.uid()));
revoke all on public.readings from anon;
grant select, insert on public.readings to authenticated;

-- a finished reading completes the task it was assigned for
create or replace function public.reading_done() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.task_id is not null then
    update public.reading_tasks set done_reading = new.id where id = new.task_id and kid_id = new.kid_id and done_reading is null;
  end if;
  return new;
end $$;
drop trigger if exists reading_done on public.readings;
create trigger reading_done after insert on public.readings for each row execute function public.reading_done();

-- the parent signs off; the tutor (or an admin) leaves feedback
create or replace function public.sign_reading(rid uuid, signer text, note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(coalesce(signer,''))) < 2 then raise exception 'Type your name to sign.'; end if;
  update public.readings r set parent_signed_at = now(), parent_signed_name = left(trim(signer), 80), parent_note = left(note, 1000)
  where r.id = rid and exists (select 1 from public.kids k where k.id = r.kid_id and k.owner = auth.uid());
  if not found then raise exception 'Only the child''s parent can sign off.'; end if;
end $$;
create or replace function public.review_reading(rid uuid, note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.readings r set tutor_reviewed_at = now(), tutor_note = left(note, 2000)
  where r.id = rid and exists (select 1 from public.kids k where k.id = r.kid_id and (k.tutor_id = auth.uid() or public.admin_of(k.org_id)));
  if not found then raise exception 'Only the student''s tutor or an admin can review.'; end if;
end $$;

-- recordings live in a private storage bucket, in a folder per child: <kid id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('readings', 'readings', false, 15728640, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav','audio/x-m4a'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.kid_from_path(path text) returns uuid
language sql immutable as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 1)::uuid end $$;
drop policy if exists "readings audio: read" on storage.objects;
drop policy if exists "readings audio: family uploads" on storage.objects;
create policy "readings audio: read" on storage.objects for select to authenticated
  using (bucket_id = 'readings' and public.can_see_kid(public.kid_from_path(name)));
create policy "readings audio: family uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'readings' and exists (select 1 from public.kids where id = public.kid_from_path(name) and owner = auth.uid()));

-- ============ Make yourself the MOR super admin ============
-- Replace the email with the one you sign in with, then run this file.
create or replace function public.make_super(addr text) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set is_super = true, role = 'admin' where lower(email) = lower(addr);
  if not found then return 'No account with that email yet. Sign up in the app first.'; end if;
  return 'Done: ' || addr || ' is the MOR super admin.';
end $$;
revoke all on function public.make_super(text) from public, anon, authenticated;

select public.make_super('YOUR-EMAIL@example.com');
