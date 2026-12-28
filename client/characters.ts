import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Rig } from "./avatar";

// The character roster. Every model is ~1.7 m tall, faces -z, has y = 0 at the feet,
// and is built from primitives so any player colour works.

const INK = 0x2b2546;
const ink = () => new THREE.MeshStandardMaterial({ color: INK, roughness: 0.3 });
const white = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 });
const blush = () => new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.8, transparent: true, opacity: 0.75 });
const lighter = (c: THREE.Color, k = 0.55) => c.clone().lerp(new THREE.Color(0xffffff), k);

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  return m;
}

const smoothProfile = (pts: number[][], n = 40) =>
  new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)))
    .getPoints(n)
    .map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y));

/** Lathe body radius at height y (linear between profile points). */
function radiusAt(profile: THREE.Vector2[], y: number) {
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if ((y - a.y) * (y - b.y) <= 0) return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
  }
  return 0;
}

/**
 * Body material with a lighter belly painted in. Lathe UVs: u = angle (front, -z, is u = 0.5),
 * v = up the profile. A separate overlapping mesh would leave a jagged seam instead.
 */
function bellySkin(base: THREE.Color, belly: THREE.Color, v = 0.3, rx = 44, ry = 100) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = `#${base.getHexString()}`;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = `#${belly.getHexString()}`;
  g.beginPath();
  g.ellipse(256, 512 * (1 - v), rx, ry, 0, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, sheen: 0.4, sheenColor: 0xffffff });
}

/** Cartoon eye: white oval, pupil, glint. Returns the eye (blinks by y-scale). */
function eye(x: number, y: number, z: number, r = 0.125) {
  const e = mesh(new THREE.SphereGeometry(r, 24, 16), white(), false);
  e.scale.set(1, 1.2, 0.5);
  e.position.set(x, y, z);
  const pupil = mesh(new THREE.SphereGeometry(r * 0.56, 16, 12), ink(), false);
  pupil.position.set(Math.sign(x) * 0.01, -0.01, -r * 0.6);
  const glint = mesh(new THREE.SphereGeometry(r * 0.18, 8, 6), white(), false);
  glint.position.set(r * 0.24, r * 0.28, -r * 0.44);
  pupil.add(glint);
  e.add(pupil);
  return e;
}

function smile(y: number, z: number, r = 0.06) {
  const m = mesh(new THREE.TorusGeometry(r, 0.017, 8, 16, Math.PI), ink(), false);
  m.rotation.z = Math.PI; // lower half of the ring
  m.position.set(0, y, z);
  return m;
}

function cheeks(parent: THREE.Object3D, x: number, y: number, z: number) {
  for (const side of [-1, 1]) {
    const c = mesh(new THREE.SphereGeometry(0.07, 12, 8), blush(), false);
    c.scale.set(1, 0.6, 0.3);
    c.position.set(x * side, y, z);
    parent.add(c);
  }
}

function arm(parent: THREE.Object3D, side: number, at: [number, number, number], mat: THREE.Material, len = 0.22, handMat = mat) {
  const pivot = new THREE.Group();
  pivot.position.set(at[0] * side, at[1], at[2]);
  const a = mesh(new THREE.CapsuleGeometry(0.075, len, 4, 12), mat);
  a.position.y = -(len / 2 + 0.07);
  const hand = mesh(new THREE.SphereGeometry(0.1, 16, 12), handMat);
  hand.position.y = -(len + 0.14);
  pivot.add(a, hand);
  parent.add(pivot);
  return { pivot, side };
}

function leg(parent: THREE.Object3D, side: number, hipY: number, x: number, mat: THREE.Material, shoe: THREE.Material) {
  const pivot = new THREE.Group();
  pivot.position.set(x * side, hipY, 0);
  const len = Math.max(hipY - 0.24, 0.02);
  const l = mesh(new THREE.CapsuleGeometry(0.085, len, 4, 10), mat);
  l.position.y = -(len / 2 + 0.04);
  const boot = mesh(new THREE.SphereGeometry(0.14, 16, 12), shoe);
  boot.scale.set(1, 0.65, 1.35);
  boot.position.set(0, -hipY + 0.08, -0.05);
  pivot.add(l, boot);
  parent.add(pivot);
  return pivot;
}

