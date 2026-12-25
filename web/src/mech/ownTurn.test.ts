import { describe, expect, it } from "vitest";
import table from "../../public/data/gears.json";
import { ownTurn } from "./gearGraph";

const at = (x: number) => ({ position: { x, y: 0 } });
describe("how fast a wheel is said to turn", () => {
  it("does not call the Sun's wheel fixed: it turns once a year on its own arbor", () =>
    expect(ownTurn({ rate: 0, rateRel: -1, frame: "b1", object: at(-36) })).toEqual({ rate: 1, carried: true, fixed: false }));
  it("counts the Moon's crown wheel by the phases", () =>
    expect(ownTurn({ rate: 489 / 19, rateRel: 235 / 19, frame: "b3", object: at(6) }).rate).toBeCloseTo(235 / 19, 9));
  it("counts an output on the central axis against the case", () =>
    expect(ownTurn({ rate: 15 / 442, rateRel: -427 / 442, frame: "b1", object: at(0) })).toEqual({ rate: 15 / 442, carried: false, fixed: false }));
  it("calls only the wheels fixed to the case still", () => {
    const still = table.gears.filter((g) => g.fixed).map((g) => g.id);
    expect(still.sort()).toEqual(["fix51", "fix56", "nod49"]);
    expect(ownTurn({ rate: 0, rateRel: 0, frame: "world", object: at(0) }).fixed).toBe(true);
  });
});
