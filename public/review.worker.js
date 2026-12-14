// lib/engine/types.ts
var KIND_ATOMS = {
  p: ["P"],
  n: ["N"],
  b: ["B"],
  r: ["R"],
  q: ["B", "R"],
  k: []
};
var PIECE_VALUE = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0
};
function isMutantMode(mode) {
  return mode === "mutate" || mode === "royale";
}
function isShrinkMode(mode) {
  return mode === "shrink" || mode === "royale";
}

// lib/engine/engine.ts
var FILES = "abcdefghij";
var KNIGHT_STEPS = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2]
];
var KING_STEPS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1]
];
var DIAG = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
];
var ORTHO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];
var other = (c) => c === "w" ? "b" : "w";
function fileOf(sq, size) {
  return sq % size;
}
function rankOf(sq, size) {
  return Math.floor(sq / size);
}
function idx(file, rank, size) {
  return rank * size + file;
}
function squareName(sq, size) {
  return `${FILES[fileOf(sq, size)]}${rankOf(sq, size) + 1}`;
}
function castleInfo(size, color) {
  return {
    rank: color === "w" ? 0 : size - 1,
    kingFile: size === 8 ? 4 : 5,
    rookQ: size === 8 ? 0 : 1,
    rookK: size === 8 ? 7 : 8
  };
}
function atomsOf(p) {
  if (p.kind === "k") return [];
  const set = new Set(KIND_ATOMS[p.kind]);
  for (const g of p.muts) for (const a of g) set.add(a);
  return [...set];
}
function findKing(state, color) {
  for (let i = 0; i < state.board.length; i++) {
    const p = state.board[i];
    if (p && p.color === color && p.kind === "k") return i;
  }
  return -1;
}
function pushUnique(list, seen, move) {
  const key = `${move.from}:${move.to}:${move.promo ?? ""}`;
  if (seen.has(key)) return;
  seen.add(key);
  list.push(move);
}
function pseudoForSquare(state, sq, color) {
  const p = state.board[sq];
  if (!p || p.color !== color) return [];
  const size = state.size;
  const moves = [];
  const seen = /* @__PURE__ */ new Set();
  const fromFile = fileOf(sq, size);
  const fromRank = rankOf(sq, size);
  const dir = color === "w" ? 1 : -1;
  const lastRank = color === "w" ? size - 1 : 0;
  const addIfTarget = (f, r) => {
    if (f < 0 || f >= size || r < 0 || r >= size) return;
    const to = idx(f, r, size);
    if (state.voids[to]) return;
    const target = state.board[to];
    if (target?.color === color) return;
    if (target?.kind === "k" && target.color !== color) return;
    pushUnique(moves, seen, { from: sq, to });
  };
  if (p.kind === "p") {
    const oneRank = fromRank + dir;
    if (oneRank >= 0 && oneRank < size) {
      const one = idx(fromFile, oneRank, size);
      if (!state.voids[one] && !state.board[one]) {
        if (oneRank === lastRank) {
          for (const promo of ["q", "r", "b", "n"])
            pushUnique(moves, seen, { from: sq, to: one, promo });
        } else {
          pushUnique(moves, seen, { from: sq, to: one });
          const startRank = color === "w" ? 1 : size - 2;
          const twoRank = fromRank + 2 * dir;
          if (fromRank === startRank && twoRank >= 0 && twoRank < size) {
            const two = idx(fromFile, twoRank, size);
            if (!state.voids[two] && !state.board[two]) {
              pushUnique(moves, seen, { from: sq, to: two });
            }
          }
        }
      }
      for (const df of [-1, 1]) {
        const f = fromFile + df;
        const r = oneRank;
        if (f < 0 || f >= size || r < 0 || r >= size) continue;
        const to = idx(f, r, size);
        if (state.voids[to]) continue;
        const target = state.board[to];
        if (target && target.color !== color && target.kind !== "k") {
          if (r === lastRank) {
            for (const promo of ["q", "r", "b", "n"])
              pushUnique(moves, seen, { from: sq, to, promo });
          } else {
            pushUnique(moves, seen, { from: sq, to });
          }
        } else if (!target && state.ep === to) {
          const capturedSq = to - dir * size;
          const captured = state.board[capturedSq];
          if (captured && captured.color !== color && captured.kind === "p") {
            pushUnique(moves, seen, { from: sq, to, ep: true });
          }
        }
      }
    }
    for (const atom of p.muts.flat()) {
      if (atom === "N") addKnight(moves, seen, state, sq, color);
      if (atom === "B") addRays(moves, seen, state, sq, color, DIAG);
      if (atom === "R") addRays(moves, seen, state, sq, color, ORTHO);
    }
    return moves;
  }
  if (p.kind === "k") {
    for (const [df, dr] of KING_STEPS) addIfTarget(fromFile + df, fromRank + dr);
    for (const side of ["k", "q"]) {
      if (!state.castle[color][side]) continue;
      const ci = castleInfo(size, color);
      const kingSq = idx(ci.kingFile, ci.rank, size);
      if (sq !== kingSq) continue;
      const rookFile = side === "k" ? ci.rookK : ci.rookQ;
      const rookSq = idx(rookFile, ci.rank, size);
      const rook = state.board[rookSq];
      if (!rook || rook.kind !== "r" || rook.color !== color) continue;
      const step = side === "k" ? 1 : -1;
      let blocked = false;
      for (let f = ci.kingFile + step; f !== rookFile; f += step) {
        const s = idx(f, ci.rank, size);
        if (state.voids[s] || state.board[s]) {
          blocked = true;
          break;
        }
      }
      if (state.voids[rookSq]) blocked = true;
      if (blocked) continue;
      const destFile = ci.kingFile + 2 * step;
      if (destFile < 0 || destFile >= size) continue;
      const dest = idx(destFile, ci.rank, size);
      const transit = idx(ci.kingFile + step, ci.rank, size);
      if (state.voids[dest] || state.voids[transit]) continue;
      if (isSquareAttacked(state, kingSq, other(color))) continue;
      if (isSquareAttacked(state, transit, other(color))) continue;
      if (isSquareAttacked(state, dest, other(color))) continue;
      pushUnique(moves, seen, { from: sq, to: dest, castle: side });
    }
    return moves;
  }
  for (const atom of atomsOf(p)) {
    if (atom === "P") {
      const r = fromRank + dir;
      if (r >= 0 && r < size) {
        const to = idx(fromFile, r, size);
        if (!state.voids[to] && !state.board[to]) pushUnique(moves, seen, { from: sq, to });
        for (const df of [-1, 1]) {
          const cf = fromFile + df;
          if (cf < 0 || cf >= size) continue;
          const cap = idx(cf, r, size);
          if (state.voids[cap]) continue;
          const t = state.board[cap];
          if (t && t.color !== color && t.kind !== "k") pushUnique(moves, seen, { from: sq, to: cap });
        }
      }
    }
    if (atom === "N") addKnight(moves, seen, state, sq, color);
    if (atom === "B") addRays(moves, seen, state, sq, color, DIAG);
    if (atom === "R") addRays(moves, seen, state, sq, color, ORTHO);
  }
  return moves;
}
function addKnight(moves, seen, state, sq, color) {
  const size = state.size;
  const f0 = fileOf(sq, size);
  const r0 = rankOf(sq, size);
  for (const [df, dr] of KNIGHT_STEPS) {
    const f = f0 + df;
    const r = r0 + dr;
    if (f < 0 || f >= size || r < 0 || r >= size) continue;
    const to = idx(f, r, size);
    if (state.voids[to]) continue;
    const target = state.board[to];
    if (target?.color === color) continue;
    if (target?.kind === "k" && target.color !== color) continue;
    pushUnique(moves, seen, { from: sq, to });
  }
}
function addRays(moves, seen, state, sq, color, dirs) {
  const size = state.size;
  const f0 = fileOf(sq, size);
  const r0 = rankOf(sq, size);
  for (const [df, dr] of dirs) {
    let f = f0 + df;
    let r = r0 + dr;
    while (f >= 0 && f < size && r >= 0 && r < size) {
      const to = idx(f, r, size);
      if (state.voids[to]) break;
      const target = state.board[to];
      if (!target) {
        pushUnique(moves, seen, { from: sq, to });
      } else {
        if (target.color !== color && target.kind !== "k") pushUnique(moves, seen, { from: sq, to });
        break;
      }
      f += df;
      r += dr;
    }
  }
}
function isBoardAttacked(board, voids, size, sq, by) {
  const targetFile = fileOf(sq, size);
  const targetRank = rankOf(sq, size);
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (!p || p.color !== by) continue;
    const pf = fileOf(i, size);
    const pr = rankOf(i, size);
    if (p.kind === "p") {
      const dir = by === "w" ? 1 : -1;
      if (pr + dir === targetRank && Math.abs(pf - targetFile) === 1) return true;
    }
    if (p.kind === "k") {
      if (Math.max(Math.abs(pf - targetFile), Math.abs(pr - targetRank)) === 1) return true;
      continue;
    }
    const atoms = atomsOf(p);
    if (atoms.includes("P") && p.kind !== "p") {
      const dir = by === "w" ? 1 : -1;
      if (pr + dir === targetRank && Math.abs(pf - targetFile) === 1) return true;
    }
    if (atoms.includes("N")) {
      const df = Math.abs(pf - targetFile);
      const dr = Math.abs(pr - targetRank);
      if (df === 1 && dr === 2 || df === 2 && dr === 1) return true;
    }
    if (atoms.includes("B") || atoms.includes("R")) {
      const df = targetFile - pf;
      const dr = targetRank - pr;
      const diagonal = Math.abs(df) === Math.abs(dr) && df !== 0;
      const straight = df === 0 !== (dr === 0);
      if (diagonal && atoms.includes("B") || straight && atoms.includes("R")) {
        const stepF = Math.sign(df);
        const stepR = Math.sign(dr);
        let f = pf + stepF;
        let r = pr + stepR;
        let blocked = false;
        while (f !== targetFile || r !== targetRank) {
          const s = idx(f, r, size);
          if (voids[s] || board[s]) {
            blocked = true;
            break;
          }
          f += stepF;
          r += stepR;
        }
        if (!blocked) return true;
      }
    }
  }
  return false;
}
function isSquareAttacked(state, sq, by) {
  return isBoardAttacked(state.board, state.voids, state.size, sq, by);
}
function isInCheck(state, color) {
  const k = findKing(state, color);
  if (k < 0) return false;
  return isSquareAttacked(state, k, other(color));
}
function warnRingSquares(state) {
  const out = /* @__PURE__ */ new Set();
  if (!isShrinkMode(state.mode) || !state.shrink.warned) return out;
  const ring = state.shrink.ring;
  const size = state.size;
  for (let i = 0; i < size * size; i++) {
    const f = fileOf(i, size);
    const r = rankOf(i, size);
    if (Math.min(f, r, size - 1 - f, size - 1 - r) === ring) out.add(i);
  }
  return out;
}
function leavesKingSafe(state, move, color) {
  const size = state.size;
  const board = state.board.slice();
  const piece = board[move.from];
  if (!piece) return true;
  const capturedSq = move.ep ? move.to - (color === "w" ? 1 : -1) * size : -1;
  board[move.from] = null;
  board[move.to] = piece;
  if (capturedSq >= 0) board[capturedSq] = null;
  if (move.castle) {
    const ci = castleInfo(size, color);
    const rookFrom = idx(move.castle === "k" ? ci.rookK : ci.rookQ, ci.rank, size);
    const rookTo = idx(ci.kingFile + (move.castle === "k" ? 1 : -1), ci.rank, size);
    const rook = board[rookFrom];
    board[rookFrom] = null;
    board[rookTo] = rook;
  }
  const kingSq = piece.kind === "k" ? move.to : findKingOn(board, color);
  if (kingSq < 0) return true;
  return !isBoardAttacked(board, state.voids, size, kingSq, other(color));
}
function findKingOn(board, color) {
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (p && p.color === color && p.kind === "k") return i;
  }
  return -1;
}
function generateLegalMoves(state, color = state.turn) {
  if (state.status.over) return [];
  const warns = warnRingSquares(state);
  const out = [];
  for (let sq = 0; sq < state.board.length; sq++) {
    const p = state.board[sq];
    if (!p || p.color !== color) continue;
    for (const move of pseudoForSquare(state, sq, color)) {
      if (p.kind === "k" && warns.has(move.to)) continue;
      if (!leavesKingSafe(state, move, color)) continue;
      out.push(move);
    }
  }
  return out;
}
function positionKey(state) {
  let key = `${state.turn}|`;
  for (let i = 0; i < state.board.length; i++) {
    const p = state.board[i];
    if (state.voids[i]) {
      key += "x";
    } else if (!p) {
      key += ".";
    } else {
      const muts = p.muts.flat().sort().join("");
      key += `${p.color}${p.kind}${muts}`;
    }
    key += ",";
  }
  key += `|${state.castle.w.k ? "K" : ""}${state.castle.w.q ? "Q" : ""}${state.castle.b.k ? "k" : ""}${state.castle.b.q ? "q" : ""}`;
  return key;
}
function insufficientMaterial(state) {
  const pieces = [];
  for (const p of state.board) if (p) pieces.push(p);
  if (isMutantMode(state.mode) && pieces.some((p) => p.muts.length > 0)) return false;
  const nonKings = pieces.filter((p) => p.kind !== "k");
  if (nonKings.some((p) => p.kind === "p" || p.kind === "r" || p.kind === "q")) return false;
  if (nonKings.length <= 1) return true;
  if (nonKings.length === 2 && nonKings.every((p) => p.kind === "b")) {
    const colors = nonKings.map((p) => {
      const sq = state.board.indexOf(p);
      return (fileOf(sq, state.size) + rankOf(sq, state.size)) % 2;
    });
    if (colors[0] !== colors[1]) return false;
    return new Set(nonKings.map((p) => p.color)).size === 2;
  }
  return false;
}
function statusFor(state) {
  const moves = generateLegalMoves(state, state.turn);
  const check = isInCheck(state, state.turn);
  if (moves.length === 0) {
    if (check) {
      return {
        over: true,
        type: "checkmate",
        winner: other(state.turn),
        reason: "checkmate"
      };
    }
    return { over: true, type: "stalemate", winner: null, reason: "stalemate" };
  }
  if (state.half >= 100) {
    return { over: true, type: "draw", winner: null, reason: "fifty" };
  }
  if (insufficientMaterial(state)) {
    return { over: true, type: "draw", winner: null, reason: "insufficient" };
  }
  if ((state.repetition[positionKey(state)] ?? 0) >= 3) {
    return { over: true, type: "draw", winner: null, reason: "repetition" };
  }
  return { over: false, type: "playing", winner: null, reason: null };
}
function makeMove(state, move, opts = {}) {
  const size = state.size;
  const next = {
    ...state,
    board: state.board.slice(),
    voids: state.voids.slice(),
    castle: { w: { ...state.castle.w }, b: { ...state.castle.b } },
    shrink: { ...state.shrink, last: [] },
    moves: state.moves,
    repetition: opts.skipRepetition ? state.repetition : { ...state.repetition },
    status: state.status,
    pending: void 0,
    events: {}
  };
  const piece = state.board[move.from];
  if (!piece) return state;
  const color = piece.color;
  const moving = { ...piece, muts: piece.muts.map((g) => [...g]) };
  let captured = null;
  let capturedSq = -1;
  if (move.ep) {
    capturedSq = move.to - (color === "w" ? 1 : -1) * size;
    captured = next.board[capturedSq];
    next.board[capturedSq] = null;
  } else {
    captured = next.board[move.to];
  }
  next.board[move.from] = null;
  next.board[move.to] = moving;
  if (move.castle) {
    const ci2 = castleInfo(size, color);
    const rookFrom = idx(move.castle === "k" ? ci2.rookK : ci2.rookQ, ci2.rank, size);
    const rookTo = idx(ci2.kingFile + (move.castle === "k" ? 1 : -1), ci2.rank, size);
    const rook = next.board[rookFrom];
    next.board[rookFrom] = null;
    next.board[rookTo] = rook;
  }
  let promoted = false;
  if (move.promo && piece.kind === "p") {
    moving.kind = move.promo;
    moving.muts = [];
    promoted = true;
  }
  next.board[move.to] = moving;
  const record = {
    move,
    san: "",
    color,
    captured: captured?.kind
  };
  if (isMutantMode(state.mode) && captured && moving.kind !== "k" && !promoted) {
    const group = KIND_ATOMS[captured.kind];
    const owned = new Set(atomsOf(moving));
    const fresh = group.filter((a) => !owned.has(a));
    if (fresh.length) {
      record.absorbed = fresh;
      if (moving.muts.length < 2) {
        moving.muts = [...moving.muts, fresh];
        next.events = { mutation: { square: move.to, atoms: fresh } };
      } else {
        record.offeredSwap = true;
        next.pending = {
          pieceId: moving.id,
          color,
          group: fresh,
          offeredAt: Date.now()
        };
        next.events = { mutation: { square: move.to, atoms: fresh } };
      }
    }
  }
  const ci = castleInfo(size, color);
  const kingHome = idx(ci.kingFile, ci.rank, size);
  if (piece.kind === "k" && move.from === kingHome) {
    next.castle[color].k = false;
    next.castle[color].q = false;
  }
  for (const side of ["k", "q"]) {
    const ownRookHome = idx(side === "k" ? ci.rookK : ci.rookQ, ci.rank, size);
    if (move.from === ownRookHome || move.to === ownRookHome) {
      next.castle[color][side] = false;
    }
    const foeCI = castleInfo(size, other(color));
    const foeRookHome = idx(side === "k" ? foeCI.rookK : foeCI.rookQ, foeCI.rank, size);
    if (move.to === foeRookHome) next.castle[other(color)][side] = false;
  }
  next.ep = null;
  if (piece.kind === "p" && !move.ep && Math.abs(rankOf(move.to, size) - rankOf(move.from, size)) === 2) {
    next.ep = (move.from + move.to) / 2;
  }
  const wasCapture = !!captured;
  next.half = piece.kind === "p" || wasCapture ? 0 : state.half + 1;
  next.turn = other(state.turn);
  if (color === "b") {
    next.pairs = state.pairs + 1;
    next.shrink = { ...next.shrink };
    if (isShrinkMode(state.mode)) {
      const maxRing = (size - 4) / 2;
      if (next.pairs % 4 === 3 && next.shrink.ring < maxRing) {
        next.shrink.warned = true;
      }
      if (next.pairs % 4 === 0 && next.shrink.warned && next.shrink.ring < maxRing) {
        const ring = next.shrink.ring;
        const destroyed = [];
        const collapse = [];
        for (let i = 0; i < size * size; i++) {
          const f = fileOf(i, size);
          const r = rankOf(i, size);
          if (Math.min(f, r, size - 1 - f, size - 1 - r) !== ring) continue;
          collapse.push(i);
          const victim = next.board[i];
          if (victim && victim.kind !== "k") {
            destroyed.push(victim.id);
            next.board[i] = null;
          }
          if (victim?.kind === "k") {
            const safe = nearestSafeSquare(next, i, ring, victim.color);
            if (safe >= 0) {
              const occupant = next.board[safe];
              if (occupant) destroyed.push(occupant.id);
              next.board[safe] = victim;
              next.board[i] = null;
              next.voids[i] = true;
            }
          } else {
            next.voids[i] = true;
          }
        }
        next.shrink.last = collapse;
        next.shrink.warned = false;
        next.shrink.ring = ring + 1;
        record.collapsed = collapse.length;
        record.destroyed = destroyed;
        next.events = { ...next.events, collapse };
      }
    }
  }
  if (!opts.skipStatus) {
    next.status = statusFor(next);
  } else {
    next.status = { over: false, type: "playing", winner: null, reason: null };
  }
  if (!opts.skipRepetition) {
    const key = positionKey(next);
    next.repetition[key] = (next.repetition[key] ?? 0) + 1;
  }
  const check = !opts.skipStatus ? isInCheck(next, next.turn) : false;
  record.check = check;
  record.mate = next.status.type === "checkmate";
  let suffix = "";
  if (check) suffix = "+";
  if (next.status.type === "checkmate") suffix = "#";
  const sanBase = opts.sanBase ?? sanBaseFor(state, move, color);
  record.san = sanBase + suffix;
  if (!opts.noRecord) next.moves = [...state.moves, record];
  return next;
}
function nearestSafeSquare(state, from, ring, color) {
  const size = state.size;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.board.length; i++) {
    if (state.voids[i]) continue;
    const occupant = state.board[i];
    if (occupant && occupant.color !== color) continue;
    const f = fileOf(i, size);
    const r = rankOf(i, size);
    if (Math.min(f, r, size - 1 - f, size - 1 - r) <= ring) continue;
    const dist = Math.abs(f - fileOf(from, size)) + Math.abs(r - rankOf(from, size));
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}
function sanBaseFor(state, move, color) {
  const size = state.size;
  const piece = state.board[move.from];
  if (!piece) return "";
  if (move.castle) return move.castle === "k" ? "O-O" : "O-O-O";
  const target = state.board[move.to];
  const isCapture = !!target || !!move.ep;
  let san = "";
  const letter = piece.kind === "p" ? "" : piece.kind.toUpperCase();
  if (piece.kind === "p") {
    if (isCapture) san += FILES[fileOf(move.from, size)];
  } else {
    san += letter;
    const rivals = generateLegalMoves(state, color).filter(
      (m) => m.to === move.to && m.from !== move.from && state.board[m.from]?.kind === piece.kind && state.board[m.from]?.color === color
    );
    if (rivals.length) {
      const sameFile = rivals.some((m) => fileOf(m.from, size) === fileOf(move.from, size));
      san += sameFile ? `${rankOf(move.from, size) + 1}` : FILES[fileOf(move.from, size)];
    }
  }
  if (isCapture) san += "x";
  san += squareName(move.to, size);
  if (move.promo) san += `=${move.promo.toUpperCase()}`;
  return san;
}
function applyLegalMove(state, move) {
  const legal = generateLegalMoves(state, state.turn);
  const found = legal.find(
    (m) => m.from === move.from && m.to === move.to && (m.promo ?? "") === (move.promo ?? "")
  );
  if (!found) return null;
  const sanBase = sanBaseFor(state, found, state.turn);
  const next = makeMove(state, found, { sanBase });
  return { state: next, record: next.moves[next.moves.length - 1] };
}

