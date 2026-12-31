import * as THREE from "three";
import { FIELD_HALF, MAP } from "../../shared/map";
import { seeded } from "../../shared/random";
import type { Theme } from "../themes";
import { cached, fineHeight, normalMap } from "./textures";

// The playing field: turf shader (mowing stripes, noise variation, dry patches, worn soil, inlaid
// stone path, painted lines), instanced grass tufts and flowers that sway in the wind, and the
// red-triangle / green-circle pads. Nothing here adds a collider: the floor is still the flat box
// in shared/map.ts, and everything drawn on it sits within a few centimetres of y = 0.

const STAIRS = MAP.boxes.filter((b) => b.kind === "step" || b.kind === "tower");
const STEP1 = MAP.boxes.find((b) => b.id === "step-1")!;
const FOOT_Z = STEP1.center[2] + STEP1.half[2]; // front face of the stairs
const SPAWN = MAP.playerSpawn;
const PATH = { x: 0, z0: FOOT_Z + 0.2, z1: SPAWN[2] + 1.6, halfWidth: 0.78 };

const turfVertex = /* glsl */ `varying vec2 vXZ;`;
const turfFragment = /* glsl */ `
  uniform vec3 grassA, grassB, dryCol, paintCol, pathCol, wornCol;
  uniform float half_, pathZ0, pathZ1, pathHalf, footZ, spawnZ;
  varying vec2 vXZ;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 15473.17); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * vn(p); p = p * 2.07 + 3.7; a *= 0.5; } return v; }
  float boxDist(vec2 p, vec2 c, vec2 b) { vec2 d = abs(p - c) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  vec3 turf(vec2 p) {
    float stripe = smoothstep(0.46, 0.54, fract(p.y / 3.0));                 // 3 m mowing bands across the view
    vec3 g = mix(grassA, grassB, stripe);
    float big = fbm(p * 0.09), small = fbm(p * 0.9);
    g *= 0.86 + 0.24 * small;
    g = mix(g, dryCol, smoothstep(0.58, 0.8, big) * 0.45);            // sun-dried patches
    // Worn soil: at the foot of the stairs, along the path edges and around the spawn ring.
    float foot = boxDist(p, vec2(0.0, footZ + 1.2), vec2(3.2, 1.4));
    float wornAmt = (1.0 - smoothstep(-0.6, 1.6, foot)) * 0.4;
    float pathEdge = abs(abs(p.x) - pathHalf) ;
    wornAmt = max(wornAmt, (1.0 - smoothstep(0.0, 0.9, pathEdge)) * step(pathZ0, p.y) * step(p.y, pathZ1) * 0.35);
    wornAmt *= smoothstep(0.35, 0.65, fbm(p * 1.7));
    g = mix(g, wornCol, wornAmt);
    // Inlaid stone path from the spawn to the stairs: rounded slabs with grout.
    if (abs(p.x) < pathHalf && p.y > pathZ0 && p.y < pathZ1) {
      // Continuous sandstone paving: staggered slabs with thin joints and a slightly darker kerb.
      vec2 cell = vec2(p.x / 0.52 + 0.5, p.y / 0.62 + step(1.0, mod(floor(p.x / 0.52 + 0.5), 2.0)) * 0.5);
      vec2 f = fract(cell) - 0.5;
      float joint = smoothstep(0.45, 0.49, max(abs(f.x), abs(f.y)));
      vec3 stone = pathCol * (0.9 + 0.14 * h2(floor(cell))) * (0.94 + 0.08 * small);
      float kerb = smoothstep(pathHalf - 0.16, pathHalf - 0.1, abs(p.x));
      stone = mix(mix(stone, stone * 0.7, joint), pathCol * 0.78, kerb);
      float edgeFade = smoothstep(pathHalf, pathHalf - 0.04, abs(p.x));
      g = mix(g, stone, edgeFade);
    }
    // Painted lines: boundary, centre circle around the first egg, a ring at the spawn.
    float line = 0.0;
    float b = half_ - 0.8;
    line = max(line, 1.0 - smoothstep(0.05, 0.08, abs(max(abs(p.x), abs(p.y)) - b)));
    line = max(line, 1.0 - smoothstep(0.04, 0.07, abs(length(p - vec2(0.0, 2.0)) - 3.6)));
    line = max(line, 1.0 - smoothstep(0.03, 0.06, abs(length(p - vec2(0.0, spawnZ)) - 1.25)));
    line *= 0.55 + 0.45 * smoothstep(0.25, 0.55, fbm(p * 3.0));        // a little worn
    g = mix(g, paintCol, line * 0.85);
    return g;
  }`;

