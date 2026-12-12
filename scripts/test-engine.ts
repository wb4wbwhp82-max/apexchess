import {
  addPiece,
  applyLegalMove,
  createState,
  evaluateStatus,
  generateLegalMoves,
  isInCheck,
  makeMove,
  parseSquare,
  resignState,
  resolveMutation,
} from "../lib/engine/engine";
import { GameState, Move, PieceKind } from "../lib/engine/types";
import { findForcedMate } from "../lib/ai/ai";

let failures = 0;
function check(name: string, cond: boolean, extra = "") {
  if (!cond) {
    failures++;
    console.log(`FAIL ${name} ${extra}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

function play(state: GameState, from: string, to: string, promo?: PieceKind): GameState {
  const size = state.size;
  const res = applyLegalMove(state, {
    from: parseSquare(from, size),
    to: parseSquare(to, size),
    promo,
  });
  if (!res) throw new Error(`illegal move ${from}${to} in ${state.mode} turn ${state.turn}`);
  return res.state;
}

// 1. Initial position
const std = createState("standard");
check("standard setup 32 pieces", std.board.filter(Boolean).length === 32);
check("white has 20 legal moves", generateLegalMoves(std).length === 20, String(generateLegalMoves(std).length));
check("king e1", std.board[parseSquare("e1", 8)]?.kind === "k");

// 2. Fool's mate
let s = play(std, "f2", "f3");
s = play(s, "e7", "e5");
s = play(s, "g2", "g4");
s = play(s, "d8", "h4");
check("fool's mate", s.status.type === "checkmate" && s.status.winner === "b", JSON.stringify(s.status));
check("mate san", s.moves[s.moves.length - 1].san.includes("#"), s.moves[s.moves.length - 1].san);

// 3. Castling
let c = createState("standard");
c = play(c, "e2", "e4");
c = play(c, "e7", "e5");
c = play(c, "g1", "f3");
c = play(c, "b8", "c6");
c = play(c, "f1", "c4");
c = play(c, "f8", "c5");
c = play(c, "e1", "g1");
check("kingside castle legal", !!c.board[parseSquare("g1", 8)] && c.board[parseSquare("g1", 8)]?.kind === "k");
check("rook h1 -> f1", c.board[parseSquare("f1", 8)]?.kind === "r");
check("castle SAN", c.moves[c.moves.length - 1].san === "O-O", c.moves[c.moves.length - 1].san);
const back = makeMove(c, { from: parseSquare("g1", 8), to: parseSquare("h1", 8) }, { skipStatus: true });
check("king cannot castle twice", !generateLegalMoves(back).some((m) => !!m.castle));

// 4. Castling through check / out of check is illegal
let cc = createState("standard");
cc.board = cc.board.map(() => null);
addPiece(cc, parseSquare("e1", 8), "w", "k");
addPiece(cc, parseSquare("h1", 8), "w", "r");
addPiece(cc, parseSquare("a8", 8), "b", "k");
addPiece(cc, parseSquare("f8", 8), "b", "r");
check("castle through check rejected", !generateLegalMoves(cc).some((m) => !!m.castle));
let cc2 = createState("standard");
cc2.board = cc2.board.map(() => null);
addPiece(cc2, parseSquare("e1", 8), "w", "k");
addPiece(cc2, parseSquare("h1", 8), "w", "r");
addPiece(cc2, parseSquare("a8", 8), "b", "k");
addPiece(cc2, parseSquare("e8", 8), "b", "r");
check("castle out of check rejected", !generateLegalMoves(cc2).some((m) => !!m.castle));

// 5. En passant
let ep = createState("standard");
ep = play(ep, "e2", "e4");
ep = play(ep, "a7", "a6");
ep = play(ep, "e4", "e5");
ep = play(ep, "d7", "d5");
check("ep target set", ep.ep === parseSquare("d6", 8));
const epMove = generateLegalMoves(ep).find((m) => m.ep);
check("ep move exists", !!epMove);
ep = play(ep, "e5", "d6");
check("ep captured pawn removed", !ep.board[parseSquare("d5", 8)]);
check("ep SAN", ep.moves[ep.moves.length - 1].san === "exd6", ep.moves[ep.moves.length - 1].san);

// 6. Promotion
let promo = createState("standard");
promo.board = promo.board.map(() => null);
addPiece(promo, parseSquare("a7", 8), "w", "p");
addPiece(promo, parseSquare("a1", 8), "w", "k");
addPiece(promo, parseSquare("h8", 8), "b", "k");
const promoMoves = generateLegalMoves(promo).filter((m) => m.from === parseSquare("a7", 8));
check("four promotion moves", promoMoves.length === 4, String(promoMoves.length));
promo = play(promo, "a7", "a8", "n");
check("promoted to knight", promo.board[parseSquare("a8", 8)]?.kind === "n");

// 7. Mutation absorption + knight move
let mut = createState("mutate");
mut.board = mut.board.map(() => null);
addPiece(mut, parseSquare("a1", 8), "w", "r");
addPiece(mut, parseSquare("a5", 8), "b", "n");
addPiece(mut, parseSquare("h1", 8), "w", "k");
addPiece(mut, parseSquare("h8", 8), "b", "k");
mut = play(mut, "a1", "a5");
mut = play(mut, "h8", "h7");
const mutated = mut.board[parseSquare("a5", 8)];
check("rook absorbed knight", mutated?.kind === "r" && mutated.muts.length === 1 && mutated.muts[0][0] === "N");
const mutatedMoves = generateLegalMoves(mut).filter((m) => m.from === parseSquare("a5", 8));
check("mutated rook can jump", mutatedMoves.some((m) => m.to === parseSquare("b7", 8)));
check("mutation SAN", mut.moves[0].san === "Rxa5", mut.moves[0].san);

// 8. Mutation cap -> pending swap
let cap = createState("mutate");
cap.board = cap.board.map(() => null);
addPiece(cap, parseSquare("d4", 8), "w", "r", [["N"], ["P"]]);
addPiece(cap, parseSquare("d7", 8), "b", "b");
addPiece(cap, parseSquare("a1", 8), "w", "k");
addPiece(cap, parseSquare("h8", 8), "b", "k");
cap = play(cap, "d4", "d7");
check("third mutation offered swap", !!cap.pending, JSON.stringify(cap.pending));
check("mutation not applied yet", cap.board[parseSquare("d7", 8)]?.muts.length === 2);
const resolved = resolveMutation(cap, "replace");
const rp = resolved.board[parseSquare("d7", 8)];
check(
  "oldest replaced",
  rp?.muts.length === 2 && rp.muts[0].join("") === "P" && rp.muts[1].join("") === "B",
  JSON.stringify(rp?.muts),
);

// 9. King cannot absorb
let kingMut = createState("mutate");
kingMut.board = kingMut.board.map(() => null);
addPiece(kingMut, parseSquare("e5", 8), "w", "k");
addPiece(kingMut, parseSquare("e6", 8), "b", "p");
addPiece(kingMut, parseSquare("a1", 8), "b", "k");
kingMut = play(kingMut, "e5", "e6");
check("king does not absorb", kingMut.board[parseSquare("e6", 8)]?.muts.length === 0);

// 10. 10x10 setup and moves
const ten = createState("shrink");
check("10x10 setup 40 pieces", ten.board.filter(Boolean).length === 40);
check("10x10 initial moves", generateLegalMoves(ten).length === 24, String(generateLegalMoves(ten).length));
check("king f1", ten.board[parseSquare("f1", 10)]?.kind === "k");
check("extra rook a1", ten.board[parseSquare("a1", 10)]?.kind === "r");
const tenMoves = generateLegalMoves(ten);
check("no castling initially", !tenMoves.some((m) => m.castle));

// 11. Shrink cycle timing + collapse
let sh = createState("shrink");
sh = play(sh, "c1", "b3");
sh = play(sh, "c10", "b8");
sh = play(sh, "b3", "c1");
sh = play(sh, "b8", "c10");
check("no warning at 2 pairs", !sh.shrink.warned && sh.pairs === 2, `${sh.shrink.warned}/${sh.pairs}`);
sh = play(sh, "h1", "g3");
sh = play(sh, "h10", "g8");
check("warning at 3 pairs", sh.shrink.warned && sh.pairs === 3, `${sh.shrink.warned}/${sh.pairs}`);
sh = play(sh, "c1", "b3");
sh = play(sh, "c10", "b8");
check("ring collapses after 4 pairs", sh.shrink.ring === 1 && sh.voids[parseSquare("a1", 10)], JSON.stringify(sh.shrink));
check("back rank wiped", sh.board[parseSquare("b1", 10)] === null);
check(
  "kings survived",
  sh.board[parseSquare("f2", 10)]?.kind === "k" && sh.board[parseSquare("f9", 10)]?.kind === "k",
  JSON.stringify({ k1: sh.board[parseSquare("f2", 10)]?.kind, k2: sh.board[parseSquare("f9", 10)]?.kind }),
);
check("king not on void", sh.board.every((p, i) => !p || !sh.voids[i]));
check("void ring complete", sh.voids.filter(Boolean).length === 36, String(sh.voids.filter(Boolean).length));

// 11b. King cannot enter a warning square
const wk = createState("shrink");
wk.board = wk.board.map(() => null);
addPiece(wk, parseSquare("a2", 10), "w", "k");
addPiece(wk, parseSquare("j10", 10), "b", "k");
wk.shrink.warned = true;
wk.shrink.ring = 0;
wk.pairs = 3;
const wkMoves = generateLegalMoves(wk).filter((m) => m.from === parseSquare("a2", 10));
check("king cannot enter warning ring", !wkMoves.some((m) => m.to === parseSquare("a1", 10) || m.to === parseSquare("b1", 10)));
check("king can move inward", wkMoves.some((m) => m.to === parseSquare("b2", 10)));

// 12. Void blocks sliders
let v = createState("shrink");
v.board = v.board.map(() => null);
addPiece(v, parseSquare("a1", 10), "w", "r");
addPiece(v, parseSquare("a5", 10), "w", "k");
addPiece(v, parseSquare("j10", 10), "b", "k");
v.voids[parseSquare("a3", 10)] = true;
const rookMoves = generateLegalMoves(v).filter((m) => m.from === parseSquare("a1", 10));
check("rook cannot cross void", !rookMoves.some((m) => m.to === parseSquare("a4", 10) || m.to === parseSquare("a6", 10)));
check("rook can reach a2", rookMoves.some((m) => m.to === parseSquare("a2", 10)));

// 13. Insufficient material
let insuf = createState("standard");
insuf.board = insuf.board.map(() => null);
addPiece(insuf, parseSquare("e1", 8), "w", "k");
addPiece(insuf, parseSquare("e8", 8), "b", "k");
addPiece(insuf, parseSquare("c3", 8), "w", "b");
insuf.status = evaluateStatus(insuf);
check("K+B vs K draw", insuf.status.type === "draw" && insuf.status.reason === "insufficient");

// 14. En passant + check detection
let chk = createState("standard");
chk = play(chk, "e2", "e4");
chk = play(chk, "f7", "f6");
chk = play(chk, "d1", "h5");
check("check detected", isInCheck(chk, "b"));
check("check SAN", chk.moves[chk.moves.length - 1].san === "Qh5+", chk.moves[chk.moves.length - 1].san);
check("must answer check", generateLegalMoves(chk).every((m) => {
  const nxt = makeMove(chk, m, { skipStatus: true, noRecord: true, sanBase: "" });
  return !isInCheck(nxt, "b");
}));

// 15. Mate solver finds a mate in 1
let m1 = createState("standard");
m1.board = m1.board.map(() => null);
addPiece(m1, parseSquare("h6", 8), "w", "q");
addPiece(m1, parseSquare("g6", 8), "w", "k");
addPiece(m1, parseSquare("h8", 8), "b", "k");
const mate1 = findForcedMate(m1, 1);
check("mate in 1 found", !!mate1);

// 16. Forced mate in 2 exists
let m2 = createState("standard");
m2.board = m2.board.map(() => null);
addPiece(m2, parseSquare("h6", 8), "w", "q");
addPiece(m2, parseSquare("f6", 8), "w", "k");
addPiece(m2, parseSquare("h8", 8), "b", "k");
const mate2 = findForcedMate(m2, 2);
check("mate in 2 found", !!mate2, mate2 ? JSON.stringify(mate2) : "");

// 17. Resign
const resigned = resignState(createState("standard"), "w");
check("resign winner", resigned.status.winner === "b");

console.log(`\n${failures === 0 ? "ALL ENGINE TESTS PASSED" : `${failures} FAILURES`}`);
process.exit(failures === 0 ? 0 : 1);
