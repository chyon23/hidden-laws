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
  // Challenge rules
  /** A loose egg hitting the floor faster than this cracks (≈ a 2.5 m fall) and a new one spawns. */
  crackSpeed: 10,
  /** Throwing: forward and upward speed. A throw on flat ground lands below crack speed. */
  throwSpeed: 6,
  throwUp: 4,
  /** A flying egg this close to a player's hands is caught. */
  catchReach: 1.1,
  /** An egg carried by two or more players before it scores counts this many points (relay). */
  relayPoints: 2,
  /** Storm: the last this-many seconds, wind pushes players and the loose egg sideways. */
  stormSeconds: 60,
  windSpeed: 1.5,
  windFlipSeconds: 10,
  // Match flow
  roundsPerMatch: 5,
  draftSeconds: 40,
  judgeSeconds: 45,
  revealSeconds: 25,
  /** After this long in a round, effect chips get bigger and clearer ("clue boost"). */
  clueBoostSeconds: 90,
  /** The egg game has no single goal: a round of at least this many team points counts as a success (team multiplier 1, else 0.5). */
  teamGoalPoints: 10,
  minPlayers: 3,
  maxPlayers: 4,
} as const;
