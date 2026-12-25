import { describe, expect, it } from "vitest";
import { skyLongitudes } from "../astro/truth";
import { Cosmos } from "./cosmos";

// a stand-in for one body: only the true place matters here
const body = (id: string) => ({ spec: { id }, trueLon: 0, trail: [] as unknown[], step: 1, measure: () => ({ lon: 0, rho: 0 }), reset() {} });

describe("the true sky beside the machine", () => {
  it("is always the sky of the date shown, however soon one date follows another", () => {
    const c = new Cosmos([]), sun = body("sun"), moon = body("moon");
    Object.assign(c, { graph: { setYears() {} }, bodies: [sun, moon] });
    for (const days of [0, 6, 12, 200]) {                             // a year a second passes six days a frame
      const jd = 1646679 + days;
      c.tick(days / 365.24219, jd, true);
      expect(sun.trueLon).toBe(skyLongitudes(jd).sun);
      expect(moon.trueLon).toBe(skyLongitudes(jd).moon);
    }
  });
});
