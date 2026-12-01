import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * True when this browser holds a signed-in owner session (from /admin/).
 * Visitors never have one, so for them this stays false and costs one
 * localStorage read.
 */
export function useOwner(client: SupabaseClient | null) {
  const [owner, setOwner] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!client) return;
    let alive = true;
    const check = async (userId: string | undefined, mail: string | undefined) => {
      if (!userId) {
        if (alive) {
          setOwner(false);
          setEmail(null);
        }
        return;
      }
      const { data, error } = await client.rpc('is_admin');
      if (!alive) return;
      setOwner(!error && data === true);
      setEmail(mail ?? null);
    };
    client.auth.getSession().then(({ data }) => check(data.session?.user.id, data.session?.user.email));
    // Supabase calls inside this callback can deadlock the auth lock; defer them.
    const { data } = client.auth.onAuthStateChange((_e, s) => {
      window.setTimeout(() => check(s?.user.id, s?.user.email), 0);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  return { owner, email };
}
