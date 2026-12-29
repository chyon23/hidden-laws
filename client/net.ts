import type { Input, PlayerSnapshot, Snapshot } from "../server/world";
import type { ClientMsg, ServerMsg } from "../shared/protocol";

// Connection to the game server, plus a snapshot buffer that renders slightly in the past and
// interpolates between the two snapshots around that moment, so 20 Hz updates look smooth.

const INTERP_MS = 100; // two snapshot intervals: one lost or late packet doesn't cause a jump
const SEND_EVERY_MS = 1000 / 60; // under the server's rate limit even on 144 Hz screens

export const serverUrl = () =>
  new URLSearchParams(location.search).get("server") ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:8787/ws`;

export function connect(url: string, on: (m: ServerMsg) => void, onClose: () => void) {
  const ws = new WebSocket(url);
  const buffer: { at: number; s: Snapshot }[] = [];
  let seq = 0;
  let lastSend = 0;
  let pendingGrab = false;
  let pendingThrow = false;

  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data) as ServerMsg;
    if (m.t === "snap") {
      buffer.push({ at: performance.now(), s: m.s });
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
      send({ t: "input", seq: ++seq, x: i.x, z: i.z, jump: i.jump, grab: pendingGrab, throw: pendingThrow });
      pendingGrab = pendingThrow = false;
    },
    clearSnapshots: () => (buffer.length = 0),
    /** The world as it was INTERP_MS ago, interpolated; null before the first snapshot. */
    snapshot(): Snapshot | null {
      if (!buffer.length) return null;
      const t = performance.now() - INTERP_MS;
      let k = buffer.findIndex((b) => b.at > t);
      if (k === -1) return buffer[buffer.length - 1].s; // late: hold the newest
      if (k === 0) return buffer[0].s;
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
    },
  };
}

export type Net = ReturnType<typeof connect>;
