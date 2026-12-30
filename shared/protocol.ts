import type { Snapshot } from "../server/world";

// Every message between browser and game server. The server trusts nothing: `parseClient` turns raw
// text into one of these or null, and anything else is dropped.

export const MAX_MESSAGE_BYTES = 512;
export const MAX_NAME = 16;
/** Room codes: 6 letters from an alphabet without look-alikes (no I/O/0/1), ≈ 7×10⁸ codes. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export type ClientMsg =
  | { t: "create"; name: string; char: string }
  | { t: "join"; code: string; name: string; char: string }
  | { t: "char"; char: string }
  | { t: "start" }
  | { t: "pick"; trigger: string; effect: string; target: string }
  /** Judging: `law` indexes the judge list; `who` is a seat, -1 for the ghost, null for "don't know". */
  | { t: "guess"; law: number; who: number | null }
  | { t: "ready" }
  | { t: "input"; seq: number; x: number; z: number; jump: boolean; grab: boolean; throw: boolean };

export interface RoomPlayer {
  name: string;
  char: string;
  bot: boolean;
}

export type Phase = "lobby" | "draft" | "playing" | "judge" | "reveal" | "final";

export interface RevealLaw {
  sentence: string;
  /** Seat index, or -1 for a ghost law. */
  author: number;
  /** Your guess on it (null: "don't know", or your own law). */
  yourGuess: number | null;
}

export type ServerMsg =
  | {
      t: "room";
      code: string;
      you: number;
      host: number;
      players: RoomPlayer[];
      phase: Phase;
      round: number;
      rounds: number;
      /** Seconds until this phase ends on its own; 0 if it has no timer. */
      secondsLeft: number;
    }
  /** Your secret hand for the draft (card ids). Nobody else's. */
  | { t: "hand"; triggers: string[]; effects: string[]; targets: string[] }
  /** Only ever your own law: other players' laws and all authors stay on the server until the reveal. */
  | { t: "law"; sentence: string }
  /** The laws to judge, shuffled; `mine` marks your own so you don't guess it. */
  | { t: "judge"; laws: { sentence: string; mine: boolean }[] }
  | { t: "reveal"; laws: RevealLaw[]; teamPoints: number; scores: { author: number; detective: number }[]; totals: number[] }
  | { t: "snap"; s: Snapshot; ack: number }
  | { t: "error"; msg: string };

const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const axis = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : null);

/** A display name: trimmed, control characters removed, at most MAX_NAME characters. */
export function cleanName(v: unknown): string | null {
  if (!isStr(v, 64)) return null;
  const name = [...v.replace(/[\p{Cc}\p{Cf}]/gu, "").trim()].slice(0, MAX_NAME).join("");
  return name || null;
}

const charId = (v: unknown) => (isStr(v, 12) && /^[a-z]+$/.test(v) ? v : null);

export function parseClient(raw: string): ClientMsg | null {
  if (raw.length > MAX_MESSAGE_BYTES) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!m || typeof m !== "object") return null;
  switch (m.t) {
    case "create": {
      const name = cleanName(m.name);
      const char = charId(m.char);
      return name && char ? { t: "create", name, char } : null;
    }
    case "join": {
      const name = cleanName(m.name);
      const char = charId(m.char);
      const code = isStr(m.code, 12) ? m.code.trim().toUpperCase() : "";
      if (!name || !char || code.length !== CODE_LENGTH || [...code].some((c) => !CODE_ALPHABET.includes(c))) return null;
      return { t: "join", code, name, char };
    }
    case "char": {
      const char = charId(m.char);
      return char ? { t: "char", char } : null;
    }
    case "start":
      return { t: "start" };
    case "ready":
      return { t: "ready" };
    case "pick": {
      const card = (v: unknown) => (isStr(v, 20) && /^[a-z0-9-]+$/.test(v) ? v : null);
      const [trigger, effect, target] = [card(m.trigger), card(m.effect), card(m.target)];
      return trigger && effect && target ? { t: "pick", trigger, effect, target } : null;
    }
    case "guess": {
      const seat = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= -1 && v < 8;
      if (typeof m.law !== "number" || !Number.isInteger(m.law) || m.law < 0 || m.law > 12) return null;
      if (m.who !== null && !seat(m.who)) return null;
      return { t: "guess", law: m.law, who: m.who as number | null };
    }
    case "input": {
      const x = axis(m.x);
      const z = axis(m.z);
      if (x === null || z === null || typeof m.seq !== "number" || !Number.isSafeInteger(m.seq)) return null;
      return { t: "input", seq: m.seq, x, z, jump: m.jump === true, grab: m.grab === true, throw: m.throw === true };
    }
  }
  return null;
}
