import { Mode, RatingCategory } from "../engine/types";

export interface BotProfile {
  id: string;
  name: string;
  /** Portrait photo, like the coaches have. */
  image: string;
  /** One line that describes how this bot talks and plays. */
  persona: string;
  elo: number;
  title: string;
  blurb: string;
  depth: number;
  timeMs: number;
  randomness: number;
  captureBias: number;
  centerBias: number;
  hazardBias: number;
  synergyBias: number;
  blunder: number;
  accent: string;
}

export const BOTS: BotProfile[] = [
  {
    id: "training",
    name: "Ben",
    image: "/bots/ben-vector.jpg",
    persona: "Friendly and a little nervous. Plays fast and laughs at his own mistakes.",
    elo: 400,
    title: "The New Guy",
    blurb: "Just started playing. Moves fast, misses stuff, and keeps smiling anyway.",
    depth: 1,
    timeMs: 250,
    randomness: 0.35,
    captureBias: 0,
    centerBias: 0.2,
    hazardBias: 0.2,
    synergyBias: 0,
    blunder: 0.22,
    accent: "#81b64c",
  },
  {
    id: "greg",
    name: "Konstantin",
    image: "/bots/konstantin-mog.jpg",
    persona: "Quiet and cold. Says little and punishes one mistake.",
    elo: 900,
    title: "The Punisher",
    blurb: "Sits back and waits. Leave one piece loose and he takes it.",
    depth: 2,
    timeMs: 500,
    randomness: 0.06,
    captureBias: 70,
    centerBias: 0.15,
    hazardBias: 0,
    synergyBias: 30,
    blunder: 0.1,
    accent: "#e6912c",
  },
  {
    id: "carl",
    name: "Charleigh",
    image: "/bots/charleigh-vector.jpg",
    persona: "Soft spoken and patient. Then the attack lands all at once.",
    elo: 1250,
    title: "The Storm",
    blurb: "Quiet for most of the game. Then every piece turns on you at once.",
    depth: 3,
    timeMs: 900,
    randomness: 0.02,
    captureBias: 10,
    centerBias: 1,
    hazardBias: 1,
    synergyBias: 20,
    blunder: 0.04,
    accent: "#4b98c9",
  },
  {
    id: "tara",
    name: "Emma",
    image: "/bots/emma-vector.jpg",
    persona: "Warm and curious. Always trying a strange new idea.",
    elo: 1550,
    title: "The Trickster",
    blurb: "Loves weird positions and sets traps. You won't see the next one coming.",
    depth: 3,
    timeMs: 1400,
    randomness: 0,
    captureBias: 20,
    centerBias: 0.45,
    hazardBias: 0.8,
    synergyBias: 90,
    blunder: 0.01,
    accent: "#b47ce0",
  },
  {
    id: "magnus",
    name: "Aden",
    image: "/bots/aden-gold.jpg",
    persona: "Cool, calm and a little cocky. He has earned it.",
    elo: 1900,
    title: "The Final Boss",
    blurb: "The best bot here. Sunglasses on, no mistakes, and he knows it.",
    depth: 5,
    timeMs: 2200,
    randomness: 0,
    captureBias: 15,
    centerBias: 0.6,
    hazardBias: 1,
    synergyBias: 70,
    blunder: 0,
    accent: "#d64545",
  },
];

export function botById(id: string): BotProfile {
  return BOTS.find((b) => b.id === id) ?? BOTS[0];
}

export interface TimeControl {
  id: string;
  label: string;
  category: "bullet" | "blitz" | "rapid" | "unlimited";
  initial: number;
  increment: number;
}

export const TIME_CONTROLS: TimeControl[] = [
  { id: "1+0", label: "1+0", category: "bullet", initial: 60, increment: 0 },
  { id: "2+1", label: "2+1", category: "bullet", initial: 120, increment: 1 },
  { id: "3+0", label: "3+0", category: "blitz", initial: 180, increment: 0 },
  { id: "3+2", label: "3+2", category: "blitz", initial: 180, increment: 2 },
  { id: "5+0", label: "5+0", category: "blitz", initial: 300, increment: 0 },
  { id: "10+0", label: "10+0", category: "rapid", initial: 600, increment: 0 },
  { id: "15+10", label: "15+10", category: "rapid", initial: 900, increment: 10 },
  { id: "∞", label: "Unlimited", category: "unlimited", initial: 0, increment: 0 },
];

export function timeControlById(id: string): TimeControl {
  return TIME_CONTROLS.find((t) => t.id === id) ?? TIME_CONTROLS[4];
}

/** The rating group for a clock. Unlimited games are not rated. */
export function ratingCategoryFor(tcId: string): RatingCategory | null {
  const category = timeControlById(tcId).category;
  return category === "unlimited" ? null : category;
}

export const MODE_INFO: {
  id: Mode;
  name: string;
  short: string;
  tagline: string;
  description: string;
  size: number;
}[] = [
  {
    id: "standard",
    name: "Standard Chess",
    short: "Standard",
    tagline: "The classic game",
    description: "Normal chess. Castling, promotion and draws all work as usual.",
    size: 8,
  },
  {
    id: "mutate",
    name: "Mutate Chess",
    short: "Mutate",
    tagline: "Capture to copy moves",
    description: "Take a piece and your piece learns its move. You can hold two extra moves.",
    size: 8,
  },
  {
    id: "shrink",
    name: "Shrink-Zone Chess",
    short: "Shrink-Zone",
    tagline: "The board keeps shrinking",
    description: "A big 10x10 board with 20 pieces. Every four rounds, the outer ring falls away.",
    size: 10,
  },
  {
    id: "royale",
    name: "Mutant Royale",
    short: "Mutant Royale",
    tagline: "Copy moves and survive the shrink",
    description: "Mutate and Shrink in one game: 20 pieces on a 10x10 board that keeps closing in.",
    size: 10,
  },
];

export function modeInfo(mode: Mode) {
  return MODE_INFO.find((m) => m.id === mode) ?? MODE_INFO[0];
}
