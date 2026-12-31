import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MAP, topOf } from "../../shared/map";
import { seeded } from "../../shared/random";
import type { Theme } from "../themes";
import { cached, canvasTexture, fineHeight, normalMap, variationMap, woodHeight } from "./textures";

// The stair tower, the hero landmark. Each block keeps its collider's exact size and top surface;
// trims sit flush with the top or on the sides, so what you see is what you stand on.

const BLOCKS = ["step-1", "step-2", "step-3", "tower"].map((id) => MAP.boxes.find((b) => b.id === id)!);

function blockMaterial(i: number, color: number) {
  const tint = new THREE.Color(color);
  if (i === 0) {
    // Painted wood: grain shows through the paint.
    const h = woodHeight(256, 3);
    const map = cached("wood-var", () => variationMap(h, 256, 0.86));
    const nrm = cached("wood-nrm", () => normalMap(h, 256, 2.2));
    for (const t of [map, nrm]) t.repeat.set(1.5, 1.5);
    return new THREE.MeshPhysicalMaterial({ color: tint, map, normalMap: nrm, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.62, clearcoat: 0.15 });
  }
  if (i === 1) {
    // Felt: soft and fuzzy, catches light at grazing angles.
    const nrm = cached("felt-nrm", () => normalMap(fineHeight(256, 64, 21), 256, 1.4));
    nrm.repeat.set(5, 5); // box faces span 0–1 in uv: repeat so the weave is fine
    return new THREE.MeshPhysicalMaterial({ color: tint, normalMap: nrm, roughness: 0.96, sheen: 1, sheenRoughness: 0.55, sheenColor: tint.clone().lerp(new THREE.Color(0xffffff), 0.45) });
  }
  if (i === 2) {
    // Rubber: matte with a fine pebbled grain.
    const nrm = cached("rubber-nrm", () => normalMap(fineHeight(256, 48, 31), 256, 2.5));
    nrm.repeat.set(5, 5);
    return new THREE.MeshPhysicalMaterial({ color: tint, normalMap: nrm, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.78, sheen: 0.25 });
  }
  // Glazed vinyl summit.
  return new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
}

function plaque(n: number, accent: number) {
  const tex = canvasTexture(256, 256, (g) => {
    g.fillStyle = "#fff6e6";
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = `#${new THREE.Color(accent).getHexString()}`;
    g.beginPath();
    g.arc(128, 128, 104, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#2b2546";
    g.font = "bold 150px 'Nirmala UI', 'Noto Sans Bengali', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("০১২৩"[n], 128, 140);
  });
  // A raised cream disc with the numbered face on a plane in front of it (faces +z, the field).
  const disc = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 40), new THREE.MeshPhysicalMaterial({ color: 0xfff3dc, roughness: 0.5, clearcoat: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.36, 40), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.4 }));
  face.position.z = 0.026;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  disc.add(rim, face);
  return disc;
}

