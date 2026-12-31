import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FIELD_HALF } from "../../shared/map";
import { seeded } from "../../shared/random";
import type { Theme } from "../themes";
import { canvasTexture } from "./textures";

// The festival stadium: two-tier curved stands round three sides (a horseshoe open to the camera
// side), swept from one cross-section so the curve is smooth; an instanced crowd that idles, does
// the wave and jumps when an egg scores; banners, railings, a canopy over the far stand with the
// big screen, light towers and flags. Everything starts outside the field's invisible walls.

const EDGE = FIELD_HALF + 1.4; // front of the stands, just behind the wall colliders
const CORNER = 9; // radius of the curved corners
const OPEN_Z = 9; // the side stands stop here, leaving the camera side open
const STEP_AT = 0.9; // seat spacing along a row

interface Sample {
  p: THREE.Vector2; // on the front line (x, z)
  n: THREE.Vector2; // outward normal
  s: number; // distance along the path
}

/** The stands' front line: up the east side, round the north-east corner, across, down the west. */
function frontLine(step = 0.5): Sample[] {
  const E = EDGE;
  const R = CORNER;
  const pts: Sample[] = [];
  const push = (x: number, z: number, nx: number, nz: number) => {
    const p = new THREE.Vector2(x, z);
    const s = pts.length ? pts[pts.length - 1].s + p.distanceTo(pts[pts.length - 1].p) : 0;
    pts.push({ p, n: new THREE.Vector2(nx, nz), s });
  };
  for (let z = OPEN_Z; z > -E + R; z -= step) push(E, z, 1, 0);
  for (let a = 0; a <= Math.PI / 2; a += step / R) push(E - R + Math.cos(a) * R, -E + R - Math.sin(a) * R, Math.cos(a), -Math.sin(a));
  for (let x = E - R; x > -E + R; x -= step) push(x, -E, 0, -1);
  for (let a = Math.PI / 2; a <= Math.PI; a += step / R) push(-E + R + Math.cos(a) * R, -E + R - Math.sin(a) * R, Math.cos(a), -Math.sin(a));
  for (let z = -E + R; z <= OPEN_Z; z += step) push(-E, z, -1, 0);
  return pts;
}

