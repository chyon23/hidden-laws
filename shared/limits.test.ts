import { describe, expect, it } from "vitest";
import { LIMITS } from "./limits";

describe("LIMITS", () => {
  it("keeps sleep shorter than other effects", () => {
    expect(LIMITS.sleepSeconds).toBeLessThan(LIMITS.maxEffectSeconds);
  });
  it("allows at least the minimum number of players", () => {
    expect(LIMITS.maxPlayers).toBeGreaterThanOrEqual(LIMITS.minPlayers);
  });
});
