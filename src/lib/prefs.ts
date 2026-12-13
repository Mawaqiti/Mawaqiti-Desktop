/** App preferences (look and language), separate from the prayer calculation settings. */

// [dark theme, light theme]; each pair keeps contrast with the theme's --on-accent text.
export const ACCENTS = {
  emerald: ["#6ee7b7", "#047857"],
  sky: ["#7dd3fc", "#0369a1"],
  indigo: ["#a5b4fc", "#4338ca"],
  violet: ["#c4b5fd", "#6d28d9"],
  rose: ["#fda4af", "#be123c"],
  mono: ["#e4e4e7", "#18181b"],
} as const;
export type Accent = keyof typeof ACCENTS;

export const LANGUAGES = { en: "English", ar: "العربية" } as const;
export type Language = keyof typeof LANGUAGES;

export interface Prefs {
  accent: Accent;
  language: Language;
}

const KEY = "prefs";
export const loadPrefs = (): Prefs => ({ accent: "emerald", language: "en", ...JSON.parse(localStorage.getItem(KEY) ?? "{}") });
export const savePrefs = (p: Prefs) => localStorage.setItem(KEY, JSON.stringify(p));

export function applyAccent(a: Accent) {
  const [dark, light] = ACCENTS[a] ?? ACCENTS.emerald;
  const s = document.documentElement.style;
  s.setProperty("--accent-dark", dark);
  s.setProperty("--accent-light", light);
}
