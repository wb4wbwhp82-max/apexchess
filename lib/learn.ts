import { createState, stateFromFENish } from "./engine/engine";
import { Color, GameState, PieceKind } from "./engine/types";
import { MORE_LESSONS } from "./learn-more";

export interface LearnPiece {
  sq: string;
  color: Color;
  kind: PieceKind;
}

export interface LearnTask {
  prompt: string;
  from?: string;
  to?: string;
  /** The promotion piece the player must choose. */
  promo?: PieceKind;
  /** The task is complete when the move gives checkmate. */
  mate?: boolean;
  success: string;
  fail: string;
}

export interface LearnRule {
  title: string;
  body: string;
}

export interface LearnLesson {
  id: string;
  title: string;
  /** Short group name, shown after the lesson number. */
  kicker: string;
  body: string[];
  tip: string;
  piece?: PieceKind;
  task?: LearnTask;
  rules?: LearnRule[];
  cta?: { href: string; label: string };
  build: () => GameState;
}

function board(pieces: LearnPiece[], turn: Color = "w"): GameState {
  const state = stateFromFENish({ mode: "standard", turn, pieces });
  state.castle = { w: { k: false, q: false }, b: { k: false, q: false } };
  return state;
}

const KINGS: LearnPiece[] = [
  { sq: "e1", color: "w", kind: "k" },
  { sq: "e8", color: "b", kind: "k" },
];

