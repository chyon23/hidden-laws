import type { Law } from "../shared/law";
import type { Glyph } from "../shared/cards";
import { LIMITS } from "../shared/limits";

// Which law fires, who it hits, and every limit that keeps the game playable.
// Pure logic: no physics, time is passed in, randomness is injected. The world feeds it trigger
// events and reads back modifiers; the engine never touches the egg, tower or timer (A2).

export interface TriggerEvent {
  trigger: string;
  /** The player who caused it; undefined for timer triggers. */
  player?: number;
}

/** Combined effect on one player, already clamped to LIMITS. */
export interface Mods {
  size: number;
  speed: number;
  gravity: number;
  jump: number;
  reverse: boolean;
  asleep: boolean;
  bounce: boolean;
}

export interface Applied {
  law: number;
  player: number;
  effect: string;
  glyph: Glyph;
  /** Instant effects (teleport) have no duration. */
  instant: boolean;
}

interface Active {
  law: number;
  player: number;
  effect: string;
  glyph: Glyph;
  until: number;
  depth: number;
}

const NO_MODS: Mods = { size: 1, speed: 1, gravity: 1, jump: 1, reverse: false, asleep: false, bounce: false };

const EFFECT_MODS: Record<string, Partial<Mods>> = {
  shrink: { size: 0.6 },
  grow: { size: 1.5 },
  slow: { speed: 0.5 },
  fast: { speed: 1.7 },
  float: { gravity: 0.25 },
  heavy: { gravity: 2, jump: 0.6, speed: 0.8 },
  reverse: { reverse: true },
  sleep: { asleep: true },
  bounce: { bounce: true },
  // teleport is instant: the world moves the player, nothing lingers
};

export interface EngineOptions {
  laws: Law[];
  players: number;
  /** Author of each law (player index); -1 for the ghost law. Influence skips the author. */
  authors?: number[];
  rand: () => number;
  /** World veto for effects that need room (grow, teleport). */
  canApply?: (player: number, effect: string) => boolean;
}

export function createLawEngine({ laws, players, authors = [], rand, canApply = () => true }: EngineOptions) {
  const active: Active[] = [];
  const cooldownUntil = new Map<string, number>();
  const hits: number[][] = Array.from({ length: players }, () => []);
  const shieldUntil: number[] = new Array(players).fill(0);
  /** Per law: which non-author players it has affected (for the author's score). */
  const influence = laws.map(() => new Set<number>());

  const key = (law: number, player: number) => `${law}:${player}`;
  const activeOn = (p: number) => active.filter((a) => a.player === p);

  /** An event caused while under an effect is one link further down a chain (A4). */
  function depthOf(e: TriggerEvent) {
    if (e.player === undefined) return 0;
    const on = activeOn(e.player);
    return on.length ? Math.max(...on.map((a) => a.depth)) + 1 : 0;
  }

  function targetsOf(law: Law, e: TriggerEvent, pos: { x: number; z: number }[]): number[] {
    if (law.target.id === "all") return [...Array(players).keys()];
    if (e.player === undefined) return [Math.floor(rand() * players)]; // timer: a random player
    if (law.target.id === "self") return [e.player];
    let best = -1;
    let bestD = Infinity;
    for (let q = 0; q < players; q++) {
      if (q === e.player) continue;
      const d = Math.hypot(pos[q].x - pos[e.player].x, pos[q].z - pos[e.player].z);
      if (d < bestD) (best = q), (bestD = d);
    }
    return best < 0 ? [] : [best];
  }

  function tryApply(li: number, p: number, depth: number, now: number): Applied | undefined {
    const law = laws[li];
    if (shieldUntil[p] > now) return;
    if (active.some((a) => a.law === li && a.player === p)) return; // no stacking or extending
    if ((cooldownUntil.get(key(li, p)) ?? 0) > now) return;
    if (law.seconds > 0 && activeOn(p).length >= LIMITS.maxEffectsPerPlayer) return; // A5
    if (!canApply(p, law.effect.id)) return;

    const instant = law.seconds === 0;
    if (instant) cooldownUntil.set(key(li, p), now + LIMITS.cooldownSeconds);
    else {
      active.push({ law: li, player: p, effect: law.effect.id, glyph: law.effect.glyph, until: now + law.seconds, depth });
      cooldownUntil.set(key(li, p), now + law.seconds + LIMITS.cooldownSeconds);
    }

    // Repeated hits earn a shield (A5/A10).
    const h = hits[p].filter((t) => t > now - LIMITS.hitWindowSeconds);
    h.push(now);
    hits[p] = h;
    if (h.length >= LIMITS.hitsBeforeShield) {
      shieldUntil[p] = Math.max(shieldUntil[p], now + LIMITS.shieldSeconds);
      hits[p] = [];
    }
    if (authors[li] !== p) influence[li].add(p);
    return { law: li, player: p, effect: law.effect.id, glyph: law.effect.glyph, instant };
  }

  return {
    influence,
    /** Expire effects; a chained effect ending leaves a short protection (A4). */
    tick(now: number) {
      for (let i = active.length - 1; i >= 0; i--) {
        const a = active[i];
        if (a.until > now) continue;
        if (a.depth >= 1) shieldUntil[a.player] = Math.max(shieldUntil[a.player], now + LIMITS.protectionSeconds);
        active.splice(i, 1);
      }
    },
    fire(e: TriggerEvent, now: number, pos: { x: number; z: number }[]): Applied[] {
      const depth = depthOf(e);
      if (depth > LIMITS.maxChainDepth) return [];
      const out: Applied[] = [];
      laws.forEach((law, li) => {
        if (law.trigger.id !== e.trigger) return;
        for (const p of targetsOf(law, e, pos)) {
          const applied = tryApply(li, p, depth, now);
          if (applied) out.push(applied);
        }
      });
      return out;
    },
    mods(p: number): Mods {
      const m = { ...NO_MODS };
      for (const a of activeOn(p)) {
        const e = EFFECT_MODS[a.effect] ?? {};
        m.size *= e.size ?? 1;
        m.speed *= e.speed ?? 1;
        m.gravity *= e.gravity ?? 1;
        m.jump *= e.jump ?? 1;
        m.reverse ||= !!e.reverse;
        m.asleep ||= !!e.asleep;
        m.bounce ||= !!e.bounce;
      }
      // Mixing rule (A11): effects multiply, then clamp.
      const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
      m.size = clamp(m.size, LIMITS.minSize, LIMITS.maxSize);
      m.speed = clamp(m.speed, LIMITS.minSpeed, LIMITS.maxSpeed);
      m.gravity = clamp(m.gravity, LIMITS.minGravity, LIMITS.maxGravity);
      return m;
    },
    glyphs: (p: number) => activeOn(p).map((a) => a.glyph),
    shielded: (p: number, now: number) => shieldUntil[p] > now,
  };
}

export type LawEngine = ReturnType<typeof createLawEngine>;
