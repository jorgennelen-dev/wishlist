import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { lastName, saveLastName } from '../lib/myReservations';
import { Sheet, Spinner, btn, field } from './Sheet';

type Props = { client: SupabaseClient; open: boolean; onClose: () => void };

const errors: Record<string, string> = {
  invalid_title: 'Describe the gift in a few words.',
  invalid_name: 'Add your name so Jorgen knows who it’s from.',
  invalid_url: 'The link must start with https://',
  too_many: 'That’s a lot of ideas in a short time. Try again in an hour.',
};

/** Visitors send a gift idea; Jorgen accepts or declines it. */
export function SuggestDialog({ client, open, onClose }: Props) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName((n) => n || lastName());
    setError(null);
    window.setTimeout(() => titleRef.current?.focus(), 60);
  }, [open]);

  function reset() {
    setTitle('');
    setUrl('');
    setNote('');
    setSent(null);
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const clean = { t: title.trim(), u: url.trim(), n: note.trim(), who: name.replace(/\s+/g, ' ').trim() };
    if (!clean.t) return setError(errors.invalid_title);
    if (!clean.who) return setError(errors.invalid_name);
    if (clean.u && !/^https?:\/\//i.test(clean.u)) return setError(errors.invalid_url);
    setBusy(true);
    setError(null);
    const { data, error: err } = await client.rpc('suggest_gift', { p_title: clean.t, p_url: clean.u || null, p_note: clean.n || null, p_name: clean.who });
    setBusy(false);
    if (err || !data) return setError(navigator.onLine ? 'Your idea was not sent. Try again.' : 'You are offline. Try again when you’re connected.');
    if (!data.ok) return setError(errors[data.error as string] ?? 'Your idea was not sent. Try again.');
    saveLastName(clean.who);
    setSent(clean.t);
  }

  function close() {
    if (sent) reset();
    onClose();
  }

  return (
    <Sheet open={open} onClose={close} title={sent ? 'Idea sent' : 'Suggest a gift'} locked={busy}>
      {sent ? (
        <div>
          <p className="text-ink-2">
            <strong>{sent}</strong> is on its way to Jorgen. If he likes it, it shows up on the list for everyone.
          </p>
          <div className="mt-5 grid gap-2.5">
            <button type="button" className={btn.primary} onClick={close}>
              Done
            </button>
            <button type="button" className={btn.secondary} onClick={reset}>
              Suggest another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4">
          <p className="-mt-1 text-[0.9375rem] text-muted">Only Jorgen sees your idea. He decides whether it goes on the list.</p>
          <div>
            <label htmlFor="s-title" className="mb-2 block text-[0.9375rem] font-semibold">
              Gift idea
            </label>
            <input ref={titleRef} id="s-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="e.g. Noise-cancelling earbuds" />
          </div>
          <div>
            <label htmlFor="s-url" className="mb-2 block text-[0.9375rem] font-semibold">
              Link <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="s-url" type="url" inputMode="url" maxLength={2000} value={url} onChange={(e) => setUrl(e.target.value)} className={field} placeholder="https://" />
          </div>
          <div>
            <label htmlFor="s-note" className="mb-2 block text-[0.9375rem] font-semibold">
              Why this? <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea id="s-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="s-name" className="mb-2 block text-[0.9375rem] font-semibold">
              Your name
            </label>
            <input id="s-name" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
          <p role="alert" className="-mt-1 min-h-5 text-[0.9375rem] font-medium text-danger">
            {error}
          </p>
          <button type="submit" className={`${btn.primary} -mt-2`} disabled={busy}>
            {busy ? <Spinner /> : 'Send idea'}
          </button>
        </form>
      )}
    </Sheet>
  );
}
