import * as THREE from "three";
import { MAP } from "../shared/map";
import { STEP_SECONDS, createWorld } from "../server/world";
import type { Input, Snapshot, World } from "../server/world";
import { blobShadow, buildScene } from "./scene";
import { createAvatar, createEgg, setRimColor } from "./avatar";
import { CHARACTERS } from "./characters";
import type { CharacterId } from "./characters";
import { createEffects } from "./effects";
import { createPost } from "./post";
import { loadTheme } from "./themes";
import { initialQuality } from "./quality";
import { makeLaw, toBengaliDigits } from "../shared/law";
import { LIMITS } from "../shared/limits";
import type { Glyph } from "../shared/cards";
import type { ClientMsg, Phase, RoomPlayer, ServerMsg } from "../shared/protocol";
import { showDraft, showFinal, showJudge, showReveal } from "./screens";
import { sound } from "./sound";
import { createTouch } from "./touch";
import { connect, serverUrl } from "./net";
import type { Net } from "./net";

// Two modes. Online (default): a lobby, then the server runs the world and we draw its snapshots.
// Offline sandbox (?solo, or ?laws=jump.shrink.self,touch-red.reverse.self): the world runs here.
const params = new URLSearchParams(location.search);
const offline = params.has("solo") || params.has("laws");
const sandboxLaws = (params.get("laws") ?? "")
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

let world: World | null = offline ? await createWorld({ laws: sandboxLaws }) : null;
let net: Net | null = null;
let you = 0;
let host = 0;
let phase: Phase = offline ? "playing" : "lobby";

const renderer = new THREE.WebGLRenderer({ antialias: false }); // SMAA in the post stack instead
const theme = await loadTheme();
const quality = initialQuality();
setRimColor(theme.rim);
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
document.body.appendChild(renderer.domElement);

const { scene, update: updateScene, cheer, focus: focusShadow } = buildScene(renderer, theme, quality);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 160);
const CAM_OFFSET = new THREE.Vector3(0, 4.7, 9.8); // low and back: field in front, stands and sky behind
camera.position.set(...MAP.playerSpawn).add(CAM_OFFSET);
const post = createPost(renderer, scene, camera, theme, quality);

// One avatar per player, rebuilt when the list of characters changes.
const ids = Object.keys(CHARACTERS) as CharacterId[];
const isChar = (c: string): c is CharacterId => c in CHARACTERS;
let avatars: { char: string; a: ReturnType<typeof createAvatar> }[] = [];
function syncAvatars(chars: string[]) {
  chars.forEach((char, i) => {
    if (avatars[i]?.char === char) return;
    if (avatars[i]) disposeAvatar(avatars[i].a);
    const a = createAvatar(isChar(char) ? char : "robo");
    scene.add(a.root);
    avatars[i] = { char, a };
  });
  for (const extra of avatars.splice(chars.length)) disposeAvatar(extra.a);
}
// Name tags over other players (never over yourself). Canvas text, so Bengali shapes correctly.
let tags: { name: string; sprite: THREE.Sprite }[] = [];
function syncTags(names: string[]) {
  names.forEach((name, i) => {
    if (tags[i]?.name === name) return;
    if (tags[i]) disposeTag(tags[i].sprite);
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d")!;
    const font = `700 40px "Nirmala UI", "Noto Sans Bengali", system-ui, sans-serif`;
    g.font = font;
    canvas.width = Math.ceil(g.measureText(name).width) + 40;
    canvas.height = 64;
    g.font = font; // resizing the canvas resets its state
    g.fillStyle = "rgb(43 37 70 / 0.78)";
    g.beginPath();
    g.roundRect(0, 0, canvas.width, canvas.height, 32);
    g.fill();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name, canvas.width / 2, canvas.height / 2 + 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false }));
    sprite.scale.set((0.32 * canvas.width) / canvas.height, 0.32, 1);
    sprite.renderOrder = 10;
    scene.add(sprite);
    tags[i] = { name, sprite };
  });
  for (const extra of tags.splice(names.length)) disposeTag(extra.sprite);
}
function disposeTag(s: THREE.Sprite) {
  scene.remove(s);
  s.material.map?.dispose();
  s.material.dispose();
}
function disposeAvatar(a: ReturnType<typeof createAvatar>) {
  scene.remove(a.root);
  a.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose(); // canvas textures stay; tiny, and swaps are rare
  });
}

