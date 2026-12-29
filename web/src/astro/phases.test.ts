// @ts-expect-error the pages have no node types, and only the tests read files
import { readFileSync } from "node:fs";
import { Object3D, Quaternion } from "three";
import { describe, expect, it } from "vitest";
import { GearGraph } from "../mech/gearGraph";
import { EPOCHS, mechanismState } from "../mech/mechanism";
import { calibrate } from "./calibration";
import { MACHINE_YEAR } from "./jd";
import { conjunctionPhase, fitDevicePhases } from "./phases";
import { skyLongitudes } from "./truth";

/** The nodes of the model the page loads, with no meshes: the first chunk of a GLB is its JSON. */
function machine(): GearGraph {
  const glb = readFileSync(new URL("../../public/models/antikythera.glb", import.meta.url));
  const j = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12))) as { nodes: { name?: string; children?: number[]; extras?: object; translation?: number[]; rotation?: number[] }[] };
  const objects = j.nodes.map((n) => {
    const o = new Object3D();
    o.name = n.name ?? ""; o.userData = n.extras ?? {};
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.copy(new Quaternion().fromArray(n.rotation));
    return o;
  });
  const root = new Object3D(), child = new Set<number>();
  j.nodes.forEach((n, i) => n.children?.forEach((c) => { objects[i].add(objects[c]); child.add(c); }));
  objects.forEach((o, i) => { if (!child.has(i)) root.add(o); });
  return new GearGraph(root);
}
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const PLANETS = [["mercury", "me20"], ["venus", "r1"], ["mars", "ma71"], ["jupiter", "ju43"], ["saturn", "sa68"]] as const;
// the most each strays from the sky within ten years of either epoch, in degrees, as the pages give it
const MOST = { mercury: 12.2, venus: 7, mars: 47, jupiter: 11.5, saturn: 13.2 };

describe.each(EPOCHS.map((e) => [e.id, e.jdn] as const))("the machine as set at %s", (_, jdn) => {
  const g = machine(), calib = calibrate(jdn);
  g.setCalibration(calib.pointers);
  const fits = Object.fromEntries(fitDevicePhases(g, jdn, calib).map((f) => [f.display, f]));

  it.each(PLANETS)("has %s's stone on the mean Sun at conjunction, so the marks on its ring hold", (planet, pin) => {
    const kept = g.getPhase(pin);
    g.setPhase(pin, conjunctionPhase(g, { display: planet, pin })); g.setYears(0);
    expect(Math.abs(wrap(g.reading(planet) - g.reading("date")))).toBeLessThan(1e-6);
    g.setPhase(pin, kept);
  });

  it.each(PLANETS)("keeps %s about as close to the sky as the pages say", (planet) => {
    let worst = 0;
    for (let i = -1500; i <= 1500; i++) {
      const y = i / 150;
      g.setYears(y); worst = Math.max(worst, Math.abs(wrap(g.reading(planet) - skyLongitudes(jdn + y * MACHINE_YEAR)[planet])));
    }
    expect(worst).toBeLessThan(MOST[planet]);
    expect(fits[planet].rmsDeg).toBeLessThan(8.3);
  });

  it("shows the Moon's hand and the Moon in the column at one place, at every date", () => {
    for (let y = -40; y <= 40; y += 0.0137) {
      g.setYears(y);
      const s = mechanismState(y, jdn, calib);
      expect(Math.abs(wrap(s.moon - g.reading("moon")))).toBeLessThan(1e-5);
    }
    expect(Math.abs(wrap(mechanismState(0, jdn, calib).moon - skyLongitudes(jdn).moon))).toBeLessThan(1e-6);
  });

  it("keeps the true Sun within half a degree or so of the sky for ten years", () => {
    for (let y = -10; y <= 10; y += 0.013) {
      g.setYears(y);
      expect(Math.abs(wrap(g.reading("true_sun") - skyLongitudes(jdn + y * MACHINE_YEAR).sun))).toBeLessThan(0.6);
    }
  });
});
