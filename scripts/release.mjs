// Builds a release that installed copies can auto-update to, and writes the updater manifest.
// Run: node scripts/release.mjs
//   - Needs the updater signing key: MAWAQITI_UPDATER_KEY=<path>, default ~/.tauri/mawaqiti-updater.key
//     (never commit it; without it installed copies can't verify updates, see README "Releasing").
//   - Output: src-tauri/target/release/bundle/latest.json next to the signed installers.
//     Upload the setup .exe, the .msi and latest.json to the GitHub Release vX.Y.Z.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const key = process.env.MAWAQITI_UPDATER_KEY ?? join(homedir(), ".tauri", "mawaqiti-updater.key");
if (!existsSync(key)) throw new Error(`Updater signing key not found: ${key}`);

const { version } = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
const repo = "https://github.com/Mawaqiti/Mawaqiti-Desktop";

// Updater artifacts only for releases, so a plain `npm run tauri build` keeps working without the key.
execSync(`npm run tauri build -- --config "{\\"bundle\\":{\\"createUpdaterArtifacts\\":true}}"`, {
  stdio: "inherit",
  env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY: key, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "" },
});

const bundle = "src-tauri/target/release/bundle";
const setup = `Mawaqiti_${version}_x64-setup.exe`;
const signature = readFileSync(join(bundle, "nsis", `${setup}.sig`), "utf8");
const manifest = {
  version,
  notes: `${repo}/releases/tag/v${version}`,
  pub_date: new Date().toISOString(),
  platforms: { "windows-x86_64": { signature, url: `${repo}/releases/download/v${version}/${setup}` } },
};
writeFileSync(join(bundle, "latest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nwrote ${bundle}/latest.json for v${version}`);
