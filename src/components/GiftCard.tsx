import { memo, useEffect, useRef, useState } from 'react';
import type { Gift } from '../lib/types';
import { CategoryIcon, lookFor } from '../lib/categories';
import { btn } from './Sheet';

type Props = {
  gift: Gift;
  mine: boolean;
  onReserve: (g: Gift) => void;
  onRelease: (g: Gift) => void;
};

function GiftCardInner({ gift, mine, onReserve, onRelease }: Props) {
  const look = lookFor(gift.category);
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
      className={`rounded-[18px] border bg-surface p-4 transition-colors ${
        reserved ? 'border-rule/70 bg-surface/70' : 'border-rule'
      }`}
    >
      <div className="flex gap-4">
        <Thumb gift={gift} look={look} dim={reserved} />
        <div className="min-w-0 flex-1">
          <h3 className={`text-[1.0625rem] font-semibold leading-snug ${reserved ? 'text-ink-3' : 'text-ink'}`}>
            {gift.title}
          </h3>
          {gift.description && (
            <p className="mt-1 text-[0.9375rem] leading-snug text-muted">{gift.description}</p>
          )}
          {gift.url && (
            <a
              href={gift.url}
              target="_blank"
              rel="noopener noreferrer"
              className="-ml-1 mt-1.5 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-[0.9375rem] font-semibold text-action underline-offset-4 hover:underline"
            >
              Where to buy
              <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                <path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="sr-only">(opens a new tab)</span>
            </a>
          )}
        </div>
      </div>

      <div className="mt-3.5">
        {reserved ? (
          <div className="flex min-h-12 items-center justify-between gap-3">
            <p
              className={`sticker inline-flex min-w-0 items-center gap-2 rounded-lg bg-sticker px-3 py-2 text-[0.9375rem] font-semibold text-ink ${
                stamp ? 'sticker-in' : ''
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-4 shrink-0" aria-hidden="true">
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
              className={`${btn.quiet} shrink-0 ${mine ? '' : 'text-muted'}`}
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
    </li>
  );
}

function Thumb({ gift, look, dim }: { gift: Gift; look: ReturnType<typeof lookFor>; dim: boolean }) {
  const [broken, setBroken] = useState(false);
  const showImage = gift.image_url && !broken;
  return (
    <div
      className={`grid size-[4.25rem] shrink-0 place-items-center overflow-hidden rounded-[14px] ${dim ? 'opacity-60 grayscale-[35%]' : ''}`}
      style={{ background: look.bg, color: look.fg }}
    >
      {showImage ? (
        <img
          src={gift.image_url!}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="size-full bg-white object-contain p-1.5"
        />
      ) : (
        <CategoryIcon category={gift.category} className="size-8" />
      )}
    </div>
  );
}

export const GiftCard = memo(GiftCardInner);
