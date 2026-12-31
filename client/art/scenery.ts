import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_HALF } from "../../shared/map";
import { seeded } from "../../shared/random";
import type { Theme } from "../themes";

// Beyond the stadium: rolling hills displaced by noise, instanced trees, and ambient particles in
// the air (pollen in the sunny theme). Kept soft and lower in contrast than the field.

const INNER = 36; // just outside the stands' back walls
const OUTER = 170;

export function buildScenery(scene: THREE.Scene, theme: Theme, quality: { trees: number; particles: number }) {
  const rand = seeded(29);
  const phase = [rand(), rand(), rand(), rand()].map((r) => r * Math.PI * 2); // random hill layout, same every load
  const ph = (k: number) => phase[k];
  const height = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    const ramp = THREE.MathUtils.smoothstep(r, INNER, INNER + 30);
    const h = Math.sin(x * 0.045 + ph(0)) * Math.cos(z * 0.05 + ph(1)) * 6 + Math.sin(x * 0.11 + z * 0.07 + ph(2)) * 2.5 + Math.sin(z * 0.02 + ph(3)) * 5;
    return (h + 7) * ramp - 0.05;
  };

  // ---- Hills: a ring mesh, vertex-coloured from near to far ----
  const ring = new THREE.RingGeometry(INNER, OUTER, 96, 24);
  ring.rotateX(-Math.PI / 2);
  const pos = ring.attributes.position;
  const colors: number[] = [];
  const near = new THREE.Color(theme.scenery.hill);
  const far = new THREE.Color(theme.scenery.hillFar);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, height(x, z));
    c.copy(near).lerp(far, THREE.MathUtils.smoothstep(Math.hypot(x, z), INNER + 20, OUTER));
    colors.push(c.r, c.g, c.b);
  }
  ring.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  ring.computeVertexNormals();
  const hills = new THREE.Mesh(ring, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  hills.receiveShadow = true;
  scene.add(hills);

  // ---- Apron: grass between the field and the hills, so no gap shows on the open side ----
  const apron = new THREE.Mesh(new THREE.CircleGeometry(INNER + 2, 64), new THREE.MeshStandardMaterial({ color: theme.scenery.hill, roughness: 0.95 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.03;
  apron.receiveShadow = true;
  scene.add(apron);

  // ---- South side: a low padded wall with festival panels (behind the gameplay camera) ----
  const south = new THREE.Mesh(
    new THREE.BoxGeometry(FIELD_HALF * 2 + 6, 0.75, 0.45),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.stadium.banner[3]).lerp(new THREE.Color(theme.stadium.concrete), 0.55), roughness: 0.7 }),
  );
  south.position.set(0, 0.375, FIELD_HALF + 0.75);
  south.castShadow = south.receiveShadow = true;
  scene.add(south);

  // ---- Trees: trunks plus a lumpy canopy (one shared shape, instanced) ----
  // Shared vertices, so the lumpy canopy shades smooth (a raw icosahedron would shade faceted).
  const canopyGeo = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const cp = canopyGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < cp.count; i++) {
    v.fromBufferAttribute(cp, i);
    const bump = 1 + Math.sin(v.x * 4.1) * 0.08 + Math.sin(v.y * 3.7 + 1) * 0.08 + Math.sin(v.z * 4.6 + 2) * 0.08;
    v.multiplyScalar(bump);
    cp.setXYZ(i, v.x, v.y * 0.9, v.z);
  }
  canopyGeo.computeVertexNormals();
  const count = Math.round(240 * quality.trees);
  const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: false }), count * 2);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 7).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: theme.scenery.trunk, roughness: 0.9 }), count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let placed = 0;
  for (let k = 0; placed < count && k < count * 10; k++) {
    const a = rand() * Math.PI * 2;
    const r = INNER + 2 + Math.pow(rand(), 1.6) * 60;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = height(x, z);
    const s = 1.4 + rand() * 1.4;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
    trunks.setMatrixAt(placed, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
    for (let j = 0; j < 2; j++) {
      const off = new THREE.Vector3((rand() - 0.5) * 0.8 * s, (2.6 + j * 0.9) * s, (rand() - 0.5) * 0.8 * s);
      const cs = s * (1.3 - j * 0.35) * (0.9 + rand() * 0.25);
      canopies.setMatrixAt(placed * 2 + j, m.compose(new THREE.Vector3(x, y, z).add(off), q, new THREE.Vector3(cs, cs * 0.9, cs)));
      canopies.setColorAt(placed * 2 + j, c.setHex(theme.scenery.leaf[Math.floor(rand() * theme.scenery.leaf.length)]));
    }
    placed++;
  }
  trunks.count = placed;
  canopies.count = placed * 2;
  canopies.castShadow = trunks.castShadow = false; // far outside the shadow camera
  scene.add(trunks, canopies);

  // ---- Ambient particles drifting over the field ----
  const P = theme.particles;
  const pn = Math.round(P.count * quality.particles);
  const pGeo = new THREE.BufferGeometry();
  const pp = new Float32Array(pn * 3);
  const seed = new Float32Array(pn);
  for (let i = 0; i < pn; i++) {
    pp.set([(rand() * 2 - 1) * 22, rand() * 9, (rand() * 2 - 1) * 22], i * 3);
    seed[i] = rand() * 100;
  }
  pGeo.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3));
  pGeo.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 }, color: { value: new THREE.Color(P.color) }, size: { value: P.size * 600 }, fall: { value: P.fall }, drift: { value: P.drift } },
    vertexShader: /* glsl */ `
      uniform float t, size, fall, drift; attribute float seed; varying float vA;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + fall * t * 6.0 + seed, 9.0);
        p.x += sin(t * 0.4 + seed) * drift * 2.0;
        p.z += cos(t * 0.3 + seed * 1.3) * drift * 2.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size / -mv.z;
        vA = 0.55 + 0.45 * sin(t * 1.5 + seed * 7.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(color, (1.0 - d * 2.0) * vA * 0.8); }`,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  if (pn) scene.add(particles);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { update: (t: number) => (pMat.uniforms.t.value = reduced ? t * 0.2 : t) };
}
