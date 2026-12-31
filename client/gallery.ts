import * as THREE from "three";
import { buildScene } from "./scene";
import { loadTheme } from "./themes";
import { initialQuality } from "./quality";
import { createAvatar, createEgg } from "./avatar";
import { CHARACTERS } from "./characters";
import type { CharacterId } from "./characters";

// Art-iteration page: all characters side by side, facing the camera, idling.
const carry = new URLSearchParams(location.search).has("carry");
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const { scene } = buildScene(renderer, await loadTheme(), initialQuality());

const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 5.2, 16);
camera.lookAt(0, 1, 5.5);

// Rows of five, back rows further away so every face shows.
const ids = Object.keys(CHARACTERS) as CharacterId[];
const cast = ids.map((id, i) => {
  const a = createAvatar(id);
  scene.add(a.root);
  const x = ((i % 5) - 2) * 1.7;
  const z = 7 - Math.floor(i / 5) * 3;
  const egg = carry ? createEgg() : undefined;
  if (egg) scene.add(egg.translateX(x).translateY(2.1).translateZ(z));
  return { a, x, z };
});

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.1);
  last = now;
  for (const { a, x, z } of cast) a.update({ x, y: 0.9, z, grounded: true, fx: 0, fz: 1 }, carry, dt);
  renderer.render(scene, camera);
});
