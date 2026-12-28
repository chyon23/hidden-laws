import RAPIER from "@dimforge/rapier3d-compat";
import { MAP, isOver, topOf } from "../shared/map";

// Physics world for one room. No DOM here: it runs on the server (phase 7), in the bot simulator,
// and for now inside the client too.

export const STEP_SECONDS = 1 / 60;
const GRAVITY = 20;
const MOVE_SPEED = 5;
const JUMP_SPEED = 8; // peak ≈ 1.6 m, enough for the 1 m staircase steps
const CAPSULE_HALF = 0.5;
const CAPSULE_RADIUS = 0.4;
const EGG_RADIUS = 0.35;
const GRAB_REACH = 1.8;
const CARRY_HEIGHT = 1.2; // egg rides just above the head while held
const SETTLED_SPEED = 0.5;
const DROP_DISTANCE = 0.8; // just past the capsule, so a player near an edge doesn't drop it off

export interface Input {
  /** Desired direction on the ground, each -1..1. */
  x: number;
  z: number;
  jump: boolean;
  /** True for one step to pick up or put down the egg. */
  grab: boolean;
}

export const NO_INPUT: Input = { x: 0, z: 0, jump: false, grab: false };

export interface Snapshot {
  /** fx, fz: the direction the player last moved in (not normalised). */
  player: { x: number; y: number; z: number; grounded: boolean; fx: number; fz: number };
  egg: { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; held: boolean };
  /** Highest checkpoint the egg has reached, 0–3. */
  checkpoint: number;
  goal: boolean;
}

let rapierReady: Promise<void> | undefined;

export async function createWorld() {
  await (rapierReady ??= RAPIER.init());

  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = STEP_SECONDS;

  for (const b of MAP.boxes) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...b.center));
    world.createCollider(RAPIER.ColliderDesc.cuboid(...b.half), body);
  }

  const playerBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...MAP.playerSpawn),
  );
  const playerCollider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF, CAPSULE_RADIUS), playerBody);
  const controller = world.createCharacterController(0.02);
  controller.enableSnapToGround(0.3);
  controller.setApplyImpulsesToDynamicBodies(true);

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

  let vy = 0;
  let grounded = false;
  let facing = { x: 0, z: -1 };
  let held = false;
  let checkpoint = 0;
  let goal = false;
  const ignoreHeldEgg = (c: RAPIER.Collider) => !(held && c.handle === eggCollider.handle);
  const solidOnly = (c: RAPIER.Collider) => c.handle !== eggCollider.handle && c.handle !== playerCollider.handle;

  /** In front of the player if there is floor there, else behind; null if neither (keep holding). */
  function putDownSpot(at: { x: number; y: number; z: number }) {
    const len = Math.hypot(facing.x, facing.z) || 1;
    for (const dir of [1, -1]) {
      const spot = {
        x: at.x + (dir * facing.x * DROP_DISTANCE) / len,
        y: at.y + 0.3,
        z: at.z + (dir * facing.z * DROP_DISTANCE) / len,
      };
      const ray = new RAPIER.Ray(spot, { x: 0, y: -1, z: 0 });
      // floor no lower than the player's feet (+ a small step down)
      const hit = world.castRay(ray, 1.6, true, undefined, undefined, undefined, undefined, solidOnly);
      if (hit) return spot;
    }
    return null;
  }

  function step(input: Input) {
    const p = playerBody.translation();

    // Movement
    let { x, z } = input;
    const len = Math.hypot(x, z);
    if (len > 1) (x /= len), (z /= len);
    if (len > 0.01) facing = { x, z };

    vy -= GRAVITY * STEP_SECONDS;
    if (grounded && input.jump) vy = JUMP_SPEED;
    const desired = { x: x * MOVE_SPEED * STEP_SECONDS, y: vy * STEP_SECONDS, z: z * MOVE_SPEED * STEP_SECONDS };
    controller.computeColliderMovement(playerCollider, desired, undefined, undefined, ignoreHeldEgg);
    const mv = controller.computedMovement();
    grounded = controller.computedGrounded();
    if (grounded && vy < 0) vy = 0;
    if (vy > 0 && mv.y < desired.y - 1e-4) vy = 0; // bumped a ceiling
    const next = { x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z };
    playerBody.setNextKinematicTranslation(next);

    // Pick up / put down
    if (input.grab) {
      if (held) {
        const spot = putDownSpot(next);
        if (spot) {
          held = false;
          eggBody.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
          eggBody.setTranslation(spot, true);
          eggBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
          eggBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
        }
      } else {
        const e = eggBody.translation();
        if (Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < GRAB_REACH) {
          held = true;
          eggBody.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
        }
      }
    }
    if (held) eggBody.setNextKinematicTranslation({ x: next.x, y: next.y + CARRY_HEIGHT, z: next.z });

    world.step();

    // Progress: highest checkpoint the egg has been above; goal once it rests on the tower top.
    const e = eggBody.translation();
    for (const b of checkpoints) {
      if (b.checkpoint! > checkpoint && isOver(b, e.x, e.z) && e.y > topOf(b)) checkpoint = b.checkpoint!;
    }
    const v = eggBody.linvel();
    if (!held && isOver(tower, e.x, e.z) && e.y > topOf(tower) && Math.hypot(v.x, v.y, v.z) < SETTLED_SPEED) {
      goal = true;
      checkpoint = 3;
    }
  }

  function snapshot(): Snapshot {
    const p = playerBody.translation();
    const e = eggBody.translation();
    const q = eggBody.rotation();
    return {
      player: { x: p.x, y: p.y, z: p.z, grounded, fx: facing.x, fz: facing.z },
      egg: { x: e.x, y: e.y, z: e.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, held },
      checkpoint,
      goal,
    };
  }

  return { step, snapshot, free: () => world.free() };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
