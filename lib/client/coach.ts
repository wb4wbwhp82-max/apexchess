import { materialScore } from "../engine/engine";
import { Color, GameState, MoveRecord } from "../engine/types";
import { CoachId, DEFAULT_COACH } from "../coaches";

/** One move that is worth a second look in the quick review. */
export interface CoachMoment {
  ply: number;
  san: string;
  color: Color;
  tags: string[];
  score: number;
}

/**
 * Tags the moves that changed the game: mates, promotions, fusions,
 * zone collapses, captures, checks and big material swings.
 */
export function findKeyMoments(frames: GameState[]): CoachMoment[] {
  const out: CoachMoment[] = [];
  let prevBalance: number | null = null;
  for (let i = 1; i < frames.length; i++) {
    const frame = frames[i];
    const rec = frame.moves[frame.moves.length - 1];
    if (!rec) continue;
    const tags: string[] = [];
    let score = 0;
    if (rec.mate) {
      tags.push("Mate");
      score += 1000;
    } else if (rec.check) {
      tags.push("Check");
      score += 80;
    }
    if (rec.captured) {
      tags.push("Capture");
      score += 120;
    }
    if (rec.move.promo) {
      tags.push("Promotion");
      score += 300;
    }
    if (rec.absorbed?.length) {
      tags.push("Fusion");
      score += 260;
    }
    if (rec.collapsed) {
      tags.push("Zone collapse");
      score += 200;
    }
    const balance = materialScore(frame, "w") - materialScore(frame, "b");
    if (prevBalance !== null && Math.abs(balance - prevBalance) >= 200) {
      tags.push("Big swing");
      score += 220;
    }
    prevBalance = balance;
    if (tags.length) out.push({ ply: i, san: rec.san, color: rec.color, tags, score });
  }
  return out;
}

/** Picks the strongest moment for one side. Later moves win ties. */
export function bestMoment(moments: CoachMoment[], color: Color): CoachMoment | null {
  let best: CoachMoment | null = null;
  for (const m of moments) {
    if (m.color !== color) continue;
    if (!best || m.score >= best.score) best = m;
  }
  return best;
}

export type CoachOutcome = "win" | "loss" | "draw";

type NoteKey =
  | "winMate"
  | "winPromo"
  | "winFusion"
  | "winCollapse"
  | "winClock"
  | "winMaterial"
  | "winPressure"
  | "winShort"
  | "winClean"
  | "winEmpty"
  | "lossMate"
  | "lossClock"
  | "lossResign"
  | "lossAbandon"
  | "lossFight"
  | "lossShort"
  | "lossClose"
  | "lossEmpty"
  | "draw";

interface CoachVoice {
  greetings: Record<CoachOutcome, string[]>;
  notes: Record<NoteKey, string[]>;
  reviews: Record<CoachOutcome, string[]>;
}

