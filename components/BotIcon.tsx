import React from "react";

/**
 * One distinct mark per bot. The icon inherits the bot accent color.
 * Gambit: a pawn with a spark. Fork: one stem, two targets.
 * Pin: a pushpin. Skewer: an arrow through two pieces. Zugzwang: an hourglass.
 */
export function BotIcon({ id }: { id: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="100%"
      height="100%"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {id === "training" && (
        <>
          <path
            d="M9.2 8.5c-1-.8-1.7-2-1.7-3.3a4.5 4.5 0 0 1 9 0c0 1.3-.7 2.5-1.7 3.3"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M8.5 8.5h7l1.2 5H7.3z" fill="currentColor" fillOpacity="0.16" />
          <path d="M6.8 15.5h10.4L19 20H5z" fill="currentColor" fillOpacity="0.16" />
          <path d="M9.2 8.5c-1-.8-1.7-2-1.7-3.3a4.5 4.5 0 0 1 9 0c0 1.3-.7 2.5-1.7 3.3M8.5 8.5h7l1.2 5H7.3zM6.8 15.5h10.4L19 20H5z" />
          <path d="M19 2.5v3M17.5 4h3" />
        </>
      )}

      {id === "greg" && (
        <>
          <path d="M6.5 5c2.9 0 5.5 2.1 5.5 5.3V21" />
          <path d="M17.5 5c-2.9 0-5.5 2.1-5.5 5.3" />
          <circle cx="6.5" cy="5" r="2" fill="currentColor" fillOpacity="0.22" />
          <circle cx="17.5" cy="5" r="2" fill="currentColor" fillOpacity="0.22" />
          <circle cx="6.5" cy="5" r="2" />
          <circle cx="17.5" cy="5" r="2" />
        </>
      )}

      {id === "carl" && (
        <>
          <path d="M13.2 4.6 19.4 10.8" />
          <circle cx="16.4" cy="7.6" r="3.2" fill="currentColor" fillOpacity="0.18" />
          <circle cx="16.4" cy="7.6" r="3.2" />
          <path d="M14.1 9.9 4 20" />
        </>
      )}

      {id === "tara" && (
        <>
          <path d="M3 21 21 3" />
          <path d="M15 3h6v6" />
          <circle cx="8.4" cy="15.6" r="2.1" fill="currentColor" fillOpacity="0.2" />
          <circle cx="8.4" cy="15.6" r="2.1" />
          <circle cx="15.6" cy="8.4" r="2.1" fill="currentColor" fillOpacity="0.2" />
          <circle cx="15.6" cy="8.4" r="2.1" />
        </>
      )}

      {id === "magnus" && (
        <>
          <path d="M6.5 3h11M6.5 21h11" />
          <path d="M8 3c0 4.2 4 5.7 4 9s-4 4.8-4 9" />
          <path d="M16 3c0 4.2-4 5.7-4 9s4 4.8 4 9" />
          <path d="M9 17.6h6L12 13.8z" fill="currentColor" fillOpacity="0.35" stroke="none" />
          <path d="M9.4 5.4c.6 1.4 2.6 1.8 2.6 3.1 0-1.3 2-1.7 2.6-3.1" fill="currentColor" fillOpacity="0.2" stroke="none" />
        </>
      )}
    </svg>
  );
}
