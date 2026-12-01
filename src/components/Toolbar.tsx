import { useState } from 'react';
import { CategoryIcon, lookFor } from '../lib/categories';
import { Sheet } from './Sheet';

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

export function Toolbar(props: Props) {
  const { query, onQuery, status, onStatus, category, onCategory, categories, counts } = props;
  const [sheet, setSheet] = useState(false);

  return (
    <div className="sticky top-0 z-20 -mx-5 border-b border-rule/80 bg-paper/92 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-md supports-[backdrop-filter]:bg-paper/80 sm:mx-0 sm:rounded-b-2xl sm:px-0">
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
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
            className="h-12 w-full rounded-xl border border-rule bg-surface pl-11 pr-11 text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-3 focus:ring-action/20 [&::-webkit-search-cancel-button]:hidden"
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
        <button
          type="button"
          onClick={() => setSheet(true)}
          className={`relative inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-[0.9375rem] font-semibold ${
            category ? 'border-ink bg-ink text-white' : 'border-rule bg-surface text-ink'
          }`}
          aria-haspopup="dialog"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="max-[359px]:sr-only">{category ? 'Filtered' : 'Categories'}</span>
        </button>
      </div>

      <div role="radiogroup" aria-label="Show" className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-rule/55 p-1">
        {(['all', 'available', 'reserved'] as const).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={status === s}
            onClick={() => onStatus(s)}
            className={`min-h-10 rounded-[10px] px-2 text-[0.9375rem] font-semibold transition-colors ${
              status === s ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {s === 'all' ? 'All' : s === 'available' ? 'Available' : 'Reserved'}
            <span className="ml-1 font-medium tabular-nums text-muted">{counts[s]}</span>
          </button>
        ))}
      </div>

      {category && (
        <div className="mt-2.5 flex items-center gap-2">
          <span className="text-[0.9375rem] text-muted">Showing</span>
          <button
            type="button"
            onClick={() => onCategory(null)}
            className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-ink py-1 pl-3 pr-2 text-[0.9375rem] font-semibold text-white"
            aria-label={`Remove filter: ${category}`}
          >
            <span className="truncate">{category}</span>
            <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
              <path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Categories">
        <ul className="-mx-2 grid gap-1">
          <CategoryOption
            label="All categories"
            sub={`${categories.reduce((n, c) => n + c.count, 0)} gifts`}
            selected={category === null}
            onClick={() => {
              onCategory(null);
              setSheet(false);
            }}
          />
          {categories.map((c) => (
            <CategoryOption
              key={c.name}
              label={c.name}
              sub={`${c.available} of ${c.count} available`}
              category={c.name}
              selected={category === c.name}
              onClick={() => {
                onCategory(c.name);
                setSheet(false);
              }}
            />
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

function CategoryOption({
  label,
  sub,
  category,
  selected,
  onClick,
}: {
  label: string;
  sub: string;
  category?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const look = category ? lookFor(category) : null;
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left ${selected ? 'bg-paper' : 'hover:bg-paper/70'}`}
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-[11px]"
          style={look ? { background: look.bg, color: look.fg } : { background: 'var(--color-ink)', color: 'white' }}
        >
          {category ? (
            <CategoryIcon category={category} className="size-5" />
          ) : (
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
              <path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{label}</span>
          <span className="block text-[0.875rem] text-muted">{sub}</span>
        </span>
        {selected && (
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-action" aria-hidden="true">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    </li>
  );
}
