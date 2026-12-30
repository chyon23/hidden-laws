import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";

// Final look: soft bloom on lights, a gentle contrast curve with a vignette, SMAA for clean edges.
// Ambient occlusion is baked into floor decals instead (see scene.ts): this three.js build has no
// WebGL AO pass, and decals cost nothing on phones. `?low` in the URL skips bloom and SMAA.

const GRADE = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.32 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), 0.22); // soft S-curve
      c.rgb *= vec3(1.02, 1.0, 0.97);                                 // a touch warmer
      float d = distance(vUv, vec2(0.5));
      c.rgb *= mix(1.0, smoothstep(0.85, 0.3, d), vignette);
      gl_FragColor = c;
    }`,
};

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const low = new URLSearchParams(location.search).has("low");
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.5, 0.92);
  if (!low) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GRADE));
  const smaa = new SMAAPass();
  if (!low) composer.addPass(smaa);

  return {
    render: () => composer.render(),
    setSize: (w: number, h: number) => composer.setSize(w, h), // resizes every pass
    /** For slow devices: drop the two costly passes and render at 1× pixels. */
    lower() {
      bloom.enabled = smaa.enabled = false;
      renderer.setPixelRatio(1);
      composer.setPixelRatio(1);
      composer.setSize(innerWidth, innerHeight);
    },
  };
}
