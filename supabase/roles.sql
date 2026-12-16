-- Magic of Reading: roles (parent, tutor, admin), progress reports, messages, activity and settings.
-- Run AFTER schema.sql, once, in the Supabase dashboard: SQL Editor > New query > paste > Run.
-- Safe to run again: everything is "create if not exists" or "create or replace".
-- At the very bottom, put your own email in the make_admin line before running.

-- ============ People and roles ============
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  display_name  text check (display_name is null or char_length(display_name) <= 60),
  role          text not null default 'parent' check (role in ('parent','tutor','admin')),
  tutor_code    text unique,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

-- every new sign-up gets a parent profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, display_name)
  values (new.id, new.email, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- profiles for accounts that already exist
insert into public.profiles(id, email, display_name)
select id, email, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- helpers used by the security rules (security definer so they can look across tables)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() $$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;

-- tutors get a short link code that parents type in
create or replace function public.new_tutor_code() returns text
language plpgsql as $$
declare c text; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  loop
    c := '';
    for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.profiles where tutor_code = c);
  end loop;
  return c;
end $$;

-- only admins may change roles; tutors always have a code
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare trusted boolean := auth.uid() is null or public.is_admin() or current_setting('mor.invite', true) = 'on';
begin
  -- app users need to be admins; the SQL Editor (no signed-in user) and invite redemption may change roles
  if tg_op = 'UPDATE' and new.role is distinct from old.role and not trusted then
    raise exception 'Only an admin can change roles.';
  end if;
  if tg_op = 'UPDATE' and new.tutor_code is distinct from old.tutor_code and not trusted then
    new.tutor_code := old.tutor_code;
  end if;
  if new.role = 'tutor' and new.tutor_code is null then new.tutor_code := public.new_tutor_code(); end if;
  if tg_op = 'UPDATE' and new.email is distinct from old.email then new.email := old.email; end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- ============ Children: add the tutor link ============
alter table public.kids add column if not exists tutor_id uuid references public.profiles(id) on delete set null;
create index if not exists kids_tutor_idx on public.kids(tutor_id);

create or replace function public.is_tutor_of(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and tutor_id = auth.uid()) $$;
create or replace function public.can_see_kid(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and (owner = auth.uid() or tutor_id = auth.uid()))
      or public.is_admin() $$;

drop policy if exists "kids: owner reads" on public.kids;
drop policy if exists "kids: owner, tutor or admin reads" on public.kids;
create policy "kids: owner, tutor or admin reads" on public.kids for select to authenticated
  using (owner = auth.uid() or tutor_id = auth.uid() or public.is_admin());
drop policy if exists "kids: owner deletes" on public.kids;
drop policy if exists "kids: owner or admin deletes" on public.kids;
create policy "kids: owner or admin deletes" on public.kids for delete to authenticated
  using (owner = auth.uid() or public.is_admin());
-- (insert and update stay owner-only from schema.sql; tutor links change only through the functions below)

-- a parent connects their child to a tutor with the tutor's code
create or replace function public.link_tutor(kid uuid, code text) returns text
language plpgsql security definer set search_path = public as $$
declare t public.profiles;
begin
  if not exists (select 1 from public.kids where id = kid and owner = auth.uid()) then raise exception 'Not your child.'; end if;
  select * into t from public.profiles where tutor_code = upper(trim(code)) and role = 'tutor';
  if t.id is null then raise exception 'No tutor has that code.'; end if;
  update public.kids set tutor_id = t.id where id = kid;
  return coalesce(t.display_name, 'your tutor');
end $$;
create or replace function public.unlink_tutor(kid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.kids where id = kid and (owner = auth.uid() or public.is_admin())) then raise exception 'Not allowed.'; end if;
  update public.kids set tutor_id = null where id = kid;