function frame() {
  const body = new THREE.Group();
  const torso = new THREE.Group();
  body.add(torso);
  return { body, torso };
}

// ── বলু: bean critter ────────────────────────────────────────────────────────
function bolu(color: number): Rig {
  const base = new THREE.Color(color);
  const { body, torso } = frame();
  const skin = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.45, sheen: 0.4, sheenColor: 0xffffff });

  const bodySkin = bellySkin(base, lighter(base));

  const profile = smoothProfile([[0, 0.3], [0.36, 0.35], [0.5, 0.55], [0.52, 0.82], [0.47, 1.12], [0.37, 1.4], [0.2, 1.57], [0, 1.62]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), bodySkin));
  const eyes = [-1, 1].map((s) => eye(0.16 * s, 1.17, -0.38));
  torso.add(...eyes, smile(1.03, -0.49));
  for (const s of [-1, 1]) {
    const brow = mesh(new THREE.CapsuleGeometry(0.02, 0.09, 4, 8), ink(), false);
    brow.rotation.z = Math.PI / 2 - 0.2 * s;
    brow.position.set(0.16 * s, 1.37, -0.35);
    torso.add(brow);
  }
  cheeks(torso, 0.29, 1.03, -0.36);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5cc96b, roughness: 0.5 });
  const sprout = new THREE.Group();
  sprout.position.y = 1.6;
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.16, 8), leafMat);
  stem.position.y = 0.08;
  sprout.add(stem);
  for (const s of [-1, 1]) {
    const l = mesh(new THREE.SphereGeometry(0.1, 16, 10), leafMat);
    l.scale.set(1, 0.25, 0.55);
    l.position.set(0.09 * s, 0.17, 0);
    l.rotation.z = 0.5 * s;
    sprout.add(l);
  }
  torso.add(sprout);

  const shoe = new THREE.MeshStandardMaterial({ color: 0xff6b5b, roughness: 0.5 });
  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.47, 0.95, 0], skin)),
    legs: [-1, 1].map((s) => leg(body, s, 0.4, 0.18, skin, shoe)),
    bob: 0.06,
    carryStretch: 1.75,
    animate(a) {
      sprout.rotation.z = Math.sin(a.time * 3) * 0.08 + (a.walking ? Math.sin(a.phase) * 0.15 : 0);
      sprout.rotation.x = a.squash * 0.6 - a.stretch * 2;
      sprout.scale.y = 1 - a.carry * 0.5;
    },
  };
}

// ── রোবো: robot ──────────────────────────────────────────────────────────────
function robo(color: number): Rig {
  const { body, torso } = frame();
  const shell = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3b5, metalness: 0.8, roughness: 0.3 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x5ef1ff, emissive: 0x5ef1ff, emissiveIntensity: 1.4 });

  const box = mesh(new RoundedBoxGeometry(0.9, 0.98, 0.72, 4, 0.2), shell);
  box.position.y = 0.98;
  const screen = mesh(new RoundedBoxGeometry(0.66, 0.44, 0.06, 3, 0.05), new THREE.MeshStandardMaterial({ color: 0x1b2233, roughness: 0.15, metalness: 0.2 }), false);
  screen.position.set(0, 1.12, -0.35);
  const eyes = [-1, 1].map((s) => {
    const e = mesh(new THREE.CapsuleGeometry(0.05, 0.08, 4, 10), glow, false);
    e.position.set(0.14 * s, 1.15, -0.39);
    return e;
  });
  const mouth = mesh(new THREE.BoxGeometry(0.18, 0.025, 0.01), glow, false);
  mouth.position.set(0, 1.0, -0.39);
  torso.add(box, screen, ...eyes, mouth);
  for (const s of [-1, 1]) {
    const bolt = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), steel, false);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0.3 * s, 0.68, -0.365);
    torso.add(bolt);
  }
  const antenna = new THREE.Group();
  antenna.position.y = 1.47;
  const stalk = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), steel);
  stalk.position.y = 0.11;
  const light = new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0xff4d4d, emissiveIntensity: 1.5 });
  const bulb = mesh(new THREE.SphereGeometry(0.06, 12, 10), light);
  bulb.position.y = 0.25;
  antenna.add(stalk, bulb);
  torso.add(antenna);

  // Piston legs with flat feet.
  const legs = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.2 * s, 0.5, 0);
    const rod = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 12), steel);
    rod.position.y = -0.2;
    const foot = mesh(new RoundedBoxGeometry(0.22, 0.1, 0.32, 2, 0.04), shell);
    foot.position.set(0, -0.45, -0.04);
    pivot.add(rod, foot);
    body.add(pivot);
    return pivot;
  });

  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.52, 1.15, 0], steel, 0.26, shell)),
    legs,
    bob: 0.03,
    carryStretch: 1.5,
    animate(a) {
      light.emissiveIntensity = Math.sin(a.time * 4) > 0 ? 1.8 : 0.3; // blinking beacon
      antenna.rotation.z = Math.sin(a.time * 2) * 0.05 + a.squash * 0.3;
      antenna.scale.y = 1 - a.carry * 0.6; // retracts under the egg
    },
  };
}

