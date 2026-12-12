import { materialScore } from "../engine/engine";
import { Color, GameState, Mode, MoveRecord } from "../engine/types";
import { CoachId, DEFAULT_COACH } from "../coaches";

/** What just happened, from the point of view of the person talking. */
export type TalkKind = "start" | "good" | "bad" | "mate" | "mated" | "ahead" | "behind" | "quiet";

export interface TalkInput {
  state: GameState;
  /** The latest move, if the game has started. */
  move?: MoveRecord;
  /** The color of the person who speaks. */
  color: Color;
}

export function talkKind({ state, move, color }: TalkInput): TalkKind {
  if (state.status.over) {
    const won = state.status.winner === color;
    if (state.status.type === "draw" || state.status.type === "stalemate") return "quiet";
    return won ? "mate" : "mated";
  }
  if (!move) return "start";
  const mine = move.color === color;
  if (move.mate) return mine ? "mate" : "mated";
  if (move.captured || move.absorbed?.length || move.move.promo || move.collapsed) {
    return mine ? "good" : "bad";
  }
  if (move.check) return mine ? "good" : "bad";
  const other: Color = color === "w" ? "b" : "w";
  const diff = materialScore(state, color) - materialScore(state, other);
  if (diff >= 400) return "ahead";
  if (diff <= -400) return "behind";
  return "quiet";
}

function pickLine(list: string[], seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return list[Math.abs(h) % list.length];
}

type Voice = Record<TalkKind, string[]>;

const BOT_VOICE: Record<string, Voice> = {
  training: {
    start: ["Okay. First game nerves. Here we go.", "Good luck! I am still learning this board."],
    good: ["Oh! I actually saw that one.", "That felt good. Sorry."],
    bad: ["Wait. Was that a mistake?", "Oof. I need to watch my pieces."],
    mate: ["I won? I won! Good game.", "That worked? Wow. Good game."],
    mated: ["Good game. You are really good.", "I still have a lot to learn. Again?"],
    ahead: ["I am ahead? Do not tell anyone.", "I think I am winning. This is new."],
    behind: ["You are crushing me. But I keep trying.", "This is a lesson, I guess."],
    quiet: ["Your move. I am thinking hard.", "This is a nice board."],
  },
  greg: {
    start: ["Cold board. Good. Let us begin.", "I have seen this opening. It ends badly for you."],
    good: ["Loose piece. Mine now.", "Thank you for the gift."],
    bad: ["Fine. Even a bear misses once.", "Noted. It will not repeat."],
    mate: ["Hunt complete. Good game.", "Cold, clean finish."],
    mated: ["You hunted better. Good game.", "I lost. It happens. Once."],
    ahead: ["The trail is warm. I am close.", "I have the scent. Do not run."],
    behind: ["I am behind. I wait.", "One slip. That is all I need."],
    quiet: ["Nothing loose yet. Keep it that way.", "I am patient. Are you?"],
  },
  carl: {
    start: ["Clean game. No gifts.", "I take the centre. You will see."],
    good: ["That square was loose. I fixed it.", "Simple. Material first."],
    bad: ["Correct move. My line was wrong.", "Well calculated. I adjust."],
    mate: ["The ring held. Good game.", "Precise to the end."],
    mated: ["Your line was cleaner. Good game.", "I missed one detail. You did not."],
    ahead: ["The position is mine. Slowly.", "I have the better squares."],
    behind: ["You have the edge. I will defend.", "One weakness. I will find it."],
    quiet: ["Structure first. Then the attack.", "Every move has a reason."],
  },
  tara: {
    start: ["Hey! Let us make this one weird.", "Good luck. I love a messy board."],
    good: ["Oh, that is a fun one. Look at that fusion.", "I have been waiting to try that."],
    bad: ["Nice catch. I did not see it.", "You got me. Respect."],
    mate: ["That is the combo I wanted. Good game.", "Fused and finished. Good game."],
    mated: ["Beautiful finish. I am taking notes.", "You out-created me. Well played."],
    ahead: ["I like my pieces here. Let us see.", "The board is getting fun now."],
    behind: ["Okay, this is a puzzle now. I like puzzles.", "You are ahead. I still have ideas."],
    quiet: ["What are you building over there?", "Your move. Surprise me."],
  },
  magnus: {
    start: ["Sunglasses on. Let us play.", "Show me something new."],
    good: ["Seen that before. Still nice.", "Good move. Not enough."],
    bad: ["Okay. That was clean.", "You got me. One time."],
    mate: ["Cool finish. Good game.", "Told you. The endgame is mine."],
    mated: ["You got me. Respect. Rematch?", "Cold finish. I like it."],
    ahead: ["Relax. I have this.", "The position is already mine."],
    behind: ["Down material. Still calm. Watch.", "I like a comeback. Makes it fun."],
    quiet: ["Your move. No rush.", "The board is quiet. I am not."],
  },
};

