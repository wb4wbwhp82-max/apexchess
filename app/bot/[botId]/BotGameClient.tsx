"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BotProfile, botById, modeInfo, ratingCategoryFor } from "@/lib/ai/bots";
import { GameScreen } from "@/components/GameScreen";
import { useSession } from "@/components/Providers";
import { useLocalBotGame } from "@/lib/client/useLocalBotGame";
import { sendMetricOnce } from "@/lib/client/metrics";
import { Mode } from "@/lib/engine/types";
import { Icon } from "@/components/Icon";

export function BotGameClient({
  botId,
  mode,
  tcId,
  playerColor,
}: {
  botId: string;
  mode: Mode;
  tcId: string;
  playerColor: "w" | "b";
}) {
  const { profile } = useSession();
  const bot: BotProfile = botById(botId);
  const category = ratingCategoryFor(tcId);
  const playerRating = category
    ? profile?.ratingsByCategory?.[mode]?.[category]?.rating ?? profile?.ratings[mode].rating ?? 500
    : profile?.ratings[mode].rating ?? 500;
  const controller = useLocalBotGame({
    botId,
    mode,
    tcId,
    playerColor,
    playerName: profile?.name ?? "You",
    playerCountry: profile?.country ?? "US",
    playerRating,
    playerAvatar: profile?.avatar ?? null,
  });

  useEffect(() => {
    sendMetricOnce("game_start", `apex.metric.bot.${botId}.${mode}.${tcId}.${playerColor}`);
  }, [botId, mode, playerColor, tcId]);

  return (
    <>
      <div className="row between wrap gap-8" style={{ marginBottom: 8 }}>
        <span className="small muted">
          {modeInfo(mode).name} · {tcId} · You play {playerColor === "w" ? "White" : "Black"}
        </span>
        <Link href="/bots" className="btn btn-ghost btn-sm">
          <Icon name="bot" size={15} /> Change bot
        </Link>
      </div>
      <GameScreen controller={controller} bot={bot} />
    </>
  );
}
