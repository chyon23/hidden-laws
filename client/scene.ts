import * as THREE from "three";
import { MAP } from "../shared/map";
import type { Theme } from "./themes";
import type { Quality } from "./quality";
import { createSky } from "./art/sky";
import { buildField } from "./art/field";
import { buildTower } from "./art/tower";
import { buildStadium } from "./art/stadium";
import { buildScenery } from "./art/scenery";
import { canvasTexture } from "./art/textures";

// Assembles the world from the theme: sky, light, field, tower, stadium and scenery.
// This file never asks which theme is active; it only reads the theme's values.

const SHADOW_HALF = 15; // metres the sun's shadow covers around the player: crisp detail where you are

export function buildScene(renderer: THREE.WebGLRenderer, theme: Theme, quality: Quality) {
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the field's colours saturated
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft was removed in this three.js and fell back to this anyway

  const scene = new THREE.Scene();
  const sky = createSky(theme);
  scene.add(sky.dome);
  scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far);

  // Image-based light rendered from this theme's own sky plus a ground-coloured floor, so
  // reflections and ambient match what you see.
  const envScene = new THREE.Scene();
  envScene.add(createSky(theme).dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(300, 32), new THREE.MeshBasicMaterial({ color: theme.fill.ground }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1;
  envScene.add(floor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02, 0.1, 1000).texture;
  scene.environmentIntensity = theme.iblIntensity;
  pmrem.dispose();

  // Warm key sun with stable shadows that follow the player; cool sky fill.
  scene.add(new THREE.HemisphereLight(theme.fill.sky, theme.fill.ground, theme.fill.intensity));
  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
  Object.assign(sun.shadow.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: 90 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const sunDir = sky.sunDir.clone();
  const texel = (SHADOW_HALF * 2) / quality.shadowMap;
  const focus = new THREE.Vector3();

  const field = buildField(scene, theme, quality);
  const tower = buildTower(scene, theme);
  const stadium = buildStadium(scene, theme, quality);
  const scenery = buildScenery(scene, theme, quality);

  // Baked contact shadow where the staircase meets the turf.
  for (const b of MAP.boxes) if (b.kind === "step" || b.kind === "tower") scene.add(aoDecal(b.half[0] * 2, b.half[2] * 2, 0.9, b.center[0], b.center[2]));

  return {
    scene,
    cheer: stadium.cheer,
    /** Keeps the shadow camera centred on the player, snapped to whole texels so edges don't crawl. */
    focus(x: number, z: number) {
      focus.set(Math.round(x / texel) * texel, 0, Math.round(z / texel) * texel);
    },
    update(t: number, dt: number) {
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(sunDir, 45);
      sky.update(t);
      field.update(t);
      tower.update(t);
      stadium.update(t, dt);
      scenery.update(t);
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
    g.fillStyle = "rgba(20, 30, 40, 0.5)";
    g.fillRect(spread * px, spread * px, w * px, d * px);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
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
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  return blob;
}
