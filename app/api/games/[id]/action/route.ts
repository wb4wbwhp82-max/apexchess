import { NextRequest, NextResponse } from "next/server";
import { identityFromRequest } from "@/lib/server/auth";
import { loadGame, touchGamePresence, withDb } from "@/lib/server/db";
import { applyLegalMove, drawState, resignState, resolveMutation } from "@/lib/engine/engine";
import { Move, PieceKind } from "@/lib/engine/types";
import { applyTimeoutIfNeeded, createGame, finishGame, gameView, viewerColor } from "@/lib/server/games";
import { bumpMetric } from "@/lib/server/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

type Body = {
  type:
    | "move"
    | "mutation"
    | "resign"
    | "drawOffer"
    | "drawAccept"
    | "drawDecline"
    | "emote"
    | "rematchOffer"
    | "ping";
  from?: number;
  to?: number;
  promo?: PieceKind;
  choice?: "keep" | "replace";
  emote?: string;
};

const EMOTES = new Set(["gg", "nice", "wow", "fire", "laugh", "think"]);

export async function POST(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;
  const identity = await identityFromRequest(req);
  if (!identity) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Body;

  // A ping only refreshes presence. It skips the full database write.
  if (body.type === "ping") {
    const game = await loadGame(id);
    if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
    const color = viewerColor(game, identity.key);
    if (!color) return NextResponse.json({ error: "You are not in this game" }, { status: 403 });
    await touchGamePresence(id, color);
    return NextResponse.json({ game: gameView(game, identity.key) });
  }

  const outcome = await withDb((db) => {
    const game = db.games.find((g) => g.id === id);
    if (!game) return { error: "Game not found", status: 404 } as const;
    const myColor = (
      ["w", "b"] as const
    ).find((c) => {
      const p = game.players[c];
      return p.id === identity.profile.id && p.kind === identity.kind;
    });
    if (!myColor) return { error: "You are not in this game", status: 403 } as const;
    game.presence = { ...(game.presence ?? {}), [myColor]: Date.now() };
    const timedOut = applyTimeoutIfNeeded(game, db);

    if (body.type === "emote") {
      const id = String(body.emote ?? "");
      if (!EMOTES.has(id)) return { error: "Unknown emote", status: 400 } as const;
      game.emote = { color: myColor, id, at: Date.now() };
      return { game: gameView(game, identity.key) };
    }

    if (body.type === "rematchOffer") {
      if (game.status !== "over") return { error: "Finish the game first", status: 409 } as const;
      if (game.rematchId) return { game: gameView(game, identity.key) } as const;
      const other: "w" | "b" = myColor === "w" ? "b" : "w";
      if (game.rematchOffer !== other) {
        game.rematchOffer = myColor;
        return { game: gameView(game, identity.key) } as const;
      }
      const rematch = createGame({
        mode: game.mode,
        tcId: game.tcId,
        white: { ...game.players.b, color: "w" },
        black: { ...game.players.w, color: "b" },
        source: game.source,
      });
      db.games.push(rematch);
      game.rematchId = rematch.id;
      game.rematchOffer = myColor;
      return { game: gameView(game, identity.key) } as const;
    }

    if (timedOut) {
      return { error: "Game over", game: gameView(game, identity.key), ended: true };
    }
    if (game.status !== "active") {
      return { error: "Game over", game: gameView(game, identity.key) };
    }
    const now = Date.now();

    if (body.type === "move") {
      if (game.state.turn !== myColor) return { error: "Not your turn", status: 409 } as const;
      if (game.initial > 0) {
        const spent = Math.max(0, now - game.lastAt);
        if (spent >= game.clocks[myColor]) {
          game.clocks[myColor] = 0;
          game.state = { ...game.state, status: { over: true, type: "timeout", winner: myColor === "w" ? "b" : "w", reason: "timeout" } };
          finishGame(db, game, myColor === "w" ? "b" : "w", "timeout");
          return { game: gameView(game, identity.key) };
        }
        game.clocks[myColor] = game.clocks[myColor] - spent + game.increment * 1000;
      }
      const move: Move = {
        from: Number(body.from),
        to: Number(body.to),
        promo: body.promo,
      };
      const applied = applyLegalMove(game.state, move);
      if (!applied) return { error: "Illegal move", status: 400 } as const;
      game.state = applied.state;
      game.lastAt = now;
      game.drawOffer = null;
      if (game.state.status.over) {
        finishGame(
          db,
          game,
          game.state.status.winner,
          game.state.status.reason ?? (game.state.status.type === "checkmate" ? "checkmate" : "draw"),
        );
      }
      return { game: gameView(game, identity.key), moved: true, ended: game.state.status.over };
    }

    if (body.type === "mutation") {
      if (!game.state.pending) return { error: "Nothing to mutate", status: 400 } as const;
      if (game.state.pending.color !== myColor) {
        return { error: "That mutation is not yours", status: 403 } as const;
      }
      game.state = resolveMutation(game.state, body.choice === "replace" ? "replace" : "keep");
      if (game.state.status.over) {
        finishGame(db, game, game.state.status.winner, game.state.status.reason ?? "draw");
      }
      return { game: gameView(game, identity.key), ended: game.state.status.over };
    }

    if (body.type === "resign") {
      game.state = resignState(game.state, myColor);
      finishGame(db, game, myColor === "w" ? "b" : "w", "resign");
      return { game: gameView(game, identity.key), ended: true };
    }

    if (body.type === "drawOffer") {
      if (game.drawOffer && game.drawOffer !== myColor) {
        game.state = drawState(game.state, "agreement");
        finishGame(db, game, null, "agreement");
        return { game: gameView(game, identity.key), ended: true };
      }
      game.drawOffer = myColor;
      return { game: gameView(game, identity.key) };
    }

    if (body.type === "drawAccept") {
      if (!game.drawOffer || game.drawOffer === myColor) {
        return { error: "No draw offer", status: 400 } as const;
      }
      game.state = drawState(game.state, "agreement");
      finishGame(db, game, null, "agreement");
      return { game: gameView(game, identity.key), ended: true };
    }

    if (body.type === "drawDecline") {
      if (game.drawOffer && game.drawOffer !== myColor) game.drawOffer = null;
      return { game: gameView(game, identity.key) };
    }

    return { error: "Unknown action", status: 400 } as const;
  });

  if ("ended" in outcome && outcome.ended) await bumpMetric("game_finish");
  if ("error" in outcome) {
    const status = "status" in outcome ? outcome.status : 400;
    return NextResponse.json({ error: outcome.error }, { status });
  }
  return NextResponse.json(outcome);
}
