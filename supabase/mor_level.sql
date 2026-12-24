-- MOR Level (1 to 5) for each student. Run after orgs.sql. Safe to run again.
-- Families can see the level; only the student's tutor or an organization admin can change it.

alter table public.kids add column if not exists mor_level smallint check (mor_level is null or mor_level between 1 and 5);

create or replace function public.mor_level_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce(current_setting('mor.trusted', true), '') = 'on' then return new; end if;
  if tg_op = 'INSERT' then new.mor_level := null; else new.mor_level := old.mor_level; end if;
  return new;
end $$;
drop trigger if exists mor_level_guard on public.kids;
create trigger mor_level_guard before insert or update on public.kids for each row execute function public.mor_level_guard();

create or replace function public.set_mor_level(kid uuid, lvl int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.kids where id = kid and (tutor_id = auth.uid() or public.admin_of(org_id))) then
    raise exception 'Only this student''s tutor or an admin can change the MOR Level.';
  end if;
  perform set_config('mor.trusted', 'on', true);
  update public.kids set mor_level = lvl where id = kid;
  perform set_config('mor.trusted', 'off', true);
end $$;
revoke all on function public.set_mor_level(uuid, int) from public, anon;
grant execute on function public.set_mor_level(uuid, int) to authenticated;
