import { describe, expect, it } from "vitest";
import { KEYS, LENGTH, FIRST } from "./story";
import { PROBLEMS } from "./study";
import { WHEELS, fits, lined } from "./mend";
import { GEARS, FOUND, size } from "./data";
import eclipses from "../assets/eclipses.json";
import { EPOCHS, mechanismState, PIN_SLOT } from "../../src/mech/mechanism";
import { calibrate } from "../../src/astro/calibration";
import { TROPICAL_YEAR, formatJd } from "../../src/astro/jd";

describe("the story", () => {
  it("only ever moves the date forward as the page goes down", () => {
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
  const answers = [(462 * 365.25) / 289, 254 - 19, 61, (Math.asin(PIN_SLOT.d / PIN_SLOT.r) * 180) / Math.PI, 3];
  PROBLEMS.forEach((p, i) => it(`problem ${i + 1} has the right answer`, () => expect(Math.abs(p.answer - answers[i])).toBeLessThanOrEqual(Math.max(p.within, 1e-9))));
  const largestPrime = (n: number) => { let m = 1; for (let f = 2; f * f <= n; f++) while (n % f === 0) { m = f; n /= f; } return n > 1 ? n : m; };
  it("61 is the largest prime Saturn's ratio forces", () => expect(Math.max(largestPrime(427), largestPrime(442))).toBe(61));
  it("three eclipse cycles come back to the hour", () => { const d = 223 * 29.53059; expect(d).toBeCloseTo(6585.32, 1); expect(Math.abs(3 * d - Math.round(3 * d)) * 24).toBeLessThan(1.1); });
  it("counts the wheels right", () => { expect(GEARS.length).toBe(69); expect(FOUND.length).toBe(30); expect(Math.max(...GEARS.map((g) => g.teeth))).toBe(223); expect(Math.min(...GEARS.map((g) => g.teeth))).toBe(12); });
  it("has a size and weight for every wheel, and the totals the page quotes", () => {
    for (const g of GEARS) { const m = size(g.id)!; expect(m, g.id).toBeDefined(); expect(Math.abs(m.across - (g.teeth + 2) * g.module), g.id).toBeLessThan(3); expect(m.grams).toBeGreaterThan(0); }
    expect(GEARS.reduce((n, g) => n + g.teeth, 0)).toBe(3955);
    expect(GEARS.reduce((n, g) => n + size(g.id)!.grams, 0)).toBeCloseTo(475, -1);
  });
});

describe("the broken wheels", () => {
  it("are found wheels with the model's tooth counts", () => { for (const w of WHEELS) { const g = GEARS.find((q) => q.id === w.id)!; expect(g.teeth, w.id).toBe(w.teeth); expect(FOUND, w.id).toContain(w.id); } });
  it("start on a wrong count, inside the slider's range", () => { for (const w of WHEELS) { expect(w.start).toBeGreaterThanOrEqual(w.range[0]); expect(w.teeth).toBeLessThan(w.range[1]); expect(fits(w, w.start), w.id).toBe(false); } });
  it("fit one count only, except the worn one, which fits the five the page names", () => {
    for (const w of WHEELS) { const ok: number[] = []; for (let n = w.range[0]; n <= w.range[1]; n++) if (fits(w, n)) ok.push(n); expect(ok, w.id).toEqual(w.fits ? [221, 222, 223, 224, 225] : [w.teeth]); }
  });
  it("line up more teeth as the count gets closer", () => { const w = WHEELS[0]; expect(lined(w, 37)).toBeGreaterThan(lined(w, 34)); });
  it("give the arithmetic the page states", () => { expect(2 * 19).toBe(38); expect(2 * 127).toBe(254); expect(63 % 21).toBe(0); expect(462 % 21).toBe(0); });
});
