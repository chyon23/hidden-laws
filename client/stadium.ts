import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// The stadium around the arena: tiered stands with an instanced crowd, bunting, floodlights,
// a scoreboard, and distant hills, trees and clouds. Everything repeated is an InstancedMesh,
// so the whole crowd is a handful of draw calls.

const ARENA_EDGE = 13.2; // just outside the 12.5 m walls
const TIERS = 5;
const TIER_DEPTH = 1.3;
const TIER_RISE = 0.7;
const SEAT_GAP = 0.85;

// Muted on purpose: the crowd is backdrop, so the arena, characters and egg keep the saturated colour.
const CROWD_COLORS = [0x8fa8d8, 0xd9a77a, 0xc98f8f, 0x9cc7a8, 0xb5a3d6, 0xe3c98d, 0x86b8bd, 0xd4a1b5, 0xa9b4c2, 0xc7b299];
const BUNTING_COLORS = [0xef6f6c, 0xffd166, 0x55c7d6, 0xffffff];

/** Small seeded random so the crowd looks the same on every load. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Stand {
  /** Where the stand's centre line starts, and which way "back" (away from the arena) points. */
  center: THREE.Vector3;
  back: THREE.Vector3;
  length: number;
  seat: number;
}

export function buildStadium(scene: THREE.Scene) {
  const rand = seeded(7);
  const stands: Stand[] = [
    { center: new THREE.Vector3(0, 0, -ARENA_EDGE), back: new THREE.Vector3(0, 0, -1), length: 28, seat: 0xc97b7b },
    { center: new THREE.Vector3(-ARENA_EDGE, 0, 0), back: new THREE.Vector3(-1, 0, 0), length: 26, seat: 0x6fa3ad },
    { center: new THREE.Vector3(ARENA_EDGE, 0, 0), back: new THREE.Vector3(1, 0, 0), length: 26, seat: 0xc9a65f },
  ];

  const concrete = new THREE.MeshStandardMaterial({ color: 0xe4ddd2, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 0.6, roughness: 0.35 });
  const seats: { pos: THREE.Vector3; yaw: number }[] = [];

  for (const st of stands) {
    const along = new THREE.Vector3(-st.back.z, 0, st.back.x); // direction the stand runs
    const yaw = Math.atan2(st.back.x, st.back.z); // rotates a box's depth (z) to point "back"
    const seatMat = new THREE.MeshStandardMaterial({ color: st.seat, roughness: 0.55 });
    for (let k = 0; k < TIERS; k++) {
      const h = (k + 1) * TIER_RISE;
      const mid = st.center.clone().addScaledVector(st.back, (k + 0.5) * TIER_DEPTH);
      const tier = new THREE.Mesh(new THREE.BoxGeometry(st.length, h, TIER_DEPTH), concrete);
      tier.position.set(mid.x, h / 2, mid.z);
      tier.rotation.y = yaw;
      tier.receiveShadow = true;
      scene.add(tier);
      const bench = new THREE.Mesh(new RoundedBoxGeometry(st.length - 0.4, 0.12, TIER_DEPTH * 0.55, 2, 0.05), seatMat);
      bench.position.set(mid.x, h + 0.06, mid.z).addScaledVector(st.back, 0.2);
      bench.rotation.y = yaw;
      scene.add(bench);

      // Spectators along this tier, with a few empty seats.
      const count = Math.floor((st.length - 1) / SEAT_GAP);
      for (let i = 0; i < count; i++) {
        if (rand() < 0.12) continue;
        const offset = (i - (count - 1) / 2) * SEAT_GAP + (rand() - 0.5) * 0.15;
        const pos = mid.clone().addScaledVector(along, offset).addScaledVector(st.back, 0.15);
        pos.y = h + 0.12;
        // Face the arena centre.
        seats.push({ pos, yaw: Math.atan2(pos.x, pos.z) });
      }
    }

    // Front railing: posts plus a top rail along the first tier.
    const railPos = st.center.clone().addScaledVector(st.back, 0.12);
    const posts = Math.floor(st.length / 1.6);
    const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), metal, posts);
    for (let i = 0; i < posts; i++) {
      const p = railPos.clone().addScaledVector(along, (i / (posts - 1) - 0.5) * (st.length - 0.4));
      postMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, TIER_RISE + 0.45, p.z));
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, st.length - 0.4, 10), metal);
    rail.position.set(railPos.x, TIER_RISE + 0.9, railPos.z);
    rail.rotation.set(Math.PI / 2, 0, 0);
    rail.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.atan2(along.x, along.z));
    scene.add(postMesh, rail);

    // Back wall with bunting strung along its top.
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(st.length, 1.2, 0.3), concrete);
    const wallPos = st.center.clone().addScaledVector(st.back, TIERS * TIER_DEPTH + 0.15);
    backWall.position.set(wallPos.x, TIERS * TIER_RISE + 0.6, wallPos.z);
    backWall.rotation.y = yaw;
    scene.add(backWall);
    addBunting(scene, wallPos.clone().setY(TIERS * TIER_RISE + 1.6), along, st.length, rand);
  }

  // Roof over the main (north) stand: depth, and shade on the crowd beneath it.
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b6b8c, roughness: 0.6 });
  const roofDepth = TIERS * TIER_DEPTH + 1.6;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(30, 0.35, roofDepth, 2, 0.12), roofMat);
  roof.position.set(0, TIERS * TIER_RISE + 4.6, -ARENA_EDGE - roofDepth / 2 + 0.6);
  roof.rotation.x = -0.08; // tilts up towards the arena
  roof.castShadow = true;
  scene.add(roof);
  for (const x of [-13, -4.5, 4.5, 13]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, TIERS * TIER_RISE + 4.6, 10), metal);
    pillar.position.set(x, (TIERS * TIER_RISE + 4.6) / 2, -ARENA_EDGE - TIERS * TIER_DEPTH - 0.4);
    pillar.castShadow = true;
    scene.add(pillar);
  }

  // ── Crowd (instanced): body, two eye whites, two pupils ──────────────────
  const n = seats.length;
  const bodies = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.28, 0.35, 4, 12),
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    n,
  );
  const whites = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }), n * 2);
  const pupils = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2b2546 }), n * 2);
  for (const m of [bodies, whites, pupils]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
  }
  const color = new THREE.Color();
  seats.forEach((_, i) => bodies.setColorAt(i, color.setHex(CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)])));

  bodies.receiveShadow = true; // the roof shades the north stand

  // Per-spectator base transform and personality: sizes and builds vary so it reads as a crowd.
  const base = seats.map(({ pos, yaw }) => {
    const s = 0.85 + rand() * 0.33;
    return new THREE.Matrix4().compose(
      pos,
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + (rand() - 0.5) * 0.3),
      new THREE.Vector3(s * (0.9 + rand() * 0.25), s * (0.85 + rand() * 0.3), s),
    );
  });
  const phase = seats.map(() => rand() * Math.PI * 2);
  const angle = seats.map(({ pos }) => Math.atan2(pos.x, -pos.z)); // around the arena, for the wave
  const local = {
    body: new THREE.Matrix4().makeTranslation(0, 0.455, 0),
    eyes: [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(0.1 * s, 0.66, -0.235)),
    pupils: [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(0.1 * s, 0.66, -0.285)),
  };

  // ── Floodlights, scoreboard, scenery ───────────────────────────────────
  for (const [x, z] of [[-17, -17], [17, -17], [-17, 15], [17, 15]]) scene.add(floodlight(x, z));
  scene.add(scoreboard());
  const clouds = addScenery(scene, rand);

  const m = new THREE.Matrix4();
  const lift = new THREE.Matrix4();
  const squash = new THREE.Matrix4();
  const eyeScale = new THREE.Vector3();
  let cheer = 0;
  let nextWave = 4;
  let waveStart = -100;
  const WAVE_SPEED = 1.6; // radians per second around the arena

  const api = {
    /** Make the whole crowd jump for a few seconds. */
    cheer() {
      cheer = 1;
    },
    update(t: number, dt: number) {
      cheer = Math.max(0, cheer - dt / 5);
      if (t > nextWave) {
        waveStart = t;
        nextWave = t + 16;
      }
      const front = -Math.PI + (t - waveStart) * WAVE_SPEED; // wave sweeps from one side round to the other
      for (let i = 0; i < n; i++) {
        const d = Math.atan2(Math.sin(angle[i] - front), Math.cos(angle[i] - front));
        const wave = Math.exp(-d * d * 6) * 0.55;
        const jump = Math.abs(Math.sin(t * 9 + phase[i])) * 0.45 * cheer;
        const idle = (Math.sin(t * 2.2 + phase[i]) + 1) * 0.02;
        const hop = Math.max(wave, jump) + idle;
        const stretch = 1 + hop * 0.35;
        lift.makeTranslation(0, hop, 0).multiply(base[i]);
        squash.makeScale(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
        bodies.setMatrixAt(i, m.multiplyMatrices(lift, local.body).multiply(squash));
        // Blink: squash the eyes now and then.
        const blink = Math.sin(t * 0.9 + phase[i] * 3) > 0.985 ? 0.15 : 1;
        for (let e = 0; e < 2; e++) {
          whites.setMatrixAt(i * 2 + e, m.multiplyMatrices(lift, local.eyes[e]).scale(eyeScale.set(1, blink * 1.2, 0.6)));
          pupils.setMatrixAt(i * 2 + e, m.multiplyMatrices(lift, local.pupils[e]).scale(eyeScale.set(1, blink, 0.6)));
        }
      }
      bodies.instanceMatrix.needsUpdate = whites.instanceMatrix.needsUpdate = pupils.instanceMatrix.needsUpdate = true;
      for (const c of clouds) c.position.x = ((c.userData.x0 + t * c.userData.speed + 80) % 160) - 80;
    },
  };
  api.update(0, 0); // place everyone even on pages that never animate
  return api;
}

