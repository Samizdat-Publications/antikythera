/**
 * The story as data: which part of the page is which beat, and what the machine is doing at each point.
 * A key gives only what changes; everything else carries over from the key before it.
 */
import type { Look, RGB, Region } from "./stage";
import { TRAINS } from "../../src/ui/inspector";

const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as RGB;
/** The page's own white, faintly green; the two scenes that leave it do so for a reason, a blueprint and a night sky. */
export const WHITE = { ground: hex("#eaf1ec"), ink: hex("#0d2f30") };
export const BLUE = { ground: hex("#1b4674"), ink: hex("#e8f0f7") };
export const NIGHT = { ground: hex("#131f3f"), ink: hex("#e4e9f6") };

const RIGHT: Region = [0.43, 0.1, 0.97, 0.88];
const UP: Region = [0.04, 0.08, 0.96, 0.52];
const WIDE: Region = [0.03, 0.1, 0.97, 0.7];

export const FIRST: Look = {
  years: 0, target: [6, -10, 0], yaw: 32, pitch: 12, fit: [262, 366], fov: 24,
  region: RIGHT, regionNarrow: UP,
  apart: 0, open: 0, shell: 1, faces: 1, draft: 0, scan: 0, machine: 1,
  focus: "", fade: 0, trace: 0.5, ...WHITE, light: 1.35,
};

export interface Key extends Partial<Look> { beat: string; at: number; follow?: string }

export const LENGTH: Record<string, number> = {
  top: 1, wreck: 1.8, xray: 1.6, found: 2, whole: 1.4, front: 2.6, open: 1.1, apart: 2.4, power: 2,
  moon: 4, pinslot: 2.8, saros: 2.8, drawing: 2.6, explore: 2.4, sky: 2.8, close: 1.2,
};

