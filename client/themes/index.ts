import { sunny } from "./sunny";
import type { Theme } from "./types";

export type { Theme } from "./types";

// ?theme=<name> picks a theme (developer only for now). Unknown names fall back to sunny.
const THEMES: Record<string, () => Promise<Theme>> = {
  sunny: async () => sunny,
};

export async function loadTheme(): Promise<Theme> {
  const name = new URLSearchParams(location.search).get("theme") ?? "sunny";
  return (THEMES[name] ?? THEMES.sunny)();
}
