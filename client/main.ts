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
import { makeLaw, toBengaliDigits } from "../shared/law";
import { LIMITS } from "../shared/limits";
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

// Input: WASD / arrows to move, Space to jump, E to pick up or put down, F to throw.
const keys = new Set<string>();
let grabQueued = false;
let throwQueued = false;
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyE" && !e.repeat) grabQueued = true;
  if (e.code === "KeyF" && !e.repeat) throwQueued = true;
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
    throw: throwQueued,
  };
  grabQueued = false;
  throwQueued = false;
  return input;
}

const progress = document.getElementById("progress")!;
const banner = document.getElementById("banner")!;
const bn = toBengaliDigits;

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
let shownScore = 0;
let shownCracks = 0;
let stormWarned = false;
const windPill = document.getElementById("wind")!;
let roundOver = false;
let bannerHide: ReturnType<typeof setTimeout> | undefined;
const timer = document.getElementById("timer")!;
const again = document.getElementById("again")!;
again.addEventListener("click", () => location.reload()); // a fresh round with the same sandbox laws
const camGoal = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const feet = new THREE.Vector3();

renderer.setAnimationLoop((now) => {
  const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.1); // rAF time can be behind performance.now()
  last = now;
  acc = Math.min(acc + dt, 0.25); // cap so a hidden tab doesn't fast-forward
  // The round is over once the clock runs out: the world freezes, the scene keeps animating.
  while (acc >= STEP_SECONDS && world.snapshot().time < LIMITS.roundSeconds) {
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

  const hud = `পয়েন্ট ${bn(s.points)} · ডিম ${bn(s.score)} · চেকপয়েন্ট ${bn(s.checkpoint)}/৩${s.cracks ? ` · ফাটা ${bn(s.cracks)}` : ""}`;
  if (hud !== progress.textContent) {
    progress.textContent = hud;
    pop(progress);
  }
  const left = Math.max(0, Math.ceil(LIMITS.roundSeconds - s.time));
  const clock = `${bn(Math.floor(left / 60))}:${bn(left % 60).padStart(2, "০")}`;
  if (clock !== timer.textContent) {
    timer.textContent = clock;
    timer.classList.toggle("hurry", left <= 10);
  }

  if (s.score > shownScore) {
    shownScore = s.score;
    flash(s.lastPoints > 1 ? `রিলে! +${bn(s.lastPoints)} পয়েন্ট 🎉` : `+১ ডিম! 🎉`);
    cheer();
    const at = s.lastScore!;
    effects.confetti(new THREE.Vector3(at.x, at.y + 0.5, at.z));
  }
  if (s.cracks > shownCracks) {
    shownCracks = s.cracks;
    flash("ডিম ফেটে গেল! 💥", true);
    const at = s.lastCrack!;
    effects.dust(new THREE.Vector3(at.x, at.y - 0.3, at.z));
  }
  // Storm: a warning 5 s before, then a pill showing which way the wind blows.
  const stormIn = LIMITS.roundSeconds - LIMITS.stormSeconds - s.time;
  if (stormIn <= 5 && stormIn > 0 && !stormWarned) {
    stormWarned = true;
    flash("ঝড় আসছে! 🌪️", true);
  }
  const windText = s.wind > 0 ? "ঝড় → ডানে ঠেলছে" : s.wind < 0 ? "← ঝড় বাঁয়ে ঠেলছে" : "";
  if (windText !== windPill.textContent) {
    windPill.textContent = windText;
    windPill.hidden = !windText;
    if (windText) pop(windPill);
  }
  if (left === 0 && !roundOver) {
    roundOver = true;
    clearTimeout(bannerHide);
    banner.classList.remove("bad");
    showBanner(`সময় শেষ! ${bn(s.points)} পয়েন্ট · ${bn(s.score)}টা ডিম`);
    again.hidden = false;
    again.focus();
  }
});

function pop(el: HTMLElement) {
  el.classList.remove("pop");
  void el.offsetWidth; // restart the CSS animation
  el.classList.add("pop");
}
function showBanner(text: string) {
  banner.textContent = text;
  banner.classList.add("show");
}
/** A banner that hides itself; `bad` turns it red. */
function flash(text: string, bad = false) {
  banner.classList.toggle("bad", bad);
  showBanner(text);
  clearTimeout(bannerHide);
  bannerHide = setTimeout(() => banner.classList.remove("show"), 1400);
}
