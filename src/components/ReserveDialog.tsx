import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Gift, Reservation, ReserveResult } from '../lib/types';
import { lastName, rememberCode, saveLastName } from '../lib/myReservations';
import { Sheet, Spinner, btn, field } from './Sheet';

type Step =
  | { kind: 'form'; error?: string }
  | { kind: 'saving' }
  | { kind: 'done'; code: string; name: string }
  | { kind: 'taken'; by?: string };

type Props = {
  client: SupabaseClient;
  gift: Gift | null;
  onClose: () => void;
  onChanged: (giftId: string, r: Reservation | null) => void;
  notify: (msg: string) => void;
};

export function ReserveDialog({ client, gift, onClose, onChanged, notify }: Props) {
  const [name, setName] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'form' });
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (gift) {
      setName(lastName());
      setStep({ kind: 'form' });
      setCopied(false);
      // Focus after the sheet has opened (helps iOS raise the keyboard).
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
    // Reset only when a different gift is opened, not on every live refresh.
  }, [gift?.id]);

  // The gift was reserved by someone else while this sheet was open.
  useEffect(() => {
    if (gift?.reservation && step.kind === 'form') {
      setStep({ kind: 'taken', by: gift.reservation.reserved_by });
    }
  }, [gift?.reservation, step.kind]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!gift) return;
    const clean = name.replace(/\s+/g, ' ').trim();
    if (!clean) {
      setStep({ kind: 'form', error: 'Enter your name so others know who reserved it.' });
      inputRef.current?.focus();
      return;
    }
    setStep({ kind: 'saving' });
    const { data, error } = await client.rpc('reserve_gift', { p_gift_id: gift.id, p_name: clean });
    if (error || !data) {
      setStep({
        kind: 'form',
        error: navigator.onLine
          ? 'The reservation was not saved. Try again.'
          : 'You are offline. Connect to the internet and try again.',
      });
      return;
    }
    const res = data as ReserveResult;
    if (res.ok) {
      saveLastName(res.reserved_by);
      rememberCode(gift.id, { code: res.code, name: res.reserved_by, reservedAt: res.reserved_at });
      onChanged(gift.id, { reserved_by: res.reserved_by, reserved_at: res.reserved_at });
      setStep({ kind: 'done', code: res.code, name: res.reserved_by });
      notify(`Reserved: ${gift.title}`);
    } else if (res.error === 'already_reserved') {
      setStep({ kind: 'taken', by: res.reserved_by });
      // Show it as taken right away; the live refresh fills in the exact time.
      onChanged(gift.id, { reserved_by: res.reserved_by ?? '', reserved_at: new Date().toISOString() });
    } else if (res.error === 'invalid_name') {
      setStep({ kind: 'form', error: 'Use between 1 and 60 characters for your name.' });
    } else {
      setStep({ kind: 'taken' });
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      /* clipboard blocked: the code stays visible to copy by hand */
    }
  }

  const saving = step.kind === 'saving';
  const title =
    step.kind === 'done' ? 'Reserved' : step.kind === 'taken' ? 'Already reserved' : 'Reserve this gift';

  return (
    <Sheet open={!!gift} onClose={onClose} title={title} locked={saving}>
      {gift && (step.kind === 'form' || step.kind === 'saving') && (
        <form onSubmit={submit} noValidate>
          <p className="rounded-xl bg-paper px-4 py-3 text-[1.0625rem] font-semibold text-ink">{gift.title}</p>
          <label htmlFor="reserve-name" className="mt-5 block text-[0.9375rem] font-semibold text-ink">
            Your name
          </label>
          <input
            ref={inputRef}
            id="reserve-name"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="done"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={saving}
            aria-describedby="reserve-hint reserve-error"
            aria-invalid={step.kind === 'form' && !!step.error}
            className={`${field} mt-2`}
            placeholder="e.g. Tante Ria"
          />
          <p id="reserve-hint" className="mt-2 text-[0.875rem] text-muted">
            Shown on the list so nobody buys it twice.
          </p>
          <p id="reserve-error" role="alert" className="mt-2 min-h-5 text-[0.9375rem] font-medium text-danger">
            {step.kind === 'form' ? step.error : ''}
          </p>
          <div className="mt-3 grid gap-2.5">
            <button type="submit" className={btn.primary} disabled={saving}>
              {saving ? (
                <>
                  <Spinner /> Reserving…
                </>
              ) : (
                'Reserve gift'
              )}
            </button>
            <button type="button" className={btn.secondary} onClick={onClose} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {gift && step.kind === 'done' && (
        <div>
          <p className="text-[1.0625rem] text-ink">
            <strong>{gift.title}</strong> is now reserved for <strong>{step.name}</strong>. Everyone sees it as taken.
          </p>
          <div className="mt-5 rounded-2xl border border-dashed border-ink-3/40 bg-paper p-4">
            <p className="text-[0.9375rem] font-semibold text-ink">Release code</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <code className="condensed select-all text-[1.75rem] font-bold tracking-[0.12em] text-ink">{step.code}</code>
              <button type="button" className={btn.quiet} onClick={() => copy(step.code)}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-[0.875rem] leading-snug text-muted">
              This browser remembers it. Keep the code if you might cancel from another phone or computer.
            </p>
          </div>
          <button type="button" className={`${btn.primary} mt-5`} onClick={onClose}>
            Done
          </button>
        </div>
      )}

      {gift && step.kind === 'taken' && (
        <div>
          <p className="text-[1.0625rem] text-ink">
            {step.by ? (
              <>
                <strong>{step.by}</strong> reserved <strong>{gift.title}</strong> just before you.
              </>
            ) : (
              <>This gift is no longer available.</>
            )}{' '}
            Pick another gift from the list.
          </p>
          <button type="button" className={`${btn.primary} mt-5`} onClick={onClose}>
            Back to the list
          </button>
        </div>
      )}
    </Sheet>
  );
}
