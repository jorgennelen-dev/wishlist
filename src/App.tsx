import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configError, createVisitorClient } from './lib/supabase';
import { useWishlist } from './hooks/useWishlist';
import { codeFor, pruneCodes } from './lib/myReservations';
import { lookFor, CategoryIcon } from './lib/categories';
import type { Gift } from './lib/types';
import { Header } from './components/Header';
import { Toolbar, type StatusFilter } from './components/Toolbar';
import { GiftCard } from './components/GiftCard';
import { ReserveDialog } from './components/ReserveDialog';
import { ReleaseDialog } from './components/ReleaseDialog';
import { btn } from './components/Sheet';

const client = createVisitorClient();

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export default function App() {
  const { gifts, error, live, reload, patchReservation } = useWishlist(client, !configError);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState<string | null>(null);
  const [reserveId, setReserveId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const q = useDeferredValue(query);

  useEffect(() => {
    if (gifts) pruneCodes(gifts);
  }, [gifts]);

  const notify = useCallback((msg: string) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), msg });
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, { name: string; count: number; available: number }>();
    for (const g of gifts ?? []) {
      const c = map.get(g.category) ?? { name: g.category, count: 0, available: 0 };
      c.count++;
      if (!g.reservation) c.available++;
      map.set(g.category, c);
    }
    return [...map.values()];
  }, [gifts]);

  // Drop a category filter if that category no longer exists.
  useEffect(() => {
    if (category && gifts && !categories.some((c) => c.name === category)) setCategory(null);
  }, [categories, category, gifts]);

  const textMatches = useMemo(() => {
    const needle = norm(q.trim());
    return (gifts ?? []).filter(
      (g) =>
        (!category || g.category === category) &&
        (!needle || norm(`${g.title} ${g.description ?? ''} ${g.category}`).includes(needle)),
    );
  }, [gifts, q, category]);

  const counts = useMemo(
    () => ({
      all: textMatches.length,
      available: textMatches.filter((g) => !g.reservation).length,
      reserved: textMatches.filter((g) => g.reservation).length,
    }),
    [textMatches],
  );

  const sections = useMemo(() => {
    const visible = textMatches.filter(
      (g) => status === 'all' || (status === 'available' ? !g.reservation : !!g.reservation),
    );
    const out: { name: string; gifts: Gift[] }[] = [];
    for (const g of visible) {
      const s = out.find((x) => x.name === g.category);
      if (s) s.gifts.push(g);
      else out.push({ name: g.category, gifts: [g] });
    }
    return out;
  }, [textMatches, status]);

  const reserveGift = gifts?.find((g) => g.id === reserveId) ?? null;
  const releaseGift = gifts?.find((g) => g.id === releaseId) ?? null;
  const onReserve = useCallback((g: Gift) => setReserveId(g.id), []);
  const onRelease = useCallback((g: Gift) => setReleaseId(g.id), []);
  const filtered = !!q.trim() || !!category || status !== 'all';

  function clearFilters() {
    setQuery('');
    setCategory(null);
    setStatus('all');
  }

  return (
    <div className="mx-auto w-full max-w-[44rem] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
      <Header gifts={gifts} live={live} />

      {configError ? (
        <Notice title="This wishlist isn’t connected yet" body={configError} />
      ) : (
        <>
          <Toolbar
            query={query}
            onQuery={setQuery}
            status={status}
            onStatus={setStatus}
            category={category}
            onCategory={setCategory}
            categories={categories}
            counts={counts}
          />

          <main className="pt-5" aria-busy={gifts === null}>
            {error && gifts && (
              <p role="status" className="mb-4 rounded-xl bg-danger-soft px-4 py-3 text-[0.9375rem] text-danger">
                {error} Showing the last known status.{' '}
                <button type="button" className="font-semibold underline" onClick={reload}>
                  Try again
                </button>
              </p>
            )}

            {gifts === null && !error && <Skeleton />}

            {gifts === null && error && (
              <Notice
                title="The wishlist didn’t load"
                body={`${error} Check your connection, then try again.`}
                action={
                  <button type="button" className={`${btn.primary} mt-5 sm:w-auto`} onClick={reload}>
                    Try again
                  </button>
                }
              />
            )}

            {gifts && gifts.length === 0 && (
              <Notice title="No gifts on the list yet" body="Check back soon — Jorgen is still adding ideas." />
            )}

            {gifts && gifts.length > 0 && sections.length === 0 && (
              <Notice
                title={status === 'reserved' && !q.trim() && !category ? 'Nothing reserved yet' : 'No gifts match'}
                body={
                  status === 'reserved' && !q.trim() && !category
                    ? 'Every gift is still available. Be the first to pick one.'
                    : q.trim()
                      ? `Nothing matches “${q.trim()}” with the current filters.`
                      : 'No gifts match the current filters.'
                }
                action={
                  filtered && (
                    <button type="button" className={`${btn.secondary} mt-5 sm:w-auto`} onClick={clearFilters}>
                      Show all gifts
                    </button>
                  )
                }
              />
            )}

            {sections.map((s) => (
              <section key={s.name} className="mb-8" aria-labelledby={`cat-${slug(s.name)}`}>
                <h2 id={`cat-${slug(s.name)}`} className="mb-3 flex items-center gap-2.5 px-0.5">
                  <span
                    className="grid size-7 place-items-center rounded-lg"
                    style={{ background: lookFor(s.name).bg, color: lookFor(s.name).fg }}
                  >
                    <CategoryIcon category={s.name} className="size-4" />
                  </span>
                  <span className="condensed text-[1.25rem] font-bold text-ink">{s.name}</span>
                  <span className="ml-auto text-[0.9375rem] tabular-nums text-muted">{s.gifts.length}</span>
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {s.gifts.map((g) => (
                    <GiftCard key={g.id} gift={g} mine={!!codeFor(g)} onReserve={onReserve} onRelease={onRelease} />
                  ))}
                </ul>
              </section>
            ))}
          </main>

          <footer className="mt-6 border-t border-rule pt-6 text-[0.9375rem] text-muted">
            <p>Reservations update live for everyone with this link.</p>
            <a href="admin/" className="mt-3 inline-flex min-h-11 items-center font-medium text-muted underline underline-offset-4">
              Manage wishlist
            </a>
          </footer>
        </>
      )}

      <ReserveDialog
        client={client}
        gift={reserveGift}
        onClose={() => setReserveId(null)}
        onChanged={patchReservation}
        notify={notify}
      />
      <ReleaseDialog
        client={client}
        gift={releaseGift}
        onClose={() => setReleaseId(null)}
        onChanged={patchReservation}
        notify={notify}
      />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {toast && (
          <p key={toast.id} className="toast-in rounded-full bg-ink px-5 py-3 text-[0.9375rem] font-medium text-white shadow-xl">
            {toast.msg}
          </p>
        )}
      </div>
    </div>
  );
}

const slug = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-');

function Notice({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-[18px] border border-dashed border-ink-3/30 px-5 py-10 text-center">
      <p className="condensed text-[1.35rem] font-bold text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-[36ch] text-muted">{body}</p>
      {action}
    </div>
  );
}

function Skeleton() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2" aria-label="Loading gifts">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="rounded-[18px] border border-rule bg-surface p-4">
          <div className="flex gap-4">
            <div className="skeleton size-[4.25rem] rounded-[14px]" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="skeleton h-4 w-3/4 rounded" />
              <div className="skeleton h-3.5 w-full rounded" />
              <div className="skeleton h-3.5 w-2/3 rounded" />
            </div>
          </div>
          <div className="skeleton mt-4 h-12 rounded-xl" />
        </li>
      ))}
    </ul>
  );
}
