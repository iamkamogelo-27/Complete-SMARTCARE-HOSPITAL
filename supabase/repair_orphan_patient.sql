-- SmartCare — link orphan patient rows / repair half-finished sign-ups
-- Run once in SQL Editor if Sign Up still fails after the app fix.

-- 1) Confirm all Auth emails (demo)
update auth.users
set
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  updated_at = now()
where email_confirmed_at is null;

-- 2) RPC: signed-in user can claim an old patients row that matches their email
create or replace function public.link_patient_profile(p_email text)
returns public.patients
language plpgsql
security definer
set search_path = public
as $$
declare
  row public.patients;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  update public.patients p
  set auth_user_id = auth.uid()
  where lower(p.email) = lower(p_email)
    and (p.auth_user_id is null or p.auth_user_id = auth.uid())
  returning * into row;

  if row.id is null then
    return null;
  end if;

  return row;
end;
$$;

revoke all on function public.link_patient_profile(text) from public;
grant execute on function public.link_patient_profile(text) to authenticated;
