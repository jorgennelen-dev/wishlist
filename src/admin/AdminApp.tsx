import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { configError, createAdminClient } from '../lib/supabase';
import { useWishlist } from '../hooks/useWishlist';
import { CategoryIcon, lookFor } from '../lib/categories';
import type { Gift } from '../lib/types';
import { Sheet, Spinner, btn, field } from '../components/Sheet';

const client = createAdminClient();

type Role = 'checking' | 'admin' | 'not-admin';

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [role, setRole] = useState<Role>('checking');

  useEffect(() => {
    client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setRole('checking');
    client.rpc('is_admin').then(({ data, error }) => setRole(!error && data === true ? 'admin' : 'not-admin'));
  }, [session?.user.id]);

  return (
    <div className="mx-auto w-full max-w-[44rem] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8 sm:pt-10">
      <div className="flex items-center justify-between gap-3">
        <a href="../" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-action">
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Wishlist
        </a>
        {session && (
          <button type="button" className={btn.quiet} onClick={() => client.auth.signOut()}>
            Sign out
          </button>
        )}
      </div>
      <h1 className="display mt-4 text-[clamp(2.2rem,10vw,3.25rem)]">Manage wishlist</h1>

      {configError ? (
        <Box>{configError}</Box>
      ) : session === undefined ? (
        <div className="mt-10 grid place-items-center text-muted">
          <Spinner />
        </div>
      ) : !session ? (
        <Login />
      ) : role === 'checking' ? (
        <div className="mt-10 grid place-items-center text-muted">
          <Spinner />
        </div>
      ) : role === 'not-admin' ? (
        <Box>
          <p className="font-semibold text-ink">{session.user.email} is not the wishlist owner.</p>
          <p className="mt-1 text-muted">Sign out and sign in with the owner account.</p>
          <button type="button" className={`${btn.secondary} mt-4`} onClick={() => client.auth.signOut()}>
            Sign out
          </button>
        </Box>
      ) : (
        <Dashboard email={session.user.email ?? ''} />
      )}
    </div>
  );
}

function Box({ children }: { children: ReactNode }) {
  return <div className="mt-6 rounded-[18px] border border-rule bg-surface p-5">{children}</div>;
}

