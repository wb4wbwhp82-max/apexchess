"use client";

import Link from "next/link";
import { GameScreen } from "@/components/GameScreen";
import { GameSkeleton } from "@/components/GameSkeleton";
import { Icon } from "@/components/Icon";
import { useOnlineGame } from "@/lib/client/useOnlineGame";

export function GameClient({ id }: { id: string }) {
  const { controller, loading, error } = useOnlineGame(id);

  if (loading && !controller) {
    return <GameSkeleton label="Loading the arena" />;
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
