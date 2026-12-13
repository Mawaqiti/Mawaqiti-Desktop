// Run: npm test. Guards hand edits to src/lib/data/towns.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mawaqitiOffset } from "../src/lib/prayer.ts";

const data = JSON.parse(readFileSync(new URL("../src/lib/data/towns.json", import.meta.url), "utf8"));

test("every town has names and coordinates inside the region", () => {
  for (const c of data.cities) {
    assert.ok(c.ar?.trim() && c.en?.trim(), `missing name: ${JSON.stringify(c)}`);
    assert.ok(c.lat > 29.4 && c.lat < 33.4 && c.lng > 34.2 && c.lng < 35.95, `coordinates outside the region: ${c.en}`);
  }
});

test("names are unique", () => {
  const all = [...data.cities, ...data.nearJerusalem];
  for (const key of ["ar", "en"]) {
    const names = all.map((c) => c[key]);
    assert.equal(new Set(names).size, names.length, `duplicate ${key} name`);
  }
});

test("offsets computed from longitude stay within a few minutes of Lod", () => {
  for (const c of data.cities) {
    const d = mawaqitiOffset(c.lng);
    assert.ok(d >= -4 && d <= 2, `${c.en}: offset ${d}`);
  }
  assert.equal(mawaqitiOffset(data.cities.find((c) => c.en === "Lod").lng), 0);
});

test("'N min before/after Jerusalem' choices agree with their labels", () => {
  for (const c of data.nearJerusalem) {
    const [, n, side] = c.en.match(/^(\d+) min (before|after) Jerusalem$/);
    assert.equal(c.fromJerusalem, side === "before" ? -n : +n, c.en);
  }
});

test("sameAs points to a listed town that has its own times, and Jerusalem (Al-Aqsa) is -2", () => {
  const byName = new Map(data.cities.map((c) => [c.en, c]));
  for (const c of data.cities.filter((c) => c.sameAs)) {
    const target = byName.get(c.sameAs);
    assert.ok(target && !target.sameAs, `${c.en}: sameAs "${c.sameAs}" must be a listed town without its own sameAs`);
  }
  assert.equal(mawaqitiOffset(byName.get("Jerusalem").lng), -2);
});