// ── মিউ: cat ─────────────────────────────────────────────────────────────────
function mochi(color: number): Rig {
  const base = new THREE.Color(color);
  const { body, torso } = frame();
  const fur = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.6, sheen: 0.8, sheenColor: lighter(base, 0.7) });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.7 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xff9eb5, roughness: 0.6 });

  const belly = mesh(new THREE.SphereGeometry(0.5, 32, 20), fur);
  belly.scale.set(1, 0.9, 0.95);
  belly.position.y = 0.62;
  const head = mesh(new THREE.SphereGeometry(0.42, 32, 20), fur);
  head.position.y = 1.25;
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 16, 12), cream, false);
  muzzle.scale.set(1.3, 0.8, 0.6);
  muzzle.position.set(0, 1.13, -0.35);
  const nose = mesh(new THREE.SphereGeometry(0.04, 10, 8), pink, false);
  nose.position.set(0, 1.19, -0.42);
  const eyes = [-1, 1].map((s) => eye(0.15 * s, 1.32, -0.36, 0.11));
  torso.add(belly, head, muzzle, nose, ...eyes);
  cheeks(torso, 0.27, 1.16, -0.31);

  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.14, 0.28, 16), fur);
    ear.position.set(0.24 * s, 1.6, -0.02);
    ear.rotation.z = -0.35 * s;
    const inner = mesh(new THREE.ConeGeometry(0.08, 0.16, 12), pink, false);
    inner.position.set(0, -0.03, -0.06);
    ear.add(inner);
    torso.add(ear);
    for (const k of [-1, 0, 1]) {
      const w = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 4), ink(), false);
      w.rotation.z = Math.PI / 2 + k * 0.18 * s;
      w.position.set(0.3 * s, 1.14 + k * 0.035, -0.36);
      torso.add(w);
    }
  }

  // Curled tail, wagging from its base.
  const tail = new THREE.Group();
  tail.position.set(0, 0.45, 0.42);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.15, 0.25), new THREE.Vector3(0, 0.5, 0.35), new THREE.Vector3(0.1, 0.75, 0.22),
  ]);
  tail.add(mesh(new THREE.TubeGeometry(curve, 24, 0.065, 10), fur));
  const tip = mesh(new THREE.SphereGeometry(0.075, 12, 10), cream);
  tip.position.set(0.1, 0.75, 0.22);
  tail.add(tip);
  torso.add(tail);

  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.42, 0.85, -0.05], fur, 0.16, cream)),
    legs: [-1, 1].map((s) => leg(body, s, 0.3, 0.2, fur, cream)),
    bob: 0.05,
    carryStretch: 2.4,
    animate(a) {
      tail.rotation.y = Math.sin(a.time * (a.walking ? 9 : 3)) * 0.4;
      tail.rotation.x = -a.squash * 0.4;
    },
  };
}

