import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { configError, createAdminClient, createVisitorClient } from './lib/supabase';
import { useWishlist } from './hooks/useWishlist';
import { useOwner } from './hooks/useOwner';
import { codeFor, pruneCodes } from './lib/myReservations';
import { lookFor, CategoryIcon } from './lib/categories';
import type { Gift } from './lib/types';
import { Header } from './components/Header';
import { Toolbar, type StatusFilter } from './components/Toolbar';
import { GiftCard } from './components/GiftCard';
import { ReserveDialog } from './components/ReserveDialog';
import { ReleaseDialog } from './components/ReleaseDialog';
import { btn } from './components/Sheet';
import { DeleteGift, GiftForm, draftFrom, newDraft, restoreGift, type GiftDraft } from './components/GiftEditor';
import { GiftDetail, PhotoCreditsSheet } from './components/GiftDetail';
import { photoCredits } from './lib/photoCredits';
import { SUGGESTIONS_LIVE } from './lib/features';
import { SuggestDialog } from './components/SuggestDialog';
import { usePendingIdeas } from './hooks/usePendingIdeas';

const client = createVisitorClient();
// Only used when the owner is signed in on this browser (via /admin/).
const ownerClient = configError ? null : createAdminClient();

type Toast = { id: number; msg: string; action?: { label: string; run: () => void } };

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
  const [toast, setToast] = useState<Toast | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<GiftDraft | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Gift | null>(null);
  const [credits, setCredits] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const { owner } = useOwner(ownerClient);
  const pendingIdeas = usePendingIdeas(SUGGESTIONS_LIVE && owner ? ownerClient : null);
  const onSuggest = SUGGESTIONS_LIVE && !configError ? () => setSuggest(true) : undefined;
  const toastTimer = useRef<number | undefined>(undefined);
  const q = useDeferredValue(query);

  useEffect(() => {
    if (gifts) pruneCodes(gifts);
  }, [gifts]);

  const notify = useCallback((msg: string, action?: Toast['action']) => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), msg, action });
    toastTimer.current = window.setTimeout(() => setToast(null), action ? 7000 : 3200);
  }, []);
  const say = useCallback((msg: string) => notify(msg), [notify]);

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
  const openGift = gifts?.find((g) => g.id === openId) ?? null;
  const onReserve = useCallback((g: Gift) => {
    setOpenId(null);
    setReserveId(g.id);
  }, []);
  const onRelease = useCallback((g: Gift) => {
    setOpenId(null);
    setReleaseId(g.id);
  }, []);
  const onOpen = useCallback((g: Gift) => setOpenId(g.id), []);
  const onEdit = useCallback((g: Gift) => {
    setOpenId(null);
    setDraft(draftFrom(g));
  }, []);
  const onRemove = useCallback((g: Gift) => setRemoveTarget(g), []);
  const hasCredits = !!gifts?.some((g) => g.image_url && photoCredits[g.image_url]);

  function onDeleted(g: Gift) {
    if (!ownerClient) return notify(`Removed “${g.title}”`);
    notify(`Removed “${g.title}”`, {
      label: 'Undo',
      run: async () => {
        setToast(null);
        notify((await restoreGift(ownerClient, g)) ? `“${g.title}” is back` : 'Could not undo. Add it again from Add gift.');
      },
    });
  }
  const filtered = !!q.trim() || !!category || status !== 'all';

  function clearFilters() {
    setQuery('');
    setCategory(null);
    setStatus('all');
  }

  return (
    <div className="mx-auto w-full max-w-[72rem] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8">
      <div className="lg:flex lg:items-end lg:gap-12">
        <div className="max-w-[44rem] lg:flex-1">
          <Header gifts={gifts} live={live} onSuggest={onSuggest} />
        </div>
        {gifts && <Collage gifts={gifts} onOpen={onOpen} />}
      </div>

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

          {owner && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-action/25 bg-action/6 px-4 py-2.5 text-[0.9375rem]">
              <span className="font-semibold text-ink">Owner mode</span>
              <span className="text-ink-3">Edit or remove any gift right on its card.</span>
              {pendingIdeas > 0 && (
                <a href="admin/?tab=ideas" className="inline-flex items-center gap-1.5 rounded-full bg-sticker px-2.5 py-0.5 font-semibold text-ink">
                  {pendingIdeas} new gift {pendingIdeas === 1 ? 'idea' : 'ideas'}
                </a>
              )}
              <a href="admin/" className="ml-auto font-semibold text-action underline-offset-4 hover:underline">
                Owner area
              </a>
            </div>
          )}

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
              <section key={s.name} className="mb-7 sm:mb-9" aria-labelledby={`cat-${slug(s.name)}`}>
                <h2 id={`cat-${slug(s.name)}`} className="mb-2.5 flex items-center gap-2.5 px-0.5 sm:mb-3">
                  <span
                    className="grid size-7 place-items-center rounded-lg"
                    style={{ background: lookFor(s.name).bg, color: lookFor(s.name).fg }}
                  >
                    <CategoryIcon category={s.name} className="size-4" />
                  </span>
                  <span className="condensed text-[1.25rem] font-bold text-ink">{s.name}</span>
                  <span className="ml-auto text-[0.9375rem] tabular-nums text-muted">{s.gifts.length}</span>
                </h2>
                <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  {s.gifts.map((g) => (
                    <GiftCard
                      key={g.id}
                      gift={g}
                      mine={!!codeFor(g)}
                      owner={owner}
                      onReserve={onReserve}
                      onRelease={onRelease}
                      onOpen={onOpen}
                      onEdit={onEdit}
                      onRemove={onRemove}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {onSuggest && gifts && gifts.length > 0 && (
              <section className="mb-8 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-ink-3/30 bg-surface/60 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="condensed text-[1.25rem] font-bold text-ink">Got a better idea?</p>
                  <p className="text-[0.9375rem] text-muted">Suggest a gift. Jorgen decides if it goes on the list.</p>
                </div>
                <button type="button" onClick={onSuggest} className={`${btn.secondary} sm:w-auto`}>
                  Suggest a gift
                </button>
              </section>
            )}
          </main>

          <footer className={`mt-6 border-t border-rule pt-6 text-[0.9375rem] text-muted ${owner ? 'pb-24' : ''}`}>
            <p>Reservations update live for everyone with this link.</p>
            <div className="mt-3 flex flex-wrap gap-x-5">
              <a href="admin/" className="inline-flex min-h-11 items-center font-medium text-muted underline underline-offset-4">
                Manage wishlist
              </a>
              {hasCredits && (
                <button type="button" onClick={() => setCredits(true)} className="inline-flex min-h-11 items-center font-medium text-muted underline underline-offset-4">
                  Photo credits
                </button>
              )}
            </div>
          </footer>

          {owner && gifts && (
            <button
              type="button"
              onClick={() => setDraft(newDraft(gifts, category ?? ''))}
              className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-20 inline-flex min-h-14 items-center gap-2 rounded-full bg-ink pl-4 pr-5 text-[1.0625rem] font-semibold text-white shadow-[0_12px_30px_-10px_rgb(20_33_61/0.7)] hover:bg-ink-2 sm:right-8"
            >
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
                <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              Add gift
            </button>
          )}
        </>
      )}

      <GiftDetail
        gift={openGift}
        mine={!!openGift && !!codeFor(openGift)}
        owner={owner}
        onClose={() => setOpenId(null)}
        onReserve={onReserve}
        onRelease={onRelease}
        onEdit={onEdit}
      />
      <ReserveDialog
        client={client}
        gift={reserveGift}
        onClose={() => setReserveId(null)}
        onChanged={patchReservation}
        notify={say}
      />
      <ReleaseDialog
        client={client}
        gift={releaseGift}
        onClose={() => setReleaseId(null)}
        onChanged={patchReservation}
        notify={say}
      />
      {onSuggest && <SuggestDialog client={client} open={suggest} onClose={() => setSuggest(false)} />}
      {gifts && <PhotoCreditsSheet open={credits} onClose={() => setCredits(false)} gifts={gifts} />}
      {ownerClient && owner && gifts && (
        <>
          <GiftForm client={ownerClient} draft={draft} gifts={gifts} onClose={() => setDraft(null)} notify={say} />
          <DeleteGift client={ownerClient} gift={removeTarget} onClose={() => setRemoveTarget(null)} onDeleted={onDeleted} />
        </>
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {toast && (
          <p key={toast.id} className="toast-in pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-3 pl-5 pr-3 text-[0.9375rem] font-medium text-white shadow-xl">
            <span className={toast.action ? '' : 'pr-2'}>{toast.msg}</span>
            {toast.action && (
              <button type="button" onClick={toast.action.run} className="rounded-full bg-white/15 px-3 py-1 font-semibold text-sticker hover:bg-white/25">
                {toast.action.label}
              </button>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/** A loose stack of gift photos beside the title on wide screens. */
function Collage({ gifts, onOpen }: { gifts: Gift[]; onOpen: (g: Gift) => void }) {
  const picks: Gift[] = [];
  const seen = new Set<string>();
  for (const g of gifts) {
    if (!g.image_url || g.reservation || seen.has(g.category)) continue;
    seen.add(g.category);
    picks.push(g);
    if (picks.length === 4) break;
  }
  if (picks.length < 3) return null;
  const spots = [
    'left-0 top-10 -rotate-6 w-44',
    'left-36 top-0 rotate-3 w-48',
    'left-12 top-48 rotate-2 w-40',
    'left-48 top-52 -rotate-3 w-44',
  ];
  return (
    <div className="relative hidden h-[24rem] w-[24rem] shrink-0 self-center lg:block" aria-label="A few gifts from the list">
      {picks.map((g, i) => (
        <button
          key={g.id}
          type="button"
          onClick={() => onOpen(g)}
          className={`collage absolute ${spots[i]} rounded-2xl bg-white p-2 pb-3 shadow-[0_18px_40px_-20px_rgb(20_33_61/0.55)]`}
          style={{ zIndex: i === 1 ? 3 : i }}
        >
          <img src={g.image_url!} alt="" referrerPolicy="no-referrer" className="aspect-square w-full rounded-xl object-cover" />
          <span className="mt-2 block truncate px-1 text-left text-[0.8125rem] font-semibold text-ink">{g.title}</span>
        </button>
      ))}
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
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" aria-label="Loading gifts">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-[18px] border border-rule bg-surface">
          <div className="skeleton aspect-square sm:aspect-[4/3]" />
          <div className="space-y-2 p-3 sm:p-4">
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="skeleton h-3.5 w-full rounded" />
            <div className="skeleton mt-3 h-12 rounded-xl" />
          </div>
        </li>
      ))}
    </ul>
  );
}
