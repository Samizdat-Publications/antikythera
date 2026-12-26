import { describe, expect, it } from "vitest";
import { CORINTHIAN_MONTHS, metonicCellInfo } from "./mechanism";

/** The months that can still be read on the Metonic dial (Jones 2020, ISAW Papers 17, Table 3): first cell, year, months.
 *  The same table as python/tests/test_metonic.py, so the dial and the panel cannot disagree. */
const PRESERVED: [number, number, number[]][] = [
  [1, 1, [1, 2, 3]], [31, 3, [5, 6, 7, 8, 9, 10, 11, 12]], [39, 4, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
  [79, 7, [4, 5, 6, 7, 8, 9, 10, 11, 12]], [88, 8, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  [127, 11, [3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12]], [138, 12, [1, 2, 3, 4, 5, 6]],
  [175, 15, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]], [187, 16, [1, 2, 3]], [226, 19, [3, 4]], [235, 19, [12]],
];

describe("the Metonic calendar the panel names months from", () => {
  it("puts every preserved month in its cell", () => {
    for (const [first, year, months] of PRESERVED)
      months.forEach((month, i) => expect(metonicCellInfo(first + i), `cell ${first + i}`).toEqual({ year, month }));
  });
  it("repeats Machaneus, and nothing else", () => {
    const twice: string[] = [];
    for (let c = 2; c <= 235; c++) {
      const a = metonicCellInfo(c - 1), b = metonicCellInfo(c);
      if (a.year === b.year && a.month === b.month) twice.push(CORINTHIAN_MONTHS[b.month - 1]);
    }
    expect(twice).toEqual(Array(7).fill("Machaneus"));
  });
});
