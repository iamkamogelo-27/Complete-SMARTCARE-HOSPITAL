import { createClient } from '@supabase/supabase-js';

const url = process.env.REACT_APP_SUPABASE_URL?.trim();
const key = process.env.REACT_APP_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(
  url &&
  key &&
  url.startsWith('https://') &&
  url.includes('.supabase.co') &&
  !url.includes('YOUR_PROJECT') &&
  key !== 'YOUR_ANON_KEY'
);

if (!isSupabaseConfigured) {
  console.warn(
    'SmartCare: Supabase is not configured. Create a .env file with REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY.'
  );
}

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage
      }
    })
  : null;

export async function testConnection() {
  if (!supabase) return { ok: false, error: 'Missing Supabase credentials in .env' };

  const { error } = await supabase.rpc('smartcare_ping');
  if (error) {
    const msg = String(error.message || '');
    if (msg.includes('smartcare_ping') || msg.includes('Could not find the function') || error.code === 'PGRST202') {
      return {
        ok: false,
        error:
          'Security setup incomplete. Run supabase/schema.sql then supabase/security_hardening.sql in the Supabase SQL Editor.'
      };
    }
    return { ok: false, error: msg };
  }
  return { ok: true };
}
