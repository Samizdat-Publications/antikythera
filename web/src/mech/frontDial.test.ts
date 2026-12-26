import { Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { GearGraph } from "./gearGraph";

const TAU = Math.PI * 2;
const node = (name: string, data: Record<string, unknown>, parent: Object3D): Object3D => {
  const o = new Object3D();
  o.name = name; o.userData = data;
  parent.add(o);
  return o;
};

/** The parts of the front that these rules touch, put together as blender/build_all.py and dials.py do. */
function front() {
  const root = new Object3D();
  const b1 = node("b1", { am_id: "b1", am_rate_rel: 1 }, root);
  node("ptr_date", { am_pointer: "date" }, b1);
  const sun = node("sun", { am_id: "sun", am_rate_rel: 1 }, root);
  const ray = node("ptr_true_sun", { am_pointer: "true_sun" }, sun);
  node("b0", { am_id: "b0", am_rate_rel: 1 }, root);
  const b3 = node("b3", { am_id: "b3", am_rate_rel: 254 / 19 }, root);
  const hand = node("ptr_moon", { am_pointer: "moon" }, b3);
  const q1 = node("q1", { am_id: "q1", am_kind: "contrate", am_order: 30, am_coupling: JSON.stringify({ type: "differential", a: "b0", b: "b3", axis: "x" }) }, hand);
  q1.position.set(5.5, 0, 5);
  const ball = node("moon_ball", {}, q1);                               // black on +y, silver on -y
  const ring = node("calendar_ring", { am_id: "calendar_ring", am_rate_rel: 0 }, root);
  const pin = node("calendar_pin", {}, ring);
  pin.position.set(0, 77.05, -0.5);
  return { root, graph: new GearGraph(root), hand, ray, ball, ring, pin };
}

const at = (deg: { moon: number; true_sun: number }) => ({ ...deg, date: deg.true_sun, calendar_day0: 200 });
/** The way an object's own axis points in the case, where +z comes out of the front. */
const points = (o: Object3D, x: number, y: number, z: number) => new Vector3(x, y, z).transformDirection(o.matrixWorld);

describe("the Moon's phase ball", () => {
  // 2021, Fig. 7: black at New Moon, white at Full, and between them the white side is towards the Sun pointer
  for (const start of [{ moon: 80, true_sun: 48 }, { moon: 228, true_sun: 48 }]) {
    it(`is lit from the Sun's side at every phase, set at ${start.moon - start.true_sun} degrees`, () => {
      const m = front();
      m.graph.setCalibration(at(start));
      for (let i = 0; i <= 40; i++) {
        m.graph.setYears(i * 0.0071);
        m.root.updateMatrixWorld(true);
        const moon = points(m.hand, 1, 0, 0), sun = points(m.ray, 1, 0, 0), silver = points(m.ball, 0, -1, 0);
        const e = moon.angleTo(sun);
        expect(silver.z).toBeCloseTo(-Math.cos(e), 5);                  // how much of the lit side the front sees
        const across = sun.clone().addScaledVector(moon, -sun.dot(moon));   // towards the Sun, square to the Moon's hand
        expect(silver.dot(across)).toBeCloseTo(Math.sin(e) ** 2, 5);
      }
    });
  }

  it("is turned by the teeth of the mean Sun's wheel, not against them", () => {
    const m = front(), b0 = m.graph.get("b0")!.object, q1 = m.graph.get("q1")!.object;
    m.graph.setCalibration(at({ moon: 80, true_sun: 48 }));
    const r = 5, dt = 1e-6;
    const tooth = () => {                                                // the rim of each wheel where they meet, in the Moon hand's frame
      m.graph.setYears(0.1 + dt);
      const [s1, b1, q] = [b0.rotation.z, m.graph.get("b3")!.object.rotation.z, q1.rotation.x];
      m.graph.setYears(0.1);
      return [r * (s1 - b0.rotation.z - (b1 - m.graph.get("b3")!.object.rotation.z)), r * (q - q1.rotation.x)];
    };
    const [spur, crown] = tooth();
    expect(crown).toBeCloseTo(spur, 9);
    expect(Math.abs(spur / (r * dt * TAU))).toBeCloseTo(235 / 19, 3);
  });
});

describe("the calendar ring's pin", () => {
  it("stands over one of the 365 holes, before and after the ring is slipped", () => {
    const m = front();
    m.graph.setCalibration(at({ moon: 80, true_sun: 48.3 }));
    for (const years of [0, 3.9, 4.1, 41]) {
      m.graph.setYears(years);
      m.root.updateMatrixWorld(true);
      const p = m.pin.getWorldPosition(new Vector3());
      const holes = ((Math.atan2(p.y, p.x) - TAU / 4) / TAU) * 365;
      expect(Math.abs(holes - Math.round(holes))).toBeLessThan(1e-6);
      expect(Math.hypot(p.x, p.y)).toBeCloseTo(77.05, 6);
      expect(Math.abs(Math.atan2(m.pin.position.x, m.pin.position.y))).toBeLessThan(TAU / 365 / 2 + 1e-9);
    }
  });
});
