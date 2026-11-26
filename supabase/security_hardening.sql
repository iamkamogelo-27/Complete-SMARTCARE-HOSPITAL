-- =============================================================================
-- SmartCare — Security hardening (Supabase Auth + RLS)
-- Run AFTER schema.sql (and after patient_auth.sql / staff_auth.sql if you used them).
--
-- Before running:
--   Authentication → Providers → Email → disable "Confirm email" for local/demo
--   (or confirm each user email, or staff seed below will not sign in until confirmed)
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ── Link app profiles to auth.users ─────────────────────────────────────────

alter table public.patients
  add column if not exists auth_user_id uuid unique references auth.users (id) on delete cascade;

alter table public.staff
  add column if not exists auth_user_id uuid unique references auth.users (id) on delete set null;

create index if not exists idx_patients_auth_user on public.patients (auth_user_id);
create index if not exists idx_staff_auth_user on public.staff (auth_user_id);

-- Stop relying on client-side SHA-256 hashes (column may remain for old rows)
comment on column public.patients.password_hash is 'Deprecated — passwords live in auth.users';
comment on column public.staff.password_hash is 'Deprecated — passwords live in auth.users';

-- ── Helpers (security definer; locked search_path) ──────────────────────────

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff s
    where s.auth_user_id = auth.uid()
  );
$$;

create or replace function public.current_patient_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.id
  from public.patients p
  where p.auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.smartcare_ping()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select 'ok'::text;
$$;

revoke all on function public.is_staff() from public;
revoke all on function public.current_patient_id() from public;
revoke all on function public.smartcare_ping() from public;

grant execute on function public.is_staff() to authenticated;
grant execute on function public.current_patient_id() to authenticated;
grant execute on function public.smartcare_ping() to anon, authenticated;

-- Queue position for the signed-in patient (no other patients' PHI)
create or replace function public.get_my_queue_position(p_queue_id uuid default null)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  pid uuid;
  total int;
  pos int;
  qid uuid;
begin
  pid := public.current_patient_id();
  if pid is null then
    return json_build_object('position', null, 'queueLength', 0, 'queueId', null);
  end if;

  select count(*)::int into total
  from public.queue
  where status = 'waiting';

  with waiting as (
    select
      q.id,
      q.patient_id,
      q.created_at,
      case lower(coalesce(q.triage->>'urgency', 'low'))
        when 'critical' then 1
        when 'moderate' then 2
        else 3
      end as urgency_rank
    from public.queue q
    where q.status = 'waiting'
  ),
  ranked as (
    select
      w.*,
      row_number() over (order by w.urgency_rank, w.created_at)::int as rn
    from waiting w
  )
  select r.rn, r.id
  into pos, qid
  from ranked r
  where r.patient_id = pid
    and (p_queue_id is null or r.id = p_queue_id)
  order by case when p_queue_id is not null and r.id = p_queue_id then 0 else 1 end, r.rn
  limit 1;

  return json_build_object(
    'position', pos,
    'queueLength', total,
    'queueId', qid
  );
end;
$$;

revoke all on function public.get_my_queue_position(uuid) from public;
grant execute on function public.get_my_queue_position(uuid) to authenticated;

-- ── Replace open RLS policies ───────────────────────────────────────────────

alter table public.patients enable row level security;
alter table public.staff enable row level security;
alter table public.queue enable row level security;

drop policy if exists "public_patients" on public.patients;
drop policy if exists "public_staff" on public.staff;
drop policy if exists "public_queue" on public.queue;

drop policy if exists "patients_select_own" on public.patients;
drop policy if exists "patients_insert_own" on public.patients;
drop policy if exists "patients_update_own" on public.patients;
drop policy if exists "patients_staff_read" on public.patients;

drop policy if exists "staff_select_authenticated_staff" on public.staff;
drop policy if exists "staff_update_own" on public.staff;

drop policy if exists "queue_select_staff" on public.queue;
drop policy if exists "queue_select_own" on public.queue;
drop policy if exists "queue_insert_own" on public.queue;
drop policy if exists "queue_update_staff" on public.queue;

-- Patients: own profile only (staff may read for clinical context)
create policy "patients_select_own"
  on public.patients for select to authenticated
  using (auth_user_id = auth.uid() or public.is_staff());

create policy "patients_insert_own"
  on public.patients for insert to authenticated
  with check (auth_user_id = auth.uid());

create policy "patients_update_own"
  on public.patients for update to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

-- Staff: roster visible to signed-in staff only (never anon)
create policy "staff_select_authenticated_staff"
  on public.staff for select to authenticated
  using (public.is_staff());

create policy "staff_update_own"
  on public.staff for update to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

-- Queue: staff see all; patients see/insert only their rows; staff update (call)
create policy "queue_select_staff"
  on public.queue for select to authenticated
  using (public.is_staff());

create policy "queue_select_own"
  on public.queue for select to authenticated
  using (patient_id = public.current_patient_id());

create policy "queue_insert_own"
  on public.queue for insert to authenticated
  with check (patient_id = public.current_patient_id());

create policy "queue_update_staff"
  on public.queue for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ── Seed Auth users for demo staff (password: Staff@123) ────────────────────
-- Creates auth.users + auth.identities and links staff.auth_user_id.

create or replace function public.smartcare_ensure_staff_auth(
  p_email text,
  p_password text,
  p_staff_code text
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user_id uuid;
  v_encrypted text;
  v_instance_id uuid;
begin
  select id into v_user_id from auth.users where lower(email) = lower(p_email);

  if v_user_id is null then
    select id into v_instance_id from auth.instances limit 1;
    v_user_id := gen_random_uuid();
    v_encrypted := crypt(p_password, gen_salt('bf'));

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      coalesce(v_instance_id, '00000000-0000-0000-0000-000000000000'),
      v_user_id,
      'authenticated',
      'authenticated',
      lower(p_email),
      v_encrypted,
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('role', 'staff', 'staff_code', p_staff_code),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', lower(p_email), 'email_verified', true),
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    );
  else
    update auth.users
    set
      encrypted_password = crypt(p_password, gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now()
    where id = v_user_id;
  end if;

  update public.staff
  set auth_user_id = v_user_id,
      email = lower(p_email),
      password_hash = null
  where staff_code = p_staff_code;
end;
$$;

revoke all on function public.smartcare_ensure_staff_auth(text, text, text) from public;

select public.smartcare_ensure_staff_auth('sarah.johnson@smartcare.co.za', 'Staff@123', 'SC-DOC-001');
select public.smartcare_ensure_staff_auth('thabo.molefe@smartcare.co.za', 'Staff@123', 'SC-DOC-002');
select public.smartcare_ensure_staff_auth('amina.patel@smartcare.co.za', 'Staff@123', 'SC-DOC-003');
select public.smartcare_ensure_staff_auth('lindiwe.nkosi@smartcare.co.za', 'Staff@123', 'SC-NUR-001');
select public.smartcare_ensure_staff_auth('james.botha@smartcare.co.za', 'Staff@123', 'SC-NUR-002');

-- Optional: drop the seeder so it is not callable from the API
drop function if exists public.smartcare_ensure_staff_auth(text, text, text);
