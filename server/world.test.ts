import { afterEach, describe, expect, it } from "vitest";
import { FIELD_HALF, MAP } from "../shared/map";
import { LIMITS } from "../shared/limits";
import { makeLaw } from "../shared/law";
import { NO_INPUT, STEP_SECONDS, createWorld } from "./world";
import type { Input, World, WorldOptions } from "./world";

let world: World;
afterEach(() => world?.free());

const make = async (opts?: WorldOptions) => (world = await createWorld(opts));
const me = (w: World) => w.snapshot().players[0];
const run = (w: World, input: Input, steps: number) => {
  for (let i = 0; i < steps; i++) w.step([input]);
};
const seconds = (s: number) => Math.round(s / STEP_SECONDS);
// Map landmarks, so the scripts follow the map if it changes.
const STEP1 = MAP.boxes.find((b) => b.id === "step-1")!;
const TOWER = MAP.boxes.find((b) => b.kind === "tower")!;
const FRONT_Z = STEP1.center[2] + STEP1.half[2] + 1.5; // open floor just in front of the stairs
const TOWER_Z = TOWER.center[2];
/** True if the egg is resting at one of the new-egg spawns. */
const atSpawn = (e: { x: number; z: number }) => MAP.eggSpawns.some(([x, , z]) => Math.hypot(e.x - x, e.z - z) < 0.6);

/** Walks player 0 straight at (x, z), holding jump if asked, until within `near` metres. */
function walkTo(w: World, x: number, z: number, near: number, jump = false, maxSteps = 1200) {
  for (let i = 0; i < maxSteps; i++) {
    const p = me(w);
    const dx = x - p.x;
    const dz = z - p.z;
    if (Math.hypot(dx, dz) < near) return true;
    w.step([{ x: dx, z: dz, jump, grab: false }]);
  }
  return false;
}

/** The full scripted delivery: fetch the egg, climb, put it down on the tower. */
function deliverEgg(w: World, maxClimbSteps = 1200) {
  run(w, NO_INPUT, 30);
  const egg = w.snapshot().egg;
  walkTo(w, egg.x, egg.z, 1.3);
  w.step([{ ...NO_INPUT, grab: true }]);
  // Round to the front of the stairs first: from a spawn behind the tower a straight line hits its side.
  walkTo(w, egg.x, FRONT_Z, 0.5);
  walkTo(w, 0, FRONT_Z, 0.5);
  walkTo(w, 0, TOWER_Z, 0.4, true, maxClimbSteps);
  run(w, NO_INPUT, 60);
  w.step([{ x: 0, z: -0.2, jump: false, grab: true }]);
  run(w, NO_INPUT, 120);
}

