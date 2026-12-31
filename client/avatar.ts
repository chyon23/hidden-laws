import * as THREE from "three";
import type { PlayerSnapshot } from "../server/world";

/** What the avatar needs from the world; size and sleep are optional for the gallery page. */
type Pose = Pick<PlayerSnapshot, "x" | "y" | "z" | "grounded" | "fx" | "fz"> & Partial<Pick<PlayerSnapshot, "size" | "asleep">>;
import { CHARACTERS } from "./characters";
import type { CharacterId } from "./characters";

const FEET_Y = -0.9; // bottom of the 1.8 m physics capsule, relative to its centre

// Fresnel rim light on characters and the egg: a soft bright edge that lifts them off the field.
const rim = { value: new THREE.Color(0xfff1d8) };
export const setRimColor = (hex: number) => rim.value.set(hex);
function addRim(mat: THREE.Material, strength: number) {
  if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent) return;
  mat.onBeforeCompile = (s) => {
    s.uniforms.rimColor = rim;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rimColor;")
      .replace(
        "#include <opaque_fragment>",
        `float rimF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
        outgoingLight += rimColor * rimF * ${strength.toFixed(2)};
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `rim${strength}`;
}

/** What every character model hands to the shared animation. Model faces -z; y = 0 at the feet. */
export interface Rig {
  /** Pivot at the feet: squash and bob are applied here. */
  body: THREE.Group;
  /** Leans and waddles. */
  torso: THREE.Group;
  /** Squashed on the y axis to blink. */
  eyes: THREE.Object3D[];
  /** Shoulder pivots; arms hang down and go up over the head to carry the egg. */
  arms: { pivot: THREE.Group; side: number }[];
  /** Hip pivots that swing while walking. */
  legs: THREE.Group[];
  /** Walk bob height in metres. */
  bob: number;
  /** How far the arms stretch while carrying (1 = no stretch). */
  carryStretch: number;
  /** Per-character extras: tail wag, blinking lights, wobble. */
  animate?: (a: AnimState) => void;
}

export interface AnimState {
  time: number;
  dt: number;
  walking: boolean;
  phase: number;
  grounded: boolean;
  squash: number;
  stretch: number;
  /** 0 → 1 while picking up the egg. */
  carry: number;
}

export function createAvatar(kind: CharacterId, color?: number) {
  const def = CHARACTERS[kind];
  const rig = def.build(color ?? def.color);
  rig.body.traverse((o) => o instanceof THREE.Mesh && [o.material].flat().forEach((m: THREE.Material) => addRim(m, 0.32)));
  const root = new THREE.Group();
  rig.body.position.y = FEET_Y;
  root.add(rig.body);

  const eyeY = rig.eyes.map((e) => e.scale.y);
  const s: AnimState = { time: 0, dt: 0, walking: false, phase: 0, grounded: true, squash: 0, stretch: 0, carry: 0 };
  let yaw = 0;
  let wasGrounded = true;
  let blinkIn = 2 + Math.random() * 3;
  let last: THREE.Vector3 | undefined;
  let shownSize = 1;
  let sizeVel = 0;

  return {
    root,
    /** Returns true on the frame the character lands. */
    update(p: Pose, holding: boolean, frameDt: number) {
      const dt = Math.max(frameDt, 0); // a negative step would make the easing diverge
      s.time += dt;
      s.dt = dt;
      root.position.set(p.x, p.y, p.z);
      // Size laws: ease to the new size with a little overshoot, so it reads as a "pop".
      sizeVel += ((p.size ?? 1) - shownSize) * 180 * dt;
      sizeVel *= Math.exp(-dt * 14);
      shownSize += sizeVel * dt;
      root.scale.setScalar(shownSize);
      last ??= new THREE.Vector3(p.x, p.y, p.z);
      const speed = Math.hypot(p.x - last.x, p.z - last.z) / Math.max(dt, 1e-3);
      const vy = (p.y - last.y) / Math.max(dt, 1e-3);
      last.set(p.x, p.y, p.z);
      const ease = (rate: number) => 1 - Math.exp(-dt * rate);

      // Turn towards the walking direction, the short way round.
      if (Math.hypot(p.fx, p.fz) > 0.01) {
        const target = Math.atan2(-p.fx, -p.fz);
        yaw += Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) * ease(14);
        root.rotation.y = yaw;
      }

      const landed = p.grounded && !wasGrounded;
      wasGrounded = p.grounded;
      s.grounded = p.grounded;
      if (landed) s.squash = 1;
      s.squash *= Math.exp(-dt * 9);

      s.walking = p.grounded && speed > 0.5;
      if (s.walking) s.phase += dt * speed * 3;
      const swing = s.walking ? Math.sin(s.phase) : 0;
      s.stretch = p.grounded ? 0 : THREE.MathUtils.clamp(vy / 40, -0.08, 0.12);
      const breathe = Math.sin(s.time * 2.2) * 0.015;
      s.carry += ((holding ? 1 : 0) - s.carry) * ease(12);

      const { body, torso } = rig;
      body.position.y = FEET_Y + (s.walking ? Math.abs(Math.sin(s.phase)) * rig.bob : 0);
      body.scale.set(1 + s.squash * 0.22 - s.stretch, 1 - s.squash * 0.25 + s.stretch + breathe, 1 + s.squash * 0.22 - s.stretch);
      torso.rotation.x = s.walking ? -0.1 : 0;
      torso.rotation.z = s.walking ? Math.sin(s.phase) * 0.04 : 0; // waddle

      rig.legs.forEach((leg, i) => {
        const dir = i === 0 ? 1 : -1;
        leg.rotation.x = p.grounded ? swing * 0.7 * dir : dir > 0 ? -0.5 : 0.3;
      });
      for (const { pivot, side } of rig.arms) {
        pivot.rotation.x = THREE.MathUtils.lerp(-swing * 0.6 * side, Math.PI * 0.95, s.carry);
        pivot.rotation.z = THREE.MathUtils.lerp(0.25 * side + (p.grounded ? 0 : 0.6 * side), -0.3 * side, s.carry);
        pivot.scale.y = 1 + s.carry * (rig.carryStretch - 1);
      }

      blinkIn -= dt;
      const lid = blinkIn < 0 || p.asleep ? 0.1 : 1; // asleep: eyes shut
      if (blinkIn < -0.12) blinkIn = 2 + Math.random() * 3;
      rig.eyes.forEach((e, i) => (e.scale.y = eyeY[i] * lid));

      rig.animate?.(s);
      return landed;
    },
  };
}

/** Egg-shaped lathe, a little wider at the bottom. */
export function createEgg() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 32; i++) {
    const t = (i / 32) * Math.PI;
    const r = Math.sin(t) * 0.33 * (1 + 0.12 * Math.cos(t));
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), -Math.cos(t) * 0.42));
  }
  // Porcelain-like shell with fine speckles; a faint warm inner glow stands in for subsurface light.
  const speckles = document.createElement("canvas");
  speckles.width = 256;
  speckles.height = 128;
  const g = speckles.getContext("2d")!;
  g.fillStyle = "#fff6e6";
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(150, 110, 70, ${0.08 + Math.random() * 0.12})`;
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 128, 0.6 + Math.random() * 1.4, 0, Math.PI * 2);
    g.fill();
  }
  const map = new THREE.CanvasTexture(speckles);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshPhysicalMaterial({
    map,
    roughness: 0.38,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    sheen: 0.6,
    sheenColor: 0xffe2b8,
    emissive: 0xffd9a0,
    emissiveIntensity: 0.07,
  });
  addRim(mat, 0.45);
  const egg = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), mat);
  egg.castShadow = true;
  return egg;
}
