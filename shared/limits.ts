// Every rule limit lives here; server and client both read these values.
export const LIMITS = {
  /** One round: deliver as many eggs as possible in this time. */
  roundSeconds: 180,
  maxEffectSeconds: 5,
  reducedEffectSeconds: 3,
  sleepSeconds: 2,
  reducedSleepSeconds: 1,
  cooldownSeconds: 5,
  maxEffectsPerPlayer: 2,
  maxChainDepth: 1,
  protectionSeconds: 2,
  lawBudget: 10,
  /** 3 hits within 10 s give a player a 5 s shield (stops one player being bullied). */
  hitWindowSeconds: 10,
  hitsBeforeShield: 3,
  shieldSeconds: 5,
  /** Holding the egg this long without getting it at least `hotPotatoMetres` closer to the tower top makes it slip (C1). */
  hotPotatoSeconds: 10,
  hotPotatoMetres: 0.5,
  /** An egg outside the walls or below the floor this long goes back to its spawn (C2/C3). */
  eggReturnSeconds: 5,
  /** No input this long turns a player into a ghost until they move again (C4). */
  afkSeconds: 30,
  // Trigger thresholds
  stillSeconds: 3,
  nearDistance: 1.2,
  timerSeconds: 20,
  // Effect bounds (the mixing rule clamps combined effects to these)
  minSize: 0.5,
  maxSize: 2,
  minSpeed: 0.4,
  maxSpeed: 2,
  minGravity: 0.2,
  maxGravity: 2.5,
  teleportMetres: 3,
  minPlayers: 3,
  maxPlayers: 4,
} as const;
