import { LIMITS } from "./limits";

// Card data. Adding a card of an existing kind needs no engine change.

export type Glyph = "size" | "speed" | "movement" | "control" | "sleep";

export interface TriggerCard {
  id: string;
  icon: string;
  name: string;
  /** Opening clause of the standard sentence, e.g. "যখন কেউ লাফ দেয়". */
  when: string;
  /** Frequent triggers cost more. */
  multiplier: 1 | 1.5;
  /** Timer triggers have no player who caused them. */
  timed?: true;
}

export interface EffectCard {
  id: string;
  icon: string;
  name: string;
  cost: number;
  glyph: Glyph;
  /** Seconds the effect lasts; 0 = instant. */
  seconds: number;
  /** Seconds after an over-budget reduction. */
  reducedSeconds: number;
  /** Verb phrase; {s} is replaced by the seconds. */
  does: string;
}

export interface TargetCard {
  id: string;
  icon: string;
  name: string;
  /** Who it hits, as said in the standard sentence. */
  who: string;
  multiplier: 1 | 2;
}

const FULL = LIMITS.maxEffectSeconds;
const REDUCED = LIMITS.reducedEffectSeconds;

export const TRIGGERS: readonly TriggerCard[] = [
  { id: "jump", icon: "🦘", name: "লাফ", when: "যখন কেউ লাফ দেয়", multiplier: 1.5 },
  { id: "touch-red", icon: "▲", name: "লাল ছোঁয়া", when: "যখন কেউ লাল ত্রিভুজ ছোঁয়", multiplier: 1 },
  { id: "touch-green", icon: "●", name: "সবুজ ছোঁয়া", when: "যখন কেউ সবুজ বৃত্ত ছোঁয়", multiplier: 1 },
  { id: "hold-egg", icon: "🥚", name: "ডিম হাতে", when: "যখন কেউ ডিম হাতে নেয়", multiplier: 1.5 },
  { id: "stand-still", icon: "🗿", name: "৩ সে স্থির", when: "যখন কেউ ৩ সেকেন্ড স্থির থাকে", multiplier: 1 },
  { id: "walk-back", icon: "🔙", name: "পেছনে হাঁটা", when: "যখন কেউ পেছনে হাঁটে", multiplier: 1 },
  { id: "near-other", icon: "🤝", name: "অন্যের কাছে", when: "যখন কেউ অন্য কারো কাছে যায়", multiplier: 1.5 },
  { id: "every-20s", icon: "⏱️", name: "প্রতি ২০ সে", when: "প্রতি ২০ সেকেন্ডে", multiplier: 1, timed: true },
];

export const EFFECTS: readonly EffectCard[] = [
  { id: "shrink", icon: "🐜", name: "ছোট", cost: 2, glyph: "size", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড ছোট হয়ে যায়" },
  { id: "grow", icon: "🦒", name: "বড়", cost: 2, glyph: "size", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড বড় হয়ে যায়" },
  { id: "slow", icon: "🐢", name: "ধীর", cost: 2, glyph: "speed", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড ধীর হয়ে যায়" },
  { id: "fast", icon: "⚡", name: "দ্রুত", cost: 2, glyph: "speed", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড দ্রুত হয়ে যায়" },
  { id: "float", icon: "🪶", name: "ভাসা", cost: 3, glyph: "movement", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড ভেসে থাকে" },
  { id: "heavy", icon: "🪨", name: "ভারী", cost: 3, glyph: "speed", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড ভারী হয়ে যায়" },
  { id: "reverse", icon: "🔄", name: "উল্টো নিয়ন্ত্রণ", cost: 4, glyph: "control", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড উল্টো দিকে চলে" },
  { id: "sleep", icon: "😴", name: "ঘুম", cost: 5, glyph: "sleep", seconds: LIMITS.sleepSeconds, reducedSeconds: LIMITS.reducedSleepSeconds, does: "{s} সেকেন্ড ঘুমিয়ে পড়ে আর হাতের জিনিস ফেলে দেয়" },
  { id: "bounce", icon: "🏀", name: "বাউন্স", cost: 3, glyph: "movement", seconds: FULL, reducedSeconds: REDUCED, does: "{s} সেকেন্ড লাফিয়ে লাফিয়ে চলে" },
  { id: "teleport", icon: "✨", name: "ছোট টেলিপোর্ট", cost: 3, glyph: "movement", seconds: 0, reducedSeconds: 0, does: "৩ মিটার দূরে সরে যায়" },
];

export const TARGETS: readonly TargetCard[] = [
  { id: "self", icon: "🙋", name: "ট্রিগারকারী", who: "সে", multiplier: 1 },
  { id: "nearest", icon: "👉", name: "সবচেয়ে কাছের অন্যজন", who: "তার সবচেয়ে কাছের জন", multiplier: 1 },
  { id: "all", icon: "👥", name: "সবাই", who: "সবাই", multiplier: 2 },
];

/** Timer triggers have no triggering player, so self/nearest hit a random player. */
export const TIMED_TARGET_WHO = "একজন র‍্যান্ডম খেলোয়াড়";
