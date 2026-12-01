// Remembers the release codes this browser received, so the person who
// reserved a gift can release it with one tap. This is a convenience cache
// for credentials only; the reservation itself lives in the database.

import type { Gift } from './types';

type Entry = { code: string; name: string; reservedAt: string };
const KEY = 'jw2026.release-codes';
const NAME_KEY = 'jw2026.last-name';

function read(): Record<string, Entry> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, Entry>) : {};
  } catch {
    return {};
  }
}

function write(all: Record<string, Entry>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode or storage full: the code is still shown on screen */
  }
}

export function rememberCode(giftId: string, entry: Entry) {
  write({ ...read(), [giftId]: entry });
}

export function forgetCode(giftId: string) {
  const all = read();
  delete all[giftId];
  write(all);
}

/** The stored code, but only if it belongs to the reservation that is live now. */
export function codeFor(gift: Gift): string | null {
  const e = read()[gift.id];
  if (!e || !gift.reservation) return null;
  return Date.parse(e.reservedAt) === Date.parse(gift.reservation.reserved_at) ? e.code : null;
}

/** Drop codes for reservations that no longer exist. */
export function pruneCodes(gifts: Gift[]) {
  const all = read();
  let changed = false;
  for (const id of Object.keys(all)) {
    const g = gifts.find((x) => x.id === id);
    if (!g || !g.reservation || Date.parse(g.reservation.reserved_at) !== Date.parse(all[id].reservedAt)) {
      delete all[id];
      changed = true;
    }
  }
  if (changed) write(all);
}

export function lastName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}
