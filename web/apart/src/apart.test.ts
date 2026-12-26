import { describe, expect, it } from "vitest";
// @ts-expect-error the pages have no need of Node's types, only this test reads files
import { readFileSync } from "node:fs";
import { KEYS, LENGTH, FIRST, HALTS, SPANS, STOPS, TOTAL, TURN, contrast, presence, rest, sheet, spanAt, spread } from "./story";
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
    expect(Math.abs(hit.jd - jd) * 24).toBeLessThan(0.5);                                         // the Moon on the chart stands opposite the Sun
    expect(formatJd(hit.jd, true)).toBe("24 Nov 204 BC 22:45\u00a0UT");                                // midnight in Greece: the glyph's 6th hour of the night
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
    expect(GEARS.reduce((n, g) => n + size(g.id)!.grams, 0)).toBeCloseTo(685, -1);                 // the volumes measured in machine.glb say the same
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

const at = (f: string) => new URL(f, import.meta.url), html = readFileSync(at("../index.html"), "utf8");

describe("next and previous", () => {
  it("every scene on the page has its place in the timeline, in the same order", () => expect([...html.matchAll(/data-beat="(\w+)"/g)].map((m) => m[1])).toEqual(Object.keys(LENGTH)));
  it("every scene has a stop, and the stops run in order", () => {
    expect([...new Set(STOPS.map(([id]) => id))]).toEqual(Object.keys(LENGTH));
    HALTS.forEach((h, i) => { expect(h).toBeGreaterThan(i ? HALTS[i - 1] : -1); expect(spanAt(h).id).toBe(STOPS[i][0]); });
  });
  it("the last stop on the eclipse scene is on the day of the eclipse", () => {
    const stop = STOPS.filter(([id]) => id === "saros").at(-1)![1], held = KEYS.filter((k) => k.beat === "saros" && k.years === KEYS.find((q) => q.beat === "saros" && q.at > 0.7)!.years).map((k) => k.at);
    expect(stop).toBeGreaterThanOrEqual(Math.min(...held)); expect(stop).toBeLessThanOrEqual(Math.max(...held));
  });
  it("no words are up while the ground turns, and the bar can be read all the way through", () => {
    let turned = 0;
    for (let p = 0; p < TOTAL; p += 0.005) {
      const { ground, ink } = sheet(p), next = sheet(Math.min(TOTAL - 0.001, p + 0.005)).ground;
      expect(contrast(ground, ink), `${p}`).toBeGreaterThanOrEqual(4.5);
      if (Math.abs(ground[0] - next[0]) < 1e-6) continue;
      turned += 0.005;
      for (const s of SPANS) expect(presence(s, p), `${s.id} ${p}`).toBeLessThan(0.02);
    }
    expect(turned).toBeGreaterThan(TURN * 3.8);                    // white to blueprint, back, to night, back
    expect(turned).toBeLessThan(TURN * 4.2);
  });
  it("a stop is where its words are fully up", () => HALTS.forEach((h, i) => expect(presence(spanAt(h), h), `${STOPS[i]}`).toBe(1)));
  it("with motion turned off every scroll position shows a settled scene, the one it is in", () => {
    for (let p = 0; p <= TOTAL; p += 0.05) { const r = rest(p); expect(HALTS).toContain(r); expect(spanAt(r).id).toBe(spanAt(p).id); }
    expect(SPANS.at(-1)!.to).toBe(TOTAL);
  });
});

describe("pulled apart", () => {
  it("layers keep their order and stand clear of each other, however close they were", () => {
    const depths = [-20, -9.4, -8, -7.4, -6, -4.6, 0, 1.4, 2.8, 36.2], out = spread(depths.map((z) => ({ z, rank: 0 }))).map((d, i) => d + depths[i]);
    for (let i = 1; i < depths.length; i++) expect(out[i] - out[i - 1]).toBeGreaterThan(5.5);
    expect(out[6]).toBe(0);
  });
  it("rings that lie on one level draw out in turn, in front of what they lie on and behind what is over them", () => {
    const out = spread([{ z: 0, rank: 0 }, { z: 38.9, rank: 0 }, { z: 38.9, rank: 1 }, { z: 38.9, rank: 2 }, { z: 40, rank: 3 }]);
    for (let i = 2; i < 5; i++) expect(out[i] - out[i - 1]).toBeGreaterThan(5);
  });
});

describe("the pictures from the papers", () => {
  const size = (f: string) => { const b = readFileSync(at(`../public/${f}`)); return b.toString("latin1", 12, 16) === "VP8 " ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff] : [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; };
  const cards = [...html.matchAll(/<button class="print-open"[^>]*data-full="\.\/([^"]+)" data-w="(\d+)" data-h="(\d+)"[\s\S]*?<\/figure>/g)];
  it("are all there, at the size the page says, described and credited", () => {
    expect(cards).toHaveLength(7);
    for (const [card, full, w, h] of cards) {
      expect(size(full), full).toEqual([Number(w), Number(h)]);
      const img = card.match(/<img[^>]*>/)![0], of = (a: string) => img.match(new RegExp(`${a}="([^"]*)"`))?.[1] ?? "";
      expect(size(of("src").slice(2)), of("src")).toEqual([Number(of("width")), Number(of("height"))]);
      expect(of("alt").length, full).toBeGreaterThan(30); expect(of("loading")).toBe("lazy");
      expect(card, full).toMatch(/Freeth[\s\S]*creativecommons\.org\/licenses\/by\/4\.0\//);
    }
  });
});

it("nothing people read has a long dash in it", () => {
  for (const f of ["../index.html", ...["study", "explore", "mend", "sky", "notes", "main", "papers"].map((n) => `./${n}.ts`)]) expect(readFileSync(at(f), "utf8"), f).not.toMatch(/[\u2013\u2014]|&[mn]dash;/);
});
