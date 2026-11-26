import React, { useEffect, useState } from 'react';
import { getPatientVisitHistory } from '../../services/visitService';
import { formatDateTime, getUrgencyColor } from '../../utils/triage';

const OUTCOME = {
  seen: 'Completed',
  no_show: 'Did not attend',
  left: 'Left before being seen',
  duplicate: 'Duplicate check-in',
  transferred: 'Transferred',
  other: 'Cancelled',
  waiting: 'Waiting',
  called: 'Called',
  in_consult: 'In consultation',
  completed: 'Completed',
  cancelled: 'Cancelled'
};

function symptomLabel(visit) {
  return (visit.symptoms?.primaryLabel || visit.symptoms?.primary || 'Symptom').replace(/_/g, ' ');
}

export default function VisitHistory({ patient, onBack }) {
  const [rows, setRows] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getPatientVisitHistory(patient.id)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError('Could not load visit history.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [patient.id]);

  return (
    <div className="workspace-layout">
      <div className="card panel workspace-panel">
        <div className="workspace-head">
          <div>
            <p className="workspace-kicker">Records</p>
            <h2>Visit history</h2>
            <p className="muted">Every check-in, call, report, and cancellation for {patient.name}.</p>
          </div>
          {onBack && (
            <button type="button" className="btn secondary compact" onClick={onBack}>
              Back to care
            </button>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <p className="muted">Loading visits…</p>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <p className="muted">No visits yet. Complete a symptom assessment to start your record.</p>
          </div>
        ) : (
          <ol className="history-list">
            {rows.map((visit) => {
              const urgency = visit.triage?.urgency || 'low';
              const color = getUrgencyColor(urgency);
              const when = formatDateTime(visit.created_at);
              const open = openId === visit.id;
              const outcomeKey = visit.outcome || visit.status;
              return (
                <li key={visit.id} className="history-item">
                  <button
                    type="button"
                    className="history-summary"
                    onClick={() => setOpenId(open ? null : visit.id)}
                  >
                    <span className="history-when">
                      {when.date}
                      <small>{when.time}</small>
                    </span>
                    <span className="history-main">
                      <strong>{symptomLabel(visit)}</strong>
                      <span className="muted small">
                        {visit.triage?.department || 'General'} · {(urgency || '').toUpperCase()}
                      </span>
                    </span>
                    <span className="history-tag" style={{ borderColor: color, color }}>
                      {OUTCOME[outcomeKey] || visit.status}
                    </span>
                  </button>

                  {open && (
                    <div className="history-detail">
                      <p>
                        <strong>Triage</strong>
                        <br />
                        {visit.triage?.message || '—'}
                      </p>
                      {visit.symptoms?.details && (
                        <p>
                          <strong>Details given</strong>
                          <br />
                          {visit.symptoms.details}
                        </p>
                      )}
                      {visit.called_by_name && (
                        <p>
                          <strong>Clinician</strong>
                          <br />
                          {visit.called_by_name}
                        </p>
                      )}
                      <p>
                        <strong>Times</strong>
                        <br />
                        Checked in {when.full}
                        {visit.called_at ? ` · Called ${formatDateTime(visit.called_at).full}` : ''}
                        {visit.consult_started_at
                          ? ` · Consultation ${formatDateTime(visit.consult_started_at).full}`
                          : ''}
                        {visit.completed_at ? ` · Completed ${formatDateTime(visit.completed_at).full}` : ''}
                        {visit.cancelled_at ? ` · Closed ${formatDateTime(visit.cancelled_at).full}` : ''}
                      </p>
                      {visit.cancel_reason && (
                        <p>
                          <strong>Closed because</strong>
                          <br />
                          {visit.cancel_reason}
                        </p>
                      )}
                      {visit.report ? (
                        <div className="visit-report-card">
                          <h3>Clinical report</h3>
                          <p>
                            <strong>Seen by</strong>
                            <br />
                            {visit.report.staff_name}
                            {visit.report.created_at
                              ? ` · ${formatDateTime(visit.report.created_at).full}`
                              : ''}
                          </p>
                          <p>
                            <strong>Impression</strong>
                            <br />
                            {visit.report.impression}
                          </p>
                          <p>
                            <strong>Findings</strong>
                            <br />
                            {visit.report.findings}
                          </p>
                          <p>
                            <strong>Plan and advice</strong>
                            <br />
                            {visit.report.plan}
                          </p>
                        </div>
                      ) : visit.status === 'completed' ? (
                        <p className="muted small">Report is not available for this visit.</p>
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