// ── ছাতু: mushroom ───────────────────────────────────────────────────────────
function chhatu(color: number): Rig {
  const { body, torso } = frame();
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0xfff1dc, roughness: 0.55, sheen: 0.3, sheenColor: 0xffffff });
  const capMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.5 });

  const stem = mesh(
    new THREE.LatheGeometry(smoothProfile([[0, 0.25], [0.32, 0.28], [0.41, 0.45], [0.39, 0.8], [0.33, 1.1], [0.3, 1.25], [0, 1.26]]), 40),
    stemMat,
  );
  torso.add(stem);
  const eyes = [-1, 1].map((s) => eye(0.13 * s, 0.85, -0.34, 0.1));
  torso.add(...eyes, smile(0.7, -0.4, 0.05));
  cheeks(torso, 0.24, 0.72, -0.33);

  const cap = new THREE.Group();
  cap.position.y = 1.16;
  const dome = mesh(new THREE.SphereGeometry(0.64, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  dome.scale.y = 0.72;
  const gills = mesh(new THREE.CylinderGeometry(0.64, 0.5, 0.06, 40), new THREE.MeshStandardMaterial({ color: 0xf3dcc0, roughness: 0.8 }));
  gills.position.y = -0.02;
  cap.add(dome, gills);
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  for (const [theta, phi, r] of [[0.3, 0, 0.1], [0.75, 0.8, 0.09], [0.8, 2.4, 0.11], [0.7, 4.0, 0.08], [0.85, 5.3, 0.1], [1.15, 1.6, 0.07], [1.2, 3.3, 0.08]]) {
    const spot = mesh(new THREE.SphereGeometry(r, 12, 8), spotMat, false);
    const n = new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta) * 0.72, Math.sin(theta) * Math.sin(phi));
    spot.position.copy(n.clone().multiplyScalar(0.64 / Math.hypot(n.x, n.y / 0.72, n.z)));
    spot.scale.set(1, 0.35, 1);
    spot.lookAt(spot.position.clone().multiplyScalar(2));
    spot.rotateX(Math.PI / 2);
    cap.add(spot);
  }
  torso.add(cap);

  const root = new THREE.MeshStandardMaterial({ color: 0xc89f74, roughness: 0.7 });
  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.38, 0.75, 0], stemMat, 0.14)),
    legs: [-1, 1].map((s) => leg(body, s, 0.26, 0.15, stemMat, root)),
    bob: 0.05,
    carryStretch: 1.6,
    animate(a) {
      // Floppy cap: lags behind movement and bounces on landing.
      cap.rotation.x = (a.walking ? 0.08 : 0) + a.squash * 0.25 + Math.sin(a.time * 2) * 0.02;
      cap.rotation.z = a.walking ? Math.sin(a.phase) * 0.06 : 0;
      cap.position.y = 1.16 - a.squash * 0.06;
    },
  };
}

// ── জেলি: slime ──────────────────────────────────────────────────────────────
function jelly(color: number): Rig {
  const { body, torso } = frame();
  const goo = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.88, sheen: 0.5, sheenColor: 0xffffff,
  });
  const blob = mesh(
    new THREE.LatheGeometry(smoothProfile([[0, 0.0], [0.47, 0.03], [0.6, 0.25], [0.56, 0.55], [0.42, 0.88], [0.22, 1.1], [0.07, 1.23], [0, 1.27]]), 48),
    goo,
  );
  const eyes = [-1, 1].map((s) => eye(0.17 * s, 0.66, -0.52, 0.13));
  torso.add(blob, ...eyes, smile(0.48, -0.58, 0.06));
  cheeks(torso, 0.33, 0.5, -0.49);
  for (const [x, y, z, r] of [[-0.25, 0.95, -0.3, 0.07], [-0.33, 0.82, -0.34, 0.04]]) {
    const shine = mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), false);
    shine.scale.set(1, 1.4, 0.4);
    shine.position.set(x, y, z);
    torso.add(shine);
  }

  return {
    body,
    torso,
    eyes,
    arms: [],
    legs: [],
    bob: 0.16, // hops instead of walking
    carryStretch: 1,
    animate(a) {
      const wobble = Math.sin(a.time * 7) * 0.03;
      // No arms: it stretches up under the egg instead.
      torso.scale.set(1 + wobble - a.carry * 0.12, 1 - wobble + a.carry * 0.33, 1 + wobble - a.carry * 0.12);
    },
  };
}

