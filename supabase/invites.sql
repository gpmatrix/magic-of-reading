-- Magic of Reading: invite links. Run after roles.sql, in the Supabase SQL Editor. Safe to run again.
--
-- An admin creates an invite for a parent, tutor or admin. A tutor can invite a family.
-- The person signs up through the link (or with the invited email address) and gets that role.
-- A family invited by a tutor has their children connected to that tutor when they add them.

-- ============ Invites ============
create table if not exists public.invites (
  code        text primary key default upper(substr(md5(gen_random_uuid()::text), 1, 10)),
  role        text not null check (role in ('parent','tutor','admin')),
  email       text check (email is null or length(email) <= 200),
  name        text check (name is null or length(name) <= 60),
  tutor_id    uuid references public.profiles(id) on delete set null,
  created_by  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days',
  used_by     uuid references public.profiles(id) on delete set null,
  used_at     timestamptz
);
create index if not exists invites_email_idx on public.invites (lower(email)) where used_by is null;
alter table public.invites enable row level security;
drop policy if exists "invites: admins manage" on public.invites;
drop policy if exists "invites: tutors read own" on public.invites;
drop policy if exists "invites: tutors invite families" on public.invites;
drop policy if exists "invites: tutors cancel own" on public.invites;
create policy "invites: admins manage" on public.invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin() and created_by = auth.uid());
create policy "invites: tutors read own" on public.invites for select to authenticated
  using (created_by = auth.uid());
create policy "invites: tutors invite families" on public.invites for insert to authenticated
  with check (public.my_role() = 'tutor' and role = 'parent' and tutor_id = auth.uid() and created_by = auth.uid());
create policy "invites: tutors cancel own" on public.invites for delete to authenticated
  using (created_by = auth.uid() and used_by is null);
revoke all on public.invites from anon;
grant select, insert, delete on public.invites to authenticated;

-- ============ Role guard: also allow role changes made by a redeemed invite ============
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

-- What an invite link is for, shown on the sign-up screen before the person has an account.
create or replace function public.invite_info(invite_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', i.role, 'name', i.name, 'tutor', p.display_name,
           'ok', i.used_by is null and i.expires_at > now())
  from public.invites i left join public.profiles p on p.id = i.tutor_id
  where i.code = upper(trim(invite_code)) $$;
grant execute on function public.invite_info(text) to anon, authenticated;

-- Called after every sign-in: uses the invite link's code, or an unused invite sent to this email.
-- Roles only go up (an admin who opens a parent invite stays an admin).
create or replace function public.redeem_invite(invite_code text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare i public.invites; me public.profiles; t public.profiles; ranks text[] := array['parent','tutor','admin'];
begin
  if auth.uid() is null then return null; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then return null; end if;
  if invite_code is not null and length(trim(invite_code)) > 0 then
    select * into i from public.invites
      where code = upper(trim(invite_code)) and used_by is null and expires_at > now() for update;
    if i.code is not null and i.email is not null and lower(i.email) <> lower(me.email) then
      raise exception 'This invite was sent to a different email address. Sign in with that address.';
    end if;
  end if;
  if i.code is null then
    select * into i from public.invites
      where lower(email) = lower(me.email) and used_by is null and expires_at > now()
      order by created_at desc limit 1 for update;
  end if;
  if i.code is null then return null; end if;
  update public.invites set used_by = me.id, used_at = now() where code = i.code;
  perform set_config('mor.invite', 'on', true);
  if array_position(ranks, i.role) > array_position(ranks, me.role) then
    update public.profiles set role = i.role where id = me.id;
  end if;
  if i.name is not null and me.display_name is null then
    update public.profiles set display_name = i.name where id = me.id;
  end if;
  perform set_config('mor.invite', 'off', true);
  if i.tutor_id is not null then select * into t from public.profiles where id = i.tutor_id and role = 'tutor'; end if;
  return jsonb_build_object(
    'role', case when array_position(ranks, i.role) > array_position(ranks, me.role) then i.role else me.role end,
    'tutor_code', t.tutor_code, 'tutor_name', t.display_name);
end $$;
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;