describe("world", () => {
  it("spawns the player on the ground and lets the egg settle", async () => {
    await make();
    run(world, NO_INPUT, 60);
    const s = world.snapshot();
    expect(s.players[0].grounded).toBe(true);
    expect(s.players[0].y).toBeCloseTo(0.9, 1);
    expect(s.egg.y).toBeCloseTo(0.35, 1);
    expect(s.checkpoint).toBe(0);
    expect(s.score).toBe(0);
  });

  it("jumps higher than one staircase step", async () => {
    await make();
    run(world, NO_INPUT, 30);
    let peak = 0;
    world.step([{ ...NO_INPUT, jump: true }]);
    for (let i = 0; i < 60; i++) {
      world.step([NO_INPUT]);
      peak = Math.max(peak, me(world).y);
    }
    expect(peak - 0.9).toBeGreaterThan(1.2);
  });

  it("walls keep the player inside the map", async () => {
    await make();
    run(world, { ...NO_INPUT, x: 1 }, 600);
    expect(me(world).x).toBeLessThan(FIELD_HALF);
  });

  it("only picks up the egg within reach", async () => {
    await make();
    run(world, NO_INPUT, 30);
    world.step([{ ...NO_INPUT, grab: true }]); // spawn is 4 m from the egg
    expect(world.snapshot().egg.held).toBe(false);
    expect(walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3)).toBe(true);
    world.step([{ ...NO_INPUT, grab: true }]);
    run(world, NO_INPUT, 2);
    const s = world.snapshot();
    expect(s.egg.held).toBe(true);
    expect(s.egg.y).toBeGreaterThan(s.players[0].y + 1);
  });

  it("a delivered egg scores, and a fresh egg appears at the spawn", async () => {
    await make();
    deliverEgg(world);
    const s = world.snapshot();
    expect(s.score).toBe(1);
    expect(s.lastScore!.y).toBeGreaterThan(4); // it scored on the tower top
    expect(s.egg.held).toBe(false);
    expect(atSpawn(s.egg)).toBe(true); // the next egg is at one of the spawns
    expect(s.checkpoint).toBe(0); // checkpoints are per egg
  });

  it("scores again with the second egg, which appears somewhere new", async () => {
    await make();
    deliverEgg(world);
    const second = { ...world.snapshot().egg };
    run(world, { ...NO_INPUT, z: 1 }, seconds(2.2)); // back down the stairs
    deliverEgg(world, 3000);
    const s = world.snapshot();
    expect(s.score).toBe(2);
    expect(Math.hypot(s.egg.x - second.x, s.egg.z - second.z)).toBeGreaterThan(1); // never the same spot twice in a row
  });

  it("does not drop the egg off the tower when facing the edge", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    walkTo(world, 0, TOWER_Z, 0.4, true);
    run(world, NO_INPUT, 60); // land first
    for (let i = 0; i < 60 && me(world).z > TOWER_Z - 1.1; i++) world.step([{ ...NO_INPUT, z: -1 }]);
    expect(me(world).y).toBeGreaterThan(4.5);
    world.step([{ ...NO_INPUT, z: -0.2, grab: true }]);
    run(world, NO_INPUT, 120);
    expect(world.snapshot().score).toBe(1);
  });

  it("keeps holding the egg when there is no floor in reach (mid-air)", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    world.step([{ ...NO_INPUT, jump: true }]);
    run(world, NO_INPUT, 15);
    world.step([{ ...NO_INPUT, grab: true }]);
    expect(world.snapshot().egg.held).toBe(true);
  });

  it("does not score while the egg is on the ground", async () => {
    await make();
    run(world, NO_INPUT, 300);
    expect(world.snapshot().score).toBe(0);
  });

  it("spawns several players side by side", async () => {
    await make({ players: 3 });
    run(world, NO_INPUT, 30);
    const xs = world.snapshot().players.map((p) => Math.round(p.x) + 0); // + 0 turns -0 into 0
    expect(xs).toEqual([0, -2, 2]);
  });
});

describe("arena bounds", () => {
  // Found by the bot simulation: from the 4 m tower top a player could jump over the 2 m north wall
  // and fall forever, still holding the egg.
  for (const laws of [[], [makeLaw("touch-green", "float", "all")]]) {
    it(`nobody leaves the arena from the tower top${laws.length ? " (even floating)" : ""}`, async () => {
      await make({ laws });
      run(world, NO_INPUT, 30);
      if (laws.length) {
        // Step on a green tile to start floating (gravity × 0.25 → ~8 m jumps).
        const [gx, gz] = MAP.tiles.find((t) => t.color === "green")!.at;
        walkTo(world, gx, gz, 0.3);
      }
      walkTo(world, 0, FRONT_Z, 0.4);
      walkTo(world, 0, TOWER_Z, 0.4, true);
      // Run off the back of the tower, jumping, for 4 s.
      run(world, { ...NO_INPUT, z: -1, jump: true }, seconds(4));
      const p = me(world);
      expect(p.z).toBeGreaterThan(-FIELD_HALF);
      expect(p.y).toBeGreaterThan(0);
    });
  }
});

