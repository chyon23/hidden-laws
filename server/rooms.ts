import { randomInt } from "node:crypto";
import { createWorld, NO_INPUT, STEP_SECONDS } from "./world";
import type { Input, World } from "./world";
import { dealGhosts, dealHands, pairFree, pairKey, randomChoice } from "./dealer";
import type { Hand } from "./dealer";
import { scoreRound } from "./scoring";
import type { Guess } from "./scoring";
import { seeded } from "../shared/random";
import { LIMITS } from "../shared/limits";
import { makeLaw } from "../shared/law";
import type { Law } from "../shared/law";
import { CODE_ALPHABET, CODE_LENGTH, parseClient } from "../shared/protocol";
import type { ClientMsg, Phase, RoomPlayer, ServerMsg } from "../shared/protocol";
import { botInput, newBotMemory } from "../sim/bot";
import type { BotMemory } from "../sim/bot";

// Rooms live in memory only and vanish when the last person leaves. A match is LIMITS.roundsPerMatch
// rounds of: draft (pick a law from your hand) → play → judge (guess the authors) → reveal (scores).
// The server runs the world; clients send input and get snapshots. Until the reveal, a client only
// ever learns its own hand and its own law.

/** One connected browser, whatever the transport. */
export interface Conn {
  send(text: string): void;
  close(): void;
}

export interface Timing {
  draftSeconds: number;
  roundSeconds: number;
  judgeSeconds: number;
  revealSeconds: number;
  rounds: number;
}

export interface RoomOptions extends Partial<Timing> {
  /** Laws are drafted and judged but have no effect in the world (tests that need plain movement). */
  noLaws?: boolean;
}

const SNAP_EVERY = 3; // 60 Hz physics, 20 Hz snapshots
const RATE_LIMIT = 120; // messages per second per connection; more are dropped
const RATE_KICK = 600; // this many in one second closes the connection
const BOT_NAMES = ["বট টুনি", "বট মিঠু", "বট পটলা"];

interface Seat extends RoomPlayer {
  conn: Conn | null; // null for a bot or someone who left mid-match
  input: Input;
  grabQueued: boolean;
  throwQueued: boolean;
  seq: number;
  mem: BotMemory;
}

const newSeat = (name: string, char: string, conn: Conn | null): Seat => ({
  name,
  char,
  bot: !conn,
  conn,
  input: NO_INPUT,
  grabQueued: false,
  throwQueued: false,
  seq: 0,
  mem: newBotMemory(),
});

class Room {
  seats: Seat[] = [];
  host = 0;
  phase: Phase | "starting" = "lobby";
  world: World | null = null;
  private round = 0;
  private totals: number[] = [];
  private deadline = 0; // performance.now() ms when the current phase times out; 0 = no timer
  private phaseTimer: ReturnType<typeof setTimeout> | undefined;
  private loop: ReturnType<typeof setInterval> | undefined;
  private rand = seeded(randomInt(2 ** 31));
  private timing: Timing;
  // This round
  private hands: Hand[] = [];
  private picks: (Law | null)[] = [];
  private used = new Set<string>();
  private laws: Law[] = [];
  private authors: number[] = [];
  private order: number[] = []; // judge list position → law index
  private guesses: Guess[][] = [];
  private ready = new Set<number>();
  private teamPoints = 0;
  private affected: number[] = [];

  constructor(
    readonly code: string,
    private onEmpty: () => void,
    private opts: RoomOptions = {},
  ) {
    this.timing = {
      draftSeconds: opts.draftSeconds ?? LIMITS.draftSeconds,
      roundSeconds: opts.roundSeconds ?? LIMITS.roundSeconds,
      judgeSeconds: opts.judgeSeconds ?? LIMITS.judgeSeconds,
      revealSeconds: opts.revealSeconds ?? LIMITS.revealSeconds,
      rounds: opts.rounds ?? LIMITS.roundsPerMatch,
    };
  }

  get humans() {
    return this.seats.filter((s) => s.conn);
  }

  get joinable() {
    return this.phase === "lobby" || this.phase === "final";
  }

  add(conn: Conn, name: string, char: string) {
    this.seats.push(newSeat(name, char, conn));
    this.totals.push(0);
    this.broadcastRoom();
  }

  remove(conn: Conn) {
    const i = this.seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    if (this.joinable) {
      this.seats.splice(i, 1);
      this.totals.splice(i, 1);
      if (this.host === i) this.host = 0;
      else if (this.host > i) this.host--;
    } else {
      // Mid-match: a bot takes over the seat so the team is not left short.
      Object.assign(this.seats[i], { conn: null, bot: true, input: NO_INPUT });
      this.ready.add(i);
    }
    // Bots don't keep an empty room alive.
    if (!this.humans.length) return this.destroy();
    if (!this.seats[this.host]?.conn) this.host = this.seats.findIndex((s) => s.conn);
    this.broadcastRoom();
    this.advanceIfAllDone();
  }

