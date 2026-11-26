import React from 'react';

const ROLE_LABELS = {
  patient: 'Patient portal',
  staff: 'Staff portal'
};

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatShortName(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

function HomeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 11.5 12 4l8 7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 10.5V19h10v-8.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3.5" width="6" height="17" rx="1.2" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3.5" y="9" width="17" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M12 8v4.2L15 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Navbar({
  role,
  connected,
  patientUser,
  staffUser,
  patientSection,
  onOpenCare,
  onOpenHistory,
  onChangeRole,
  onPatientLogout,
  onStaffLogout
}) {
  const isPatient = role === 'patient';
  const activeUser = isPatient ? patientUser : staffUser;

  const fullName = activeUser
    ? isPatient
      ? patientUser.name
      : `${staffUser.role === 'doctor' ? 'Dr. ' : ''}${staffUser.name}`
    : null;

  const shortName = fullName ? formatShortName(fullName.replace(/^Dr\.\s/, '')) : null;
  const shownName = fullName?.startsWith('Dr. ') ? `Dr. ${shortName}` : shortName;

  return (
    <nav className="navbar portal-nav" aria-label="Portal navigation">
      <div className="logo">
        <span className="logo-mark">SC</span>
        <div>
          <div className="logo-title">SmartCare</div>
          <div className="logo-sub">{ROLE_LABELS[role] || 'Hospital System'}</div>
        </div>
      </div>

      <div className="nav-toolbar">
        {fullName && (
          <div className="nav-user" title={fullName}>
            <span className="nav-avatar" aria-hidden="true">
              {getInitials(fullName.replace(/^Dr\.\s/, ''))}
            </span>
            <span className="nav-user-name">{shownName}</span>
          </div>
        )}

        <div className="nav-links" role="group" aria-label="Portal actions">
          {isPatient && patientUser && (
            <>
              <button
                type="button"
                className={`nav-link ${patientSection === 'care' ? 'is-active' : ''}`}
                aria-current={patientSection === 'care' ? 'page' : undefined}
                onClick={onOpenCare}
              >
                <CareIcon />
                Care
              </button>
              <button
                type="button"
                className={`nav-link ${patientSection === 'history' ? 'is-active' : ''}`}
                aria-current={patientSection === 'history' ? 'page' : undefined}
                onClick={onOpenHistory}
              >
                <HistoryIcon />
                History
              </button>
              <span className="nav-sep" aria-hidden="true" />
            </>
          )}
          <button type="button" className="nav-link" onClick={onChangeRole}>
            <HomeIcon />
            Home
          </button>
          {activeUser && (
            <>
              <span className="nav-sep" aria-hidden="true" />
              <button
                type="button"
                className="nav-link"
                onClick={isPatient ? onPatientLogout : onStaffLogout}
              >
                Log out
              </button>
            </>
          )}
        </div>

        <span
          className={`nav-live ${connected ? 'is-on' : 'is-off'}`}
          title={connected ? 'Connected to SmartCare' : 'Connection unavailable'}
        >
          <span className="nav-live-dot" aria-hidden="true" />
          {connected ? 'Live' : 'Offline'}
        </span>
      </div>
    </nav>
  );
}