export function buildTower(scene: THREE.Scene, theme: Theme) {
  const group = new THREE.Group();
  const rand = seeded(13);
  const trimMat = (hex: number) => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.4, clearcoat: 0.5 });
  const baseMat = new THREE.MeshPhysicalMaterial({ color: 0x3a3352, roughness: 0.7 });

  BLOCKS.forEach((b, i) => {
    const style = theme.tower[i];
    const [hx, hy, hz] = b.half;
    const body = new THREE.Mesh(new RoundedBoxGeometry(hx * 2, hy * 2, hz * 2, 4, 0.07), blockMaterial(i, style.body));
    body.position.set(...b.center);
    body.castShadow = body.receiveShadow = true;
    group.add(body);
    const top = topOf(b);
    // Trim: a bevelled band just under the top edge on all four sides (flush with the top, 3 cm proud).
    const trim = trimMat(style.trim);
    for (const [w, d, x, z] of [
      [hx * 2 + 0.06, 0.06, 0, hz + 0.0],
      [hx * 2 + 0.06, 0.06, 0, -hz],
      [0.06, hz * 2 + 0.06, hx, 0],
      [0.06, hz * 2 + 0.06, -hx, 0],
    ]) {
      const bar = new THREE.Mesh(new RoundedBoxGeometry(w, 0.12, d, 2, 0.025), trim);
      bar.position.set(b.center[0] + x, top - 0.07, b.center[2] + z);
      bar.castShadow = true;
      group.add(bar);
    }
    // Corner posts in the trim colour frame each block like a crafted crate.
    const postH = hy * 2 - 0.16;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.13, postH, 0.13, 2, 0.04), trim);
      post.position.set(b.center[0] + sx * (hx - 0.02), b.center[1] - hy + 0.06 + postH / 2, b.center[2] + sz * (hz - 0.02));
      post.castShadow = true;
      group.add(post);
    }
    // A lighter tread plate on top (6 mm: the walking surface stays the collider's).
    const tread = new THREE.Mesh(
      new RoundedBoxGeometry(hx * 2 - 0.5, 0.012, hz * 2 - 0.5, 2, 0.005),
      new THREE.MeshPhysicalMaterial({ color: new THREE.Color(style.body).lerp(new THREE.Color(0xffffff), 0.28), roughness: 0.7, sheen: 0.3 }),
    );
    tread.position.set(b.center[0], top + 0.006, b.center[2]);
    tread.receiveShadow = true;
    group.add(tread);
    // Dark plinth at the base, so each block sits on the ground.
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(hx * 2 + 0.05, 0.1, hz * 2 + 0.05, 2, 0.03), baseMat);
    plinth.position.set(b.center[0], b.center[1] - hy + 0.05, b.center[2]);
    group.add(plinth);
    if (b.checkpoint) {
      const p = plaque(b.checkpoint, style.body);
      p.position.set(b.center[0], b.center[1] - (hy > 0.6 ? 0.1 : 0.02), b.center[2] + hz + 0.03);
      p.scale.setScalar(hy < 0.6 ? 0.95 : 1.35); // step 1 is only 1 m tall
      group.add(p);
    }
  });

  // ---- Summit nest: woven twigs round a glowing bowl, a soft beam above, gold flags. ----
  const tower = BLOCKS[3];
  const top = topOf(tower);
  const [cx, , cz] = tower.center;
  const twigCount = 90;
  const twigs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 5), new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.85 }), twigCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let k = 0; k < twigCount; k++) {
    const a = (k / twigCount) * Math.PI * 2 + rand() * 0.2;
    const r = 0.82 + rand() * 0.14;
    const y = top + 0.04 + (k % 3) * 0.045;
    q.setFromEuler(new THREE.Euler(Math.PI / 2 + (rand() - 0.5) * 0.5, 0, a + Math.PI / 2 + (rand() - 0.5) * 0.6, "YXZ"));
    m.compose(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r), q, new THREE.Vector3(1, 0.8 + rand() * 0.5, 1));
    twigs.setMatrixAt(k, m);
  }
  twigs.castShadow = true;
  group.add(twigs);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.78, 48),
    new THREE.MeshStandardMaterial({ color: theme.nestGlow, emissive: theme.nestGlow, emissiveIntensity: 1.6, roughness: 0.6 }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(cx, top + 0.012, cz);
  group.add(glow);
  // Light beam: an open cylinder with a vertical fade, additive, no depth write. Cheap "volumetric".
  const beamTex = canvasTexture(4, 128, (g) => {
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, "rgba(255,226,150,0.28)");
    grad.addColorStop(0.3, "rgba(255,226,150,0.08)");
    grad.addColorStop(1, "rgba(255,226,150,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
  });
  beamTex.wrapS = beamTex.wrapT = THREE.ClampToEdgeWrapping;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.5, 4.5, 32, 1, true),
    new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beam.position.set(cx, top + 2.25, cz);
  group.add(beam);

  const flags: THREE.Object3D[] = [];
  for (const [sx, sz] of [[1, -1], [-1, -1]]) {
    const f = pennant(theme.gold);
    f.position.set(cx + sx * (tower.half[0] - 0.15), top, cz + sz * (tower.half[2] - 0.15));
    group.add(f);
    flags.push(f.userData.cloth);
  }

  scene.add(group);
  return {
    update(t: number) {
      (glow.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4 + Math.sin(t * 2) * 0.25;
      flags.forEach((f, i) => (f.rotation.y = Math.sin(t * 2.6 + i) * 0.3));
    },
  };
}

function pennant(color: number) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 10), new THREE.MeshStandardMaterial({ color: 0xd9dfe6, metalness: 1, roughness: 0.35 }));
  pole.position.y = 1.05;
  pole.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.3 }));
  knob.position.y = 2.12;
  const cloth = new THREE.Group();
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.9, -0.22), new THREE.Vector2(0, -0.48)]);
  cloth.add(new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshPhysicalMaterial({ color, side: THREE.DoubleSide, roughness: 0.6, sheen: 0.8 })));
  cloth.position.y = 2.0;
  g.add(pole, knob, cloth);
  g.userData.cloth = cloth;
  return g;
}
