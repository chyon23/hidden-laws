import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MAP, topOf } from "../shared/map";
import { buildStadium } from "./stadium";

// Art direction: a sunny toy-box playground — soft pastel arena, candy-coloured rounded blocks.
export const PALETTE = {
  skyTop: "#7fb8ff",
  skyHorizon: "#ffe9d2",
  floorA: "#69b46e",
  floorB: "#76c07a",
  wall: 0xfff4e3,
  steps: [0xffd166, 0xf79d65, 0xef6f6c],
  tower: 0x7a6cf0,
  gold: 0xffc83d,
  red: 0xff5a5f,
  green: 0x2ec4b6,
};

const STEP_COLORS: Record<string, number> = {
  "step-1": PALETTE.steps[0],
  "step-2": PALETTE.steps[1],
  "step-3": PALETTE.steps[2],
  tower: PALETTE.tower,
};
const WALL_VISUAL_HEIGHT = 1; // the collider is taller; low bumpers keep the camera's view clear

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const shadowed = <T extends THREE.Object3D>(o: T, cast = true) => {
  o.castShadow = cast;
  o.receiveShadow = true;
  return o;
};

export function buildScene(renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the candy colours saturated (ACES washes them out)
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft was removed in this three.js and fell back to this anyway

  const scene = new THREE.Scene();
  scene.background = canvasTexture(4, 256, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyHorizon);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
  });
  scene.fog = new THREE.Fog(PALETTE.skyHorizon, 45, 110); // far enough to see the stands and hills

  // Image-based light for soft reflections, plus a warm sun that casts shadows.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  scene.add(new THREE.HemisphereLight(0xd6ecff, 0x6fae7a, 0.5));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(8, 18, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 60 }); // covers the stands too
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // Stadium turf: mowing stripes plus fine grain, so it reads as grass rather than a test grid.
  const floorTex = canvasTexture(512, 512, (g) => {
    g.fillStyle = PALETTE.floorA;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = PALETTE.floorB;
    g.fillRect(0, 256, 512, 256);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,40,0,0.06)";
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(2, 6); // 2 m stripes across the arena

  for (const b of MAP.boxes) {
    const [hx, hy, hz] = b.half;
    if (b.kind === "ground") {
      const ground = new THREE.Mesh(
        new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }),
      );
      ground.position.set(...b.center);
      scene.add(shadowed(ground, false));
    } else if (b.kind === "wall") {
      const wall = new THREE.Mesh(
        new RoundedBoxGeometry(hx * 2, WALL_VISUAL_HEIGHT, hz * 2, 3, 0.2),
        new THREE.MeshStandardMaterial({ color: PALETTE.wall, roughness: 0.6 }),
      );
      wall.position.set(b.center[0], WALL_VISUAL_HEIGHT / 2, b.center[2]);
      scene.add(shadowed(wall));
    } else {
      const block = new THREE.Mesh(
        new RoundedBoxGeometry(hx * 2, hy * 2, hz * 2, 4, 0.18),
        new THREE.MeshStandardMaterial({ color: STEP_COLORS[b.id], roughness: 0.45 }),
      );
      block.position.set(...b.center);
      scene.add(shadowed(block));
      if (b.checkpoint) scene.add(stepNumber(b.checkpoint, b.center[0], b.center[1], b.center[2] + hz + 0.01));
    }
  }

  // Painted lines: boundary, and a start ring where the players spawn.
  const paint = new THREE.MeshBasicMaterial({ color: 0xf7f7f2, transparent: true, opacity: 0.85 });
  const B = 11.2;
  for (const [x, z, w, d] of [[0, -B, 2 * B, 0.1], [0, B, 2 * B, 0.1], [-B, 0, 0.1, 2 * B], [B, 0, 0.1, 2 * B]]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paint);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.006, z);
    scene.add(line);
  }
  const startRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.15, 64), paint);
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.set(MAP.playerSpawn[0], 0.006, MAP.playerSpawn[2]);
  scene.add(startRing);

  // Baked contact AO: a soft dark falloff wherever a block or wall meets the floor.
  for (const b of MAP.boxes) {
    if (b.kind === "ground") continue;
    scene.add(aoDecal(b.half[0] * 2, b.half[2] * 2, b.kind === "wall" ? 0.6 : 0.9, b.center[0], b.center[2]));
  }

  const tower = MAP.boxes.find((b) => b.kind === "tower")!;
  const top = topOf(tower);
  // Gold ring on the tower top: "put the egg here".
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.9, 48),
    new THREE.MeshStandardMaterial({ color: PALETTE.gold, emissive: PALETTE.gold, emissiveIntensity: 0.35 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(tower.center[0], top + 0.01, tower.center[2]);
  scene.add(ring);

  const flag = buildFlag();
  flag.position.set(tower.center[0] + 1.1, top, tower.center[2] - 1.1);
  scene.add(flag);

  const pads = MAP.tiles.map((t) => {
    const sides = t.shape === "triangle" ? 3 : 40;
    const color = t.color === "red" ? PALETTE.red : PALETTE.green;
    const pad = new THREE.Group();
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(t.radius * 1.15, t.radius * 1.15, 0.04, sides),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    );
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.35 });
    const face = new THREE.Mesh(new THREE.CylinderGeometry(t.radius, t.radius, 0.07, sides), mat);
    pad.add(shadowed(rim, false), shadowed(face, false));
    pad.position.set(t.at[0], 0.02, t.at[1]);
    scene.add(pad);
    return mat;
  });

  const stadium = buildStadium(scene);

  return {
    scene,
    cheer: stadium.cheer,
    update(t: number, dt: number) {
      stadium.update(t, dt);
      flag.userData.cloth.rotation.y = Math.sin(t * 3) * 0.25;
      for (const m of pads) m.emissiveIntensity = 0.2 + Math.sin(t * 2.5) * 0.1;
      ring.rotation.z = t * 0.5;
    },
  };
}

