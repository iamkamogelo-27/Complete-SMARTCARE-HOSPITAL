import { supabase } from '../lib/supabase';

const STAFF_SAFE_COLUMNS =
  'id, name, role, specialization, status, email, staff_code, current_load, max_load, auth_user_id';

function authErrorMessage(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
    return 'Invalid staff credentials. Check email, staff code, and password.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Turn off Confirm email in Supabase (Authentication → Providers → Email), run supabase/fix_email_confirm.sql, then try again.';
  }
  return 'Invalid staff credentials. Check email, staff code, and password.';
}

/**
 * Authenticate staff via Supabase Auth, then verify staff_code against the linked roster row.
 * Never selects or compares password_hash in the browser.
 */
export async function loginStaff({ email, staffCode, password }) {
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (authError) {
    return { success: false, error: authErrorMessage(authError) };
  }

  const userId = authData.user?.id;
  if (!userId) {
    return { success: false, error: authErrorMessage(authError) };
  }

  const { data, error } = await supabase
    .from('staff')
    .select(STAFF_SAFE_COLUMNS)
    .eq('auth_user_id', userId)
    .eq('staff_code', staffCode)
    .maybeSingle();

  if (error) {
    await supabase.auth.signOut();
    throw error;
  }

  if (!data) {
    await supabase.auth.signOut();
    return {
      success: false,
      error:
        'Invalid staff credentials, or staff Auth is not linked. Run supabase/security_hardening.sql and check email + staff code.'
    };
  }

  const { auth_user_id, ...staff } = data;
  return { success: true, staff };
}

export async function logoutStaff() {
  await supabase.auth.signOut();
}

export async function getSessionStaff() {
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return null;

  const { data, error } = await supabase
    .from('staff')
    .select(STAFF_SAFE_COLUMNS)
    .eq('auth_user_id', user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const { auth_user_id, ...staff } = data;
  return staff;
}
