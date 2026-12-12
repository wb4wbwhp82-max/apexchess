export type CoachId = "mateo" | "yuna" | "andre" | "nora";

export interface CoachDef {
  id: CoachId;
  name: string;
  role: string;
  style: string;
  image: string;
  accent: string;
  quote: string;
  blurb: string;
  cta: Record<"win" | "loss" | "draw", string>;
}

export const COACHES: CoachDef[] = [
  {
    id: "mateo",
    name: "Mateo",
    role: "Head coach",
    style: "Calm and steady",
    image: "/coaches/mateo.jpg",
    accent: "#81b64c",
    quote: "Easy now. We build this one move at a time.",
    blurb: "A calm veteran. He keeps you steady and reminds you to breathe.",
    cta: {
      win: "Show me the moments",
      loss: "Show me where it turned",
      draw: "Review the moments",
    },
  },
  {
    id: "yuna",
    name: "Yuna",
    role: "Analyst",
    style: "Precise and cool",
    image: "/coaches/yuna.jpg",
    accent: "#6fa8c9",
    quote: "Every move has a reason. Let's find yours.",
    blurb: "She spots the small details and explains them simply.",
    cta: {
      win: "Inspect the moments",
      loss: "Inspect the turning point",
      draw: "Inspect the position",
    },
  },
  {
    id: "andre",
    name: "Andre",
    role: "Motivator",
    style: "Warm and loud",
    image: "/coaches/andre.jpg",
    accent: "#e0a04a",
    quote: "You are closer than you think. Let's go.",
    blurb: "A loud, warm motivator. He celebrates the wins and picks you up after a loss.",
    cta: {
      win: "Let's watch it back",
      loss: "Let's see what happened",
      draw: "Let's review it",
    },
  },
  {
    id: "nora",
    name: "Nora",
    role: "Tactics coach",
    style: "Bold and playful",
    image: "/coaches/nora.jpg",
    accent: "#d9785b",
    quote: "Play to win. Safe is boring.",
    blurb: "A fearless attacker. She loves sharp play, fast finishes and a little trash talk.",
    cta: {
      win: "Show me the finish",
      loss: "Show me where it slipped",
      draw: "Show me the moments",
    },
  },
];

export const DEFAULT_COACH: CoachId = "mateo";

export function coachById(id: CoachId | string | undefined): CoachDef {
  return COACHES.find((c) => c.id === id) ?? COACHES[0];
}
