// Rebuilds src-tauri/icons/tray/*.png (the tray's next-prayer icons) from the app's Lucide icons.
// Run: node scripts/tray-icons.mjs   (renders with the Tauri CLI, no other tools needed)
import { execSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Keep in sync with ICONS in src/lib/ui.ts (sunrise never shows in the tray).
const ICONS = { fajr: "moon-star", dhuhr: "sun", asr: "cloud-sun", maghrib: "sunset", isha: "moon" };

const glyph = (name) => {
  const src = readFileSync(`node_modules/@lucide/svelte/dist/icons/${name}.svelte`, "utf8");
  const node = JSON.parse(src.match(/__iconData = (\{.*?\});/)[1]).node;
  return node.map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
};

// White glyph on a dark rounded tile. "soon" (last 5 minutes): smaller glyph moved down-left, red dot top-right.
const svg = (els, soon) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">` +
  `<rect width="32" height="32" rx="7" fill="#181a20"/>` +
  `<g transform="${soon ? "translate(4 8) scale(0.8)" : "translate(5 5) scale(0.9167)"}" fill="none" stroke="#ffffff" ` +
  `stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${els}</g>` +
  (soon ? `<circle cx="25.5" cy="6.5" r="4.6" fill="#ef4444"/>` : "") +
  `</svg>`;

const work = mkdtempSync(join(tmpdir(), "tray-icons-"));
try {
  for (const [prayer, icon] of Object.entries(ICONS)) {
    for (const soon of [false, true]) {
      const name = `${prayer}${soon ? "-soon" : ""}`;
      const file = join(work, `${name}.svg`), out = join(work, name);
      writeFileSync(file, svg(glyph(icon), soon));
      execSync(`npx tauri icon "${file}" -o "${out}" -p 32`, { stdio: "ignore" }); // paths are our own temp files
      copyFileSync(join(out, "32x32.png"), `src-tauri/icons/tray/${name}.png`);
      console.log(`src-tauri/icons/tray/${name}.png`);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