const VOICES: Record<CoachId, CoachVoice> = {
  mateo: {
    greetings: {
      win: [
        "Great game, {name}. You earned that one.",
        "Well played, {name}. I am proud of you.",
        "That was clean, {name}. Take the win.",
        "You stayed patient, {name}. It paid off.",
        "A good result, {name}. You kept your head.",
        "Nice work, {name}. The board was yours.",
        "You played the long game, {name}. It worked.",
        "That is a win to enjoy, {name}.",
        "Calm and confident, {name}. Well done.",
        "You found your chances, {name}. Good game.",
      ],
      loss: [
        "Tough game, {name}. That one got away.",
        "Hard luck, {name}. Take a breath. We will look at it.",
        "We lost this one, {name}. Keep your head up.",
        "Close one, {name}. We go again.",
        "That one stings, {name}. It will pass.",
        "Not our day, {name}. We keep working.",
        "You gave it a real try, {name}. That counts.",
        "We take the lesson, {name}. Nothing more.",
        "Rest for a moment, {name}. Then we try again.",
        "A hard result, {name}. We stay steady.",
      ],
      draw: [
        "Honors even, {name}. Nobody cracked.",
        "A fair draw, {name}. That was a fight.",
        "Nobody gave way, {name}. Good game.",
        "A draw, {name}. Both sides held.",
        "Level result, {name}. No regrets.",
        "You stood your ground, {name}. That is worth something.",
        "A balanced game, {name}. Well played.",
        "Neither side blinked, {name}. Fair enough.",
        "A draw is a result, {name}. We build on it.",
        "Even game, {name}. We take the point.",
      ],
    },
    notes: {
      winMate: [
        "You finished with a mate. Very clean.",
        "The mate was there and you took it. Calm and correct.",
        "A mating finish. That is the part I like to see.",
      ],
      winPromo: [
        "That promotion was the turning point.",
        "You pushed the pawn home. That changed everything.",
        "The new piece did the work. Well judged.",
      ],
      winFusion: [
        "Your fusions gave you the edge.",
        "You built the fusion and used it well.",
        "Those absorbed pieces added up. Good patience.",
      ],
      winCollapse: [
        "The closing zone worked in your favor.",
        "You read the shrinking board better than your opponent.",
        "The collapse came and you were already safe. Good planning.",
      ],
      winClock: [
        "You kept the clock on your side too.",
        "Good time control. You never rushed the last moves.",
        "The clock was calm and so were you.",
      ],
      winMaterial: [
        "You won the material battle.",
        "You took more than you gave. That is the whole game.",
        "The piece count told the story.",
      ],
      winPressure: [
        "You kept the king under pressure.",
        "You never let the king rest. That is how games fall.",
        "Steady pressure, and the position opened for you.",
      ],
      winShort: [
        "Short and sharp. Just how I like it.",
        "A short game with no wasted moves.",
        "You finished before the board could settle. Good focus.",
      ],
      winClean: [
        "You made no mistakes that mattered.",
        "A clean game. No panic, no rush.",
        "You stayed steady from the first move.",
      ],
      winEmpty: [
        "No moves on the board, but a win is a win.",
        "An empty board and a full point. Take it.",
        "Nothing to review, but the result is yours.",
      ],
      lossMate: [
        "A mate ends it. No shame in that.",
        "The mate landed. We will look at the defence another day.",
        "That is how it goes. We learn and we come back.",
      ],
      lossClock: [
        "The clock got us. We will work on that.",
        "Time ran out. We will practice faster decisions.",
        "The clock is part of the game. We will train it.",
      ],
      lossResign: [
        "You resigned. Knowing when a position is gone is part of the game.",
        "You made the fair call. No shame in stopping a lost position.",
        "Resigning is a decision too. You saved your energy.",
      ],
      lossAbandon: [
        "You had to leave the board. No problem. We start fresh next time.",
        "The game ended while you were away. We pick it up next time.",
        "You stepped away. That happens. The next game is a new start.",
      ],
      lossFight: [
        "You fought for every piece. I saw that.",
        "You made them work for it. That matters.",
        "A hard fight. The result does not erase the effort.",
      ],
      lossShort: [
        "Short game. Nothing to overthink.",
        "A quick one. We reset and go again.",
        "Not much to review. Rest and come back.",
      ],
      lossClose: [
        "One or two moves decided it. We will find them.",
        "That was close. Small details made the difference.",
        "We were nearly there. Let's look at the last few moves.",
      ],
      lossEmpty: [
        "No moves on the board. We start fresh next time.",
        "An empty board. Nothing lost in the long run.",
        "We begin again. That is all.",
      ],
      draw: [
        "Both sides had chances. You held your ground.",
        "Neither side gave way. That is a fair result.",
        "You stayed solid. A draw is a result.",
      ],
    },
    reviews: {
      win: [
        "Your keystone moments are below. Tap one and I will put it on the board.",
        "Tap a moment and we will walk through your best play.",
        "The key moments are ready. Pick one and I will show it.",
      ],
      loss: [
        "Let's find the turning point. Tap a moment.",
        "Pick a moment and we will look at it together.",
        "The hard moments are below. Tap one when you are ready.",
      ],
      draw: [
        "Tap a moment and I will show it on the board.",
        "Let's look at where the game could have turned. Pick a moment.",
        "The key moments are below. Take your time.",
      ],
    },
  },
  yuna: {
    greetings: {
      win: [
        "Good game, {name}. Your play was precise.",
        "Well calculated, {name}. The plan held.",
        "A clean result, {name}. I like the control.",
        "You found the small edge, {name}. That was enough.",
        "Accurate play, {name}. The position did the rest.",
        "A measured win, {name}. No wasted moves.",
        "You read the position well, {name}. The result follows.",
        "That was efficient, {name}. Good work.",
        "A tidy conversion, {name}. The pattern held.",
        "You kept the initiative, {name}. Correct play.",
      ],
      loss: [
        "Tough result, {name}. The pattern broke.",
        "We lost this one, {name}. The data is still useful.",
        "Hard luck, {name}. One detail decided it.",
        "Not our game, {name}. We adjust and go again.",
        "A loss, {name}. The review will tell us why.",
        "The edge slipped, {name}. It happens.",
        "Not enough accuracy today, {name}. We fix it.",
        "A fair result for them, {name}. We learn from it.",
        "The plan did not hold, {name}. We build a better one.",
        "That is a data point, {name}. Not a verdict.",
      ],
      draw: [
        "A draw, {name}. The balance held.",
        "Honors even, {name}. A precise game.",
        "Neither side found the edge, {name}. Fair result.",
        "The evaluation stayed level, {name}. Correct outcome.",
        "A balanced game, {name}. Both plans cancelled out.",
        "No one broke through, {name}. The draw is fair.",
        "A draw, {name}. The position was sound on both sides.",
        "Level result, {name}. Good defensive play.",
        "The margin was too small, {name}. A draw is correct.",
        "Even game, {name}. The numbers agree.",
      ],
    },
    notes: {
      winMate: [
        "The mate was forced. You saw it early.",
        "A clean conversion. The calculation was exact.",
        "Mate on the board. No loose ends.",
      ],
      winPromo: [
        "The promotion gave you a winning position.",
        "You converted the pawn. The evaluation flipped.",
        "That new piece decided the game.",
      ],
      winFusion: [
        "Your fusion stack created an edge.",
        "The extra moves gave you options. You used them.",
        "A strong fusion. The piece count was not the whole story.",
      ],
      winCollapse: [
        "You used the shrinking board well.",
        "Your piece placement survived the collapse. Good planning.",
        "The zone closed and you had the better squares.",
      ],
      winClock: [
        "Your time management was the difference.",
        "You spent time where it mattered.",
        "The clock pressure landed on them, not you.",
      ],
      winMaterial: [
        "The material count told the story.",
        "You won the exchanges. The rest followed.",
        "More pieces, more control. Correct play.",
      ],
      winPressure: [
        "You kept the initiative from start to finish.",
        "The king never had a quiet move.",
        "Sustained pressure. That is a pattern worth keeping.",
      ],
      winShort: [
        "A short game with no wasted moves.",
        "You finished before the position could complicate.",
        "Efficient play. The sample is small but clean.",
      ],
      winClean: [
        "No clear errors. That is the standard.",
        "Low error count, high control.",
        "A precise game. Nothing to repair.",
      ],
      winEmpty: [
        "No moves to review, but the result stands.",
        "An empty game. The point is still yours.",
        "Nothing to analyze. Take the win.",
      ],
      lossMate: [
        "The mate was there. We will study the defence.",
        "A forced finish. The signs came earlier.",
        "Mate ends the analysis. We look at the moves before it.",
      ],
      lossClock: [
        "Time was the weak point. We fix that.",
        "You ran out of time. The position deserved better.",
        "Clock management is a skill. We train it.",
      ],
      lossResign: [
        "You resigned. The position was decided. That was a fair call.",
        "A correct resignation. No point in playing a lost position.",
        "You ended it early. The evaluation agrees.",
      ],
      lossAbandon: [
        "The game ended by a disconnect. Check your connection before the next one.",
        "You left the board and the clock ran on. We reset.",
        "A disconnected game. The data still counts.",
      ],
      lossFight: [
        "You created chances. The conversion was missing.",
        "The attack had ideas. The finish did not land.",
        "You stayed active. That is the right instinct.",
      ],
      lossShort: [
        "A short sample. Not enough to judge.",
        "A quick loss. Small data set.",
        "Short game. We need more moves to learn.",
      ],
      lossClose: [
        "One inaccuracy was enough. We will find it.",
        "The evaluation was close. One detail swung it.",
        "A near-equal game. The margin was tiny.",
      ],
      lossEmpty: [
        "No moves to review. We reset.",
        "An empty game. Nothing to measure.",
        "No data. We start again.",
      ],
      draw: [
        "The position stayed balanced. A fair result.",
        "Equal evaluation. Neither plan broke through.",
        "A precise draw. Both sides held.",
      ],
    },
    reviews: {
      win: [
        "Your best moves are listed. Tap one to inspect it.",
        "Pick a moment and we will check the details.",
        "The strongest moments are below. Tap one to open it.",
      ],
      loss: [
        "Let's inspect the turning point. Tap a moment.",
        "Pick the moment that decided it. I will show the board.",
        "The data points are below. Tap one to examine it.",
      ],
      draw: [
        "Tap a moment to review the position.",
        "Let's inspect where the balance held. Pick a moment.",
        "The key positions are below. Tap one.",
      ],
    },
  },
  andre: {
    greetings: {
      win: [
        "Yes! {name}, that is how you do it!",
        "Great game, {name}. I am proud of you.",
        "You earned that one, {name}. Enjoy it.",
        "That is my player, {name}. Strong finish.",
        "What a game, {name}! I am fired up for you.",
        "You took your chance, {name}. Big result!",
        "That is the spirit, {name}. Keep it going.",
        "A win to remember, {name}. Well done!",
        "You fought and you finished, {name}. Love it.",
        "Look at that, {name}. A win, and a good one.",
      ],
      loss: [
        "Tough game, {name}. Keep your head up.",
        "We lost this one, {name}. We go again.",
        "Hard luck, {name}. I still believe in you.",
        "That one hurts, {name}. Let it fuel you.",
        "We do not stop here, {name}. We come back.",
        "A setback, {name}. Not the end of the story.",
        "You gave everything, {name}. I saw it.",
        "Shake it off, {name}. The next one is ours.",
        "Keep your chin up, {name}. We go again.",
        "That is a hard one, {name}. I am with you.",
      ],
      draw: [
        "A draw, {name}. Both of you fought.",
        "Honors even, {name}. Good battle.",
        "Nobody gave way, {name}. That was a fight.",
        "A fair split, {name}. You held strong.",
        "Both sides gave it everything, {name}. Good game.",
        "A draw, {name}. I will take a fight like that.",
        "Nobody backed down, {name}. Respect.",
        "A hard-earned point, {name}. Well done.",
        "Even result, {name}. You stood your ground.",
        "You shared the points, {name}. Both deserved them.",
      ],
    },
    notes: {
      winMate: [
        "You finished with a mate. Beautiful.",
        "The mate landed! What a finish.",
        "You closed it with a mate. Love that.",
      ],
      winPromo: [
        "That promotion was huge. Huge!",
        "You pushed it home and made a queen. Big moment!",
        "The promotion changed the game. Great job.",
      ],
      winFusion: [
        "Those fusions gave you the power.",
        "You built a monster piece. That is how you do it!",
        "The fusion worked. You kept the pressure on.",
      ],
      winCollapse: [
        "The zone closed and you stayed strong.",
        "You survived the collapse and came out ahead. Yes!",
        "The board shrank and you were ready. Great focus.",
      ],
      winClock: [
        "You beat the clock too. Full control.",
        "Good time management. You never panicked.",
        "The clock did not scare you. Well played.",
      ],
      winMaterial: [
        "You won the battle for the pieces.",
        "More material, more chances. You took them.",
        "You outplayed them on every exchange.",
      ],
      winPressure: [
        "You never let the king breathe.",
        "Pressure from the first move. That is the way.",
        "You kept the attack alive. Great energy.",
      ],
      winShort: [
        "Quick and strong. I love it.",
        "Short game, big result. Let's go!",
        "You did not waste a single move.",
      ],
      winClean: [
        "Clean game. No panic.",
        "Steady and strong from start to finish.",
        "No mistakes, no fear. That is you.",
      ],
      winEmpty: [
        "No moves, but a win is a win. I will take it.",
        "An empty board and a full point. Yes!",
        "Nothing to show, but the result is real.",
      ],
      lossMate: [
        "A mate ends it. No shame. We bounce back.",
        "They got the mate. We get the next one.",
        "Hard finish. Keep your head up.",
      ],
      lossClock: [
        "The clock got us. We will get faster.",
        "Time beat us today. Not next time.",
        "We will train the clock. You have the speed.",
      ],
      lossResign: [
        "You resigned. That is okay. We learn from it and come back stronger.",
        "You made the call. I respect it.",
        "No shame in resigning. We go again.",
      ],
      lossAbandon: [
        "You had to step away. No worries. I will be here for the next one.",
        "The game ended while you were gone. We pick it up next time.",
        "You left the board. That is life. Come back ready.",
      ],
      lossFight: [
        "You fought hard. I saw every move.",
        "You never gave up. That is what I love.",
        "A real fight. The result does not change that.",
      ],
      lossShort: [
        "Short game. Shake it off.",
        "Quick one. We go again.",
        "Not much happened. Reset and attack the next one.",
      ],
      lossClose: [
        "One or two moves. We will fix it.",
        "So close! We will find the moment.",
        "That was nearly yours. Next time it is.",
      ],
      lossEmpty: [
        "No moves. We start fresh. Together.",
        "An empty board. New game, new chance.",
        "Nothing lost. We begin again.",
      ],
      draw: [
        "Both sides had chances. Nobody gave way.",
        "A fair result. You can be proud of that fight.",
        "You kept the balance. That is not easy.",
      ],
    },
    reviews: {
      win: [
        "Let's watch your best moments. Tap one.",
        "Pick a moment. I want to see that again!",
        "Come on, let's replay the good stuff. Tap one.",
      ],
      loss: [
        "Come on. Let's look at where it turned.",
        "Pick a moment. We will face it together.",
        "Let's see what happened. Tap one.",
      ],
      draw: [
        "Tap a moment. Let's review it together.",
        "Pick one. We will see where the game was won and lost.",
        "Let's watch it back. Tap a moment.",
      ],
    },
  },
  nora: {
    greetings: {
      win: [
        "Yes! {name}, that is how you close a game.",
        "Boom, {name}. You took that game.",
        "Nice attack, {name}. Keep that fire.",
        "That was sharp, {name}. I loved it.",
        "You went for it, {name}. And it worked.",
        "That is the killer instinct, {name}. More of that.",
        "A clean kill, {name}. Beautiful.",
        "You smelled blood, {name}. Good.",
        "That is how you finish, {name}. No mercy.",
        "A win with teeth, {name}. I like it.",
      ],
      loss: [
        "Tough one, {name}. We go again.",
        "That stings, {name}. Shake it off.",
        "We lost the fight, {name}. Not the war.",
        "Keep your head up, {name}. Next one is ours.",
        "They got lucky, {name}. We come back sharper.",
        "A bad day, {name}. Not a bad player.",
        "You went down swinging, {name}. I respect that.",
        "We learn, we sharpen, we return, {name}.",
        "That one is gone, {name}. Next game is the target.",
        "No sulking, {name}. We get the next one.",
      ],
      draw: [
        "A draw, {name}. Nobody blinked.",
        "Fair split, {name}. Both sides had a shot.",
        "Nobody cracked, {name}. Tense game.",
        "A draw, {name}. The fight was real.",
        "No winner, {name}. Plenty of tension.",
        "You held the line, {name}. Good nerve.",
        "A standoff, {name}. I wanted a knockout, but fair.",
        "Both sides played with fire, {name}. No breakthrough.",
        "Honors even, {name}. Next time we take it.",
        "A draw, {name}. We sharpen the attack and go again.",
      ],
    },
    notes: {
      winMate: [
        "You smelled blood and finished it. Perfect.",
        "Mate! That is the killer instinct.",
        "You went for the throat. Beautiful.",
      ],
      winPromo: [
        "That promotion was the kill shot.",
        "You made a queen and finished the job.",
        "The pawn ran all the way. Love it.",
      ],
      winFusion: [
        "Your fusions made a monster piece.",
        "That fusion was pure violence. Great.",
        "You built a beast and set it loose.",
      ],
      winCollapse: [
        "The shrinking board did the work. Nice.",
        "You stayed on the right squares and let the zone do the rest.",
        "The board shrank and you were the last one standing.",
      ],
      winClock: [
        "You kept the clock on your side. Smart.",
        "You made them think. Time was yours.",
        "Fast when it mattered. Good.",
      ],
      winMaterial: [
        "You took the pieces and never gave them back.",
        "Greedy in the best way. Well done.",
        "You won the exchanges. No mercy.",
      ],
      winPressure: [
        "You kept the king under fire.",
        "Attack, attack, attack. That is you.",
        "The king never got a safe square.",
      ],
      winShort: [
        "Quick and brutal. I like it.",
        "Short game, sharp finish. Yes.",
        "You did not give them time to breathe.",
      ],
      winClean: [
        "Clean win. No drama.",
        "No mistakes, no mercy. Good.",
        "You played it straight and strong.",
      ],
      winEmpty: [
        "No moves, but a win is a win. I will take it.",
        "Empty board, full point. Fine by me.",
        "Nothing to watch, but the result is ours.",
      ],
      lossMate: [
        "A mate ends it. No shame. We come back sharper.",
        "They got you. It happens. Next time we get them.",
        "Hard finish. Shake it off and sharpen up.",
      ],
      lossClock: [
        "The clock beat us. Next time we move faster.",
        "Time ran out. We train the speed.",
        "They won on time. We win the rematch.",
      ],
      lossResign: [
        "You resigned. No shame. Next time we make them resign.",
        "You called it. Fine. We go again.",
        "A lost position is a lost position. Move on.",
      ],
      lossAbandon: [
        "You had to leave the fight. Come back ready. We finish the next one.",
        "The game ended without you. Next one, we stay to the end.",
        "You stepped out. The board does not wait. Come back sharp.",
      ],
      lossFight: [
        "You fought hard. I saw the fire.",
        "You made them earn it. That is something.",
        "A real fight. I respect that.",
      ],
      lossShort: [
        "Short game. We go again.",
        "Quick one. Shake it off.",
        "Not enough moves to matter. Next.",
      ],
      lossClose: [
        "One or two moves. We will find them.",
        "So close. We sharpen the finish.",
        "That was nearly a win. Next time it is.",
      ],
      lossEmpty: [
        "No moves. We start fresh.",
        "An empty board. New game. New hunt.",
        "Nothing happened. Let's go again.",
      ],
      draw: [
        "Both sides had chances. You held your ground.",
        "A draw. Nobody blinked.",
        "You stood your ground. Fine. Next time we take it.",
      ],
    },
    reviews: {
      win: [
        "Let's replay your best moments. Tap one.",
        "Pick a moment. I want to see the kill again.",
        "Tap one. We will walk through the finish.",
      ],
      loss: [
        "Let's find where it slipped. Tap a moment.",
        "Pick the moment. We will face it and fix it.",
        "Tap one. We will find the crack.",
      ],
      draw: [
        "Tap a moment and I will show it.",
        "Pick one. We will look for the missed attack.",
        "Let's see where we could have broken through. Tap one.",
      ],
    },
  },
};

