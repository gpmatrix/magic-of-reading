-- Magic of Reading: scheduled assessments.
-- Run in the Supabase SQL Editor AFTER orgs.sql. Safe to re-run.
-- A tutor or admin puts a student's next assessment on a date (and optionally a time).
-- When that assessment is given, its plan is marked done automatically.

create table if not exists public.assess_plans (
  id          uuid primary key default gen_random_uuid(),
  kid_id      uuid not null references public.kids(id) on delete cascade,
  kind        text not null default 'quarterly' check (kind in ('initial','quarterly')),
  due_on      date not null,
  start_min   smallint check (start_min is null or start_min between 0 and 1439),
  tutor_id    uuid references public.profiles(id) on delete set null,   -- who gives it
  note        text check (note is null or char_length(note) <= 300),
  done_at     timestamptz,
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists assess_plans_kid_idx on public.assess_plans(kid_id);
create index if not exists assess_plans_due_idx on public.assess_plans(due_on) where done_at is null;

-- the student's tutor, or an admin of the student's organization, plans and changes them; family can see them
create or replace function public.can_plan_for(k uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.kids where id = k and (tutor_id = auth.uid() or public.admin_of(org_id))) $$;

alter table public.assess_plans enable row level security;
drop policy if exists "assess_plans: read" on public.assess_plans;
drop policy if exists "assess_plans: add" on public.assess_plans;
drop policy if exists "assess_plans: change" on public.assess_plans;
drop policy if exists "assess_plans: remove" on public.assess_plans;
create policy "assess_plans: read" on public.assess_plans for select to authenticated
  using (public.can_see_kid(kid_id) or tutor_id = auth.uid());
create policy "assess_plans: add" on public.assess_plans for insert to authenticated
  with check (public.can_plan_for(kid_id));
create policy "assess_plans: change" on public.assess_plans for update to authenticated
  using (public.can_plan_for(kid_id)) with check (public.can_plan_for(kid_id));
create policy "assess_plans: remove" on public.assess_plans for delete to authenticated
  using (public.can_plan_for(kid_id));
revoke all on public.assess_plans from anon;
grant select, insert, update, delete on public.assess_plans to authenticated;

-- giving the assessment completes the plan
create or replace function public.assess_plan_done() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.assess_plans set done_at = now()
   where kid_id = new.kid_id and kind = new.kind and done_at is null and due_on <= current_date + 30;
  return new;
end $$;
drop trigger if exists assess_plan_done on public.assessments;
create trigger assess_plan_done after insert on public.assessments
  for each row execute function public.assess_plan_done();

select 'Done: assessment scheduling is ready.' as result;
