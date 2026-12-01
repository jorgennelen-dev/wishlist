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
    <Sheet open={!!gift} onClose={onClose} title={gift?.title ?? ''}>
      {gift && (
        <>
          <div className="-mx-5 sm:mx-0 sm:overflow-hidden sm:rounded-2xl">
            <Photo gift={gift} className="aspect-[4/3] bg-paper" fit="contain" />
          </div>
          {credit && (
            <p className="mt-1.5 text-[0.75rem] text-muted">
              Photo: {credit.author},{' '}
              <a href={credit.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Wikimedia Commons
              </a>
              , {credit.license}
            </p>
          )}
          <p className="mt-3 text-[0.875rem] font-semibold uppercase tracking-wide text-ink-3">{gift.category}</p>
          {gift.description && <p className="mt-1.5 text-ink-2">{gift.description}</p>}

          <div className="mt-5 grid gap-2.5">
            {gift.reservation ? (
              <>
                <p className="rounded-xl bg-sticker/40 px-4 py-3 font-semibold text-ink">
                  Reserved by {gift.reservation.reserved_by}
                  {mine && ' (you)'}
                </p>
                <button type="button" className={btn.secondary} onClick={() => onRelease(gift)}>
                  Release
                </button>
              </>
            ) : (
              <button type="button" className={btn.primary} onClick={() => onReserve(gift)}>
                Reserve this gift
              </button>
            )}
            {gift.url && (
              <a href={gift.url} target="_blank" rel="noopener noreferrer" className={btn.secondary}>
                Where to buy
                <span className="sr-only">(opens a new tab)</span>
              </a>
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
