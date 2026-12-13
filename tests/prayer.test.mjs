// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { alertSchedule, nextPrayer, recommendedMethod } from "../src/lib/prayer.ts";

/** @type {import("../src/lib/prayer.ts").Settings} */
const mecca = { city: "Makkah", lat: 21.4225, lng: 39.8262, method: "UmmAlQura", madhab: "shafi" };

test("alerts are future-only, 5 min apart pairs, no sunrise", () => {
  const now = new Date();
  const alerts = alertSchedule(mecca, now, 2);
  assert.ok(alerts.length >= 10 && alerts.length <= 20);
  assert.ok(alerts.every((a) => a.at > now.getTime()));
  assert.ok(!alerts.some((a) => a.prayer === "sunrise"));
  for (const a of alerts.filter((a) => a.soon)) {
    const onTime = alerts.find((b) => !b.soon && b.prayer === a.prayer && b.at - a.at === 5 * 60_000);
    assert.ok(onTime, `missing on-time alert for ${a.prayer}`);
  }
});

test("next prayer is always in the future, never sunrise, rolls past Isha", () => {
  const day = new Date();
  for (let h = 0; h < 24; h++) {
    const now = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 30);
    const n = nextPrayer(mecca, now);
    assert.ok(n.at > now && n.prayer !== "sunrise");
    assert.ok(n.at.getTime() - now.getTime() < 24 * 3600_000);
  }
});

test("recommended method follows the country, with a safe default", () => {
  assert.equal(recommendedMethod("eg"), "Egyptian");
  assert.equal(recommendedMethod("SA"), "UmmAlQura");
  assert.equal(recommendedMethod("FR"), "MuslimWorldLeague");
  assert.equal(recommendedMethod(undefined), "MuslimWorldLeague");
});

test("a full year of alerts is computed fast enough to run on every window load", () => {
  const start = performance.now();
  const alerts = alertSchedule({ ...mecca, method: "Mawaqiti", lat: 31.95, lng: 34.89 }, new Date());
  const ms = performance.now() - start;
  assert.ok(alerts.length > 3600, `only ${alerts.length} alerts`);
  assert.ok(ms < 500, `took ${ms.toFixed(0)} ms`);
});
