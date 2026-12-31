// The one MVP map, as data: the physics world builds colliders from it, the client builds meshes.

export type Vec3 = [number, number, number];

export interface MapBox {
  id: string;
  kind: "ground" | "wall" | "step" | "tower";
  center: Vec3;
  half: Vec3;
  color: number;
  /** 1–3 for the steps on the way up; the tower top is the goal. */
  checkpoint?: 1 | 2 | 3;
}

export interface MapTile {
  id: string;
  shape: "triangle" | "circle";
  color: "red" | "green";
  /** Centre on the ground (x, z). */
  at: [number, number];
  radius: number;
}

// Wall colliders are 30 m tall invisible barriers (the client draws low bumpers): the tower top is 4 m
// and a float-law jump reaches ~8 m, so a 2 m wall let players jump out of the arena (found by the bot sim).
const WALL_H = 15;
/** Half the field's side: the playing floor is 36 × 36 m. */
export const FIELD_HALF = 18;
const F = FIELD_HALF;

export const MAP = {
  /** Ground is 36 × 36 m, top surface at y = 0. */
  boxes: [
    { id: "ground", kind: "ground", center: [0, -0.5, 0], half: [F, 0.5, F], color: 0x7fb069 },
    { id: "wall-n", kind: "wall", center: [0, WALL_H, -F - 0.25], half: [F + 0.5, WALL_H, 0.25], color: 0xb8c4cc },
    { id: "wall-s", kind: "wall", center: [0, WALL_H, F + 0.25], half: [F + 0.5, WALL_H, 0.25], color: 0xb8c4cc },
    { id: "wall-w", kind: "wall", center: [-F - 0.25, WALL_H, 0], half: [0.25, WALL_H, F + 0.5], color: 0xb8c4cc },
    { id: "wall-e", kind: "wall", center: [F + 0.25, WALL_H, 0], half: [0.25, WALL_H, F + 0.5], color: 0xb8c4cc },
    // A staircase towards the far (−z) end: each block is 1 m higher than the last; the jump reaches 1.6 m.
    { id: "step-1", kind: "step", center: [0, 0.5, -5], half: [1.5, 0.5, 1.5], color: 0xe9c46a, checkpoint: 1 },
    { id: "step-2", kind: "step", center: [0, 1, -8], half: [1.5, 1, 1.5], color: 0xf4a261, checkpoint: 2 },
    { id: "step-3", kind: "step", center: [0, 1.5, -11], half: [1.5, 1.5, 1.5], color: 0xe76f51, checkpoint: 3 },
    { id: "tower", kind: "tower", center: [0, 2, -14], half: [1.5, 2, 1.5], color: 0x8c6d4f },
  ] satisfies MapBox[] as MapBox[],
  tiles: [
    { id: "red-1", shape: "triangle", color: "red", at: [-9, 4], radius: 0.8 },
    { id: "red-2", shape: "triangle", color: "red", at: [7, 10], radius: 0.8 },
    { id: "red-3", shape: "triangle", color: "red", at: [-6, -9], radius: 0.8 },
    { id: "green-1", shape: "circle", color: "green", at: [9, -4], radius: 0.8 },
    { id: "green-2", shape: "circle", color: "green", at: [-10, 11], radius: 0.8 },
    { id: "green-3", shape: "circle", color: "green", at: [4, 2], radius: 0.8 },
  ] satisfies MapTile[] as MapTile[],
  playerSpawn: [0, 0.95, 8] as Vec3,
  /** The first egg of a round. */
  eggSpawn: [0, 0.4, 2] as Vec3,
  /** Where each new egg may appear (scored, cracked or lost): open floor, clear of the stairs and pads,
   * spread across the field but 4–12 m from the stairs' foot so rounds keep 12+ eggs (bot sim). */
  eggSpawns: [
    [0, 0.4, 2],
    [-8, 0.4, 4],
    [9, 0.4, 3],
    [-11, 0.4, -7],
    [11, 0.4, -8],
    [-5, 0.4, 8],
    [6, 0.4, 7],
  ] as Vec3[],
};

export const topOf = (b: MapBox) => b.center[1] + b.half[1];
export const isOver = (b: MapBox, x: number, z: number) =>
  Math.abs(x - b.center[0]) < b.half[0] && Math.abs(z - b.center[2]) < b.half[2];
