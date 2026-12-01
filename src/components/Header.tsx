import type { Gift } from '../lib/types';
import type { LiveState } from '../hooks/useWishlist';

export function Header({ gifts, live }: { gifts: Gift[] | null; live: LiveState }) {
  const total = gifts?.length ?? 0;
  const reserved = gifts?.filter((g) => g.reservation).length ?? 0;
  const available = total - reserved;
  const loading = gifts === null;

  // Ticks follow list order, so the strip mirrors the list below it.
  const ticks = gifts ?? Array.from({ length: 48 }, () => null);

  return (
    <header className="px-5 pb-6 pt-[max(2.25rem,env(safe-area-inset-top))] sm:px-0 sm:pt-14">
      <h1 className="display text-[clamp(2.6rem,12.5vw,4.25rem)] text-ink">
        Jorgen’s Wishlist <span className="whitespace-nowrap">2026</span>
      </h1>

      <p className="mt-4 max-w-[34ch] text-[1.0625rem] leading-relaxed text-ink-3">
        Pick a gift, reserve it with your name, and everyone sees it’s taken. No account needed.
      </p>

      <section
        aria-label="Reservation progress"
        className="mt-7 rounded-[20px] bg-ink p-4 pb-5 text-white shadow-[0_18px_40px_-24px_rgb(20_33_61/0.8)] sm:p-5"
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
          className="mt-4 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px] sm:grid-cols-[repeat(48,minmax(0,1fr))]"
        >
          {ticks.map((g, i) => (
            <span
              key={g?.id ?? i}
              className={`tick block h-5 rounded-[3px] sm:h-7 ${
                g?.reservation ? 'bg-sticker' : 'bg-white/14'
              } ${loading ? 'skeleton opacity-20' : ''}`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[0.9375rem] text-white/75">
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
        className={`display block text-[2.5rem] tabular-nums ${accent ? 'text-sticker' : 'text-white'}`}
        style={{ lineHeight: 1 }}
      >
        {value}
      </span>
      <span className="mt-1 block text-[0.9375rem] text-white/75">{label}</span>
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
