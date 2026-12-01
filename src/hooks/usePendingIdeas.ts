import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Number of gift ideas waiting for the owner; live. 0 when client is null. */
export function usePendingIdeas(client: SupabaseClient | null) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!client) return setCount(0);
    let alive = true;
    const load = async () => {
      const { count: n, error } = await client
        .from('gift_suggestions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      if (alive && !error) setCount(n ?? 0);
    };
    load();
    const ch = client
      .channel('ideas-count')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gift_suggestions' }, load)
      .subscribe();
    return () => {
      alive = false;
      client.removeChannel(ch);
    };
  }, [client]);
  return count;
}
