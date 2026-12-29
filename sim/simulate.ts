import { createWorld, STEP_SECONDS } from "../server/world";
import { dealRound } from "../server/dealer";
import { seeded } from "../shared/random";
import { MAP, topOf } from "../shared/map";
import { LIMITS } from "../shared/limits";
import type { Law } from "../shared/law";
import { botInput, newBotMemory } from "./bot";

// Headless matches: bots play real rounds in the real physics world, as fast as the CPU allows.
// A round lasts LIMITS.roundSeconds and scores every egg delivered. We measure what would make a
// round miserable for humans.

const STALL_SECONDS = 30; // no progress this long = "stuck" (plan, step 6)
const PROGRESS_METRES = 0.5;

const TOWER = MAP.boxes.find((b) => b.kind === "tower")!;
const towerTop = { x: TOWER.center[0], y: topOf(TOWER), z: TOWER.center[2] };

export interface MatchResult {
  seed: number;
  players: number;
  laws: string[]; // "trigger.effect.target"
  /** Eggs delivered in the round. */
  eggs: number;
  /** Longest stretch without an egg getting closer to the tower top (scoring counts as progress). */
  longestStall: number;
  stalled: boolean;
  /** Per player: fraction of the round asleep, or pushing without moving. */
  helpless: number[];
  /** How often the egg left a holder's hands without them choosing to (hot potato, sleep). */
  slips: number;
  /** Eggs that broke from a fall. */
  cracks: number;
  /** Passes thrown, and eggs that scored the relay bonus (carried by two or more). */
  throws: number;
  relayEggs: number;
}

export interface MatchOptions {
  seed: number;
  players?: number;
  /** Use these laws instead of dealing (null = no laws at all). */
  laws?: Law[] | null;
  seconds?: number;
}

export async function runMatch({ seed, players, laws, seconds = LIMITS.roundSeconds }: MatchOptions): Promise<MatchResult> {
  const rand = seeded(seed);
  const n = players ?? 3 + Math.floor(rand() * 2); // 3–4 players
  const dealt = laws === undefined ? dealRound(n, rand) : { laws: laws ?? [], authors: undefined };
  const world = await createWorld({ players: n, laws: dealt.laws, authors: dealt.authors, seed });
  const mem = Array.from({ length: n }, newBotMemory);

  const steps = Math.round(seconds / STEP_SECONDS);
  let best = Infinity;
  let lastProgress = 0;
  let longestStall = 0;
  let slips = 0;
  let throws = 0;
  const helplessSteps = new Array(n).fill(0);
  let prev = world.snapshot();

  for (let k = 0; k < steps; k++) {
    const inputs = prev.players.map((_, i) => botInput(prev, i, mem[i], rand));
    world.step(inputs);
    const s = world.snapshot();

    const e = s.egg;
    const d = Math.hypot(e.x - towerTop.x, e.y - towerTop.y, e.z - towerTop.z);
    if (s.score > prev.score) (best = Infinity), (lastProgress = s.time); // a new egg starts from scratch
    else if (s.cracks > prev.cracks) best = Infinity; // a cracked egg restarts, but that is not progress
    else if (d <= best - PROGRESS_METRES) (best = d), (lastProgress = s.time);
    longestStall = Math.max(longestStall, s.time - lastProgress);
    const thrown = prev.egg.holder >= 0 && e.holder < 0 && !!inputs[prev.egg.holder].throw;
    if (thrown) throws++;
    if (prev.egg.holder >= 0 && e.holder < 0 && !thrown && !inputs[prev.egg.holder].grab && s.score === prev.score && s.cracks === prev.cracks) slips++;

    s.players.forEach((p, i) => {
      const q = prev.players[i];
      const pushing = Math.hypot(inputs[i].x, inputs[i].z) > 0.5;
      const stuck = pushing && Math.hypot(p.x - q.x, p.z - q.z) < 0.004;
      if (p.asleep || stuck) helplessSteps[i]++;
    });
    prev = s;
  }
  world.free();

  return {
    seed,
    players: n,
    laws: dealt.laws.map((l) => `${l.trigger.id}.${l.effect.id}.${l.target.id}`),
    eggs: prev.score,
    longestStall,
    stalled: longestStall >= STALL_SECONDS,
    helpless: helplessSteps.map((h) => (h * STEP_SECONDS) / prev.time),
    slips,
    cracks: prev.cracks,
    throws,
    relayEggs: (prev.points - prev.score) / (LIMITS.relayPoints - 1),
  };
}

export interface LawStat {
  law: string;
  matches: number;
  stalls: number;
  meanEggs: number;
}

export function summarise(results: MatchResult[]) {
  const eggs = results.map((r) => r.eggs).sort((a, b) => a - b);
  const meanEggs = eggs.reduce((a, b) => a + b, 0) / results.length;

  const by = new Map<string, { law: string; matches: number; stalls: number; eggs: number }>();
  for (const r of results) {
    for (const law of new Set(r.laws)) {
      const st = by.get(law) ?? { law, matches: 0, stalls: 0, eggs: 0 };
      st.matches++;
      st.eggs += r.eggs;
      if (r.stalled) st.stalls++;
      by.set(law, st);
    }
  }
  const lawStats: LawStat[] = [...by.values()]
    .filter((s) => s.matches >= 5)
    .map((s) => ({ law: s.law, matches: s.matches, stalls: s.stalls, meanEggs: s.eggs / s.matches }));

  return {
    matches: results.length,
    meanEggs,
    medianEggs: eggs[Math.floor(eggs.length / 2)],
    zeroEggRounds: eggs.filter((x) => x === 0).length,
    secondsPerEgg: meanEggs ? LIMITS.roundSeconds / meanEggs : null,
    stallRate: results.filter((r) => r.stalled).length / results.length,
    helplessPlayers: results.flatMap((r) => r.helpless).filter((h) => h > 0.5).length,
    meanSlips: results.reduce((a, r) => a + r.slips, 0) / results.length,
    meanCracks: results.reduce((a, r) => a + r.cracks, 0) / results.length,
    meanThrows: results.reduce((a, r) => a + r.throws, 0) / results.length,
    meanRelayEggs: results.reduce((a, r) => a + r.relayEggs, 0) / results.length,
    meanPoints: results.reduce((a, r) => a + r.eggs + r.relayEggs * (LIMITS.relayPoints - 1), 0) / results.length,
    /** Laws whose rounds score least: the ones that make the game hardest. */
    hardestLaws: [...lawStats].sort((a, b) => a.meanEggs - b.meanEggs).slice(0, 12),
    stalledRounds: results.filter((r) => r.stalled),
  };
}
