// Run: npm test. Checks the Mawaqiti Calendar against the Lod calendar.
// Reference: times shown by the local calendar for Lod on the 15th of each month (local time, summer time
// included). Transcribed twice independently from screenshots; both transcriptions agreed on all 96 values.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mawaqitiOffset, mawaqitiShift, timesFor } from "../src/lib/prayer.ts";

const LOD = [
  ["2027-01-15", "05:15 06:39 11:50 14:40 17:06 18:25"],
  ["2027-02-15", "05:01 06:21 11:55 15:02 17:33 18:48"],
  ["2027-03-15", "04:29 05:48 11:50 15:15 17:55 19:10"],
  ["2027-04-15", "04:45 06:09 12:41 16:18 19:17 20:36"],
  ["2027-05-15", "04:09 05:40 12:37 16:17 19:38 21:05"],
  ["2027-06-15", "03:55 05:32 12:41 16:21 19:54 21:27"],
  ["2027-07-15", "04:09 05:43 12:47 16:27 19:54 21:24"],
  ["2027-08-15", "04:37 06:03 12:45 16:24 19:31 20:53"],
  ["2027-09-15", "05:03 06:23 12:36 16:07 18:53 20:09"],
  ["2027-10-15", "05:23 06:42 12:26 15:41 18:15 19:30"],
  ["2027-11-15", "04:45 06:07 11:25 14:21 16:47 18:05"],
  ["2027-12-15", "05:06 06:30 11:36 14:20 16:45 18:06"],
];
const KEYS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
const lod = { city: "Lod", lat: 31.953, lng: 34.892, method: "Mawaqiti", madhab: "shafi" };

// Minutes after midnight in the calendar's local time, whatever time zone this machine is in.
const local = (d) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(d).split(":").map(Number);
  return h * 60 + m;
};
const minutes = (s) => s.split(":").reduce((h, m) => h * 60 + +m);

test("Lod is the base: offset 0", () => assert.equal(mawaqitiOffset(lod.lng), 0));

for (const [date, shown] of LOD) {
  test(`matches the Lod calendar on ${date}`, () => {
    const [y, mo, d] = date.split("-").map(Number);
    const t = timesFor(lod, new Date(y, mo - 1, d));
    shown.split(" ").forEach((s, i) => {
      const k = KEYS[i], diff = local(t[k]) - minutes(s); // ours minus calendar
      if (k === "dhuhr") assert.equal(diff, 0, `${k}: ours is ${diff} min off`);
      else assert.ok(Math.abs(diff) <= 1, `${k}: ours is ${diff} min off`);
    });
  });
}

// Jerusalem as the city search returns it (city centre), on 2026-12-13. The calendar showed
// fajr 05:03, sunrise 06:27, asr 14:18, maghrib 16:43, isha 18:03. The search point must snap to Al-Aqsa (offset -2).
test("Jerusalem from the city search matches the calendar on 2026-12-13, every prayer", () => {
  const jerusalem = { city: "Jerusalem", lat: 31.769, lng: 35.216, method: "Mawaqiti", madhab: "shafi" };
  assert.equal(mawaqitiShift(jerusalem.lat, jerusalem.lng), -2);
  const t = timesFor(jerusalem, new Date(2026, 11, 13));
  const shown = { fajr: "05:03", sunrise: "06:27", asr: "14:18", maghrib: "16:43", isha: "18:03" };
  for (const [k, v] of Object.entries(shown)) assert.equal(local(t[k]) - minutes(v), 0, `${k}: ours ${local(t[k]) - minutes(v)} min off`);
});

test("a town marked sameAs Jerusalem gets Jerusalem's shift; an unlisted place uses its longitude", () => {
  assert.equal(mawaqitiShift(32.853, 35.199), -2); // Tamra
  assert.equal(mawaqitiShift(31.5, 34.6), mawaqitiOffset(34.6)); // open country, no town within 5 km
});
