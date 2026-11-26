import { useEffect, useState, useCallback } from 'react';
import { isSupabaseConfigured, testConnection } from '../lib/supabase';

export function useSupabaseConnection() {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');

  const check = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setConnected(false);
      setError('');
      return;
    }

    setError('');
    const result = await testConnection();
    setConnected(result.ok);
    if (!result.ok) setError(result.error);
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return { connected, error, retry: check };
}
