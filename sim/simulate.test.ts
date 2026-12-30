/// <reference types="node" />
// (TypeScript 7 no longer pulls in every @types package; only this Node-side file needs Node's types.)
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runMatch, summarise } from "./simulate";
import type { MatchResult } from "./simulate";

// `npm test` runs the quick checks. `npm run sim` also runs the big simulation (SIM_MATCHES, default 1000)
// and writes sim/report.md.
const FULL = process.env.npm_lifecycle_event === "sim";
const MATCHES = Number(process.env.SIM_MATCHES ?? 1000);

describe("bots", () => {
  it("keep delivering eggs without any laws (so stalls later are the laws' fault)", async () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = await runMatch({ seed, laws: null, seconds: 60 });
      expect(r.eggs, `seed ${seed}: stalled ${r.longestStall.toFixed(1)} s`).toBeGreaterThanOrEqual(3);
      expect(r.stalled).toBe(false);
    }
  }, 60_000);

  it("pass the egg to each other and score relay eggs", async () => {
    let throws = 0;
    let relays = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const r = await runMatch({ seed, players: 4, laws: null, seconds: 60 });
      throws += r.throws;
      relays += r.relayEggs;
    }
    expect(throws).toBeGreaterThan(0);
    expect(relays).toBeGreaterThan(0);
  }, 60_000);

  it("play a few dealt rounds without crashing", async () => {
    for (let seed = 1; seed <= 4; seed++) {
      const r = await runMatch({ seed, seconds: 30 }); // a smoke test; `npm run sim` plays full rounds
      expect(r.laws.length).toBe(r.players + (r.players <= 3 ? 2 : 1)); // ghosts: two with 3 players (B5)
    }
  }, 60_000);
});

describe.runIf(FULL)("full simulation", () => {
  it(`${MATCHES} dealt rounds`, async () => {
    const results: MatchResult[] = [];
    for (let seed = 1; seed <= MATCHES; seed++) results.push(await runMatch({ seed }));
    const s = summarise(results);
    const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
    const report = [
      `# Simulation report — ${s.matches} rounds`,
      "",
      `| Measure | Value |`,
      `|---|---|`,
      `| Eggs per round (mean / median) | ${s.meanEggs.toFixed(1)} / ${s.medianEggs} |`,
      `| Seconds per egg (mean) | ${s.secondsPerEgg?.toFixed(1) ?? "—"} s |`,
      `| Rounds with no egg at all | ${s.zeroEggRounds} |`,
      `| Stalled (≥ 30 s no progress) | ${pct(s.stallRate)} |`,
      `| Players helpless > 50% of a round | ${s.helplessPlayers} |`,
      `| Egg slips per round (mean) | ${s.meanSlips.toFixed(2)} |`,
      `| Cracked eggs per round (mean) | ${s.meanCracks.toFixed(2)} |`,
      `| Passes thrown per round (mean) | ${s.meanThrows.toFixed(1)} |`,
      `| Relay eggs per round (mean) | ${s.meanRelayEggs.toFixed(1)} |`,
      `| Team points per round (mean) | ${s.meanPoints.toFixed(1)} |`,
      "",
      `## Hardest laws (lowest mean eggs in rounds that had them; overall mean ${s.meanEggs.toFixed(1)})`,
      "",
      `| Law | Rounds | Mean eggs | Stalled |`,
      `|---|---|---|---|`,
      ...s.hardestLaws.map((l) => `| ${l.law} | ${l.matches} | ${l.meanEggs.toFixed(1)} | ${pct(l.stalls / l.matches)} |`),
      "",
      `## Stalled rounds`,
      "",
      `| Seed | Players | Longest stall | Eggs | Laws |`,
      `|---|---|---|---|---|`,
      ...s.stalledRounds.map((r) => `| ${r.seed} | ${r.players} | ${r.longestStall.toFixed(0)} s | ${r.eggs} | ${r.laws.join(", ")} |`),
      "",
    ].join("\n");
    writeFileSync(new URL("./report.md", import.meta.url), report);
    console.log(report);
  }, 3_600_000);
});
