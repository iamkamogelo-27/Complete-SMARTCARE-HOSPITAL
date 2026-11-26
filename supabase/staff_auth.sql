-- SmartCare — legacy staff credential columns (optional)
-- Prefer: schema.sql → security_hardening.sql on a new project.
-- security_hardening.sql creates Auth users and links staff.auth_user_id.

alter table staff
  add column if not exists email text,
  add column if not exists staff_code text,
  add column if not exists password_hash text;

create unique index if not exists idx_staff_email on staff(email);
create unique index if not exists idx_staff_code on staff(staff_code);

-- Demo roster emails / codes (Auth password Staff@123 is set in security_hardening.sql)
update staff set
  email = 'sarah.johnson@smartcare.co.za',
  staff_code = 'SC-DOC-001'
where name = 'Sarah Johnson';

update staff set
  email = 'thabo.molefe@smartcare.co.za',
  staff_code = 'SC-DOC-002'
where name = 'Thabo Molefe';

update staff set
  email = 'amina.patel@smartcare.co.za',
  staff_code = 'SC-DOC-003'
where name = 'Amina Patel';

update staff set
  email = 'lindiwe.nkosi@smartcare.co.za',
  staff_code = 'SC-NUR-001'
where name = 'Lindiwe Nkosi';

update staff set
  email = 'james.botha@smartcare.co.za',
  staff_code = 'SC-NUR-002'
where name = 'James Botha';
