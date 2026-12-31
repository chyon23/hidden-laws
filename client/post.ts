import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import type { Theme } from "./themes";
import type { Quality } from "./quality";

// Finish: bloom only on emissive accents (a high threshold, so lit surfaces never glow), a restrained
// grade from the theme (contrast curve, saturation, warmth, vignette), and SMAA for clean edges.
// No depth of field, motion blur or grain, by design.

const GRADE = {
  uniforms: { tDiffuse: { value: null }, contrast: { value: 0 }, saturation: { value: 1 }, warmth: { value: 0 }, vignette: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float contrast, saturation, warmth, vignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb = mix(c.rgb, c.rgb * c.rgb * (3.0 - 2.0 * c.rgb), contrast); // soft S-curve
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb *= vec3(1.0 + warmth, 1.0, 1.0 - warmth);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= mix(1.0, smoothstep(0.9, 0.3, d), vignette);
      gl_FragColor = c;
    }`,
};

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, theme: Theme, quality: Quality) {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.45, 0.96);
  bloom.enabled = quality.bloom;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GRADE);
  grade.uniforms.contrast.value = theme.grade.contrast;
  grade.uniforms.saturation.value = theme.grade.saturation;
  grade.uniforms.warmth.value = theme.grade.warmth;
  grade.uniforms.vignette.value = theme.grade.vignette;
  composer.addPass(grade);
  const smaa = new SMAAPass();
  smaa.enabled = quality.smaa;
  composer.addPass(smaa);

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