/** Sweeps a 2D cross-section (d outward, y up) along the path; each segment its own strip, so edges stay crisp. */
function sweep(path: Sample[], profile: [number, number][][], uvScale = 1) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const seg of profile) {
    for (let k = 0; k < seg.length - 1; k++) {
      const [d0, y0] = seg[k];
      const [d1, y1] = seg[k + 1];
      const start = pos.length / 3;
      for (const s of path) {
        pos.push(s.p.x + s.n.x * d0, y0, s.p.y + s.n.y * d0, s.p.x + s.n.x * d1, y1, s.p.y + s.n.y * d1);
        uv.push(s.s * uvScale, 0, s.s * uvScale, Math.hypot(d1 - d0, y1 - y0) * uvScale);
      }
      for (let i = 0; i < path.length - 1; i++) {
        const a = start + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Tier layout (d = metres back from the front line, y = height of the row's floor).
const LOWER = { rows: 6, d0: 0.7, y0: 1.0, depth: 0.95, rise: 0.48 };
const CONCOURSE = { d0: 6.4, d1: 7.6, y: 3.9 };
const UPPER = { rows: 6, d0: 7.6, y0: 4.9, depth: 0.95, rise: 0.62 };
const BACK_D = UPPER.d0 + UPPER.rows * UPPER.depth;
const TOP_Y = UPPER.y0 + UPPER.rows * UPPER.rise;

function tierProfile(): [number, number][][] {
  const segs: [number, number][][] = [];
  // Front parapet and the lower rows: tread then riser, as one stepped strip.
  const lower: [number, number][] = [[0, 0], [0, LOWER.y0], [LOWER.d0, LOWER.y0]];
  for (let r = 0; r < LOWER.rows; r++) {
    const d = LOWER.d0 + r * LOWER.depth;
    const y = LOWER.y0 + r * LOWER.rise;
    lower.push([d, y + LOWER.rise], [d + LOWER.depth, y + LOWER.rise]);
  }
  lower.push([CONCOURSE.d0, LOWER.y0 + LOWER.rows * LOWER.rise], [CONCOURSE.d0, CONCOURSE.y], [CONCOURSE.d1, CONCOURSE.y], [CONCOURSE.d1, UPPER.y0]);
  // Rebuild as separate segments for crisp edges.
  for (let i = 0; i < lower.length - 1; i++) segs.push([lower[i], lower[i + 1]]);
  for (let r = 0; r < UPPER.rows; r++) {
    const d = UPPER.d0 + r * UPPER.depth;
    const y = UPPER.y0 + r * UPPER.rise;
    segs.push([[d, y], [d + UPPER.depth, y]], [[d + UPPER.depth, y], [d + UPPER.depth, y + UPPER.rise]]);
  }
  segs.push([[BACK_D, TOP_Y], [BACK_D, TOP_Y + 1.4]]); // back wall above the last row
  return segs;
}

export function buildStadium(scene: THREE.Scene, theme: Theme, quality: { crowd: number }) {
  const S = theme.stadium;
  const rand = seeded(17);
  const path = frontLine();
  const concrete = new THREE.MeshStandardMaterial({ color: S.concrete, roughness: 0.88, side: THREE.DoubleSide });
  const stands = new THREE.Mesh(sweep(path, tierProfile()), concrete);
  stands.receiveShadow = true;
  stands.castShadow = true;
  scene.add(stands);

  // Front banner band: alternating festival panels along the parapet face.
  const bannerTex = canvasTexture(1024, 64, (g) => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      // Softened towards the concrete: the stands are backdrop, the field keeps the strong colour.
      g.fillStyle = `#${new THREE.Color(S.banner[i % S.banner.length]).lerp(new THREE.Color(S.concrete), 0.45).getHexString()}`;
      g.fillRect((i * 1024) / n, 0, 1024 / n, 64);
      g.fillStyle = "rgba(255,255,255,0.85)";
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc((i * 1024) / n + 16 + k * 16, 32, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  bannerTex.repeat.set(1 / 16, 1);
  const banner = new THREE.Mesh(sweep(path, [[[-0.02, 0.15], [-0.02, 0.85]]], 1), new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.7, side: THREE.DoubleSide }));
  scene.add(banner);

  // Railings along the front and the concourse edge.
  const metal = new THREE.MeshStandardMaterial({ color: S.metal, metalness: 0.9, roughness: 0.38 });
  const railLine = (d: number, y: number) => {
    const pts = path.filter((_, i) => i % 2 === 0).map((s) => new THREE.Vector3(s.p.x + s.n.x * d, y, s.p.y + s.n.y * d));
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.04, 6), metal);
  };
  scene.add(railLine(0.12, LOWER.y0 + 0.95), railLine(CONCOURSE.d0 + 0.1, CONCOURSE.y + 1.0));

  // ---- Seats and crowd ----
  const seats: { pos: THREE.Vector3; yaw: number; a: number }[] = [];
  const rows = [
    ...Array.from({ length: LOWER.rows }, (_, r) => ({ d: LOWER.d0 + r * LOWER.depth + 0.55, y: LOWER.y0 + (r + 1) * LOWER.rise })),
    ...Array.from({ length: UPPER.rows }, (_, r) => ({ d: UPPER.d0 + r * UPPER.depth + 0.55, y: UPPER.y0 + r * UPPER.rise })),
  ];
  for (const row of rows) {
    for (let s = 0.4; s < path[path.length - 1].s - 0.4; s += STEP_AT) {
      const k = path.findIndex((p) => p.s >= s);
      const sm = path[Math.max(0, k)];
      const pos = new THREE.Vector3(sm.p.x + sm.n.x * row.d, row.y, sm.p.y + sm.n.y * row.d);
      seats.push({ pos, yaw: Math.atan2(sm.n.x, sm.n.y), a: Math.atan2(pos.x, -pos.z) });
    }
  }
  const seatMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(0.62, 0.16, 0.5, 2, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.6 }), seats.length);
  const backMesh = new THREE.InstancedMesh(new RoundedBoxGeometry(0.62, 0.42, 0.08, 2, 0.03), new THREE.MeshStandardMaterial({ roughness: 0.6 }), seats.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  seats.forEach((st, i) => {
    q.setFromAxisAngle(up, st.yaw);
    const sec = Math.floor((st.a + Math.PI) / 0.6) % S.seats.length; // colour blocks round the bowl
    c.setHex(S.seats[sec]);
    m.compose(st.pos.clone().setY(st.pos.y + 0.08), q, new THREE.Vector3(1, 1, 1));
    seatMesh.setMatrixAt(i, m);
    seatMesh.setColorAt(i, c);
    const back = st.pos.clone().add(new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw)).multiplyScalar(0.24));
    m.compose(back.setY(st.pos.y + 0.3), q, new THREE.Vector3(1, 1, 1));
    backMesh.setMatrixAt(i, m);
    backMesh.setColorAt(i, c);
  });
  seatMesh.receiveShadow = backMesh.receiveShadow = true;
  scene.add(seatMesh, backMesh);

  // Crowd: soft vinyl beans with eyes, some with festival hats. Fill depends on quality.
  // Empty seats come in small gaps (friends sit together), not as a regular pattern.
  let gap = 0;
  const people = seats.filter(() => {
    if (gap > 0) return (gap--, false);
    if (rand() < 0.05) gap = 1 + Math.floor(rand() * 3);
    return rand() < 0.92 * quality.crowd;
  });
  const n = people.length;
  const bodyMat = new THREE.MeshPhysicalMaterial({ roughness: 0.5, sheen: 0.5, sheenColor: 0xffffff });
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 0.32, 4, 10), bodyMat, n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }), n * 2);
  const pupils = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 6, 5), new THREE.MeshStandardMaterial({ color: 0x2b2546, roughness: 0.3 }), n * 2);
  const hatted = people.map(() => rand() < 0.1);
  const hats = new THREE.InstancedMesh(new THREE.ConeGeometry(0.15, 0.3, 10), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n);
  for (const mesh of [bodies, eyes, pupils, hats]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  people.forEach((_, i) => {
    bodies.setColorAt(i, c.setHex(theme.crowd[Math.floor(rand() * theme.crowd.length)]));
    hats.setColorAt(i, c.setHex(S.banner[Math.floor(rand() * S.banner.length)]));
  });
  const base = people.map((p) => {
    const s = 0.78 + rand() * 0.42; // kids to grown-ups
    const at = p.pos.clone().add(new THREE.Vector3((rand() - 0.5) * 0.22, 0, (rand() - 0.5) * 0.14));
    // Local −z (the face) points at the field; a little lean and turn so nobody sits like a chess piece.
    const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.18, p.yaw + (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.14, "YXZ"));
    return new THREE.Matrix4().compose(at, rot, new THREE.Vector3(s * (0.85 + rand() * 0.35), s * (0.8 + rand() * 0.35), s));
  });
  const phase = people.map(() => rand() * Math.PI * 2);
  const local = {
    body: new THREE.Matrix4().makeTranslation(0, 0.42, 0),
    eyes: [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(0.085 * s, 0.6, -0.205)),
    pupils: [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(0.085 * s, 0.6, -0.245)),
    hat: new THREE.Matrix4().makeTranslation(0, 0.98, 0),
  };
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---- Canopy over the far stand, big screen, light towers, flags ----
  const north = path.filter((s) => s.n.y < -0.35);
  // Fabric canopy: a little self-light, as sunlit fabric glows through, so its underside never goes murky green.
  const canopyMat = new THREE.MeshPhysicalMaterial({ color: S.roof, roughness: 0.55, sheen: 0.6, side: THREE.DoubleSide, emissive: S.roof, emissiveIntensity: 0.32 });
  const canopy = new THREE.Mesh(sweep(north, [[[CONCOURSE.d0 - 1.2, TOP_Y + 3.4], [BACK_D + 0.6, TOP_Y + 2.4]]]), canopyMat);
  canopy.castShadow = true;
  scene.add(canopy);
  const ribs = north.filter((_, i) => i % 8 === 0);
  const ribMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.18, BACK_D - CONCOURSE.d0 + 1.9), metal, ribs.length);
  const pillarMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, TOP_Y + 2.4, 10), metal, ribs.length);
  ribs.forEach((s, i) => {
    const mid = (CONCOURSE.d0 - 1.2 + BACK_D + 0.6) / 2;
    q.setFromEuler(new THREE.Euler(-0.11, Math.atan2(s.n.x, s.n.y), 0, "YXZ"));
    m.compose(new THREE.Vector3(s.p.x + s.n.x * mid, TOP_Y + 2.95, s.p.y + s.n.y * mid), q, new THREE.Vector3(1, 1, 1));
    ribMesh.setMatrixAt(i, m);
    m.makeTranslation(s.p.x + s.n.x * (BACK_D + 0.4), (TOP_Y + 2.4) / 2, s.p.y + s.n.y * (BACK_D + 0.4));
    pillarMesh.setMatrixAt(i, m);
  });
  ribMesh.castShadow = pillarMesh.castShadow = true;
  scene.add(ribMesh, pillarMesh);

  const flags = buildFlags(north.filter((_, i) => i % 5 === 0), CONCOURSE.d0 - 1.2, TOP_Y + 3.4, S.banner, rand);
  scene.add(flags.mesh);

  const screen = bigScreen(theme);
  screen.position.set(0, TOP_Y + 6.2, -EDGE - CONCOURSE.d0 - 0.4);
  scene.add(screen);

  for (const [x, z] of [[-EDGE - 9, -EDGE - 6], [EDGE + 9, -EDGE - 6], [-EDGE - 7, OPEN_Z + 6], [EDGE + 7, OPEN_Z + 6]]) scene.add(lightTower(x, z, metal));

  let cheer = 0;
  let nextWave = 5;
  let waveStart = -100;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lift = new THREE.Matrix4();
  const sq = new THREE.Matrix4();
  const es = new THREE.Vector3();
  const api = {
    cheer() {
      cheer = 1;
    },
    update(t: number, dt: number) {
      cheer = Math.max(0, cheer - dt / 5);
      if (t > nextWave) (waveStart = t), (nextWave = t + 18);
      const front = -Math.PI * 0.6 + (t - waveStart) * 1.4;
      const motion = reduced ? 0.25 : 1;
      for (let i = 0; i < n; i++) {
        const d = people[i].a - front;
        const wave = Math.exp(-d * d * 7) * 0.5;
        const jump = Math.abs(Math.sin(t * 8.5 + phase[i])) * 0.4 * cheer;
        const idle = (Math.sin(t * 2 + phase[i]) + 1) * 0.018;
        const hop = (Math.max(wave, jump) + idle) * motion;
        const st = 1 + hop * 0.3;
        lift.makeTranslation(0, hop, 0).multiply(base[i]);
        sq.makeScale(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
        bodies.setMatrixAt(i, m.multiplyMatrices(lift, local.body).multiply(sq));
        const blink = Math.sin(t * 0.8 + phase[i] * 3) > 0.985 ? 0.15 : 1;
        for (let e = 0; e < 2; e++) {
          eyes.setMatrixAt(i * 2 + e, m.multiplyMatrices(lift, local.eyes[e]).scale(es.set(1, blink * 1.2, 0.6)));
          pupils.setMatrixAt(i * 2 + e, m.multiplyMatrices(lift, local.pupils[e]).scale(es.set(1, blink, 0.6)));
        }
        hats.setMatrixAt(i, hatted[i] ? m.multiplyMatrices(lift, local.hat) : hidden);
      }
      bodies.instanceMatrix.needsUpdate = eyes.instanceMatrix.needsUpdate = pupils.instanceMatrix.needsUpdate = hats.instanceMatrix.needsUpdate = true;
      flags.update(t, motion);
    },
  };
  api.update(0, 0);
  return api;
}

