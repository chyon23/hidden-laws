import * as THREE from "three";

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  grow: number;
}

const CONFETTI_COLORS = [0xff5a5f, 0xffc83d, 0x2ec4b6, 0x7a6cf0, 0x4d7cfe, 0xffffff];

/** Small pool-free particle bursts: dust when landing, confetti on the goal. */
export function createEffects(scene: THREE.Scene) {
  const live: Particle[] = [];
  const dustGeo = new THREE.SphereGeometry(0.12, 8, 6);
  const confettiGeo = new THREE.PlaneGeometry(0.12, 0.2);

  function spawn(p: Omit<Particle, "life">) {
    scene.add(p.mesh);
    live.push({ ...p, life: p.maxLife });
  }

  return {
    dust(at: THREE.Vector3) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const mat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, transparent: true, roughness: 1 });
        const mesh = new THREE.Mesh(dustGeo, mat);
        mesh.position.set(at.x + Math.cos(a) * 0.3, at.y + 0.05, at.z + Math.sin(a) * 0.3);
        spawn({ mesh, vel: new THREE.Vector3(Math.cos(a) * 1.6, 0.4, Math.sin(a) * 1.6), spin: new THREE.Vector3(), maxLife: 0.45, gravity: 0, grow: 2.5 });
      }
    },
    confetti(at: THREE.Vector3) {
      for (let i = 0; i < 160; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          side: THREE.DoubleSide,
          transparent: true,
          roughness: 0.6,
        });
        const mesh = new THREE.Mesh(confettiGeo, mat);
        mesh.position.copy(at);
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 4;
        spawn({
          mesh,
          vel: new THREE.Vector3(Math.cos(a) * s, 7 + Math.random() * 6, Math.sin(a) * s),
          spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
          maxLife: 2.5 + Math.random(),
          gravity: 9,
          grow: 0,
        });
      }
    },
    update(dt: number) {
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i];
        p.life -= dt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          live.splice(i, 1);
          continue;
        }
        p.vel.y -= p.gravity * dt;
        p.vel.multiplyScalar(Math.exp(-dt * (p.gravity ? 0.8 : 4))); // air drag: confetti flutters, dust stops fast
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.spin.x * dt;
        p.mesh.rotation.y += p.spin.y * dt;
        p.mesh.rotation.z += p.spin.z * dt;
        const k = p.life / p.maxLife;
        if (p.grow) p.mesh.scale.setScalar(1 + (1 - k) * p.grow);
        (p.mesh.material as THREE.MeshStandardMaterial).opacity = Math.min(1, k * 2);
      }
    },
  };
}
