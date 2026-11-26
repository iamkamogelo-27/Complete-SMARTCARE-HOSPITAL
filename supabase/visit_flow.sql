-- SmartCare — visit flow: occupancy, reports, cancel / no-show
-- Run once in SQL Editor AFTER security_hardening.sql

-- ── Queue status + consult columns ──────────────────────────────────────────

alter table public.queue drop constraint if exists queue_status_check;

alter table public.queue
  add column if not exists called_by uuid references public.staff (id) on delete set null,
  add column if not exists called_by_name text,
  add column if not exists consult_started_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_reason text,
  add column if not exists outcome text;

alter table public.queue
  add constraint queue_status_check
  check (status in ('waiting', 'called', 'in_consult', 'completed', 'cancelled'));

create index if not exists idx_queue_called_by on public.queue (called_by);
create index if not exists idx_queue_patient_created on public.queue (patient_id, created_at desc);

-- ── Clinical visit reports ──────────────────────────────────────────────────

create table if not exists public.visit_reports (
  id            uuid primary key default gen_random_uuid(),
  queue_id      uuid unique references public.queue (id) on delete cascade,
  patient_id    uuid references public.patients (id) on delete set null,
  staff_id      uuid references public.staff (id) on delete set null,
  staff_name    text not null,
  staff_role    text,
  findings      text not null,
  impression    text not null,
  plan          text not null,
  created_at    timestamptz not null default now()
);

create index if not exists idx_visit_reports_patient on public.visit_reports (patient_id, created_at desc);

alter table public.visit_reports enable row level security;

drop policy if exists "reports_select_own" on public.visit_reports;
drop policy if exists "reports_select_staff" on public.visit_reports;
drop policy if exists "reports_insert_staff" on public.visit_reports;

create policy "reports_select_own"
  on public.visit_reports for select to authenticated
  using (patient_id = public.current_patient_id());

create policy "reports_select_staff"
  on public.visit_reports for select to authenticated
  using (public.is_staff());

create policy "reports_insert_staff"
  on public.visit_reports for insert to authenticated
  with check (public.is_staff());

do $$ begin
  alter publication supabase_realtime add table visit_reports;
exception when duplicate_object then null;
end $$;

-- ── Staff identity helper ───────────────────────────────────────────────────

create or replace function public.current_staff_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select s.id
  from public.staff s
  where s.auth_user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.current_staff_id() from public;
grant execute on function public.current_staff_id() to authenticated;

-- ── Call with occupancy lock (one patient in bay per clinician) ─────────────

