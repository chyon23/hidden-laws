/// <reference types="node" />
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { startServer } from "./main";
import { TRIGGERS, EFFECTS } from "../shared/cards";
import type { ServerMsg } from "../shared/protocol";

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

async function roomOfThree(noLaws = false) {
  server = await startServer(0, 0, { noLaws });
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
    const { a } = await roomOfThree(true);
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
    server = await startServer(0);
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
      const everything = x.raw.join("\n");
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
    server = await startServer(0, 0, { noLaws: true });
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
    server = await startServer(0);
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
    server = await startServer(0, 150, { noLaws: true });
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
