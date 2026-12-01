import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Set when the build was made without Supabase settings. */
export const configError: string | null =
  !url || !key ? 'This copy of the wishlist was built without its database settings.' : null;

/** Visitors never sign in, so their client keeps no session. */
export function createVisitorClient(): SupabaseClient {
  return createClient(url ?? 'http://localhost', key ?? 'missing', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** The owner's client keeps the login session in this browser. */
export function createAdminClient(): SupabaseClient {
  return createClient(url ?? 'http://localhost', key ?? 'missing', {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'jw2026-admin-auth' },
  });
}
