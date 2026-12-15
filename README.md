<div align="center">

# Mawaqiti · مواقيتي

**Never miss a prayer.** Prayer-time reminders for Windows, light enough to leave running all day.

A small reminder 5 minutes before each prayer and another when it's time, from a desktop app light enough to leave running while you game.

English · العربية

<br>

<img src="docs/screenshots/dashboard-en.png" width="900" alt="Mawaqiti in English: the next prayer, Fajr, with a live countdown, the day's timeline, and all of today's prayer times">

<sub>English</sub>

<br>

<img src="docs/screenshots/dashboard-ar.png" width="900" alt="مواقيتي بالعربية: الصلاة القادمة الفجر مع عدّ تنازلي، وخط اليوم، ومواقيت صلوات اليوم">

<sub>العربية · right-to-left layout</sub>

</div>

---

## Features

- **Gentle reminders.** A small glass popup in the bottom-right corner, 5 minutes before each prayer and again at the time. It never takes focus or minimizes a game, so you can finish what you're doing and go pray. It closes by itself, or when you click it. It shows over borderless and windowed games; exclusive fullscreen hides it.
- **Light on your PC.** Closing the window destroys it. Only the reminder engine keeps running in the tray, at about 5 MB of memory. Opening it again takes about a second.
- **The next prayer in your tray.** The tray icon shows the next prayer's icon and gets a red dot in its last 5 minutes. Hover over it for "Asr · in 1h 23m".
- **Calculated on your PC.** Times are computed offline with [adhan](https://github.com/batoulapps/adhan-js). The only network requests are the city search and a daily update check.
- **Updates itself, on your terms.** Once a day it checks GitHub for a new version. If there is one, the tray menu shows "Install update"; nothing installs until you click it.
- **Remembers its window.** It reopens at the size and position you left it.
- **Mawaqiti Calendar for Arab towns.** A local calendar method that matches the times many Arab towns follow (see [below](#mawaqiti-calendar)).
- **12 standard methods** (Muslim World League, Umm al-Qura, Egyptian, ISNA, Diyanet and more), plus standard or Hanafi Asr. The method is suggested automatically from your city's country.
- **Arabic and English.** Fully right-to-left Arabic, using the Thmanyah Sans font, with Hijri and Gregorian dates.
- **A big, clean UI that also gets small.** A glass dashboard with a live countdown and a day timeline. It collapses into a compact layout as the window narrows, and offers six accent colors and light/dark themes that follow Windows.

## How it works

```
 Svelte window                         Rust (always running, ~5 MB)
 ─────────────                         ────────────────────────────
 computes a year of reminders  ──────▶ scheduler thread sleeps until the next one
 + tray texts in your language         ├─ shows the reminder popup (no focus steal)
                                       ├─ updates the tray icon, tooltip and menu
 closed → destroyed (WebView2 exits)   └─ survives sleep, hibernate and clock changes
```

- **The timing lives in Rust, not JavaScript.** Windows slows down timers in hidden web pages, so a JavaScript timer could fire a reminder up to a minute late.
- **The window does the calculating and hands Rust a year of reminders**, so the window can stay closed.
- **After sleep or hibernation,** reminders that are more than 10 minutes late are skipped instead of firing all at once.

## Mawaqiti Calendar

Many Arab towns follow one local timetable: a base table plus a fixed offset in minutes for each town. Mawaqiti calculates it rather than storing a table:

- **The base is calculated for Lod,** with angles, safety margins and day-shifts fitted to the local calendar.
- **Accuracy:** on 13 reference days, every prayer lands within 1 minute and Dhuhr is exact. The tests check all of them (`tests/mawaqiti-calendar.test.mjs`).
- **Each town's offset comes from its longitude,** at 4 minutes per degree. A town can instead follow another town's time by local custom (`"sameAs": "Jerusalem"`). Jerusalem uses Al-Aqsa as its reference point.
- **Town data** lives in [`src/lib/data/towns.json`](src/lib/data/towns.json): each town's Arabic and English names and coordinates. A searched city within 5 km of a listed town uses that town's time.

The method is suggested automatically in the area it covers, and you can choose it anywhere from Settings.

## Privacy

There are no accounts and no analytics. Your settings are stored on your PC. Two things leave your machine:

- **City search:** the text you type is sent to [Open-Meteo's geocoding API](https://open-meteo.com/en/docs/geocoding-api).
- **Update check:** once a day the app downloads `latest.json` from this repository's GitHub Releases to see if there's a new version. GitHub sees the request like any download; nothing about you or your settings is sent.

## Build from source

**You'll need:**
- [Node.js](https://nodejs.org) 22 or newer
- [Rust](https://rustup.rs) (stable)
- The WebView2 runtime, which is built into Windows 11

Built and tested on Windows 11.

**Arabic font (optional).** The Thmanyah Sans font isn't in this repository, because its license forbids sharing the font files. Download it from [font.thmanyah.com](https://font.thmanyah.com) and copy `ThmanyahSans-Regular.otf` and `ThmanyahSans-Bold.otf` into `static/fonts/`. Without them the app still builds and runs, and Arabic text uses Segoe UI.

```bash
npm install
npm run tauri dev      # run with hot reload
npm run tauri build    # release build + installer in src-tauri/target/release/bundle
```

**Checks:**

```bash
npm test                          # prayer logic, calendar accuracy, town data
npm run check                     # Svelte + TypeScript
cd src-tauri && cargo test --lib  # tray text and icons
```

## Releasing

Installed copies update from GitHub Releases, so a release needs installers signed with the **updater key**. That's Tauri's own free signing, not a paid code-signing certificate. The private key lives outside the repo (default `~/.tauri/mawaqiti-updater.key`) and must never be committed. **Keep a backup: if it's lost, installed copies can't verify new versions and users would have to reinstall by hand.**

1. Bump the version in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.
2. `node scripts/release.mjs` builds the signed installers and writes `src-tauri/target/release/bundle/latest.json`.
3. Create the GitHub Release `vX.Y.Z` with `Mawaqiti_X.Y.Z_x64-setup.exe`, the `.msi` and `latest.json`.

## Project layout

```
src/
  routes/+page.svelte        dashboard, welcome screen, title bar
  routes/alert/+page.svelte  reminder popup
  lib/prayer.ts              prayer calculation, Mawaqiti Calendar, reminder schedule
  lib/i18n.svelte.ts         English and Arabic strings, date and time formatting
  lib/SettingsPage.svelte    settings (saved instantly, with a live preview)
  lib/data/towns.json        towns for the Mawaqiti Calendar
src-tauri/
  src/lib.rs                 scheduler, reminder popup, tray, window lifecycle
  icons/tray/                tray icons per prayer (with and without the red dot)
scripts/
  tray-icons.mjs             rebuilds the tray icons from the app's Lucide icons
  release.mjs                signed release build + latest.json for auto-update
tests/                       Node tests (node --test)
docs/screenshots/            app screenshots used in this README
static/fonts/                Thmanyah Sans goes here (not in the repo, see above)
```

## Built with

[Tauri 2](https://tauri.app) · [Svelte 5](https://svelte.dev) · [Tailwind CSS 4](https://tailwindcss.com) · [adhan](https://github.com/batoulapps/adhan-js) · [Lucide](https://lucide.dev) icons · [Thmanyah Sans](https://thmanyah.com)

## License

Mawaqiti is released under the [MIT License](LICENSE).

It bundles open-source packages (adhan, Lucide, Svelte, Tauri and others). Their licenses are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The Thmanyah Sans font belongs to Thmanyah Publishing and Distribution and is used under the [Thmanyah Font License](https://font.thmanyah.com).
