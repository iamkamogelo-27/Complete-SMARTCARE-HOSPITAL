import React from 'react';

function PatientIcon() {
  return (
    <svg className="role-icon-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M5 19.5c1.4-3.2 3.8-4.8 7-4.8s5.6 1.6 7 4.8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StaffIcon() {
  return (
    <svg className="role-icon-svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect x="5.5" y="11" width="13" height="9" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 14v3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10.5 15.5h3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export default function LandingPage({ onSelectRole, connected }) {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="logo">
          <span className="logo-mark">SC</span>
          <div>
            <div className="logo-title">SmartCare</div>
            <div className="logo-sub">Hospital System</div>
          </div>
        </div>
        <span className={`mode-pill ${connected ? 'live' : 'offline'}`}>
          {connected ? 'Connected' : 'Offline'}
        </span>
      </header>

      <section className="landing-hero-plane">
        <div className="landing-hero-media" aria-hidden="true" />
        <div className="landing-hero-content">
          <h1 className="landing-brand">SmartCare</h1>
          <p className="landing-headline">
            Intelligent triage and live queue care for every patient visit.
          </p>
          <p className="landing-lead">
            Choose your portal to continue — secure access for patients and clinical staff.
          </p>

          <div className="landing-cta-row" aria-label="Choose your role">
            <button
              type="button"
              className="role-card"
              onClick={() => onSelectRole('patient')}
            >
              <PatientIcon />
              <h2>Patient</h2>
              <p>Sign in, report symptoms, and receive your triage priority with queue position.</p>
              <span className="role-cta">Continue as patient →</span>
            </button>

            <button
              type="button"
              className="role-card"
              onClick={() => onSelectRole('staff')}
            >
              <StaffIcon />
              <h2>Staff</h2>
              <p>Access the live queue, urgency levels, and on-duty clinical availability.</p>
              <span className="role-cta">Continue as staff →</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
