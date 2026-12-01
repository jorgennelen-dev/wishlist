import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { GIFT_SELECT, type Gift, type Reservation } from '../lib/types';

export type LiveState = 'connecting' | 'live' | 'offline';

/**
 * Loads all gifts with their reservation and keeps them in sync:
 *  - Supabase Realtime pushes every insert/update/delete on gifts + reservations
 *  - a refetch runs when the tab becomes visible or the network returns
 *  - a slow poll is a safety net when websockets are blocked or asleep
 */
export function useWishlist(client: SupabaseClient, enabled = true) {
  const [gifts, setGifts] = useState<Gift[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveState>('connecting');
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    const { data, error: err } = await client
      .from('gifts')
      .select(GIFT_SELECT)
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true });
    if (mine !== seq.current) return; // a newer request already answered
    if (err) {
      setError(navigator.onLine ? 'The wishlist could not be loaded.' : 'You are offline.');
      return;
    }
    setError(null);
    setGifts(data as unknown as Gift[]);
  }, [client]);

  const scheduleLoad = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(load, 120);
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    load();

    const channel = client
      .channel('wishlist-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, scheduleLoad)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gifts' }, scheduleLoad)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setLive('live');
          scheduleLoad(); // catch anything that changed while connecting
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setLive('offline');
        }
      });

    const onVisible = () => {
      if (document.visibilityState === 'visible') scheduleLoad();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', scheduleLoad);
    window.addEventListener('focus', onVisible);

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 45_000);

    return () => {
      window.clearTimeout(timer.current);
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', scheduleLoad);
      window.removeEventListener('focus', onVisible);
      client.removeChannel(channel);
    };
  }, [client, enabled, load, scheduleLoad]);

  /** Apply a change we already know about before the server echo arrives. */
  const patchReservation = useCallback(
    (giftId: string, reservation: Reservation | null) => {
      seq.current++; // discard any request that was in flight before this change
      setGifts((prev) => prev?.map((g) => (g.id === giftId ? { ...g, reservation } : g)) ?? prev);
      scheduleLoad();
    },
    [scheduleLoad],
  );

  return { gifts, error, live, reload: load, patchReservation };
}
