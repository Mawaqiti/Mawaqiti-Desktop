import { Moon, MoonStar, Sun, SunMedium, Sunrise, Sunset } from "@lucide/svelte";
import type { Prayer } from "./prayer";

export const ICONS: Record<Prayer, typeof Sun> = {
  fajr: MoonStar,
  sunrise: Sunrise,
  dhuhr: Sun,
  asr: SunMedium,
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
