import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes, Rounding } from "adhan";
import townsData from "./data/towns.json" with { type: "json" };

interface Town { ar: string; en: string; lat: number; lng: number; sameAs?: string }
const TOWNS: Town[] = townsData.cities;

export type Method = Exclude<keyof typeof CalculationMethod, "Other"> | "Mawaqiti";

export interface Settings {
  city: string;
  lat: number;
  lng: number;
  country?: string; // ISO 3166 code, from the city search
  method: Method;
  madhab: "shafi" | "hanafi";
}

// Display names are in i18n.svelte.ts.
export const METHODS: Method[] = [
  "MuslimWorldLeague", "Egyptian", "Karachi", "UmmAlQura", "Dubai", "MoonsightingCommittee",
  "NorthAmerica", "Kuwait", "Qatar", "Singapore", "Tehran", "Turkey", "Mawaqiti",
];

// shortcut: coarse country -> method defaults from common local practice; users can override in Settings.
const BY_COUNTRY: Record<string, Method> = {
  SA: "UmmAlQura", YE: "UmmAlQura",
  AE: "Dubai", KW: "Kuwait", QA: "Qatar",
  EG: "Egyptian", SD: "Egyptian", LY: "Egyptian", SY: "Egyptian", LB: "Egyptian", IQ: "Egyptian", JO: "Egyptian", PS: "Egyptian",
  PK: "Karachi", IN: "Karachi", BD: "Karachi", AF: "Karachi",
  US: "NorthAmerica", CA: "NorthAmerica",
  GB: "MoonsightingCommittee", IE: "MoonsightingCommittee",
  IL: "Mawaqiti",
  TR: "Turkey", IR: "Tehran",
  SG: "Singapore", MY: "Singapore", ID: "Singapore", BN: "Singapore",
};
export const recommendedMethod = (country?: string): Method => BY_COUNTRY[country?.toUpperCase() ?? ""] ?? "MuslimWorldLeague";

export const PRAYERS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export type Prayer = (typeof PRAYERS)[number];

const KEY = "settings";
export function loadSettings(): Settings | null {
  const s: Settings | null = JSON.parse(localStorage.getItem(KEY) ?? "null");
  // A method saved by an older version (e.g. a renamed one) would crash the calculation.
  if (s && !METHODS.includes(s.method)) s.method = recommendedMethod(s.country);
  return s;
}
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));

// Mawaqiti Calendar: the local calendar many Arab towns follow. One base timetable on the Lod meridian,
// shifted by a whole number of minutes per town. Fitted to the calendar's Lod times on 12 dates plus a full day in
// Jerusalem (tests/mawaqiti-calendar.test.mjs): every prayer within 1 min, Dhuhr exact, that Jerusalem day exact.
const MAWAQITI = {
  lat: 31.951,
  lng: 34.888,
  fajrAngle: 17.375,
  ishaAngle: 17.75,
  // Minutes added to each computed time (the calendar's safety margins).
  adjust: { fajr: -2.86, sunrise: -2.56, dhuhr: 0.16, asr: 0.74, maghrib: 7.14, isha: 1.58 } as Record<Prayer, number>,
  // How far (in days) the calendar's table runs ahead of the computed times, per prayer.
  dayShift: { fajr: 0.75, sunrise: 0.25, dhuhr: 0, asr: 0, maghrib: 0.75, isha: 0.5 } as Record<Prayer, number>,
  meridian: 34.85, // where the base timetable's noon falls
};
const DAY_MS = 86_400_000;

/** Whole-minute shift of a longitude from the Lod base: 4 min per degree. */
export const mawaqitiOffset = (lng: number) => Math.round((MAWAQITI.meridian - lng) * 4) || 0;