// ── বেরি: strawberry ─────────────────────────────────────────────────────────
function berry(color: number): Rig {
  const { body, torso } = frame();
  const flesh = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const green = new THREE.MeshStandardMaterial({ color: 0x3fae55, roughness: 0.5 });
  const profile = smoothProfile([[0, 0.32], [0.2, 0.38], [0.42, 0.62], [0.53, 0.95], [0.52, 1.2], [0.4, 1.38], [0, 1.42]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), flesh));

  // Seeds all round, leaving the face clear.
  const seedMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.4 });
  const seedGeo = new THREE.SphereGeometry(0.025, 8, 6);
  for (let i = 0; i < 70; i++) {
    const y = 0.5 + (i % 7) * 0.12 + ((i * 7) % 3) * 0.02;
    const phi = i * 2.399; // golden angle spreads them evenly
    const front = Math.abs(Math.atan2(Math.sin(phi - Math.PI), Math.cos(phi - Math.PI)));
    if (front < 0.75 && y > 0.7 && y < 1.2) continue;
    const r = radiusAt(profile, y);
    const seed = mesh(seedGeo, seedMat, false);
    seed.position.set(r * Math.sin(phi), y, r * Math.cos(phi));
    seed.scale.set(1, 1.6, 0.6);
    torso.add(seed);
  }
  const eyes = [-1, 1].map((s) => eye(0.16 * s, 1.02, -0.47));
  torso.add(...eyes, smile(0.86, -0.5));
  cheeks(torso, 0.3, 0.88, -0.4);

  const crown = new THREE.Group();
  crown.position.y = 1.38;
  for (let i = 0; i < 6; i++) {
    const leafy = mesh(new THREE.SphereGeometry(0.16, 12, 8), green);
    leafy.scale.set(0.45, 0.12, 1);
    const a = (i / 6) * Math.PI * 2;
    leafy.position.set(Math.sin(a) * 0.17, 0.02, Math.cos(a) * 0.17);
    leafy.rotation.y = a;
    leafy.rotation.x = 0.25;
    crown.add(leafy);
  }
  const stalk = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.18, 8), green);
  stalk.position.y = 0.1;
  crown.add(stalk);
  torso.add(crown);

  const shoe = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.5, 1.02, 0], green, 0.2)),
    legs: [-1, 1].map((s) => leg(body, s, 0.36, 0.15, green, shoe)),
    bob: 0.06,
    carryStretch: 1.7,
    animate(a) {
      crown.rotation.y = Math.sin(a.time * 1.5) * 0.15;
      crown.scale.y = 1 - a.carry * 0.6 + a.squash * 0.3;
    },
  };
}

// ── ভূতু: ghost ──────────────────────────────────────────────────────────────
function ghost(color: number): Rig {
  const { body, torso } = frame();
  const sheet = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.3, transparent: true, opacity: 0.93, side: THREE.DoubleSide, sheen: 0.6, sheenColor: 0xffffff,
  });
  const profile = smoothProfile([[0.5, 0.25], [0.52, 0.6], [0.48, 1.0], [0.38, 1.35], [0.2, 1.55], [0, 1.6]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), sheet));
  const frills = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const f = mesh(new THREE.SphereGeometry(0.12, 12, 8), sheet);
    f.scale.set(1, 0.9, 0.6);
    f.position.set(Math.sin(a) * 0.45, 0.24, Math.cos(a) * 0.45);
    f.rotation.y = a;
    frills.add(f);
  }
  torso.add(frills);

  const inkMat = ink();
  const eyes = [-1, 1].map((s) => {
    const e = mesh(new THREE.SphereGeometry(0.08, 16, 12), inkMat, false);
    e.scale.set(1, 1.5, 0.4);
    e.position.set(0.15 * s, 1.15, -0.42);
    return e;
  });
  const mouth = mesh(new THREE.SphereGeometry(0.06, 12, 10), inkMat, false); // a little "o"
  mouth.scale.set(1, 1.25, 0.4);
  mouth.position.set(0, 0.95, -0.47);
  torso.add(...eyes, mouth);
  cheeks(torso, 0.3, 1.0, -0.4);

  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.47, 1.0, 0], sheet, 0.08)),
    legs: [],
    bob: 0,
    carryStretch: 2.6,
    animate(a) {
      // Always hovering; the frilly hem ripples.
      torso.position.y = 0.18 + Math.sin(a.time * 2.2) * 0.07;
      frills.children.forEach((f, i) => (f.position.y = 0.24 + Math.sin(a.time * 4 + i) * 0.03));
      mouth.scale.y = 1.25 + a.squash * 0.8;
    },
  };
}

