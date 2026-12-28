import { describe, expect, it } from "vitest";
import { spiralGroove } from "./mechanism";

// Freeth 2014, Fig. 9, in mm at the scale of the two arbors: the groove three quarters of the way round each turn
describe("the grooves of the back dials", () => {
  it("lie where the figure has them", () => {
    [41.85, 48.65, 55.45, 62.3, 69.1].forEach((r, k) => expect(Math.abs(spiralGroove(35.04, 6.815, k + 0.75) - r)).toBeLessThan(0.1));
    [43.35, 51.1, 58.9, 66.65].forEach((r, k) => expect(Math.abs(spiralGroove(35.57, 7.77, k + 0.75) - r)).toBeLessThan(0.1));
  });
  it("runs outward through the first half of a turn and keeps its distance through the second", () => {
    expect(spiralGroove(35.04, 6.815, 0)).toBeCloseTo(35.04, 9);
    expect(spiralGroove(35.04, 6.815, 0.25)).toBeCloseTo(38.2962, 3);      // the value groove() gives in python/mech/spiral.py
    for (const t of [0.5, 0.6, 0.99, 1]) expect(spiralGroove(35.04, 6.815, t)).toBeCloseTo(41.855, 9);
  });
});
