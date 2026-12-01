import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Gift } from '../lib/types';
import { CategoryIcon, lookFor } from '../lib/categories';
import { shoppingSearch, uploadGiftPhoto } from '../lib/photos';
import { Sheet, Spinner, btn, field } from './Sheet';

export type GiftDraft = {
  id?: string;
  title: string;
  category: string;
  description: string;
  url: string;
  image_url: string;
  sort_order: string;
};

export const newDraft = (gifts: Gift[], category = ''): GiftDraft => ({
  title: '',
  category,
  description: '',
  url: '',
  image_url: '',
  sort_order: String((gifts.reduce((m, g) => Math.max(m, g.sort_order), 0) || 0) + 10),
});

export const draftFrom = (g: Gift): GiftDraft => ({
  id: g.id,
  title: g.title,
  category: g.category,
  description: g.description ?? '',
  // Hide the automatic shopping-search link so the field reads as “empty”.
  url: g.url && g.url === shoppingSearch(g.title) ? '' : (g.url ?? ''),
  image_url: g.image_url ?? '',
  sort_order: String(g.sort_order),
});

type FormProps = {
  client: SupabaseClient;
  draft: GiftDraft | null;
  gifts: Gift[];
  onClose: () => void;
  notify: (m: string) => void;
  /** Called with the gift's id after a successful save. */
  onSaved?: (giftId: string) => void;
};