const COACH_VOICE: Record<CoachId, Voice> = {
  mateo: {
    start: ["Take your time. One clean move at a time.", "Look at the whole board before you move."],
    good: ["Good. Now check your own king.", "That was calm and strong. Keep it."],
    bad: ["That happens. Sit up. There is still play.", "Do not rush the next move. Breathe."],
    mate: ["You finished it well.", "That is how you close a game."],
    mated: ["Breathe. We will look at this after.", "One game. Nothing more. Keep your head."],
    ahead: ["You are ahead. Trade pieces, not time.", "Slow down. The win is not going anywhere."],
    behind: ["Defend first. Look for one good counter.", "Stay steady. Chances will come."],
    quiet: ["Watch the loose pieces.", "Ask what their last move wants."],
  },
  yuna: {
    start: ["Name the weakness before you move.", "Count the attackers and defenders."],
    good: ["Good. Keep the structure tight.", "That was the right idea."],
    bad: ["That costs a tempo. Recalculate.", "Find the reason before the fix."],
    mate: ["Clean calculation.", "No wasted moves. Good."],
    mated: ["One line was off. Find it after.", "Check the forcing moves again."],
    ahead: ["Convert slowly. No need to rush.", "Simplify and keep the edge."],
    behind: ["Find the most active piece.", "Look for the resource. It is there."],
    quiet: ["Watch the structure, not the pieces.", "Improve your worst piece."],
  },
  andre: {
    start: ["Let us go! I am with you.", "You have this. Play your game."],
    good: ["Yes! That is the one.", "That is the energy. Keep going."],
    bad: ["Shake it off. You are still in this.", "Do not drop your head. Fight back."],
    mate: ["That is how you finish. Great.", "Yes! What a finish."],
    mated: ["Head up. We learn from it.", "Tough one. You come back stronger."],
    ahead: ["Now finish strong.", "Do not let go. Keep the pressure."],
    behind: ["Fight. One chance is all you need.", "Stay in it. I believe in you."],
    quiet: ["Stay in the game. I am watching.", "One move at a time. You are doing fine."],
  },
  nora: {
    start: ["Play to win. Safe is boring.", "Go on. Give them a problem."],
    good: ["Now push. Do not stop.", "Yes! Hit them again."],
    bad: ["So what? Attack anyway.", "Do not defend. Make them defend."],
    mate: ["Beautiful. Tell no one.", "That is the finish I wanted."],
    mated: ["Next time, we bite first.", "They got lucky. Rematch them."],
    ahead: ["Go for the throat.", "No mercy. Keep the attack."],
    behind: ["Sharpen up. Find the trick.", "One sacrifice changes everything."],
    quiet: ["Look for the sacrifice.", "Find the move that hurts."],
  },
};

export function botLine(botId: string, kind: TalkKind, seed: string): string {
  const voice = BOT_VOICE[botId] ?? BOT_VOICE.magnus;
  return pickLine(voice[kind], `${seed}:${botId}:${kind}`);
}

export function coachLine(coach: CoachId | undefined, kind: TalkKind, seed: string): string {
  const id = coach && COACH_VOICE[coach] ? coach : DEFAULT_COACH;
  return pickLine(COACH_VOICE[id][kind], `${seed}:${id}:${kind}`);
}

/** A rule lesson for a special mode. Standard chess has nothing to teach. */
export type ModeTipKind = "start" | "copy" | "warn" | "collapse";

const MODE_TIPS: Record<Exclude<Mode, "standard">, Partial<Record<ModeTipKind, string[]>>> = {
  mutate: {
    start: [
      "This is Mutate Chess. Take one of my pieces and your piece learns its move. It can hold two.",
      "Mutate rule: a capture copies a move. Try it on a piece with a long reach.",
    ],
    copy: [
      "See that? Your piece copied a move. It can hold two, so choose well.",
      "That is the twist. Your piece keeps the new move for the rest of the game.",
    ],
  },
  shrink: {
    start: [
      "This is Shrink-Zone. The board is 10 by 10, and the outer ring falls every four rounds.",
      "Big board, small future. The edge falls after four rounds.",
    ],
    warn: [
      "The red edge falls after this round. Move your pieces inside.",
      "One round left on the edge. Get your pieces off it.",
    ],
    collapse: ["The ring is gone. The board is smaller now.", "First ring down. Stay near the middle."],
  },
  royale: {
    start: [
      "Mutant Royale has both rules. Captures copy a move, and the edge falls every four rounds.",
      "Both twists at once: copy moves, and keep your pieces off the edge.",
    ],
    copy: ["Your piece learned a move. It can hold two.", "That capture gave your piece a new move. Use it."],
    warn: ["The edge falls after this round. Move inside.", "Red edge: the ring goes next round."],
    collapse: ["The ring is gone. The board is smaller."],
  },
};

