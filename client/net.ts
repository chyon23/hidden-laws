import type { Input, PlayerSnapshot, Snapshot } from "../server/world";
import type { ClientMsg, ServerMsg } from "../shared/protocol";
import { predictOffset } from "./predict";
import type { SentInput } from "./predict";
import { FIELD_HALF } from "../shared/map";

// Connection to the game server, plus a snapshot buffer that renders slightly in the past and
// interpolates between the two snapshots around that moment, so 20 Hz updates look smooth.

const INTERP_MS = 100; // two snapshot intervals: one lost or late packet doesn't cause a jump
const SEND_EVERY_MS = 1000 / 60; // under the server's rate limit even on 144 Hz screens
const ARENA = FIELD_HALF - 0.5; // prediction never puts you past the walls

export const serverUrl = () =>
  new URLSearchParams(location.search).get("server") ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:8787/ws`;

export function connect(url: string, on: (m: ServerMsg) => void, onClose: () => void) {
  const ws = new WebSocket(url);
  const buffer: { at: number; s: Snapshot; ack: number }[] = [];
  const sent: (SentInput & { at: number })[] = []; // inputs the server may not have applied yet
  let shown: { x: number; z: number } | null = null; // your predicted position, smoothed
  let lastFrame = performance.now();
  let seq = 0;
  let lastSend = 0;
  let pendingGrab = false;
  let pendingThrow = false;

  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data) as ServerMsg;
    if (m.t === "snap") {
      buffer.push({ at: performance.now(), s: m.s, ack: m.ack });
      if (buffer.length > 30) buffer.shift();
    } else on(m);
  });
  ws.addEventListener("close", onClose);
  const opened = new Promise<void>((ok, fail) => {
    ws.addEventListener("open", () => ok());
    ws.addEventListener("error", () => fail(new Error("server unreachable")));
  });

  const send = (m: ClientMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));

  return {
    opened,
    send,
    /** Called every frame; sends at most 60 times a second, never losing a tap of E or F. */
    input(i: Input) {
      pendingGrab ||= i.grab;
      pendingThrow ||= !!i.throw;
      const now = performance.now();
      if (now - lastSend < SEND_EVERY_MS) return;
      lastSend = now;
      const prev = sent.at(-1);
      if (prev) prev.seconds = Math.min(0.1, (now - prev.at) / 1000);
      sent.push({ seq: seq + 1, x: i.x, z: i.z, seconds: 0, at: now });
      if (sent.length > 120) sent.shift();
      send({ t: "input", seq: ++seq, x: i.x, z: i.z, jump: i.jump, grab: pendingGrab, throw: pendingThrow });
      pendingGrab = pendingThrow = false;
    },
    clearSnapshots() {
      buffer.length = 0;
      sent.length = 0;
      shown = null;
    },
    /**
     * Others as they were INTERP_MS ago, interpolated; you (seat `you`) at the newest snapshot plus the
     * inputs still in flight, so your own moves show at once. Null before the first snapshot.
     */
    snapshot(you: number): Snapshot | null {
      if (!buffer.length) return null;
      const world = interpolated();
      const newest = buffer[buffer.length - 1];
      const me = newest.s.players[you];
      if (!me) return world;
      while (sent.length && sent[0].seq <= newest.ack) sent.shift();
      const now = performance.now();
      const live = sent.map((p, k) => (k === sent.length - 1 ? { ...p, seconds: Math.min(0.1, (now - p.at) / 1000) } : p));
      const off = predictOffset(live, me.glyphs, newest.s.wind);
      const clamp = (v: number) => Math.max(-ARENA, Math.min(ARENA, v));
      const target = { x: clamp(me.x + off.x), z: clamp(me.z + off.z) };
      // Ease towards the target so a correction from the server slides instead of snapping.
      const k = 1 - Math.exp(-Math.min(0.1, (now - lastFrame) / 1000) * 18);
      lastFrame = now;
      shown = shown ? { x: shown.x + (target.x - shown.x) * k, z: shown.z + (target.z - shown.z) * k } : target;
      if (Math.hypot(target.x - shown.x, target.z - shown.z) > 3) shown = target; // teleported: jump there
      world.players[you] = { ...me, x: shown.x, z: shown.z };
      if (world.egg.holder === you) (world.egg.x = shown.x), (world.egg.z = shown.z); // the egg you carry moves with you
      return world;
    },
  };

  function interpolated(): Snapshot {
      const t = performance.now() - INTERP_MS;
      let k = buffer.findIndex((b) => b.at > t);
      const copy = (s: Snapshot) => ({ ...s, players: [...s.players], egg: { ...s.egg } }); // the caller edits the result
      if (k === -1) return copy(buffer[buffer.length - 1].s); // late: hold the newest
      if (k === 0) return copy(buffer[0].s);
      const a = buffer[k - 1];
      const b = buffer[k];
      const f = (t - a.at) / (b.at - a.at);
      const mix = (p: number, q: number) => p + (q - p) * f;
      return {
        ...b.s,
        players: b.s.players.map((p, i): PlayerSnapshot => {
          const q = a.s.players[i] ?? p;
          return { ...p, x: mix(q.x, p.x), y: mix(q.y, p.y), z: mix(q.z, p.z) };
        }),
        egg: { ...b.s.egg, x: mix(a.s.egg.x, b.s.egg.x), y: mix(a.s.egg.y, b.s.egg.y), z: mix(a.s.egg.z, b.s.egg.z) },
      };
  }
}

export type Net = ReturnType<typeof connect>;
