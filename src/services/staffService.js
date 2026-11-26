import { supabase } from '../lib/supabase';

const STAFF_SAFE_COLUMNS =
  'id, name, role, specialization, status, email, staff_code, current_load, max_load';

export async function getAllStaff() {
  const { data, error } = await supabase
    .from('staff')
    .select(STAFF_SAFE_COLUMNS)
    .order('name');

  if (error) throw error;
  return data || [];
}

export async function updateStaffStatus(staffId, status) {
  const { error } = await supabase
    .from('staff')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', staffId);

  if (error) throw error;
  return true;
}