create or replace function public.staff_call_patient(p_queue_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid;
  srow public.staff%rowtype;
  qrow public.queue%rowtype;
  occupied uuid;
begin
  if not public.is_staff() then
    raise exception 'Staff only';
  end if;

  sid := public.current_staff_id();
  if sid is null then
    raise exception 'Staff profile is not linked to this login.';
  end if;
  select * into srow from public.staff where id = sid;
  select * into qrow from public.queue where id = p_queue_id for update;

  if qrow.id is null then
    raise exception 'Queue item not found';
  end if;
  if qrow.status <> 'waiting' then
    raise exception 'This patient is no longer waiting';
  end if;

  select id into occupied
  from public.queue
  where called_by = sid
    and status in ('called', 'in_consult')
  for update
  limit 1;

  if occupied is not null then
    raise exception 'Finish or cancel your current consultation before calling the next patient.';
  end if;

  update public.queue
  set
    status = 'called',
    called_at = now(),
    called_by = sid,
    called_by_name = case
      when srow.role = 'doctor' then 'Dr. ' || srow.name
      else srow.name
    end
  where id = p_queue_id;

  update public.staff
  set status = 'consulting', updated_at = now()
  where id = sid;

  return json_build_object('ok', true, 'queueId', p_queue_id);
end;
$$;

create or replace function public.staff_start_consult(p_queue_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid;
begin
  if not public.is_staff() then
    raise exception 'Staff only';
  end if;
  sid := public.current_staff_id();

  update public.queue
  set status = 'in_consult', consult_started_at = now()
  where id = p_queue_id
    and called_by = sid
    and status = 'called';

  if not found then
    raise exception 'You can only start a consult for a patient you have called.';
  end if;

  return json_build_object('ok', true);
end;
$$;

create or replace function public.staff_complete_visit(
  p_queue_id uuid,
  p_findings text,
  p_impression text,
  p_plan text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid;
  srow public.staff%rowtype;
  qrow public.queue%rowtype;
begin
  if not public.is_staff() then
    raise exception 'Staff only';
  end if;
  sid := public.current_staff_id();
  select * into srow from public.staff where id = sid;
  select * into qrow from public.queue where id = p_queue_id and called_by = sid;

  if qrow.id is null then
    raise exception 'Visit not found for this clinician.';
  end if;
  if qrow.status <> 'in_consult' then
    raise exception 'Mark the patient as arrived before writing a report.';
  end if;
  if length(trim(coalesce(p_findings, ''))) < 8
     or length(trim(coalesce(p_impression, ''))) < 4
     or length(trim(coalesce(p_plan, ''))) < 8 then
    raise exception 'Please complete findings, impression, and plan.';
  end if;

  insert into public.visit_reports (
    queue_id, patient_id, staff_id, staff_name, staff_role, findings, impression, plan
  ) values (
    qrow.id,
    qrow.patient_id,
    sid,
    case when srow.role = 'doctor' then 'Dr. ' || srow.name else srow.name end,
    srow.role,
    trim(p_findings),
    trim(p_impression),
    trim(p_plan)
  );

  update public.queue
  set
    status = 'completed',
    outcome = 'seen',
    completed_at = now()
  where id = qrow.id;

  update public.staff
  set
    status = 'available',
    current_load = greatest(coalesce(current_load, 0) - 1, 0),
    updated_at = now()
  where id = sid
    and not exists (
      select 1 from public.queue
      where called_by = sid and status in ('called', 'in_consult')
    );

  return json_build_object('ok', true);
end;
$$;

create or replace function public.staff_cancel_visit(
  p_queue_id uuid,
  p_reason_code text,
  p_reason_note text default ''
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  sid uuid;
  qrow public.queue%rowtype;
  reason text;
begin
  if not public.is_staff() then
    raise exception 'Staff only';
  end if;
  sid := public.current_staff_id();
  select * into qrow from public.queue where id = p_queue_id and called_by = sid;

  if qrow.id is null then
    raise exception 'Visit not found for this clinician.';
  end if;
  if qrow.status not in ('called', 'in_consult') then
    raise exception 'This visit is no longer open.';
  end if;

  reason := case p_reason_code
    when 'no_show' then 'Did not attend'
    when 'left' then 'Left before being seen'
    when 'duplicate' then 'Duplicate check-in'
    when 'transferred' then 'Transferred to another service'
    when 'other' then coalesce(nullif(trim(p_reason_note), ''), 'Other')
    else null
  end;

  if reason is null then
    raise exception 'Choose a valid cancellation reason.';
  end if;
  if p_reason_code = 'other' and length(trim(coalesce(p_reason_note, ''))) < 4 then
    raise exception 'Please specify the cancellation reason.';
  end if;

  update public.queue
  set
    status = 'cancelled',
    outcome = p_reason_code,
    cancelled_at = now(),
    cancel_reason = case
      when p_reason_code = 'other' then trim(p_reason_note)
      else reason
    end
  where id = qrow.id;

  update public.staff
  set status = 'available', updated_at = now()
  where id = sid
    and not exists (
      select 1 from public.queue
      where called_by = sid and status in ('called', 'in_consult')
    );

  return json_build_object('ok', true);
end;
$$;

revoke all on function public.staff_call_patient(uuid) from public;
revoke all on function public.staff_start_consult(uuid) from public;
revoke all on function public.staff_complete_visit(uuid, text, text, text) from public;
revoke all on function public.staff_cancel_visit(uuid, text, text) from public;

grant execute on function public.staff_call_patient(uuid) to authenticated;
grant execute on function public.staff_start_consult(uuid) to authenticated;
grant execute on function public.staff_complete_visit(uuid, text, text, text) to authenticated;
grant execute on function public.staff_cancel_visit(uuid, text, text) to authenticated;

grant select, insert on table public.visit_reports to authenticated;

do $$
begin
  create unique index if not exists idx_queue_one_active_per_staff
    on public.queue (called_by)
    where called_by is not null and status in ('called', 'in_consult');
exception
  when others then
    null;
end $$;