function addBunting(scene: THREE.Scene, start: THREE.Vector3, along: THREE.Vector3, length: number, rand: () => number) {
  const flags = Math.floor(length / 0.7);
  const tri = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.22, 0, 0), new THREE.Vector3(0.22, 0, 0), new THREE.Vector3(0, -0.45, 0)]);
  tri.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), flags);
  const yaw = Math.atan2(along.x, along.z) - Math.PI / 2;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const c = new THREE.Color();
  for (let i = 0; i < flags; i++) {
    const u = i / (flags - 1) - 0.5;
    const p = start.clone().addScaledVector(along, u * length);
    p.y -= Math.cos(u * Math.PI * 4) * 0.25; // gentle sag between posts
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
    mesh.setColorAt(i, c.setHex(BUNTING_COLORS[i % BUNTING_COLORS.length]));
  }
  scene.add(mesh);
}

function floodlight(x: number, z: number) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 0.6, roughness: 0.35 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 13, 12), metal);
  pole.position.y = 6.5;
  const head = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.6, 0.4, 2, 0.1), metal);
  head.position.y = 13.4;
  const lamps = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xfffbe6, emissive: 0xfff3c4, emissiveIntensity: 1.5 }),
  );
  lamps.position.set(0, 13.4, 0.21);
  g.add(pole, head, lamps);
  g.position.set(x, 0, z);
  g.lookAt(0, 0, 0); // +z, and so the lamps, face the arena
  return g;
}

