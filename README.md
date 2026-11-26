# SmartCare Hospital

AI-assisted triage and live queue for a coursework hospital portal.  
React 18 (Create React App) + Supabase (Auth, Postgres, Realtime).

## What you get

- **Patient portal** — sign up / sign in, symptom assessment, triage result, live queue position, call alert, visit history with clinician reports  
- **Staff portal** — secure login (email + staff code + password), live queue, one consultation at a time, call / arrive / report / cancel  
- **Supabase Auth** — passwords stored in `auth.users` (not compared in the browser)  
- **Row Level Security** — anon key cannot dump patients, hashes, or the full queue  

## Prerequisites

- Node.js 18+  
- A [Supabase](https://supabase.com) project  

## Setup (do this in order)

### 1. Install

```bash
npm install
```

### 2. Database

In the Supabase **SQL Editor**, run **in this order**:

1. `supabase/schema.sql` — tables, indexes, realtime, seed staff roster  
2. `supabase/security_hardening.sql` — Auth link columns, RLS, demo staff Auth users, `smartcare_ping`  
3. `supabase/visit_flow.sql` — call occupancy, visit reports, cancel / no-show (required for History and Call)  

Optional legacy helpers (usually skip on a fresh project):

- `supabase/patient_auth.sql`  
- `supabase/staff_auth.sql`  

### 3. Auth setting (required for local demo)

**Authentication → Providers → Email → Confirm email → Off**

If confirm email stays on, patient sign-up cannot create a profile in one step (no session → RLS blocks insert).

### 4. Environment

Copy `.env.example` to `.env` and fill in **Project Settings → API**:

```env
REACT_APP_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
REACT_APP_SUPABASE_ANON_KEY=YOUR_ANON_KEY_HERE
```

Never put the **service role** key in this app.

### 5. Run

```bash
npm start
```

Production build:

```bash
npm run build
```

## Demo staff accounts

Password for all seeded clinicians: **`Staff@123`**

| Name | Email | Staff code |
|------|--------|------------|
| Sarah Johnson | sarah.johnson@smartcare.co.za | SC-DOC-001 |
| Thabo Molefe | thabo.molefe@smartcare.co.za | SC-DOC-002 |
| Amina Patel | amina.patel@smartcare.co.za | SC-DOC-003 |
| Lindiwe Nkosi | lindiwe.nkosi@smartcare.co.za | SC-NUR-001 |
| James Botha | james.botha@smartcare.co.za | SC-NUR-002 |

These Auth users are created when you run `security_hardening.sql`.

## Patient password reset

1. Patient portal → **Sign In** → **Forgot password?**
2. Enter email → Supabase sends a reset link
3. Open the link (returns to the app) → set a new password

In Supabase: **Authentication → URL Configuration**, set **Site URL** to your app origin (e.g. `http://localhost:3000`) and add the same URL under **Redirect URLs**.

Optional column for DOB storage: run `supabase/patient_dob.sql` once (also included in fresh `schema.sql`).

## Security model (short)

| Before hardening | After hardening |
|------------------|-----------------|
| Open RLS (`using (true)`) | Patients see own data; staff see clinical queue/roster |
| Client SHA-256 compare | Supabase Auth `signInWithPassword` |
| Session lost on refresh | Session persisted in `localStorage` |
| `select *` on staff could include hashes | App selects safe columns only; hashes not used |

The **anon key is still public** (normal for Supabase). Protection comes from **RLS + Auth**, not from hiding the key.

## Patient accounts note

Accounts created **before** Auth hardening (old `password_hash` only) will not sign in with the new flow. Register again after running `security_hardening.sql`, or link them manually in Supabase.

## Project map

```
src/
  App.jsx                 # Portal shell + session restore
  components/             # Landing, patient, staff UI
  services/               # Auth, queue, staff (Supabase)
  utils/                  # Validation + triage rules
supabase/
  schema.sql
  security_hardening.sql  # Required
  visit_flow.sql          # Required for call occupancy + reports
  patient_auth.sql        # Legacy optional
  staff_auth.sql          # Legacy optional
```

## Coursework / submission tips

1. Keep `.env` out of zip submissions if the brief forbids secrets; include `.env.example`.  
2. Screenshot or note that `security_hardening.sql` was applied.  
3. Demo path: Patient sign-up → assessment → result → Staff login → Call patient → patient sees the call → Patient has arrived → write report (or cancel no-show) → patient History.  

## License

Private coursework project (Group 5 — COSC 300).
