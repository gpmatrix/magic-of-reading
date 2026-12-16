-- Magic of Reading: child profiles and game progress.
-- Run once in the Supabase dashboard: SQL Editor > New query > paste > Run.
--
-- Privacy by design: the adult (parent or teacher) owns the account.
-- A child is only a nickname, a hero avatar and game progress. No email, no birthday, nothing else.

create table if not exists public.kids (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 30),
  avatar      text not null default 'kyle' check (avatar in ('kyle','rocky','murphy')),
  stars       jsonb not null default '{}'::jsonb,   -- best stars per game
  prog        jsonb not null default '{}'::jsonb,   -- plays, words, badges, hero, quest lands
  place       jsonb not null default '{}'::jsonb,   -- last screen, game and word list
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists kids_owner_idx on public.kids(owner);

-- keep updated_at current on every change
create or replace function public.kids_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists kids_touch on public.kids;
create trigger kids_touch before update on public.kids
  for each row execute function public.kids_touch();

-- Row level security: an adult can only see and change their own children.
alter table public.kids enable row level security;

drop policy if exists "kids: owner reads"   on public.kids;
drop policy if exists "kids: owner adds"    on public.kids;
drop policy if exists "kids: owner updates" on public.kids;
drop policy if exists "kids: owner deletes" on public.kids;

create policy "kids: owner reads"   on public.kids for select to authenticated using (owner = auth.uid());
create policy "kids: owner adds"    on public.kids for insert to authenticated with check (owner = auth.uid());
create policy "kids: owner updates" on public.kids for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "kids: owner deletes" on public.kids for delete to authenticated using (owner = auth.uid());

-- Up to 40 children per adult account (enough for a classroom).
create or replace function public.kids_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.kids where owner = new.owner) >= 40 then
    raise exception 'This account already has 40 children.';
  end if;
  return new;
end $$;
drop trigger if exists kids_limit on public.kids;
create trigger kids_limit before insert on public.kids
  for each row execute function public.kids_limit();

-- Signed-out visitors get no access at all.
revoke all on public.kids from anon;
grant select, insert, update, delete on public.kids to authenticated;
