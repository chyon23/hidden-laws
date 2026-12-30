import { MOVE_SPEED } from "../server/world";
import type { Glyph } from "../shared/cards";

// Client-side prediction for your own player. The newest snapshot says where the server had you
// after the last input it acknowledged; the inputs sent since then are still on their way. Adding
// their movement makes your character answer the keys at once instead of a round trip later.
// shortcut: walking only — no collisions, jumps or speed laws (their size isn't sent); the server
// position corrects it within a round trip, smoothed. Upgrade to replaying the real world if lag feels bad.

export interface SentInput {
  seq: number;
  x: number;
  z: number;
  /** How long this input was the latest one (until the next was sent). */
  seconds: number;
}

/** How far the not-yet-acknowledged inputs will move you, in metres. */
export function predictOffset(pending: SentInput[], glyphs: Glyph[], wind: number) {
  let x = 0;
  let z = 0;
  if (glyphs.includes("sleep")) return { x, z }; // asleep: input is ignored
  const flip = glyphs.includes("control") ? -1 : 1; // reversed controls
  for (const p of pending) {
    let ix = p.x * flip;
    let iz = p.z * flip;
    const len = Math.hypot(ix, iz);
    if (len > 1) (ix /= len), (iz /= len); // the server normalises diagonals the same way
    x += (ix * MOVE_SPEED + wind) * p.seconds;
    z += iz * MOVE_SPEED * p.seconds;
  }
  return { x, z };
}
