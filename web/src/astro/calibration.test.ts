import { describe, expect, it } from "vitest";
import { calibrate, CELL_FULL_MOON } from "./calibration";
import { EPOCHS, SPIRAL_START_DEG, leapDays, mechanismState } from "../mech/mechanism";
import { inUt, meanSunLon, skyState, type EclipseRow } from "./truth";
import { MACHINE_YEAR, julianToJdn } from "./jd";
import { auditSaros } from "../ui/analytics";
import solar from "../../public/data/eclipses_solar.json";
import lunar from "../../public/data/eclipses_lunar.json";

const canon = { solar: inUt(solar.rows as EclipseRow[]), lunar: inUt(lunar.rows as EclipseRow[]) };
const mod360 = (d: number) => ((d % 360) + 360) % 360;
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const mod365 = (d: number) => ((d % 365) + 365) % 365;

describe("setting the dials at the epoch", () => {
  it("puts the Carman & Evans / Freeth full moon 17 of 38 EYu into Saros cell 1, Exeligmos 0", () => {
    const c = calibrate(1646679);
    expect(c.sarosMonth0).toBeCloseTo(1 + CELL_FULL_MOON, 9);
    expect(c.exeligmos0).toBe(0);
  });

  it("lands the Voulgaris epoch, a new moon, late in its cell rather than on a boundary", () => {
    const c = calibrate(1656764);
    const into = (c.sarosMonth0 - 1) % 1;
    expect(into).toBeGreaterThan(0.85);                 // the new moon sits at 36 of 38
    expect(Math.floor(c.sarosMonth0)).toBe(119);        // a surviving solar glyph (Freeth 2014 Table S3B)
  });

  it("counts the solar glyphs of three cycles as the exhibit states them: all 84 from 205 BC, 82 from 178 BC", () => {
    const hits = EPOCHS.map((e) => { const a = auditSaros(e.jdn, calibrate(e.jdn).sarosMonth0, canon, 669); return [e.jdn, a.solar.predicted, a.solar.hits]; });
    expect(hits).toEqual([[1646679, 84, 84], [1656764, 84, 82]]);
  });

  for (const epoch of EPOCHS) {
    it(`audits one Saros against NASA's canon from the ${epoch.id} epoch`, () => {
      const c = calibrate(epoch.jdn);
      const a = auditSaros(epoch.jdn, c.sarosMonth0, canon);
      expect(a.solar.hits).toBe(a.solar.predicted);
      expect(a.lunar.falseAlarms).toBeLessThanOrEqual(1);
      expect(a.lunar.hits + a.lunar.penumbralOnly).toBeGreaterThanOrEqual(36);
    });

    it(`starts the column at the sky of ${epoch.id}: the Moon where it was, the Date pointer on the mean Sun`, () => {
      const c = calibrate(epoch.jdn), s = mechanismState(0, epoch.jdn, c);
      expect(Math.abs(wrap(s.moon - skyState(epoch.jdn).moonLon))).toBeLessThan(1e-6);
      expect(Math.abs(wrap(s.sunMean - meanSunLon(epoch.jdn)))).toBeLessThan(1e-9);
      expect(Math.abs(wrap(c.pointers.date - c.pointers.true_sun))).toBeLessThan(2.1);
    });

    it(`reads the Egyptian date to within a day for a lifetime from ${epoch.id}, and exactly on most days`, () => {
      const c = calibrate(epoch.jdn), nab = julianToJdn(-746, 2, 26);
      let same = 0, n = 0;
      for (let d = -14000; d <= 14000; d += 37) {                    // at noon, some 38 years either side
        const s = mechanismState(d / MACHINE_YEAR, epoch.jdn, c), true_ = mod365(epoch.jdn + d - nab) + 1;
        const off = ((s.egyptianDay - true_ + 182 + 730) % 365) - 182;
        expect(Math.abs(off)).toBeLessThanOrEqual(1); n++; if (!off) same++;
      }
      expect(same / n).toBeGreaterThan(0.75);
      const at = (h: number) => mechanismState((30 + h / 24) / MACHINE_YEAR, epoch.jdn, c).egyptianDay;
      expect(at(11.5) - at(0)).toBe(0); expect(mod365(at(12.6) - at(0))).toBe(1);       // the day turns at midnight, not at noon
    });

    it(`keeps the column's Moon within 4 degrees of the sky for a year either side of ${epoch.id}`, () => {
      const c = calibrate(epoch.jdn);
      let worst = 0;
      for (let y = -1; y <= 1; y += 1 / 120) {
        const s = mechanismState(y, epoch.jdn, { sunLon0: c.sunLon0, moonLon0: c.moonLon0, apogee0: c.apogee0 });
        worst = Math.max(worst, Math.abs(wrap(s.moon - skyState(s.jd).moonLon)));
      }
      expect(worst).toBeLessThan(4);
    });
  }

  // this far back astronomy-engine's Moon runs about 0.28 degrees (half an hour) ahead of NASA's; left in TD they were 2 degrees off
  it("puts NASA's eclipses on the clock the pages use: opposition at a lunar one, conjunction at a solar one", () => {
    const near = (rows: EclipseRow[], want: number) => {
      for (const r of rows.filter((q) => q.jd > 1646679 && q.jd < 1646679 + 6586 && Math.abs(q.gamma) < 0.5)) expect(Math.abs(wrap(skyState(r.jd).elongation - want)), String(r.jd)).toBeLessThan(0.4);
    };
    near(canon.lunar, 180); near(canon.solar, 0);
  });

  it("slips the calendar ring one day in four years, never as much as half a day from due", () => {
    expect([-2.1, -1.9, 0, 1.9, 2.1, 5.9, 6.1].map(leapDays)).toEqual([-1, 0, 0, 0, 1, 1, 2]);
  });

  // Freeth's second set of corrections (docs/ACCURACY-2026-12-21.md)
  it("starts the Metonic scale at the bottom of its dial and the Saros at the top, seen from the back", () => {
    const backAngle = (deg: number) => mod360(180 + deg);        // a pointer set to deg faces -deg from the front
    expect(backAngle(SPIRAL_START_DEG.metonic)).toBe(270);
    expect(backAngle(SPIRAL_START_DEG.saros)).toBe(90);
    for (const epoch of EPOCHS) {
      const c = calibrate(epoch.jdn);
      // each pointer stands as far clockwise from its start (seen from the back) as its cell is into the turn
      expect(mod360(270 - backAngle(c.pointers.metonic))).toBeCloseTo(mod360(((c.metonicMonth0 - 1) / 47) * 360), 6);
      expect(mod360(90 - backAngle(c.pointers.saros))).toBeCloseTo(mod360(((c.sarosMonth0 - 1) / 55.75) * 360), 6);
    }
  });
});