export function modeTip(mode: Mode, kind: ModeTipKind, seed: string): string | null {
  if (mode === "standard") return null;
  const tips = MODE_TIPS[mode][kind];
  if (!tips || !tips.length) return null;
  return pickLine(tips, `${seed}:${mode}:${kind}`);
}

/** The result of the last game, from the player's side. */
export type RivalryResult = "win" | "loss" | "draw";

/** Opening lines for a bot that remembers the last game against you. */
const RIVALRY_VOICE: Record<string, Record<RivalryResult, string[]>> = {
  training: {
    win: ["You beat me last time. That was lucky.", "Back for more? I practiced."],
    loss: ["I won last time! Let us do it again.", "Ready for round two? I am better now."],
    draw: ["A draw last time. Today we finish it.", "Nobody won last time. My turn."],
  },
  greg: {
    win: ["You got me last time. Not again.", "Last game was yours. This one is mine."],
    loss: ["Same result as last time? I think yes.", "I won. You came back. Good."],
    draw: ["A draw. Today someone must lose.", "We shared the point. Not again."],
  },
  carl: {
    win: ["You won last time. I fixed that line.", "A rematch. I know your plan now."],
    loss: ["My line worked last time. I will keep it.", "Again. Same calm, same result."],
    draw: ["A draw means one missed detail. I found it.", "Last game was even. Not this one."],
  },
  tara: {
    win: ["You got me last time. I have new ideas.", "Rematch! I want to try something."],
    loss: ["Last one was fun. Let us break it.", "I won last time. Do not be sad."],
    draw: ["A draw! I want a winner this time.", "Last game was a tie. Let us make it weird."],
  },
  magnus: {
    win: ["You got me last time. Not again.", "One win. Do not get used to it."],
    loss: ["Last time was fun. Same result?", "Back already? I respect that."],
    draw: ["A draw. You got close. Not again.", "No winner last time. Today I finish it."],
  },
};

/** The bot's quote on the result screen. Outcome is from the player's side. */
const END_VOICE: Record<string, Record<RivalryResult, string[]>> = {
  training: {
    win: ["You are really good. Teach me.", "Good game. I need more practice."],
    loss: ["I won! Wait, really? Good game.", "That was fun. I did not expect that."],
    draw: ["A draw. We both get a point!", "Nobody fell. Good game."],
  },
  greg: {
    win: ["You hunted better. Good game.", "A clean win. Respect."],
    loss: ["The hunt is over. Good game.", "Cold and clean. Good game."],
    draw: ["A fair split. Next time, mine.", "No winner. The hunt continues."],
  },
  carl: {
    win: ["Your line was cleaner. Good game.", "I missed one detail. You did not."],
    loss: ["Precise to the last move.", "The plan held. Good game."],
    draw: ["Balanced play. No gifts.", "A draw. My structure held."],
  },
  tara: {
    win: ["Beautiful finish. I am taking notes.", "You out-created me. Well played."],
    loss: ["What a game! That was fun.", "I found the trick. Good game."],
    draw: ["A draw? But the board was so fun.", "Even game. I will take it."],
  },
  magnus: {
    win: ["You got me. Respect.", "Cold finish. I like it."],
    loss: ["Told you. Good game.", "Cool finish. Do not be late next time."],
    draw: ["A draw. Fine. Next time I finish it.", "Even. Do not expect this twice."],
  },
};

export function botRivalryLine(botId: string, last: RivalryResult, seed: string): string {
  const voice = RIVALRY_VOICE[botId] ?? RIVALRY_VOICE.magnus;
  return pickLine(voice[last], `${seed}:${botId}:rivalry:${last}`);
}

export function botEndLine(botId: string, outcome: RivalryResult, seed: string): string {
  const voice = END_VOICE[botId] ?? END_VOICE.magnus;
  return pickLine(voice[outcome], `${seed}:${botId}:end:${outcome}`);
}
