/// <reference types="node" />
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { startServer } from "./main";
import { TRIGGERS, EFFECTS } from "../shared/cards";
import type { ServerMsg } from "../shared/protocol";
import type { RoomOptions } from "./rooms";

// A short draft: bots and the timer pick for everyone, so tests reach the play phase quickly.
const FAST: RoomOptions = { draftSeconds: 0.3 };

type Server = Awaited<ReturnType<typeof startServer>>;
let server: Server | undefined;
const clients: WebSocket[] = [];
afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
  server = undefined;
});

/** A test browser: a real socket that records every message. */
async function client(port: number) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  clients.push(ws);
  const got: ServerMsg[] = [];
  const raw: string[] = [];
  ws.on("message", (d) => {
    raw.push(d.toString());
    got.push(JSON.parse(d.toString()));
  });
  await new Promise((ok) => ws.once("open", ok));
  const send = (m: unknown) => ws.send(typeof m === "string" ? m : JSON.stringify(m));
  /** Waits until a message matches, returning it. */
  async function until<T extends ServerMsg["t"]>(t: T, ok: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true, ms = 4000) {
    const end = Date.now() + ms;
    for (;;) {
      const m = got.find((x): x is Extract<ServerMsg, { t: T }> => x.t === t && ok(x as Extract<ServerMsg, { t: T }>));
      if (m) return m;
      if (Date.now() > end) throw new Error(`no "${t}" message in ${ms} ms`);
      await new Promise((r) => setTimeout(r, 10));
    }
  }
  const last = <T extends ServerMsg["t"]>(t: T) => got.filter((x): x is Extract<ServerMsg, { t: T }> => x.t === t).at(-1);
  return { ws, got, raw, send, until, last };
}

async function roomOfThree(opts: RoomOptions = {}) {
  server = await startServer(0, 0, { ...FAST, ...opts });
  const a = await client(server.port);
  a.send({ t: "create", name: "অনু", char: "bolu" });
  const { code } = await a.until("room");
  const b = await client(server.port);
  const c = await client(server.port);
  b.send({ t: "join", code, name: "বিনু", char: "miu" });
  await a.until("room", (m) => m.players.length === 2); // join in order, so seats are a, b, c
  c.send({ t: "join", code, name: "চিনু", char: "dino" });
  await a.until("room", (m) => m.players.length === 3);
  return { a, b, c, code };
}

