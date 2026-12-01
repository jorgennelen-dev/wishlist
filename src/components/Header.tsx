import type { Gift } from '../lib/types';
import type { LiveState } from '../hooks/useWishlist';

type Props = {
  gifts: Gift[] | null;
  live: LiveState;
  onSuggest?: () => void;
  onOpen: (g: Gift) => void;
};

/** Full-bleed dark hero: title, live tally, and a slow strip of gift photos. */
export function Header({ gifts, live, onSuggest, onOpen }: Props) {
  const total = gifts?.length ?? 0;
  const reserved = gifts?.filter((g) => g.reservation).length ?? 0;
  const available = total - reserved;
  const loading = gifts === null;
  const pct = total ? Math.round((reserved / total) * 100) : 0;

  return (
    <header className="hero relative overflow-hidden bg-ink text-white">
      <div className="mx-auto w-full max-w-[72rem] px-5 pb-6 pt-[max(1.75rem,env(safe-area-inset-top))] sm:px-8 sm:pb-8 sm:pt-14">
        <p className="flex items-center gap-2 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-sticker">
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <rect x="4" y="9" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zM12 9c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          Gift list
        </p>
        <h1 className="display mt-3 text-[clamp(2.5rem,11vw,5.25rem)]">
          Jorgen’s Wishlist <span className="whitespace-nowrap text-sticker">2026</span>
        </h1>
        <p className="mt-3 max-w-[38ch] text-[1rem] leading-relaxed text-white/72 sm:mt-4 sm:text-[1.125rem]">
          Pick a gift, reserve it with your name, and everyone sees it’s taken. No account needed.
        </p>

        <section aria-label="Reservation progress" className="mt-6 max-w-[34rem]">
          <div className="flex items-end gap-6">
            <Stat value={loading ? '–' : available} label="available" />
            <Stat value={loading ? '–' : reserved} label="reserved" accent />
            <LiveBadge live={live} />
          </div>
          <div
            role="progressbar"
            aria-label="Gifts reserved"
            aria-valuemin={0}
            aria-valuemax={total || 1}
            aria-valuenow={reserved}
            aria-valuetext={`${reserved} of ${total} gifts reserved`}
            className="mt-4 h-2 overflow-hidden rounded-full bg-white/12"
          >
            <div className="progress h-full rounded-full bg-sticker" style={{ width: `${Math.max(pct, reserved ? 2 : 0)}%` }} />
          </div>
          <p className="mt-2 text-[0.875rem] text-white/60">
            {loading ? 'Loading gifts…' : `${reserved} of ${total} gifts reserved`}
          </p>
        </section>

        {onSuggest && (
          <button
            type="button"
            onClick={onSuggest}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-sticker/60 px-4 text-[0.9375rem] font-semibold text-sticker transition-colors hover:bg-sticker hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="size-[1.125rem]" aria-hidden="true">
              <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0012 3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            Suggest a gift
          </button>
        )}
      </div>

      <PhotoStrip gifts={gifts} onOpen={onOpen} />
    </header>
  );
}

/** Endless, slow strip of gift photos; tap one to open it. */
function PhotoStrip({ gifts, onOpen }: { gifts: Gift[] | null; onOpen: (g: Gift) => void }) {
  const withPhoto = (gifts ?? []).filter((g) => g.image_url);
  if (withPhoto.length < 6) return <div className="h-2" />;
  const loop = [...withPhoto, ...withPhoto];
  return (
    <div className="relative pb-6 sm:pb-8" aria-label="Some of the gifts">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-ink to-transparent sm:w-24" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-ink to-transparent sm:w-24" />
      <div className="marquee flex w-max gap-3" style={{ animationDuration: `${withPhoto.length * 3.2}s` }}>
        {loop.map((g, i) => (
          <button
            key={`${g.id}-${i}`}
            type="button"
            onClick={() => onOpen(g)}
            tabIndex={i < withPhoto.length ? 0 : -1}
            aria-hidden={i >= withPhoto.length}
            aria-label={`Show ${g.title}`}
            className={`relative size-24 shrink-0 overflow-hidden rounded-2xl bg-white/10 ring-1 ring-white/10 transition-transform hover:-translate-y-1 sm:size-32 ${
              g.reservation ? 'opacity-50 grayscale' : ''
            }`}
          >
            <img src={g.image_url!} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ value, label, accent = false }: { value: number | string; label: string; accent?: boolean }) {
  return (
    <p>
      <span className={`display block text-[2.25rem] tabular-nums sm:text-[2.75rem] ${accent ? 'text-sticker' : 'text-white'}`} style={{ lineHeight: 1 }}>
        {value}
      </span>
      <span className="mt-1 block text-[0.875rem] text-white/60">{label}</span>
    </p>
  );
}

function LiveBadge({ live }: { live: LiveState }) {
  const text = live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Reconnecting';
  return (
    <span
      className="mb-1 ml-auto inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[0.8125rem] font-medium text-white/85"
      title={live === 'live' ? 'Changes from other people appear instantly' : 'Changes appear when the connection returns'}
    >
      <span className={`size-2 rounded-full ${live === 'live' ? 'animate-pulse bg-[#3ddc84]' : 'animate-pulse bg-sticker-deep'}`} aria-hidden="true" />
      {text}
    </span>
  );
}