end $$;
-- an admin moves a student to another tutor (or none)
create or replace function public.admin_assign_tutor(kid uuid, tutor uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if tutor is not null and not exists (select 1 from public.profiles where id = tutor and role = 'tutor') then raise exception 'That person is not a tutor.'; end if;
  update public.kids set tutor_id = tutor where id = kid;
end $$;

-- the tutor link can only change through link_tutor, unlink_tutor and admin_assign_tutor
create or replace function public.kids_guard() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op = 'INSERT' then new.tutor_id := null;
    elsif new.tutor_id is distinct from old.tutor_id then raise exception 'Use a tutor code to connect a tutor.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists kids_guard on public.kids;
create trigger kids_guard before insert or update on public.kids
  for each row execute function public.kids_guard();

alter table public.profiles enable row level security;
drop policy if exists "profiles: read" on public.profiles;
drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;

create or replace function public.admin_set_role(person uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only.'; end if;
  if person = auth.uid() and new_role <> 'admin' then raise exception 'You cannot remove your own admin role.'; end if;
  update public.profiles set role = new_role where id = person;
  if new_role <> 'tutor' then update public.kids set tutor_id = null where tutor_id = person; end if;
end $$;

-- ============ Game plays (the record behind every progress report) ============
create table if not exists public.plays (
  id         bigint generated always as identity primary key,
  kid_id     uuid not null references public.kids(id) on delete cascade,
  game       text not null check (char_length(game) <= 20),
  stars      smallint not null check (stars between 0 and 3),
  words      smallint not null default 0 check (words between 0 and 500),
  level      text check (level in ('pp','pr','g1','g2')),
  played_at  timestamptz not null default now()
);
create index if not exists plays_kid_time_idx on public.plays(kid_id, played_at desc);
create index if not exists plays_time_idx on public.plays(played_at desc);
alter table public.plays enable row level security;
drop policy if exists "plays: read" on public.plays;
drop policy if exists "plays: owner adds" on public.plays;
create policy "plays: read" on public.plays for select to authenticated using (public.can_see_kid(kid_id));
create policy "plays: owner adds" on public.plays for insert to authenticated
  with check (exists (select 1 from public.kids where id = kid_id and owner = auth.uid()));
revoke all on public.plays from anon;
grant select, insert on public.plays to authenticated;

-- ============ Logins (traffic and the login map) ============
-- Location is only the device's time zone (for example America/Denver). No IP address or GPS is stored.
create table if not exists public.logins (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  role      text,
  tz        text check (tz is null or char_length(tz) <= 64),
  device    text check (device in ('phone','tablet','computer')),
  at        timestamptz not null default now()
);
create index if not exists logins_time_idx on public.logins(at desc);
alter table public.logins enable row level security;
drop policy if exists "logins: add own" on public.logins;
drop policy if exists "logins: admin reads" on public.logins;
create policy "logins: add own" on public.logins for insert to authenticated with check (user_id = auth.uid());
create policy "logins: admin reads" on public.logins for select to authenticated using (public.is_admin());
revoke all on public.logins from anon;
grant select, insert on public.logins to authenticated;

create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_seen_at = now() where id = auth.uid() $$;

-- ============ Messages (shown the next time the person signs in) ============
create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  from_user  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user    uuid not null references public.profiles(id) on delete cascade,
  kid_id     uuid references public.kids(id) on delete set null,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists messages_to_idx on public.messages(to_user, read_at);
create index if not exists messages_from_idx on public.messages(from_user, created_at desc);

-- who may write to whom: admins to any parent or tutor; tutors to parents of their own students
create or replace function public.can_message(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.is_admin() then exists (select 1 from public.profiles where id = target and role in ('parent','tutor'))
    when public.my_role() = 'tutor' then exists (select 1 from public.kids where tutor_id = auth.uid() and owner = target)
    else false end $$;

alter table public.messages enable row level security;
drop policy if exists "messages: read" on public.messages;
drop policy if exists "messages: send" on public.messages;
create policy "messages: read" on public.messages for select to authenticated
  using (to_user = auth.uid() or from_user = auth.uid() or public.is_admin());
create policy "messages: send" on public.messages for insert to authenticated
  with check (from_user = auth.uid() and public.can_message(to_user));
revoke all on public.messages from anon;
grant select, insert on public.messages to authenticated;

create or replace function public.mark_read(ids bigint[]) returns void
language sql security definer set search_path = public as $$
  update public.messages set read_at = now() where id = any(ids) and to_user = auth.uid() and read_at is null $$;

-- who can see whose profile: yourself; admins everyone; tutors the parents of their students;
-- parents their children's tutors; anyone the people who wrote to them. (Needs the messages table, so it comes after it.)
create or replace function public.can_see_profile(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p = auth.uid() or public.is_admin()
      or exists (select 1 from public.kids where tutor_id = auth.uid() and owner = p)
      or exists (select 1 from public.kids where owner = auth.uid() and tutor_id = p)
      or exists (select 1 from public.messages where to_user = auth.uid() and from_user = p) $$;
create policy "profiles: read" on public.profiles for select to authenticated using (public.can_see_profile(id));

-- ============ App settings (admins change them in the portal) ============
create table if not exists public.app_settings (
  key        text primary key check (char_length(key) <= 40),
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.app_settings enable row level security;
drop policy if exists "settings: everyone reads" on public.app_settings;
drop policy if exists "settings: admin writes" on public.app_settings;
create policy "settings: everyone reads" on public.app_settings for select to anon, authenticated using (true);
create policy "settings: admin writes" on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.app_settings to anon;
grant select, insert, update, delete on public.app_settings to authenticated;
insert into public.app_settings(key, value) values
  ('website_url', '"https://www.dyslexiacenterofutah.org"'),
  ('announcement', '""'),
  ('default_level', '"pp"'),
  ('focus_games', '["vowel","living","syllable","connect","build","arch"]'),
  ('stars_to_mark', '2'),
  ('inactive_days', '14')
on conflict (key) do nothing;

-- ============ Make yourself the first admin ============
-- Replace the email with the one you signed up with, then run this file.
create or replace function public.make_admin(addr text) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set role = 'admin' where lower(email) = lower(addr);
  if not found then return 'No account with that email yet. Sign up in the app first.'; end if;
  return 'Done: ' || addr || ' is an admin.';
end $$;
revoke all on function public.make_admin(text) from public, anon, authenticated;

select public.make_admin('YOUR-EMAIL@example.com');
