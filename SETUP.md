# SmartCare Hospital — Supabase Setup

Full steps also live in `README.md`. Short version:

## 1. Create a Supabase project
1. Go to [supabase.com/dashboard](https://supabase.com/dashboard)
2. **New project** → name + region → wait until ready

## 2. Run SQL (order matters)
1. Open **SQL Editor → New query**
2. Run `supabase/schema.sql`
3. Run `supabase/security_hardening.sql` (Auth users, RLS, ping function)
4. Run `supabase/visit_flow.sql` (one consult at a time, reports, cancel / no-show)
5. If your project already existed before DOB support, also run `supabase/patient_dob.sql`

## 3. Auth setting for coursework demos
**Authentication → Providers → Email → Confirm email → Off**

## 4. API keys → `.env`
From **Project Settings → API**:

```
REACT_APP_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
REACT_APP_SUPABASE_ANON_KEY=YOUR_ANON_KEY_HERE
```

Never commit `.env` (already in `.gitignore`). Never use the service role key in the React app.

## 5. Start
```bash
npm install
npm start
```

## Demo staff (after security_hardening.sql)
Password: `Staff@123`  
Example: `sarah.johnson@smartcare.co.za` / `SC-DOC-001`

## Already had the old open schema?
Run `security_hardening.sql` then `visit_flow.sql` on that project. Hardening replaces open RLS and links staff to Auth. Visit flow adds occupancy, reports, and cancel reasons.  
Old patient accounts that only had `password_hash` need to **sign up again**.
