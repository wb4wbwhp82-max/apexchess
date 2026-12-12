"use client";

import { Icon } from "./Icon";
import { useSettings } from "./Providers";
import { CoachMoment, CoachOutcome } from "@/lib/client/coach";
import { coachById } from "@/lib/coaches";

/**
 * The selected coach. In "hero" mode they react to the result and offer the
 * quick review. In "strip" mode they point at one key moment.
 */
export function CoachCard({
  line,
  moment,
  mood = "win",
  mode = "hero",
  onReview,
  onJump,
}: {
  line: string;
  moment?: CoachMoment | null;
  mood?: CoachOutcome;
  mode?: "hero" | "strip";
  onReview?: () => void;
  onJump?: () => void;
}) {
  const { settings } = useSettings();
  const coach = coachById(settings.coach);
  const sad = mood === "loss";
  const momentText = moment ? moment.tags.slice(0, 3).join(" · ").toLowerCase() : null;
  const action = coach.cta[mood];

  if (mode === "strip") {
    return (
      <div className={`coach-strip${sad ? " sad" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="coach-portrait coach-portrait-sm"
          src={coach.image}
          alt={`${coach.name}, your chess coach`}
          width={38}
          height={38}
          draggable={false}
        />
        <div className="coach-strip-body">
          <span className="coach-head">
            <b>{coach.name}</b>
            <span className="coach-role">Coach</span>
          </span>
          <p>{line}</p>
          {moment && momentText && (
            <p className="coach-pick">
              Key moment: <b>{moment.san}</b> — {momentText}.
            </p>
          )}
        </div>
        {moment && onJump && (
          <button className="btn btn-secondary btn-sm" onClick={onJump}>
            <Icon name="target" size={13} /> Move {moment.ply}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`coach-card${sad ? " sad" : ""}`}>
      <div className="coach-portrait-wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="coach-portrait"
          src={coach.image}
          alt={`${coach.name}, your chess coach`}
          width={62}
          height={62}
          draggable={false}
          style={{ borderColor: `${coach.accent}88` }}
        />
        <span
          className="coach-live"
          title={`${coach.name} is online`}
          style={{ background: coach.accent, boxShadow: `0 0 6px ${coach.accent}cc` }}
        />
      </div>
      <div className="coach-main">
        <span className="coach-head">
          <b>{coach.name}</b>
          <span className="coach-role">AI coach</span>
        </span>
        <p className="coach-line">{line}</p>
        {moment && momentText && (
          <div className="coach-moment">
            <Icon name="spark" size={13} />
            <span>
              Key moment: <b>{moment.san}</b> on turn {moment.ply} — {momentText}.
            </span>
          </div>
        )}
        <div className="coach-actions">
          {onReview && (
            <button className="btn btn-secondary btn-sm coach-cta" onClick={onReview}>
              {action} <Icon name="chevronRight" size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