  handle(conn: Conn, msg: ClientMsg) {
    const i = this.seats.findIndex((s) => s.conn === conn);
    if (i < 0) return;
    const seat = this.seats[i];
    switch (msg.t) {
      case "char":
        seat.char = msg.char;
        return this.broadcastRoom();
      case "start":
        if (i !== this.host) return;
        if (this.joinable) return this.newMatch();
        if (this.phase === "reveal") return this.afterReveal(); // the host may skip the wait
        return;
      case "pick":
        return this.pick(i, msg);
      case "guess": {
        const law = this.order[msg.law];
        if (this.phase !== "judge" || law === undefined || this.authors[law] === i) return;
        if (msg.who !== null && msg.who >= this.seats.length) return;
        this.guesses[i][law] = msg.who;
        return;
      }
      case "ready":
        if (this.phase !== "judge") return;
        this.ready.add(i);
        return this.advanceIfAllDone();
      case "input":
        if (this.phase !== "playing" || msg.seq <= seat.seq) return;
        seat.seq = msg.seq;
        seat.input = { x: msg.x, z: msg.z, jump: msg.jump, grab: false };
        // Taps must not be lost between physics steps: keep them until the next step uses them.
        seat.grabQueued ||= msg.grab;
        seat.throwQueued ||= msg.throw;
    }
  }

  // ---- Match and phases ----

  private newMatch() {
    // Drop bots from last match, then fill up to the minimum with fresh ones.
    const keep = this.seats.map((s, i) => (s.conn ? i : -1)).filter((i) => i >= 0);
    this.seats = keep.map((i) => this.seats[i]);
    this.host = Math.max(0, this.seats.findIndex((s) => s.conn));
    for (let b = 0; this.seats.length < LIMITS.minPlayers; b++) this.seats.push(newSeat(BOT_NAMES[b], "robo", null));
    this.totals = this.seats.map(() => 0);
    this.round = 0;
    this.startDraft();
  }

  private startDraft() {
    this.round++;
    this.phase = "draft";
    this.hands = dealHands(this.seats.length, this.rand);
    this.picks = this.seats.map(() => null);
    this.used = new Set();
    this.ready = new Set();
    this.seats.forEach((s, i) => {
      if (s.conn) this.send(s, { t: "hand", ...this.hands[i] });
      else this.autoPick(i); // bots choose at once
    });
    this.setTimer(this.timing.draftSeconds, () => this.endDraft());
    this.broadcastRoom();
  }

  private pick(i: number, msg: Extract<ClientMsg, { t: "pick" }>) {
    if (this.phase !== "draft" || this.picks[i]) return;
    const hand = this.hands[i];
    if (!hand.triggers.includes(msg.trigger) || !hand.effects.includes(msg.effect) || !hand.targets.includes(msg.target)) return;
    if (!pairFree(this.used, msg.trigger, msg.effect)) return this.error(this.seats[i], "এই জোড়া কেউ আগেই নিয়েছে, অন্যটা বাছো");
    this.claim(i, makeLaw(msg.trigger, msg.effect, msg.target));
    this.advanceIfAllDone();
  }

  private autoPick(i: number) {
    const [t, e, g] = randomChoice(this.rand)(this.hands[i], (tt, ee) => pairFree(this.used, tt, ee));
    this.claim(i, makeLaw(t, e, g));
  }

  private claim(i: number, law: Law) {
    this.picks[i] = law;
    this.used.add(pairKey(law.trigger.id, law.effect.id));
    this.ready.add(i);
    this.send(this.seats[i], { t: "law", sentence: law.sentence });
  }

  /** Ends the draft or the judging early once every seat is done. */
  private advanceIfAllDone() {
    if (this.ready.size < this.seats.length) return;
    if (this.phase === "draft") this.endDraft();
    else if (this.phase === "judge") this.endJudge();
  }

  private endDraft() {
    if (this.phase !== "draft") return;
    this.picks.forEach((p, i) => p ?? this.autoPick(i)); // too slow: a random free law from your hand
    const ghosts = dealGhosts(this.used, this.seats.length, this.rand);
    this.laws = [...(this.picks as Law[]), ...ghosts];
    this.authors = [...this.seats.keys(), ...ghosts.map(() => -1)];
    void this.startPlay();
  }

