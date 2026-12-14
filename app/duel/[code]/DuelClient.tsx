"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { useSession, useToast } from "@/components/Providers";
import { api } from "@/lib/client/api";
import { copyText } from "@/lib/client/clipboard";
import { modeInfo } from "@/lib/ai/bots";
import { Mode } from "@/lib/engine/types";

interface DuelInfo {
  found: boolean;
  gameId?: string | null;
  mode?: Mode;
  tcId?: string;
  hostName?: string;
  targetName?: string | null;
  isHost?: boolean;
  forYou?: boolean;
}

export function DuelClient({ code }: { code: string }) {
  const router = useRouter();
  const { profile, loading } = useSession();
  const { showToast } = useToast();
  const [info, setInfo] = useState<DuelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (loading || !profile) return;
    let stopped = false;
    setJoining(true);
    api<{ gameId?: string; waiting?: boolean; error?: string }>(`/api/duel/${code}`, {
      method: "POST",
      body: JSON.stringify({}),
    })
      .then((res) => {
        if (stopped) return;
        if (res.gameId) {
          router.replace(`/game/${res.gameId}`);
          return;
        }
        setInfo((prev) => ({ ...(prev ?? { found: true }), found: true }));
      })
      .catch((err) => {
        if (stopped) return;
        setError(err instanceof Error ? err.message : "Duel not found.");
      })
      .finally(() => {
        if (!stopped) setJoining(false);
      });

    const poll = window.setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await api<DuelInfo>(`/api/duel/${code}`);
        if (stopped) return;
        setInfo(res);
        if (res.gameId) {
          window.clearInterval(poll);
          router.replace(`/game/${res.gameId}`);
        }
      } catch {
        // keep polling
      }
    }, 1500);
    return () => {
      stopped = true;
      window.clearInterval(poll);
    };
  }, [code, loading, profile, router]);

  const link = typeof window !== "undefined" ? `${window.location.origin}/duel/${code}` : "";
  const mode = info?.mode ? modeInfo(info.mode) : null;

  if (error) {
    return (
      <div className="wait-card">
        <h1>Duel not found</h1>
        <p>{error} Ask your friend for a fresh invite link.</p>
        <Link href="/" className="btn btn-primary">
          Back to Play
        </Link>
      </div>
    );
  }

  return (
    <div className="wait-card">
      <div className="queue-ring" style={{ animationDuration: "1.6s" }}>
        <span>♜</span>
      </div>
      <h1>Waiting for an opponent</h1>
      <p>
        {mode ? `${mode.name} · ${info?.tcId}` : "Friend duel"} · host {info?.hostName ?? "ApexChess player"}.
        {info?.targetName && !info.isHost
          ? ` This is a direct challenge for ${info.targetName}.`
          : " Send this link. The board opens as soon as someone joins."}
      </p>
      <div className="invite-link">
        <input className="input" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button
          className="btn btn-primary"
          onClick={async () => {
            const ok = await copyText(link);
            if (ok) showToast("Invite link copied.");
          }}
        >
          <Icon name="copy" size={16} /> Copy
        </button>
      </div>
      <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
        <span className="chip chip-green">
          {joining ? "Joining the duel…" : `Waiting for ${info?.hostName ? "you to share" : "a friend"}…`}
        </span>
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>
        This page updates automatically. Keep it open.
      </p>
    </div>
  );
}
