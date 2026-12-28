import { afterEach, describe, expect, it } from "vitest";
import { MAP } from "../shared/map";
import { NO_INPUT, createWorld } from "./world";
import type { Input, World } from "./world";

let world: World;
afterEach(() => world?.free());

const run = (w: World, input: Input, steps: number) => {
  for (let i = 0; i < steps; i++) w.step(input);
};

/** Walks straight at (x, z), holding jump if asked, until within `near` metres or out of steps. */
function walkTo(w: World, x: number, z: number, near: number, jump = false, maxSteps = 1200) {
  for (let i = 0; i < maxSteps; i++) {
    const p = w.snapshot().player;
    const dx = x - p.x;
    const dz = z - p.z;
    if (Math.hypot(dx, dz) < near) return true;
    w.step({ x: dx, z: dz, jump, grab: false });
  }
  return false;
}

describe("world", () => {
  it("spawns the player on the ground and lets the egg settle", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 60);
    const s = world.snapshot();
    expect(s.player.grounded).toBe(true);
    expect(s.player.y).toBeCloseTo(0.9, 1);
    expect(s.egg.y).toBeCloseTo(0.35, 1);
    expect(s.checkpoint).toBe(0);
    expect(s.goal).toBe(false);
  });

  it("jumps higher than one staircase step", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 30);
    let peak = 0;
    world.step({ ...NO_INPUT, jump: true });
    for (let i = 0; i < 60; i++) {
      world.step(NO_INPUT);
      peak = Math.max(peak, world.snapshot().player.y);
    }
    expect(peak - 0.9).toBeGreaterThan(1.2);
  });

  it("walls keep the player inside the map", async () => {
    world = await createWorld();
    run(world, { ...NO_INPUT, x: 1 }, 600);
    expect(world.snapshot().player.x).toBeLessThan(12);
  });

  it("only picks up the egg within reach", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 30);
    world.step({ ...NO_INPUT, grab: true }); // spawn is 4 m from the egg
    expect(world.snapshot().egg.held).toBe(false);

    expect(walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3)).toBe(true);
    world.step({ ...NO_INPUT, grab: true });
    run(world, NO_INPUT, 2);
    const s = world.snapshot();
    expect(s.egg.held).toBe(true);
    expect(s.egg.y).toBeGreaterThan(s.player.y + 1);
  });

  it("a player can carry the egg up the staircase onto the tower", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 30);
    expect(walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3)).toBe(true);
    world.step({ ...NO_INPUT, grab: true });

    // Climb: keep walking towards the tower centre with jump held.
    expect(walkTo(world, 0, -9, 0.4, true)).toBe(true);
    run(world, NO_INPUT, 60);
    expect(world.snapshot().player.y).toBeGreaterThan(4.5);
    expect(world.snapshot().goal).toBe(false); // still holding it

    // Face away from the edge (towards -z) and put it down.
    world.step({ x: 0, z: -0.2, jump: false, grab: true });
    run(world, NO_INPUT, 120);
    const s = world.snapshot();
    expect(s.egg.held).toBe(false);
    expect(s.checkpoint).toBe(3);
    expect(s.goal).toBe(true);
  });

  it("does not drop the egg off the tower when facing the edge", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step({ ...NO_INPUT, grab: true });
    walkTo(world, 0, -9, 0.4, true);
    run(world, NO_INPUT, 60); // land first
    // Walk to the far edge, then put down while still facing off the tower.
    for (let i = 0; i < 60 && world.snapshot().player.z > -10.1; i++) world.step({ ...NO_INPUT, z: -1 });
    expect(world.snapshot().player.y).toBeGreaterThan(4.5); // still on the tower
    world.step({ ...NO_INPUT, z: -0.2, grab: true });
    run(world, NO_INPUT, 120);
    expect(world.snapshot().goal).toBe(true);
  });

  it("keeps holding the egg when there is no floor in reach (mid-air)", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step({ ...NO_INPUT, grab: true });
    world.step({ ...NO_INPUT, jump: true });
    run(world, NO_INPUT, 15); // near the top of the jump
    world.step({ ...NO_INPUT, grab: true });
    expect(world.snapshot().egg.held).toBe(true);
  });

  it("does not count the goal while the egg is on the ground", async () => {
    world = await createWorld();
    run(world, NO_INPUT, 300);
    expect(world.snapshot().goal).toBe(false);
  });
});