/** Stable pseudo-random pick, so the same game keeps the same line. */
function pickLine(list: string[], seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return list[Math.abs(h) % list.length];
}

export interface CoachTalkInput {
  outcome: CoachOutcome;
  name: string;
  reason: string;
  color: Color;
  moves: MoveRecord[];
  moments: CoachMoment[];
  seed: string;
  coach?: CoachId;
}

/**
 * The selected coach talks like a person: a greeting that fits the result,
 * plus a note about how the player actually played. The pick is stable per game.
 */
export function coachTalk({
  outcome,
  name,
  reason,
  color,
  moves,
  moments,
  seed,
  coach = DEFAULT_COACH,
}: CoachTalkInput): { line: string; review: string } {
  const voice = VOICES[coach] ?? VOICES[DEFAULT_COACH];
  const mine = moves.filter((m) => m.color === color);
  const last = moves[moves.length - 1];
  const mate = mine.some((m) => m.mate);
  const opponentMate = !!last?.mate && last.color !== color;
  const checks = mine.filter((m) => m.check).length;
  const captures = mine.filter((m) => m.captured).length;
  const promos = mine.filter((m) => m.move.promo).length;
  const fusions = mine.filter((m) => m.absorbed?.length).length;
  const collapses = mine.filter((m) => m.collapsed).length;

  let key: NoteKey;
  if (outcome === "loss" && reason === "resign") key = "lossResign";
  else if (outcome === "loss" && (reason === "disconnect" || reason === "abandon")) key = "lossAbandon";
  else if (outcome === "loss" && reason === "timeout") key = "lossClock";
  else if (moves.length === 0) {
    key = outcome === "win" ? "winEmpty" : outcome === "loss" ? "lossEmpty" : "draw";
  } else if (outcome === "win") {
    if (mate) key = "winMate";
    else if (promos > 0) key = "winPromo";
    else if (fusions > 0) key = "winFusion";
    else if (collapses > 0) key = "winCollapse";
    else if (reason === "timeout") key = "winClock";
    else if (captures >= 4) key = "winMaterial";
    else if (checks >= 4) key = "winPressure";
    else if (mine.length <= 2) key = "winShort";
    else key = "winClean";
  } else if (outcome === "loss") {
    if (opponentMate) key = "lossMate";
    else if (captures >= 4 || checks >= 3) key = "lossFight";
    else if (mine.length <= 4) key = "lossShort";
    else key = "lossClose";
  } else {
    key = "draw";
  }

  const greeting = pickLine(voice.greetings[outcome], `${seed}:greet:${coach}`).replace("{name}", name);
  const note = pickLine(voice.notes[key], `${seed}:note:${coach}:${key}`);
  const review = pickLine(voice.reviews[outcome], `${seed}:review:${coach}`);
  return {
    line: `${greeting} ${note}`,
    review,
  };
}
