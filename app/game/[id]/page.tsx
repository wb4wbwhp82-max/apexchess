import type { Metadata } from "next";
import { modeInfo } from "@/lib/ai/bots";
import { loadGame } from "@/lib/server/db";
import { GameClient } from "./GameClient";

export const dynamic = "force-dynamic";

const SHARE_IMAGE = {
  url: "/share/apexchess.png",
  width: 1200,
  height: 630,
  alt: "ApexChess — Standard, Mutate, Shrink-Zone and Mutant Royale",
};

const REASONS: Record<string, string> = {
  checkmate: "checkmate",
  resign: "resignation",
  timeout: "time",
  agreement: "agreement",
  stalemate: "stalemate",
  fifty: "the 50-move rule",
  repetition: "repetition",
  insufficient: "not enough material",
  disconnect: "disconnect",
  abandon: "abandonment",
};

function resultLine(
  winner: "w" | "b" | null,
  reason: string,
  white: string,
  black: string,
): string {
  const why = REASONS[reason] ?? reason.replace(/_/g, " ");
  if (winner === "w") return `${white} won by ${why}`;
  if (winner === "b") return `${black} won by ${why}`;
  return `Draw by ${why}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const game = await loadGame(id).catch(() => null);

  if (!game) {
    return {
      title: "Game not found",
      description: "This game may have expired, or the link is wrong. Play a new game on ApexChess.",
      openGraph: {
        type: "website",
        siteName: "ApexChess",
        title: "Game not found",
        description: "This game may have expired, or the link is wrong. Play a new game on ApexChess.",
        images: [SHARE_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: "Game not found",
        description: "This game may have expired, or the link is wrong. Play a new game on ApexChess.",
        images: [SHARE_IMAGE.url],
      },
    };
  }

  const mode = modeInfo(game.mode);
  const white = game.players.w.name;
  const black = game.players.b.name;
  const title = `${white} vs ${black} — ${mode.name} ${game.tcId}`;
  const turns = Math.ceil(game.state.moves.length / 2);
  const description =
    game.status === "over" && game.result
      ? `${resultLine(game.result.winner, game.result.reason, white, black)}. ${turns} moves. See the final board and replay on ApexChess.`
      : `Live game. ${turns} moves played. Watch the board on ApexChess.`;

  return {
    title,
    description,
    alternates: { canonical: `/game/${game.id}` },
    openGraph: {
      type: "website",
      siteName: "ApexChess",
      title,
      description,
      url: `/game/${game.id}`,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SHARE_IMAGE.url],
    },
  };
}

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GameClient id={id} />;
}
