import type { Theme } from "./types";

// "Sunny Festival Day": warm afternoon light, lush turf, a toy-built festival stadium.
// Strong colour belongs to the field; the stands and scenery stay softer.
export const sunny: Theme = {
  label: "sunny",
  sky: { zenith: 0x3f8fe8, mid: 0x8cc4f7, horizon: 0xdcefff, haze: 0xffe3c4, cloud: 0xffffff, cloudShadow: 0xc9d8ee, cloudCover: 0.42 },
  sun: { color: 0xfff0d6, intensity: 3.1, dir: [0.42, 0.78, 0.46], disc: 0xfff6dc },
  fill: { sky: 0xa9c8ff, ground: 0x6a8f4e, intensity: 0.55 },
  iblIntensity: 0.55,
  fog: { color: 0xd9e9f7, near: 28, far: 230 }, // light atmospheric perspective: softens the stands, not the field
  ground: {
    grassA: 0x3f8f45,
    grassB: 0x57a957,
    dry: 0x9cbf5a,
    paint: 0xf3ead2,
    path: 0xd9c4a0, // sandstone
    worn: 0x8a7a52,
    blade: 0x4a9a48,
    bladeTip: 0x9fd46a,
    flowers: [0xfff4e0, 0xffd34d, 0xff8fb1, 0xb69cff],
    bladeDensity: 1,
  },
  tower: [
    { body: 0xf2b632, trim: 0xfff3dc }, // painted wood
    { body: 0xf0782a, trim: 0xfff3dc }, // felt (sheen lightens it, so a deeper orange)
    { body: 0xe5484d, trim: 0xfff3dc }, // rubber
    { body: 0x7d68f0, trim: 0xffc23d }, // glazed vinyl summit
  ],
  nestGlow: 0xffd36b,
  gold: 0xffc23d,
  pads: { red: 0xff4d55, green: 0x22c3a6, rim: 0xfff6e8 },
  stadium: {
    concrete: 0xeadcc4,
    seats: [0xc9a497, 0x93b3b5, 0xcdb88d],
    roof: 0xf7f1e6,
    metal: 0xb9c2cc,
    banner: [0xff6b6b, 0xffc23d, 0x4dc3a7, 0x7a6cf0, 0x4d9cf0],
  },
  crowd: [0xdcaea4, 0xa9c6cc, 0xdccb9c, 0xbdb5dd, 0xb1cda9, 0xe2bc9c, 0xd2d6dc, 0xa3b3d2],
  scenery: { hill: 0x7fb26a, hillFar: 0x9fc6a0, leaf: [0x4f9a4a, 0x63ad52, 0x7fbf5c, 0x3e8a4f], trunk: 0x8a6244 },
  particles: { color: 0xfff6d0, count: 220, size: 0.05, fall: -0.05, drift: 0.35 },
  rim: 0xfff1d8,
  grade: { contrast: 0.16, saturation: 1.04, warmth: 0.025, vignette: 0.26 },
  storm: { sky: 0x8796ad, light: 0.62, particles: 0xd8e2f0 },
};
