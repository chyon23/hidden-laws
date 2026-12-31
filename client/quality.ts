// Quality levels: the same art direction, with less foliage, crowd, shadow detail and post-processing
// further down. ?quality=high|medium|low forces one; ?low is the older shortcut for low.

export interface Quality {
  name: "high" | "medium" | "low";
  grass: number; // fraction of the full grass and flower count
  crowd: number; // fraction of seats filled
  trees: number;
  particles: number;
  shadowMap: number;
  pixelRatio: number;
  bloom: boolean;
  smaa: boolean;
}

export const QUALITY: Record<Quality["name"], Quality> = {
  high: { name: "high", grass: 1, crowd: 1, trees: 1, particles: 1, shadowMap: 2048, pixelRatio: 1.5, bloom: true, smaa: true },
  medium: { name: "medium", grass: 0.4, crowd: 0.6, trees: 0.6, particles: 0.5, shadowMap: 1536, pixelRatio: 1.25, bloom: false, smaa: true },
  low: { name: "low", grass: 0, crowd: 0.3, trees: 0.35, particles: 0.2, shadowMap: 1024, pixelRatio: 1, bloom: false, smaa: false },
};

export function initialQuality(): Quality {
  const p = new URLSearchParams(location.search);
  if (p.has("low")) return QUALITY.low;
  const asked = p.get("quality") as Quality["name"] | null;
  if (asked && asked in QUALITY) return QUALITY[asked];
  // Phones start at medium; everything else at high and drops if it runs slow.
  return matchMedia("(pointer: coarse)").matches ? QUALITY.medium : QUALITY.high;
}
