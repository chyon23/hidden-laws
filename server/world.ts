import RAPIER from "@dimforge/rapier3d-compat";
import { MAP, isOver, topOf } from "../shared/map";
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
const MOVE_SPEED = 5;
const JUMP_SPEED = 8; // peak ≈ 1.6 m, enough for the 1 m staircase steps
const CAPSULE_HALF = 0.5;
const CAPSULE_RADIUS = 0.4;
const CENTRE_TO_FEET = CAPSULE_HALF + CAPSULE_RADIUS; // 0.9 at size 1
const EGG_RADIUS = 0.35;
const GRAB_REACH = 1.8;
const CARRY_HEIGHT = 1.2; // egg rides just above the head while held
const SETTLED_SPEED = 0.5;
const DROP_DISTANCE = 0.8; // just past the capsule, so a player near an edge doesn't drop it off
const ARENA_LIMIT = 11; // teleports land inside the boundary lines
const SPAWN_SPREAD = [0, -2, 2, -4, 4, -6, 6, -8];

export interface Input {
  /** Desired direction on the ground, each -1..1. */
  x: number;
  z: number;
  jump: boolean;
  /** True for one step to pick up or put down the egg. */
  grab: boolean;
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
}

export interface Snapshot {
  players: PlayerSnapshot[];
  egg: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; held: boolean; holder: number };
  /** Highest checkpoint the egg has reached, 0–3. */
  checkpoint: number;
  goal: boolean;
  time: number;
}

export interface WorldOptions {
  players?: number;
  laws?: Law[];
  /** Author of each law; -1 for the ghost law. */
  authors?: number[];
  seed?: number;
}

let rapierReady: Promise<void> | undefined;

export async function createWorld({ players: count = 1, laws = [], authors, seed = 1 }: WorldOptions = {}) {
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
    };
  });
  const playerHandles = new Set(players.map((p) => p.collider.handle));

  const eggBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(...MAP.eggSpawn)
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

  let holder = -1;
  let checkpoint = 0;
  let goal = false;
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

  const floorBelow = (at: { x: number; y: number; z: number }, reach: number) =>
    !!world.castRay(new RAPIER.Ray(at, { x: 0, y: -1, z: 0 }), reach, true, undefined, undefined, undefined, undefined, solidOnly);

  /** World veto for effects that need room (A8). Teleport also picks its landing spot here. */
  function canApply(i: number, effect: string) {
    const p = players[i];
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
      if (floorBelow(spot, 1.6)) return spot; // floor no lower than the feet (+ a small step down)
    }
    return null;
  }

  function release(at: { x: number; y: number; z: number }) {
    holder = -1;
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

  function step(inputs: Input[]) {
    steps++;
    const now = steps * STEP_SECONDS;
    const events: TriggerEvent[] = [];
    const next: { x: number; y: number; z: number }[] = [];

    players.forEach((p, i) => {
      const m = engine.mods(i);
      resize(i, m.size);
      const c = p.body.translation();

      let { x, z, jump, grab } = inputs[i] ?? NO_INPUT;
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
      const desired = { x: x * speed * STEP_SECONDS, y: p.vy * STEP_SECONDS, z: z * speed * STEP_SECONDS };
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

      // Pick up / put down
      if (grab) {
        if (holder === i) {
          const spot = putDownSpot(i, n);
          if (spot) release(spot);
        } else if (holder < 0) {
          const e = eggBody.translation();
          if (Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) < GRAB_REACH) {
            holder = i;
            eggBody.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
            events.push({ trigger: "hold-egg", player: i });
          }
        }
      }
    });
    if (holder >= 0) {
      const h = next[holder];
      eggBody.setNextKinematicTranslation({ x: h.x, y: h.y + CARRY_HEIGHT * players[holder].size, z: h.z });
    }

    world.step();

    // Tiles and closeness, measured after moving.
    players.forEach((p, i) => {
      const c = next[i];
      const feet = c.y - CENTRE_TO_FEET * p.size;
      const tile = feet < 0.25 ? MAP.tiles.find((t) => Math.hypot(c.x - t.at[0], c.z - t.at[1]) < t.radius)?.color ?? null : null;
      if (tile && tile !== p.tile) events.push({ trigger: `touch-${tile}`, player: i });
      p.tile = tile;
      const near = next.some((o, j) => j !== i && Math.hypot(o.x - c.x, o.z - c.z) < LIMITS.nearDistance && Math.abs(o.y - c.y) < 1.5);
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

    // Progress: highest checkpoint the egg has been above; goal once it rests on the tower top.
    const e = eggBody.translation();
    for (const b of checkpoints) {
      if (b.checkpoint! > checkpoint && isOver(b, e.x, e.z) && e.y > topOf(b)) checkpoint = b.checkpoint!;
    }
    const v = eggBody.linvel();
    if (holder < 0 && isOver(tower, e.x, e.z) && e.y > topOf(tower) && Math.hypot(v.x, v.y, v.z) < SETTLED_SPEED) {
      goal = true;
      checkpoint = 3;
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
        };
      }),
      egg: { x: e.x, y: e.y, z: e.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, held: holder >= 0, holder },
      checkpoint,
      goal,
      time: steps * STEP_SECONDS,
    };
  }

  return { step, snapshot, engine, free: () => world.free() };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
