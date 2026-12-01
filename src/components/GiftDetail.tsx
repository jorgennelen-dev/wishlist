import type { Gift } from '../lib/types';
import { photoCredits } from '../lib/photoCredits';
import { Sheet, btn } from './Sheet';
import { Photo } from './GiftCard';

type Props = {
  gift: Gift | null;
  mine: boolean;
  owner: boolean;
  onClose: () => void;
  onReserve: (g: Gift) => void;
  onRelease: (g: Gift) => void;
  onEdit: (g: Gift) => void;
};

/** Large photo + full details, opened by tapping a card’s photo. */
export function GiftDetail({ gift, mine, owner, onClose, onReserve, onRelease, onEdit }: Props) {
  const credit = gift?.image_url ? photoCredits[gift.image_url] : undefined;
  return (
    <Sheet open={!!gift} onClose={onClose} title={gift?.title ?? ''} bare>
      {gift && (
        <>
          <div className="relative overflow-hidden bg-paper">
            {gift.image_url && (
              <img src={gift.image_url} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-2xl" />
            )}
            <Photo gift={gift} className="aspect-[4/3] bg-transparent sm:aspect-[16/11]" fit="contain" />
            {gift.reservation && (
              <span className="sticker absolute bottom-3 left-4 rounded-md bg-sticker px-2.5 py-1 text-[0.875rem] font-bold uppercase tracking-wide text-ink">Taken</span>
            )}
          </div>

          <div className="px-5 pt-4 sm:px-6">
            <p className="text-[0.8125rem] font-semibold uppercase tracking-wide text-ink-3">{gift.category}</p>
            <h2 className="condensed mt-1 text-[1.5rem] font-bold leading-tight text-ink">{gift.title}</h2>
            {gift.description && <p className="mt-2 text-[1rem] leading-relaxed text-ink-2">{gift.description}</p>}
            {credit && (
              <p className="mt-3 text-[0.75rem] text-muted">
                Photo: {credit.author},{' '}
                <a href={credit.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  Wikimedia Commons
                </a>
                , {credit.license}
              </p>
            )}
          </div>

          <div className="sticky bottom-0 mt-4 grid gap-2.5 border-t border-rule/70 bg-surface/95 px-5 pb-1 pt-3 backdrop-blur sm:px-6 sm:pb-6">
            {gift.reservation ? (
              <>
                <p className="flex items-center gap-2 rounded-xl bg-sticker/35 px-4 py-3 font-semibold text-ink">
                  <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span className="min-w-0 truncate">
                    Reserved by {gift.reservation.reserved_by}
                    {mine && ' (you)'}
                  </span>
                </p>
                <button type="button" className={btn.secondary} onClick={() => onRelease(gift)}>
                  Release
                </button>
              </>
            ) : (
              <div className="flex gap-2.5">
                <button type="button" className={`${btn.primary} min-w-0 flex-1`} onClick={() => onReserve(gift)}>
                  Reserve
                  <span className="sr-only">{gift.title}</span>
                </button>
                {gift.url && (
                  <a
                    href={gift.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-rule bg-surface px-4 text-[1rem] font-semibold text-ink transition-colors hover:bg-paper"
                  >
                    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                      <path d="M5 7h14l-1.4 9.2a2 2 0 01-2 1.8H8.4a2 2 0 01-2-1.8z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
                      <path d="M9 10V6a3 3 0 016 0v4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                    </svg>
                    Where to buy
                    <span className="sr-only">(opens a new tab)</span>
                  </a>
                )}
              </div>
            )}
            {owner && (
              <button type="button" className={btn.quiet} onClick={() => onEdit(gift)}>
                Edit this gift
              </button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Attribution for the Wikimedia Commons photos currently on the list. */
export function PhotoCreditsSheet({ open, onClose, gifts }: { open: boolean; onClose: () => void; gifts: Gift[] }) {
  const rows = gifts.filter((g) => g.image_url && photoCredits[g.image_url]);
  return (
    <Sheet open={open} onClose={onClose} title="Photo credits">
      <p className="text-[0.9375rem] text-muted">
        Product photos from Wikimedia Commons, used under the licences below. Other photos were added by Jorgen.
      </p>
      <ul className="mt-4 divide-y divide-rule text-[0.9375rem]">
        {rows.map((g) => {
          const c = photoCredits[g.image_url!];
          return (
            <li key={g.id} className="py-2.5">
              <p className="font-semibold text-ink">{g.title}</p>
              <p className="text-muted">
                <a href={c.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {c.author}
                </a>
                {' · '}
                {c.licenseUrl ? (
                  <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {c.license}
                  </a>
                ) : (
                  c.license
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
