import { memo, useEffect, useRef, useState } from 'react';
import type { Gift } from '../lib/types';
import { CategoryIcon, lookFor } from '../lib/categories';
import { btn } from './Sheet';

type Props = {
  gift: Gift;
  mine: boolean;
  owner: boolean;
  onReserve: (g: Gift) => void;
  onRelease: (g: Gift) => void;
  onOpen: (g: Gift) => void;
  onEdit: (g: Gift) => void;
  onRemove: (g: Gift) => void;
};

function GiftCardInner({ gift, mine, owner, onReserve, onRelease, onOpen, onEdit, onRemove }: Props) {
  const reserved = !!gift.reservation;

  // Play the sticker animation only when the status flips while on screen.
  const wasReserved = useRef(reserved);
  const [stamp, setStamp] = useState(false);
  useEffect(() => {
    if (reserved && !wasReserved.current) setStamp(true);
    wasReserved.current = reserved;
  }, [reserved]);

  return (
    <li
      className={`card group flex min-w-0 flex-col overflow-hidden rounded-[18px] border bg-surface ${
        reserved ? 'border-rule/70' : 'border-rule'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(gift)}
        className="relative block w-full overflow-hidden text-left focus-visible:rounded-none"
        aria-label={`Show ${gift.title}`}
      >
        <Photo gift={gift} dim={reserved} />
        {reserved && (
          <span className={`sticker absolute left-2.5 top-2.5 rounded-md bg-sticker px-2 py-1 text-[0.8125rem] font-bold uppercase tracking-wide text-ink ${stamp ? 'sticker-in' : ''}`}>
            Taken
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <h3 className={`line-clamp-2 text-[0.9875rem] font-semibold leading-snug sm:text-[1.0625rem] ${reserved ? 'text-ink-3' : 'text-ink'}`}>
          {gift.title}
        </h3>
        {gift.description && (
          <p className="mt-1 line-clamp-2 text-[0.875rem] leading-snug text-muted sm:text-[0.9375rem]">{gift.description}</p>
        )}
        {gift.url && (
          <a
            href={gift.url}
            target="_blank"
            rel="noopener noreferrer"
            className="-ml-1 mt-1 inline-flex min-h-10 w-fit items-center gap-1.5 rounded-lg px-1 text-[0.875rem] font-semibold text-action underline-offset-4 hover:underline sm:text-[0.9375rem]"
          >
            Where to buy
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sr-only">(opens a new tab)</span>
          </a>
        )}

        <div className="mt-auto pt-2.5">
          {reserved ? (
            <div className="grid gap-1 sm:flex sm:items-center sm:justify-between sm:gap-3">
              <p className="flex min-h-10 min-w-0 items-center gap-1.5 text-[0.875rem] font-semibold text-ink-3 sm:text-[0.9375rem]">
                <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-ok" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="truncate">
                  Reserved by {gift.reservation!.reserved_by}
                  {mine && ' (you)'}
                </span>
              </p>
              <button
                type="button"
                onClick={() => onRelease(gift)}
                className={`${btn.quiet} -ml-3 w-fit shrink-0 sm:ml-0 ${mine ? '' : 'text-muted'}`}
                aria-label={`Release reservation for ${gift.title}`}
              >
                Release
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => onReserve(gift)} className={btn.primary}>
              Reserve
              <span className="sr-only">{gift.title}</span>
            </button>
          )}
        </div>

        {owner && (
          <div className="-mx-3 -mb-3 mt-3 grid grid-cols-2 border-t border-rule sm:-mx-4 sm:-mb-4">
            <button type="button" onClick={() => onEdit(gift)} className="min-h-11 text-[0.875rem] font-semibold text-action hover:bg-action/6" aria-label={`Edit ${gift.title}`}>
              Edit
            </button>
            <button
              type="button"
              onClick={() => onRemove(gift)}
              className="min-h-11 border-l border-rule text-[0.875rem] font-semibold text-danger hover:bg-danger/6"
              aria-label={`Remove ${gift.title}`}
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

export function Photo({ gift, dim = false, className = 'aspect-square sm:aspect-[4/3]', fit = 'cover' }: { gift: Gift; dim?: boolean; className?: string; fit?: 'cover' | 'contain' }) {
  const [state, setState] = useState<'loading' | 'ok' | 'broken'>('loading');
  const look = lookFor(gift.category);
  useEffect(() => setState('loading'), [gift.image_url]);
  const showImage = !!gift.image_url && state !== 'broken';

  return (
    <span
      className={`relative block w-full overflow-hidden ${className} ${dim ? 'opacity-55 grayscale-[45%]' : ''}`}
      style={{ background: `linear-gradient(135deg, ${look.bg} 0%, #ffffff 120%)`, color: look.fg }}
    >
      {showImage ? (
        <>
          {state === 'loading' && <span className="skeleton absolute inset-0 block opacity-60" />}
          <img
            src={gift.image_url!}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setState('ok')}
            onError={() => setState('broken')}
            className={`photo absolute inset-0 size-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
          />
        </>
      ) : (
        <span className="absolute inset-0 grid place-items-center">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute -bottom-6 -right-6 size-40 opacity-[0.08]">
            {look.icon}
          </svg>
          <CategoryIcon category={gift.category} className="size-12 sm:size-14" />
        </span>
      )}
    </span>
  );
}

export const GiftCard = memo(GiftCardInner);