describe("anti-grief", () => {
  it("hot potato: holding the egg without progress makes it slip after 10 s (C1)", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    // Pace sideways (never closer to the tower) — but keep pressing keys so we are not AFK.
    for (let i = 0; i < seconds(LIMITS.hotPotatoSeconds) - 30; i++) world.step([{ ...NO_INPUT, x: i % 120 < 60 ? 1 : -1 }]);
    expect(world.snapshot().egg.held).toBe(true);
    for (let i = 0; i < 60; i++) world.step([{ ...NO_INPUT, x: 1 }]);
    expect(world.snapshot().egg.held).toBe(false);
  });

  it("hot potato: making progress towards the tower keeps the egg", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    // Creep towards the tower at ~0.25 m/s for 12 s (more than the hot-potato time) without reaching step 1.
    const z0 = me(world).z;
    for (let i = 0; i < seconds(12); i++) world.step([{ ...NO_INPUT, z: i % 20 === 0 ? -1 : 0 }]);
    expect(z0 - me(world).z).toBeGreaterThan(2); // really moved closer the whole time
    expect(me(world).z).toBeGreaterThan(FRONT_Z - 1); // and never got stuck against the step
    expect(world.snapshot().egg.held).toBe(true);
  });

  it("an egg lost outside the arena returns to its spawn after 5 s (C2/C3)", async () => {
    await make({ eggAt: [0, 0.5, FIELD_HALF + 1.5] }); // past the south wall: it falls off the world
    run(world, NO_INPUT, seconds(LIMITS.eggReturnSeconds) + 60);
    const e = world.snapshot().egg;
    expect(atSpawn(e)).toBe(true);
    expect(e.y).toBeGreaterThan(0);
  });

  it("putting the egg down facing a wall never places it inside the wall (C3)", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    run(world, { ...NO_INPUT, x: 1 }, 240); // press into the east wall
    world.step([{ ...NO_INPUT, x: 1, grab: true }]);
    run(world, NO_INPUT, 120);
    const e = world.snapshot().egg;
    expect(Math.abs(e.x)).toBeLessThan(FIELD_HALF);
    expect(e.y).toBeGreaterThan(0);
  });

  it("AFK: 30 s without input turns a player into a ghost others walk through (C4)", async () => {
    await make({ players: 2 });
    for (let i = 0; i < seconds(LIMITS.afkSeconds) + 5; i++) world.step([{ ...NO_INPUT, jump: i % 90 === 0 }, NO_INPUT]);
    const [me0, ghost] = world.snapshot().players;
    expect([me0.afk, ghost.afk]).toEqual([false, true]);
    // Walk straight through the ghost's spot.
    for (let i = 0; i < 120; i++) world.step([{ ...NO_INPUT, x: 1 }, NO_INPUT]);
    expect(me(world).x).toBeGreaterThan(ghost.x + 1);
  });

  it("AFK: laws skip a ghost, and any input brings the player back", async () => {
    await make({ players: 2, laws: [makeLaw("touch-red", "slow", "all")] });
    for (let i = 0; i < seconds(LIMITS.afkSeconds) + 5; i++) world.step([{ ...NO_INPUT, jump: i % 90 === 0 }, NO_INPUT]);
    const [tx, tz] = MAP.tiles.find((t) => t.color === "red")!.at;
    for (let i = 0; i < 600 && !me(world).glyphs.length; i++) {
      const p = me(world);
      world.step([{ x: tx - p.x, z: tz - p.z, jump: false, grab: false }, NO_INPUT]);
    }
    const [p0, p1] = world.snapshot().players;
    expect(p0.glyphs).toEqual(["speed"]);
    expect(p1.glyphs).toEqual([]); // the ghost was not hit
    world.step([NO_INPUT, { ...NO_INPUT, x: 1 }]);
    expect(world.snapshot().players[1].afk).toBe(false);
  });

  it("AFK: a ghost holding the egg drops it", async () => {
    await make();
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    // Hot potato would also drop it at 10 s, so this checks the state, not the timing.
    run(world, NO_INPUT, seconds(LIMITS.afkSeconds) + 5);
    expect(world.snapshot().egg.held).toBe(false);
    expect(me(world).afk).toBe(true);
  });
});

