-- SmartCare — patient date of birth (derived from SA ID at signup)
-- Run once in Supabase SQL Editor after schema / security hardening.

alter table public.patients
  add column if not exists date_of_birth date;

comment on column public.patients.date_of_birth is
  'Date of birth from SA ID (YYMMDD) or passport signup form';