// Character picker: buttons in the HUD, or keys 1–9 and 0 for the tenth.
const picker = document.getElementById("picker")!;
let myChar: CharacterId = isChar(localStorage.getItem("hl-char") ?? "") ? (localStorage.getItem("hl-char") as CharacterId) : "bolu";
function pick(id: CharacterId) {
  myChar = id;
  localStorage.setItem("hl-char", id);
  for (const b of picker.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.id === id));
  if (net) net.send({ t: "char", char: id });
  else if (offline) syncAvatars([id]);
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
pick(myChar);
addEventListener("keydown", (e) => {
  if (!/^[0-9]$/.test(e.key) || e.target instanceof HTMLInputElement) return;
  const n = e.key === "0" ? 10 : Number(e.key);
  if (n <= ids.length) pick(ids[n - 1]);
});
const egg = createEgg();
scene.add(egg);
const blob = blobShadow();
scene.add(blob);
let groundY = 0;
// Last frame, for sounds.
let prevMe: Snapshot["players"][number] | null = null;
let prevHolder = -1;
const effects = createEffects(scene);

// Input: WASD / arrows to move, Space to jump, E to pick up or put down, F to throw.
const keys = new Set<string>();
let grabQueued = false;
let throwQueued = false;
addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return; // typing a name or code
  keys.add(e.code);
  if (e.code === "KeyE" && !e.repeat) grabQueued = true;
  if (e.code === "KeyF" && !e.repeat) throwEgg();
  if (e.code === "KeyM" && !e.repeat) toggleMute();
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

function throwEgg() {
  throwQueued = true;
  if (prevHolder === you) sound.throw(); // at once, not after the server round trip
}
const muteBtn = document.getElementById("mute")!;
function toggleMute() {
  const m = sound.toggle();
  muteBtn.textContent = m ? "🔇" : "🔊";
  muteBtn.setAttribute("aria-pressed", String(m));
}
muteBtn.textContent = sound.muted ? "🔇" : "🔊";
muteBtn.setAttribute("aria-pressed", String(sound.muted));
muteBtn.addEventListener("click", () => (toggleMute(), muteBtn.blur()));

const touch = createTouch({ grab: () => (grabQueued = true), throw: throwEgg });
const held = (...codes: string[]) => codes.some((c) => keys.has(c));
function readInput(): Input {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const input: Input = {
    x: clamp((held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0) + touch.x),
    z: clamp((held("KeyS", "ArrowDown") ? 1 : 0) - (held("KeyW", "ArrowUp") ? 1 : 0) + touch.z),
    jump: held("Space") || touch.jump,
    grab: grabQueued,
    throw: throwQueued,
  };
  grabQueued = false;
  throwQueued = false;
  return input;
}

const $ = (id: string) => document.getElementById(id)!;
const progress = $("progress");
const banner = $("banner");
const lawPill = $("law");
lawPill.addEventListener("click", () => lawPill.classList.toggle("open"));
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
const chips = $("effects");
const afkNote = $("afk");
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

// ---- Lobby (online only) ----
const lobby = $("lobby");
const nameInput = $("name") as HTMLInputElement;
const codeInput = $("code") as HTMLInputElement;
const lobbyError = $("lobby-error");
const roomBox = $("room");
const joinBox = $("join");
const startBtn = $("start") as HTMLButtonElement;
nameInput.value = localStorage.getItem("hl-name") ?? "";

function showLobbyError(msg: string) {
  lobbyError.textContent = msg;
  lobbyError.hidden = !msg;
}

async function enter(msg: { t: "create" } | { t: "join"; code: string }) {
  const name = nameInput.value.trim();
  if (!name) return showLobbyError("আগে একটা ডাকনাম লেখো");
  localStorage.setItem("hl-name", name);
  showLobbyError("");
  if (!net) {
    const n = connect(serverUrl(), onServer, () => {
      net = null;
      phase = "lobby";
      lobby.hidden = false;
      document.body.classList.add("in-lobby");
      panel.hidden = true;
      roomBox.hidden = true;
      joinBox.hidden = false;
      showLobbyError("সার্ভারের সঙ্গে সংযোগ কেটে গেছে");
    });
    try {
      await n.opened;
    } catch {
      return showLobbyError("সার্ভারে পৌঁছানো যাচ্ছে না। সার্ভার চালু আছে তো? (npm run server)");
    }
    net = n;
  }
  net.send({ ...msg, name, char: myChar });
}
$("create").addEventListener("click", () => enter({ t: "create" }));
$("join-btn").addEventListener("click", () => enter({ t: "join", code: codeInput.value }));
codeInput.addEventListener("keydown", (e) => e.key === "Enter" && enter({ t: "join", code: codeInput.value }));
startBtn.addEventListener("click", () => net?.send({ t: "start" }));

