import { describe, expect, it } from "vitest";
import { seeded } from "../shared/random";
import { dealHands, dealRound } from "./dealer";

describe("dealer", () => {
  it("deals 3 triggers, 3 effects and 2 targets, without repeats inside a hand", () => {
    for (const hand of dealHands(8, seeded(3))) {
      expect([hand.triggers.length, hand.effects.length, hand.targets.length]).toEqual([3, 3, 2]);
      expect(new Set(hand.triggers).size).toBe(3);
      expect(new Set(hand.effects).size).toBe(3);
      expect(new Set(hand.targets).size).toBe(2);
    }
  });

  it("gives one law per player plus the ghost, with the ghost's author -1", () => {
    const { laws, authors } = dealRound(4, seeded(1));
    expect(laws).toHaveLength(5);
    expect(authors).toEqual([0, 1, 2, 3, -1]);
  });

  it("gives two ghost laws when there are only 3 players (B5)", () => {
    const { laws, authors } = dealRound(3, seeded(1));
    expect(laws).toHaveLength(5);
    expect(authors).toEqual([0, 1, 2, -1, -1]);
  });

  it("never repeats a trigger + effect pair in a round (B6), over many rounds", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { laws } = dealRound(8, seeded(seed));
      const pairs = laws.map((l) => `${l.trigger.id}|${l.effect.id}`);
      expect(new Set(pairs).size).toBe(pairs.length);
    }
  });

  it("only picks cards from the player's own hand", () => {
    const { laws, hands } = dealRound(4, seeded(9));
    hands.forEach((h, i) => {
      expect(h.triggers).toContain(laws[i].trigger.id);
      expect(h.effects).toContain(laws[i].effect.id);
      expect(h.targets).toContain(laws[i].target.id);
    });
  });

  it("is reproducible from the seed", () => {
    const a = dealRound(4, seeded(42)).laws.map((l) => l.sentence);
    const b = dealRound(4, seeded(42)).laws.map((l) => l.sentence);
    expect(a).toEqual(b);
  });

  it("rejects a choice that reuses a taken pair", () => {
    expect(() => dealRound(2, seeded(1), () => ["jump", "shrink", "self"])).toThrow("pair already taken");
  });
});
