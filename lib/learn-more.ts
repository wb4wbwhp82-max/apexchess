import { applyLegalMove, createState, parseSquare, stateFromFENish } from "./engine/engine";
import { Color, GameState } from "./engine/types";
import type { LearnLesson, LearnPiece } from "./learn";

function board(pieces: LearnPiece[], turn: Color = "w"): GameState {
  const state = stateFromFENish({ mode: "standard", turn, pieces });
  state.castle = { w: { k: false, q: false }, b: { k: false, q: false } };
  return state;
}

/** A normal start position after the given moves. Castling rights stay correct. */
function after(...moves: [string, string][]): GameState {
  let state = createState("standard");
  for (const [from, to] of moves) {
    const applied = applyLegalMove(state, {
      from: parseSquare(from, state.size),
      to: parseSquare(to, state.size),
    });
    if (!applied) return state;
    state = applied.state;
  }
  return state;
}

function enPassant(pieces: LearnPiece[], ep: string): GameState {
  const state = stateFromFENish({ mode: "standard", turn: "w", pieces, ep });
  state.castle = { w: { k: false, q: false }, b: { k: false, q: false } };
  return state;
}

const KINGS: LearnPiece[] = [
  { sq: "e1", color: "w", kind: "k" },
  { sq: "e8", color: "b", kind: "k" },
];