/** Shift for a place: a listed town within 5 km uses its own (or its `sameAs` town's) position, else the longitude. */
export function mawaqitiShift(lat: number, lng: number): number {
  const km = (t: Town) => Math.hypot((t.lat - lat) * 110.6, (t.lng - lng) * 111.3 * Math.cos((lat * Math.PI) / 180));
  const near = TOWNS.reduce((a, t) => (km(t) < km(a) ? t : a));
  if (km(near) > 5) return mawaqitiOffset(lng);
  const ref = near.sameAs ? TOWNS.find((t) => t.en === near.sameAs)! : near;
  return mawaqitiOffset(ref.lng);
}

function mawaqitiTimes(s: Settings, date: Date): Record<Prayer, Date> {
  const params = new CalculationParameters("Other", MAWAQITI.fajrAngle, MAWAQITI.ishaAngle);
  params.madhab = s.madhab;
  params.rounding = Rounding.None;
  const at = (d: Date) => new PrayerTimes(new Coordinates(MAWAQITI.lat, MAWAQITI.lng), d, params);
  const next = new Date(date);
  next.setDate(date.getDate() + 1);
  const [a, b] = [at(date), at(next)];
  const shift = mawaqitiShift(s.lat, s.lng);
  // Blend today's time toward tomorrow's by the calendar's day shift.
  const time = (p: Prayer) => {
    const ms = a[p].getTime() + (b[p].getTime() - DAY_MS - a[p].getTime()) * MAWAQITI.dayShift[p];
    return new Date(Math.round(ms / 60_000 + MAWAQITI.adjust[p] + shift) * 60_000);
  };
  return Object.fromEntries(PRAYERS.map((p) => [p, time(p)])) as Record<Prayer, Date>;
}

export function timesFor(s: Settings, date: Date): Record<Prayer, Date> {
  if (s.method === "Mawaqiti") return mawaqitiTimes(s, date);
  const params = CalculationMethod[s.method]();
  params.madhab = s.madhab;
  const t = new PrayerTimes(new Coordinates(s.lat, s.lng), date, params);
  return Object.fromEntries(PRAYERS.map((p) => [p, t[p]])) as Record<Prayer, Date>;
}

/** Next prayer (sunrise excluded) after `now`, rolling over to tomorrow's Fajr after Isha. */
export function nextPrayer(s: Settings, now: Date): { prayer: Prayer; at: Date } {
  const today = timesFor(s, now);
  const p = PRAYERS.find((p) => p !== "sunrise" && today[p] > now);
  if (p) return { prayer: p, at: today[p] };
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return { prayer: "fajr", at: timesFor(s, tomorrow).fajr };
}

export interface Alert {
  at: number;
  prayer: Prayer;
  soon: boolean;
}

/** Tray texts sent with the schedule. Keys are the contract with `Labels` in src-tauri/src/lib.rs,
 * pinned by tests/fixtures/set-schedule.json (checked by both the JS and the Rust tests). */
export const trayLabels = (t: { prayers: Record<Prayer, string>; inHM: string; inM: string; open: string; quit: string; update: string }) => ({
  names: t.prayers,
  inHm: t.inHM,
  inM: t.inM,
  open: t.open,
  quit: t.quit,
  update: t.update,
});

/** Alerts (5 min before + on time) for Rust to fire. A year ahead, because the window (which computes them)
 * is destroyed while in the tray to free memory.
 * shortcut: if the app runs a full year without the window being opened, alerts stop; recompute in Rust if that matters. */
export function alertSchedule(s: Settings, now: Date, days = 366): Alert[] {
  const out: Alert[] = [];
  for (let d = 0; d < days; d++) {
    const date = new Date(now);
    date.setDate(now.getDate() + d);
    const t = timesFor(s, date);
    for (const p of PRAYERS) {
      if (p === "sunrise") continue;
      const at = t[p].getTime();
      out.push({ prayer: p, at: at - 5 * 60_000, soon: true }, { prayer: p, at, soon: false });
    }
  }
  return out.filter((a) => a.at > now.getTime());
}
