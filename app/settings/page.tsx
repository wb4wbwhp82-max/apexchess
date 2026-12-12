"use client";

import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { Avatar, frameForRating } from "@/components/Avatar";
import { Board } from "@/components/Board";
import { createState } from "@/lib/engine/engine";
import { Icon } from "@/components/Icon";
import { Flag, COUNTRY_NAMES } from "@/components/Flag";
import { ModeEmblem } from "@/components/ModeEmblem";
import { BoardTheme, PieceColor, PieceShape, useSession, useSettings, useToast } from "@/components/Providers";
import { PieceSvg } from "@/components/Pieces";
import { MODE_INFO } from "@/lib/ai/bots";
import { COACHES, coachById } from "@/lib/coaches";
import { Mode } from "@/lib/engine/types";

const THEMES: { id: BoardTheme; name: string; light: string; dark: string }[] = [
  { id: "green", name: "Tournament Green", light: "#eeeed2", dark: "#769656" },
  { id: "walnut", name: "Walnut", light: "#f0d9b5", dark: "#b58863" },
  { id: "midnight", name: "Midnight", light: "#eae9d2", dark: "#4b7399" },
  { id: "slate", name: "Slate", light: "#d7dee8", dark: "#8a9bb0" },
  { id: "sand", name: "Sand", light: "#f3e3c3", dark: "#d9b877" },
  { id: "forest", name: "Mono", light: "#f3f3f3", dark: "#767676" },
  { id: "rose", name: "Rose", light: "#f6dfe3", dark: "#c98a97" },
  { id: "night", name: "Night", light: "#8f9bb3", dark: "#3f4a63" },
];

const PIECE_COLORS: { id: PieceColor; name: string }[] = [
  { id: "classic", name: "Classic" },
  { id: "bold", name: "Bold" },
  { id: "outline", name: "Outline" },
  { id: "minimal", name: "Minimal" },
  { id: "neon", name: "Neon" },
  { id: "gold", name: "Gold" },
  { id: "wood", name: "Wood" },
  { id: "glass", name: "Glass" },
];

const PIECE_SHAPES: { id: PieceShape; name: string }[] = [
  { id: "classic", name: "Classic" },
  { id: "rounded", name: "Rounded" },
  { id: "sharp", name: "Sharp" },
  { id: "blocky", name: "Blocky" },
  { id: "fantasy", name: "Fantasy" },
  { id: "minimal", name: "Minimal" },
  { id: "chunky", name: "Chunky" },
  { id: "wire", name: "Wire" },
];