export const MORE_LESSONS: LearnLesson[] = [
  // ---------------- Tactics ----------------
  {
    id: "fork-knight",
    title: "Fork with a knight",
    kicker: "Tactics",
    piece: "n",
    body: [
      "A fork is one move that attacks two pieces. The other player can save only one of them.",
      "A knight is a good forker. It can jump over the other pieces and attack from a strange square.",
    ],
    tip: "A check is a strong fork. The other player must answer the check first.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "d5", color: "w", kind: "n" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "a8", color: "b", kind: "r" },
      ]),
    task: {
      from: "d5",
      to: "c7",
      prompt: "Move your knight to c7. Attack the king and the rook.",
      success: "Correct. The knight checks the king on e8 and attacks the rook on a8. Black can save only one.",
      fail: "Knights move in an L. Try the knight on d5 to c7.",
    },
  },
  {
    id: "fork-queen",
    title: "Fork with the queen",
    kicker: "Tactics",
    piece: "q",
    body: [
      "The queen can fork in many directions. A queen check is hard to answer and can attack a second piece at the same time.",
      "Look for a square that touches the king and a loose piece. The dots show every queen move.",
    ],
    tip: "Loose pieces are pieces with no defender. They are good targets for a fork.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "d3", color: "w", kind: "q" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "a8", color: "b", kind: "r" },
      ]),
    task: {
      from: "d3",
      to: "d5",
      prompt: "Move your queen to d5. Check the king and attack the rook.",
      success: "Correct. The queen checks the king on g8 and attacks the rook on a8 along the diagonal.",
      fail: "Move the queen up the d-file to d5. From there, it checks g8 and sees a8.",
    },
  },
  {
    id: "pawn-fork",
    title: "Fork with a pawn",
    kicker: "Tactics",
    piece: "p",
    body: [
      "A pawn can also fork. It attacks only two squares: the two diagonals in front of it.",
      "Look at the two black pieces on d6 and f6. One pawn move attacks both of them.",
    ],
    tip: "A pawn fork is cheap. You attack two pieces with your least valuable piece.",
    build: () =>
      board([
        ...KINGS,
        { sq: "e4", color: "w", kind: "p" },
        { sq: "d6", color: "b", kind: "n" },
        { sq: "f6", color: "b", kind: "b" },
      ]),
    task: {
      from: "e4",
      to: "e5",
      prompt: "Push your pawn to e5. Attack the knight and the bishop.",
      success: "Correct. Your pawn on e5 attacks d6 and f6. Black can save only one piece.",
      fail: "Push the pawn one square forward, from e4 to e5.",
    },
  },
  {
    id: "pin-knight",
    title: "Pin a piece",
    kicker: "Tactics",
    piece: "b",
    body: [
      "A pin stops a piece from moving. The piece is in front of a more valuable piece, and it cannot move away.",
      "Your rook on e1 looks up the e-file. The black knight on e5 is in front of the black king on e8. The knight cannot move.",
    ],
    tip: "Attack a pinned piece with a pawn. The pawn costs less than the pinned piece.",
    build: () =>
      board([
        { sq: "g1", color: "w", kind: "k" },
        { sq: "e1", color: "w", kind: "r" },
        { sq: "d3", color: "w", kind: "p" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "e5", color: "b", kind: "n" },
      ]),
    task: {
      from: "d3",
      to: "d4",
      prompt: "Push your pawn to d4. Attack the pinned knight.",
      success: "Correct. The knight is pinned. It cannot move, because your rook would check the king.",
      fail: "Push the pawn one square, from d3 to d4. Now it attacks e5.",
    },
  },
  {
    id: "skewer-rook",
    title: "Skewer the king",
    kicker: "Tactics",
    piece: "r",
    body: [
      "A skewer is a pin in reverse. The valuable piece is in front. It must move, and the piece behind it is lost.",
      "Put your rook on the g-file. The black king is in front of the black queen.",
    ],
    tip: "Checks make good skewers. The king must move, and the piece behind it stays on the line.",
    build: () =>
      board([
        { sq: "e2", color: "w", kind: "k" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "g7", color: "b", kind: "k" },
        { sq: "g8", color: "b", kind: "q" },
      ]),
    task: {
      from: "a1",
      to: "g1",
      prompt: "Move your rook along the first rank to g1. Check the king.",
      success: "Correct. The king must move off the g-file. Then you can take the queen on g8.",
      fail: "Slide the rook along the first rank to g1. The g-file is open.",
    },
  },
  {
    id: "discovered-check",
    title: "Discovered attack",
    kicker: "Tactics",
    piece: "n",
    body: [
      "A discovered attack happens when one piece moves away and a second piece attacks.",
      "Your knight on e4 hides your rook on e1. Move the knight, and the rook checks the king.",
    ],
    tip: "Move the front piece to a square where it attacks something too. Then two pieces attack at once.",
    build: () =>
      board([
        { sq: "g1", color: "w", kind: "k" },
        { sq: "e1", color: "w", kind: "r" },
        { sq: "e4", color: "w", kind: "n" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "d7", color: "b", kind: "q" },
      ]),
    task: {
      from: "e4",
      to: "c5",
      prompt: "Move your knight to c5. Open the e-file for your rook.",
      success: "Correct. The rook checks the king, and the knight attacks the queen on d7.",
      fail: "Move the knight to c5. That opens the e-file for the rook.",
    },
  },
  {
    id: "hanging-piece",
    title: "Take the free piece",
    kicker: "Tactics",
    piece: "n",
    body: [
      "A piece with no defender is called a hanging piece. You can take it for free.",
      "Look at the black bishop on b5. No black piece defends it. Your knight can take it.",
    ],
    tip: "Before you move, look for enemy pieces with no defender.",
    build: () =>
      board([
        ...KINGS,
        { sq: "c3", color: "w", kind: "n" },
        { sq: "b5", color: "b", kind: "b" },
      ]),
    task: {
      from: "c3",
      to: "b5",
      prompt: "Use your knight on c3. Take the free bishop on b5.",
      success: "Correct. The bishop had no defender, so you won it for free.",
      fail: "The knight on c3 can jump to b5. Tap the knight, then tap b5.",
    },
  },
  {
    id: "double-attack-bishop",
    title: "Attack two pieces",
    kicker: "Tactics",
    piece: "b",
    body: [
      "One move can attack two pieces on different lines. The other player can save only one.",
      "Your bishop can go to b2. From b2, it sees the rook on f6 and the knight on a3.",
    ],
    tip: "Find a square that touches both targets. A bishop is strong on a long diagonal.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "d4", color: "w", kind: "b" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "f6", color: "b", kind: "r" },
        { sq: "a3", color: "b", kind: "n" },
      ]),
    task: {
      from: "d4",
      to: "b2",
      prompt: "Move your bishop to b2. Attack the rook and the knight.",
      success: "Correct. The bishop on b2 attacks f6 on the long diagonal and a3 on the short one.",
      fail: "The bishop can slide down the diagonal to b2.",
    },
  },
  {
    id: "knight-fork-queen",
    title: "A fork with check",
    kicker: "Tactics",
    piece: "n",
    body: [
      "A fork with check is the best kind of fork. The other player must answer the check first.",
      "Find the knight square that checks the king on d8 and attacks the queen on b4.",
    ],
    tip: "A knight on c6 attacks b4, a5, a7, b8, d8, e7, e5 and d4. Count the targets.",
    build: () =>
      board([
        { sq: "g1", color: "w", kind: "k" },
        { sq: "e5", color: "w", kind: "n" },
        { sq: "d8", color: "b", kind: "k" },
        { sq: "b4", color: "b", kind: "q" },
      ]),
    task: {
      from: "e5",
      to: "c6",
      prompt: "Move your knight to c6. Check the king and attack the queen.",
      success: "Correct. The knight checks the king on d8 and attacks the queen on b4.",
      fail: "Move the knight from e5 to c6. That square touches d8 and b4.",
    },
  },
  {
    id: "capture-check",
    title: "Capture with check",
    kicker: "Tactics",
    piece: "r",
    body: [
      "A capture with check wins time. The other player must answer the check and cannot save the piece.",
      "Your rook on a1 can take the black rook on a8. That move also checks the king.",
    ],
    tip: "Look at every capture. Then ask: does my piece give check from the new square?",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "a8", color: "b", kind: "r" },
      ]),
    task: {
      from: "a1",
      to: "a8",
      prompt: "Take the rook on a8 with your rook.",
      success: "Correct. You won a rook, and the check stops black from taking your rook back.",
      fail: "Slide your rook up the a-file and take the black rook on a8.",
    },
  },
  {
    id: "pin-queen",
    title: "Take a pinned queen",
    kicker: "Tactics",
    piece: "b",
    body: [
      "The black queen on d7 is in front of the black king on e8. Your bishop on b5 pins her to the king.",
      "The queen cannot move. If she moves, your bishop checks the king.",
    ],
    tip: "A pinned piece can still be captured. The king may take back, but a queen for a bishop is a good trade.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "b5", color: "w", kind: "b" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "d7", color: "b", kind: "q" },
      ]),
    task: {
      from: "b5",
      to: "d7",
      prompt: "Take the queen on d7 with your bishop.",
      success: "Correct. You won the queen. The king can take your bishop, but a queen is worth much more.",
      fail: "The bishop on b5 can take the queen on d7. The path goes through c6.",
    },
  },

  // ---------------- Checkmates ----------------
  {
    id: "mate-queen-corner",
    title: "Mate in the corner",
    kicker: "Checkmates",
    piece: "q",
    body: [
      "The black king is in the corner on a8. Your king on b6 covers the squares a7 and b7.",
      "Your queen must cover b8 and a8. One queen move does both.",
    ],
    tip: "A queen next to the enemy king can give mate when your own king covers the escape squares.",
    build: () =>
      board([
        { sq: "b6", color: "w", kind: "k" },
        { sq: "c7", color: "w", kind: "q" },
        { sq: "a8", color: "b", kind: "k" },
      ]),
    task: {
      from: "c7",
      to: "c8",
      mate: true,
      prompt: "White to move. Find checkmate in one.",
      success: "Qc8 is mate. The queen covers the eighth rank, and your king covers a7 and b7.",
      fail: "That is not mate. Put the queen on c8. It covers b8 and a8 at the same time.",
    },
  },
  {
    id: "mate-smothered",
    title: "Smothered mate",
    kicker: "Checkmates",
    piece: "n",
    body: [
      "The black king is on h8. Its own rook on g8 and its own pawns on g7 and h7 block every escape square.",
      "A knight can attack h8 from f7. The knight jumps over the wall of black pieces.",
    ],
    tip: "When the enemy king is trapped by its own pieces, a knight is often the best attacker.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "e5", color: "w", kind: "n" },
        { sq: "h8", color: "b", kind: "k" },
        { sq: "g8", color: "b", kind: "r" },
        { sq: "g7", color: "b", kind: "p" },
        { sq: "h7", color: "b", kind: "p" },
      ]),
    task: {
      from: "e5",
      to: "f7",
      mate: true,
      prompt: "White to move. Find the knight mate in one.",
      success: "Nf7 is mate. The king cannot move, and no black piece can take the knight.",
      fail: "That is not mate. The knight must land on f7 and attack h8.",
    },
  },
  {
    id: "mate-arabian",
    title: "Mate with rook and knight",
    kicker: "Checkmates",
    piece: "r",
    body: [
      "Two pieces can work together. The rook checks the king. The knight covers the escape squares.",
      "The black king is on h8. Your knight on f6 covers g8. Your rook on a7 can go to h7.",
    ],
    tip: "The rook on h7 is safe, because the knight on f6 protects it.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "a7", color: "w", kind: "r" },
        { sq: "f6", color: "w", kind: "n" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      from: "a7",
      to: "h7",
      mate: true,
      prompt: "White to move. Find mate in one with the rook.",
      success: "Rh7 is mate. The rook checks the king, and the knight on f6 protects the rook.",
      fail: "That is not mate. Slide the rook to h7 on the seventh rank.",
    },
  },
  {
    id: "mate-king-rook",
    title: "Mate with king and rook",
    kicker: "Checkmates",
    piece: "r",
    body: [
      "The king and the rook make a strong team. The king takes away escape squares. The rook checks.",
      "Your king on g6 covers g7 and h7. The black king is on h8. The rook can check from a8.",
    ],
    tip: "A rook on the eighth rank cuts off the whole back rank.",
    build: () =>
      board([
        { sq: "g6", color: "w", kind: "k" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      from: "a1",
      to: "a8",
      mate: true,
      prompt: "White to move. Find mate in one.",
      success: "Ra8 is mate. The rook covers the eighth rank, and your king covers g7 and h7.",
      fail: "That is not mate. Put the rook on a8. It covers the whole eighth rank.",
    },
  },
  {
    id: "mate-two-rooks",
    title: "Mate with two rooks",
    kicker: "Checkmates",
    piece: "r",
    body: [
      "Two rooks can mate alone. One rook cuts off the seventh rank. The other rook gives check on the eighth rank.",
      "Your rook on a7 covers every square on the seventh rank. Your other rook on b1 can go to b8.",
    ],
    tip: "The two rooks protect each other. The black king has no square to go.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "a7", color: "w", kind: "r" },
        { sq: "b1", color: "w", kind: "r" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      from: "b1",
      to: "b8",
      mate: true,
      prompt: "White to move. Find mate in one with the second rook.",
      success: "Rb8 is mate. The rook on b8 covers the eighth rank, and the rook on a7 covers the seventh.",
      fail: "That is not mate. Move the rook on b1 up to b8.",
    },
  },
  {
    id: "mate-back-rank-queen",
    title: "Mate on the back rank",
    kicker: "Checkmates",
    piece: "q",
    body: [
      "The black king on g8 is behind its own pawns on f7, g7 and h7. The pawns block the king.",
      "A queen on e8 checks the king and covers f8 and h8. The pawns cannot move back.",
    ],
    tip: "Look for a king behind three unmoved pawns. That is a back-rank weakness.",
    build: () =>
      board([
        { sq: "a1", color: "w", kind: "k" },
        { sq: "e1", color: "w", kind: "q" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "f7", color: "b", kind: "p" },
        { sq: "g7", color: "b", kind: "p" },
        { sq: "h7", color: "b", kind: "p" },
      ]),
    task: {
      from: "e1",
      to: "e8",
      mate: true,
      prompt: "White to move. Find mate in one.",
      success: "Qe8 is mate. The queen covers the eighth rank, and the black pawns block the king.",
      fail: "That is not mate. Put the queen on e8 and check along the eighth rank.",
    },
  },
  {
    id: "mate-anastasia",
    title: "The knight and rook mate",
    kicker: "Checkmates",
    piece: "r",
    body: [
      "The black king is on h7 with a pawn on g7. Your knight on e7 covers g6 and g8.",
      "Your rook can check along the h-file. The king cannot go up, and it cannot stay on the file.",
    ],
    tip: "A knight on e7 covers g8 and g6 at the same time. That traps a king on h7.",
    build: () =>
      board([
        { sq: "e2", color: "w", kind: "k" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "e7", color: "w", kind: "n" },
        { sq: "h7", color: "b", kind: "k" },
        { sq: "g7", color: "b", kind: "p" },
      ]),
    task: {
      from: "a1",
      to: "h1",
      mate: true,
      prompt: "White to move. Find mate in one with the rook.",
      success: "Rh1 is mate. The knight covers g6 and g8, and the pawn on g7 blocks the king.",
      fail: "That is not mate. Slide the rook along the first rank to h1.",
    },
  },

  // ---------------- Endgames ----------------
  {
    id: "endgame-opposition",
    title: "The kings face each other",
    kicker: "Endgames",
    piece: "k",
    body: [
      "In the endgame, the king is a strong piece. Move it to the middle of the board.",
      "When the two kings face each other with one square between them, the side to move must give way.",
    ],
    tip: "Put your king in front of the other king. Then the other king must step aside.",
    build: () =>
      board([
        { sq: "d4", color: "w", kind: "k" },
        { sq: "e6", color: "b", kind: "k" },
      ]),
    task: {
      from: "d4",
      to: "e4",
      prompt: "Move your king to e4. Face the black king.",
      success: "Correct. The kings face each other. Black must move first, so black must give way.",
      fail: "Move the king one square to e4. The kings then face each other.",
    },
  },
  {
    id: "endgame-king-active",
    title: "Walk your king forward",
    kicker: "Endgames",
    piece: "k",
    body: [
      "In the endgame, your king must fight. A king in the corner does nothing.",
      "The black pawn on d6 is in front of your king. Move your king closer and attack it.",
    ],
    tip: "A king in the middle controls more squares than a king on the edge.",
    build: () =>
      board([
        { sq: "e4", color: "w", kind: "k" },
        { sq: "f4", color: "w", kind: "p" },
        { sq: "e7", color: "b", kind: "k" },
        { sq: "d6", color: "b", kind: "p" },
      ]),
    task: {
      from: "e4",
      to: "d5",
      prompt: "Move your king to d5. Attack the black pawn.",
      success: "Correct. Your king attacks the pawn on d6. The king is strong in the endgame.",
      fail: "Move the king one square to d5. That square is safe.",
    },
  },
  {
    id: "endgame-pawn-escort",
    title: "The king helps the pawn",
    kicker: "Endgames",
    piece: "p",
    body: [
      "A pawn cannot promote alone. The enemy king can stop it.",
      "Your king on d5 protects the square e5. Push the pawn to e5 and keep the king near it.",
    ],
    tip: "Keep your king in front of or next to the pawn. Do not run ahead with the pawn.",
    build: () =>
      board([
        { sq: "d5", color: "w", kind: "k" },
        { sq: "e4", color: "w", kind: "p" },
        { sq: "e7", color: "b", kind: "k" },
      ]),
    task: {
      from: "e4",
      to: "e5",
      prompt: "Push your pawn to e5. Your king protects it.",
      success: "Correct. Your king on d5 protects the pawn on e5. Now the pawn can move again.",
      fail: "Push the pawn one square, from e4 to e5.",
    },
  },
  {
    id: "endgame-promote",
    title: "Promote your pawn",
    kicker: "Endgames",
    piece: "p",
    body: [
      "A pawn that reaches the last rank becomes a new piece. Almost always, choose a queen.",
      "Your pawn on e7 is one square from e8. The black king is far away on a8.",
    ],
    tip: "A new queen is worth nine points. That is more than a rook and a bishop together.",
    build: () =>
      board([
        { sq: "e6", color: "w", kind: "k" },
        { sq: "e7", color: "w", kind: "p" },
        { sq: "a8", color: "b", kind: "k" },
      ]),
    task: {
      from: "e7",
      to: "e8",
      promo: "q",
      prompt: "Move your pawn to e8. Choose a queen.",
      success: "Correct. Your pawn is now a queen. The new queen also checks the king.",
      fail: "Push the pawn to e8. When the board asks, choose the queen.",
    },
  },
  {
    id: "endgame-queen-mate",
    title: "Queen mate at the edge",
    kicker: "Endgames",
    piece: "q",
    body: [
      "A queen can mate a king on the edge of the board. The queen must control the escape squares.",
      "Your king on g6 controls g7 and h7. Your queen can check on the eighth rank.",
    ],
    tip: "Keep your king close to the enemy king. The queen does the checking.",
    build: () =>
      board([
        { sq: "g6", color: "w", kind: "k" },
        { sq: "d1", color: "w", kind: "q" },
        { sq: "h8", color: "b", kind: "k" },
      ]),
    task: {
      from: "d1",
      to: "d8",
      mate: true,
      prompt: "White to move. Find mate in one with the queen.",
      success: "Qd8 is mate. The queen covers the eighth rank, and your king covers g7 and h7.",
      fail: "That is not mate. Put the queen on d8 and check along the eighth rank.",
    },
  },
  {
    id: "endgame-rook-behind",
    title: "Rook behind the pawn",
    kicker: "Endgames",
    piece: "r",
    body: [
      "A passed pawn is a pawn with no enemy pawn in front of it. It wants to run to the last rank.",
      "Put your rook behind the passed pawn. The rook supports the pawn and stays safe.",
    ],
    tip: "Rooks belong behind passed pawns. That is true for your pawns and for the enemy pawns.",
    build: () =>
      board([
        { sq: "e3", color: "w", kind: "k" },
        { sq: "h2", color: "w", kind: "r" },
        { sq: "a4", color: "w", kind: "p" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "a8", color: "b", kind: "r" },
      ]),
    task: {
      from: "h2",
      to: "a2",
      prompt: "Move your rook to a2. Put it behind your pawn on a4.",
      success: "Correct. The rook is behind your passed pawn. It can support the pawn all the way.",
      fail: "Slide the rook along the second rank to a2. The path is open.",
    },
  },
  {
    id: "endgame-stalemate",
    title: "Stalemate is a draw",
    kicker: "Endgames",
    body: [
      "Sometimes you cannot win, and you can still draw. Stalemate is one way.",
      "Stalemate happens when the other player has no legal move and is not in check. The game is a draw.",
      "Look at this board. Black must move. The king on a8 is not in check. Every king move goes to a square that the queen attacks. The game is a draw.",
    ],
    tip: "When you are losing, look for stalemate. When you are winning, give the other king a square.",
    build: () =>
      board(
        [
          { sq: "h1", color: "w", kind: "k" },
          { sq: "b6", color: "w", kind: "q" },
          { sq: "a8", color: "b", kind: "k" },
        ],
        "b",
      ),
  },

  // ---------------- Opening ----------------
  {
    id: "opening-centre",
    title: "Start with a centre pawn",
    kicker: "Opening",
    piece: "p",
    body: [
      "The opening is the first part of the game. Your first aim is to control the centre.",
      "The centre squares are d4, d5, e4 and e5. A pawn on e4 controls d5 and f5.",
    ],
    tip: "Move a centre pawn on your first move. e4 and d4 are the best choices.",
    build: () => createState("standard"),
    task: {
      from: "e2",
      to: "e4",
      prompt: "Move your king's pawn two squares, from e2 to e4.",
      success: "Correct. Your pawn controls d5 and f5. It also opens a road for your bishop and queen.",
      fail: "Move the pawn in front of your king two squares, from e2 to e4.",
    },
  },
  {
    id: "opening-knight",
    title: "Develop a knight",
    kicker: "Opening",
    piece: "n",
    body: [
      "To develop a piece means to move it off the back rank and into the game.",
      "A knight on f3 controls e5 and d4. Those are two important centre squares.",
    ],
    tip: "Move your knights and bishops before you move your queen.",
    build: () => createState("standard"),
    task: {
      from: "g1",
      to: "f3",
      prompt: "Move your king's knight to f3.",
      success: "Correct. The knight is active and controls two centre squares.",
      fail: "Move the knight on g1 to f3. It is the L move: two across, one up.",
    },
  },
  {
    id: "opening-knight-c3",
    title: "Develop the other knight",
    kicker: "Opening",
    piece: "n",
    body: [
      "Bring both knights into the game. They are strongest near the centre.",
      "The queen's knight on b1 can go to c3. From c3, it controls d5 and e4.",
    ],
    tip: "Knights are slow. Move them early, before the board gets crowded.",
    build: () => createState("standard"),
    task: {
      from: "b1",
      to: "c3",
      prompt: "Move your queen's knight to c3.",
      success: "Correct. Your queen's knight is active and controls the centre.",
      fail: "Move the knight on b1 to c3. It is the L move: two across, one up.",
    },
  },
  {
    id: "opening-bishop",
    title: "Point your bishop at the king",
    kicker: "Opening",
    piece: "b",
    body: [
      "The bishop on f1 can go to c4 after you move the e-pawn. That diagonal points at f7.",
      "The square f7 is a weak square early in the game. Only the black king defends it.",
    ],
    tip: "Put your bishop on a long diagonal. Bishops are strong when they aim at the enemy king.",
    build: () => after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"], ["b8", "c6"]),
    task: {
      from: "f1",
      to: "c4",
      prompt: "Move your bishop to c4. Aim it at f7.",
      success: "Correct. The bishop on c4 aims at f7, next to the black king.",
      fail: "The bishop on f1 can slide to c4. The diagonal is open.",
    },
  },
  {
    id: "opening-castle",
    title: "Castle your king",
    kicker: "Opening",
    piece: "k",
    body: [
      "Castling is a special move. The king moves two squares toward a rook, and the rook jumps to the other side.",
      "Castling puts your king in a safe corner. It also brings your rook into the game.",
    ],
    tip: "Castle early. A king in the centre is easy to attack.",
    build: () =>
      after(["e2", "e4"], ["e7", "e5"], ["g1", "f3"], ["b8", "c6"], ["f1", "c4"], ["f8", "c5"]),
    task: {
      from: "e1",
      to: "g1",
      prompt: "Castle on the king's side. Move your king two squares to g1.",
      success: "Correct. Your king is safe on g1, and your rook on f1 joins the game.",
      fail: "Tap your king on e1, then tap g1. The board moves the rook for you.",
    },
  },
  {
    id: "opening-pawn-duo",
    title: "Build a big centre",
    kicker: "Opening",
    piece: "p",
    body: [
      "Two pawns side by side in the centre are strong. They control more squares than one pawn.",
      "You moved the e-pawn to e4. Now move the d-pawn to d4.",
    ],
    tip: "You do not need to move the same pawn twice in the opening. Use both centre pawns.",
    build: () => after(["e2", "e4"], ["e7", "e5"]),
    task: {
      from: "d2",
      to: "d4",
      prompt: "Move your queen's pawn to d4.",
      success: "Correct. Your two pawns on d4 and e4 control four squares around the centre.",
      fail: "Move the pawn in front of your queen two squares, from d2 to d4.",
    },
  },
  {
    id: "opening-principles",
    title: "The opening checklist",
    kicker: "Opening",
    body: [
      "You do not need to memorize many moves. Follow a few simple rules and your opening will be sound.",
      "Move a centre pawn. Develop your knights and bishops. Castle early. Then connect your rooks.",
    ],
    tip: "Move each piece once before you move a piece twice. Do not bring your queen out early.",
    rules: [
      { title: "Centre", body: "Move a pawn to e4 or d4." },
      { title: "Pieces", body: "Develop knights and bishops before the queen." },
      { title: "King", body: "Castle within the first ten moves." },
      { title: "Rooks", body: "Connect the rooks by clearing the back rank." },
      { title: "Queen", body: "Keep the queen back. Do not let the other pieces chase her." },
      { title: "Plan", body: "Put your pieces on squares where they do the most work." },
    ],
    build: () => createState("standard"),
  },

  // ---------------- Defence ----------------
  {
    id: "defence-block",
    title: "Block the check",
    kicker: "Defence",
    piece: "n",
    body: [
      "You have three answers to a check: move the king, block the attack, or take the attacker.",
      "The bishop on b4 checks your king. The diagonal goes through d2. Put a piece on d2 to block it.",
    ],
    tip: "A block works when the line is open and your piece can reach a square on it.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "f3", color: "w", kind: "n" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "b4", color: "b", kind: "b" },
      ]),
    task: {
      from: "f3",
      to: "d2",
      prompt: "Block the check. Move your knight to d2.",
      success: "Correct. The knight on d2 stands between the bishop and your king.",
      fail: "Move the knight on f3 to d2. That square is on the bishop's diagonal.",
    },
  },
  {
    id: "defence-capture",
    title: "Take the attacker",
    kicker: "Defence",
    piece: "r",
    body: [
      "The bishop on b4 checks your king. The best answer is often to take the attacker.",
      "Your rook on a4 can take the bishop on b4. The bishop has no defender.",
    ],
    tip: "Look at the checking piece. Can any of your pieces take it?",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "a4", color: "w", kind: "r" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "b4", color: "b", kind: "b" },
      ]),
    task: {
      from: "a4",
      to: "b4",
      prompt: "Take the bishop on b4 with your rook.",
      success: "Correct. You stopped the check and won a bishop.",
      fail: "Move the rook one square along the fourth rank and take the bishop on b4.",
    },
  },
  {
    id: "defence-king-move",
    title: "Move the king",
    kicker: "Defence",
    piece: "k",
    body: [
      "A knight check cannot be blocked. You must move the king or take the knight.",
      "The black knight on f3 checks your king on e1. Your king can step to f1.",
    ],
    tip: "Before you move the king, check that the new square is not attacked.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "f3", color: "b", kind: "n" },
      ]),
    task: {
      from: "e1",
      to: "f1",
      prompt: "Move your king to f1. Get out of check.",
      success: "Correct. The knight on f3 does not attack f1.",
      fail: "Move the king one square to f1. That square is safe.",
    },
  },
  {
    id: "defence-save-queen",
    title: "Save your queen",
    kicker: "Defence",
    piece: "q",
    body: [
      "The black rook on d8 attacks your queen on d1. You must move the queen.",
      "The square h5 is safe. The path from d1 to h5 is open.",
    ],
    tip: "Do not take a defended piece with your queen. The black king defends the rook on d8.",
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "d1", color: "w", kind: "q" },
        { sq: "e8", color: "b", kind: "k" },
        { sq: "d8", color: "b", kind: "r" },
      ]),
    task: {
      from: "d1",
      to: "h5",
      prompt: "Move your queen to h5. Take her out of danger.",
      success: "Correct. Your queen is safe, and you did not fall for the trap on d8.",
      fail: "Move the queen along the diagonal to h5. The rook on d8 attacks d1.",
    },
  },
  {
    id: "defence-luft",
    title: "Give your king a square",
    kicker: "Defence",
    piece: "p",
    body: [
      "A king behind three pawns can be mated on the back rank. The pawns block the king.",
      "Move the h-pawn one square. Then the king has a square on h2.",
    ],
    tip: "This small pawn move is called luft. It gives the king a way out.",
    build: () =>
      board([
        { sq: "g1", color: "w", kind: "k" },
        { sq: "f2", color: "w", kind: "p" },
        { sq: "g2", color: "w", kind: "p" },
        { sq: "h2", color: "w", kind: "p" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "e8", color: "b", kind: "r" },
      ]),
    task: {
      from: "h2",
      to: "h3",
      prompt: "Move your h-pawn to h3. Make an escape square.",
      success: "Correct. Your king can now go to h2. A back-rank mate is no longer possible.",
      fail: "Push the pawn in front of your king one square, from h2 to h3.",
    },
  },
  {
    id: "rules-check-three-ways",
    title: "Three ways out of check",
    kicker: "Defence",
    body: [
      "Your king is in check from the rook on e8. You must answer the check this move.",
      "You can move the king to a safe square. You can block the line with a piece. You can take the rook.",
      "Look at this board. You can move the king, or you can block on e2 with the knight. No white piece can take the rook today.",
    ],
    tip: "When you are in check, count the answers: move, block, take. Then pick the best one.",
    rules: [
      { title: "Move", body: "Move the king to a square that no enemy piece attacks." },
      { title: "Block", body: "Put a piece between the attacker and the king." },
      { title: "Take", body: "Capture the piece that gives check." },
    ],
    build: () =>
      board([
        { sq: "e1", color: "w", kind: "k" },
        { sq: "c3", color: "w", kind: "n" },
        { sq: "a1", color: "w", kind: "r" },
        { sq: "g8", color: "b", kind: "k" },
        { sq: "e8", color: "b", kind: "r" },
      ]),
  },

  // ---------------- Good habits ----------------
  {
    id: "habits-clock",
    title: "Use your clock well",
    kicker: "Good habits",
    body: [
      "Most games here have a clock. Your clock counts down while it is your turn.",
      "Play the first moves quickly. They are known. Save your time for the hard middle part.",
    ],
    tip: "If your clock is low, play simple moves. Do not spend time on a lost position.",
    rules: [
      { title: "Time control", body: "3+0 means three minutes for the game, with no extra seconds per move." },
      { title: "Increment", body: "5+3 means five minutes, plus three seconds after each move." },
      { title: "Flag", body: "If your clock reaches zero, you lose, unless the other player cannot mate." },
    ],
    build: () => createState("standard"),
  },
  {
    id: "rules-en-passant",
    title: "En passant",
    kicker: "Rules",
    piece: "p",
    body: [
      "A pawn can capture a pawn that just moved two squares. This special capture is called en passant.",
      "The black pawn on d5 just moved from d7 to d5. Your pawn on e5 can take it as if it moved only one square.",
    ],
    tip: "You can use en passant only on the next move. After that, the chance is gone.",
    build: () =>
      enPassant(
        [
          ...KINGS,
          { sq: "e5", color: "w", kind: "p" },
          { sq: "d5", color: "b", kind: "p" },
        ],
        "d6",
      ),
    task: {
      from: "e5",
      to: "d6",
      prompt: "Take the black pawn en passant. Move your pawn to d6.",
      success: "Correct. Your pawn took the black pawn on d5 and landed on d6.",
      fail: "Move your pawn from e5 to d6. The black pawn on d5 leaves the board.",
    },
  },
];
