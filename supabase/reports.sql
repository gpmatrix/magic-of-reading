-- Magic of Reading: summary reports for finished assessments. Staff only.
-- Run in the Supabase SQL Editor AFTER orgs.sql and live_assess.sql (or the private DCU setup file). Safe to re-run.
-- Every finished assessment gets one report row automatically. Only the student's tutor and the admins of the
-- student's organization can open or change it; families can't, even through the API.

create or replace function public.can_assess(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and (tutor_id = auth.uid() or public.admin_of(org_id))) $$;

create table if not exists public.assess_reports (
  assessment_id    uuid primary key references public.assessments(id) on delete cascade,
  kid_id           uuid not null references public.kids(id) on delete cascade,
  data             jsonb not null default '{}',   -- results part by part (DCU assessment); totals stay in assessments.scores
  comments         text check (comments is null or char_length(comments) <= 6000),
  recommendations  text check (recommendations is null or char_length(recommendations) <= 6000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  updated_by       uuid references public.profiles(id) on delete set null
);
create index if not exists assess_reports_kid_idx on public.assess_reports(kid_id);
alter table public.assess_reports enable row level security;
drop policy if exists "assess_reports: staff read" on public.assess_reports;
drop policy if exists "assess_reports: staff change" on public.assess_reports;
create policy "assess_reports: staff read" on public.assess_reports for select to authenticated using (public.can_assess(kid_id));
create policy "assess_reports: staff change" on public.assess_reports for update to authenticated using (public.can_assess(kid_id)) with check (public.can_assess(kid_id));
revoke all on public.assess_reports from anon, authenticated;
grant select on public.assess_reports to authenticated;
grant update (data, comments, recommendations) on public.assess_reports to authenticated;

create or replace function public.assess_report_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null and (new.comments is distinct from old.comments or new.recommendations is distinct from old.recommendations) then new.updated_by := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists assess_report_stamp on public.assess_reports;
create trigger assess_report_stamp before update on public.assess_reports for each row execute function public.assess_report_stamp();

-- finishing an assessment makes its report
create or replace function public.assess_report_make() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.assess_reports(assessment_id, kid_id) values (new.id, new.kid_id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists assess_report_make on public.assessments;
create trigger assess_report_make after insert on public.assessments for each row execute function public.assess_report_make();
revoke all on function public.assess_report_make() from public, anon, authenticated;
revoke all on function public.assess_report_stamp() from public, anon, authenticated;

-- reports for the assessments that are already there
insert into public.assess_reports(assessment_id, kid_id) select id, kid_id from public.assessments on conflict do nothing;

select count(*) as reports_ready from public.assess_reports;
