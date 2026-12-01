import { memo, useEffect, useRef, useState } from 'react';
import type { Gift } from '../lib/types';
import { CategoryIcon, lookFor } from '../lib/categories';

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
      className={`card group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface sm:rounded-[18px] ${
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
        <h3 className={`line-clamp-2 text-[0.9375rem] font-semibold leading-snug sm:text-[1.0625rem] ${reserved ? 'text-ink-3' : 'text-ink'}`}>
          {gift.title}
        </h3>
        {gift.description && (
          <p className="mt-1 line-clamp-2 hidden text-[0.9375rem] leading-snug text-muted sm:block">{gift.description}</p>
        )}

        <div className="mt-auto pt-3">
          {reserved ? (
            <div className="flex min-h-11 items-center gap-1">
              <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-3 sm:text-[0.9375rem]">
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
                className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-[0.8125rem] font-semibold hover:bg-action/8 sm:px-3 sm:text-[0.9375rem] ${mine ? 'text-action' : 'text-muted'}`}
                aria-label={`Release reservation for ${gift.title}`}
              >
                Release
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onReserve(gift)}
                className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl bg-action px-2 text-[0.9375rem] font-semibold text-white transition-colors hover:bg-action-press active:bg-action-press sm:min-h-12 sm:text-[1.0625rem]"
              >
                Reserve
                <span className="sr-only">{gift.title}</span>
              </button>
              {gift.url && (
                <a
                  href={gift.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid size-11 shrink-0 place-items-center rounded-xl border border-rule text-ink-3 transition-colors hover:border-action/40 hover:text-action max-[359px]:hidden sm:size-12"
                  aria-label={`Where to buy ${gift.title} (opens a new tab)`}
                  title="Where to buy"
                >
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                    <path d="M5 7h14l-1.4 9.2a2 2 0 01-2 1.8H8.4a2 2 0 01-2-1.8z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
                    <path d="M9 10V6a3 3 0 016 0v4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                  </svg>
                </a>
              )}
            </div>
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
      style={{ background: showImage && fit === 'contain' ? undefined : `linear-gradient(135deg, ${look.bg} 0%, #ffffff 120%)`, color: look.fg }}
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