describe("rooms", () => {
  it("creates a room with an unguessable code, and others join with it", async () => {
    const { a, b, c, code } = await roomOfThree();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    const room = await c.until("room", (m) => m.players.length === 3);
    expect(room.players.map((p) => p.name)).toEqual(["অনু", "বিনু", "চিনু"]);
    expect(room.you).toBe(2);
    expect(room.host).toBe(0);
    expect((await b.until("room")).code).toBe(code);
    expect(a.last("room")!.phase).toBe("lobby");
  });

  it("rejects a wrong code and a full room", async () => {
    const { a, code } = await roomOfThree();
    const stranger = await client(server!.port);
    stranger.send({ t: "join", code: code === "AAAAAA" ? "BBBBBB" : "AAAAAA", name: "x", char: "bolu" });
    expect((await stranger.until("error")).msg).toContain("কোনো রুম নেই");
    const d = await client(server!.port);
    d.send({ t: "join", code, name: "ডিনু", char: "bolu" });
    await a.until("room", (m) => m.players.length === 4);
    const e = await client(server!.port);
    e.send({ t: "join", code, name: "ইনু", char: "bolu" });
    expect((await e.until("error")).msg).toContain("ভর্তি");
  });

  it("only the host can start; then everyone gets snapshots at about 20 Hz", async () => {
    const { a, b, c } = await roomOfThree();
    b.send({ t: "start" });
    await new Promise((r) => setTimeout(r, 300));
    expect(b.got.some((m) => m.t === "snap")).toBe(false);
    a.send({ t: "start" });
    await c.until("room", (m) => m.phase === "playing");
    await c.until("snap");
    const n0 = c.got.filter((m) => m.t === "snap").length;
    await new Promise((r) => setTimeout(r, 1000));
    const perSecond = c.got.filter((m) => m.t === "snap").length - n0;
    expect(perSecond).toBeGreaterThan(14);
    expect(perSecond).toBeLessThan(26);
    expect(c.last("snap")!.s.players).toHaveLength(3);
  });

  it("input moves your own player on the server, and acks its sequence number", async () => {
    const { a } = await roomOfThree({ noLaws: true });
    a.send({ t: "start" });
    const first = await a.until("snap");
    const x0 = first.s.players[0].x;
    for (let seq = 1; seq <= 30; seq++) {
      a.send({ t: "input", seq, x: 1, z: 0, jump: false, grab: false, throw: false });
      await new Promise((r) => setTimeout(r, 16));
    }
    const after = await a.until("snap", (m) => m.ack === 30);
    expect(after.s.players[0].x - x0).toBeGreaterThan(1);
  });

  it("starting with one person fills the room with bots", async () => {
    server = await startServer(0, 0, FAST);
    const a = await client(server.port);
    a.send({ t: "create", name: "একা", char: "bolu" });
    await a.until("room");
    a.send({ t: "start" });
    const room = await a.until("room", (m) => m.phase === "playing");
    expect(room.players).toHaveLength(3);
    expect(room.players.filter((p) => p.bot)).toHaveLength(2);
  });

  it("a client only ever learns its own law: nobody else's law or any author", async () => {
    const { a, b, c } = await roomOfThree();
    a.send({ t: "start" });
    for (const x of [a, b, c]) await x.until("snap");
    await new Promise((r) => setTimeout(r, 500));
    const sentences = [a, b, c].map((x) => x.got.filter((m) => m.t === "law"));
    for (const s of sentences) expect(s).toHaveLength(1); // exactly one: their own
    const mine = sentences.map((s) => (s[0] as { sentence: string }).sentence);
    const cardIds = [...TRIGGERS.map((t) => t.id), ...EFFECTS.map((e) => e.id)];
    [a, b, c].forEach((x, i) => {
      const everything = x.raw.filter((r) => !r.startsWith(`{"t":"hand"`)).join("\n"); // your own hand has card ids, of course
      for (let j = 0; j < 3; j++) if (mine[j] !== mine[i]) expect(everything).not.toContain(mine[j]);
      for (const id of cardIds) expect(everything).not.toContain(`"${id}"`);
      expect(everything).not.toMatch(/author|"laws"/i);
    });
  });

  it("ignores malformed, oversized and out-of-range messages", async () => {
    const { a } = await roomOfThree();
    a.send("not json");
    a.send({ t: "nope" });
    a.send({ t: "create", name: "", char: "bolu" });
    a.send("x".repeat(2000)); // over maxPayload: the socket is closed, so do this last on its own client
    await new Promise((r) => setTimeout(r, 200));
    expect(a.got.filter((m) => m.t === "error")).toHaveLength(0);

    server && (await server.close());
    server = await startServer(0, 0, { ...FAST, noLaws: true });
    const b = await client(server.port);
    b.send({ t: "create", name: "বি", char: "bolu" });
    await b.until("room");
    b.send({ t: "start" });
    const first = await b.until("snap");
    for (let seq = 1; seq <= 30; seq++) b.send({ t: "input", seq, x: 1e9, z: 0, jump: false, grab: false, throw: false });
    const later = await b.until("snap", (m) => m.ack === 30);
    await new Promise((r) => setTimeout(r, 500));
    const last = b.last("snap")!;
    // A huge axis is clamped to 1: at walking speed (5 m/s) nobody covers more than ~4 m in 0.7 s.
    expect(Math.abs(last.s.players[0].x - first.s.players[0].x)).toBeLessThan(4);
    expect(later).toBeTruthy();
  });

  it("drops a flood of messages and kicks a client that keeps flooding", async () => {
    server = await startServer(0, 0, FAST);
    const a = await client(server.port);
    const closed = new Promise((ok) => a.ws.once("close", ok));
    for (let i = 0; i < 700; i++) a.send({ t: "char", char: "bolu" });
    await closed;
    expect(a.ws.readyState).toBe(WebSocket.CLOSED);
  });

  it("someone leaving mid-round is replaced by a bot; the last to leave closes the room", async () => {
    const { a, b, c, code } = await roomOfThree();
    a.send({ t: "start" });
    await c.until("snap");
    b.ws.close();
    const room = await a.until("room", (m) => !!m.players[1]?.bot);
    expect(room.players).toHaveLength(3);
    a.ws.close();
    c.ws.close();
    await new Promise((r) => setTimeout(r, 200));
    expect(server!.rooms.rooms.has(code)).toBe(false);
  });

  it("still plays with 150 ms of lag each way", async () => {
    server = await startServer(0, 150, { ...FAST, noLaws: true });
    const a = await client(server.port);
    a.send({ t: "create", name: "লাগ", char: "bolu" });
    await a.until("room");
    a.send({ t: "start" });
    const first = await a.until("snap");
    for (let seq = 1; seq <= 40; seq++) {
      a.send({ t: "input", seq, x: 1, z: 0, jump: false, grab: false, throw: false });
      await new Promise((r) => setTimeout(r, 16));
    }
    const after = await a.until("snap", (m) => m.ack === 40);
    expect(after.s.players[0].x - first.s.players[0].x).toBeGreaterThan(1);
  });
});

