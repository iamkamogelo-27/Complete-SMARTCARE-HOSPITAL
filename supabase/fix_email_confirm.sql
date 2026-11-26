-- SmartCare — fix "email confirmation required" for local/coursework demos
-- Run once in Supabase SQL Editor AFTER or AFTER trying to sign in again.
--
-- Also do this in the dashboard (required so new sign-ups get a session):
--   Authentication → Providers → Email → Confirm email → OFF → Save

-- Confirm every Auth user that is still waiting on email
update auth.users
set
  email_confirmed_at = coalesce(email_confirmed_at, now()),
  updated_at = now()
where email_confirmed_at is null;

-- Optional check: you should see confirmed timestamps
-- select email, email_confirmed_at from auth.users order by created_at desc;
