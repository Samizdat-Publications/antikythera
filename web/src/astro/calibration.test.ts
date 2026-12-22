import { describe, expect, it } from "vitest";
import { calibrate, CELL_FULL_MOON } from "./calibration";
import { EPOCHS, SPIRAL_START_DEG, mechanismState } from "../mech/mechanism";
import { skyState, type EclipseRow } from "./truth";
import { auditSaros } from "../ui/analytics";
import solar from "../../public/data/eclipses_solar.json";
import lunar from "../../public/data/eclipses_lunar.json";

const canon = { solar: solar.rows as EclipseRow[], lunar: lunar.rows as EclipseRow[] };
const mod360 = (d: number) => ((d % 360) + 360) % 360;
const wrap = (d: number) => ((d + 540) % 360) - 180;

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

  for (const epoch of EPOCHS) {
    it(`audits one Saros against NASA's canon from the ${epoch.id} epoch`, () => {
      const c = calibrate(epoch.jdn);
      const a = auditSaros(epoch.jdn, c.sarosMonth0, canon);
      expect(a.solar.hits).toBe(a.solar.predicted);
      expect(a.lunar.falseAlarms).toBeLessThanOrEqual(1);
      expect(a.lunar.hits + a.lunar.penumbralOnly).toBeGreaterThanOrEqual(36);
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
