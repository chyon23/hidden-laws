import { randomInt } from "node:crypto";
import { createWorld, NO_INPUT, STEP_SECONDS } from "./world";
import type { Input, World } from "./world";
import { dealRound } from "./dealer";
import { seeded } from "../shared/random";
import { LIMITS } from "../shared/limits";
import { CODE_ALPHABET, CODE_LENGTH, parseClient } from "../shared/protocol";
import type { ClientMsg, RoomPlayer, ServerMsg } from "../shared/protocol";
import { botInput, newBotMemory } from "../sim/bot";
import type { BotMemory } from "../sim/bot";

// Rooms live in memory only and vanish when the last person leaves. The server runs the world;
// clients send input and get snapshots. A client only ever learns its own law.

/** One connected browser, whatever the transport. */
export interface Conn {
  send(text: string): void;
  close(): void;
}

const SNAP_EVERY = 3; // 60 Hz physics, 20 Hz snapshots
const RATE_LIMIT = 120; // messages per second per connection; more are dropped
const RATE_KICK = 600; // this many in one second closes the connection
const BOT_NAMES = ["বট টুনি", "বট মিঠু", "বট পটলা"];

interface Seat extends RoomPlayer {
  conn: Conn | null; // null for a bot or someone who left mid-round
  input: Input;
  grabQueued: boolean;
  throwQueued: boolean;
  seq: number;
  mem: BotMemory;
}

class Room {
  seats: Seat[] = [];
  host = 0;
  phase: "lobby" | "starting" | "playing" | "over" = "lobby";
  world: World | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private rand = seeded(randomInt(2 ** 31));

  constructor(
    readonly code: string,
    private onEmpty: () => void,
    private noLaws = false,
  ) {}

  get humans() {
    return this.seats.filter((s) => s.conn);
  }

  add(conn: Conn, name: string, char: string) {
    this.seats.push({ name, char, bot: false, conn, input: NO_INPUT, grabQueued: false, throwQueued: false, seq: 0, mem: newBotMemory() });
    this.broadcastRoom();
  }

  remove(conn: Conn) {
    const i = this.seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    if (this.phase === "lobby" || this.phase === "over") {
      this.seats.splice(i, 1);
      if (this.host === i) this.host = 0;
      else if (this.host > i) this.host--;
    } else {
      // Mid-round: a bot takes over the seat so the team is not left short.
      Object.assign(this.seats[i], { conn: null, bot: true, input: NO_INPUT });
    }
    // Bots from an earlier round don't keep an empty room alive.
    if (!this.humans.length) return this.destroy();
    if (!this.seats[this.host]?.conn) this.host = this.seats.findIndex((s) => s.conn);
    this.broadcastRoom();
  }

  handle(conn: Conn, msg: ClientMsg) {
    const i = this.seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    const seat = this.seats[i];
    if (msg.t === "char") {
      seat.char = msg.char;
      this.broadcastRoom();
    } else if (msg.t === "start") {
      if (i === this.host && (this.phase === "lobby" || this.phase === "over")) void this.start();
    } else if (msg.t === "input" && this.phase === "playing" && msg.seq > seat.seq) {
      seat.seq = msg.seq;
      seat.input = { x: msg.x, z: msg.z, jump: msg.jump, grab: false };
      // Taps must not be lost between physics steps: keep them until the next step uses them.
      seat.grabQueued ||= msg.grab;
      seat.throwQueued ||= msg.throw;
    }
  }