// ------------------------------------------------------------------ login

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'Email or password is incorrect.' : err.message);
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-[18px] border border-rule bg-surface p-5">
      <p className="text-muted">Owner sign-in. Visitors don’t need an account.</p>
      <label htmlFor="email" className="mt-5 block text-[0.9375rem] font-semibold">
        Email
      </label>
      <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${field} mt-2`} />
      <label htmlFor="password" className="mt-4 block text-[0.9375rem] font-semibold">
        Password
      </label>
      <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`${field} mt-2`} />
      <p role="alert" className="mt-3 min-h-5 text-[0.9375rem] font-medium text-danger">
        {error}
      </p>
      <button type="submit" className={`${btn.primary} mt-2`} disabled={busy}>
        {busy ? <Spinner /> : 'Sign in'}
      </button>
    </form>
  );
}

// ------------------------------------------------------------------ dashboard

type Tab = 'gifts' | 'reservations' | 'account';

function Dashboard({ email }: { email: string }) {
  const { gifts, error, reload } = useWishlist(client);
  const [tab, setTab] = useState<Tab>('gifts');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const reservedCount = gifts?.filter((g) => g.reservation).length ?? 0;

  return (
    <>
      <div role="tablist" aria-label="Sections" className="sticky top-0 z-20 -mx-5 mt-5 bg-paper/90 px-5 py-3 backdrop-blur-md sm:mx-0 sm:px-0">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-rule/55 p-1">
          {(
            [
              ['gifts', `Gifts ${gifts?.length ?? ''}`],
              ['reservations', `Reserved ${gifts ? reservedCount : ''}`],
              ['account', 'Account'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-10 rounded-[10px] text-[0.9375rem] font-semibold ${tab === id ? 'bg-surface text-ink shadow-sm' : 'text-ink-3'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-xl bg-danger-soft px-4 py-3 text-danger">
          {error}{' '}
          <button className="font-semibold underline" onClick={reload}>
            Try again
          </button>
        </p>
      )}

      <div className="mt-3">
        {gifts === null ? (
          <div className="grid place-items-center py-10 text-muted">
            <Spinner />
          </div>
        ) : tab === 'gifts' ? (
          <GiftsTab gifts={gifts} notify={setToast} />
        ) : tab === 'reservations' ? (
          <ReservationsTab gifts={gifts} notify={setToast} />
        ) : (
          <AccountTab email={email} notify={setToast} />
        )}
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {toast && <p className="toast-in rounded-full bg-ink px-5 py-3 text-[0.9375rem] font-medium text-white shadow-xl">{toast}</p>}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ gifts

type Draft = { id?: string; title: string; category: string; description: string; url: string; image_url: string; sort_order: string };

const emptyDraft = (sort: number): Draft => ({ title: '', category: '', description: '', url: '', image_url: '', sort_order: String(sort) });

function GiftsTab({ gifts, notify }: { gifts: Gift[]; notify: (m: string) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<Gift | null>(null);
  const [rename, setRename] = useState<string | null>(null);

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const g of gifts) m.set(g.category, (m.get(g.category) ?? 0) + 1);
    return [...m.entries()];
  }, [gifts]);

  const nextSort = (gifts.reduce((m, g) => Math.max(m, g.sort_order), 0) || 0) + 10;

  return (
    <>
      <button type="button" className={btn.primary} onClick={() => setDraft(emptyDraft(nextSort))}>
        Add gift
      </button>

      <h2 className="condensed mt-8 text-[1.25rem] font-bold">Categories</h2>
      <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-[18px] border border-rule bg-surface">
        {categories.map(([name, count]) => (
          <li key={name} className="flex items-center gap-3 px-4 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg" style={{ background: lookFor(name).bg, color: lookFor(name).fg }}>
              <CategoryIcon category={name} className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{name}</span>
              <span className="block text-[0.875rem] text-muted">{count} gifts</span>
            </span>
            <button type="button" className={btn.quiet} onClick={() => setRename(name)}>
              Rename
            </button>
          </li>
        ))}
      </ul>

      <h2 className="condensed mt-8 text-[1.25rem] font-bold">All gifts</h2>
      <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-[18px] border border-rule bg-surface">
        {gifts.map((g) => (
          <li key={g.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{g.title}</p>
                <p className="text-[0.875rem] text-muted">
                  {g.category}
                  {g.reservation && <> · reserved by {g.reservation.reserved_by}</>}
                </p>
              </div>
            </div>
            <div className="mt-1 flex gap-1">
              <button
                type="button"
                className={btn.quiet}
                onClick={() =>
                  setDraft({
                    id: g.id,
                    title: g.title,
                    category: g.category,
                    description: g.description ?? '',
                    url: g.url ?? '',
                    image_url: g.image_url ?? '',
                    sort_order: String(g.sort_order),
                  })
                }
              >
                Edit
              </button>
              <button type="button" className={`${btn.quiet} text-danger hover:bg-danger/8`} onClick={() => setToDelete(g)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      <GiftForm draft={draft} categories={categories.map(([n]) => n)} onClose={() => setDraft(null)} notify={notify} />
      <DeleteGift gift={toDelete} onClose={() => setToDelete(null)} notify={notify} />
      <RenameCategory name={rename} onClose={() => setRename(null)} notify={notify} existing={categories.map(([n]) => n)} />
    </>
  );
}

function GiftForm({ draft, categories, onClose, notify }: { draft: Draft | null; categories: string[]; onClose: () => void; notify: (m: string) => void }) {
  const [d, setD] = useState<Draft | null>(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setD(draft);
    setError(null);
  }, [draft]);

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD((p) => (p ? { ...p, [k]: e.target.value } : p));

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!d) return;
    const row = {
      title: d.title.trim(),
      category: d.category.trim(),
      description: d.description.trim() || null,
      url: d.url.trim() || null,
      image_url: d.image_url.trim() || null,
      sort_order: Number.parseInt(d.sort_order, 10) || 0,
    };
    if (!row.title || !row.category) return setError('Name and category are required.');
    for (const [label, v] of [['Link', row.url], ['Image', row.image_url]] as const) {
      if (v && !/^https?:\/\//i.test(v)) return setError(`${label} must start with https://`);
    }
    setBusy(true);
    setError(null);
    const q = d.id ? client.from('gifts').update(row).eq('id', d.id).select() : client.from('gifts').insert(row).select();
    const { data, error: err } = await q;
    setBusy(false);
    if (err || !data?.length) return setError(err?.message ?? 'Not saved. Your account may have lost owner access.');
    notify(d.id ? 'Gift saved' : 'Gift added');
    onClose();
  }

  return (
    <Sheet open={!!draft} onClose={onClose} title={draft?.id ? 'Edit gift' : 'Add gift'} locked={busy}>
      {d && (
        <form onSubmit={save} noValidate className="grid gap-4">
          <Field label="Name" id="g-title">
            <input id="g-title" required maxLength={200} value={d.title} onChange={set('title')} className={field} />
          </Field>
          <Field label="Category" id="g-cat" hint="Pick an existing one or type a new category.">
            <input id="g-cat" list="g-cat-list" required maxLength={80} value={d.category} onChange={set('category')} className={field} />
            <datalist id="g-cat-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Description" id="g-desc">
            <textarea id="g-desc" rows={3} maxLength={1000} value={d.description} onChange={set('description')} className={field} />
          </Field>
          <Field label="Link to buy or find it" id="g-url">
            <input id="g-url" type="url" inputMode="url" value={d.url} onChange={set('url')} className={field} placeholder="https://" />
          </Field>
          <Field label="Image link" id="g-img" hint="Optional. A direct link to a product photo.">
            <input id="g-img" type="url" inputMode="url" value={d.image_url} onChange={set('image_url')} className={field} placeholder="https://" />
          </Field>
          <Field label="Position" id="g-sort" hint="Lower numbers appear first.">
            <input id="g-sort" type="number" inputMode="numeric" value={d.sort_order} onChange={set('sort_order')} className={field} />
          </Field>
          <p role="alert" className="min-h-5 text-[0.9375rem] font-medium text-danger">
            {error}
          </p>
          <button type="submit" className={btn.primary} disabled={busy}>
            {busy ? <Spinner /> : draft?.id ? 'Save changes' : 'Add gift'}
          </button>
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

function DeleteGift({ gift, onClose, notify }: { gift: Gift | null; onClose: () => void; notify: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [gift]);
  async function go() {
    if (!gift) return;
    setBusy(true);
    const { data, error: err } = await client.from('gifts').delete().eq('id', gift.id).select();
    setBusy(false);
    if (err || !data?.length) return setError(err?.message ?? 'Not removed.');
    notify('Gift removed');
    onClose();
  }
  return (
    <Sheet open={!!gift} onClose={onClose} title="Remove gift?" locked={busy}>
      {gift && (
        <>
          <p>
            <strong>{gift.title}</strong> disappears from the wishlist
            {gift.reservation ? <> and {gift.reservation.reserved_by}’s reservation is removed</> : null}. This can’t be undone.
          </p>
          <p role="alert" className="mt-3 min-h-5 text-danger">
            {error}
          </p>
          <div className="mt-3 grid gap-2.5">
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

function RenameCategory({ name, existing, onClose, notify }: { name: string | null; existing: string[]; onClose: () => void; notify: (m: string) => void }) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setValue(name ?? '');
    setError(null);
  }, [name]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name) return;
    const next = value.trim();
    if (!next) return setError('Enter a category name.');
    if (next === name) return onClose();
    setBusy(true);
    const { error: err } = await client.from('gifts').update({ category: next }).eq('category', name);
    setBusy(false);
    if (err) return setError(err.message);
    notify(existing.includes(next) ? `Merged into ${next}` : `Renamed to ${next}`);
    onClose();
  }
  return (
    <Sheet open={!!name} onClose={onClose} title="Rename category" locked={busy}>
      <form onSubmit={save} noValidate>
        <Field label="Category name" id="cat-name" hint="Using an existing name merges the two categories.">
          <input id="cat-name" maxLength={80} value={value} onChange={(e) => setValue(e.target.value)} className={field} />
        </Field>
        <p role="alert" className="mt-3 min-h-5 text-danger">
          {error}
        </p>
        <button type="submit" className={`${btn.primary} mt-2`} disabled={busy}>
          {busy ? <Spinner /> : 'Rename'}
        </button>
      </form>
    </Sheet>
  );
}

// ------------------------------------------------------------------ reservations

function ReservationsTab({ gifts, notify }: { gifts: Gift[]; notify: (m: string) => void }) {
  const reserved = gifts
    .filter((g) => g.reservation)
    .sort((a, b) => Date.parse(b.reservation!.reserved_at) - Date.parse(a.reservation!.reserved_at));
  const [single, setSingle] = useState<Gift | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  async function removeOne() {
    if (!single) return;
    setBusy(true);
    const { error: err } = await client.from('reservations').delete().eq('gift_id', single.id);
    setBusy(false);
    if (err) return setError(err.message);
    notify('Reservation removed');
    setSingle(null);
  }

  async function resetAll() {
    setBusy(true);
    const { data, error: err } = await client.rpc('admin_reset_reservations');
    setBusy(false);
    if (err) return setError(err.message);
    notify(`${data} reservations removed`);
    setAll(false);
  }

  return (
    <>
      <p className="text-muted">
        {reserved.length} of {gifts.length} gifts reserved.
      </p>
      {reserved.length === 0 ? (
        <Box>
          <p className="text-muted">No reservations yet.</p>
        </Box>
      ) : (
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-[18px] border border-rule bg-surface">
          {reserved.map((g) => (
            <li key={g.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{g.title}</p>
                <p className="text-[0.875rem] text-muted">
                  {g.reservation!.reserved_by}, {fmt.format(new Date(g.reservation!.reserved_at))}
                </p>
              </div>
              <button type="button" className={`${btn.quiet} shrink-0`} onClick={() => setSingle(g)}>
                Release
              </button>
            </li>
          ))}
        </ul>
      )}

      {reserved.length > 0 && (
        <button type="button" className={`${btn.secondary} mt-6 text-danger`} onClick={() => setAll(true)}>
          Reset all reservations
        </button>
      )}

      <Sheet open={!!single} onClose={() => setSingle(null)} title="Release reservation?" locked={busy}>
        {single?.reservation && (
          <>
            <p>
              <strong>{single.title}</strong> becomes available again. {single.reservation.reserved_by} is not notified.
            </p>
            <p role="alert" className="mt-3 min-h-5 text-danger">
              {error}
            </p>
            <div className="mt-3 grid gap-2.5">
              <button type="button" className={btn.danger} onClick={removeOne} disabled={busy}>
                {busy ? <Spinner /> : 'Release reservation'}
              </button>
              <button type="button" className={btn.secondary} onClick={() => setSingle(null)} disabled={busy}>
                Cancel
              </button>
            </div>
          </>
        )}
      </Sheet>

      <Sheet open={all} onClose={() => setAll(false)} title="Reset all reservations?" locked={busy}>
        <p>
          All {reserved.length} reservations are removed and every gift becomes available. Nobody is notified. This can’t be
          undone.
        </p>
        <p role="alert" className="mt-3 min-h-5 text-danger">
          {error}
        </p>
        <div className="mt-3 grid gap-2.5">
          <button type="button" className={btn.danger} onClick={resetAll} disabled={busy}>
            {busy ? <Spinner /> : `Remove ${reserved.length} reservations`}
          </button>
          <button type="button" className={btn.secondary} onClick={() => setAll(false)} disabled={busy}>
            Cancel
          </button>
        </div>
      </Sheet>
    </>
  );
}

// ------------------------------------------------------------------ account

function AccountTab({ email, notify }: { email: string; notify: (m: string) => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setError('Use at least 10 characters.');
    if (pw !== pw2) return setError('The two passwords don’t match.');
    setBusy(true);
    setError(null);
    const { error: err } = await client.auth.updateUser({ password: pw });
    setBusy(false);
    if (err) return setError(err.message);
    setPw('');
    setPw2('');
    notify('Password changed');
  }

  return (
    <>
      <Box>
        <p className="text-muted">Signed in as</p>
        <p className="font-semibold">{email}</p>
      </Box>
      <form onSubmit={change} className="mt-4 rounded-[18px] border border-rule bg-surface p-5" noValidate>
        <h2 className="condensed text-[1.25rem] font-bold">Change password</h2>
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div className="mt-4 grid gap-4">
          <Field label="New password" id="pw1">
            <input id="pw1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={field} />
          </Field>
          <Field label="Repeat new password" id="pw2">
            <input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={field} />
          </Field>
        </div>
        <p role="alert" className="mt-3 min-h-5 text-danger">
          {error}
        </p>
        <button type="submit" className={`${btn.primary} mt-2`} disabled={busy}>
          {busy ? <Spinner /> : 'Change password'}
        </button>
      </form>
      <button type="button" className={`${btn.secondary} mt-4`} onClick={() => client.auth.signOut()}>
        Sign out
      </button>
    </>
  );
}