function scoreboard() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, "#7a6cf0");
  grad.addColorStop(1, "#ef6f6c");
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = "#ffffff";
  g.font = "800 120px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("HIDDEN LAWS", 512, 120);
  g.font = "600 44px 'Nirmala UI', 'Noto Sans Bengali', sans-serif";
  g.fillText("নিয়ম খোঁজো · ডিম তোলো", 512, 210);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const board = new THREE.Group();
  const frame = new THREE.Mesh(new RoundedBoxGeometry(10.6, 2.9, 0.4, 3, 0.15), new THREE.MeshStandardMaterial({ color: 0x2b2546, roughness: 0.5 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.z = 0.21;
  const legMat = new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 0.6, roughness: 0.35 });
  for (const x of [-4, 4]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4, 10), legMat);
    leg.position.set(x, -3.1, 0); // down into the stand's back wall
    board.add(leg);
  }
  board.add(frame, face);
  board.position.set(0, 4 * 0.7 + 6.3, -ARENA_EDGE - TIERS * TIER_DEPTH - 0.6);
  return board;
}

function addScenery(scene: THREE.Scene, rand: () => number) {
  // Rolling hills on the horizon.
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x6dbb72, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.7 + (i / 8) * Math.PI * 1.4; // an arc behind the stands; 0 = straight ahead (north)
    const r = 52 + rand() * 10;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(14 + rand() * 8, 24, 12), hillMat);
    hill.scale.y = 0.45;
    hill.position.set(Math.sin(a) * r, -3, -Math.cos(a) * r);
    scene.add(hill);
  }

  // Trees between the stands and the hills (instanced trunks and crowns).
  const treeCount = 46;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.9 }), treeCount);
  const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1.2, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.8 }), treeCount);
  const c = new THREE.Color();
  let i = 0;
  while (i < treeCount) {
    const a = rand() * Math.PI * 2;
    const r = 25 + rand() * 16;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (z > 18) continue; // keep the view behind the camera clear; every instance must be placed
    const s = 0.8 + rand() * 0.8;
    trunks.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 0.8 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    crowns.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 2.4 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.15, s)));
    crowns.setColorAt(i, c.setHex([0x4caf50, 0x5cc96b, 0x7bd389, 0x3f9c4b][Math.floor(rand() * 4)]));
    i++;
  }
  scene.add(trunks, crowns);

  // A far ground disc so the world doesn't end at the arena floor.
  const field = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshStandardMaterial({ color: 0x86cf8c, roughness: 1 }));
  field.rotation.x = -Math.PI / 2;
  field.position.y = -0.02;
  scene.add(field);

  // Puffy clouds that drift across the sky.
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 7; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2 + rand() * 1.5, 14, 10), cloudMat);
      puff.position.set(k * 2.2 - 4.4, rand() * 1.2, rand() * 1.5);
      cloud.add(puff);
    }
    cloud.userData = { x0: rand() * 160 - 80, speed: 0.6 + rand() * 0.6 };
    cloud.position.set(0, 24 + rand() * 8, -45 - rand() * 25);
    scene.add(cloud);
    clouds.push(cloud);
  }
  return clouds;
}