describe("match flow", () => {
  type Client = Awaited<ReturnType<typeof client>>;
  const QUICK: RoomOptions = { draftSeconds: 5, roundSeconds: 0.5, judgeSeconds: 5, revealSeconds: 0.3, rounds: 2 };

  /** Picks a law from the client's newest hand, trying other pairs if someone took this one. */
  async function pickFrom(x: Client) {
    const hand = await x.until("hand", (m) => m === x.last("hand"));
    const lawsBefore = x.got.filter((m) => m.t === "law").length;
    for (const t of hand.triggers)
      for (const e of hand.effects) {
        x.send({ t: "pick", trigger: t, effect: e, target: hand.targets[0] });
        await new Promise((r) => setTimeout(r, 60));
        if (x.got.filter((m) => m.t === "law").length > lawsBefore) return;
      }
    throw new Error("could not pick any law");
  }

  it("draft → play → judge → reveal, for every round, then the final", async () => {
    const { a, b, c } = await roomOfThree(QUICK);
    a.send({ t: "start" });
    for (let round = 1; round <= 2; round++) {
      await a.until("room", (m) => m.phase === "draft" && m.round === round);
      for (const x of [a, b, c]) await x.until("hand", (m) => x.got.filter((g) => g.t === "hand").length === round && m === x.last("hand"));
      for (const x of [a, b, c]) await pickFrom(x);
      await a.until("room", (m) => m.phase === "playing" && m.round === round);
      const judge = await a.until("judge", () => a.got.filter((g) => g.t === "judge").length === round);
      const judging = a.last("judge")!;
      expect(judging.laws).toHaveLength(5); // 3 players + 2 ghost laws (B5)
      expect(judging.laws.filter((l) => l.mine)).toHaveLength(1);
      // a calls every law the ghost's; b and c don't know.
      judging.laws.forEach((l, i) => !l.mine && a.send({ t: "guess", law: i, who: -1 }));
      for (const x of [a, b, c]) x.send({ t: "ready" });
      await a.until("reveal", () => a.got.filter((g) => g.t === "reveal").length === round);
      const reveal = a.last("reveal")!;
      expect(reveal.laws.filter((l) => l.author === -1)).toHaveLength(2);
      expect(reveal.laws.filter((l) => l.author === 0)).toHaveLength(1);
      expect(reveal.scores[0].detective).toBe(2 * 3 - 2 * 1); // two ghosts right, two players' laws wrong
      expect(reveal.scores[1].detective).toBe(0);
      expect(judge).toBeTruthy();
    }
    await a.until("room", (m) => m.phase === "final");
    const totals = a.last("reveal")!.totals;
    expect(totals[0]).toBeGreaterThanOrEqual(8); // detective 4 per round at least
  });

  it("judging shows sentences only; authors stay secret until the reveal", async () => {
    const { a, b, c } = await roomOfThree(QUICK);
    a.send({ t: "start" });
    for (const x of [a, b, c]) await pickFrom(x);
    await a.until("judge");
    expect(a.raw.join("\n")).not.toMatch(/author/);
    const law = a.last("judge")!.laws.find((l) => !l.mine)!;
    expect(Object.keys(law).sort()).toEqual(["mine", "sentence"]);
  });

  it("a pick must come from your own hand, and a taken pair is refused", async () => {
    const { a, b } = await roomOfThree(QUICK);
    a.send({ t: "start" });
    const ha = await a.until("hand");
    const hb = await b.until("hand");
    // A card that isn't in a's hand is ignored.
    const notMine = ["jump", "touch-red", "touch-green", "hold-egg", "stand-still", "walk-back", "near-other", "every-20s"].find((t) => !ha.triggers.includes(t))!;
    a.send({ t: "pick", trigger: notMine, effect: ha.effects[0], target: ha.targets[0] });
    await new Promise((r) => setTimeout(r, 150));
    expect(a.got.some((m) => m.t === "law")).toBe(false);
    // A pair a has taken is refused for b, if b's hand has it.
    const shared = ha.triggers.flatMap((t) => ha.effects.map((e) => [t, e])).find(([t, e]) => hb.triggers.includes(t) && hb.effects.includes(e));
    if (shared) {
      a.send({ t: "pick", trigger: shared[0], effect: shared[1], target: ha.targets[0] });
      await a.until("law");
      b.send({ t: "pick", trigger: shared[0], effect: shared[1], target: hb.targets[0] });
      expect((await b.until("error")).msg).toContain("আগেই");
    }
  });

  it("whoever doesn't pick in time gets a random law from their own hand", async () => {
    const { a, b, c } = await roomOfThree({ ...QUICK, draftSeconds: 0.4 });
    a.send({ t: "start" });
    for (const x of [a, b, c]) expect((await x.until("law")).sentence.length).toBeGreaterThan(5);
    await a.until("room", (m) => m.phase === "playing");
  });

  it("nobody can join mid-match; the room opens again at the final", async () => {
    const { a, b, c, code } = await roomOfThree({ ...QUICK, rounds: 1 });
    a.send({ t: "start" });
    const late = await client(server!.port);
    late.send({ t: "join", code, name: "দেরি", char: "bolu" });
    expect((await late.until("error")).msg).toContain("ম্যাচ চলছে");
    for (const x of [a, b, c]) await pickFrom(x);
    await a.until("judge");
    for (const x of [a, b, c]) x.send({ t: "ready" });
    await a.until("room", (m) => m.phase === "final", 12000);
    const again = await client(server!.port);
    again.send({ t: "join", code, name: "পরে", char: "bolu" });
    await a.until("room", (m) => m.players.some((p) => p.name === "পরে"));
  }, 20000);
});