// ---- Match screens (draft, judge, reveal, final) ----
const panel = $("panel");
const phasePill = $("phase");
let players: RoomPlayer[] = [];
let draft: ReturnType<typeof showDraft> | null = null;
let lastReveal: Extract<ServerMsg, { t: "reveal" }> | null = null;
let round = 0;
let rounds: number = LIMITS.roundsPerMatch;
let phaseEnds = 0;
const send = (m: ClientMsg) => net?.send(m);
const PHASE_NAME: Partial<Record<Phase, string>> = { draft: "আইন বাছাই", judge: "বিচার", reveal: "প্রকাশ" };

function onServer(m: ServerMsg) {
  switch (m.t) {
    case "error":
      return draft && phase === "draft" ? draft.error(m.msg) : showLobbyError(m.msg);
    case "hand":
      draft = showDraft(panel, m, send);
      return;
    case "law":
      lawPill.textContent = `তোমার গোপন আইন: ${m.sentence}`;
      lawPill.hidden = false;
      draft?.picked(m.sentence);
      return;
    case "judge":
      return showJudge(panel, m, players, you, send);
    case "reveal":
      lastReveal = m;
      return showReveal(panel, m, players, you, you === host, round >= rounds, send);
    case "room":
      break;
    default:
      return;
  }
  you = m.you;
  host = m.host;
  players = m.players;
  round = m.round;
  rounds = m.rounds;
  phaseEnds = performance.now() + m.secondsLeft * 1000;
  syncAvatars(m.players.map((p) => p.char));
  syncTags(m.players.map((p) => p.name));
  renderRoom(m.code, m.players);
  if (m.phase === "playing" && phase !== "playing") newRound();
  if (m.phase === "final" && phase !== "final") showFinal(panel, lastReveal?.totals ?? [], players, you, you === host, send);
  phase = m.phase;
  lobby.hidden = phase !== "lobby";
  document.body.classList.toggle("in-lobby", phase === "lobby");
  panel.hidden = !["draft", "judge", "reveal", "final"].includes(phase);
  document.body.classList.toggle("in-panel", !panel.hidden); // touch controls step aside for the panel
  lawPill.hidden = phase !== "playing" || !lawPill.textContent;
  timer.hidden = phase !== "playing" && phase !== "lobby"; // the round pill sits there between rounds
  chips.hidden = phase !== "playing";
  if (phase === "lobby" || phase === "final") draft = null;
}

/** "রাউন্ড ২/৫ · বিচার · ০:৩১" while between rounds. */
function updatePhasePill() {
  const name = PHASE_NAME[phase];
  const text = name && !offline ? `রাউন্ড ${bn(round)}/${bn(rounds)} · ${name} · ${clockText(Math.max(0, Math.ceil((phaseEnds - performance.now()) / 1000)))}` : "";
  if (text !== phasePill.textContent) phasePill.textContent = text;
  phasePill.hidden = !text;
}
const clockText = (s: number) => `${bn(Math.floor(s / 60))}:${bn(s % 60).padStart(2, "০")}`;

function renderRoom(code: string, players: RoomPlayer[]) {
  joinBox.hidden = true;
  roomBox.hidden = false;
  $("room-code").textContent = code;
  $("players").replaceChildren(
    ...players.map((p, i) => {
      const li = document.createElement("li");
      li.textContent = `${p.name}${p.bot ? " 🤖" : ""}${i === host ? " · হোস্ট" : ""}${i === you ? " (তুমি)" : ""}`;
      return li;
    }),
  );
  startBtn.hidden = you !== host;
  $("waiting").hidden = you === host;
  const bots = LIMITS.minPlayers - players.length;
  $("fill-note").textContent = bots > 0 ? `${bn(bots)}টা খালি জায়গা বট দিয়ে ভরবে` : "";
}

