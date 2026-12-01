import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Prevent closing (e.g. while a request is running). */
  locked?: boolean;
  /** No padding or title row: content goes edge to edge (the title is still announced). */
  bare?: boolean;
};

/**
 * Accessible modal built on <dialog>: focus is trapped, Escape and the
 * backdrop close it, and focus returns to the opener. Bottom sheet on
 * phones, centred card on wider screens.
 */
export function Sheet({ open, onClose, title, children, locked = false, bare = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      document.documentElement.classList.add('modal-open');
    }
    if (!open && d.open) d.close();
    return () => {
      if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('modal-open');
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="layer"
      aria-labelledby={bare ? undefined : titleId}
      aria-label={bare ? title : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onClose={() => {
        if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('modal-open');
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div
        className="flex h-full w-full items-end justify-center sm:items-center sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget && !locked) onClose();
        }}
      >
        {bare ? (
          <div className="panel relative max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-[22px] bg-surface pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-lg sm:rounded-[22px] sm:pb-0">
            <button
              type="button"
              onClick={onClose}
              disabled={locked}
              className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-md backdrop-blur hover:bg-white"
              aria-label="Close"
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
            {children}
          </div>
        ) : (
        <div className="panel max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[22px] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:max-w-md sm:rounded-[22px] sm:pb-6 sm:pt-6">
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-rule sm:hidden" aria-hidden="true" />
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="condensed text-[1.35rem] font-bold leading-tight text-ink">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={locked}
              className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-paper disabled:opacity-40"
              aria-label="Close"
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {children}
        </div>
        )}
      </div>
    </dialog>
  );
}

export const btn = {
  primary:
    'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-action px-5 text-[1.0625rem] font-semibold text-white transition-colors active:bg-action-press hover:bg-action-press disabled:cursor-not-allowed disabled:opacity-60',
  secondary:
    'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-rule bg-surface px-5 text-[1.0625rem] font-semibold text-ink transition-colors hover:bg-paper active:bg-paper disabled:opacity-60',
  danger:
    'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-danger px-5 text-[1.0625rem] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-60',
  quiet:
    'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-[0.9375rem] font-semibold text-action hover:bg-action/8 active:bg-action/12',
};

export const field =
  'block w-full rounded-xl border border-rule bg-surface px-4 py-3 text-ink placeholder:text-muted/70 focus:border-action focus:outline-none focus:ring-3 focus:ring-action/20';

export function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 animate-spin" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
