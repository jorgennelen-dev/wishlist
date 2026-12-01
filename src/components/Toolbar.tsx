import { useEffect, useRef, useState } from 'react';
import { CategoryIcon, lookFor } from '../lib/categories';

export type StatusFilter = 'all' | 'available' | 'reserved';

type Props = {
  query: string;
  onQuery: (q: string) => void;
  status: StatusFilter;
  onStatus: (s: StatusFilter) => void;
  category: string | null;
  onCategory: (c: string | null) => void;
  categories: { name: string; count: number; available: number }[];
  counts: Record<StatusFilter, number>;
};

/**
 * Sticky search + one scrollable row of filter pills (status, then
 * categories). On phones it slides away while scrolling down and comes
 * back on the slightest scroll up, so the photos get the whole screen.
 */
export function Toolbar(props: Props) {
  const { query, onQuery, status, onStatus, category, onCategory, categories, counts } = props;
  const hidden = useHideOnScroll();
  const railRef = useRef<HTMLDivElement>(null);

  // Keep the selected category pill in view.
  useEffect(() => {
    const el = railRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [category]);

  return (
    <div
      className={`toolbar sticky top-0 z-20 -mx-5 border-b border-rule/70 bg-paper/88 px-5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md sm:mx-0 sm:rounded-b-2xl sm:px-0 ${
        hidden ? 'toolbar-hidden' : ''
      }`}
    >
      <label className="relative block">
        <span className="sr-only">Search gifts</span>
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search gifts"
          enterKeyHint="search"
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-rule bg-surface pl-11 pr-11 text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-3 focus:ring-action/20 sm:h-12 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQuery('')}
            className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-paper"
            aria-label="Clear search"
          >
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </label>

      <div ref={railRef} className="rail no-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:px-0 lg:flex-wrap lg:overflow-visible">
        <div role="radiogroup" aria-label="Show" className="flex shrink-0 gap-1 rounded-full bg-rule/60 p-1">
          {(['all', 'available', 'reserved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={status === s}
              onClick={() => onStatus(s)}
              className={`h-8 shrink-0 rounded-full px-3 text-[0.875rem] font-semibold transition-colors ${
                status === s ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {s === 'all' ? 'All' : s === 'available' ? 'Available' : 'Reserved'}
              <span className="ml-1 font-medium tabular-nums text-muted">{counts[s]}</span>
            </button>
          ))}
        </div>

        <span className="my-1.5 w-px shrink-0 bg-rule lg:hidden" aria-hidden="true" />

        <div role="group" aria-label="Categories" className="flex gap-2 lg:contents">
          {categories.map((c) => {
            const on = category === c.name;
            const look = lookFor(c.name);
            return (
              <button
                key={c.name}
                type="button"
                data-selected={on}
                aria-pressed={on}
                onClick={() => onCategory(on ? null : c.name)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border pl-1.5 pr-3.5 text-[0.875rem] font-semibold transition-colors ${
                  on ? 'border-ink bg-ink text-white' : 'border-rule bg-surface text-ink hover:border-ink-3/40'
                }`}
              >
                <span
                  className="grid size-7 place-items-center rounded-full"
                  style={on ? { background: 'rgb(255 255 255 / 0.14)' } : { background: look.bg, color: look.fg }}
                >
                  <CategoryIcon category={c.name} className="size-4" />
                </span>
                {c.name}
                {on && (
                  <svg viewBox="0 0 24 24" className="-mr-1 size-4" aria-hidden="true">
                    <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** True while the user scrolls down on a phone (past the header). */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - last;
        if (!mq.matches || y < 420 || document.activeElement?.tagName === 'INPUT') setHidden(false);
        else if (dy > 6) setHidden(true);
        else if (dy < -6) setHidden(false);
        last = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return hidden;
}
