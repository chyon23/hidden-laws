import { EFFECTS, TARGETS, TIMED_TARGET_WHO, TRIGGERS } from "./cards";
import type { EffectCard, TargetCard, TriggerCard } from "./cards";
import { LIMITS } from "./limits";

export interface Law {
  trigger: TriggerCard;
  effect: EffectCard;
  target: TargetCard;
  /** cost × trigger multiplier × target multiplier, before any reduction. */
  rawCost: number;
  /** True when rawCost was over budget and the effect was shortened. */
  reduced: boolean;
  seconds: number;
  /** Cost after the reduction, scaled by how much of the duration is left. */
  effectiveCost: number;
  /** The standard sentence shown at judging; same shape for every author. */
  sentence: string;
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const toBengaliDigits = (n: number) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

function find<T extends { id: string }>(cards: readonly T[], id: string, kind: string): T {
  const card = cards.find((c) => c.id === id);
  if (!card) throw new Error(`unknown ${kind} card: ${id}`);
  return card;
}

/** Builds a law from three card ids. Ids come from players, so unknown ids throw. */
export function makeLaw(triggerId: string, effectId: string, targetId: string): Law {
  const trigger = find(TRIGGERS, triggerId, "trigger");
  const effect = find(EFFECTS, effectId, "effect");
  const target = find(TARGETS, targetId, "target");

  const rawCost = effect.cost * trigger.multiplier * target.multiplier;
  const reduced = rawCost > LIMITS.lawBudget;
  const seconds = reduced ? effect.reducedSeconds : effect.seconds;
  const effectiveCost = effect.seconds === 0 ? rawCost : (rawCost * seconds) / effect.seconds;

  const who = trigger.timed && target.id !== "all" ? TIMED_TARGET_WHO : target.who;
  const does = effect.does.replace("{s}", toBengaliDigits(seconds));
  const sentence = trigger.timed ? `${trigger.when}, ${who} ${does}।` : `${trigger.when}, তখন ${who} ${does}।`;

  return { trigger, effect, target, rawCost, reduced, seconds, effectiveCost, sentence };
}