const CORE_LESSONS: LearnLesson[] = [
  {
    id: "board",
    title: "The board and the goal",
    kicker: "Start here",
    body: [
      "Chess is played on an 8×8 board. The light square is on your right. Files are the columns, a to h. Ranks are the rows, 1 to 8.",
      "Each square has a name. Say the file first, then the rank. The white king starts on e1. White moves first.",
      "The goal is to trap the other king. You do not capture the king. You put him in a position where he cannot escape.",
    ],
    tip: "Say the file first, then the rank: e4, not 4e.",
    build: () => createState("standard"),
  },
  {
    id: "pawn",
    title: "The pawn",
    kicker: "The pieces",
    piece: "p",
    body: [
      "Pawns move straight forward one square. On their first move, they can move two squares.",
      "Pawns capture diagonally, one square forward. A pawn can never move backward.",
    ],
    tip: "The dots show every legal move for the piece you pick.",
    build: () => board([...KINGS, { sq: "e2", color: "w", kind: "p" }]),
    task: {
      from: "e2",
      to: "e4",
      prompt: "Move your pawn two squares forward, from e2 to e4.",
      success: "Yes. The pawn can jump two squares on its first move.",
      fail: "Pawns move forward. Tap the pawn on e2, then tap e4.",
    },
  },
  {
    id: "capture-pawn",
    title: "Capturing a piece",
    kicker: "Capturing",
    piece: "p",
    body: [
      "You capture an enemy piece when you land on its square. The enemy piece leaves the board.",
      "Pawns move straight, but they capture diagonally. Look at the black pawn on d5.",
    ],
    tip: "A ring around a piece means you can capture it.",
    build: () =>
      board([
        ...KINGS,
        { sq: "e4", color: "w", kind: "p" },
        { sq: "d5", color: "b", kind: "p" },
      ]),
    task: {
      from: "e4",
      to: "d5",
      prompt: "Use your pawn on e4. Capture the black pawn on d5.",
      success: "Correct. Your pawn captured the black pawn.",
      fail: "Pawns capture diagonally. Tap your pawn on e4, then tap d5.",
    },
  },
  {
    id: "knight",
    title: "The knight",
    kicker: "The pieces",
    piece: "n",
    body: [
      "Knights move in an L shape. Two squares one way, then one square to the side.",
      "The knight can jump over other pieces. A knight always lands on a square of the other color.",
    ],
    tip: "From g1, the knight can reach f3 or h3. Try f3.",
    build: () => board([...KINGS, { sq: "g1", color: "w", kind: "n" }]),
    task: {
      from: "g1",
      to: "f3",
      prompt: "Move your knight from g1 to f3.",
      success: "Correct. That is the knight's L shape: two across, one up.",
      fail: "A knight moves in an L. Tap the knight on g1, then tap f3.",
    },
  },
  {
    id: "capture-knight",
    title: "Knight captures",
    kicker: "Capturing",
    piece: "n",
    body: [
      "A knight captures the same way it moves. Land on the enemy piece to take it.",
      "The knight can jump over your pieces and the enemy pieces. Look at the black pawn on f3.",
    ],
    tip: "A red ring on a square means your piece can capture there.",
    build: () =>
      board([
        ...KINGS,
        { sq: "g1", color: "w", kind: "n" },
        { sq: "f3", color: "b", kind: "p" },
      ]),
    task: {
      from: "g1",
      to: "f3",
      prompt: "Use your knight on g1. Capture the black pawn on f3.",
      success: "Correct. The knight jumped to f3 and took the pawn.",
      fail: "A knight moves in an L. Tap the knight on g1, then tap f3.",
    },
  },
  {
    id: "bishop",
    title: "The bishop",
    kicker: "The pieces",
    piece: "b",
    body: [
      "Bishops move diagonally, any number of squares. A bishop cannot jump over a piece.",
      "Each bishop stays on its own color for the whole game. One bishop is light, the other is dark.",
    ],
    tip: "From c1, the bishop can reach g5 along the diagonal.",
    build: () => board([...KINGS, { sq: "c1", color: "w", kind: "b" }]),
    task: {
      from: "c1",
      to: "g5",
      prompt: "Move your bishop from c1 to g5.",
      success: "Correct. The bishop travels on one diagonal.",
      fail: "Bishops move diagonally. Tap the bishop on c1, then tap g5.",
    },
  },
  {
    id: "capture-bishop",
    title: "Bishop captures",
    kicker: "Capturing",
    piece: "b",
    body: [
      "Bishops capture on the diagonal. Move onto the enemy piece to take it.",
      "The path must be clear. A bishop cannot jump over another piece.",
    ],
    tip: "The black pawn on g5 is on your bishop's diagonal.",
    build: () =>
      board([
        ...KINGS,
        { sq: "c1", color: "w", kind: "b" },
        { sq: "g5", color: "b", kind: "p" },
      ]),
    task: {
      from: "c1",
      to: "g5",
      prompt: "Use your bishop on c1. Capture the black pawn on g5.",
      success: "Correct. The bishop took the pawn on the diagonal.",
      fail: "Bishops move diagonally. Tap the bishop on c1, then tap g5.",
    },
  },
  {
    id: "rook",
    title: "The rook",
    kicker: "The pieces",
    piece: "r",
    body: [
      "Rooks move in straight lines. They move along a file or a rank.",
      "A rook cannot jump over a piece. Rooks are strongest on open files.",
    ],
    tip: "From a1, the rook can reach a5 in a straight line.",
    build: () => board([...KINGS, { sq: "a1", color: "w", kind: "r" }]),
    task: {
      from: "a1",
      to: "a5",
      prompt: "Move your rook from a1 to a5.",
      success: "Correct. The rook moves in a straight line.",
      fail: "Rooks move in straight lines. Tap the rook on a1, then tap a5.",
    },
  },
  {
    id: "capture-rook",
    title: "Rook captures",
    kicker: "Capturing",
    piece: "r",
    body: [
      "Rooks capture in a straight line. The path to the enemy piece must be clear.",
      "Look at the black pawn on a5. It is on the same file as your rook.",
    ],
    tip: "Your rook on a1 can take the pawn on a5.",
    build: () =>
      board([
        ...KINGS,
        { sq: "a1", color: "w", kind: "r" },
        { sq: "a5", color: "b", kind: "p" },
      ]),
    task: {
      from: "a1",
      to: "a5",
      prompt: "Use your rook on a1. Capture the black pawn on a5.",
      success: "Correct. The rook took the pawn in a straight line.",
      fail: "Rooks move in straight lines. Tap the rook on a1, then tap a5.",
    },
  },
  {
    id: "queen",
    title: "The queen",
    kicker: "The pieces",
    piece: "q",
    body: [
      "The queen moves in a straight line or a diagonal. She can move any number of squares.",
      "The queen is the strongest piece. Keep her safe, and use her to attack two things at once.",
    ],
    tip: "From d1, the queen can reach h5 on the diagonal.",
    build: () => board([...KINGS, { sq: "d1", color: "w", kind: "q" }]),
    task: {
      from: "d1",
      to: "h5",
      prompt: "Move your queen from d1 to h5.",
      success: "Correct. The queen moves like a rook and a bishop together.",
      fail: "The queen moves straight or diagonal. Tap the queen on d1, then tap h5.",
    },
  },
  {
    id: "capture-queen",
    title: "Queen captures",
    kicker: "Capturing",
    piece: "q",
    body: [
      "The queen captures like a rook or a bishop. Move onto the enemy piece to take it.",
      "Look at the black rook on h5. It is on your queen's diagonal.",
    ],
    tip: "Take the rook. It is worth more than a knight or a bishop.",
    build: () =>
      board([
        ...KINGS,
        { sq: "d1", color: "w", kind: "q" },
        { sq: "h5", color: "b", kind: "r" },
      ]),
    task: {
      from: "d1",
      to: "h5",
      prompt: "Use your queen on d1. Capture the black rook on h5.",
      success: "Correct. The queen took the rook.",
      fail: "The queen moves straight or diagonal. Tap the queen on d1, then tap h5.",
    },
  },
  {
    id: "king",
    title: "The king",
    kicker: "The pieces",
    piece: "k",
    body: [
      "The king moves one square in any direction. You cannot move the king into check.",
      "The king is the most important piece. If he is trapped, the game ends.",
    ],
    tip: "A king can never stand next to the other king.",
    build: () => board(KINGS),
    task: {
      from: "e1",
      to: "e2",
      prompt: "Move your king one square forward, from e1 to e2.",
      success: "Correct. The king takes one step at a time.",
      fail: "The king moves one square. Tap the king on e1, then tap e2.",
    },
  },
  {
    id: "values",
    title: "Which piece is worth more?",
    kicker: "Capturing",
    body: [
      "Not every piece is worth the same. A queen is worth more than a rook. A rook is worth more than a bishop or a knight. A pawn is worth the least.",
      "When you can take two pieces, take the more valuable one. But look first. Your opponent may take your piece back.",
    ],
    tip: "If you take a rook and lose a knight, you are ahead. A rook is worth 5. A knight is worth 3.",
    rules: [
      { title: "Pawn", body: "1 point. The least valuable piece." },
      { title: "Knight", body: "3 points. Good for forks and jumps." },
      { title: "Bishop", body: "3 points. Strong on open diagonals." },
      { title: "Rook", body: "5 points. Strong on open files." },
      { title: "Queen", body: "9 points. The most valuable piece." },
    ],
    build: () => createState("standard"),
  },
  {
    id: "check",
    title: "Check and checkmate",
    kicker: "Winning",
    piece: "q",
    body: [
      "Check means the king is attacked. You must stop the check. You can move the king, block the attack, or take the attacker.",
      "Checkmate means the king is attacked and cannot escape. Checkmate wins the game.",
    ],
    tip: "The queen on g7 is protected by your king on f6. The black king has no escape.",
    build: () =>
      board([
        { sq: "f6", color: "w", kind: "k" },
        { sq: "g6", color: "w", kind: "q" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      mate: true,
      prompt: "White to move. Find checkmate in one.",
      success: "Qg7 is mate. The queen is protected by your king, and the black king has no escape.",
      fail: "That is not mate. Find the queen move that covers every escape square.",
    },
  },
  {
    id: "special",
    title: "Special moves and draws",
    kicker: "Rules",
    body: [
      "Three special moves can appear in a game. You do not need to memorize them today. The board will show you when they are legal.",
    ],
    tip: "If a game feels stuck, look for a pawn that can promote or a king that can castle.",
    rules: [
      {
        title: "Castling",
        body: "The king moves two squares toward a rook. The rook jumps to the other side. You cannot castle through check.",
      },
      {
        title: "En passant",
        body: "A pawn can capture a pawn that just moved two squares, as if it had moved only one.",
      },
      {
        title: "Promotion",
        body: "A pawn that reaches the last rank becomes a queen, rook, bishop or knight.",
      },
      {
        title: "Draws",
        body: "Stalemate, threefold repetition and the 50-move rule can end a game in a draw.",
      },
    ],
    build: () => createState("standard"),
  },
  {
    id: "play",
    title: "Play your first game",
    kicker: "Next step",
    body: [
      "You know the board, the pieces and how to capture. Now play a full game against Ben, the 400-rated bot.",
      "The dots show your legal moves. Take your time. You can start a new game at any time.",
    ],
    tip: "Look for checks and captures first. Then make a plan.",
    build: () => createState("standard"),
    cta: {
      href: "/bot/training?mode=standard&tc=10+0&color=w",
      label: "Play your first game",
    },
  },
];

// The new lessons go between the basics and the final game. The play lesson stays last.
export const LESSONS: LearnLesson[] = [
  ...CORE_LESSONS.filter((lesson) => lesson.id !== "play"),
  ...MORE_LESSONS,
  ...CORE_LESSONS.filter((lesson) => lesson.id === "play"),
];
