import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Gift, Reservation, ReleaseResult } from '../lib/types';
import { codeFor, forgetCode } from '../lib/myReservations';
import { Sheet, Spinner, btn, field } from './Sheet';

type Props = {
  client: SupabaseClient;
  gift: Gift | null;
  onClose: () => void;
  onChanged: (giftId: string, r: Reservation | null) => void;
  notify: (msg: string) => void;
};

export function ReleaseDialog({ client, gift, onClose, onChanged, notify }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [storedCode, setStoredCode] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (gift) {
      const c = codeFor(gift);
      setStoredCode(c);
      setCode('');
      setError(null);
      setSaving(false);
      if (!c) window.setTimeout(() => inputRef.current?.focus(), 60);
    }
    // Only when a different gift is opened.
  }, [gift?.id]);

  const stillReserved = !!gift?.reservation;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!gift) return;
    const useCode = storedCode ?? code;
    if (!storedCode && useCode.replace(/[^a-z0-9]/gi, '').length !== 8) {
      setError('Enter the 8-character code shown when the gift was reserved.');
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    const { data, error: err } = await client.rpc('release_gift', { p_gift_id: gift.id, p_code: useCode });
    setSaving(false);
    if (err || !data) {
      setError(navigator.onLine ? 'The reservation was not released. Try again.' : 'You are offline. Try again when connected.');
      return;
    }
    const res = data as ReleaseResult;
    if (res.ok || res.error === 'not_reserved') {
      forgetCode(gift.id);
      onChanged(gift.id, null);
      notify(res.ok ? `Released: ${gift.title}` : `${gift.title} was already available`);
      onClose();
    } else {
      setError(
        storedCode
          ? 'This reservation was changed since you made it, so it can no longer be released from this browser.'
          : 'That code does not match this reservation.',
      );
    }
  }

  return (
    <Sheet open={!!gift} onClose={onClose} title="Release reservation?" locked={saving}>
      {gift && (
        <form onSubmit={submit} noValidate>
          <p className="text-[1.0625rem] text-ink">
            <strong>{gift.title}</strong>
            {stillReserved ? (
              <>
                {' '}
                is reserved by <strong>{gift.reservation!.reserved_by}</strong>. Releasing makes it available for everyone
                again.
              </>
            ) : (
              <> is already available.</>
            )}
          </p>

          {!storedCode && stillReserved && (
            <>
              <label htmlFor="release-code" className="mt-5 block text-[0.9375rem] font-semibold text-ink">
                Release code
              </label>
              <input
                ref={inputRef}
                id="release-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                inputMode="text"
                maxLength={12}
                placeholder="ABCD-EFGH"
                aria-describedby="release-hint release-error"
                aria-invalid={!!error}
                className={`${field} condensed mt-2 text-[1.25rem] font-semibold tracking-[0.12em]`}
                disabled={saving}
              />
              <p id="release-hint" className="mt-2 text-[0.875rem] leading-snug text-muted">
                Only the person who reserved it has this code. It was shown right after reserving.
              </p>
            </>
          )}

          <p id="release-error" role="alert" className="mt-3 min-h-5 text-[0.9375rem] font-medium text-danger">
            {error}
          </p>

          <div className="mt-3 grid gap-2.5">
            {stillReserved && (
              <button type="submit" className={btn.danger} disabled={saving}>
                {saving ? (
                  <>
                    <Spinner /> Releasing…
                  </>
                ) : (
                  'Release reservation'
                )}
              </button>
            )}
            <button type="button" className={btn.secondary} onClick={onClose} disabled={saving}>
              {stillReserved ? 'Keep reservation' : 'Close'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
