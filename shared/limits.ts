// Every rule limit lives here; server and client both read these values.
export const LIMITS = {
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
  hotPotatoSeconds: 10,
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
