import { supabase } from '../lib/supabase';
import { getQueue } from './queueService';

function rpcMessage(error, fallback) {
  const msg = String(error?.message || '');
  if (msg.toLowerCase().includes('could not find the function') || error?.code === 'PGRST202') {
    return 'Visit flow is not set up yet. Run supabase/visit_flow.sql in the Supabase SQL Editor.';
  }
  return msg || fallback;
}

export function mapQueueToTriageData(row) {
  if (!row) return null;
  return {
    patientId: row.patient_id,
    checkInTime: row.created_at,
    symptoms: row.symptoms || {},
    triage: row.triage || {},
    queuePosition: row.position || 1,
    queueId: row.id,
    visitStatus: row.status,
    calledByName: row.called_by_name || '',
    cancelReason: row.cancel_reason || '',
    outcome: row.outcome || ''
  };
}

export function playCallCue() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tone = (start, freq, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    };
    tone(now, 784, 0.16);
    tone(now + 0.2, 988, 0.28);
    window.setTimeout(() => ctx.close(), 900);
  } catch {
    /* Banner still shows if the browser blocks audio. */
  }
}

export async function getMyActiveVisit(patientId) {
  const { data, error } = await supabase
    .from('queue')
    .select('*')
    .eq('patient_id', patientId)
    .in('status', ['waiting', 'called', 'in_consult'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

export async function getQueueVisit(queueId, patientId) {
  const query = supabase.from('queue').select('*').eq('id', queueId);
  const { data, error } = patientId
    ? await query.eq('patient_id', patientId).maybeSingle()
    : await query.maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function getPatientVisitHistory(patientId) {
  const { data: visits, error: visitError } = await supabase
    .from('queue')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (visitError) throw visitError;

  let reports = [];
  const { data: reportRows, error: reportError } = await supabase
    .from('visit_reports')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (!reportError) reports = reportRows || [];

  const byQueue = new Map(reports.map((r) => [r.queue_id, r]));
  return (visits || []).map((visit) => ({
    ...visit,
    report: byQueue.get(visit.id) || null
  }));
}

export async function getStaffActiveConsult(staffId) {
  const { data, error } = await supabase
    .from('queue')
    .select('*')
    .eq('called_by', staffId)
    .in('status', ['called', 'in_consult'])
    .order('called_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (String(error.message || '').includes('called_by') || error.code === '42703') {
      return null;
    }
    throw error;
  }
  return data || null;
}

export async function staffCallPatient(queueId) {
  const { error } = await supabase.rpc('staff_call_patient', { p_queue_id: queueId });
  if (error) throw new Error(rpcMessage(error, 'Could not call this patient.'));
  return true;
}

export async function staffStartConsult(queueId) {
  const { error } = await supabase.rpc('staff_start_consult', { p_queue_id: queueId });
  if (error) throw new Error(rpcMessage(error, 'Could not start the consultation.'));
  return true;
}

export async function staffCompleteVisit(queueId, { findings, impression, plan }) {
  const { error } = await supabase.rpc('staff_complete_visit', {
    p_queue_id: queueId,
    p_findings: findings,
    p_impression: impression,
    p_plan: plan
  });
  if (error) throw new Error(rpcMessage(error, 'Could not save the visit report.'));
  return true;
}

export async function staffCancelVisit(queueId, reasonCode, reasonNote = '') {
  const { error } = await supabase.rpc('staff_cancel_visit', {
    p_queue_id: queueId,
    p_reason_code: reasonCode,
    p_reason_note: reasonNote
  });
  if (error) throw new Error(rpcMessage(error, 'Could not cancel this visit.'));
  return true;
}

export function subscribeToMyVisit(queueId, patientId, callback) {
  let active = true;
  let timer = null;
  const channelName = `smartcare-visit-${queueId}-${Math.random().toString(36).slice(2, 9)}`;

  const load = async () => {
    try {
      const visit = await getQueueVisit(queueId, patientId);
      if (active) callback(visit);
    } catch (err) {
      console.error('Visit sync error:', err);
    }
  };

  load();
  timer = setInterval(load, 3000);

  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, load)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'visit_reports' }, load)
    .subscribe();

  return () => {
    active = false;
    if (timer) clearInterval(timer);
    supabase.removeChannel(channel);
  };
}

export function subscribeToStaffBoard(staffId, callback) {
  let active = true;
  const channelName = `smartcare-staff-board-${staffId}-${Math.random().toString(36).slice(2, 9)}`;

  const load = async () => {
    try {
      const [waiting, consult] = await Promise.all([
        getQueue(),
        getStaffActiveConsult(staffId)
      ]);
      if (active) callback({ waiting, consult });
    } catch (err) {
      console.error('Staff board sync error:', err);
    }
  };

  load();
  const timer = setInterval(load, 4000);

  const channel = supabase
    .channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, load)
    .subscribe();

  return () => {
    active = false;
    clearInterval(timer);
    supabase.removeChannel(channel);
  };
}