  async start() {
    this.phase = "starting";
    // Drop bots from last round, then fill up to the minimum with fresh ones.
    this.seats = this.seats.filter((s) => s.conn);
    this.host = Math.max(0, this.seats.findIndex((s) => s.conn));
    for (let b = 0; this.seats.length < LIMITS.minPlayers; b++) {
      this.seats.push({ name: BOT_NAMES[b], char: "robo", bot: true, conn: null, input: NO_INPUT, grabQueued: false, throwQueued: false, seq: 0, mem: newBotMemory() });
    }
    const n = this.seats.length;
    const seed = randomInt(2 ** 31);
    const dealt = this.noLaws ? { laws: [], authors: [] as number[] } : dealRound(n, seeded(seed));
    this.world?.free();
    this.world = await createWorld({ players: n, laws: dealt.laws, authors: dealt.authors, seed });
    if (this.phase !== "starting") return; // everyone left while the world was being built
    this.seats.forEach((s, i) => {
      s.seq = 0;
      s.mem = newBotMemory();
      const law = dealt.laws[dealt.authors.indexOf(i)];
      if (law) this.send(s, { t: "law", sentence: law.sentence });
    });
    this.phase = "playing";
    this.broadcastRoom();

    let last = performance.now();
    let acc = 0;
    let steps = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - last) / 1000, 0.25); // a stalled server catches up a little, not forever
      last = now;
      while (acc >= STEP_SECONDS && this.phase === "playing") {
        acc -= STEP_SECONDS;
        this.step();
        if (++steps % SNAP_EVERY === 0) this.broadcastSnap();
      }
    }, 1000 / 60);
  }

  private step() {
    const world = this.world!;
    const before = world.snapshot();
    const inputs = this.seats.map((s, i) => {
      if (!s.conn) return botInput(before, i, s.mem, this.rand);
      const input = { ...s.input, grab: s.grabQueued, throw: s.throwQueued };
      s.grabQueued = s.throwQueued = false;
      return input;
    });
    world.step(inputs);
    if (world.snapshot().time >= LIMITS.roundSeconds) {
      this.broadcastSnap();
      this.stopLoop();
      this.phase = "over";
      this.broadcastRoom();
    }
  }

  private stopLoop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  destroy() {
    this.stopLoop();
    this.phase = "over";
    this.world?.free();
    this.world = null;
    for (const s of this.seats) s.conn?.close();
    this.seats = [];
    this.onEmpty();
  }

  private send(s: Seat, msg: ServerMsg) {
    s.conn?.send(JSON.stringify(msg));
  }

  private broadcastSnap() {
    const s = this.world!.snapshot();
    for (const seat of this.seats) this.send(seat, { t: "snap", s, ack: seat.seq });
  }

  broadcastRoom() {
    const players = this.seats.map(({ name, char, bot }) => ({ name, char, bot }));
    const phase = this.phase === "starting" ? "lobby" : this.phase;
    this.seats.forEach((s, you) => this.send(s, { t: "room", code: this.code, you, host: this.host, players, phase }));
  }
}

/** `noLaws` is for tests that need plain movement. */
export function createRooms({ noLaws = false } = {}) {
  const rooms = new Map<string, Room>();
  const roomOf = new Map<Conn, Room>();
  const rate = new Map<Conn, { second: number; count: number }>();

  function newCode() {
    for (;;) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
      if (!rooms.has(code)) return code;
    }
  }
  const error = (conn: Conn, msg: string) => conn.send(JSON.stringify({ t: "error", msg } satisfies ServerMsg));

  function message(conn: Conn, raw: string) {
    const second = Math.floor(performance.now() / 1000);
    const r = rate.get(conn) ?? { second, count: 0 };
    if (r.second !== second) (r.second = second), (r.count = 0);
    rate.set(conn, r);
    if (++r.count > RATE_KICK) return conn.close();
    if (r.count > RATE_LIMIT) return;

    const msg = parseClient(raw);
    if (!msg) return; // malformed or oversized: ignore
    const current = roomOf.get(conn);
    if (msg.t === "create" || msg.t === "join") {
      if (current) return error(conn, "তুমি আগেই একটা রুমে আছো");
      let room: Room | undefined;
      if (msg.t === "create") {
        const code = newCode();
        room = new Room(code, () => rooms.delete(code), noLaws);
        rooms.set(code, room);
      } else {
        room = rooms.get(msg.code);
        if (!room) return error(conn, "এই কোডের কোনো রুম নেই");
        if (room.phase !== "lobby" && room.phase !== "over") return error(conn, "খেলা চলছে, একটু পরে চেষ্টা করো");
        if (room.humans.length >= LIMITS.maxPlayers) return error(conn, "রুম ভর্তি");
      }
      roomOf.set(conn, room);
      room.add(conn, msg.name, msg.char);
      return;
    }
    current?.handle(conn, msg);
  }

  function close(conn: Conn) {
    roomOf.get(conn)?.remove(conn);
    roomOf.delete(conn);
    rate.delete(conn);
  }

  return { message, close, rooms };
}
