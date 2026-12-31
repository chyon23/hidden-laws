// A theme is everything cosmetic about the world, as data. Scene code reads these values and never
// asks which theme is active, so a new season is a new object, not new branches. Themes never touch
// physics, clue visibility or fairness.

export type Hex = number;

export interface Theme {
  /** Developer label only; scene code must not branch on it. */
  label: string;
  sky: {
    zenith: Hex;
    mid: Hex;
    horizon: Hex;
    /** Thin warm haze right at the horizon line. */
    haze: Hex;
    cloud: Hex;
    cloudShadow: Hex;
    /** 0 = clear, 1 = overcast. */
    cloudCover: number;
  };
  sun: {
    color: Hex;
    intensity: number;
    /** Direction the light comes from (normalised in code). */
    dir: [number, number, number];
    /** Sun disc and glow in the sky. */
    disc: Hex;
  };
  /** Cool fill from the sky and bounce from the ground. */
  fill: { sky: Hex; ground: Hex; intensity: number };
  /** Image-based light strength (the environment is rendered from this theme's sky). */
  iblIntensity: number;
  /** Atmospheric perspective: light, distant only. */
  fog: { color: Hex; near: number; far: number };
  ground: {
    grassA: Hex;
    grassB: Hex;
    /** Sun-dried patches mixed in by noise. */
    dry: Hex;
    /** Painted zones and lines. */
    paint: Hex;
    /** Inlaid paths and worn soil. */
    path: Hex;
    worn: Hex;
    /** Grass blades and flowers; density 0 hides them. */
    blade: Hex;
    bladeTip: Hex;
    flowers: Hex[];
    bladeDensity: number;
  };
  /** The stair tower: one entry per step, then the summit. */
  tower: { body: Hex; trim: Hex }[];
  nestGlow: Hex;
  gold: Hex;
  pads: { red: Hex; green: Hex; rim: Hex };
  stadium: { concrete: Hex; seats: Hex[]; roof: Hex; metal: Hex; banner: Hex[] };
  crowd: Hex[];
  scenery: { hill: Hex; hillFar: Hex; leaf: Hex[]; trunk: Hex };
  /** Ambient particles drifting in the air (pollen, snow, rain). */
  particles: { color: Hex; count: number; size: number; fall: number; drift: number };
  /** Rim light colour added to characters at grazing angles. */
  rim: Hex;
  grade: { contrast: number; saturation: number; warmth: number; vignette: number };
  storm: { sky: Hex; light: number; particles: Hex };
}