export default function SettingsPage() {
  const { settings, update } = useSettings();
  const { profile, isGuest, isUser, countries, updateProfile, logout, openAuth } = useSession();
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [country, setCountry] = useState("US");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setCountry(profile.country);
    }
  }, [profile]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), country });
      showToast("Profile saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const saveAvatar = async (dataUrl: string | null) => {
    setUploading(true);
    try {
      await updateProfile({ avatar: dataUrl });
      showToast(dataUrl ? "Profile photo updated." : "Profile photo removed.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save the photo.");
    } finally {
      setUploading(false);
    }
  };

  const pickAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await makeAvatar(file);
      await updateProfile({ avatar: dataUrl });
      showToast("Profile photo updated.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save the photo.");
    } finally {
      setUploading(false);
    }
  };

  const countryList = (countries.length ? countries : Object.keys(COUNTRY_NAMES))
    .slice()
    .sort((a, b) => (COUNTRY_NAMES[a] ?? a).localeCompare(COUNTRY_NAMES[b] ?? b));
  const coach = coachById(settings.coach);
  const previewState = useMemo(() => createState("standard"), []);
  const standardRating = profile?.ratings.standard.rating ?? 500;
  const frame = frameForRating(standardRating);
  const frameTiers = [
    { name: "Bronze", rating: 500, note: "Under 700" },
    { name: "Silver", rating: 700, note: "700+" },
    { name: "Gold", rating: 1000, note: "1000+" },
    { name: "Legend", rating: 1400, note: "1400+" },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Preferences</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">
            Your coach, pieces, board, sound and account details. Your settings save in this browser.
          </p>
        </div>
        <span className="chip chip-green">
          <Icon name="sliders" size={13} /> {profile?.name ?? "Guest"}
        </span>
      </div>

      <div className="settings-grid">
        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <div className="card-head">
            <span className="card-title">Your coach</span>
            <span className="chip chip-green">
              <Icon name="user" size={12} /> {coach.name}
            </span>
          </div>
          <div className="card-pad">
            <div className="coach-pick-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="coach-pick-portrait" src={coach.image} alt="" draggable={false} />
              <div className="coach-pick-bubble">
                <p>{coach.quote}</p>
                <span>{coach.style}</span>
              </div>
            </div>
            <div className="coach-pick-grid">
              {COACHES.map((c) => {
                const active = settings.coach === c.id;
                return (
                  <button
                    key={c.id}
                    className={`coach-pick${active ? " selected" : ""}`}
                    onClick={() => update({ coach: c.id })}
                    aria-pressed={active}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.image} alt="" draggable={false} />
                    <span className="coach-pick-name">{c.name}</span>
                    <span className="coach-pick-style">{c.style}</span>
                    {active && (
                      <span className="coach-pick-check">
                        <Icon name="check" size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              {coach.blurb} Your coach talks during the game and in Quick Review.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Profile photo</span>
            <span className="small muted">Shown in games and on the leaderboard</span>
          </div>
          <div className="card-pad avatar-pad">
            <div className="avatar-preview">
              <Avatar
                name={profile?.name ?? "Guest"}
                size={82}
                accent="#81b64c"
                kind={profile?.kind ?? "guest"}
                src={profile?.avatar}
                rating={standardRating}
              />
              <div style={{ minWidth: 0 }}>
                <div className="avatar-name">{profile?.name ?? "Guest"}</div>
                <div className="small muted">
                  {profile?.avatar
                    ? "Your photo is saved to this account."
                    : "Add a square photo so rivals know who they face."}
                </div>
              </div>
            </div>
            <div className="row gap-8 wrap">
              <label className={`btn btn-primary${uploading ? " disabled" : ""}`}>
                <Icon name="plus" size={15} />
                {uploading ? "Saving…" : profile?.avatar ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={pickAvatar}
                  disabled={uploading || !profile}
                  hidden
                />
              </label>
              {profile?.avatar && (
                <button className="btn btn-ghost" onClick={() => void saveAvatar(null)} disabled={uploading}>
                  <Icon name="close" size={14} /> Remove
                </button>
              )}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              PNG, JPEG or WebP. We crop it to a square for you.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Avatar frame</span>
            <span className="chip">{frame?.name ?? "Bronze"}</span>
          </div>
          <div className="card-pad">
            <div className="frame-grid">
              {frameTiers.map((tier) => (
                <div key={tier.name} className={`frame-cell${frame?.name === tier.name ? " active" : ""}`}>
                  <Avatar
                    name={profile?.name ?? "You"}
                    kind={profile?.kind ?? "guest"}
                    size={42}
                    accent="#81b64c"
                    src={profile?.avatar}
                    rating={tier.rating}
                  />
                  <div className="frame-name">{tier.name}</div>
                  <div className="small muted">{tier.note}</div>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              Your frame follows your Standard rating and shows in games and on the leaderboard.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Piece color</span>
            <span className="chip">{PIECE_COLORS.find((c) => c.id === settings.pieceColor)?.name}</span>
          </div>
          <div className="piece-options">
            {PIECE_COLORS.map((c) => {
              const active = settings.pieceColor === c.id;
              return (
                <button
                  key={c.id}
                  className={`piece-opt${active ? " selected" : ""}`}
                  onClick={() => update({ pieceColor: c.id })}
                  aria-pressed={active}
                >
                  <span className="piece-opt-preview">
                    <PieceSvg kind="q" color="w" colorStyleOverride={c.id} />
                    <PieceSvg kind="q" color="b" colorStyleOverride={c.id} />
                  </span>
                  <span className="pn">{c.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Piece shape</span>
            <span className="chip">{PIECE_SHAPES.find((s) => s.id === settings.pieceShape)?.name}</span>
          </div>
          <div className="piece-options">
            {PIECE_SHAPES.map((s) => {
              const active = settings.pieceShape === s.id;
              return (
                <button
                  key={s.id}
                  className={`piece-opt${active ? " selected" : ""}`}
                  onClick={() => update({ pieceShape: s.id })}
                  aria-pressed={active}
                >
                  <span className="piece-opt-preview">
                    <PieceSvg kind="q" color="w" shapeOverride={s.id} />
                    <PieceSvg kind="q" color="b" shapeOverride={s.id} />
                  </span>
                  <span className="pn">{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <div className="card-head">
            <span className="card-title">Board style</span>
            <span className="small muted">8 styles. Applies to every mode.</span>
          </div>
          <div className="theme-options">
            {THEMES.map((t) => (
              <button
                key={t.id}
                className={`theme-opt${settings.theme === t.id ? " selected" : ""}`}
                onClick={() => update({ theme: t.id })}
              >
                <span
                  className="theme-preview"
                  style={{ ["--tl" as string]: t.light, ["--td" as string]: t.dark }}
                >
                  {Array.from({ length: 16 }).map((_, i) => (
                    <span
                      key={i}
                      style={{ background: (Math.floor(i / 4) + (i % 4)) % 2 ? t.dark : t.light }}
                    />
                  ))}
                </span>
                <span className="tn">{t.name}</span>
              </button>
            ))}
          </div>
          <div className="theme-live">
            <Board
              state={previewState}
              orientation="w"
              movable={null}
              theme={settings.theme}
              showCoordinates={false}
              showLegal={false}
              animations={false}
              interactive={false}
            />
            <p className="small muted">
              Pick a style to preview it. This preview uses your piece color and shape.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Game options</span>
            <span className="small muted">Toggle any time</span>
          </div>
          <Toggle
            label="Sound effects"
            desc="Move sounds, captures, mutations and end-of-game sounds."
            on={settings.sound}
            onChange={(v) => update({ sound: v })}
          />
          <Toggle
            label="Board coordinates"
            desc="Show the letters and numbers on the board."
            on={settings.coordinates}
            onChange={(v) => update({ coordinates: v })}
          />
          <Toggle
            label="Legal move dots"
            desc="Show dots for legal moves and rings for captures."
            on={settings.legalMoves}
            onChange={(v) => update({ legalMoves: v })}
          />
          <Toggle
            label="Piece animations"
            desc="Pieces slide, and mutations pop."
            on={settings.animations}
            onChange={(v) => update({ animations: v })}
          />
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Account</span>
            {isGuest ? <span className="chip chip-orange">Guest</span> : <span className="chip chip-green">Saved</span>}
          </div>
          <div className="card-pad">
            {isGuest && (
              <div className="puzzle-status info" style={{ marginBottom: 14 }}>
                You are playing as a guest. Sign up to save your rating. Your guest rating comes with you.
              </div>
            )}
            <div className="field">
              <label>Display name</label>
              <input className="input" value={name} maxLength={18} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label>Country</label>
              <div className="row gap-8">
                <Flag code={country} size={20} />
                <select className="select" value={country} onChange={(e) => setCountry(e.target.value)}>
                  {countryList.map((code) => (
                    <option value={code} key={code}>
                      {COUNTRY_NAMES[code] ?? code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="row gap-8">
              <button className="btn btn-primary" onClick={saveProfile} disabled={saving || !profile}>
                {saving ? "Saving…" : "Save profile"}
              </button>
              {isGuest ? (
                <button className="btn btn-secondary" onClick={openAuth}>
                  <Icon name="user" size={15} /> Sign up
                </button>
              ) : (
                <button className="btn btn-ghost" onClick={() => void logout()}>
                  <Icon name="logout" size={15} /> Log out
                </button>
              )}
            </div>
            {isUser && (
              <p className="small muted" style={{ marginTop: 10 }}>
                Signed in. Your ratings are saved.
              </p>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Your ratings</span>
            <span className="small muted">Per mode</span>
          </div>
          <div className="card-pad">
            {MODE_INFO.map((m) => {
              const r = profile?.ratings[m.id as Mode];
              const stats = profile?.stats[m.id as Mode];
              return (
                <div className="rating-change-row" key={m.id} style={{ padding: "8px 0" }}>
                  <div className="row gap-8">
                    <span className="mode-badge mode-badge-plain" style={{ width: 28, height: 28 }}>
                      <ModeEmblem mode={m.id} size={22} flat />
                    </span>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{m.name}</div>
                      <div className="small muted">
                        {r?.games ?? 0} games · {stats?.wins ?? 0}W {stats?.losses ?? 0}L {stats?.draws ?? 0}D
                      </div>
                    </div>
                  </div>
                  <span className="val" style={{ fontSize: 15 }}>
                    {r?.rating ?? 500}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="row between wrap gap-10">
          <div>
            <div className="card-title" style={{ marginBottom: 4 }}>
              About ApexChess
            </div>
            <p className="small muted" style={{ maxWidth: 760 }}>
              Four modes, live games, five bots, a new puzzle every day, and a separate rating for each
              mode.
            </p>
          </div>
          <span className="chip">v1.0</span>
        </div>
      </div>
    </>
  );
}

async function makeAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a PNG, JPEG or WebP image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Keep the image under 8 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read that image."));
      img.src = url;
    });
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser cannot resize the image.");
    const scale = Math.max(size / image.width, size / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Toggle({
  label,
  desc,
  on,
  onChange,
}: {
  label: string;
  desc: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="setting-row">
      <div>
        <div className="st">{label}</div>
        <div className="ss">{desc}</div>
      </div>
      <button className={`switch${on ? " on" : ""}`} onClick={() => onChange(!on)} aria-pressed={on} aria-label={label} />
    </div>
  );
}
