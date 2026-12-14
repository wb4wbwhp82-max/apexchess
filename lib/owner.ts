/** The owner account. The id is the source of truth; the name is a fallback. */
export const OWNER_PROFILE_ID = "a107704cf23f08e88d";

export function isOwnerProfile(player: {
  id?: string | null;
  name?: string | null;
  kind?: string | null;
}): boolean {
  // The bot named Aden is not the owner.
  if (player.kind === "bot") return false;
  if (player.id && player.id === OWNER_PROFILE_ID) return true;
  return (player.name ?? "").trim().toLowerCase() === "aden";
}