export const KEYS: Key[] = [
  { beat: "top", at: 0 },
  { beat: "top", at: 0.7, years: 0.05, yaw: 26 },
  { beat: "wreck", at: 0.06, years: 0.07, yaw: 18, scan: 1 },                                   // the lump comes in behind the closed box, which then clears
  { beat: "wreck", at: 0.38, years: 0.09, yaw: 13, pitch: 9, machine: 0, target: [-10, -8, 0], fit: [225, 210], light: 1.15 },
  { beat: "wreck", at: 0.95, years: 0.12, yaw: 28 },
  { beat: "xray", at: 0.35, years: 0.14, scan: 0.16, machine: 1, shell: 0, faces: 0, focus: "found", fade: 1, trace: 0, yaw: 34, pitch: 12, fit: [200, 200], target: [0, -14, 0], light: 1.25 },
  { beat: "xray", at: 0.95, years: 0.17, yaw: 46 },
  { beat: "found", at: 0.3, years: 0.19, scan: 0, trace: 0.6, light: 1.35, apart: 0.3, yaw: 56, pitch: 14, fit: [262, 216], target: [0, -12, 4] },
  { beat: "found", at: 0.95, years: 0.22, yaw: 42 },
  { beat: "whole", at: 0.36, years: 0.235, fade: 0, shell: 1, faces: 1, apart: 0, yaw: 36, pitch: 13, fit: [270, 372], target: [6, -10, 0] },
  { beat: "whole", at: 0.95, years: 0.25, yaw: 24 },
  { beat: "front", at: 0.22, years: 0.26, yaw: 0, pitch: 0, fit: [206, 206], target: [0, 0, 30] },
  { beat: "front", at: 0.97, years: 0.62 },
  { beat: "open", at: 0.25, years: 0.63, focus: "", yaw: -40, pitch: 14, fit: [280, 390], target: [0, -10, 0] },
  { beat: "open", at: 0.95, years: 0.64, open: 0.75, yaw: -48, fit: [380, 500] },
  { beat: "apart", at: 0.32, years: 0.66, open: 1, shell: 0, apart: 1, yaw: -62, pitch: 16, fit: [640, 330], target: [0, -8, 14], region: WIDE, regionNarrow: [0.02, 0.1, 0.98, 0.52] },
  { beat: "apart", at: 0.98, years: 0.73, yaw: -78, pitch: 10 },
  { beat: "power", at: 0.3, years: 0.76, apart: 0, open: 0, faces: 0, focus: "power", fade: 1, trace: 0.14, yaw: 52, pitch: 16, fit: [178, 150], target: [26, 2, 4], region: RIGHT, regionNarrow: UP },
  { beat: "power", at: 0.98, years: 0.985, yaw: 40 },
  { beat: "moon", at: 0.14, years: 1.0, focus: "moon1", trace: 0.1, yaw: 212, pitch: 10, apart: 0.34, fit: [128, 118], target: [-2, -20, -14] },
  { beat: "moon", at: 0.24, years: 1.005 },
  { beat: "moon", at: 0.34, years: 1.01, focus: "moon2", yaw: 206 },
  { beat: "moon", at: 0.46, years: 1.017 },
  { beat: "moon", at: 0.56, years: 1.022, focus: "moon3", yaw: 200, target: [0, -24, -26] },
  { beat: "moon", at: 0.68, years: 1.03 },
  { beat: "moon", at: 0.8, years: 1.04, focus: "moon", yaw: 156, pitch: 12, fit: [170, 150], target: [4, -12, 6] },
  { beat: "moon", at: 0.98, years: 1.052, yaw: 146 },
  { beat: "pinslot", at: 0.24, years: 1.0585, apart: 0, focus: "pin", trace: 0.08, yaw: 197, pitch: 12, fit: [42, 42], light: 1.7, follow: "k1" },
  { beat: "pinslot", at: 0.96, years: 1.134, follow: "k1" },
  { beat: "saros", at: 0.24, years: 1.17, light: 1.35, focus: "", fade: 0, faces: 1, shell: 1, yaw: 180, pitch: 0, fit: [168, 168], target: [0, -81, -40] },
  { beat: "saros", at: 0.78, years: 1.538 },
  { beat: "saros", at: 1, years: 1.5385 },
  { beat: "drawing", at: 0.26, years: 1.55, ...BLUE, draft: 1, yaw: 360, pitch: 0, fov: 2, fit: [250, 390], target: [6, -12, 0] },
  { beat: "drawing", at: 0.52, years: 1.555 },
  { beat: "drawing", at: 0.8, years: 1.565, yaw: 270, apart: 1, open: 1, shell: 0, fit: [610, 330], target: [0, -8, 20], region: [0.37, 0.12, 0.985, 0.84], regionNarrow: [0.02, 0.1, 0.98, 0.5] },
  { beat: "drawing", at: 1, years: 1.57 },
  { beat: "explore", at: 0.16, years: 1.58, ...WHITE, draft: 0, yaw: 306, pitch: 16, fov: 22, fit: [600, 400], region: [0.03, 0.22, 0.72, 0.82], regionNarrow: [0.13, 0.19, 0.87, 0.47] },
  { beat: "explore", at: 0.96, years: 1.9, focus: "", fade: 0 },
  { beat: "sky", at: 0.2, years: 1.95, ...NIGHT, apart: 0, open: 0, faces: 1, shell: 0, light: 1, yaw: 360, pitch: 0, fov: 14, fit: [152, 152], target: [0, 0, 30], focus: "dial", fade: 1, trace: 0, region: [0.04, 0.1, 0.33, 0.53], regionNarrow: [0.02, 0.02, 0.03, 0.03] },
  { beat: "sky", at: 0.96, years: 2.3 },
  { beat: "close", at: 0.5, years: 2.45, ...WHITE, focus: "", fade: 0, light: 1.35, shell: 1, yaw: 394, pitch: 13, fov: 24, fit: [270, 372], target: [6, -10, 0], region: RIGHT, regionNarrow: UP },
  { beat: "close", at: 1, years: 2.55 },
];

/** Where "Next" stops: each scene once it has settled, and twice or more where there is something to watch happen in it. */
export const STOPS: [string, number][] = [
  ["top", 0], ["wreck", 0.62], ["xray", 0.7], ["found", 0.66], ["whole", 0.66], ["front", 0.3], ["front", 0.88], ["open", 0.8], ["apart", 0.7], ["power", 0.7],
  ["moon", 0.26], ["moon", 0.48], ["moon", 0.7], ["moon", 0.92], ["pinslot", 0.6], ["saros", 0.3], ["saros", 0.85], ["drawing", 0.44], ["drawing", 0.9],
  ["explore", 0.4], ["sky", 0.4], ["close", 0.75],
];

const train = (name: string) => TRAINS.find((t) => t.name === name)!.gears;
export function sets(found: string[]): Record<string, Set<string>> {
  const moon = [...train("Sidereal Moon"), ...train("Lunar anomaly")];
  return {
    found: new Set(found),
    power: new Set(["b1"]),
    moon1: new Set(["b2", "c1"]),
    moon2: new Set(["b2", "c1", "c2", "d1"]),
    moon3: new Set(["b2", "c1", "c2", "d1", "d2", "e2"]),
    moon: new Set([...moon, "ptr_moon", "q1"]),
    pin: new Set(["k1", "k2"]),
    dial: new Set(["ptr_moon", "ptr_date", "ptr_dragon", "ring_mercury", "ring_venus", "ring_true_sun", "ring_mars", "ring_jupiter", "ring_saturn", "q1", "mercury_ptr", "venus_ptr", "true_sun_ptr", "b3+"]),
    ...Object.fromEntries(TRAINS.map((t) => [t.name, new Set(t.gears)])),
  };
}
