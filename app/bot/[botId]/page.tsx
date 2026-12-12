import { notFound } from "next/navigation";
import { BOTS, timeControlById } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";
import { BotGameClient } from "./BotGameClient";

const MODES: Mode[] = ["standard", "mutate", "shrink", "royale"];

export default async function BotPage({
  params,
  searchParams,
}: {
  params: Promise<{ botId: string }>;
  searchParams: Promise<{ mode?: string; tc?: string; color?: string }>;
}) {
  const { botId } = await params;
  const sp = await searchParams;
  const bot = BOTS.find((b) => b.id === botId);
  if (!bot) notFound();
  const mode = (MODES.includes(sp.mode as Mode) ? sp.mode : "standard") as Mode;
  // A raw "+" in the query becomes a space. Old links still work with the fix.
  const tc = timeControlById((sp.tc ?? "10+0").replace(/\s+/g, "+"));
  const color = sp.color === "w" || sp.color === "b" ? sp.color : "w";
  return <BotGameClient botId={bot.id} mode={mode} tcId={tc.id} playerColor={color} />;
}
