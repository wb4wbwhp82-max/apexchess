/** The owner account. The name is a fallback if the id ever changes. */
export const OWNER_PROFILE_ID = "a107704cf23f08e88d";

export function isOwner(player: {
  id?: string | null;
  name?: string | null;
  kind?: string | null;
}): boolean {
  // The bot named Aden is not the owner.
  if (player.kind === "bot") return false;
  if (player.id && player.id === OWNER_PROFILE_ID) return true;
  return (player.name ?? "").trim().toLowerCase() === "aden";
}

/** A small black cartoon hammer that marks the site owner. */
export function OwnerBadge({ size = 18 }: { size?: number }) {
  return (
    <span
      className="owner-badge"
      role="img"
      aria-label="Owner"
      title="Site owner"
      style={size === 18 ? undefined : { width: size, height: size }}
    >
      <svg
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <g transform="rotate(-18 12 12)">
          <rect
            x="10.2"
            y="8.6"
            width="3.6"
            height="11.6"
            rx="1.7"
            fill="#211e1b"
            stroke="#efe8da"
            strokeWidth="1.5"
          />
          <rect
            x="4.6"
            y="3"
            width="14.8"
            height="7"
            rx="2.2"
            fill="#121114"
            stroke="#efe8da"
            strokeWidth="1.7"
          />
          <rect x="7.4" y="4.7" width="5.2" height="1.5" rx="0.75" fill="#565060" />
          <rect x="14.4" y="4.7" width="1.7" height="3.6" rx="0.85" fill="#2a2830" />
          <rect
            x="9.6"
            y="10.4"
            width="4.8"
            height="1.5"
            rx="0.75"
            fill="#3a3540"
            stroke="#efe8da"
            strokeWidth="0.9"
          />
          <circle cx="12" cy="20.4" r="1.5" fill="#121114" stroke="#efe8da" strokeWidth="1.3" />
        </g>
      </svg>
    </span>
  );
}
