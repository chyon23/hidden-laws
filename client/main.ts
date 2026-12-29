import * as THREE from "three";
import { MAP } from "../shared/map";
import { STEP_SECONDS, createWorld } from "../server/world";
import type { Input } from "../server/world";
import { blobShadow, buildScene } from "./scene";
import { createAvatar, createEgg } from "./avatar";
import { CHARACTERS } from "./characters";
import type { CharacterId } from "./characters";
import { createEffects } from "./effects";
import { createPost } from "./post";
import { makeLaw } from "../shared/law";
import type { Glyph } from "../shared/cards";

// Sandbox laws for testing by hand until the card draft exists (phase 8), e.g.
//   ?laws=jump.shrink.self,touch-red.reverse.self
// Unknown cards are skipped with a console warning.
const laws = (new URLSearchParams(location.search).get("laws") ?? "")
  .split(",")
  .filter(Boolean)
  .flatMap((spec) => {
    const [t, e, g] = spec.split(".");
    try {
      return [makeLaw(t, e, g)];
    } catch (err) {
      console.warn(`sandbox law "${spec}" skipped:`, (err as Error).message);
      return [];
    }
  });

// shortcut: the client runs the physics world itself; phase 7 moves it to the server.
const world = await createWorld({ laws });

const renderer = new THREE.WebGLRenderer({ antialias: false }); // SMAA in the post stack instead
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const { scene, update: updateScene, cheer } = buildScene(renderer);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 160);
const CAM_OFFSET = new THREE.Vector3(0, 5.6, 9.5); // lower and further back: more cinematic, less top-down
camera.position.set(...MAP.playerSpawn).add(CAM_OFFSET);
const post = createPost(renderer, scene, camera);

let avatar = createAvatar("bolu");
scene.add(avatar.root);

// Character picker: buttons in the HUD, or keys 1–9 and 0 for the tenth.
const picker = document.getElementById("picker")!;
const ids = Object.keys(CHARACTERS) as CharacterId[];
function pick(id: CharacterId) {
  scene.remove(avatar.root);
  avatar.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose(); // canvas textures stay; tiny, and swaps are rare
  });
  avatar = createAvatar(id);
  scene.add(avatar.root);
  for (const b of picker.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.id === id));
}
for (const [i, id] of ids.entries()) {
  const c = CHARACTERS[id];
  const b = document.createElement("button");
  b.dataset.id = id;
  b.innerHTML = `<span class="swatch" style="background:#${c.color.toString(16).padStart(6, "0")}"></span><b>${c.name}</b><small>${c.kind}</small><kbd>${(i + 1) % 10}</kbd>`;
  b.addEventListener("click", () => {
    pick(id);
    b.blur(); // keep Space for jumping, not re-clicking
  });
  picker.append(b);
}
pick("bolu");
addEventListener("keydown", (e) => {
  if (!/^[0-9]$/.test(e.key)) return;
  const n = e.key === "0" ? 10 : Number(e.key);
  if (n <= ids.length) pick(ids[n - 1]);
});
const egg = createEgg();
scene.add(egg);
const blob = blobShadow();
scene.add(blob);
let groundY = 0;
const effects = createEffects(scene);

// Input: WASD / arrows to move, Space to jump, E to pick up or put down.
const keys = new Set<string>();
let grabQueued = false;
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyE" && !e.repeat) grabQueued = true;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

const held = (...codes: string[]) => codes.some((c) => keys.has(c));
function readInput(): Input {
  const input: Input = {
    x: (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0),
    z: (held("KeyS", "ArrowDown") ? 1 : 0) - (held("KeyW", "ArrowUp") ? 1 : 0),
    jump: held("Space"),
    grab: grabQueued,
  };
  grabQueued = false;
  return input;
}

const progress = document.getElementById("progress")!;
const banner = document.getElementById("banner")!;
const BN = "০১২৩";

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// Effect chips: which kind of law is acting on you right now — never which law or whose.
const GLYPH_LABEL: Record<Glyph, string> = { size: "আকার", speed: "গতি", movement: "নড়াচড়া", control: "নিয়ন্ত্রণ", sleep: "ঘুম" };
const chips = document.getElementById("effects")!;
const afkNote = document.getElementById("afk")!;
let shownGlyphs = "";
function showEffects(glyphs: Glyph[]) {
  const k = glyphs.join(",");
  if (k === shownGlyphs) return;
  shownGlyphs = k;
  chips.replaceChildren(
    ...glyphs.map((g) => {
      const chip = document.createElement("span");
      chip.className = `chip pop glyph-${g}`;
      chip.textContent = GLYPH_LABEL[g];
      return chip;
    }),
  );
}

let last = performance.now();
let acc = 0;
let goalShown = false;
let shownCheckpoint = -1;
const camGoal = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const feet = new THREE.Vector3();

renderer.setAnimationLoop((now) => {
  const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.1); // rAF time can be behind performance.now()
  last = now;
  acc = Math.min(acc + dt, 0.25); // cap so a hidden tab doesn't fast-forward
  while (acc >= STEP_SECONDS) {
    world.step([readInput()]);
    acc -= STEP_SECONDS;
  }

  const s = world.snapshot();
  const me = s.players[0];
  const feetY = me.y - 0.9 * me.size;
  if (avatar.update(me, s.egg.holder === 0, dt)) effects.dust(feet.set(me.x, feetY, me.z));
  // Contact shadow stays on the last floor stood on and fades with height.
  if (me.grounded) groundY = feetY;
  const air = Math.max(0, feetY - groundY);
  blob.position.set(me.x, groundY + 0.012, me.z);
  blob.scale.setScalar(Math.max(0.4, 1 - air * 0.35) * me.size);
  (blob.material as THREE.MeshBasicMaterial).opacity = Math.max(0.2, 1 - air * 0.5);
  egg.position.set(s.egg.x, s.egg.y, s.egg.z);
  egg.quaternion.set(s.egg.qx, s.egg.qy, s.egg.qz, s.egg.qw);
  showEffects(me.glyphs);
  afkNote.hidden = !me.afk;
  avatar.root.visible = !me.afk || Math.floor(now / 250) % 2 === 0; // a ghost flickers

  camGoal.set(me.x, me.y, me.z).add(CAM_OFFSET);
  camera.position.lerp(camGoal, 1 - Math.exp(-dt * 5));
  lookAt.lerp(new THREE.Vector3(me.x, me.y + 0.8, me.z - 1.5), 1 - Math.exp(-dt * 8));
  camera.lookAt(lookAt);

  updateScene(now / 1000, dt);
  effects.update(dt);
  post.render();

  if (s.checkpoint !== shownCheckpoint) {
    shownCheckpoint = s.checkpoint;
    progress.textContent = `চেকপয়েন্ট ${BN[s.checkpoint]}/৩`;
    progress.classList.remove("pop");
    void progress.offsetWidth; // restart the CSS animation
    progress.classList.add("pop");
  }
  if (s.goal && !goalShown) {
    goalShown = true;
    banner.classList.add("show");
    cheer();
    effects.confetti(new THREE.Vector3(s.egg.x, s.egg.y + 0.5, s.egg.z));
  }
});