/** Add or edit a gift: photo, name, category, link. Everything else is optional. */
export function GiftForm({ client, draft, gifts, onClose, notify, onSaved }: FormProps) {
  const [d, setD] = useState<GiftDraft | null>(draft);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasteLink, setPasteLink] = useState(false);
  const [newCat, setNewCat] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  const categories = [...new Set(gifts.map((g) => g.category))];

  useEffect(() => {
    setD(draft);
    setError(null);
    setPasteLink(false);
    setNewCat(!!draft && !!draft.category && !categories.includes(draft.category));
  }, [draft]);

  const set = (k: keyof GiftDraft) => (e: { target: { value: string } }) => setD((p) => (p ? { ...p, [k]: e.target.value } : p));
  const patch = (v: Partial<GiftDraft>) => setD((p) => (p ? { ...p, ...v } : p));

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      patch({ image_url: await uploadGiftPhoto(client, file) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The photo could not be uploaded.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function save(e: FormEvent, again = false) {
    e.preventDefault();
    if (!d) return;
    const title = d.title.trim();
    const row = {
      title,
      category: d.category.trim(),
      description: d.description.trim() || null,
      url: d.url.trim() || (title ? shoppingSearch(title) : null),
      image_url: d.image_url.trim() || null,
      sort_order: Number.parseInt(d.sort_order, 10) || 0,
    };
    if (!row.title) return setError('Give the gift a name.');
    if (!row.category) return setError('Pick or type a category.');
    for (const [label, v] of [['Link', row.url], ['Photo link', row.image_url]] as const) {
      if (v && !/^https?:\/\//i.test(v)) return setError(`${label} must start with https://`);
    }
    setBusy(true);
    setError(null);
    const q = d.id ? client.from('gifts').update(row).eq('id', d.id).select() : client.from('gifts').insert(row).select();
    const { data, error: err } = await q;
    setBusy(false);
    if (err || !data?.length) return setError(err?.message ?? 'Not saved. Sign in again as the owner.');
    notify(d.id ? 'Saved' : `Added “${row.title}”`);
    onSaved?.((data[0] as { id: string }).id);
    if (again) {
      setD({ ...newDraft([...gifts, { sort_order: row.sort_order } as Gift], row.category) });
      setPasteLink(false);
      titleRef.current?.focus();
    } else {
      onClose();
    }
  }

  const adding = !draft?.id;

  return (
    <Sheet open={!!draft} onClose={onClose} title={adding ? 'Add a gift' : 'Edit gift'} locked={busy || uploading}>
      {d && (
        <form onSubmit={(e) => save(e)} noValidate className="grid gap-5">
          {/* Photo */}
          <div>
            <div className="relative h-44 overflow-hidden rounded-2xl border border-rule bg-paper sm:h-52">
              {d.image_url ? (
                <img src={d.image_url} alt="Photo preview" className="absolute inset-0 size-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid size-full place-items-center text-muted hover:text-ink"
                  disabled={uploading}
                >
                  <span className="grid justify-items-center gap-2">
                    <svg viewBox="0 0 24 24" className="size-10" aria-hidden="true">
                      <path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                      <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                    <span className="font-semibold">Add a photo</span>
                    <span className="text-[0.875rem]">Take one or pick from your gallery</span>
                  </span>
                </button>
              )}
              {uploading && (
                <div className="absolute inset-0 grid place-items-center bg-white/75 text-ink">
                  <span className="flex items-center gap-2 font-semibold">
                    <Spinner /> Uploading…
                  </span>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(e) => onFile(e.target.files?.[0])} />
            <div className="-mx-2 mt-1 flex flex-wrap">
              <button type="button" className={`${btn.quiet} px-2`} onClick={() => fileRef.current?.click()} disabled={uploading}>
                {d.image_url ? 'Change photo' : 'Choose photo'}
              </button>
              <button type="button" className={`${btn.quiet} px-2`} onClick={() => setPasteLink((v) => !v)}>
                Paste photo link
              </button>
              {d.image_url && (
                <button type="button" className={`${btn.quiet} px-2 text-danger hover:bg-danger/8`} onClick={() => patch({ image_url: '' })}>
                  Remove photo
                </button>
              )}
            </div>
            {pasteLink && (
              <input
                type="url"
                inputMode="url"
                aria-label="Photo link"
                value={d.image_url}
                onChange={set('image_url')}
                className={`${field} mt-2`}
                placeholder="https://…/photo.jpg"
              />
            )}
          </div>

          <Field label="Name" id="g-title">
            <input ref={titleRef} id="g-title" required maxLength={200} value={d.title} onChange={set('title')} className={field} placeholder="e.g. Raspberry Pi 5" />
          </Field>

          <div>
            <p className="mb-2 text-[0.9375rem] font-semibold">Category</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = !newCat && d.category === c;
                const look = lookFor(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setNewCat(false);
                      patch({ category: c });
                    }}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-[0.875rem] font-semibold transition-colors ${
                      on ? 'border-ink bg-ink text-white' : 'border-rule bg-surface text-ink hover:bg-paper'
                    }`}
                  >
                    <span className="grid size-5 place-items-center rounded-full" style={on ? undefined : { color: look.fg }}>
                      <CategoryIcon category={c} className="size-4" />
                    </span>
                    {c}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={newCat}
                onClick={() => {
                  setNewCat(true);
                  patch({ category: '' });
                }}
                className={`inline-flex min-h-10 items-center rounded-full border border-dashed px-3 text-[0.875rem] font-semibold ${
                  newCat ? 'border-ink bg-ink text-white' : 'border-ink-3/40 text-ink-3 hover:bg-paper'
                }`}
              >
                + New category
              </button>
            </div>
            {newCat && (
              <input
                aria-label="New category name"
                maxLength={80}
                value={d.category}
                onChange={set('category')}
                className={`${field} mt-2`}
                placeholder="e.g. Books"
                autoFocus
              />
            )}
          </div>

          <Field label="Where to buy" id="g-url" hint="Optional. Leave empty and the gift links to a shopping search for its name.">
            <input id="g-url" type="url" inputMode="url" value={d.url} onChange={set('url')} className={field} placeholder="https://" />
          </Field>

          <details className="group rounded-xl border border-rule px-4 py-1 open:pb-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold text-ink-3 [&::-webkit-details-marker]:hidden">
              Description and position
              <svg viewBox="0 0 24 24" className="size-5 transition-transform group-open:rotate-180" aria-hidden="true">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="mt-2 grid gap-4">
              <Field label="Description" id="g-desc">
                <textarea id="g-desc" rows={3} maxLength={1000} value={d.description} onChange={set('description')} className={field} />
              </Field>
              <Field label="Position" id="g-sort" hint="Lower numbers appear first.">
                <input id="g-sort" type="number" inputMode="numeric" value={d.sort_order} onChange={set('sort_order')} className={field} />
              </Field>
            </div>
          </details>

          <p role="alert" className="-mt-2 min-h-5 text-[0.9375rem] font-medium text-danger">
            {error}
          </p>
          <div className="-mt-2 grid gap-2.5">
            <button type="submit" className={btn.primary} disabled={busy || uploading}>
              {busy ? <Spinner /> : adding ? 'Add gift' : 'Save changes'}
            </button>
            {adding && (
              <button type="button" className={btn.secondary} disabled={busy || uploading} onClick={(e) => save(e, true)}>
                Add and start another
              </button>
            )}
          </div>
        </form>
      )}
    </Sheet>
  );
}

function Field({ label, id, hint, children }: { label: string; id: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[0.9375rem] font-semibold">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[0.875rem] text-muted">{hint}</p>}
    </div>
  );
}

type DeleteProps = {
  client: SupabaseClient;
  gift: Gift | null;
  onClose: () => void;
  /** Called after the gift is gone; receives the removed row for an undo. */
  onDeleted: (removed: Gift) => void;
};

export function DeleteGift({ client, gift, onClose, onDeleted }: DeleteProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [gift]);
  async function go() {
    if (!gift) return;
    setBusy(true);
    let ok = false;
    let msg: string | undefined;
    const { data, error: err } = await client.rpc('admin_remove_gift', { p_gift_id: gift.id });
    if (err?.code === 'PGRST202') {
      // Database without the trash functions yet: plain delete.
      const r = await client.from('gifts').delete().eq('id', gift.id).select();
      ok = !r.error && !!r.data?.length;
      msg = r.error?.message;
    } else {
      ok = !err && !!data?.ok;
      msg = err?.message;
    }
    setBusy(false);
    if (!ok) return setError(msg ?? 'Not removed. It may already be gone.');
    onDeleted(gift);
    onClose();
  }
  return (
    <Sheet open={!!gift} onClose={onClose} title="Remove this gift?" locked={busy}>
      {gift && (
        <>
          <div className="flex items-center gap-3 rounded-xl bg-paper p-3">
            {gift.image_url ? (
              <img src={gift.image_url} alt="" className="size-14 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-lg" style={{ background: lookFor(gift.category).bg, color: lookFor(gift.category).fg }}>
                <CategoryIcon category={gift.category} className="size-7" />
              </span>
            )}
            <p className="font-semibold leading-snug">{gift.title}</p>
          </div>
          <p className="mt-3">
            It disappears from the wishlist for everyone
            {gift.reservation ? <>, together with {gift.reservation.reserved_by}’s reservation</> : null}. You can undo right
            after.
          </p>
          <p role="alert" className="mt-3 min-h-5 text-danger">
            {error}
          </p>
          <div className="mt-2 grid gap-2.5">
            <button type="button" className={btn.danger} onClick={go} disabled={busy}>
              {busy ? <Spinner /> : 'Remove gift'}
            </button>
            <button type="button" className={btn.secondary} onClick={onClose} disabled={busy}>
              Cancel
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

/**
 * Puts a removed gift back from the server-side trash, with its reservation
 * and release code if it had one (kept for 30 days).
 */
export async function restoreGift(client: SupabaseClient, g: Gift) {
  const { data, error } = await client.rpc('admin_restore_gift', { p_gift_id: g.id });
  if (error?.code !== 'PGRST202') return !error && !!data?.ok;
  // Database without the trash functions yet: re-insert the gift only.
  const r = await client.from('gifts').insert({
    id: g.id,
    title: g.title,
    category: g.category,
    description: g.description,
    url: g.url,
    image_url: g.image_url,
    sort_order: g.sort_order,
  });
  return !r.error;
}
