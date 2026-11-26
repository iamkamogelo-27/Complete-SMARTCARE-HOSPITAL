-- SmartCare Hospital — base schema
-- Run ONCE in a new Supabase project: SQL Editor → New query → Run
-- Then run security_hardening.sql (required for Auth + RLS).

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists patients (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  id_number     text,
  phone         text not null unique,
  age           integer,
  date_of_birth date,
  email         text unique,
  password_hash text, -- deprecated after security_hardening.sql
  auth_user_id  uuid unique,
  created_at    timestamptz not null default now()
);

create table if not exists staff (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  role            text not null check (role in ('doctor', 'nurse')),
  specialization  text not null default 'general',
  status          text not null default 'available'
                    check (status in ('available', 'busy', 'consulting', 'offline')),
  current_load    integer not null default 0,
  max_load        integer not null default 4,
  email           text unique,
  staff_code      text unique,
  password_hash   text, -- deprecated after security_hardening.sql
  auth_user_id    uuid unique,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists queue (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid references patients(id) on delete set null,
  patient_name text not null,
  patient_age  integer,
  symptoms     jsonb not null default '{}',
  triage       jsonb not null default '{}',
  status       text not null default 'waiting'
                 check (status in ('waiting', 'called', 'in_consult', 'completed', 'cancelled')),
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  called_at    timestamptz,
  called_by    uuid references staff(id) on delete set null,
  called_by_name text,
  consult_started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  outcome      text
);

-- ── Indexes ─────────────────────────────────────────────────────────────────

create index if not exists idx_patients_phone  on patients(phone);
create unique index if not exists idx_patients_email on patients(email);
create index if not exists idx_queue_status    on queue(status);
create index if not exists idx_queue_created   on queue(created_at desc);
create unique index if not exists idx_staff_email on staff(email);
create unique index if not exists idx_staff_code on staff(staff_code);

-- ── Realtime (live staff dashboard) ────────────────────────────────────────

do $$ begin
  alter publication supabase_realtime add table queue;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table staff;
exception when duplicate_object then null;
end $$;

-- Temporary open policies so the project boots before hardening.
-- REPLACE these by running security_hardening.sql immediately after.

alter table patients enable row level security;
alter table staff    enable row level security;
alter table queue    enable row level security;

drop policy if exists "public_patients" on patients;
drop policy if exists "public_staff"    on staff;
drop policy if exists "public_queue"    on queue;

create policy "public_patients" on patients for all using (true) with check (true);
create policy "public_staff"    on staff    for all using (true) with check (true);
create policy "public_queue"    on queue    for all using (true) with check (true);

-- ── Initial staff roster (Auth passwords set in security_hardening.sql) ─────

insert into staff (name, role, specialization, status, current_load, max_load, email, staff_code) values
  ('Sarah Johnson', 'doctor', 'emergency',  'available',  1, 4, 'sarah.johnson@smartcare.co.za', 'SC-DOC-001'),
  ('Thabo Molefe',  'doctor', 'cardiology', 'consulting', 2, 4, 'thabo.molefe@smartcare.co.za',  'SC-DOC-002'),
  ('Amina Patel',   'doctor', 'general',    'available',  0, 4, 'amina.patel@smartcare.co.za',   'SC-DOC-003'),
  ('Lindiwe Nkosi', 'nurse',  'emergency',  'available',  1, 6, 'lindiwe.nkosi@smartcare.co.za', 'SC-NUR-001'),
  ('James Botha',   'nurse',  'general',    'busy',       5, 6, 'james.botha@smartcare.co.za',   'SC-NUR-002')
on conflict do nothing;

-- NEXT: run security_hardening.sql
