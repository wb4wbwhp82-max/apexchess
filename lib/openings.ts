export interface OpeningMove {
  san: string;
  from: string;
  to: string;
  /** "you" is the player's side. "book" is the automatic reply. */
  actor: "you" | "book";
  note: string;
}

export interface OpeningCourse {
  id: string;
  name: string;
  tagline: string;
  idea: string;
  side: "White" | "Black";
  color: "w" | "b";
  moves: OpeningMove[];
}

export const OPENINGS: OpeningCourse[] = [
  {
    id: "italian",
    name: "Italian Game",
    tagline: "A classic, friendly game for White.",
    idea: "Develop quickly, castle early, and aim your bishop at f7.",
    side: "White",
    color: "w",
    moves: [
      {
        san: "e4",
        from: "e2",
        to: "e4",
        actor: "you",
        note: "Take the center and open a path for your bishop.",
      },
      {
        san: "e5",
        from: "e7",
        to: "e5",
        actor: "book",
        note: "Black answers in the center.",
      },
      {
        san: "Nf3",
        from: "g1",
        to: "f3",
        actor: "you",
        note: "Develop a knight and attack the e5 pawn.",
      },
      {
        san: "Nc6",
        from: "b8",
        to: "c6",
        actor: "book",
        note: "Black defends the e5 pawn.",
      },
      {
        san: "Bc4",
        from: "f1",
        to: "c4",
        actor: "you",
        note: "Point your bishop at f7 and get ready to castle.",
      },
      {
        san: "Bc5",
        from: "f8",
        to: "c5",
        actor: "book",
        note: "Black mirrors your plan.",
      },
    ],
  },
  {
    id: "london",
    name: "London System",
    tagline: "A solid setup you can play every game.",
    idea: "Build a safe pawn triangle, then develop your bishop outside the pawns.",
    side: "White",
    color: "w",
    moves: [
      {
        san: "d4",
        from: "d2",
        to: "d4",
        actor: "you",
        note: "Take the center with a pawn.",
      },
      {
        san: "d5",
        from: "d7",
        to: "d5",
        actor: "book",
        note: "Black meets you in the center.",
      },
      {
        san: "Nf3",
        from: "g1",
        to: "f3",
        actor: "you",
        note: "Develop a knight and support d4.",
      },
      {
        san: "Nf6",
        from: "g8",
        to: "f6",
        actor: "book",
        note: "Black develops a knight.",
      },
      {
        san: "Bf4",
        from: "c1",
        to: "f4",
        actor: "you",
        note: "Put your bishop outside the pawn chain.",
      },
      {
        san: "e6",
        from: "e7",
        to: "e6",
        actor: "book",
        note: "Black makes room for the bishop.",
      },
    ],
  },
  {
    id: "sicilian",
    name: "Sicilian Defense",
    tagline: "A sharp reply when White opens with e4.",
    idea: "Trade your wing pawn for White's center pawn and attack later.",
    side: "Black",
    color: "b",
    moves: [
      {
        san: "e4",
        from: "e2",
        to: "e4",
        actor: "book",
        note: "White takes the center.",
      },
      {
        san: "c5",
        from: "c7",
        to: "c5",
        actor: "you",
        note: "Attack d4 and fight for the center.",
      },
      {
        san: "Nf3",
        from: "g1",
        to: "f3",
        actor: "book",
        note: "White develops and prepares d4.",
      },
      {
        san: "d6",
        from: "d7",
        to: "d6",
        actor: "you",
        note: "Support a future e5 or c5 push.",
      },
      {
        san: "d4",
        from: "d2",
        to: "d4",
        actor: "book",
        note: "White opens the center.",
      },
      {
        san: "cxd4",
        from: "c5",
        to: "d4",
        actor: "you",
        note: "Take the pawn and trade a wing pawn for a center pawn.",
      },
    ],
  },
];

export function openingById(id: string): OpeningCourse {
  return OPENINGS.find((o) => o.id === id) ?? OPENINGS[0];
}
