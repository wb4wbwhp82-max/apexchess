"use client";

import { useEffect, useRef, useState } from "react";
import { useSettings } from "./Providers";
import { coachById } from "@/lib/coaches";
import { BotProfile } from "@/lib/ai/bots";
import { botLine, botRivalryLine, coachLine, talkKind } from "@/lib/client/chatter";
import { readRivalry } from "@/lib/client/rivalry";
import { Color, GameState } from "@/lib/engine/types";

interface Message {
  key: string;
  who: "bot" | "coach";
  name: string;
  image: string;
  text: string;
}

/**
 * Mid-game table talk. The bot opponent and your coach react to what happens
 * on the board: captures, checks, fusions, big swings and the result.
 */
export function LiveTalk({
  state,
  bot,
  you,
  gameId,
  session,
}: {
  state: GameState;
  bot?: BotProfile;
  you: Color | null;
  gameId: string;
  /** Changes when a rematch starts a new game. */
  session?: number;
}) {
  const { settings } = useSettings();
  const coach = coachById(settings.coach);
  const [feed, setFeed] = useState<Message[]>([]);
  const seenPly = useRef(-1);
  const seenOver = useRef(false);
  const seenSession = useRef(session);
  const listRef = useRef<HTMLDivElement>(null);

  const ply = state.moves.length;
  const over = state.status.over;

  useEffect(() => {
    const newSession = session !== seenSession.current;
    if (newSession) {
      seenSession.current = session;
      seenPly.current = -1;
      seenOver.current = false;
    }
    if (ply === seenPly.current && over === seenOver.current) return;
    // A rematch starts a new game. Replace the old talk with the new opening lines.
    const rematch = newSession || ply < seenPly.current || (seenOver.current && !over);
    seenPly.current = ply;
    seenOver.current = over;

    const move = state.moves[ply - 1];
    const next: Message[] = [];
    const botColor: Color | null = bot && you ? (you === "w" ? "b" : "w") : null;

    if (bot && botColor) {
      const kind = talkKind({ state, move, color: botColor });
      if (kind !== "quiet" || ply % 5 === 0) {
        const last = ply === 0 ? readRivalry(bot.id) : null;
        next.push({
          key: `bot-${ply}`,
          who: "bot",
          name: bot.name,
          image: bot.image,
          text: last
            ? botRivalryLine(bot.id, last, `${gameId}:${ply}`)
            : botLine(bot.id, kind, `${gameId}:${ply}`),
        });
      }
    }

    const myColor: Color = you ?? "w";
    const kind = talkKind({ state, move, color: myColor });
    if (kind !== "quiet" || ply === 0 || ply % 4 === 0) {
      next.push({
        key: `coach-${ply}`,
        who: "coach",
        name: coach.name,
        image: coach.image,
        text: coachLine(settings.coach, kind, `${gameId}:${ply}`),
      });
    }

    if (rematch) setFeed(next);
    else if (next.length) setFeed((old) => [...old, ...next].slice(-3));
  }, [ply, over, state, bot, you, gameId, session, coach, settings.coach]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [feed]);

  return (
    <div className="talk-card">
      <div className="card-head">
        <span className="card-title">Table talk</span>
        <span className="talk-live">
          <i /> Live
        </span>
      </div>
      <div className="talk-list" role="log" aria-live="polite" ref={listRef}>
        {feed.length === 0 && <div className="talk-empty">The table is quiet. Make a move.</div>}
        {feed.map((message) => (
          <div className={`talk-row ${message.who}`} key={message.key}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="talk-avatar" src={message.image} alt="" draggable={false} />
            <div className="talk-body">
              <div className="talk-name">
                {message.name}
                <span>{message.who === "bot" ? "opponent" : "coach"}</span>
              </div>
              <p className="talk-text">{message.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
