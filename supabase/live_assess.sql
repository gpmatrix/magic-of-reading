-- Magic of Reading: live assessments (assessor screen + student screen, sound clips, notes).
-- Run in the Supabase SQL Editor AFTER orgs.sql. Safe to re-run.
-- The words of the test are NOT in this file: they live in public.assess_content, which only tutors and
-- admins can read, and are loaded by a separate private file.

-- staff = any tutor or admin
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and (role in ('tutor','admin') or is_super)) $$;

-- who may give or read a student's full assessment: the student's tutor, or an admin of the student's organization (never the family)
create or replace function public.can_assess(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and (tutor_id = auth.uid() or public.admin_of(org_id))) $$;

-- the content of each test
create table if not exists public.assess_content (
  id          text primary key,
  title       text not null,
  body        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.assess_content enable row level security;
drop policy if exists "assess_content: staff read" on public.assess_content;
create policy "assess_content: staff read" on public.assess_content for select to authenticated using (public.is_staff());
revoke all on public.assess_content from anon, authenticated;
grant select on public.assess_content to authenticated;

-- one row per live assessment: every mark and note, saved as the assessor works
create table if not exists public.assess_sessions (
  id             uuid primary key default gen_random_uuid(),
  kid_id         uuid not null references public.kids(id) on delete cascade,
  content_id     text not null default 'dcu-1',
  code           text not null unique check (char_length(code) between 20 and 64),   -- the student link
  given_by       uuid default auth.uid() references public.profiles(id) on delete set null,
  status         text not null default 'open' check (status in ('open','done')),
  state          jsonb not null default '{}',
  assessment_id  uuid references public.assessments(id) on delete set null,
  started_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  finished_at    timestamptz
);
create index if not exists assess_sessions_kid_idx on public.assess_sessions(kid_id);
alter table public.assess_sessions enable row level security;
drop policy if exists "assess_sessions: staff read" on public.assess_sessions;
drop policy if exists "assess_sessions: staff add" on public.assess_sessions;
drop policy if exists "assess_sessions: staff change" on public.assess_sessions;
drop policy if exists "assess_sessions: staff remove" on public.assess_sessions;
create policy "assess_sessions: staff read" on public.assess_sessions for select to authenticated using (public.can_assess(kid_id));
create policy "assess_sessions: staff add" on public.assess_sessions for insert to authenticated with check (public.can_assess(kid_id) and given_by = auth.uid());
create policy "assess_sessions: staff change" on public.assess_sessions for update to authenticated using (public.can_assess(kid_id)) with check (public.can_assess(kid_id));
create policy "assess_sessions: staff remove" on public.assess_sessions for delete to authenticated using (public.can_assess(kid_id));
revoke all on public.assess_sessions from anon;
grant select, insert, update, delete on public.assess_sessions to authenticated;

-- sound clips: private bucket, one folder per session: <session id>/<item>-<time>.webm
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assess-audio', 'assess-audio', false, 15728640, array['audio/webm','audio/mp4','audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create or replace function public.can_use_clip(path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from public.assess_sessions s where s.id = split_part(path, '/', 1)::uuid and public.can_assess(s.kid_id));
exception when others then return false;
end $$;
drop policy if exists "assess audio: read" on storage.objects;
drop policy if exists "assess audio: add" on storage.objects;
drop policy if exists "assess audio: remove" on storage.objects;
create policy "assess audio: read" on storage.objects for select to authenticated using (bucket_id = 'assess-audio' and public.can_use_clip(name));
create policy "assess audio: add" on storage.objects for insert to authenticated with check (bucket_id = 'assess-audio' and public.can_use_clip(name));
create policy "assess audio: remove" on storage.objects for delete to authenticated using (bucket_id = 'assess-audio' and public.can_use_clip(name));

select 'Done: live assessments are ready.' as result;
