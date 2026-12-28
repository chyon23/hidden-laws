import { describe, expect, it } from "vitest";
import { EFFECTS, TARGETS, TRIGGERS } from "./cards";
import { makeLaw, toBengaliDigits } from "./law";
import { LIMITS } from "./limits";

const everyLaw = TRIGGERS.flatMap((t) => EFFECTS.flatMap((e) => TARGETS.map((g) => makeLaw(t.id, e.id, g.id))));

describe("card data", () => {
  it("has unique ids within each kind", () => {
    for (const cards of [TRIGGERS, EFFECTS, TARGETS]) {
      const ids = cards.map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("has the planned deck size", () => {
    expect([TRIGGERS.length, EFFECTS.length, TARGETS.length]).toEqual([8, 10, 3]);
  });
});

describe("budget", () => {
  it("covers all 240 combinations", () => {
    expect(everyLaw).toHaveLength(240);
  });

  it("keeps every combination within the budget", () => {
    const over = everyLaw.filter((l) => l.effectiveCost > LIMITS.lawBudget);
    expect(over.map((l) => l.sentence)).toEqual([]);
  });

  it("never exceeds the effect time limits", () => {
    for (const law of everyLaw) {
      expect(law.seconds).toBeLessThanOrEqual(LIMITS.maxEffectSeconds);
      if (law.effect.id === "sleep") expect(law.seconds).toBeLessThanOrEqual(LIMITS.sleepSeconds);
    }
  });

  it("shortens an over-budget law", () => {
    const law = makeLaw("jump", "sleep", "all"); // 5 × 1.5 × 2 = 15
    expect(law.rawCost).toBe(15);
    expect(law.reduced).toBe(true);
    expect(law.seconds).toBe(LIMITS.reducedSleepSeconds);
    expect(law.effectiveCost).toBe(7.5);
  });

  it("leaves a cheap law at full length", () => {
    const law = makeLaw("touch-red", "shrink", "self"); // 2 × 1 × 1 = 2
    expect(law.reduced).toBe(false);
    expect(law.seconds).toBe(LIMITS.maxEffectSeconds);
  });

  it("reduces at the boundary only when over, not equal", () => {
    // 5 × 1 × 2 = 10: exactly the budget, so no reduction
    const law = makeLaw("touch-red", "sleep", "all");
    expect(law.rawCost).toBe(LIMITS.lawBudget);
    expect(law.reduced).toBe(false);
  });
});

describe("standard sentence", () => {
  it("builds the sentence for a normal trigger", () => {
    expect(makeLaw("jump", "shrink", "self").sentence).toBe("যখন কেউ লাফ দেয়, তখন সে ৫ সেকেন্ড ছোট হয়ে যায়।");
  });

  it("uses the reduced seconds in the sentence", () => {
    expect(makeLaw("jump", "sleep", "all").sentence).toBe(
      "যখন কেউ লাফ দেয়, তখন সবাই ১ সেকেন্ড ঘুমিয়ে পড়ে আর হাতের জিনিস ফেলে দেয়।",
    );
  });

  it("names a random player for timer triggers", () => {
    expect(makeLaw("every-20s", "teleport", "nearest").sentence).toBe(
      "প্রতি ২০ সেকেন্ডে, একজন র‍্যান্ডম খেলোয়াড় ৩ মিটার দূরে সরে যায়।",
    );
    expect(makeLaw("every-20s", "grow", "all").sentence).toBe("প্রতি ২০ সেকেন্ডে, সবাই ৫ সেকেন্ড বড় হয়ে যায়।");
  });

  it("leaves no placeholder or Latin digit in any sentence", () => {
    for (const law of everyLaw) expect(law.sentence).not.toMatch(/[{}0-9]/);
  });
});

describe("input validation", () => {
  it("rejects unknown card ids", () => {
    expect(() => makeLaw("fly", "shrink", "self")).toThrow("unknown trigger card: fly");
    expect(() => makeLaw("jump", "explode", "self")).toThrow("unknown effect card: explode");
    expect(() => makeLaw("jump", "shrink", "rafi")).toThrow("unknown target card: rafi");
  });

  it("converts digits to Bengali", () => {
    expect(toBengaliDigits(20)).toBe("২০");
  });
});