// ---- Round state ----
let last = performance.now();
let acc = 0;
let shownScore = 0;
let shownCracks = 0;
let stormWarned = false;
let roundOver = false;
const windPill = $("wind");
let bannerHide: ReturnType<typeof setTimeout> | undefined;
const timer = $("timer");
const again = $("again");
again.addEventListener("click", () => {
  location.reload(); // offline only: a fresh round with the same sandbox laws
});
function newRound() {
  net?.clearSnapshots();
  shownScore = shownCracks = 0;
  stormWarned = roundOver = false;
  again.hidden = true;
  banner.classList.remove("show");
}
if (offline) {
  lobby.hidden = true;
  document.body.classList.remove("in-lobby");
  syncAvatars([myChar]);
}

const camGoal = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const feet = new THREE.Vector3();

// ?debug&view=mid|tower: fixed cameras for checking the look from other places on the field.
const DEBUG_VIEWS: Record<string, [[number, number, number], [number, number, number]]> = {
  mid: [[10, 3.2, 1], [-1, 2, -11]],
  tower: [[0, 6.6, -12.6], [0, 1.2, 8]],
};
const debug: { last: Snapshot | null; you: () => number } | null = params.has("debug") ? { last: null, you: () => you } : null;
if (debug) Object.assign(window, { hiddenLaws: debug });

// Auto quality: if the first ~150 frames average under 40 fps, drop the costly effects once.
const QUALITY_FRAMES = 150;
let frameSamples = 0;
let frameTime = 0;
let lowered = false;
function watchSpeed(rawDt: number) {
  if (lowered || rawDt <= 0 || rawDt > 0.25) return; // a pause (hidden tab) says nothing about speed
  frameTime += rawDt;
  if (++frameSamples < QUALITY_FRAMES) return;
  if (frameTime / frameSamples > 1 / 40) {
    lowered = true;
    post.lower();
    console.info("Hidden Laws: slow device, lower graphics quality");
  }
  frameSamples = frameTime = 0; // keep checking: a heavy scene later can still trigger it
}

renderer.setAnimationLoop((now) => {
  const rawDt = (now - last) / 1000;
  const dt = THREE.MathUtils.clamp(rawDt, 0, 0.1); // rAF time can be behind performance.now()
  last = now;
  watchSpeed(rawDt);

  let s: Snapshot | null = null;
  if (world) {
    acc = Math.min(acc + dt, 0.25); // cap so a hidden tab doesn't fast-forward
    // The round is over once the clock runs out: the world freezes, the scene keeps animating.
    while (acc >= STEP_SECONDS && world.snapshot().time < LIMITS.roundSeconds) {
      world.step([readInput()]);
      acc -= STEP_SECONDS;
    }
    s = world.snapshot();
  } else if (net) {
    if (phase === "playing") net.input(readInput());
    s = net.snapshot(you);
  }

  if (s) drawWorld(s, now, dt);
  if (debug) debug.last = s; // ?debug: tests read what is on screen
  updatePhasePill();
  updateScene(now / 1000, dt);
  effects.update(dt);
  post.render();
});

