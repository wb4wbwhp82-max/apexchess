export interface Emote {
  id: string;
  glyph: string;
  label: string;
}

export const EMOTES: Emote[] = [
  { id: "gg", glyph: "🤝", label: "Good game" },
  { id: "nice", glyph: "👍", label: "Nice move" },
  { id: "wow", glyph: "😮", label: "Wow" },
  { id: "fire", glyph: "🔥", label: "On fire" },
  { id: "laugh", glyph: "😂", label: "That was funny" },
  { id: "think", glyph: "🤔", label: "Thinking" },
];

export function emoteGlyph(id: string | null | undefined): string {
  return EMOTES.find((e) => e.id === id)?.glyph ?? "💬";
}
