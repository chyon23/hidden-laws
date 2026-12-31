import RAPIER from "@dimforge/rapier3d-compat";
import { FIELD_HALF, MAP, isOver, topOf } from "../shared/map";
import { LIMITS } from "../shared/limits";
import { seeded } from "../shared/random";
import type { Law } from "../shared/law";
import type { Glyph } from "../shared/cards";
import { createLawEngine } from "./lawEngine";
import type { TriggerEvent } from "./lawEngine";

// Physics world for one room. No DOM here: it runs on the server (phase 7), in the bot simulator,
// and for now inside the client too. It detects trigger events, feeds the law engine, and applies
// the engine's modifiers to each player's movement.

export const STEP_SECONDS = 1 / 60;
const GRAVITY = 20;
export const MOVE_SPEED = 5;
const JUMP_SPEED = 8; // peak ≈ 1.6 m, enough for the 1 m staircase steps
const CAPSULE_HALF = 0.5;
const CAPSULE_RADIUS = 0.4;
const CENTRE_TO_FEET = CAPSULE_HALF + CAPSULE_RADIUS; // 0.9 at size 1
const EGG_RADIUS = 0.35;
const GRAB_REACH = 1.8;
const CARRY_HEIGHT = 1.2; // egg rides just above the head while held
const SETTLED_SPEED = 0.5;
const DROP_DISTANCE = 0.8; // just past the capsule, so a player near an edge doesn't drop it off
const ARENA_LIMIT = FIELD_HALF - 1; // teleports land inside the boundary lines
const SPAWN_SPREAD = [0, -2, 2, -4, 4, -6, 6, -8];

export interface Input {
  /** Desired direction on the ground, each -1..1. */
  x: number;
  z: number;
  jump: boolean;
  /** True for one step to pick up or put down the egg. */
  grab: boolean;
  /** True for one step to throw the held egg forward. */
  throw?: boolean;
}

export const NO_INPUT: Input = { x: 0, z: 0, jump: false, grab: false };

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  grounded: boolean;
  /** Direction the player last moved in (not normalised). */
  fx: number;
  fz: number;
  size: number;
  asleep: boolean;
  /** Kinds of effect active right now — what the HUD shows, never which law or whose. */
  glyphs: Glyph[];
  /** Away from keyboard: a ghost others walk through; laws skip them (C4). */
  afk: boolean;
}

export interface Snapshot {
  players: PlayerSnapshot[];
  egg: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; held: boolean; holder: number };
  /** Highest checkpoint the current egg has reached, 0–3. */
  checkpoint: number;
  /** Eggs delivered to the tower top this round. */
  score: number;
  /** Team points: 1 per egg, `relayPoints` for an egg carried by two or more players. */
  points: number;
  /** Points the last delivered egg earned (0 before the first). */
  lastPoints: number;
  /** Where the last delivered egg rested (for the celebration); null before the first. */
  lastScore: { x: number; y: number; z: number } | null;
  /** Eggs that cracked from a fall this round, and where the last one broke. */
  cracks: number;
  lastCrack: { x: number; y: number; z: number } | null;
  /** Players who have carried the current egg (relay bonus when two or more). */
  carriers: number;
  /** Storm wind along x in m/s; 0 when calm. */
  wind: number;
  time: number;
}

export interface WorldOptions {
  players?: number;
  laws?: Law[];
  /** Author of each law; -1 for the ghost law. */
  authors?: number[];
  seed?: number;
  /** Where the egg starts (defaults to the map's egg spawn); for tests and bot scenarios. */
  eggAt?: [number, number, number];
}

let rapierReady: Promise<void> | undefined;

