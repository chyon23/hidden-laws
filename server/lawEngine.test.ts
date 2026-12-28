import { describe, expect, it } from "vitest";
import { makeLaw } from "../shared/law";
import { LIMITS } from "../shared/limits";
import { createLawEngine } from "./lawEngine";
import type { EngineOptions } from "./lawEngine";

// Four players in a row, 2 m apart: 0 — 1 — 2 — 3
const POS = [0, 2, 4, 6].map((x) => ({ x, z: 0 }));
const fixedRand = () => 0.6; // timer picks player floor(0.6 * 4) = 2

function engine(lawSpecs: [string, string, string][], opts: Partial<EngineOptions> = {}) {
  const laws = lawSpecs.map(([t, e, g]) => makeLaw(t, e, g));
  return createLawEngine({ laws, players: 4, rand: fixedRand, ...opts });
}

/** Fire, then advance the clock like the world does (tick before reading). */
const at = (e: ReturnType<typeof engine>, now: number) => (e.tick(now), e);

describe("firing and targets", () => {
  it("applies a matching law to the triggering player for its duration", () => {
    const e = engine([["jump", "shrink", "self"]]);
    expect(e.fire({ trigger: "jump", player: 1 }, 0, POS)).toHaveLength(1);
    expect(at(e, 4.9).mods(1).size).toBe(0.6);
    expect(at(e, 5.01).mods(1).size).toBe(1);
  });

  it("ignores laws with a different trigger", () => {
    const e = engine([["jump", "shrink", "self"]]);
    expect(e.fire({ trigger: "touch-red", player: 1 }, 0, POS)).toEqual([]);
  });

  it("hits the nearest other player", () => {
    const e = engine([["jump", "slow", "nearest"]]);
    const [hit] = e.fire({ trigger: "jump", player: 3 }, 0, POS);
    expect(hit.player).toBe(2);
  });

  it("hits everyone with an 'all' target", () => {
    const e = engine([["jump", "slow", "all"]]);
    expect(e.fire({ trigger: "jump", player: 0 }, 0, POS).map((a) => a.player)).toEqual([0, 1, 2, 3]);
  });

  it("picks a random player for timer triggers", () => {
    const e = engine([["every-20s", "fast", "self"]]);
    expect(e.fire({ trigger: "every-20s" }, 0, POS).map((a) => a.player)).toEqual([2]);
  });

  it("has nobody to hit with 'nearest' when alone", () => {
    const e = createLawEngine({ laws: [makeLaw("jump", "slow", "nearest")], players: 1, rand: fixedRand });
    expect(e.fire({ trigger: "jump", player: 0 }, 0, [{ x: 0, z: 0 }])).toEqual([]);
  });

  it("reports teleport as instant and keeps nothing active", () => {
    const e = engine([["jump", "teleport", "self"]]);
    const [hit] = e.fire({ trigger: "jump", player: 0 }, 0, POS);
    expect(hit.instant).toBe(true);
    expect(e.glyphs(0)).toEqual([]);
  });
});

