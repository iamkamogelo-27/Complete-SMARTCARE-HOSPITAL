import React, { useEffect, useState } from 'react';
import { subscribeToMyQueuePosition } from '../../services/queueService';
import { subscribeToMyVisit, getPatientVisitHistory } from '../../services/visitService';
import { formatDateTime, getUrgencyColor } from '../../utils/triage';

export default function TriageResult({ triageData, patient, onReset }) {
  const [position, setPosition] = useState(triageData.queuePosition || 1);
  const [queueLength, setQueueLength] = useState(triageData.queuePosition || 1);
  const [visit, setVisit] = useState(null);
  const [latestReport, setLatestReport] = useState(null);

  const status = visit?.status || triageData.visitStatus || 'waiting';

  useEffect(() => {
    const unsubscribe = subscribeToMyQueuePosition(triageData.queueId, (live) => {
      if (live.queueLength != null) setQueueLength(live.queueLength);
      if (live.position != null) setPosition(live.position);
    });
    return unsubscribe;
  }, [triageData.queueId, patient.id]);

  useEffect(() => {
    const unsubscribe = subscribeToMyVisit(triageData.queueId, patient.id, setVisit);
    return unsubscribe;
  }, [triageData.queueId, patient.id]);

  useEffect(() => {
    if (status !== 'completed') return undefined;
    let cancelled = false;
    getPatientVisitHistory(patient.id)
      .then((rows) => {
        if (cancelled) return;
        const match = rows.find((row) => row.id === triageData.queueId);
        setLatestReport(match?.report || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, patient.id, triageData.queueId]);

  useEffect(() => {
    if (status !== 'called') return undefined;
    const node = document.querySelector('.call-banner');
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return undefined;
  }, [status]);

  const urgency = triageData.triage?.urgency || 'low';
  const color = getUrgencyColor(urgency);
  const when = formatDateTime(triageData.checkInTime);
  const clinician = visit?.called_by_name || triageData.calledByName;
  const active = status === 'waiting' || status === 'called' || status === 'in_consult';

  return (
    <div className="result-layout">
      {status === 'called' && (
        <div className="call-banner" role="status">
          <p className="call-banner-kicker">You are being called</p>
          <h2>Please go to the consultation desk now.</h2>
          <p>
            {clinician ? `${clinician} is ready for you.` : 'A clinician is ready for you.'} Bring your
            belongings and follow staff directions.
          </p>
        </div>
      )}

      {status === 'in_consult' && (
        <div className="call-banner is-consult" role="status">
          <p className="call-banner-kicker">Consultation in progress</p>
          <h2>You are with {clinician || 'the clinical team'}.</h2>
          <p>Stay with your clinician. Your visit report will appear in History when they finish.</p>
        </div>
      )}

      {status === 'cancelled' && (
        <div className="call-banner is-closed" role="status">
          <p className="call-banner-kicker">Visit closed</p>
          <h2>This check-in was cancelled.</h2>
          <p>{visit?.cancel_reason || triageData.cancelReason || 'Staff closed this visit.'} You can start a new assessment if you still need care.</p>
        </div>
      )}

      {status === 'completed' && (
        <div className="call-banner is-done" role="status">
          <p className="call-banner-kicker">Visit complete</p>
          <h2>Your clinician has finished this visit.</h2>
          <p>The report is saved in your visit history.</p>
        </div>
      )}

      <div className="card panel result-panel">
        <div className="workspace-head">
          <div>
            <p className="workspace-kicker">Step 2 of 2</p>
            <h2>Your triage result</h2>
            <p className="muted">Live priority, queue position, and call status for this visit.</p>
          </div>
          <div className="urgency-chip" style={{ borderColor: color, color }}>
            {urgency}
          </div>
        </div>

        <div className="result-banner" style={{ borderColor: color, background: `${color}14` }}>
          <div style={{ color, fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.45 }}>
            {triageData.triage?.message}
          </div>
        </div>

        {status === 'waiting' && (
          <div className="result-metrics">
            <div className="wait-box result-wait" style={{ background: `${color}12` }}>
              <div className="muted">Estimated wait</div>
              <div className="wait-number" style={{ color }}>
                {triageData.triage?.waitTime || 0}
                <span style={{ fontSize: '1.1rem', marginLeft: '0.35rem', fontWeight: 600 }}>min</span>
              </div>
              <div className="muted">Stay nearby — staff will call you when ready.</div>
            </div>

            <div className="result-queue-card">
              <div className="muted">Queue position</div>
              <div className="queue-position-display">
                <span>{position}</span>
                <span className="muted">of {queueLength}</span>
              </div>
              <div className="muted small">Updates automatically as patients are called.</div>
            </div>
          </div>
        )}

        <div className="result-grid">
          <div>
            <p>
              <strong>Patient</strong>
              <br />
              {patient.name}
            </p>
            {(patient.dateOfBirthLabel || patient.age != null) && (
              <p>
                <strong>Date of birth</strong>
                <br />
                {patient.dateOfBirthLabel || '—'}
                {patient.age != null ? ` · ${patient.age} years` : ''}
              </p>
            )}
            <p>
              <strong>Checked in</strong>
              <br />
              {when.time} · {when.date}
            </p>
            <p>
              <strong>Department</strong>
              <br />
              {triageData.triage?.department || 'General'}
            </p>
          </div>
          <div>
            <p>
              <strong>Urgency</strong>
              <br />
              <span style={{ color, fontWeight: 800 }}>{urgency.toUpperCase()}</span>
            </p>
            <p>
              <strong>Symptom</strong>
              <br />
              {(triageData.symptoms?.primaryLabel || triageData.symptoms?.primary || '').replace(/_/g, ' ')}
            </p>
            <p>
              <strong>Severity</strong>
              <br />
              {triageData.symptoms?.severity ?? '—'}/10
            </p>
          </div>
        </div>

        {latestReport && (
          <div className="visit-report-card">
            <h3>Clinician report</h3>
            <p><strong>Seen by</strong><br />{latestReport.staff_name}</p>
            <p><strong>Impression</strong><br />{latestReport.impression}</p>
            <p><strong>Findings</strong><br />{latestReport.findings}</p>
            <p><strong>Plan</strong><br />{latestReport.plan}</p>
          </div>
        )}

        {status === 'waiting' && (
          <div className="tips-panel">
            <h3>While you wait</h3>
            <ul className="tips">
              {urgency === 'critical' && (
                <>
                  <li>Go to the emergency desk if your condition worsens.</li>
                  <li>Do not leave the waiting area.</li>
                </>
              )}
              {urgency === 'moderate' && (
                <>
                  <li>Remain in the waiting area.</li>
                  <li>Tell a nurse if symptoms get worse.</li>
                </>
              )}
              {urgency === 'low' && (
                <>
                  <li>Please take a seat in the waiting area.</li>
                  <li>You will be called when a clinician is available.</li>
                </>
              )}
            </ul>
          </div>
        )}

        <button type="button" className="btn secondary" onClick={onReset} disabled={active}>
          {active ? 'Finish this visit before starting another' : 'Start another assessment'}
        </button>
      </div>
    </div>
  );
}
