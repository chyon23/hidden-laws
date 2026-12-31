import * as THREE from "three";
import type { Theme } from "../themes";

// The sky dome: three-colour gradient, horizon haze, sun disc with glow, and drifting fbm clouds,
// all in one shader on one draw call. The same dome is rendered into the environment map so the
// image-based light matches what you see.

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // always at the far plane
  }`;

const fragment = /* glsl */ `
  uniform vec3 zenith, mid, horizon, haze, cloud, cloudShadow, sunDir, disc;
  uniform float cover, time;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return v;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
    col = mix(col, zenith, smoothstep(0.2, 0.85, h));
    col = mix(col, haze, exp(-max(h, 0.0) * 22.0) * 0.75); // warm band on the horizon
    // Sun: crisp disc and a wide soft glow.
    float s = max(dot(d, sunDir), 0.0);
    col += disc * (pow(s, 900.0) * 3.0 + pow(s, 18.0) * 0.28 + pow(s, 3.0) * 0.06);
    // Clouds on a flat layer above: puffy fbm, brighter on the sun side, flattened near the horizon.
    if (h > 0.0) {
      vec2 uv = d.xz / (h + 0.12) * 1.4 + vec2(time * 0.006, time * 0.002);
      float n = fbm(uv);
      float c = smoothstep(1.0 - cover, 1.0 - cover + 0.28, n) * smoothstep(0.0, 0.12, h);
      float lit = clamp(fbm(uv + sunDir.xz * 0.08) - n + 0.6, 0.0, 1.0);
      vec3 cc = mix(cloudShadow, cloud, lit) + disc * pow(s, 6.0) * 0.25;
      col = mix(col, cc, c * 0.92);
    }
    if (h < 0.0) col = mix(haze, horizon, 0.5); // below the horizon: hills hide it anyway
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createSky(theme: Theme) {
  const c = (hex: number) => new THREE.Color(hex);
  const sunDir = new THREE.Vector3(...theme.sun.dir).normalize();
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: c(theme.sky.zenith) },
      mid: { value: c(theme.sky.mid) },
      horizon: { value: c(theme.sky.horizon) },
      haze: { value: c(theme.sky.haze) },
      cloud: { value: c(theme.sky.cloud) },
      cloudShadow: { value: c(theme.sky.cloudShadow) },
      disc: { value: c(theme.sun.disc) },
      sunDir: { value: sunDir },
      cover: { value: theme.sky.cloudCover },
      time: { value: 0 },
    },
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return { dome, sunDir, update: (t: number) => (material.uniforms.time.value = t) };
}