// lib/ai/ai.ts
var MATE = 1e6;
function sign(color) {
  return color === "w" ? 1 : -1;
}
function edgeDistance(sq, size) {
  const f = fileOf(sq, size);
  const r = rankOf(sq, size);
  return Math.min(f, r, size - 1 - f, size - 1 - r);
}
function mutateAtoms(p) {
  if (!p.muts.length) return "";
  return [...new Set(p.muts.flat())].sort().join("");
}
function evaluate(state, bot) {
  const size = state.size;
  const center = (size - 1) / 2;
  const warnedRing = isShrinkMode(state.mode) && state.shrink.warned ? state.shrink.ring : -1;
  const shrink = isShrinkMode(state.mode);
  let score = 0;
  for (let sq = 0; sq < state.board.length; sq++) {
    const p = state.board[sq];
    if (!p) continue;
    const s = sign(p.color);
    let value = PIECE_VALUE[p.kind];
    for (const group of p.muts) {
      value += group.length * (45 + bot.synergyBias * 0.35);
    }
    const atoms = mutateAtoms(p);
    if (p.muts.length === 2 && bot.synergyBias > 0) value += 55 + bot.synergyBias * 0.45;
    if (atoms.includes("N") && (atoms.includes("B") || atoms.includes("R"))) {
      value += 35 + bot.synergyBias * 0.6;
    }
    if (atoms.includes("P") && atoms.includes("N")) value += 20;
    score += s * value;
    if (p.kind !== "k") {
      const f = fileOf(sq, size);
      const r = rankOf(sq, size);
      const dist = Math.max(Math.abs(f - center), Math.abs(r - center));
      const centerBonus = Math.max(0, center - dist) * 3 * bot.centerBias;
      score += s * centerBonus;
      if (p.kind === "p") {
        const progress = p.color === "w" ? r - 1 : size - 2 - r;
        score += s * Math.max(0, progress) * 4;
      }
      if (shrink) {
        const edge = edgeDistance(sq, size);
        const hazard = bot.hazardBias;
        score += s * edge * (2.2 + hazard * 4.5);
        if (warnedRing >= 0 && edge === warnedRing) {
          score -= s * (140 + hazard * 260);
        } else if (warnedRing >= 0 && edge === warnedRing + 1) {
          score -= s * 18 * hazard;
        }
      }
    } else {
      const edge = edgeDistance(sq, size);
      score -= s * Math.max(0, 2 - edge) * 8 * (0.3 + bot.hazardBias);
    }
  }
  if (isInCheck(state, state.turn)) {
    score += sign(state.turn) * -26 * (1 + bot.hazardBias);
  }
  return score;
}
function moveOrderScore(state, move, bot) {
  const target = state.board[move.to];
  const mover = state.board[move.from];
  let score = 0;
  if (target) {
    score += 1e3 + PIECE_VALUE[target.kind] * 2 - PIECE_VALUE[mover?.kind ?? "p"];
    if (target.kind === "k") score += 500;
  }
  if (move.promo) score += 800;
  if (move.castle) score += 120;
  if (bot.captureBias && target) score += bot.captureBias;
  if (!target && isShrinkMode(state.mode) && state.shrink.warned) {
    const size = state.size;
    const ring = state.shrink.ring;
    const edge = edgeDistance(move.to, size);
    if (edge <= ring) score += 900;
  }
  return score;
}
function orderedMoves(state, bot) {
  const moves = generateLegalMoves(state, state.turn);
  return moves.map((m) => ({ m, s: moveOrderScore(state, m, bot) })).sort((a, b) => b.s - a.s).map((x) => x.m);
}
function negamax(state, depth, alpha, beta, ctx, ply) {
  if ((ctx.nodes & 255) === 0 && Date.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }
  ctx.nodes++;
  if (state.status.over) {
    if (state.status.type === "checkmate") return -MATE + ply;
    return 0;
  }
  if (depth <= 0) {
    const raw = evaluate(state, ctx.bot);
    return state.turn === "w" ? raw : -raw;
  }
  const moves = orderedMoves(state, ctx.bot);
  if (!moves.length) {
    return isInCheck(state, state.turn) ? -MATE + ply : 0;
  }
  let best = -Infinity;
  for (const move of moves) {
    const next = makeMove(state, move, {
      skipStatus: true,
      skipRepetition: true,
      noRecord: true,
      sanBase: ""
    });
    const score = -negamax(next, depth - 1, -beta, -alpha, ctx, ply + 1);
    if (ctx.aborted) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}
function searchRoot(state, bot, timeMs) {
  const legal = generateLegalMoves(state, state.turn);
  if (!legal.length) return [];
  const ordered = legal.map((m) => ({ m, s: moveOrderScore(state, m, bot) })).sort((a, b) => b.s - a.s).map((x) => x.m);
  const ctx = {
    bot,
    deadline: Date.now() + (timeMs ?? bot.timeMs),
    nodes: 0,
    aborted: false
  };
  let results = ordered.map((move) => ({ move, score: 0 }));
  const maxDepth = Math.max(1, bot.depth);
  for (let depth = 1; depth <= maxDepth; depth++) {
    const current = [];
    let alpha = -Infinity;
    for (const move of ordered) {
      const next = makeMove(state, move, {
        skipStatus: true,
        skipRepetition: true,
        noRecord: true,
        sanBase: ""
      });
      let score = -negamax(next, depth - 1, -Infinity, -alpha, ctx, 1);
      if (ctx.aborted) break;
      if (bot.captureBias && state.board[move.to]) score += bot.captureBias * 2.2;
      if (move.promo) score += 90;
      current.push({ move, score });
      if (score > alpha) alpha = score;
    }
    if (ctx.aborted) {
      if (current.length) {
        results = [...current, ...results.filter((r) => !current.some((c) => c.move === r.move))];
      }
      break;
    }
    current.sort((a, b) => b.score - a.score);
    results = current;
    ordered.length = 0;
    ordered.push(...current.map((c) => c.move));
    if (Math.abs(current[0].score) > MATE - 100) break;
    if (Date.now() > ctx.deadline) break;
  }
  return results.sort((a, b) => b.score - a.score);
}

// lib/ai/bots.ts
var BOTS = [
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
    accent: "#81b64c"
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
    accent: "#e6912c"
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
    accent: "#4b98c9"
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
    accent: "#b47ce0"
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
    accent: "#d64545"
  }
];
function botById(id) {
  return BOTS.find((b) => b.id === id) ?? BOTS[0];
}