export async function createWorld({ players: count = 1, laws = [], authors, seed = 1, eggAt = MAP.eggSpawn }: WorldOptions = {}) {
  await (rapierReady ??= RAPIER.init());
  const rand = seeded(seed);

  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = STEP_SECONDS;

  for (const b of MAP.boxes) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...b.center));
    world.createCollider(RAPIER.ColliderDesc.cuboid(...b.half), body);
  }

  const players = Array.from({ length: count }, (_, i) => {
    const [sx, sy, sz] = MAP.playerSpawn;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sx + SPAWN_SPREAD[i % SPAWN_SPREAD.length], sy, sz),
    );
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF, CAPSULE_RADIUS), body);
    const controller = world.createCharacterController(0.02);
    controller.enableSnapToGround(0.3);
    controller.setApplyImpulsesToDynamicBodies(true);
    return {
      body,
      collider,
      controller,
      vy: 0,
      grounded: false,
      facing: { x: 0, z: -1 },
      size: 1,
      stillFor: 0,
      stillFired: false,
      tile: null as string | null,
      back: false,
      near: false,
      idleFor: 0,
      afk: false,
    };
  });
  const playerHandles = new Set(players.map((p) => p.collider.handle));

  const eggBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...eggAt)
      .setLinearDamping(0.5)
      .setAngularDamping(2)
      .setCcdEnabled(true),
  );
  const eggCollider = world.createCollider(
    RAPIER.ColliderDesc.ball(EGG_RADIUS).setDensity(0.5).setFriction(1).setRestitution(0.1),
    eggBody,
  );

  const tower = MAP.boxes.find((b) => b.kind === "tower")!;
  const checkpoints = MAP.boxes.filter((b) => b.checkpoint);

  const towerTop = { x: tower.center[0], y: topOf(tower) + EGG_RADIUS, z: tower.center[2] };
  const eggToTower = (e: { x: number; y: number; z: number }) => Math.hypot(e.x - towerTop.x, e.y - towerTop.y, e.z - towerTop.z);
  let holder = -1;
  let heldFor = 0; // seconds since the holder last made progress (hot potato)
  let bestDist = Infinity;
  let eggOutFor = 0;
  let checkpoint = 0;
  let score = 0;
  let points = 0;
  let lastPoints = 0;
  let lastScore: { x: number; y: number; z: number } | null = null;
  let cracks = 0;
  let lastCrack: { x: number; y: number; z: number } | null = null;
  const carriers = new Set<number>();
  let thrower = -1; // who threw the egg in flight, or -1
  let thrownAt = 0;
  let prevEggVy = 0;
  let wind = 0;
  let steps = 0;
  let nextTimer = LIMITS.timerSeconds;
  const teleportTo = new Map<number, { x: number; y: number; z: number }>();

  const ignoreHeldEgg = (c: RAPIER.Collider) => !(holder >= 0 && c.handle === eggCollider.handle);
  const solidOnly = (c: RAPIER.Collider) => c.handle !== eggCollider.handle && !playerHandles.has(c.handle);
  const fixedOnly = (c: RAPIER.Collider) => !!c.parent()?.isFixed();

  /** True if a player capsule of this size would overlap the level at this centre. */
  function blocked(centre: { x: number; y: number; z: number }, size: number) {
    let hit = false;
    world.intersectionsWithShape(
      centre,
      { x: 0, y: 0, z: 0, w: 1 },
      new RAPIER.Capsule(CAPSULE_HALF * size, CAPSULE_RADIUS * size),
      () => ((hit = true), false),
      undefined,
      undefined,
      undefined,
      undefined,
      fixedOnly,
    );
    return hit;
  }

  function eggBlocked(at: { x: number; y: number; z: number }) {
    let hit = false;
    world.intersectionsWithShape(at, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Ball(EGG_RADIUS), () => ((hit = true), false), undefined, undefined, undefined, undefined, fixedOnly);
    return hit;
  }

  const floorBelow = (at: { x: number; y: number; z: number }, reach: number) =>
    !!world.castRay(new RAPIER.Ray(at, { x: 0, y: -1, z: 0 }), reach, true, undefined, undefined, undefined, undefined, solidOnly);

  /** World veto: nothing hits a ghost (C4); effects that need room must have it (A8). Teleport picks its spot here. */
  function canApply(i: number, effect: string) {
    const p = players[i];
    if (p.afk) return false;
    const c = p.body.translation();
    if (effect === "grow") {
      const feet = c.y - CENTRE_TO_FEET * p.size;
      return !blocked({ x: c.x, y: feet + CENTRE_TO_FEET * 1.5 + 0.02, z: c.z }, 1.5);
    }
    if (effect === "teleport") {
      const start = rand() * Math.PI * 2;
      for (let k = 0; k < 8; k++) {
        const a = start + (k * Math.PI) / 4;
        const to = { x: c.x + Math.sin(a) * LIMITS.teleportMetres, y: c.y + 0.05, z: c.z + Math.cos(a) * LIMITS.teleportMetres };
        if (Math.abs(to.x) > ARENA_LIMIT || Math.abs(to.z) > ARENA_LIMIT) continue;
        if (blocked(to, p.size) || !floorBelow(to, CENTRE_TO_FEET * p.size + 1.5)) continue;
        teleportTo.set(i, to);
        return true;
      }
      return false;
    }
    return true;
  }

  const engine = createLawEngine({ laws, players: count, authors, rand, canApply });

  /** In front of the player if there is floor there, else behind; null if neither (keep holding). */
  function putDownSpot(i: number, at: { x: number; y: number; z: number }) {
    const { facing } = players[i];
    const len = Math.hypot(facing.x, facing.z) || 1;
    for (const dir of [1, -1]) {
      const spot = {
        x: at.x + (dir * facing.x * DROP_DISTANCE) / len,
        y: at.y + 0.3,
        z: at.z + (dir * facing.z * DROP_DISTANCE) / len,
      };
      // Floor no lower than the feet (+ a small step down), and not inside a wall or block:
      // an egg placed inside a collider gets pushed out, possibly over the arena wall (C3).
      if (floorBelow(spot, 1.6) && !eggBlocked(spot)) return spot;
    }
    return null;
  }

  function release(at: { x: number; y: number; z: number }) {
    holder = -1;
    thrower = -1;
    prevEggVy = 0;
    eggBody.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    eggBody.setTranslation(at, true);
    eggBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    eggBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  function resize(i: number, size: number) {
    const p = players[i];
    if (Math.abs(size - p.size) < 1e-6) return;
    const c = p.body.translation();
    const feet = c.y - CENTRE_TO_FEET * p.size;
    p.collider.setHalfHeight(CAPSULE_HALF * size);
    p.collider.setRadius(CAPSULE_RADIUS * size);
    p.body.setTranslation({ x: c.x, y: feet + CENTRE_TO_FEET * size + 0.01, z: c.z }, true); // keep the feet planted
    p.size = size;
  }

  /** A random egg spawn, never the same as the last one, so the route changes every egg. */
  let lastSpawn = 0;
  function nextSpawn() {
    const k = (lastSpawn + 1 + Math.floor(rand() * (MAP.eggSpawns.length - 1))) % MAP.eggSpawns.length;
    lastSpawn = k;
    const [x, y, z] = MAP.eggSpawns[k];
    return { x, y, z };
  }

  /** A new egg at a random spawn: the carried-by list and checkpoint start over. */
  function respawnEgg() {
    checkpoint = 0;
    carriers.clear();
    release(nextSpawn());
  }

  function take(i: number, events: TriggerEvent[]) {
    holder = i;
    thrower = -1;
    heldFor = 0;
    bestDist = eggToTower(eggBody.translation());
    carriers.add(i);
    eggBody.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    events.push({ trigger: "hold-egg", player: i });
  }

  function step(inputs: Input[]) {
    steps++;
    const now = steps * STEP_SECONDS;
    const events: TriggerEvent[] = [];
    const next: { x: number; y: number; z: number }[] = [];
    // Storm: the last minute blows along x, flipping direction every few seconds.
    const stormFor = now - (LIMITS.roundSeconds - LIMITS.stormSeconds);
    wind = stormFor < 0 ? 0 : (Math.floor(stormFor / LIMITS.windFlipSeconds) % 2 ? -1 : 1) * LIMITS.windSpeed;

    players.forEach((p, i) => {
      const input = inputs[i] ?? NO_INPUT;
      // AFK (C4): no input for a while turns the player into a ghost; any input brings them back.
      const active = input.x !== 0 || input.z !== 0 || input.jump || input.grab;
      p.idleFor = active ? 0 : p.idleFor + STEP_SECONDS;
      if (active && p.afk) {
        p.afk = false;
        p.collider.setEnabled(true);
      } else if (!p.afk && p.idleFor >= LIMITS.afkSeconds) {
        p.afk = true;
        p.collider.setEnabled(false); // others walk through a ghost
        if (holder === i) {
          const c = p.body.translation();
          release({ x: c.x, y: c.y + CARRY_HEIGHT * p.size, z: c.z });
        }
      }
      if (p.afk) {
        const c = p.body.translation();
        p.body.setNextKinematicTranslation(c);
        next.push({ x: c.x, y: c.y, z: c.z });
        return;
      }

      const m = engine.mods(i);
      resize(i, m.size);
      const c = p.body.translation();

      let { x, z, jump, grab } = input;
      if (m.asleep) (x = 0), (z = 0), (jump = false), (grab = false);
      if (m.reverse) (x = -x), (z = -z);
      const len = Math.hypot(x, z);
      if (len > 1) (x /= len), (z /= len);
      if (len > 0.01) p.facing = { x, z };

      p.vy -= GRAVITY * m.gravity * STEP_SECONDS;
      if (p.grounded && (jump || m.bounce)) {
        p.vy = JUMP_SPEED * m.jump;
        events.push({ trigger: "jump", player: i });
      }
      const speed = MOVE_SPEED * m.speed;
      const desired = { x: (x * speed + wind) * STEP_SECONDS, y: p.vy * STEP_SECONDS, z: z * speed * STEP_SECONDS };
      p.controller.computeColliderMovement(p.collider, desired, undefined, undefined, ignoreHeldEgg);
      const mv = p.controller.computedMovement();
      p.grounded = p.controller.computedGrounded();
      if (p.grounded && p.vy < 0) p.vy = 0;
      if (p.vy > 0 && mv.y < desired.y - 1e-4) p.vy = 0; // bumped a ceiling
      const n = { x: c.x + mv.x, y: c.y + mv.y, z: c.z + mv.z };
      p.body.setNextKinematicTranslation(n);
      next.push(n);

      // Stand still for 3 s (fires once per stillness).
      if (Math.hypot(mv.x, mv.z) / STEP_SECONDS < 0.3) p.stillFor += STEP_SECONDS;
      else (p.stillFor = 0), (p.stillFired = false);
      if (p.stillFor >= LIMITS.stillSeconds && !p.stillFired) {
        p.stillFired = true;
        events.push({ trigger: "stand-still", player: i });
      }
      // Walking backwards = towards +z, the camera side of the arena.
      const back = z > 0.5;
      if (back && !p.back) events.push({ trigger: "walk-back", player: i });
      p.back = back;

      // Pick up / put down / throw
      if (holder === i && input.throw && !m.asleep) {
        const f = p.facing;
        const fl = Math.hypot(f.x, f.z) || 1;
        // Start just in front of the head so the egg clears the thrower's own capsule.
        const from = { x: n.x + (f.x / fl) * 0.6, y: n.y + CARRY_HEIGHT * p.size, z: n.z + (f.z / fl) * 0.6 };
        if (!eggBlocked(from)) {
          release(from);
          eggBody.setLinvel({ x: (f.x / fl) * LIMITS.throwSpeed, y: LIMITS.throwUp, z: (f.z / fl) * LIMITS.throwSpeed }, true);
          thrower = i;
          thrownAt = now;
        }
      } else if (grab) {
        if (holder === i) {
          const spot = putDownSpot(i, n);
          if (spot) release(spot);
        } else if (holder < 0) {
          const e = eggBody.translation();
          if (Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) < GRAB_REACH) take(i, events);
        }
      }
    });
    if (holder >= 0) {
      const h = next[holder];
      const carried = { x: h.x, y: h.y + CARRY_HEIGHT * players[holder].size, z: h.z };
      eggBody.setNextKinematicTranslation(carried);
      // Hot potato (C1): holding without bringing the egg closer to the tower top makes it slip.
      const d = eggToTower(carried);
      if (d <= bestDist - LIMITS.hotPotatoMetres) (bestDist = d), (heldFor = 0);
      else heldFor += STEP_SECONDS;
      if (heldFor >= LIMITS.hotPotatoSeconds) {
        const spot = putDownSpot(holder, h); // mid-air: try again next step
        if (spot) release(spot);
      }
    }

    // The storm pushes a loose egg too (same acceleration as the wind speed, per second).
    if (holder < 0 && wind) eggBody.applyImpulse({ x: eggBody.mass() * wind * STEP_SECONDS, y: 0, z: 0 }, true);

    world.step();

    // Catch: a thrown egg flying past someone's hands is theirs (not the thrower's, for a moment).
    if (holder < 0 && thrower >= 0) {
      const e = eggBody.translation();
      const v = eggBody.linvel();
      const catcher = players.findIndex(
        (p, j) =>
          !p.afk &&
          !engine.mods(j).asleep &&
          (j !== thrower || now - thrownAt > 0.4) &&
          Math.hypot(e.x - next[j].x, e.y - (next[j].y + CARRY_HEIGHT * p.size), e.z - next[j].z) < LIMITS.catchReach,
      );
      if (catcher >= 0) take(catcher, events);
      else if (Math.hypot(v.x, v.y, v.z) < SETTLED_SPEED || now - thrownAt > 3) thrower = -1; // landed: a normal egg again
    }

    // Fragile egg: a loose egg that was falling fast and just stopped has hit something hard.
    if (holder < 0) {
      const vy = eggBody.linvel().y;
      if (prevEggVy < -LIMITS.crackSpeed && vy > prevEggVy * 0.5) {
        const e = eggBody.translation();
        cracks++;
        lastCrack = { x: e.x, y: e.y, z: e.z };
        respawnEgg();
      } else prevEggVy = vy;
    } else prevEggVy = 0;

    // Tiles and closeness, measured after moving.
    players.forEach((p, i) => {
      const c = next[i];
      const feet = c.y - CENTRE_TO_FEET * p.size;
      const tile = feet < 0.25 ? MAP.tiles.find((t) => Math.hypot(c.x - t.at[0], c.z - t.at[1]) < t.radius)?.color ?? null : null;
      if (tile && tile !== p.tile) events.push({ trigger: `touch-${tile}`, player: i });
      p.tile = tile;
      if (p.afk) return;
      const near = next.some((o, j) => j !== i && !players[j].afk && Math.hypot(o.x - c.x, o.z - c.z) < LIMITS.nearDistance && Math.abs(o.y - c.y) < 1.5);
      if (near && !p.near) events.push({ trigger: "near-other", player: i });
      p.near = near;
    });
    if (now >= nextTimer) {
      nextTimer += LIMITS.timerSeconds;
      events.push({ trigger: "every-20s" });
    }

    // Laws: expire, then fire this step's events.
    engine.tick(now);
    const pos = next.map(({ x, z }) => ({ x, z }));
    for (const ev of events) {
      for (const a of engine.fire(ev, now, pos)) {
        if (a.effect === "sleep" && holder === a.player) {
          const h = next[a.player];
          release({ x: h.x, y: h.y + CARRY_HEIGHT * players[a.player].size, z: h.z }); // A1: sleeping drops the egg
        }
        if (a.effect === "teleport") {
          const to = teleportTo.get(a.player);
          if (to) players[a.player].body.setTranslation(to, true);
        }
      }
    }

    // Egg return (C2/C3): outside the walls or under the floor for a while → back at a spawn.
    const e = eggBody.translation();
    const lost = holder < 0 && (Math.abs(e.x) > FIELD_HALF + 0.3 || Math.abs(e.z) > FIELD_HALF + 0.3 || e.y < -1);
    eggOutFor = lost ? eggOutFor + STEP_SECONDS : 0;
    if (eggOutFor >= LIMITS.eggReturnSeconds) {
      eggOutFor = 0;
      release(nextSpawn()); // checkpoint and carriers stay: it is the same egg, returned
    }

    // Progress: highest checkpoint this egg has been above. An egg resting on the tower top scores,
    // and a new egg appears at the spawn, so laws keep mattering for the whole round.
    for (const b of checkpoints) {
      if (b.checkpoint! > checkpoint && isOver(b, e.x, e.z) && e.y > topOf(b)) checkpoint = b.checkpoint!;
    }
    const v = eggBody.linvel();
    if (holder < 0 && isOver(tower, e.x, e.z) && e.y > topOf(tower) && Math.hypot(v.x, v.y, v.z) < SETTLED_SPEED) {
      score++;
      lastPoints = carriers.size >= 2 ? LIMITS.relayPoints : 1;
      points += lastPoints;
      lastScore = { x: e.x, y: e.y, z: e.z };
      respawnEgg();
    }
  }

  function snapshot(): Snapshot {
    const e = eggBody.translation();
    const q = eggBody.rotation();
    return {
      players: players.map((p, i) => {
        const c = p.body.translation();
        return {
          x: c.x,
          y: c.y,
          z: c.z,
          grounded: p.grounded,
          fx: p.facing.x,
          fz: p.facing.z,
          size: p.size,
          asleep: engine.mods(i).asleep,
          glyphs: engine.glyphs(i),
          afk: p.afk,
        };
      }),
      egg: { x: e.x, y: e.y, z: e.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, held: holder >= 0, holder },
      checkpoint,
      score,
      points,
      lastPoints,
      lastScore,
      cracks,
      lastCrack,
      carriers: carriers.size,
      wind,
      time: steps * STEP_SECONDS,
    };
  }

  return { step, snapshot, engine, free: () => world.free() };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
