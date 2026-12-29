// @ts-expect-error the pages have no node types, and only the tests read files
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// the finished model itself: the names of its parts and what is marked as found
const buf: Uint8Array = readFileSync(new URL("../../public/models/antikythera.glb", import.meta.url));
const size = new DataView(buf.buffer, buf.byteOffset).getUint32(12, true);
const nodes: { name?: string; extras?: Record<string, unknown> }[] = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + size))).nodes;
const found = (name: string) => nodes.find((n) => n.name === name)?.extras?.am_found;

describe("the model file", () => {
  it("holds every part once", () => {
    const names = nodes.map((n) => n.name).filter((n) => n !== undefined);
    expect(names.filter((n, i) => names.indexOf(n) !== i || /\.\d{3}$/.test(n))).toEqual([]);          // "washer_e.001" is a second washer_e
  });
  it("marks two of the hands as found, the Metonic's and the Exeligmos's (Freeth and Jones 2012, 2.8)", () => {
    const hands = ["metonic", "exeligmos", "saros", "games", "callippic", "moon"].filter((k) => found("ptr_" + k) === 1);
    expect(hands).toEqual(["metonic", "exeligmos"]);
  });
  it("marks the crank, the dome of the Earth and the Date hand as proposed, and the Moon's cap as found", () => {
    expect(["crank_arm", "crank_knob", "earth_dome", "date_hand", "moon_ball"].map(found)).toEqual([0, 0, 0, 0, 0]);
    expect(found("moon_cap")).toBe(1);
  });
});
