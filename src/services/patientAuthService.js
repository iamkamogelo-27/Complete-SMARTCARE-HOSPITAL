import { supabase } from '../lib/supabase';
import {
  formatDateOfBirthLabel,
  parseBirthFromSAID,
  ageFromIsoDate
} from '../utils/validation';

const PATIENT_COLUMNS = 'id, name, id_number, phone, age, email, date_of_birth';
const PATIENT_COLUMNS_LEGACY = 'id, name, id_number, phone, age, email';

function toPatientProfile(row) {
  if (!row) return null;

  let dateOfBirth = row.date_of_birth || null;
  let age = row.age ?? null;
  let dateOfBirthLabel = '';

  if (dateOfBirth) {
    dateOfBirthLabel = formatDateOfBirthLabel(dateOfBirth);
    if (age == null) age = ageFromIsoDate(dateOfBirth);
  } else if (row.id_number) {
    const parsed = parseBirthFromSAID(row.id_number);
    if (parsed) {
      dateOfBirth = parsed.iso;
      dateOfBirthLabel = parsed.label;
      if (age == null) age = parsed.age;
    }
  }

  return {
    id: row.id,
    name: row.name,
    age,
    dateOfBirth,
    dateOfBirthLabel,
    idNumber: row.id_number,
    phone: row.phone,
    email: row.email
  };
}

function authErrorMessage(error, fallback) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login') || msg.includes('invalid credentials')) {
    return 'Invalid email or password.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Turn off Confirm email in Supabase (Authentication → Providers → Email), then run supabase/fix_email_confirm.sql and try again.';
  }
  if (msg.includes('rate limit') || msg.includes('for security purposes')) {
    return 'Too many reset emails sent. Please wait a minute and try again.';
  }
  return fallback || error?.message || 'Something went wrong.';
}

function isAlreadyRegisteredError(error) {
  const msg = String(error?.message || '').toLowerCase();
  return msg.includes('already registered') || msg.includes('user already');
}

function recoveryRedirectUrl() {
  return `${window.location.origin}${window.location.pathname || '/'}`;
}

async function fetchPatientByAuthUserId(userId) {
  let { data, error } = await supabase
    .from('patients')
    .select(PATIENT_COLUMNS)
    .eq('auth_user_id', userId)
    .maybeSingle();

  if (error && (error.code === '42703' || String(error.message || '').includes('date_of_birth'))) {
    ({ data, error } = await supabase
      .from('patients')
      .select(PATIENT_COLUMNS_LEGACY)
      .eq('auth_user_id', userId)
      .maybeSingle());
  }

  if (error) throw error;
  return data;
}

async function tryLinkPatientByEmail(email) {
  const { data, error } = await supabase.rpc('link_patient_profile', {
    p_email: email
  });

  if (error || !data) return null;
  return toPatientProfile(data);
}

async function insertPatientProfile(userId, formData) {
  const payload = {
    name: formData.name,
    id_number: formData.idNumber,
    phone: formData.phone,
    age: formData.age == null ? null : Number(formData.age),
    email: formData.email,
    auth_user_id: userId,
    date_of_birth: formData.dateOfBirth || null
  };

  let { data, error } = await supabase
    .from('patients')
    .insert(payload)
    .select(PATIENT_COLUMNS)
    .single();

  if (error && (error.code === '42703' || String(error.message || '').includes('date_of_birth'))) {
    const { date_of_birth, ...legacy } = payload;
    ({ data, error } = await supabase
      .from('patients')
      .insert(legacy)
      .select(PATIENT_COLUMNS_LEGACY)
      .single());
  }

  return { data, error };
}

/**
 * Create patient row for the signed-in Auth user, or return it if it already exists.
 */
async function ensurePatientProfile(userId, formData) {
  const existing = await fetchPatientByAuthUserId(userId);
  if (existing) {
    return { success: true, patient: toPatientProfile(existing) };
  }

  const { data, error } = await insertPatientProfile(userId, formData);

  if (!error && data) {
    return { success: true, patient: toPatientProfile(data) };
  }

  if (error?.code === '23505') {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('phone')) {
      return {
        success: false,
        error:
          'This phone number is already used by another patient record. Use a different phone number.'
      };
    }
    if (msg.includes('email')) {
      const linked = await tryLinkPatientByEmail(formData.email);
      if (linked) return { success: true, patient: linked };
      return {
        success: false,
        error:
          'A patient row exists for this email but is not linked. Run supabase/repair_orphan_patient.sql, then try Sign Up again with the same details.'
      };
    }
    return { success: false, error: 'An account with these details already exists. Try Sign in.' };
  }

  if (error?.code === '42501' || String(error?.message || '').toLowerCase().includes('row-level security')) {
    return {
      success: false,
      error:
        'Could not create patient profile (RLS). Confirm email must be OFF, and security_hardening.sql must be applied.'
    };
  }

  throw error;
}

async function signInAndEnsureProfile(formData) {
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: formData.email,
    password: formData.password
  });

  if (authError) {
    return { success: false, error: authErrorMessage(authError, 'Invalid email or password.') };
  }

  const userId = authData.user?.id;
  if (!userId) {
    return { success: false, error: 'Invalid email or password.' };
  }

  const ensured = await ensurePatientProfile(userId, formData);
  if (!ensured.success) {
    await supabase.auth.signOut();
  }
  return ensured;
}

export async function signupPatient(formData) {
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: formData.email,
    password: formData.password,
    options: {
      data: {
        role: 'patient',
        full_name: formData.name
      }
    }
  });

  if (authError && isAlreadyRegisteredError(authError)) {
    return signInAndEnsureProfile(formData);
  }

  if (authError) {
    return { success: false, error: authErrorMessage(authError, authError.message) };
  }

  if (!authData.user) {
    return {
      success: false,
      error: 'Sign-up started but no user was returned. Check Supabase Auth settings.'
    };
  }

  if (!authData.session) {
    return signInAndEnsureProfile(formData);
  }

  const ensured = await ensurePatientProfile(authData.user.id, formData);
  if (!ensured.success) {
    await supabase.auth.signOut();
  }
  return ensured;
}

export async function loginPatient({ email, password }) {
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (authError) {
    return { success: false, error: authErrorMessage(authError, 'Invalid email or password.') };
  }

  const userId = authData.user?.id;
  if (!userId) {
    return { success: false, error: 'Invalid email or password.' };
  }

  const data = await fetchPatientByAuthUserId(userId);

  if (!data) {
    await supabase.auth.signOut();
    return {
      success: false,
      error:
        'Your login works, but the patient profile was never finished. Open Sign Up, enter the same details again, and submit — it will finish linking your account.'
    };
  }

  return { success: true, patient: toPatientProfile(data) };
}

export async function requestPatientPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(String(email || '').trim().toLowerCase(), {
    redirectTo: recoveryRedirectUrl()
  });

  if (error) {
    return { success: false, error: authErrorMessage(error, error.message) };
  }

  return {
    success: true,
    message:
      'If an account exists for that email, a reset link has been sent. Open the email, then set a new password here.'
  };
}

export async function updatePatientPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { success: false, error: authErrorMessage(error, error.message) };
  }
  return { success: true, message: 'Password updated. You can sign in with your new password.' };
}

export async function logoutPatient() {
  await supabase.auth.signOut();
}

export async function getSessionPatient() {
  const { data: sessionData } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (!user) return null;

  const data = await fetchPatientByAuthUserId(user.id);
  return data ? toPatientProfile(data) : null;
}
