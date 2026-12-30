import { EFFECTS, TARGETS, TRIGGERS } from "../shared/cards";
import { makeLaw } from "../shared/law";
import type { Law } from "../shared/law";

// Deals each player a secret hand (3 triggers, 3 effects, 2 targets), and adds the ghost law.
// No two laws in a round share a trigger + effect pair (B6). Seeded, so a round can be replayed.

export interface Hand {
  triggers: string[];
  effects: string[];
  targets: string[];
}

const HAND = { triggers: 3, effects: 3, targets: 2 };

function sample<T>(items: readonly T[], n: number, rand: () => number): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

export function dealHands(players: number, rand: () => number): Hand[] {
  return Array.from({ length: players }, () => ({
    triggers: sample(TRIGGERS, HAND.triggers, rand).map((c) => c.id),
    effects: sample(EFFECTS, HAND.effects, rand).map((c) => c.id),
    targets: sample(TARGETS, HAND.targets, rand).map((c) => c.id),
  }));
}

export const pairKey = (t: string, e: string) => `${t}|${e}`;

/** Ghost laws from the full deck, each on a pair nobody has used; marks the pairs used. Two with 3 players (B5). */
export function dealGhosts(used: Set<string>, players: number, rand: () => number): Law[] {
  return Array.from({ length: players <= 3 ? 2 : 1 }, () => {
    let ghost: Law;
    do {
      ghost = makeLaw(sample(TRIGGERS, 1, rand)[0].id, sample(EFFECTS, 1, rand)[0].id, sample(TARGETS, 1, rand)[0].id);
    } while (!pairFree(used, ghost.trigger.id, ghost.effect.id));
    used.add(pairKey(ghost.trigger.id, ghost.effect.id));
    return ghost;
  });
}

/** True if this pick is allowed given the pairs already used this round. */
export const pairFree = (used: Set<string>, trigger: string, effect: string) => !used.has(pairKey(trigger, effect));

/**
 * One law per player chosen from their hand by `choose` (a bot, or later the player's pick),
 * plus the ghost law. Authors: player index, and -1 for the ghost.
 */
export function dealRound(
  players: number,
  rand: () => number,
  choose: (hand: Hand, isFree: (t: string, e: string) => boolean) => [string, string, string] = randomChoice(rand),
): { laws: Law[]; authors: number[]; hands: Hand[] } {
  const used = new Set<string>();
  const hands = dealHands(players, rand);
  const laws = hands.map((hand) => {
    const [t, e, g] = choose(hand, (tt, ee) => pairFree(used, tt, ee));
    if (!pairFree(used, t, e)) throw new Error(`pair already taken this round: ${t} + ${e}`);
    used.add(pairKey(t, e));
    return makeLaw(t, e, g);
  });
  const ghosts = dealGhosts(used, players, rand);
  return { laws: [...laws, ...ghosts], authors: [...hands.keys(), ...ghosts.map(() => -1)], hands };
}

/** Picks a random free trigger + effect from the hand, and a random target. */
export function randomChoice(rand: () => number) {
  return (hand: Hand, isFree: (t: string, e: string) => boolean): [string, string, string] => {
    const options = hand.triggers.flatMap((t) => hand.effects.filter((e) => isFree(t, e)).map((e) => [t, e] as const));
    // 3 × 3 = 9 pairs per hand and at most 7 other laws, so there is always a free pair.
    const [t, e] = options[Math.floor(rand() * options.length)];
    return [t, e, hand.targets[Math.floor(rand() * hand.targets.length)]];
  };
}
