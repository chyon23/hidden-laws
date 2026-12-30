import { describe, expect, it } from "vitest";
import { predictOffset } from "./predict";
import { MOVE_SPEED } from "../server/world";

const input = (x: number, z: number, seconds = 0.1) => ({ seq: 1, x, z, seconds });

describe("prediction", () => {
  it("moves by walking speed × time for the inputs still in flight", () => {
    const o = predictOffset([input(1, 0), input(1, 0)], [], 0);
    expect(o.x).toBeCloseTo(MOVE_SPEED * 0.2);
    expect(o.z).toBe(0);
  });

  it("normalises diagonals like the server", () => {
    const o = predictOffset([input(1, -1)], [], 0);
    expect(Math.hypot(o.x, o.z)).toBeCloseTo(MOVE_SPEED * 0.1);
  });

  it("follows reversed controls and sleep", () => {
    expect(predictOffset([input(1, 0)], ["control"], 0).x).toBeCloseTo(-MOVE_SPEED * 0.1);
    expect(predictOffset([input(1, 0)], ["sleep"], 0)).toEqual({ x: 0, z: 0 });
  });

  it("adds the storm's push", () => {
    expect(predictOffset([input(0, 0, 1)], [], 1.5).x).toBeCloseTo(1.5);
  });
});
