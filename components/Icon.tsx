import React from "react";

export type IconName =
  | "play"
  | "puzzle"
  | "book"
  | "bot"
  | "trophy"
  | "archive"
  | "sliders"
  | "volume"
  | "mute"
  | "flip"
  | "flag"
  | "draw"
  | "copy"
  | "share"
  | "close"
  | "check"
  | "chevronDown"
  | "chevronLeft"
  | "chevronRight"
  | "first"
  | "last"
  | "clock"
  | "spark"
  | "crown"
  | "flame"
  | "user"
  | "logout"
  | "search"
  | "info"
  | "bolt"
  | "target"
  | "swords"
  | "grid"
  | "reset"
  | "download"
  | "eye"
  | "plus"
  | "emote"
  | "undo";

const PATHS: Record<IconName, React.ReactNode> = {
  play: <path d="M7 4.5v15l13-7.5z" />,
  puzzle: (
    <path d="M9 3h6v3a2 2 0 1 0 4 0h2v6h-3a2 2 0 1 1 0 4h3v6h-6v-3a2 2 0 1 0-4 0v3H5v-6h3a2 2 0 1 0 0-4H5V6h4z" />
  ),
  book: (
    <>
      <path d="M12 6.5C10.5 5 8.5 4.5 4 4.5v13c4.5 0 6.5.5 8 2 1.5-1.5 3.5-2 8-2v-13c-4.5 0-6.5.5-8 2z" />
      <path d="M12 6.5v13" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="7" width="16" height="13" rx="4" />
      <path d="M12 3v4M8.5 12h.01M15.5 12h.01M9 16h6" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v4a5 5 0 0 1-10 0z" />
      <path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5A3.5 3.5 0 0 1 16.5 11" />
      <path d="M12 13v4M8.5 21h7M10 17h4" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v10h14V9M9 13h6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h7M15 7h5M4 17h5M13 17h7" />
      <circle cx="13" cy="7" r="2" />
      <circle cx="11" cy="17" r="2" />
    </>
  ),
  volume: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16 9l5 6M21 9l-5 6" />
    </>
  ),
  flip: (
    <>
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 5h11l-2 3.5L16 12H5" />
    </>
  ),
  draw: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4v16" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" opacity="0.85" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5h10" />
    </>
  ),
  share: (
    <>
      <path d="M4 12v8h16v-8" />
      <path d="M12 16V4M8 8l4-4 4 4" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M4.5 12.5l5 5L20 6.5" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  chevronLeft: <path d="M15 5l-7 7 7 7" />,
  chevronRight: <path d="M9 5l7 7-7 7" />,
  first: (
    <>
      <path d="M6 5v14" />
      <path d="M19 5l-9 7 9 7z" />
    </>
  ),
  last: (
    <>
      <path d="M18 5v14" />
      <path d="M5 5l9 7-9 7z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  spark: <path d="M12 2l2.2 6.2L20.5 10l-6.3 2.1L12 18.5l-2.2-6.4L3.5 10l6.3-1.8z" />,
  crown: <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />,
  flame: (
    <path d="M12 2c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1.5 0 2-2 1-9z" />
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  logout: (
    <>
      <path d="M14 4H5v16h9M17 8l4 4-4 4M21 12H10" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.5h.01" />
    </>
  ),
  bolt: <path d="M13 2L4 14h6l-1 8 9-12h-6z" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  swords: (
    <>
      <path d="M3 21l5-5M3 16l5 5M14 3l7 7-4 4-7-7zM21 3l-4 4" />
      <path d="M7 13l4 4-3 3-4-4z" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  reset: (
    <>
      <path d="M4 11a8 8 0 1 1 2 6" />
      <path d="M4 5v6h6" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  emote: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 14.5c.9 1.3 2 2 3.5 2s2.6-.7 3.5-2" />
      <path d="M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  undo: (
    <>
      <path d="M4 11a8 8 0 1 1 2 6" />
      <path d="M4 5v6h6" />
      <path d="M9 12h6" />
    </>
  ),
};

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className,
  filled = false,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