export function buildField(scene: THREE.Scene, theme: Theme, quality: { grass: number }) {
  const G = theme.ground;
  const col = (h: number) => new THREE.Color(h);

  // ---- Turf ----
  const nrm = cached("turf-normal", () => normalMap(fineHeight(256, 32, 11), 256, 3));
  nrm.repeat.set(FIELD_HALF * 1.2, FIELD_HALF * 1.2);
  const turf = new THREE.MeshStandardMaterial({ roughness: 0.93, normalMap: nrm, normalScale: new THREE.Vector2(0.55, 0.55) });
  const uniforms = {
    grassA: { value: col(G.grassA) },
    grassB: { value: col(G.grassB) },
    dryCol: { value: col(G.dry) },
    paintCol: { value: col(G.paint) },
    pathCol: { value: col(G.path) },
    wornCol: { value: col(G.worn) },
    half_: { value: FIELD_HALF },
    pathZ0: { value: PATH.z0 },
    pathZ1: { value: PATH.z1 },
    pathHalf: { value: PATH.halfWidth },
    footZ: { value: FOOT_Z },
    spawnZ: { value: SPAWN[2] },
  };
  turf.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${turfVertex}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${turfFragment}`)
      .replace("#include <map_fragment>", "diffuseColor.rgb = turf(vXZ);");
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_HALF * 2 + 6, FIELD_HALF * 2 + 6), turf);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- Grass tufts and flowers (instanced, wind in the vertex shader) ----
  const wind = { value: 0 };
  const rand = seeded(7);
  const onPath = (x: number, z: number) => Math.abs(x) < PATH.halfWidth + 0.15 && z > PATH.z0 - 0.3 && z < PATH.z1 + 0.3;
  const blocked = (x: number, z: number, pad = 0.25) =>
    onPath(x, z) ||
    Math.abs(x) > FIELD_HALF - 0.3 ||
    Math.abs(z) > FIELD_HALF - 0.3 ||
    STAIRS.some((b) => Math.abs(x - b.center[0]) < b.half[0] + pad && Math.abs(z - b.center[2]) < b.half[2] + pad) ||
    MAP.tiles.some((t) => Math.hypot(x - t.at[0], z - t.at[1]) < t.radius * 1.3 + pad) ||
    Math.hypot(x - SPAWN[0], z - SPAWN[2]) < 1.5 ||
    Math.abs(Math.hypot(x, z - 2) - 3.6) < 0.15 ||
    Math.abs(Math.max(Math.abs(x), Math.abs(z)) - (FIELD_HALF - 0.8)) < 0.15;

  // A kept pitch: tufts thin out towards the middle and gather along the edges.
  const edgeDensity = (x: number, z: number) => 0.12 + 0.5 * THREE.MathUtils.smoothstep(Math.max(Math.abs(x), Math.abs(z)), FIELD_HALF - 9, FIELD_HALF - 1);
  const tuftCount = Math.round(18000 * quality.grass * G.bladeDensity);
  const swaying = (mat: THREE.MeshStandardMaterial, stiffness: number) => {
    mat.onBeforeCompile = (s) => {
      s.uniforms.windT = wind;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float windT;").replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float bend = transformed.y * transformed.y * ${stiffness.toFixed(2)};
        float gust = sin(windT * 1.7 + wp.x * 0.35 + wp.z * 0.22) * 0.6 + sin(windT * 3.1 + wp.x * 1.3) * 0.25;
        transformed.x += bend * gust;
        transformed.z += bend * gust * 0.4;`,
      );
    };
    return mat;
  };
  let grass: THREE.InstancedMesh | null = null;
  if (tuftCount > 0) {
    grass = new THREE.InstancedMesh(tuftGeometry(col(G.blade), col(G.bladeTip)), swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), 9), tuftCount);
    scatter(grass, tuftCount, rand, (x, z) => blocked(x, z) || rand() > edgeDensity(x, z), (m, s) => m.makeScale(s, s * (0.8 + rand() * 0.5), s), 0.75, 1.35, (c) => c.setRGB(0.82 + rand() * 0.3, 0.88 + rand() * 0.22, 0.75 + rand() * 0.2)); // near 1: multiplies the blade colours
    grass.receiveShadow = true;
    scene.add(grass);
  }
  const flowerCount = Math.round(420 * quality.grass);
  let flowers: THREE.InstancedMesh | null = null;
  if (flowerCount > 0) {
    flowers = new THREE.InstancedMesh(flowerGeometry(), swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 4), flowerCount);
    // Flowers grow in patches: pick patch centres, then scatter around them.
    // Patches only in the outer band, so the playing area stays clean.
    const patches = Array.from({ length: 22 }, () => {
      const a = rand() * Math.PI * 2;
      const r = FIELD_HALF - 1.5 - rand() * 3;
      return [THREE.MathUtils.clamp(Math.cos(a) * r * 1.4, -r, r), THREE.MathUtils.clamp(Math.sin(a) * r * 1.4, -r, r)];
    });
    const near = (x: number, z: number) => patches.some(([px, pz]) => Math.hypot(x - px, z - pz) < 1.6);
    scatter(flowers, flowerCount, rand, (x, z) => blocked(x, z, 0.5) || !near(x, z), (m, s) => m.makeScale(s, s, s), 0.8, 1.2, (c) => c.setHex(G.flowers[Math.floor(rand() * G.flowers.length)]));
    scene.add(flowers);
  }

  // ---- Pads: rubber rim, glossy inset, raised just 3 cm ----
  const pads = MAP.tiles.map((t) => {
    const tri = t.shape === "triangle";
    const color = tri ? theme.pads.red : theme.pads.green;
    const g = new THREE.Group();
    const shape = (r: number) => (tri ? triangleShape(r) : circleShape(r));
    const rim = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape(t.radius * 1.18), { depth: 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.015, bevelSegments: 3, curveSegments: 40 }),
      new THREE.MeshPhysicalMaterial({ color: theme.pads.rim, roughness: 0.55, sheen: 0.3 }),
    );
    const faceMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: color, emissiveIntensity: 0.18 });
    const face = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape(t.radius), { depth: 0.045, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 40 }),
      faceMat,
    );
    for (const m of [rim, face]) {
      m.rotation.x = -Math.PI / 2;
      m.receiveShadow = true;
      g.add(m);
    }
    // A raised glyph in the middle repeats the shape, so the pad reads without colour too.
    const mark = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape(t.radius * 0.38), { depth: 0.06, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 }),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.6 }),
    );
    mark.rotation.x = -Math.PI / 2;
    g.add(mark);
    g.position.set(t.at[0], 0.005, t.at[1]);
    if (tri) g.rotation.y = Math.PI; // point away from the camera, towards the tower
    scene.add(g);
    return faceMat;
  });

  return {
    update(t: number) {
      wind.value = t;
      for (const m of pads) m.emissiveIntensity = 0.16 + Math.sin(t * 2.2) * 0.06;
    },
  };
}

