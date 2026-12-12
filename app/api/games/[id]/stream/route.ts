import { NextRequest } from "next/server";
import { guestIdFromRequest, SESSION_COOKIE } from "@/lib/server/auth";
import { loadSession } from "@/lib/server/db";
import { GameView, loadLiveGameView } from "@/lib/server/games";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A live game holds one stream open instead of one request a second. */
const TICK_MS = 700;
const OVER_TICK_MS = 2500;
const LIFETIME_MS = 45_000;
const KEEPALIVE_MS = 15_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Fields a player must see at once. Clocks tick on the client, so they stay out. */
function fingerprint(view: GameView): string {
  return JSON.stringify([
    view.id,
    view.status,
    view.state,
    view.lastAt,
    view.initial,
    view.increment,
    view.drawOffer,
    view.result,
    view.presence,
    view.emote,
    view.rematchOffer,
    view.rematchId,
    view.players,
    view.you,
  ]);
}

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Params) {
  const { id } = await ctx.params;

  let viewerKey: string | null = null;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await loadSession(token);
    if (session && session.exp > Date.now()) viewerKey = `user:${session.userId}`;
  }
  if (!viewerKey) {
    const gid = guestIdFromRequest(req);
    if (gid) viewerKey = `guest:${gid}`;
  }
  const viewer = viewerKey;

  const encoder = new TextEncoder();
  let closed = false;
  req.signal.addEventListener("abort", () => {
    closed = true;
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      // A short reconnect delay keeps a fast, steady stream going.
      send("retry: 500\n\n");
      let lastSent = "";
      let lastWrite = Date.now();
      const deadline = Date.now() + LIFETIME_MS;

      while (!closed && Date.now() < deadline) {
        let view: GameView | null;
        try {
          view = await loadLiveGameView(id, viewer);
        } catch {
          break;
        }
        if (closed) break;
        if (!view) {
          send("event: gone\ndata: {}\n\n");
          break;
        }
        const key = fingerprint(view);
        if (key !== lastSent) {
          lastSent = key;
          lastWrite = Date.now();
          send(`event: game\ndata: ${JSON.stringify(view)}\n\n`);
        } else if (Date.now() - lastWrite > KEEPALIVE_MS) {
          lastWrite = Date.now();
          send(": keep-alive\n\n");
        }
        await sleep(view.status === "over" ? OVER_TICK_MS : TICK_MS);
      }

      try {
        controller.close();
      } catch {
        // The client is already gone.
      }
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
