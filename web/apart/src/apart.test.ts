import { describe, expect, it } from "vitest";
import { KEYS, LENGTH, FIRST } from "./story";
import { PROBLEMS } from "./study";
import { convergents, drift, largestPrime, GOALS } from "./lab";
import { GEARS, FOUND, size } from "./data";
import eclipses from "../assets/eclipses.json";
import { EPOCHS, mechanismState, PIN_SLOT } from "../../src/mech/mechanism";
import { calibrate } from "../../src/astro/calibration";
import { TROPICAL_YEAR, formatJd } from "../../src/astro/jd";

describe("the story", () => {
  it("only ever turns the crank forward as the page goes down", () => {
    let y = FIRST.years;
    for (const k of KEYS) { if (k.years === undefined) continue; expect(k.years, `${k.beat} ${k.at}`).toBeGreaterThanOrEqual(y); y = k.years; }
  });
  it("keeps its keys in order and on beats that exist", () => {
    const names = Object.keys(LENGTH);
    let last = -1;
    for (const k of KEYS) { const p = names.indexOf(k.beat) + k.at; expect(names).toContain(k.beat); expect(p).toBeGreaterThanOrEqual(last); last = p; }
  });
  it("stops the eclipse hand on the marked cell with a real eclipse in it", () => {
    const at = KEYS.find((k) => k.beat === "saros" && k.at > 0.7)!.years!;
    const e = EPOCHS[0].jdn, s = mechanismState(at, e, calibrate(e));
    expect(s.sarosCell).toBe(20);
    const jd = e + at * TROPICAL_YEAR, hit = eclipses.lunar.find((r) => Math.abs(r.jd - jd) < 3)!;
    expect(hit.type[0]).toBe("T");
    expect(formatJd(hit.jd)).toBe("25 Nov 204 BC");
  });
});

describe("the numbers students are given", () => {
  const answers = [365.25 * 48 / 223, 254 - 19, 61, (Math.asin(PIN_SLOT.d / PIN_SLOT.r) * 180) / Math.PI, 3];
  PROBLEMS.forEach((p, i) => it(`problem ${i + 1} has the right answer`, () => expect(Math.abs(p.answer - answers[i])).toBeLessThanOrEqual(Math.max(p.within, 1e-9))));
  it("61 is the largest prime Saturn's ratio forces", () => expect(Math.max(largestPrime(427), largestPrime(442))).toBe(61));
  it("three eclipse cycles come back to the hour", () => { const d = 223 * 29.53059; expect(d).toBeCloseTo(6585.32, 1); expect(Math.abs(3 * d - Math.round(3 * d)) * 24).toBeLessThan(1.1); });
  it("counts the wheels right", () => { expect(GEARS.length).toBe(69); expect(FOUND.length).toBe(30); expect(Math.max(...GEARS.map((g) => g.teeth))).toBe(223); expect(Math.min(...GEARS.map((g) => g.teeth))).toBe(12); });
  it("has a size and weight for every wheel, and the totals the page quotes", () => {
    for (const g of GEARS) { const m = size(g.id)!; expect(m, g.id).toBeDefined(); expect(Math.abs(m.across - (g.teeth + 2) * g.module), g.id).toBeLessThan(3); expect(m.grams).toBeGreaterThan(0); }
    expect(GEARS.reduce((n, g) => n + g.teeth, 0)).toBe(3955);
    expect(GEARS.reduce((n, g) => n + size(g.id)!.grams, 0)).toBeCloseTo(475, -1);
  });
  it("the bench's machine gears are gears the machine has", () => { const have = new Set(GEARS.map((g) => g.teeth)); for (const g of GOALS) for (const [a, b] of g.machine) { expect(have, `${g.id} ${a}`).toContain(a); expect(have, `${g.id} ${b}`).toContain(b); } });
  it("the continued fraction reaches 254/19", () => { expect(convergents(GOALS[0].value, 100)).toContainEqual([254, 19]); expect(drift(254 / 19, GOALS[0].value)).toBeCloseTo(5.6, 0); });
});