describe("limits", () => {
  it("does not stack or extend an active effect from the same law", () => {
    const e = engine([["jump", "shrink", "self"]]);
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    expect(e.fire({ trigger: "jump", player: 0 }, 3, POS)).toEqual([]);
    expect(at(e, 5.01).mods(0).size).toBe(1); // still ended at 5 s
  });

  it("enforces the cooldown after an effect ends, then allows it again", () => {
    const e = engine([["jump", "shrink", "self"]]);
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    at(e, 6);
    expect(e.fire({ trigger: "jump", player: 0 }, 6, POS)).toEqual([]); // ends 5 + cooldown 5 = 10
    at(e, 10.01);
    expect(e.fire({ trigger: "jump", player: 0 }, 10.01, POS)).toHaveLength(1);
  });

  it("allows at most two effects on one player at a time", () => {
    const e = engine([
      ["jump", "shrink", "self"],
      ["jump", "slow", "self"],
      ["jump", "float", "self"],
    ]);
    expect(e.fire({ trigger: "touch-red", player: 0 }, 0, POS)).toEqual([]);
    // All three share a trigger: the first two land, the third is refused.
    const applied = e.fire({ trigger: "jump", player: 0 }, 0, POS);
    expect(applied.map((a) => a.effect)).toEqual(["shrink", "slow"]);
  });

  it("shields a player after three hits in ten seconds", () => {
    const e = engine([
      ["touch-red", "slow", "nearest"],
      ["touch-green", "fast", "nearest"],
      ["jump", "teleport", "nearest"],
      ["stand-still", "grow", "nearest"],
    ]);
    e.fire({ trigger: "touch-red", player: 0 }, 0, POS); // hit 1 on player 1
    e.fire({ trigger: "jump", player: 0 }, 1, POS); // hit 2 (instant)
    e.fire({ trigger: "touch-green", player: 0 }, 2, POS); // hit 3 → shield
    expect(e.shielded(1, 2.5)).toBe(true);
    expect(e.fire({ trigger: "stand-still", player: 0 }, 3, POS)).toEqual([]);
    expect(e.shielded(1, 2 + LIMITS.shieldSeconds + 0.01)).toBe(false);
  });

  it("allows one link of a chain, blocks the second, then protects", () => {
    const e = engine([
      ["jump", "bounce", "self"], // bouncing makes the player jump again…
      ["jump", "shrink", "self"], // …which may fire a second law once
      ["touch-red", "slow", "self"],
    ]);
    // Natural jump (depth 0): bounce and shrink both land.
    expect(e.fire({ trigger: "jump", player: 0 }, 0, POS)).toHaveLength(2);
    // A red tile touched while under a depth-0 effect is depth 1: allowed…
    const e2 =engine([["jump", "bounce", "self"], ["touch-red", "shrink", "self"], ["touch-green", "slow", "self"]]);
    e2.fire({ trigger: "jump", player: 0 }, 0, POS); // bounce, depth 0
    expect(e2.fire({ trigger: "touch-red", player: 0 }, 1, POS)).toHaveLength(1); // shrink, depth 1
    // …but anything caused while under a depth-1 effect (depth 2) is blocked.
    e2.tick(1.5);
    expect(e2.fire({ trigger: "touch-green", player: 0 }, 1.5, POS)).toEqual([]);
    // When the chained effect ends, the player gets a short protection.
    e2.tick(6.01);
    expect(e2.shielded(0, 6.5)).toBe(true);
    expect(e2.shielded(0, 6.01 + LIMITS.protectionSeconds + 0.01)).toBe(false);
  });

  it("asks the world before effects that need room", () => {
    const e = engine([["jump", "grow", "self"]], { canApply: (_p, effect) => effect !== "grow" });
    expect(e.fire({ trigger: "jump", player: 0 }, 0, POS)).toEqual([]);
  });
});

describe("modifiers", () => {
  it("multiplies effects and clamps the result (mixing rule)", () => {
    const e = engine([
      ["jump", "fast", "self"],
      ["touch-red", "fast", "self"],
    ]);
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    e.fire({ trigger: "touch-red", player: 0 }, 0, POS);
    expect(e.mods(0).speed).toBe(LIMITS.maxSpeed); // 1.7 × 1.7 = 2.89 → 2
  });

  it("combines different effects", () => {
    const e = engine([["jump", "heavy", "self"], ["touch-red", "reverse", "self"]]);
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    e.fire({ trigger: "touch-red", player: 0 }, 0, POS);
    const m = e.mods(0);
    expect([m.gravity, m.jump, m.reverse]).toEqual([2, 0.6, true]);
  });

  it("uses the reduced time for over-budget laws", () => {
    const e = engine([["jump", "sleep", "all"]]); // budget-reduced to 1 s
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    expect(at(e, 0.9).mods(3).asleep).toBe(true);
    expect(at(e, 1.01).mods(3).asleep).toBe(false);
  });
});

describe("influence (for the author's score)", () => {
  it("counts only players other than the author", () => {
    const e = engine([["jump", "slow", "all"]], { authors: [1] });
    e.fire({ trigger: "jump", player: 0 }, 0, POS);
    expect([...e.influence[0]].sort()).toEqual([0, 2, 3]);
  });
});