describe("laws in the world", () => {
  it("jump → shrink: the player gets smaller and keeps their feet on the floor", async () => {
    await make({ laws: [makeLaw("jump", "shrink", "self")] });
    run(world, NO_INPUT, 30);
    world.step([{ ...NO_INPUT, jump: true }]);
    run(world, NO_INPUT, 60);
    const p = me(world);
    expect(p.size).toBe(0.6);
    expect(p.glyphs).toEqual(["size"]);
    expect(p.y - 0.9 * p.size).toBeCloseTo(0, 1); // feet still at floor level
    run(world, NO_INPUT, seconds(5));
    expect(me(world).size).toBe(1);
  });

  it("hold-egg → sleep: sleeping drops the egg and ignores input (A1)", async () => {
    await make({ laws: [makeLaw("hold-egg", "sleep", "self")] });
    run(world, NO_INPUT, 30);
    walkTo(world, MAP.eggSpawn[0], MAP.eggSpawn[2], 1.3);
    world.step([{ ...NO_INPUT, grab: true }]);
    expect(world.snapshot().egg.held).toBe(false);
    expect(me(world).asleep).toBe(true);
    const z0 = me(world).z;
    run(world, { ...NO_INPUT, z: -1 }, seconds(1));
    expect(me(world).z).toBeCloseTo(z0, 1);
    run(world, NO_INPUT, seconds(1.5));
    expect(me(world).asleep).toBe(false);
  });

  it("touch-red → reverse: walking forward moves the player backwards", async () => {
    await make({ laws: [makeLaw("touch-red", "reverse", "self")] });
    run(world, NO_INPUT, 30);
    const [tx, tz] = MAP.tiles.find((t) => t.color === "red")!.at;
    // Stop the moment it fires: once reversed, walking "towards" the tile moves away from it.
    for (let i = 0; i < 600 && !me(world).glyphs.length; i++) {
      const p = me(world);
      world.step([{ x: tx - p.x, z: tz - p.z, jump: false, grab: false }]);
    }
    expect(me(world).glyphs).toEqual(["control"]);
    const z0 = me(world).z;
    run(world, { ...NO_INPUT, z: -1 }, 30);
    expect(me(world).z).toBeGreaterThan(z0 + 1);
  });

  it("every-20s fires on the timer", async () => {
    await make({ laws: [makeLaw("every-20s", "fast", "all")] });
    run(world, NO_INPUT, seconds(LIMITS.timerSeconds) - 2);
    expect(me(world).glyphs).toEqual([]);
    run(world, NO_INPUT, 3);
    expect(me(world).glyphs).toEqual(["speed"]);
  });

  it("near-other → slow on the nearest: walking up to someone slows them", async () => {
    await make({ players: 2, laws: [makeLaw("near-other", "slow", "nearest")] });
    run(world, NO_INPUT, 30);
    const other = world.snapshot().players[1];
    for (let i = 0; i < 300 && !world.snapshot().players[1].glyphs.length; i++) {
      const p = me(world);
      world.step([{ x: other.x - p.x, z: other.z - p.z, jump: false, grab: false }, NO_INPUT]);
    }
    expect(world.snapshot().players[1].glyphs).toEqual(["speed"]);
  });

  it("stand-still → teleport: lands 3 m away inside the arena", async () => {
    await make({ laws: [makeLaw("stand-still", "teleport", "self")] });
    run(world, NO_INPUT, 30);
    const before = me(world);
    run(world, NO_INPUT, seconds(LIMITS.stillSeconds) + 5);
    const after = me(world);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeCloseTo(LIMITS.teleportMetres, 0);
    expect(Math.abs(after.x)).toBeLessThan(FIELD_HALF - 0.5);
    expect(Math.abs(after.z)).toBeLessThan(FIELD_HALF - 0.5);
  });

  it("grows in the open, feet staying on the floor", async () => {
    await make({ laws: [makeLaw("stand-still", "grow", "self")] });
    run(world, NO_INPUT, seconds(LIMITS.stillSeconds) + 30);
    const p = me(world);
    expect(p.size).toBe(1.5);
    expect(p.y - 0.9 * p.size).toBeCloseTo(0, 1);
  });

  it("refuses to grow when pressed against a wall (A8)", async () => {
    await make({ laws: [makeLaw("stand-still", "grow", "self")] });
    run(world, NO_INPUT, 30);
    run(world, { ...NO_INPUT, z: -1 }, seconds(3.5)); // walk into the front face of step 1 and lean on it
    expect(me(world).z).toBeLessThan(FRONT_Z - 0.5);
    run(world, NO_INPUT, seconds(LIMITS.stillSeconds) + 30);
    expect(me(world).size).toBe(1); // a 1.5× capsule would poke into the step
  });

  it("four laws at once: the egg can still be delivered (game never stalls)", async () => {
    await make({
      laws: [
        makeLaw("jump", "shrink", "self"),
        makeLaw("touch-green", "float", "all"),
        makeLaw("hold-egg", "fast", "self"),
        makeLaw("every-20s", "slow", "all"),
      ],
    });
    deliverEgg(world, 3000);
    expect(world.snapshot().score).toBe(1);
  });
});

