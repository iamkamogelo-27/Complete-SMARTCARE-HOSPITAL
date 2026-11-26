import { supabase } from '../lib/supabase';

function sortQueue(rows) {
  const order = { critical: 1, moderate: 2, low: 3 };
  return [...rows]
    .filter((q) => q.status === 'waiting')
    .sort((a, b) => {
      const ua = order[a.triage?.urgency] || 9;
      const ub = order[b.triage?.urgency] || 9;
      if (ua !== ub) return ua - ub;
      return new Date(a.created_at) - new Date(b.created_at);
    })
    .map((item, index) => ({ ...item, position: index + 1 }));
}

export async function addToQueue(entry) {
  const { data: activeOpen } = await supabase
    .from('queue')
    .select('id')
    .eq('patient_id', entry.patientId)
    .in('status', ['waiting', 'called', 'in_consult'])
    .limit(1)
    .maybeSingle();

  if (activeOpen) {
    throw new Error(
      'You already have an open visit. Open Care to see your live status, or History for past reports.'
    );
  }

  const { data, error } = await supabase
    .from('queue')
    .insert({
      patient_id: entry.patientId,
      patient_name: entry.patientName,
      patient_age: entry.patientAge,
      symptoms: entry.symptoms,
      triage: entry.triage,
      status: 'waiting'
    })
    .select()
    .single();

  if (error) throw error;

  const status = await getMyQueuePosition(data.id);
  return {
    ...data,
    position: status.position || 1
  };
}

export async function getQueue() {
  const { data, error } = await supabase
    .from('queue')
    .select('*')
    .eq('status', 'waiting')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return sortQueue(data || []);
}

export async function getMyQueuePosition(queueId = null) {
  const { data, error } = await supabase.rpc('get_my_queue_position', {
    p_queue_id: queueId
  });

  if (error) throw error;

  return {
    position: data?.position ?? null,
    queueLength: data?.queueLength ?? 0,
    queueId: data?.queueId ?? null
  };
}

export async function callPatient(queueId) {
  const { error } = await supabase.rpc('staff_call_patient', { p_queue_id: queueId });
  if (error) {
    const msg = String(error.message || '');
    if (msg.toLowerCase().includes('could not find the function') || error.code === 'PGRST202') {
      throw new Error('Visit flow is not set up yet. Run supabase/visit_flow.sql in the Supabase SQL Editor.');
    }
    throw new Error(msg || 'Could not call this patient.');
  }
  return true;
}

export function subscribeToQueue(callback) {
  let active = true;

  const load = async () => {
    try {
      const queue = await getQueue();
      if (active) callback(queue);
    } catch (err) {
      console.error('Queue sync error:', err);
    }
  };

  load();

  const channel = supabase
    .channel(`smartcare-queue-${Math.random().toString(36).slice(2, 9)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, load)
    .subscribe();

  return () => {
    active = false;
    supabase.removeChannel(channel);
  };
}

/** Patient-safe live position (RPC + light polling; avoids reading other patients' rows). */
export function subscribeToMyQueuePosition(queueId, callback) {
  let active = true;
  let timer = null;

  const load = async () => {
    try {
      const status = await getMyQueuePosition(queueId);
      if (active) callback(status);
    } catch (err) {
      console.error('Queue position sync error:', err);
    }
  };

  load();
  timer = setInterval(load, 4000);

  const channel = supabase
    .channel(`smartcare-my-queue-${queueId || 'self'}-${Math.random().toString(36).slice(2, 9)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, load)
    .subscribe();

  return () => {
    active = false;
    if (timer) clearInterval(timer);
    supabase.removeChannel(channel);
  };
}
