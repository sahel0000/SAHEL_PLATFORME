import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { validateEnv } from './env';

const result = validateEnv();
export const envErrors = result.ok ? [] : result.errors;

// Only the publishable (anon) key is ever used in the browser; all access is governed by RLS.
export const supabase: SupabaseClient | null = result.ok
  ? createClient(result.env.VITE_SUPABASE_URL, result.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}