function drawWorld(s: Snapshot, now: number, dt: number) {
  s.players.forEach((p, i) => {
    const a = avatars[i]?.a;
    if (!a) return;
    if (a.update(p, s.egg.holder === i, dt)) {
      effects.dust(feet.set(p.x, p.y - 0.9 * p.size, p.z));
      if (i === you) sound.land();
    }
    a.root.visible = !p.afk || Math.floor(now / 250) % 2 === 0; // a ghost flickers
    const tag = tags[i]?.sprite;
    if (tag) {
      tag.visible = i !== you;
      // Above the head, and above the egg when they carry it.
      tag.position.set(p.x, p.y + 0.9 * p.size + (s.egg.holder === i ? 0.95 + 0.7 * p.size : 0.45), p.z);
    }
  });
  const me = s.players[you];
  if (!me) return;
  focusShadow(me.x, me.z);
  // Sounds for what happened to you since the last frame.
  if (prevMe) {
    if (prevMe.grounded && !me.grounded && me.y > prevMe.y) sound.jump();
    if (me.glyphs.length > prevMe.glyphs.length) sound.effect();
  }
  if (s.egg.holder === you && prevHolder !== you) sound.pickup();
  prevMe = me;
  prevHolder = s.egg.holder;
  const feetY = me.y - 0.9 * me.size;
  // Contact shadow stays on the last floor stood on and fades with height.
  if (me.grounded) groundY = feetY;
  const air = Math.max(0, feetY - groundY);
  blob.position.set(me.x, groundY + 0.012, me.z);
  blob.scale.setScalar(Math.max(0.4, 1 - air * 0.35) * me.size);
  (blob.material as THREE.MeshBasicMaterial).opacity = Math.max(0.2, 1 - air * 0.5);
  egg.position.set(s.egg.x, s.egg.y, s.egg.z);
  egg.quaternion.set(s.egg.qx, s.egg.qy, s.egg.qz, s.egg.qw);
  showEffects(me.glyphs);
  chips.classList.toggle("boost", s.time >= LIMITS.clueBoostSeconds); // clue boost: harder to miss later in the round
  afkNote.hidden = !me.afk;

  const shot = debug && DEBUG_VIEWS[params.get("view") ?? ""];
  if (shot) {
    camera.position.set(...shot[0]);
    camera.lookAt(...shot[1]);
  } else {
    camGoal.set(me.x, me.y, me.z).add(CAM_OFFSET);
    camera.position.lerp(camGoal, 1 - Math.exp(-dt * 5));
    lookAt.lerp(new THREE.Vector3(me.x, me.y + 1.6, me.z - 2), 1 - Math.exp(-dt * 8));
    camera.lookAt(lookAt);
  }

  const hud = `পয়েন্ট ${bn(s.points)} · ডিম ${bn(s.score)} · চেকপয়েন্ট ${bn(s.checkpoint)}/৩${s.cracks ? ` · ফাটা ${bn(s.cracks)}` : ""}`;
  if (hud !== progress.textContent) {
    progress.textContent = hud;
    pop(progress);
  }
  // Online, the server says how long the round is; offline it is the standard length.
  const left = Math.max(0, Math.ceil(offline ? LIMITS.roundSeconds - s.time : (phaseEnds - performance.now()) / 1000));
  const clock = `${bn(Math.floor(left / 60))}:${bn(left % 60).padStart(2, "০")}`;
  if (clock !== timer.textContent) {
    timer.textContent = clock;
    timer.classList.toggle("hurry", left <= 10);
    if (left <= 10 && left > 0) sound.tick();
  }

  if (s.score > shownScore) {
    shownScore = s.score;
    flash(s.lastPoints > 1 ? `রিলে! +${bn(s.lastPoints)} পয়েন্ট 🎉` : `+১ ডিম! 🎉`);
    cheer();
    sound.score();
    const at = s.lastScore!;
    effects.confetti(new THREE.Vector3(at.x, at.y + 0.5, at.z));
  }
  if (s.cracks > shownCracks) {
    shownCracks = s.cracks;
    flash("ডিম ফেটে গেল! 💥", true);
    sound.crack();
    const at = s.lastCrack!;
    effects.dust(new THREE.Vector3(at.x, at.y - 0.3, at.z));
  }
  // Storm: a warning 5 s before, then a pill showing which way the wind blows.
  const stormIn = LIMITS.roundSeconds - LIMITS.stormSeconds - s.time;
  if (stormIn <= 5 && stormIn > 0 && !stormWarned) {
    stormWarned = true;
    flash("ঝড় আসছে! 🌪️", true);
    sound.storm();
  }
  const windText = s.wind > 0 ? "ঝড় → ডানে ঠেলছে" : s.wind < 0 ? "← ঝড় বাঁয়ে ঠেলছে" : "";
  if (windText !== windPill.textContent) {
    windPill.textContent = windText;
    windPill.hidden = !windText;
    if (windText) pop(windPill);
  }
  if (left === 0 && !roundOver) {
    roundOver = true;
    const text = `সময় শেষ! ${bn(s.points)} পয়েন্ট · ${bn(s.score)}টা ডিম`;
    if (!offline) return flash(text); // online, judging comes next, so the banner must not stay
    clearTimeout(bannerHide);
    banner.classList.remove("bad");
    showBanner(text);
    again.hidden = false;
    again.focus();
  }
}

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
