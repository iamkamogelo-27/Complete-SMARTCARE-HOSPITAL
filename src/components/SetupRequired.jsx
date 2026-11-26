import React from 'react';

export default function SetupRequired() {
  return (
    <div className="setup-screen">
      <div className="setup-backdrop" aria-hidden="true" />
      <div className="setup-card">
        <div className="logo">
          <span className="logo-mark setup-logo">SC</span>
          <div>
            <div className="logo-title">SmartCare</div>
            <div className="logo-sub">Hospital System</div>
          </div>
        </div>
        <h1>Connect SmartCare</h1>
        <p className="muted">
          Link your Supabase project to enable secure patient Auth, triage queue, and staff access.
        </p>

        <ol className="setup-steps">
          <li>
            Create a project at{' '}
            <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
              supabase.com/dashboard
            </a>
          </li>
          <li>
            Open <strong>SQL Editor</strong> and run, in order:
            <br />
            <code>supabase/schema.sql</code>
            <br />
            <code>supabase/security_hardening.sql</code>
          </li>
          <li>
            In <strong>Authentication → Providers → Email</strong>, turn off{' '}
            <strong>Confirm email</strong> for local / coursework demos
          </li>
          <li>
            Copy your Project URL and anon key from <strong>Project Settings → API</strong>
          </li>
          <li>
            Add a <code>.env</code> file in the project root:
            <pre>{`REACT_APP_SUPABASE_URL=https://xxxxx.supabase.co
REACT_APP_SUPABASE_ANON_KEY=eyJhbGciOi...`}</pre>
          </li>
          <li>
            Restart with <code>npm start</code>
          </li>
        </ol>

        <p className="setup-note">
          When connected, the status indicator will show <strong>Live</strong>. Full setup notes are
          in <code>README.md</code>.
        </p>
      </div>
    </div>
  );
}
