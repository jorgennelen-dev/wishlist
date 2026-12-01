import type { ReactNode } from 'react';

type Look = { fg: string; bg: string; icon: ReactNode };

const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const icons = {
  chip: (
    <g {...p}>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </g>
  ),
  music: (
    <g {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7.5 5v8M12 5v8M16.5 5v8M3 13h18" />
    </g>
  ),
  camera: (
    <g {...p}>
      <path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </g>
  ),
  lamp: (
    <g {...p}>
      <path d="M4 5h16M8 5l1 4h6l1-4M12 9v10M7 19h10" />
    </g>
  ),
  pen: (
    <g {...p}>
      <path d="M15.5 4.5l4 4L9 19l-5 1 1-5z" />
      <path d="M13.5 6.5l4 4" />
    </g>
  ),
  mountain: (
    <g {...p}>
      <path d="M3 19l6.5-11 3.5 6 2-3 6 8z" />
      <path d="M8 10.5l1.5 1.3 1.6-1.4" />
    </g>
  ),
  gamepad: (
    <g {...p}>
      <path d="M7 7h10a4 4 0 014 4.4l-.6 4.5a2.4 2.4 0 01-4.2 1.2L14.5 15h-5l-1.7 2.1a2.4 2.4 0 01-4.2-1.2L3 11.4A4 4 0 017 7z" />
      <path d="M8 10v3M6.5 11.5h3M15.5 11h.01M17.5 12.5h.01" />
    </g>
  ),
  plug: (
    <g {...p}>
      <path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 01-11 0zM12 16.5V21" />
    </g>
  ),
  gift: (
    <g {...p}>
      <rect x="4" y="9" width="16" height="11" rx="1.5" />
      <path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9zM12 9c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9z" />
    </g>
  ),
};

const known: Record<string, Look> = {
  'Tech & electronics': { fg: '#1d4ed8', bg: '#e1e9fd', icon: icons.chip },
  'Music production': { fg: '#6d35d6', bg: '#ece5fc', icon: icons.music },
  'Photography & drone': { fg: '#0b6b84', bg: '#dbf0f4', icon: icons.camera },
  'Desk & productivity': { fg: '#9a5a00', bg: '#fbeed6', icon: icons.lamp },
  'Creative tools & design': { fg: '#b0175a', bg: '#fbe2ec', icon: icons.pen },
  'Outdoor & camping': { fg: '#17713a', bg: '#dff1e5', icon: icons.mountain },
  'Gaming & setup': { fg: '#b4400b', bg: '#fde4d8', icon: icons.gamepad },
  'Useful small gadgets': { fg: '#3d4e73', bg: '#e4e8ef', icon: icons.plug },
};

const fallbacks = [
  { fg: '#0b6b84', bg: '#dbf0f4' },
  { fg: '#9a5a00', bg: '#fbeed6' },
  { fg: '#b0175a', bg: '#fbe2ec' },
  { fg: '#17713a', bg: '#dff1e5' },
  { fg: '#1d4ed8', bg: '#e1e9fd' },
  { fg: '#6d35d6', bg: '#ece5fc' },
];

export function lookFor(category: string): Look {
  if (known[category]) return known[category];
  let h = 0;
  for (const ch of category) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { ...fallbacks[h % fallbacks.length], icon: icons.gift };
}

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      {lookFor(category).icon}
    </svg>
  );
}
