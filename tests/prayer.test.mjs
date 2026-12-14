// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { alertSchedule, nextPrayer, recommendedMethod, trayLabels } from "../src/lib/prayer.ts";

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

// Contract with Rust: the payload the page sends to set_schedule must have exactly the keys Rust parses
// (src-tauri/src/lib.rs test `page_payload_is_accepted` parses the same fixture).
test("set_schedule payload keys match the shared fixture Rust parses", () => {
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/set-schedule.json", import.meta.url), "utf8"));
  const prayers = { fajr: "", sunrise: "", dhuhr: "", asr: "", maghrib: "", isha: "" };
  const labels = trayLabels({ prayers, inHM: "", inM: "", open: "", quit: "", update: "" });
  assert.deepEqual(Object.keys(labels).sort(), Object.keys(fixture.labels).sort());
  const [alert] = alertSchedule(mecca, new Date(), 1);
  assert.deepEqual(Object.keys(alert).sort(), Object.keys(fixture.alerts[0]).sort());
});
