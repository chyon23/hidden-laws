import { describe, expect, it } from "vitest";
import { scoreRound } from "./scoring";
import { LIMITS } from "../shared/limits";

const GOAL = LIMITS.teamGoalPoints;

describe("scoring", () => {
  it("author: full marks for a law that hit everyone and fooled everyone, in a successful round", () => {
    const s = scoreRound({ players: 3, authors: [0, 1, 2, -1, -1], affected: [2, 0, 0, 0, 0], guesses: [[], [], []], teamPoints: GOAL });
    expect(s[0].author).toBe(6);
    expect(s[1].author).toBe(0); // affected nobody else
  });

  it("author: secrecy and impact scale the score; a failed round halves it", () => {
    // Law 0 by player 0 hit 1 of 3 others; 1 of 3 others guessed it right.
    const guesses = [[], [0], [1], [null]];
    const base = { players: 4, authors: [0], affected: [1], guesses };
    expect(scoreRound({ ...base, teamPoints: GOAL })[0].author).toBe(Math.round(6 * (1 / 3) * (2 / 3)));
    expect(scoreRound({ ...base, affected: [3], teamPoints: GOAL })[0].author).toBe(4);
    expect(scoreRound({ ...base, affected: [3], teamPoints: GOAL - 1 })[0].author).toBe(2);
  });

  it("detective: +3 right (ghost included), −1 wrong, 0 for don't know; own law ignored", () => {
    const authors = [0, 1, 2, -1];
    const guesses = [
      [0, 1, 1, -1], // own law ignored; right on 1; wrong on 2; right on the ghost
      [null, null, null, null],
      [1, 0, 0, 2], // wrong, wrong, (own), wrong
    ];
    const s = scoreRound({ players: 3, authors, affected: [0, 0, 0, 0], guesses, teamPoints: GOAL });
    expect(s.map((x) => x.detective)).toEqual([3 - 1 + 3, 0, -3]);
  });
});