/** A soft dark rectangle under a w × d footprint, fading out over `spread` metres. */
function aoDecal(w: number, d: number, spread: number, x: number, z: number) {
  const W = w + spread * 2;
  const D = d + spread * 2;
  const px = 64 / Math.max(W, D); // texture pixels per metre (keeps the blur in proportion)
  const tex = canvasTexture(Math.ceil(W * px) + 2, Math.ceil(D * px) + 2, (g) => {
    g.filter = `blur(${spread * px * 0.45}px)`;
    g.fillStyle = "rgba(20, 30, 40, 0.55)";
    g.fillRect(spread * px, spread * px, w * px, d * px);
  });
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.set(x, 0.008, z);
  return decal;
}

/** Soft round contact shadow for characters; grounds them even where the sun shadow is thin. */
export function blobShadow() {
  const tex = canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(20,30,40,0.5)");
    r.addColorStop(1, "rgba(20,30,40,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  return blob;
}

function stepNumber(n: number, x: number, y: number, z: number) {
  const tex = canvasTexture(128, 128, (g) => {
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.beginPath();
    g.arc(64, 64, 58, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3d3466";
    g.font = "bold 84px 'Nirmala UI', 'Noto Sans Bengali', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("০১২৩"[n], 64, 70);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  sign.position.set(x, y, z);
  return sign;
}

function buildFlag() {
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.8, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.3, roughness: 0.3 }),
  );
  pole.position.y = 0.9;
  const cloth = new THREE.Group();
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.8, -0.25), new THREE.Vector2(0, -0.5)]);
  const tri = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color: PALETTE.gold, side: THREE.DoubleSide, roughness: 0.5 }),
  );
  cloth.add(tri);
  cloth.position.y = 1.75;
  flag.add(shadowed(pole), cloth);
  flag.userData.cloth = cloth;
  return flag;
}
