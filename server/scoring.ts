import { LIMITS } from "../shared/limits";

// Round scoring (concept §6), adapted to the egg-scoring round:
//   author    = round(6 × impact × secrecy × team)
//     impact  = other players the law affected ÷ (players − 1), at most 1
//     secrecy = other players who guessed wrong or abstained ÷ (players − 1)
//     team    = 1 if the round reached LIMITS.teamGoalPoints, else 0.5
//   detective = +3 per right guess (the ghost included), −1 per wrong one, 0 for "don't know"

/** A guess: the author's seat index, -1 for "ghost", or null for "don't know". */
export type Guess = number | null;

export interface RoundInput {
  players: number;
  /** Author of each law: seat index, or -1 for a ghost law. */
  authors: number[];
  /** Per law: how many players other than its author it affected. */
  affected: number[];
  /** guesses[player][law]; a player's guess on their own law is ignored. */
  guesses: Guess[][];
  teamPoints: number;
}

export interface PlayerScore {
  author: number;
  detective: number;
}

export function scoreRound({ players, authors, affected, guesses, teamPoints }: RoundInput): PlayerScore[] {
  const others = Math.max(1, players - 1);
  const team = teamPoints >= LIMITS.teamGoalPoints ? 1 : 0.5;
  const scores: PlayerScore[] = Array.from({ length: players }, () => ({ author: 0, detective: 0 }));

  authors.forEach((author, law) => {
    let fooled = 0;
    for (let p = 0; p < players; p++) {
      if (p === author) continue;
      const g = guesses[p]?.[law] ?? null;
      if (g === null) continue;
      if (g === author) scores[p].detective += 3;
      else scores[p].detective -= 1;
    }
    if (author < 0) return;
    for (let p = 0; p < players; p++) if (p !== author && (guesses[p]?.[law] ?? null) !== author) fooled++;
    const impact = Math.min(1, affected[law] / others);
    scores[author].author = Math.round(6 * impact * (fooled / others) * team);
  });
  return scores;
}