describe("challenge rules", () => {
  it("fragile egg: a long fall cracks it and a new egg spawns", async () => {
    await make({ eggAt: [6, 4, 6] }); // ≈ 3.6 m drop onto the floor
    run(world, NO_INPUT, 90);
    const s = world.snapshot();
    expect(s.cracks).toBe(1);
    expect(s.lastCrack!.x).toBeCloseTo(6, 0);
    expect(atSpawn(s.egg)).toBe(true);
  });

  it("fragile egg: a short fall does not crack it", async () => {
    await make({ eggAt: [6, 2, 6] }); // ≈ 1.6 m
    run(world, NO_INPUT, 90);
    expect(world.snapshot().cracks).toBe(0);
    expect(world.snapshot().egg.x).toBeCloseTo(6, 0);
  });

  it("throw: the egg flies forward and survives landing on flat ground", async () => {
    await make({ eggAt: [0, 0.4, 7] });
    run(world, NO_INPUT, 30);
    world.step([{ ...NO_INPUT, grab: true }]);
    expect(world.snapshot().egg.holder).toBe(0);
    world.step([{ ...NO_INPUT, throw: true }]); // facing -z by default
    expect(world.snapshot().egg.held).toBe(false);
    run(world, NO_INPUT, 120);
    const s = world.snapshot();
    expect(s.cracks).toBe(0);
    expect(s.egg.z).toBeLessThan(8 - 3); // landed well ahead of the thrower
  });

  it("catch: a teammate in the egg's path catches it, and both count as carriers", async () => {
    await make({ players: 2, eggAt: [0.8, 0.4, 8] }); // player 0 at x 0, player 1 at x -2
    const both = (a: Input, n = 1) => {
      for (let i = 0; i < n; i++) world.step([a, NO_INPUT]);
    };
    both(NO_INPUT, 30);
    both({ ...NO_INPUT, grab: true });
    both({ ...NO_INPUT, x: 1 }, 12); // step right a little …
    both({ ...NO_INPUT, x: -0.02 }); // … and turn to face player 1
    const gap = world.snapshot().players[0].x - world.snapshot().players[1].x;
    expect(gap).toBeGreaterThan(2.6);
    both({ ...NO_INPUT, throw: true });
    both(NO_INPUT, 60);
    const s = world.snapshot();
    expect(s.egg.holder).toBe(1);
    expect(s.carriers).toBe(2);
  });

  it("relay: an egg carried by two players scores 2 points, a solo egg 1", async () => {
    await make({ players: 2 });
    // Player 1 picks the egg up at the spawn and puts it down, then steps aside.
    const as1 = (input: Input) => world.step([NO_INPUT, input]);
    for (let i = 0; i < 600; i++) {
      const p = world.snapshot().players[1];
      const dx = MAP.eggSpawn[0] - p.x;
      const dz = MAP.eggSpawn[2] - p.z;
      if (Math.hypot(dx, dz) < 1.3) break;
      as1({ x: dx, z: dz, jump: false, grab: false });
    }
    as1({ ...NO_INPUT, grab: true });
    as1({ ...NO_INPUT, grab: true });
    for (let i = 0; i < 60; i++) as1({ ...NO_INPUT, x: -1 });
    expect(world.snapshot().carriers).toBe(1);

    deliverEgg(world, 3000);
    let s = world.snapshot();
    expect(s.score).toBe(1);
    expect(s.lastPoints).toBe(LIMITS.relayPoints);
    expect(s.points).toBe(LIMITS.relayPoints);

    deliverEgg(world, 3000); // player 0 alone this time
    s = world.snapshot();
    expect(s.score).toBe(2);
    expect(s.lastPoints).toBe(1);
    expect(s.points).toBe(LIMITS.relayPoints + 1);
  });

  it("storm: calm until the last minute, then wind pushes players and flips direction", async () => {
    await make();
    const hop: Input = { ...NO_INPUT, jump: true }; // input, so the player never goes AFK
    run(world, hop, seconds(LIMITS.roundSeconds - LIMITS.stormSeconds) - 2);
    expect(world.snapshot().wind).toBe(0);
    run(world, hop, 4);
    expect(world.snapshot().wind).toBe(LIMITS.windSpeed);
    const x0 = me(world).x;
    run(world, hop, seconds(2));
    expect(me(world).x - x0).toBeGreaterThan(2); // ≈ 1.5 m/s for 2 s
    run(world, hop, seconds(LIMITS.windFlipSeconds));
    expect(world.snapshot().wind).toBe(-LIMITS.windSpeed);
  });
});