// ── পেঙ্গু: penguin ──────────────────────────────────────────────────────────
function pengu(color: number): Rig {
  const base = new THREE.Color(color);
  const { body, torso } = frame();
  const coat = bellySkin(base, new THREE.Color(0xffffff), 0.45, 64, 150);
  const dark = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.45, sheen: 0.4, sheenColor: 0xffffff });
  const orange = new THREE.MeshStandardMaterial({ color: 0xffa62b, roughness: 0.45 });
  const profile = smoothProfile([[0, 0.22], [0.38, 0.27], [0.5, 0.5], [0.5, 0.85], [0.44, 1.15], [0.34, 1.42], [0.18, 1.6], [0, 1.65]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), coat));
  const eyes = [-1, 1].map((s) => eye(0.13 * s, 1.28, -0.37, 0.1));
  const beak = mesh(new THREE.ConeGeometry(0.07, 0.18, 12), orange);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 1.15, -0.48);
  torso.add(...eyes, beak);
  cheeks(torso, 0.26, 1.12, -0.36);

  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.48 * side, 1.0, 0);
    const flipper = mesh(new THREE.SphereGeometry(0.12, 14, 10), dark);
    flipper.scale.set(0.35, 1.7, 0.8);
    flipper.position.y = -0.2;
    pivot.add(flipper);
    torso.add(pivot);
    return { pivot, side };
  });

  return {
    body,
    torso,
    eyes,
    arms,
    legs: [-1, 1].map((s) => leg(body, s, 0.22, 0.16, dark, orange)),
    bob: 0.03,
    carryStretch: 2.2,
    animate(a) {
      torso.rotation.z = a.walking ? Math.sin(a.phase) * 0.14 : 0; // proper penguin waddle
      for (const { pivot, side } of arms) if (!a.walking && a.carry < 0.05) pivot.rotation.z = 0.35 * side + Math.sin(a.time * 2) * 0.05;
    },
  };
}

// ── জুজু: alien ──────────────────────────────────────────────────────────────
function alien(color: number): Rig {
  const base = new THREE.Color(color);
  const { body, torso } = frame();
  const skin = bellySkin(base, lighter(base, 0.35), 0.32, 40, 90);
  const limb = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.4, sheen: 0.5, sheenColor: 0xffffff });
  const profile = smoothProfile([[0, 0.3], [0.34, 0.34], [0.46, 0.55], [0.47, 0.85], [0.42, 1.15], [0.34, 1.38], [0.18, 1.52], [0, 1.55]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), skin));
  const big = eye(0, 1.1, -0.36, 0.2); // one big eye
  torso.add(big, smile(0.82, -0.47, 0.07));

  const glow = new THREE.MeshStandardMaterial({ color: 0xc6ff4d, emissive: 0xc6ff4d, emissiveIntensity: 0.9 });
  const antennae = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(0.15 * s, 1.48, 0);
    g.rotation.z = -0.4 * s;
    const stalk = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 8), limb);
    stalk.position.y = 0.15;
    const ball = mesh(new THREE.SphereGeometry(0.065, 12, 10), glow);
    ball.position.y = 0.32;
    g.add(stalk, ball);
    torso.add(g);
    return { g, s };
  });

  const boots = new THREE.MeshStandardMaterial({ color: 0x3d2c6b, roughness: 0.5 });
  return {
    body,
    torso,
    eyes: [big],
    arms: [-1, 1].map((s) => arm(torso, s, [0.45, 0.95, 0], limb, 0.3)),
    legs: [-1, 1].map((s) => leg(body, s, 0.38, 0.17, limb, boots)),
    bob: 0.06,
    carryStretch: 1.5,
    animate(a) {
      for (const { g, s } of antennae) {
        g.rotation.z = -0.4 * s + Math.sin(a.time * 3 + s) * 0.12 - a.stretch * 2 * s;
        g.rotation.x = a.squash * 0.7 + a.carry * 0.5;
      }
      glow.emissiveIntensity = 0.7 + Math.sin(a.time * 5) * 0.3;
    },
  };
}

