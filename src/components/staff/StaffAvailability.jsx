import React from 'react';

const statusLabel = {
  available: 'Available',
  consulting: 'Consulting',
  busy: 'Busy',
  offline: 'Offline'
};

export default function StaffAvailability({ staff }) {
  const doctors = staff.filter((s) => s.role === 'doctor');
  const nurses = staff.filter((s) => s.role === 'nurse');

  const renderList = (list, prefix = '') =>
    list.length === 0 ? (
      <p className="muted empty-inline">None on duty</p>
    ) : (
      list.map((member) => (
        <div key={member.id} className="staff-item">
          <div>
            <strong>
              {prefix}
              {member.name}
            </strong>
            <div className="muted small">
              {(member.specialization || 'general').toUpperCase()} · Load{' '}
              {member.current_load ?? 0}/{member.max_load ?? 4}
            </div>
          </div>
          <span className={`status-pill status-${member.status}`}>
            {statusLabel[member.status] || member.status}
          </span>
        </div>
      ))
    );

  return (
    <div className="card panel dash-panel">
      <div className="dash-panel-head">
        <div>
          <h2>Staff on duty</h2>
          <p className="muted small">Live availability across clinical roles</p>
        </div>
      </div>
      <h3 className="section-h">Doctors</h3>
      <div className="staff-list">{renderList(doctors, 'Dr. ')}</div>
      <h3 className="section-h">Nurses</h3>
      <div className="staff-list">{renderList(nurses)}</div>
    </div>
  );
}
