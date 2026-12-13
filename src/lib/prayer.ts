import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";

export type Method = Exclude<keyof typeof CalculationMethod, "Other">;

export interface Settings {
  city: string;
  lat: number;
  lng: number;
  country?: string; // ISO 3166 code, from the city search
  method: Method;
  madhab: "shafi" | "hanafi";
}

export const METHODS: Record<Method, string> = {
  MuslimWorldLeague: "Muslim World League",
  Egyptian: "Egyptian General Authority",
  Karachi: "University of Karachi",
  UmmAlQura: "Umm al-Qura, Makkah",
  Dubai: "Dubai",
  MoonsightingCommittee: "Moonsighting Committee",
  NorthAmerica: "ISNA (North America)",
  Kuwait: "Kuwait",
  Qatar: "Qatar",
  Singapore: "Singapore",
  Tehran: "Tehran",
  Turkey: "Diyanet (Turkey)",
};

// shortcut: coarse country -> method defaults from common local practice; users can override in Settings.
const BY_COUNTRY: Record<string, Method> = {
  SA: "UmmAlQura", YE: "UmmAlQura",
  AE: "Dubai", KW: "Kuwait", QA: "Qatar",
  EG: "Egyptian", SD: "Egyptian", LY: "Egyptian", SY: "Egyptian", LB: "Egyptian", IQ: "Egyptian", JO: "Egyptian", PS: "Egyptian",
  PK: "Karachi", IN: "Karachi", BD: "Karachi", AF: "Karachi",
  US: "NorthAmerica", CA: "NorthAmerica",
  GB: "MoonsightingCommittee", IE: "MoonsightingCommittee",
  TR: "Turkey", IR: "Tehran",
  SG: "Singapore", MY: "Singapore", ID: "Singapore", BN: "Singapore",
};
export const recommendedMethod = (country?: string): Method => BY_COUNTRY[country?.toUpperCase() ?? ""] ?? "MuslimWorldLeague";

export const PRAYERS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export type Prayer = (typeof PRAYERS)[number];
export const LABELS: Record<Prayer, string> = {
  fajr: "Fajr",
  sunrise: "Sunrise",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

const KEY = "settings";
export const loadSettings = (): Settings | null => JSON.parse(localStorage.getItem(KEY) ?? "null");
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));

export const fmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function timesFor(s: Settings, date: Date): Record<Prayer, Date> {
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
  time: string;
  soon: boolean;
}

/** Today's and tomorrow's alerts (5 min before + on time), for Rust to fire. */
export function alertSchedule(s: Settings, now: Date): Alert[] {
  const out: Alert[] = [];
  for (let d = 0; d < 2; d++) {
    const date = new Date(now);
    date.setDate(now.getDate() + d);
    const t = timesFor(s, date);
    for (const p of PRAYERS) {
      if (p === "sunrise") continue;
      const at = t[p].getTime();
      const base = { prayer: p, time: fmt(t[p]) };
      out.push({ ...base, at: at - 5 * 60_000, soon: true }, { ...base, at, soon: false });
    }
  }
  return out.filter((a) => a.at > now.getTime());
}
