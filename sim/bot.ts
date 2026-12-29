import { MAP, topOf } from "../shared/map";
import type { Input, Snapshot } from "../server/world";

// A simple, deliberately human-ish bot: fetch the egg, climb the staircase from the front, put the egg
// on the tower; follow whoever holds it otherwise. It adapts to reversed controls (as a player who has
// noticed would), jumps at random, wanders now and then, and sidesteps when it gets stuck.

const TOWER = MAP.boxes.find((b) => b.kind === "tower")!;
const STEP1 = MAP.boxes.find((b) => b.id === "step-1")!;
const STAIRS_FRONT = { x: 0, z: STEP1.center[2] + STEP1.half[2] + 1.2 }; // where a climb starts
const STAIRS_HALF_WIDTH = STEP1.half[0] + 0.8;
const TOWER_TOP = topOf(TOWER);

export interface BotMemory {
  wander: { x: number; z: number; until: number };
  unstick: { x: number; until: number };
  lastPos: { x: number; z: number; t: number };
  grabCooldown: number;
  throwCooldown: number;
}

export const newBotMemory = (): BotMemory => ({
  wander: { x: 0, z: 0, until: 0 },
  unstick: { x: 0, until: 0 },
  lastPos: { x: 0, z: 0, t: 0 },
  grabCooldown: 0,
  throwCooldown: 0,
});

const PASS_METRES = 3; // a throw comes back to hand height about this far ahead
const onFloor = (p: { y: number; size: number }) => p.y - 0.9 * p.size < 0.5;

/** Steering towards a ground point or an elevated one (reached via the staircase front). */
function steer(me: { x: number; y: number; z: number; size: number }, to: { x: number; y: number; z: number }) {
  const feet = me.y - 0.9 * me.size;
  const elevated = to.y > 1.2;
  if (elevated && feet < 0.5) {
    // On the floor: get in front of the stairs first, going round them if we are beside them.
    const beside = me.z < STAIRS_FRONT.z - 0.5 && Math.abs(me.x) < STAIRS_HALF_WIDTH + 0.4;
    if (beside) return { x: Math.sign(me.x || 1), z: 0.3, jump: false };
    if (Math.abs(me.x) > 0.5 || me.z < STAIRS_FRONT.z - 0.5)
      return { x: STAIRS_FRONT.x - me.x, z: STAIRS_FRONT.z - me.z, jump: false };
    return { x: -me.x, z: -1, jump: true }; // lined up: climb
  }
  return { x: to.x - me.x, z: to.z - me.z, jump: elevated };
}

export function botInput(s: Snapshot, i: number, mem: BotMemory, rand: () => number): Input {
  const me = s.players[i];
  const t = s.time;
  const egg = s.egg;
  let dir: { x: number; z: number; jump: boolean };
  let grab = false;
  let throwIt = false;
  const toStairs = (p: { x: number; z: number }) => Math.hypot(STAIRS_FRONT.x - p.x, STAIRS_FRONT.z - p.z);

  if (egg.holder === i) {
    const onTop = me.y - 0.9 * me.size > TOWER_TOP - 0.2 && Math.abs(me.z - TOWER.center[2]) < TOWER.half[2];
    if (onTop) {
      dir = { x: TOWER.center[0] - me.x, z: TOWER.center[2] - me.z, jump: false };
      grab = Math.hypot(dir.x, dir.z) < 0.6;
    } else dir = steer(me, { x: TOWER.center[0], y: TOWER_TOP, z: TOWER.center[2] });
    // Pass: on the floor, with a teammate about a throw ahead and nearer the stairs, sometimes throw to them.
    const mate = s.players.findIndex((p, j) => {
      if (j === i || p.afk || p.asleep || !onFloor(p)) return false;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      return d > PASS_METRES - 0.6 && d < PASS_METRES + 0.4 && toStairs(p) < toStairs(me) - 1.5;
    });
    if (mate >= 0 && onFloor(me) && t > mem.throwCooldown && rand() < 0.05) {
      const m = s.players[mate];
      dir = { x: m.x - me.x, z: m.z - me.z, jump: false }; // face them this step; the throw follows facing
      throwIt = true;
      mem.throwCooldown = t + 2;
    }
  } else if (egg.holder < 0) {
    dir = steer(me, egg);
    grab = Math.hypot(egg.x - me.x, egg.y - me.y, egg.z - me.z) < 1.5 && t > mem.grabCooldown;
  } else {
    // Receiver: wait a throw ahead of the holder, towards the stairs, while they are on the floor.
    const h = s.players[egg.holder];
    const ahead = toStairs(h);
    if (onFloor(h) && ahead > PASS_METRES + 1.5) {
      const spot = {
        x: h.x + ((STAIRS_FRONT.x - h.x) / ahead) * PASS_METRES,
        z: h.z + ((STAIRS_FRONT.z - h.z) / ahead) * PASS_METRES,
      };
      const d = Math.hypot(spot.x - me.x, spot.z - me.z);
      dir = d > 0.4 ? { x: spot.x - me.x, z: spot.z - me.z, jump: false } : { x: 0, z: 0, jump: false };
    } else {
      const d = Math.hypot(h.x - me.x, h.z - me.z);
      dir = d > 3 ? { x: h.x - me.x, z: h.z - me.z, jump: false } : { x: 0, z: 0, jump: false };
    }
  }
  if (grab) mem.grabCooldown = t + 0.5; // don't toggle every frame

  // Human noise: an occasional hop, and now and then a short wander.
  if (t > mem.wander.until && rand() < 0.003) {
    const a = rand() * Math.PI * 2;
    mem.wander = { x: Math.sin(a), z: Math.cos(a), until: t + 0.4 + rand() * 0.6 };
  }
  if (t < mem.wander.until) dir = { ...mem.wander, jump: false };
  if (rand() < 0.01) dir.jump = true;

  // Stuck (pushing but not moving)? Sidestep with a jump for a moment.
  const moving = Math.hypot(dir.x, dir.z) > 0.1;
  if (t - mem.lastPos.t > 1.5) {
    const moved = Math.hypot(me.x - mem.lastPos.x, me.z - mem.lastPos.z);
    if (moving && moved < 0.3) mem.unstick = { x: rand() < 0.5 ? -1 : 1, until: t + 0.6 };
    mem.lastPos = { x: me.x, z: me.z, t };
  }
  if (t < mem.unstick.until) dir = { x: mem.unstick.x, z: dir.z, jump: true };

  // Never fully idle, so a waiting bot isn't taken for AFK.
  if (!moving && !dir.jump) dir.x = (rand() - 0.5) * 0.02;

  // A player who has noticed reversed controls pushes the other way.
  const flip = me.glyphs.includes("control") ? -1 : 1;
  return { x: dir.x * flip, z: dir.z * flip, jump: dir.jump, grab, throw: throwIt };
}
