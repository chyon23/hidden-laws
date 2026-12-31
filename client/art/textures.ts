import * as THREE from "three";
import { seeded } from "../../shared/random";

// Procedural textures drawn once on canvases: no image files. Everything is seeded so the look is
// the same on every load.

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tileable value noise in 0–1, `cells` lattice cells across, summed over a few octaves. */
export function noiseField(size: number, cells: number, octaves = 4, seed = 1) {
  const rand = seeded(seed);
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o;
    const lattice = Float32Array.from({ length: n * n }, () => rand());
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n;
        const fy = (y / size) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = fx - x0;
        const ty = fy - y0;
        const sx = tx * tx * (3 - 2 * tx);
        const sy = ty * ty * (3 - 2 * ty);
        const at = (i: number, j: number) => lattice[((j + n) % n) * n + ((i + n) % n)];
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

/** A tangent-space normal map from a height field (0–1), with `strength` as the slope scale. */
export function normalMap(height: Float32Array, size: number, strength: number) {
  return canvasTexture(
    size,
    size,
    (g) => {
      const img = g.createImageData(size, size);
      const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
          const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
          const len = Math.hypot(dx, dy, 1);
          const i = (y * size + x) * 4;
          img.data[i] = (-dx / len) * 127.5 + 127.5;
          img.data[i + 1] = (dy / len) * 127.5 + 127.5;
          img.data[i + 2] = (1 / len) * 127.5 + 127.5;
          img.data[i + 3] = 255;
        }
      g.putImageData(img, 0, 0);
    },
    false,
  );
}

/** Greyscale variation map (multiplies a material's colour): 0.82–1.0, so it never goes muddy. */
export function variationMap(height: Float32Array, size: number, low = 0.82) {
  return canvasTexture(size, size, (g) => {
    const img = g.createImageData(size, size);
    for (let i = 0; i < height.length; i++) {
      const v = (low + (1 - low) * height[i]) * 255;
      img.data.set([v, v, v, 255], i * 4);
    }
    g.putImageData(img, 0, 0);
  });
}

/** Painted wood: long grain streaks with the odd knot, as a height field. */
export function woodHeight(size: number, seed = 3) {
  const base = noiseField(size, 2, 3, seed);
  const fine = noiseField(size, 16, 2, seed + 1);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const warp = base[i] * 6;
      out[i] = 0.5 + 0.35 * Math.sin((y / size) * Math.PI * 28 + warp) * (0.6 + 0.4 * fine[i]);
    }
  return out;
}

/** Felt or rubber: dense fine noise. */
export const fineHeight = (size: number, cells: number, seed: number) => noiseField(size, cells, 3, seed);

const textureCache = new Map<string, THREE.Texture>();
/** Cached by key so repeated materials share one GPU texture. */
export function cached(key: string, make: () => THREE.Texture) {
  let t = textureCache.get(key);
  if (!t) textureCache.set(key, (t = make()));
  return t;
}