  private async startPlay() {
    this.phase = "starting";
    this.clearTimer();
    const n = this.seats.length;
    this.world?.free();
    this.world = null;
    const laws = this.opts.noLaws ? [] : this.laws;
    const world = await createWorld({ players: n, laws, authors: this.authors.slice(0, laws.length), seed: randomInt(2 ** 31) });
    if (this.phase !== "starting") return world.free(); // everyone left while the world was being built
    this.world = world;
    for (const s of this.seats) (s.seq = 0), (s.mem = newBotMemory()), (s.input = NO_INPUT);
    this.phase = "playing";
    this.deadline = performance.now() + this.timing.roundSeconds * 1000;
    this.broadcastRoom();

    let last = performance.now();
    let acc = 0;
    let steps = 0;
    this.loop = setInterval(() => {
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
    const s = world.snapshot();
    if (s.time >= this.timing.roundSeconds) {
      this.broadcastSnap();
      this.stopLoop();
      this.teamPoints = s.points;
      this.affected = this.laws.map((_, li) => world.engine.influence[li]?.size ?? 0);
      this.startJudge();
    }
  }

  private startJudge() {
    this.phase = "judge";
    // Shuffled, so the list order says nothing about who wrote what.
    this.order = [...this.laws.keys()];
    for (let k = this.order.length - 1; k > 0; k--) {
      const j = Math.floor(this.rand() * (k + 1));
      [this.order[k], this.order[j]] = [this.order[j], this.order[k]];
    }
    this.guesses = this.seats.map(() => this.laws.map(() => null));
    this.ready = new Set(this.seats.flatMap((s, i) => (s.conn ? [] : [i]))); // bots say "don't know"
    this.seats.forEach((s, i) =>
      this.send(s, { t: "judge", laws: this.order.map((li) => ({ sentence: this.laws[li].sentence, mine: this.authors[li] === i })) }),
    );
    this.setTimer(this.timing.judgeSeconds, () => this.endJudge());
    this.broadcastRoom();
    this.advanceIfAllDone();
  }

  private endJudge() {
    if (this.phase !== "judge") return;
    const n = this.seats.length;
    const scores = scoreRound({ players: n, authors: this.authors, affected: this.affected, guesses: this.guesses, teamPoints: this.teamPoints });
    scores.forEach((s, i) => (this.totals[i] += s.author + s.detective));
    this.phase = "reveal";
    this.seats.forEach((s, i) =>
      this.send(s, {
        t: "reveal",
        laws: this.order.map((li) => ({
          sentence: this.laws[li].sentence,
          author: this.authors[li],
          yourGuess: this.authors[li] === i ? null : this.guesses[i][li],
        })),
        teamPoints: this.teamPoints,
        scores,
        totals: this.totals,
      }),
    );
    this.setTimer(this.timing.revealSeconds, () => this.afterReveal());
    this.broadcastRoom();
  }

  private afterReveal() {
    if (this.phase !== "reveal") return;
    this.clearTimer();
    if (this.round < this.timing.rounds) return this.startDraft();
    this.phase = "final";
    this.broadcastRoom();
  }

  // ---- Timers, teardown, sending ----

  private setTimer(seconds: number, then: () => void) {
    this.clearTimer();
    this.deadline = performance.now() + seconds * 1000;
    this.phaseTimer = setTimeout(then, seconds * 1000);
  }

  private clearTimer() {
    clearTimeout(this.phaseTimer);
    this.phaseTimer = undefined;
    this.deadline = 0;
  }

  private stopLoop() {
    clearInterval(this.loop);
    this.loop = undefined;
  }

  destroy() {
    this.stopLoop();
    this.clearTimer();
    this.phase = "final";
    this.world?.free();
    this.world = null;
    for (const s of this.seats) s.conn?.close();
    this.seats = [];
    this.onEmpty();
  }

  private send(s: Seat, msg: ServerMsg) {
    s.conn?.send(JSON.stringify(msg));
  }

  private error(s: Seat, msg: string) {
    this.send(s, { t: "error", msg });
  }

  private broadcastSnap() {
    const s = this.world!.snapshot();
    for (const seat of this.seats) this.send(seat, { t: "snap", s, ack: seat.seq });
  }

  broadcastRoom() {
    const players = this.seats.map(({ name, char, bot }) => ({ name, char, bot }));
    const phase: Phase = this.phase === "starting" ? "draft" : this.phase;
    const secondsLeft = this.deadline ? Math.max(0, Math.ceil((this.deadline - performance.now()) / 1000)) : 0;
    const { round, timing } = this;
    this.seats.forEach((s, you) =>
      this.send(s, { t: "room", code: this.code, you, host: this.host, players, phase, round, rounds: timing.rounds, secondsLeft }),
    );
  }
}

export function createRooms(opts: RoomOptions = {}) {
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
        room = new Room(code, () => rooms.delete(code), opts);
        rooms.set(code, room);
      } else {
        room = rooms.get(msg.code);
        if (!room) return error(conn, "এই কোডের কোনো রুম নেই");
        if (!room.joinable) return error(conn, "ম্যাচ চলছে, শেষ হলে যোগ দিও");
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
