import { CloudSun, Moon, MoonStar, Sun, Sunrise, Sunset } from "@lucide/svelte";
import { cubicOut } from "svelte/easing";
import type { Prayer } from "./prayer";

/** The one entrance used by every screen: a short fade with a small rise. */
export const enter = {
  y: 8,
  duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220,
  easing: cubicOut,
};

// Keep in sync with scripts/tray-icons.mjs (the tray PNGs are rendered from the same icons).
export const ICONS: Record<Prayer, typeof Sun> = {
  fajr: MoonStar,
  sunrise: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

/** Svelte action: feeds the pointer position to the `spot` utility's glow. */
export function spotlight(node: HTMLElement) {
  const move = (e: PointerEvent) => {
    const r = node.getBoundingClientRect();
    node.style.setProperty("--mx", `${e.clientX - r.left}px`);
    node.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  node.addEventListener("pointermove", move);
  return { destroy: () => node.removeEventListener("pointermove", move) };
}
