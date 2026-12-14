import type { Metadata } from "next";
import { modeInfo } from "@/lib/ai/bots";
import { loadDuel } from "@/lib/server/db";
import { DuelClient } from "./DuelClient";

export const dynamic = "force-dynamic";

const SHARE_IMAGE = {
  url: "/share/apexchess.png",
  width: 1200,
  height: 630,
  alt: "ApexChess — Standard, Mutate, Shrink-Zone and Mutant Royale",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const normalized = code.toUpperCase();
  const duel = await loadDuel(normalized).catch(() => null);

  if (!duel) {
    return {
      title: "Friend game invite",
      description: "This invite may have expired. Ask your friend for a new link, or play on ApexChess.",
      openGraph: {
        type: "website",
        siteName: "ApexChess",
        title: "Friend game invite",
        description: "This invite may have expired. Ask your friend for a new link, or play on ApexChess.",
        images: [SHARE_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: "Friend game invite",
        description: "This invite may have expired. Ask your friend for a new link, or play on ApexChess.",
        images: [SHARE_IMAGE.url],
      },
    };
  }

  const mode = modeInfo(duel.mode);
  const title = `${duel.host.name} invited you to ${mode.name} ${duel.tcId}`;
  const description = `Open the link to join. The board starts as soon as you enter. ${mode.name}, ${duel.tcId}.`;

  return {
    title,
    description,
    alternates: { canonical: `/duel/${normalized}` },
    openGraph: {
      type: "website",
      siteName: "ApexChess",
      title,
      description,
      url: `/duel/${normalized}`,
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

export default async function DuelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DuelClient code={code.toUpperCase()} />;
}