// ── ডিনো: dinosaur ───────────────────────────────────────────────────────────
function dino(color: number): Rig {
  const base = new THREE.Color(color);
  const { body, torso } = frame();
  const skin = bellySkin(base, new THREE.Color(0xfff1b8), 0.3, 48, 100);
  const hide = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.45, sheen: 0.4, sheenColor: 0xffffff });
  const profile = smoothProfile([[0, 0.3], [0.38, 0.35], [0.52, 0.6], [0.52, 0.9], [0.45, 1.2], [0.36, 1.45], [0.2, 1.6], [0, 1.63]]);
  torso.add(mesh(new THREE.LatheGeometry(profile, 48), skin));

  const snout = mesh(new THREE.SphereGeometry(0.26, 24, 16), hide);
  snout.scale.set(1.1, 0.75, 0.9);
  snout.position.set(0, 1.12, -0.36);
  const inkMat = ink();
  for (const s of [-1, 1]) {
    const nostril = mesh(new THREE.SphereGeometry(0.02, 8, 6), inkMat, false);
    nostril.position.set(0.07 * s, 1.18, -0.585);
    torso.add(nostril);
  }
  const eyes = [-1, 1].map((s) => eye(0.14 * s, 1.36, -0.32, 0.1));
  torso.add(snout, ...eyes, smile(1.04, -0.565, 0.07));
  cheeks(torso, 0.3, 1.1, -0.36);

  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xff9f43, roughness: 0.45 });
  for (const y of [0.65, 0.9, 1.15, 1.38, 1.56]) {
    const spike = mesh(new THREE.ConeGeometry(0.07, 0.17, 10), spikeMat);
    const r = radiusAt(profile, y);
    spike.position.set(0, y, r - 0.02);
    spike.rotation.x = Math.PI / 2 - (y - 0.9) * 0.9; // tilt with the back's curve
    torso.add(spike);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.45, 0.38);
  for (const [r, y, z] of [[0.22, 0, 0.1], [0.17, -0.06, 0.32], [0.12, -0.11, 0.5], [0.08, -0.15, 0.64]]) {
    const seg = mesh(new THREE.SphereGeometry(r, 16, 12), hide);
    seg.position.set(0, y, z);
    tail.add(seg);
  }
  torso.add(tail);

  const toe = new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.7), roughness: 0.5 });
  return {
    body,
    torso,
    eyes,
    arms: [-1, 1].map((s) => arm(torso, s, [0.46, 0.92, -0.1], hide, 0.06)), // tiny T-rex arms
    legs: [-1, 1].map((s) => leg(body, s, 0.38, 0.2, hide, toe)),
    bob: 0.05,
    carryStretch: 3,
    animate(a) {
      tail.rotation.y = Math.sin(a.time * (a.walking ? 8 : 2.5)) * 0.35;
      tail.rotation.x = a.squash * 0.3 - a.stretch;
    },
  };
}

export const CHARACTERS = {
  bolu: { name: "বলু", kind: "প্রাণী", color: 0x4d7cfe, build: bolu },
  robo: { name: "রোবো", kind: "রোবট", color: 0xf2a93b, build: robo },
  miu: { name: "মিউ", kind: "বিড়াল", color: 0xff9a5c, build: mochi },
  chhatu: { name: "ছাতু", kind: "মাশরুম", color: 0xe63946, build: chhatu },
  jelly: { name: "জেলি", kind: "স্লাইম", color: 0x6fdc8c, build: jelly },
  berry: { name: "বেরি", kind: "ফল", color: 0xf0344a, build: berry },
  bhutu: { name: "ভূতু", kind: "ভূত", color: 0xece9ff, build: ghost },
  pengu: { name: "পেঙ্গু", kind: "পাখি", color: 0x2f3b69, build: pengu },
  juju: { name: "জুজু", kind: "এলিয়েন", color: 0xa66cff, build: alien },
  dino: { name: "ডিনো", kind: "ডাইনোসর", color: 0x58c46a, build: dino },
} satisfies Record<string, { name: string; kind: string; color: number; build: (color: number) => Rig }>;

export type CharacterId = keyof typeof CHARACTERS;
