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
  hotPotatoSeconds: 10,
  minPlayers: 3,
  maxPlayers: 4,
} as const;