function triangleShape(r: number) {
  const s = new THREE.Shape();
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
    const fn = k ? "lineTo" : "moveTo";
    s[fn](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}
const circleShape = (r: number) => new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false);

/** Places `count` instances at random free spots, with a random yaw, scale and colour each. */
function scatter(
  mesh: THREE.InstancedMesh,
  count: number,
  rand: () => number,
  blocked: (x: number, z: number) => boolean,
  scale: (m: THREE.Matrix4, s: number) => void,
  sMin: number,
  sMax: number,
  tint: (c: THREE.Color) => void,
) {
  const m = new THREE.Matrix4();
  const r = new THREE.Matrix4();
  const c = new THREE.Color();
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 20; tries++) {
    const x = (rand() * 2 - 1) * FIELD_HALF;
    const z = (rand() * 2 - 1) * FIELD_HALF;
    if (blocked(x, z)) continue;
    scale(m, sMin + rand() * (sMax - sMin));
    m.premultiply(r.makeRotationY(rand() * Math.PI * 2));
    m.setPosition(x, 0, z);
    mesh.setMatrixAt(placed, m);
    tint(c);
    mesh.setColorAt(placed, c);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Five curved blades from one root, dark at the base and light at the tip. */
function tuftGeometry(base: THREE.Color, tip: THREE.Color) {
  const pos: number[] = [];
  const colr: number[] = [];
  const idx: number[] = [];
  const rand = seeded(5);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rand();
    const lean = 0.25 + rand() * 0.35;
    const h = 0.07 + rand() * 0.06;
    const w = 0.016;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const start = pos.length / 3;
    for (let k = 0; k <= 3; k++) {
      const t = k / 3;
      const y = h * t;
      const off = lean * h * t * t;
      const ww = w * (1 - t * 0.9);
      const cx = dx * (0.02 + off);
      const cz = dz * (0.02 + off);
      pos.push(cx - dz * ww, y, cz + dx * ww, cx + dz * ww, y, cz - dx * ww);
      const c = base.clone().lerp(tip, t);
      colr.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    for (let k = 0; k < 3; k++) {
      const i = start + k * 2;
      idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A small daisy on a stem: five petals around a yellow centre (vertex colours tinted per instance). */
function flowerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, hex: number) => {
    const c = new THREE.Color(hex);
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    return g.index ? g.toNonIndexed() : g;
  };
  const stem = new THREE.CylinderGeometry(0.006, 0.008, 0.18, 4).translate(0, 0.09, 0);
  parts.push(paint(stem, 0x3f8a3a));
  for (let k = 0; k < 5; k++) {
    const petal = new THREE.SphereGeometry(0.03, 6, 4).scale(1, 0.25, 0.55).translate(0, 0.185, 0.035).rotateY((k * Math.PI * 2) / 5);
    parts.push(paint(petal, 0xffffff));
  }
  parts.push(paint(new THREE.SphereGeometry(0.018, 6, 4).translate(0, 0.19, 0), 0xffc93d));
  const merged = mergeNonIndexed(parts);
  merged.computeVertexNormals();
  return merged;
}

function mergeNonIndexed(parts: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const col: number[] = [];
  for (const p of parts) {
    pos.push(...(p.attributes.position.array as Float32Array));
    col.push(...(p.attributes.color.array as Float32Array));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