// lib/ai/review.worker.ts
var base = botById("carl");
var REVIEW_BOT = {
  ...base,
  id: "review",
  name: "Review",
  image: "",
  persona: "",
  elo: 0,
  title: "",
  blurb: "",
  depth: 2,
  timeMs: 350,
  randomness: 0,
  blunder: 0,
  captureBias: 0,
  centerBias: 0.5,
  hazardBias: 0.5,
  synergyBias: 40
};
function sameMove(a, b) {
  return a.from === b.from && a.to === b.to && (a.promo ?? "") === (b.promo ?? "");
}
function sanFor(state, move) {
  const applied = applyLegalMove(state, move);
  return applied?.record.san ?? "";
}
function reply(payload) {
  self.postMessage(payload);
}
self.onmessage = (event) => {
  const msg = event.data;
  if (!msg || msg.type !== "review") return;
  if (msg.state.status.over) {
    reply({
      id: msg.id,
      bestMove: null,
      bestSan: "",
      playedSan: "",
      loss: 0,
      score: 0,
      error: "The game was already over."
    });
    return;
  }
  try {
    const budget = Math.max(120, Math.min(900, msg.timeMs ?? 350));
    const ranked = searchRoot(msg.state, REVIEW_BOT, budget);
    if (!ranked.length) {
      reply({
        id: msg.id,
        bestMove: null,
        bestSan: "",
        playedSan: "",
        loss: 0,
        score: 0,
        error: "No legal moves in this position."
      });
      return;
    }
    const best = ranked[0];
    const played = ranked.find((item) => sameMove(item.move, msg.played)) ?? null;
    const bestSan = sanFor(msg.state, best.move);
    const playedSan = sanFor(msg.state, msg.played);
    const loss = played ? Math.max(0, best.score - played.score) : 0;
    reply({
      id: msg.id,
      bestMove: best.move,
      bestSan,
      playedSan,
      loss,
      score: best.score
    });
  } catch (err) {
    reply({
      id: msg.id,
      bestMove: null,
      bestSan: "",
      playedSan: "",
      loss: 0,
      score: 0,
      error: err instanceof Error ? err.message : "The review failed."
    });
  }
};