function buildFlags(at: Sample[], d: number, y: number, colors: number[], rand: () => number) {
  const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.55, 0), new THREE.Vector3(0.95, -0.27, 0)]);
  tri.computeVertexNormals();
  const poleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6).translate(0, 0.8, 0);
  const mesh = new THREE.Group();
  const cloth = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), at.length);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.8, roughness: 0.4 }), at.length);
  const c = new THREE.Color();
  const where = at.map((s) => new THREE.Vector3(s.p.x + s.n.x * d, y, s.p.y + s.n.y * d));
  where.forEach((p, i) => {
    poles.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    cloth.setColorAt(i, c.setHex(colors[Math.floor(rand() * colors.length)]));
  });
  mesh.add(cloth, poles);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  return {
    mesh,
    update(t: number, motion: number) {
      where.forEach((p, i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.6 + Math.sin(t * 2.4 + i * 0.7) * 0.35 * motion);
        cloth.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y + 1.55, p.z), q, one));
      });
      cloth.instanceMatrix.needsUpdate = true;
    },
  };
}

function bigScreen(theme: Theme) {
  const g = new THREE.Group();
  const tex = canvasTexture(1024, 448, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 1024, 448);
    grad.addColorStop(0, "#2b2a6b");
    grad.addColorStop(1, "#5a2f7a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 448);
    ctx.fillStyle = `#${new THREE.Color(theme.gold).getHexString()}`;
    ctx.font = "bold 128px 'Nirmala UI', 'Noto Sans Bengali', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("হিডেন ল'জ", 512, 190);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 56px 'Nirmala UI', 'Noto Sans Bengali', sans-serif";
    ctx.fillText("ডিম টাওয়ারে তোলো!", 512, 330);
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.8), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.4 }));
  panel.position.z = 0.16;
  const frame = new THREE.Mesh(new RoundedBoxGeometry(11.8, 5.6, 0.3, 3, 0.12), new THREE.MeshStandardMaterial({ color: 0x2b2546, roughness: 0.5, metalness: 0.3 }));
  g.add(frame, panel);
  return g;
}

function lightTower(x: number, z: number, metal: THREE.Material) {
  const g = new THREE.Group();
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.5, 22, 10), metal);
  mast.position.y = 11;
  const head = new THREE.Mesh(new RoundedBoxGeometry(3.4, 1.8, 0.5, 2, 0.12), new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.5 }));
  head.position.y = 22.6;
  const lamps = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.4), new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xfff2cf, emissiveIntensity: 1.2 }));
  lamps.position.set(0, 22.6, 0.26);
  g.add(mast, head, lamps);
  g.position.set(x, 0, z);
  g.lookAt(0, 22.6, 0);
  g.rotation.x = 0;
  g.rotation.z = 0;
  mast.castShadow = true;
  return g;
}
