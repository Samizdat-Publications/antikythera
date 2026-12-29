/**
 * Set every anomaly device against the real sky.
 *
 * A planet's stone is fixed to its ring, and the ring's marks stand where the Sun is at each event, so the stone has only one
 * right place on its wheel: where it meets the mean Sun at conjunction, when the pin is in line with the two centres. The same
 * holds for the true Sun. What the maker could choose is where in its cycle the pin sat when the machine was set, and the paper
 * says each device was set against observations. Here each pin is turned to the phase that keeps its pointer closest to
 * astronomy-engine (least RMS) over 1.5 cycles either side of the epoch.
 *
 * The Moon has no such tie to the Sun: its pointer is put on the true Moon at the epoch, and its pin is fitted to the anomaly
 * in the same way. The set is then written back into `calib`, so that the readouts and charts, which work the Moon out from a
 * formula (mech/mechanism.ts), describe the very device that turns on the screen.
 */
import type { GearGraph } from "../mech/gearGraph";
import { anomalyCorrection } from "../mech/mechanism";
import type { CalibrationSet } from "./calibration";
import { MACHINE_YEAR } from "./jd";
import { skyLongitudes } from "./truth";

const TAU = Math.PI * 2;

interface Device { display: string; pin: string; truth: string }
const DEVICES: Device[] = [
  { display: "moon", pin: "k1", truth: "moon" },                   // the lunar pin-and-slot: k1's pin against k2's slot on e3
  { display: "true_sun", pin: "su56", truth: "sun" },
  { display: "mercury", pin: "me20", truth: "mercury" },
  { display: "venus", pin: "r1", truth: "venus" },
  { display: "mars", pin: "ma71", truth: "mars" },
  { display: "jupiter", pin: "ju43", truth: "jupiter" },
  { display: "saturn", pin: "sa68", truth: "saturn" },
];

export interface PhaseFit { display: string; pin: string; phaseDeg: number; rmsDeg: number; worstDeg: number }

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** The turn of a device's pin that puts it in line with the two centres, radians. */
function inLine(graph: GearGraph, pin: string): number {
  for (const { coupling: c } of graph.nodes.values()) {
    if (c?.type === "pin_slot" && c.pin === pin) return Math.atan2(c.dy as number, c.dx as number);
    if (c?.type === "pin_follower" && c.epicycle === pin) return Math.atan2(c.cy as number, c.cx as number);
  }
  return 0;
}

/** The turn of a planet's pin at which it is in conjunction: of the two in line, the one where the stone runs fastest. */
export function conjunctionPhase(graph: GearGraph, d: Pick<Device, "display" | "pin">): number {
  const a = inLine(graph, d.pin), dt = 1e-3;
  const speed = (phase: number): number => {
    graph.setPhase(d.pin, phase);
    graph.setYears(dt); const on = graph.reading(d.display);
    graph.setYears(-dt);
    return wrap(on - graph.reading(d.display));
  };
  return speed(a) >= speed(a + Math.PI) ? a : a + Math.PI;
}

/**
 * Sets the phases on the graph, writes where each pointer then stands at the epoch into `calib`, and applies it. Returns the
 * fit report (RMS and worst error over the window) for the UI and the console.
 */
export function fitDevicePhases(graph: GearGraph, epochJdn: number, calib: CalibrationSet, samples = 145): PhaseFit[] {
  const out: PhaseFit[] = [], pointers = calib.pointers;
  graph.setCalibration(pointers);
  for (const d of DEVICES) {
    const pin = graph.get(d.pin);
    if (!pin) continue;
    const moon = d.display === "moon";
    if (!moon) {                                                        // the stone meets the mean Sun when the pin is in line
      graph.setPhase(d.pin, conjunctionPhase(graph, d));
      graph.setCalibration({ [d.display]: pointers.date });
    }
    const cycle = pin.rateRel ? 1 / Math.abs(pin.rateRel) : 1;          // years per turn of the pin relative to its carrier
    const span = 1.5 * cycle;
    const ys: number[] = [], truth: number[] = [];
    for (let i = 0; i < samples; i++) {
      const y = -span + (2 * span * i) / (samples - 1);
      ys.push(y);
      truth.push(skyLongitudes(epochJdn + y * MACHINE_YEAR)[d.truth]);
    }
    let worst = 0;
    // every sixth date finds the right 10 degrees; all of them settle it and measure it, close enough together
    // (7.5 degrees of the pin) to catch the steep part of a loop, which Venus runs through in a few weeks
    const rms = (phase: number, step = 1): number => {
      graph.setPhase(d.pin, phase);
      if (moon) graph.setCalibration({ moon: pointers.moon });
      let s = 0, n = 0;
      worst = 0;
      for (let i = 0; i < ys.length; i += step) {
        graph.setYears(ys[i]);
        const e = wrap(graph.reading(d.display) - truth[i]);
        s += e * e; n++;
        worst = Math.max(worst, Math.abs(e));
      }
      return Math.sqrt(s / n);
    };
    let best = 0, bestRms = Infinity;
    for (let k = 0; k < 36; k++) {
      const r = rms((k * TAU) / 36, 6);
      if (r < bestRms) { bestRms = r; best = (k * TAU) / 36; }
    }
    bestRms = rms(best);
    for (let h = TAU / 72; h > 5e-4; h /= 2) {                          // then by halves to a thirtieth of a degree
      for (const p of [best - h, best + h]) {
        const r = rms(p);
        if (r < bestRms) { bestRms = r; best = p; }
      }
    }
    bestRms = rms(best);
    out.push({ display: d.display, pin: d.pin, phaseDeg: (best * 180) / Math.PI, rmsDeg: bestRms, worstDeg: worst });
    graph.setYears(0);
    if (moon) {
      const m = ((inLine(graph, d.pin) - best) * 180) / Math.PI;        // how far the mean Moon is past the apogee
      calib.moonLon0 = pointers.moon - (anomalyCorrection((m * Math.PI) / 180) * 180) / Math.PI;
      calib.apogee0 = calib.moonLon0 - m;
    } else pointers[d.display] = graph.reading(d.display);
  }
  graph.setCalibration(pointers);
  return out;
}
