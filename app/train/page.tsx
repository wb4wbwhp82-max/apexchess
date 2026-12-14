import Link from "next/link";
import { Icon, IconName } from "@/components/Icon";

const CARDS: { href: string; title: string; desc: string; meta: string; icon: IconName }[] = [
  {
    href: "/learn",
    title: "Learn chess",
    desc: "A short course from the first move to checkmate. Fifty-six lessons with practice.",
    meta: "56 lessons",
    icon: "book",
  },
  {
    href: "/endgames",
    title: "Endgame trainer",
    desc: "Four short drills: queen mate, rook mate, promotion and back-rank mate.",
    meta: "4 drills",
    icon: "crown",
  },
  {
    href: "/openings",
    title: "Opening trainer",
    desc: "Learn the Italian, London and Sicilian, one move at a time.",
    meta: "3 openings",
    icon: "target",
  },
  {
    href: "/puzzles/rush",
    title: "Puzzle Rush",
    desc: "Three minutes of mate-in-two puzzles. Find the key move, then finish the game.",
    meta: "3:00 rush",
    icon: "bolt",
  },
];

export default function TrainPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">Training</div>
          <h1 className="page-title">Practice and improve</h1>
          <p className="page-sub">
            Short lessons and focused drills. Pick one and practice for a few minutes.
          </p>
        </div>
        <Link href="/learn" className="btn btn-primary btn-sm">
          <Icon name="play" size={14} filled /> Start with the basics
        </Link>
      </div>

      <div className="train-grid">
        {CARDS.map((card) => (
          <Link key={card.href} href={card.href} className="card train-card">
            <span className="train-icon">
              <Icon name={card.icon} size={24} />
            </span>
            <span className="train-copy">
              <b>{card.title}</b>
              <span className="train-desc">{card.desc}</span>
              <span className="train-meta">
                {card.meta}
                <Icon name="chevronRight" size={13} />
              </span>
            </span>
          </Link>
        ))}
      </div>

      <div className="card card-pad train-note">
        <span className="train-icon small">
          <Icon name="spark" size={17} />
        </span>
        <p>
          <b>Stuck in a game?</b> Bot games and unrated friend games have a Hint button. It shows a
          suggested move on the board.
        </p>
        <Link href="/bots" className="btn btn-secondary btn-sm">
          Play a bot
        </Link>
      </div>
    </>
  );
}
