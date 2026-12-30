/// <reference types="node" />
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { MAX_MESSAGE_BYTES } from "../shared/protocol";
import { createRooms } from "./rooms";
import type { Conn, RoomOptions } from "./rooms";

// Game server: WebSocket on /ws. PORT (default 8787), LAG_MS (artificial one-way delay for
// testing, default 0), and ROUNDS / ROUND_SECONDS (shorter matches for testing) come from the environment.

export function startServer(port: number, lagMs = 0, opts: RoomOptions = {}) {
  const rooms = createRooms(opts);
  const http = createServer((_, res) => res.writeHead(404).end());
  const wss = new WebSocketServer({ server: http, path: "/ws", maxPayload: MAX_MESSAGE_BYTES });
  const later = (fn: () => void) => (lagMs ? setTimeout(fn, lagMs) : fn());

  wss.on("connection", (ws) => {
    const conn: Conn = {
      send: (text) => later(() => ws.readyState === ws.OPEN && ws.send(text)),
      close: () => ws.close(),
    };
    ws.on("message", (data, isBinary) => {
      if (isBinary) return;
      const text = data.toString();
      later(() => rooms.message(conn, text));
    });
    ws.on("close", () => later(() => rooms.close(conn)));
    ws.on("error", () => ws.close());
  });

  return new Promise<{ port: number; rooms: typeof rooms; close: () => Promise<void> }>((resolve) => {
    http.listen(port, () => {
      const addr = http.address();
      resolve({
        port: typeof addr === "object" && addr ? addr.port : port,
        rooms,
        close: () => {
          for (const room of [...rooms.rooms.values()]) room.destroy();
          wss.close();
          return new Promise((done) => http.close(() => done()));
        },
      });
    });
  });
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("/server/main.js")) {
  const port = Number(process.env.PORT ?? 8787);
  const lag = Number(process.env.LAG_MS ?? 0);
  // For quick manual tests: ROUNDS=2 ROUND_SECONDS=20 npm run server
  const opts: RoomOptions = {};
  if (process.env.ROUNDS) opts.rounds = Number(process.env.ROUNDS);
  if (process.env.ROUND_SECONDS) opts.roundSeconds = Number(process.env.ROUND_SECONDS);
  startServer(port, lag, opts).then((s) => console.log(`Hidden Laws server on ws://localhost:${s.port}/ws${lag ? ` (lag ${lag} ms)` : ""}`));
}
