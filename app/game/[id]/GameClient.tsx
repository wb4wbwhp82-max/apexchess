"use client";

import Link from "next/link";
import { GameScreen } from "@/components/GameScreen";
import { Icon } from "@/components/Icon";
import { useOnlineGame } from "@/lib/client/useOnlineGame";

export function GameClient({ id }: { id: string }) {
  const { controller, loading, error } = useOnlineGame(id);

  if (loading && !controller) {
    return (
      <div className="wait-card">
        <div className="queue-ring" style={{ animationDuration: "1.4s" }}>
          <span>♞</span>
        </div>
        <h1>Loading the arena…</h1>
        <p>Syncing the board, clocks and move history.</p>
      </div>
    );
  }

  if (!controller) {
    return (
      <div className="wait-card">
        <h1>Match not found</h1>
        <p>{error ?? "This game may have expired or the link is wrong."}</p>
        <Link href="/" className="btn btn-primary">
          <Icon name="play" size={15} /> Back to Play
        </Link>
      </div>
    );
  }

  return <GameScreen controller={controller} />;
}
