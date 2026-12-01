import type { Gift } from '../lib/types';
import type { LiveState } from '../hooks/useWishlist';

export function Header({ gifts, live, onSuggest }: { gifts: Gift[] | null; live: LiveState; onSuggest?: () => void }) {
  const total = gifts?.length ?? 0;
  const reserved = gifts?.filter((g) => g.reservation).length ?? 0;
  const available = total - reserved;
  const loading = gifts === null;

  // Ticks follow list order, so the strip mirrors the list below it.
  const ticks = gifts ?? Array.from({ length: 48 }, () => null);

  return (
    <header className="pb-5 pt-[max(1.75rem,env(safe-area-inset-top))] sm:pb-6 sm:pt-14">
      <h1 className="display text-[clamp(2.35rem,10.4vw,4.25rem)] text-ink">
        Jorgen’s Wishlist <span className="whitespace-nowrap">2026</span>
      </h1>

      <p className="mt-3 max-w-[36ch] text-[1rem] leading-relaxed text-ink-3 sm:mt-4 sm:text-[1.0625rem]">
        Pick a gift, reserve it with your name, and everyone sees it’s taken. No account needed.
      </p>
      {onSuggest && (
        <button
          type="button"
          onClick={onSuggest}
          className="-ml-1 mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-[0.9375rem] font-semibold text-action underline-offset-4 hover:underline"
        >
          <svg viewBox="0 0 24 24" className="size-[1.125rem]" aria-hidden="true">
            <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0012 3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          Have a better idea? Suggest a gift
        </button>
      )}

      <section
        aria-label="Reservation progress"
        className="mt-5 rounded-[18px] bg-ink px-4 py-3.5 text-white shadow-[0_18px_40px_-24px_rgb(20_33_61/0.8)] sm:mt-7 sm:rounded-[20px] sm:p-5"
      >
        <div className="flex items-end justify-between gap-4">
          <Stat value={loading ? '–' : available} label="available" />
          <Stat value={loading ? '–' : reserved} label="reserved" align="right" accent />
        </div>

        <div
          role="progressbar"
          aria-label="Gifts reserved"
          aria-valuemin={0}
          aria-valuemax={total || 48}
          aria-valuenow={reserved}
          aria-valuetext={`${reserved} of ${total} gifts reserved`}
          className="mt-3 grid gap-[2px] sm:mt-4 sm:gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${Math.max(ticks.length, 1)}, minmax(0, 1fr))` }}
        >
          {ticks.map((g, i) => (
            <span
              key={g?.id ?? i}
              className={`tick block h-2.5 rounded-[2px] sm:h-7 sm:rounded-[3px] ${
                g?.reservation ? 'bg-sticker' : 'bg-white/14'
              } ${loading ? 'skeleton opacity-20' : ''}`}
            />
          ))}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-3 sm:mt-3">
          <p className="text-[0.875rem] text-white/75 sm:text-[0.9375rem]">
            {loading ? 'Loading gifts…' : `${reserved} of ${total} gifts reserved`}
          </p>
          <LiveBadge live={live} />
        </div>
      </section>
    </header>
  );
}

function Stat({
  value,
  label,
  align = 'left',
  accent = false,
}: {
  value: number | string;
  label: string;
  align?: 'left' | 'right';
  accent?: boolean;
}) {
  return (
    <p className={align === 'right' ? 'text-right' : ''}>
      <span
        className={`display block text-[1.9rem] tabular-nums sm:text-[2.5rem] ${accent ? 'text-sticker' : 'text-white'}`}
        style={{ lineHeight: 1 }}
      >
        {value}
      </span>
      <span className="mt-0.5 block text-[0.875rem] text-white/75 sm:mt-1 sm:text-[0.9375rem]">{label}</span>
    </p>
  );
}

function LiveBadge({ live }: { live: LiveState }) {
  const text = live === 'live' ? 'Live' : live === 'connecting' ? 'Connecting' : 'Reconnecting';
  return (
    <span
      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[0.8125rem] font-medium text-white/85"
      title={live === 'live' ? 'Changes from other people appear instantly' : 'Changes appear when the connection returns'}
    >
      <span
        className={`size-2 rounded-full ${live === 'live' ? 'bg-ok' : 'animate-pulse bg-sticker-deep'}`}
        aria-hidden="true"
      />
      {text}
    </span>
  );
}
