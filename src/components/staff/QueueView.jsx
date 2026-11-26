import React, { useState } from 'react';
import {
  staffCallPatient,
  staffStartConsult,
  staffCompleteVisit,
  staffCancelVisit
} from '../../services/visitService';
import { formatDateTime, getUrgencyColor } from '../../utils/triage';
import { CANCEL_REASONS } from '../../utils/constants';

const REPORT_INIT = { findings: '', impression: '', plan: '' };

export default function QueueView({ queue, consult, staffUser, onChanged }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [panel, setPanel] = useState(null);
  const [report, setReport] = useState(REPORT_INIT);
  const [cancelCode, setCancelCode] = useState('no_show');
  const [cancelNote, setCancelNote] = useState('');

  const occupied = Boolean(consult);
  const nameOf = (item) => item?.patient_name || item?.patientName || 'Patient';

  const run = async (key, action, successMessage) => {
    setError('');
    setNotice('');
    setBusy(key);
    try {
      await action();
      setPanel(null);
      setReport(REPORT_INIT);
      setCancelNote('');
      setCancelCode('no_show');
      onChanged?.();
      if (successMessage) setNotice(successMessage);
    } catch (err) {
      console.error(err);
      setError(err?.message || 'That action could not be completed.');
    } finally {
      setBusy('');
    }
  };

  const handleCall = (item) => {
    if (occupied) {
      setError('Finish or cancel the current consultation before calling the next patient.');
      return;
    }
    run(
      `call-${item.id}`,
      () => staffCallPatient(item.id),
      `${nameOf(item)} has been called. They will see this on their portal immediately.`
    );
  };

  const handleStart = () =>
    run('start', () => staffStartConsult(consult.id), 'Consultation started.');

  const handleComplete = (e) => {
    e.preventDefault();
    run('complete', () => staffCompleteVisit(consult.id, report), 'Visit report saved to the patient history.');
  };

  const handleCancel = (e) => {
    e.preventDefault();
    run(
      'cancel',
      () => staffCancelVisit(consult.id, cancelCode, cancelNote),
      'Visit closed. You can call the next patient.'
    );
  };

  return (
    <div className="card panel dash-panel">
      <div className="dash-panel-head">
        <div>
          <h2>Active queue</h2>
          <p className="muted small">
            {queue.length} waiting · one consultation at a time for {staffUser?.role === 'doctor' ? 'Dr. ' : ''}
            {staffUser?.name || 'you'}
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="alert-close" onClick={() => setError('')}>
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="alert alert-success" role="status">
          <span>{notice}</span>
          <button type="button" className="alert-close" onClick={() => setNotice('')}>
            ×
          </button>
        </div>
      )}

      {consult && (
        <div className={`consult-card status-${consult.status}`}>
          <div className="consult-card-top">
            <div>
              <p className="consult-kicker">
                {consult.status === 'in_consult' ? 'In consultation' : 'Called — waiting to arrive'}
              </p>
              <h3>{nameOf(consult)}</h3>
              <p className="muted small">
                {(consult.symptoms?.primaryLabel || consult.symptoms?.primary || '').replace(/_/g, ' ')} ·{' '}
                {(consult.triage?.urgency || 'low').toUpperCase()} · {consult.triage?.department || 'General'}
                {consult.called_at ? ` · called ${formatDateTime(consult.called_at).time}` : ''}
              </p>
            </div>
            <span className={`consult-flag ${consult.status}`}>
              {consult.status === 'in_consult' ? 'In bay' : 'Called'}
            </span>
          </div>

          {consult.status === 'called' && (
            <p className="occupancy-note">
              This patient can see they are being called. Confirm arrival, or cancel if they did not attend —
              then you may call the next person.
            </p>
          )}

          <div className="consult-actions">
            {consult.status === 'called' && (
              <button
                type="button"
                className="btn primary compact"
                disabled={Boolean(busy)}
                onClick={handleStart}
              >
                {busy === 'start' ? 'Starting…' : 'Patient has arrived'}
              </button>
            )}
            {consult.status === 'in_consult' && (
              <button
                type="button"
                className="btn primary compact"
                disabled={Boolean(busy)}
                onClick={() => setPanel(panel === 'report' ? null : 'report')}
              >
                Write report
              </button>
            )}
            <button
              type="button"
              className="btn secondary compact"
              disabled={Boolean(busy)}
              onClick={() => setPanel(panel === 'cancel' ? null : 'cancel')}
            >
              Cancel visit
            </button>
          </div>

          {panel === 'report' && consult.status === 'in_consult' && (
            <form className="consult-form" onSubmit={handleComplete}>
              <p className="muted small">This report is saved to the patient’s visit history.</p>
              <label>
                Clinical findings *
                <textarea
                  rows="3"
                  required
                  minLength={8}
                  value={report.findings}
                  onChange={(e) => setReport((p) => ({ ...p, findings: e.target.value }))}
                  placeholder="Examination, observations, vital signs…"
                />
              </label>
              <label>
                Impression *
                <input
                  required
                  minLength={4}
                  value={report.impression}
                  onChange={(e) => setReport((p) => ({ ...p, impression: e.target.value }))}
                  placeholder="Working diagnosis or impression"
                />
              </label>
              <label>
                Plan and advice *
                <textarea
                  rows="3"
                  required
                  minLength={8}
                  value={report.plan}
                  onChange={(e) => setReport((p) => ({ ...p, plan: e.target.value }))}
                  placeholder="Treatment, follow-up, safety-netting…"
                />
              </label>
              <button type="submit" className="btn primary" disabled={busy === 'complete'}>
                {busy === 'complete' ? 'Saving…' : 'Complete visit and save report'}
              </button>
            </form>
          )}

          {panel === 'cancel' && (
            <form className="consult-form" onSubmit={handleCancel}>
              <p className="muted small">Closes this slot so you can call the next patient.</p>
              <label>
                Reason *
                <select value={cancelCode} onChange={(e) => setCancelCode(e.target.value)}>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              {cancelCode === 'other' && (
                <label>
                  Specify *
                  <input
                    required
                    minLength={4}
                    value={cancelNote}
                    onChange={(e) => setCancelNote(e.target.value)}
                    placeholder="Brief reason"
                  />
                </label>
              )}
              <button type="submit" className="btn secondary" disabled={busy === 'cancel'}>
                {busy === 'cancel' ? 'Closing…' : 'Close visit'}
              </button>
            </form>
          )}
        </div>
      )}

      {queue.length === 0 ? (
        <div className="empty-state">
          <p className="muted">No patients in the queue right now.</p>
        </div>
      ) : (
        <div className={`queue-list ${occupied ? 'is-held' : ''}`}>
          {occupied && (
            <p className="occupancy-note">
              Call is locked until this consultation is completed or cancelled.
            </p>
          )}
          {queue.map((item) => {
            const urgency = item.triage?.urgency || 'low';
            const color = getUrgencyColor(urgency);
            const blocked = occupied || Boolean(busy);
            return (
              <div key={item.id} className={`queue-item urgency-row-${urgency}`}>
                <div>
                  <div className="queue-top">
                    <span className="pos">#{item.position}</span>
                    <strong>{nameOf(item)}</strong>
                    <span className="urgency-tag" style={{ background: color }}>
                      {urgency}
                    </span>
                  </div>
                  <div className="muted small">
                    {(item.symptoms?.primaryLabel || item.symptoms?.primary || '').replace(/_/g, ' ')} · ~
                    {item.triage?.waitTime || '—'} min · {item.triage?.department || 'General'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn primary compact"
                  disabled={blocked}
                  title={occupied ? 'Complete or cancel the current consultation first' : 'Call this patient'}
                  onClick={() => handleCall(item)}
                >
                  {busy === `call-${item.id}` ? 'Calling…' : 'Call patient'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
