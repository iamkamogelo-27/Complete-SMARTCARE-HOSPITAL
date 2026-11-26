-- SmartCare — legacy patient columns (optional)
-- Prefer: schema.sql → security_hardening.sql on a new project.
-- This file only adds the old password_hash column if you still need it for migration.

alter table patients
  add column if not exists password_hash text;

create unique index if not exists idx_patients_email on patients(email);

-- Passwords are now stored in auth.users after security_hardening.sql.
