/**
 * The story as data: which part of the page is which beat, and what the machine is doing at each point.
 * A key gives only what changes; everything else carries over from the key before it.
 */
import { FOUND_YEARS } from "../../src/scene/fragment";          // the wheels stay as they were found while the scan is up
import type { Look, RGB, Region } from "./stage";
import { TRAINS } from "../../src/ui/inspector";
import { outsideFragmentA } from "../../src/mech/gearGraph";

const hex = (s: string): RGB => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as RGB;
/** The page's own white, faintly green; the two scenes that leave it do so for a reason, a blueprint and a night sky. */
export const WHITE = { ground: hex("#eaf1ec"), ink: hex("#0d2f30") };
export const BLUE = { ground: hex("#1b4674"), ink: hex("#e8f0f7") };
export const NIGHT = { ground: hex("#131f3f"), ink: hex("#e4e9f6") };

const RIGHT: Region = [0.43, 0.1, 0.97, 0.88];
const UP: Region = [0.04, 0.08, 0.96, 0.52];
export const SKY: Region = [0.04, 0.1, 0.33, 0.53];
const WIDE: Region = [0.03, 0.1, 0.97, 0.7];
/** On the opening there are no keys along the bottom yet, so the box may stand taller; on a phone it ends above the words. */
const HERO: Region = [0.43, 0.1, 0.97, 0.935];
const HERO_UP: Region = [0.04, 0.075, 0.96, 0.462];

export const FIRST: Look = {
  years: 0, target: [6, -10, 0], yaw: 32, pitch: 12, fit: [262, 366], fov: 24,
  region: HERO, regionNarrow: HERO_UP,
  apart: 0, open: 0, shell: 1, faces: 1, draft: 0, scan: 0, machine: 1,
  focus: "", fade: 0, trace: 0.5, ...WHITE, light: 1.35,
};

/** Where in the machine to look: mm up from the main wheel's middle or in front of it, or where a part is, or half way between two. Worked out from the model, so it holds when a layer moves. */
export type Depth = number | string | [string, string];
/** A width to fit of "span" is the distance between those two parts, and a little over. */
export interface Key extends Omit<Partial<Look>, "target" | "fit"> { beat: string; at: number; follow?: string; target?: [number, Depth, Depth]; fit?: [number | "span", number] }
const ENDS: Depth = ["ptr_saros", "ptr_moon"];                    // the hindmost and foremost things in the machine

/**
 * Pulled apart, each layer keeps its place in the order and stands clear of the next, however thin the gap was: twice that
 * gap and 6.2 mm more. Things on one level that lie inside each other say which comes first by their rank. Gives how far each is carried.
 */
export function spread(layers: { z: number; rank: number }[]): number[] {
  const key = (l: { z: number; rank: number }) => Math.round(l.z * 2) * 50 + l.rank, level = (k: number) => Math.floor(k / 50) / 2;
  const keys = [...new Set(layers.map(key))].sort((a, b) => a - b), at = new Map<number, number>();
  let z = 0;
  keys.forEach((k, i) => at.set(k, i ? (z += (level(k) - level(keys[i - 1])) * 2 + 6.2) : 0));
  const still = at.get(keys.reduce((best, k) => (Math.abs(k) < Math.abs(best) ? k : best)))!;            // the layer nearest the main wheel's middle stays put
  return layers.map((l) => at.get(key(l))! - still - level(key(l)));
}

export const LENGTH: Record<string, number> = {
  top: 1, wreck: 1.8, xray: 1.6, found: 2, whole: 1.4, front: 2.6, open: 1.1, apart: 2.4, power: 2,
  moon: 4, pinslot: 2.8, saros: 2.8, sky: 2.8, drawing: 2.6, explore: 2.4, close: 1.9,
};

export const KEYS: Key[] = [
  { beat: "top", at: 0, target: [6, -6.5, "case_left"] },
  { beat: "top", at: 0.7, years: FOUND_YEARS, yaw: 26 },
  { beat: "wreck", at: 0.06, years: FOUND_YEARS, yaw: 18, scan: 1, region: RIGHT, regionNarrow: UP },                                   // the lump comes in behind the closed box, which then clears
  { beat: "wreck", at: 0.38, years: FOUND_YEARS, yaw: 13, pitch: 9, machine: 0, target: [-8, -18, 0], fit: [205, 200], light: 1.15 },
  { beat: "wreck", at: 0.95, years: FOUND_YEARS, yaw: 20 },
  { beat: "xray", at: 0.35, years: FOUND_YEARS, scan: 0.4, machine: 1, shell: 0, faces: 0, focus: "scan", fade: 1, trace: 0, yaw: 10, pitch: 9, fit: [200, 200], target: [-6, -17, 0], light: 1.9 },
  { beat: "xray", at: 0.95, years: FOUND_YEARS, yaw: 24, scan: 0.3 },
  { beat: "found", at: 0.3, years: 0.19, scan: 0, focus: "found", trace: 0.6, light: 1.9, apart: 0.3, yaw: 56, pitch: 14, fit: [262, 216], target: [0, -12, 4] },
  { beat: "found", at: 0.95, years: 0.22, yaw: 42 },
  { beat: "whole", at: 0.36, years: 0.235, fade: 0, shell: 1, faces: 1, apart: 0, yaw: 36, pitch: 13, fit: [270, 372], target: [6, -6.5, "case_left"] },
  { beat: "whole", at: 0.95, years: 0.25, yaw: 24 },
  { beat: "front", at: 0.22, years: 0.26, yaw: 0, pitch: 0, fit: [206, 206], target: [0, 0, "front_plate"] },
  { beat: "front", at: 0.97, years: 0.62 },
  { beat: "open", at: 0.25, years: 0.63, focus: "", yaw: -40, pitch: 14, fit: [280, 390], target: [0, -6.5, "case_left"] },
  { beat: "open", at: 0.95, years: 0.64, open: 0.9, apart: 0.34, yaw: -64, pitch: 13, fit: [430, 580] },
  { beat: "apart", at: 0.32, years: 0.66, open: 1, shell: 0, apart: 1, yaw: -62, pitch: 16, fit: ["span", 330], target: [0, -8, ENDS], region: WIDE, regionNarrow: [0.02, 0.1, 0.98, 0.52] },
  { beat: "apart", at: 0.98, years: 0.73, yaw: -78, pitch: 10 },
  { beat: "power", at: 0.3, years: 0.76, apart: 0, open: 0, faces: 0, focus: "power", fade: 1, trace: 0.14, light: 2, yaw: 52, pitch: 16, fit: [178, 150], target: [26, 2, 4], region: RIGHT, regionNarrow: UP },
  { beat: "power", at: 0.98, years: 0.985, yaw: 40 },
  // from the front: the wheel of 127 is a solid disc, and stands behind the four small ones
  { beat: "moon", at: 0.14, years: 1.0, focus: "moon1", trace: 0.1, yaw: -16, pitch: 10, apart: 0.34, fit: [128, 118], target: [-2, -20, "c2"] },
  { beat: "moon", at: 0.24, years: 1.005 },
  { beat: "moon", at: 0.34, years: 1.01, focus: "moon2", yaw: -22 },
  { beat: "moon", at: 0.46, years: 1.017 },
  { beat: "moon", at: 0.56, years: 1.022, focus: "moon3", yaw: -28, target: [0, -24, ["c1", "e2"]] },
  { beat: "moon", at: 0.68, years: 1.03 },
  { beat: "moon", at: 0.8, years: 1.04, focus: "moon", yaw: -40, pitch: 12, fit: [170, 150], target: [4, -12, 6] },
  { beat: "moon", at: 0.98, years: 1.052, yaw: -50 },
  { beat: "pinslot", at: 0.24, years: 1.0585, apart: 0, focus: "pin", trace: 0.08, yaw: -163, pitch: 12, fit: [42, 42], light: 2.3, follow: "k1" },
  { beat: "pinslot", at: 0.96, years: 1.134, follow: "k1" },
  { beat: "saros", at: 0.24, years: 1.17, light: 1.35, focus: "", fade: 0, faces: 1, shell: 1, yaw: -180, pitch: 0, fit: [168, 168], target: [0, "back_lower_dial", "back_lower_dial"] },
  { beat: "saros", at: 0.78, years: 1.5372 },
  { beat: "saros", at: 0.9, years: 1.5372, fit: [40, 40], follow: "pin_saros" },
  { beat: "saros", at: 0.95, years: 1.5372, follow: "pin_saros" },                 // "Next" stops here: the date on the dials is the date of the eclipse
  { beat: "saros", at: 1, years: 1.5385, follow: "pin_saros" },
  { beat: "sky", at: 0.055, years: 1.56, yaw: -165, fit: [270, 400], target: [0, -10, 0] },                 // back from the cell before the box turns round
  { beat: "sky", at: 0.16, years: 1.6, apart: 0, open: 0, faces: 1, shell: 0, light: 1, yaw: 0, pitch: 0, fov: 14, fit: [152, 152], target: [0, 0, "front_plate"], focus: "dial", fade: 1, trace: 0, region: SKY, regionNarrow: [0.02, 0.02, 0.03, 0.03] },
  { beat: "sky", at: 0.96, years: 1.95 },
  { beat: "drawing", at: 0.26, years: 1.97, draft: 1, focus: "", fade: 0, trace: 0.08, shell: 1, light: 1.35, region: RIGHT, regionNarrow: UP, yaw: 0, pitch: 0, fov: 2, fit: [250, 390], target: [6, -8.5, "case_left"] },
  { beat: "drawing", at: 0.52, years: 1.975 },
  { beat: "drawing", at: 0.8, years: 1.985, yaw: -90, apart: 1, open: 1, shell: 0, fit: ["span", 330], target: [0, -8, ENDS], region: [0.37, 0.12, 0.985, 0.84], regionNarrow: [0.02, 0.1, 0.98, 0.5] },
  { beat: "drawing", at: 1, years: 1.99 },
  { beat: "explore", at: 0.16, years: 2, draft: 0, yaw: -54, pitch: 16, fov: 22, fit: ["span", 400], region: [0.03, 0.22, 0.72, 0.82], regionNarrow: [0.13, 0.19, 0.87, 0.47] },
  { beat: "explore", at: 0.96, years: 2.3, focus: "", fade: 0 },
  { beat: "close", at: 0.24, years: 2.37, apart: 0.34, open: 0.9, shell: 1, yaw: -20, pitch: 14, fov: 24, fit: [430, 580], target: [0, -6.5, "case_left"], region: RIGHT, regionNarrow: UP },
  { beat: "close", at: 0.62, years: 2.45, apart: 0, open: 0, yaw: 34, pitch: 13, fit: [270, 372], target: [6, -6.5, "case_left"] },
  { beat: "close", at: 1, years: 2.55 },
];

/** Where "Next" stops: each scene once it has settled, and twice or more where there is something to watch happen in it. */
export const STOPS: [string, number][] = [
  ["top", 0], ["wreck", 0.62], ["xray", 0.7], ["found", 0.66], ["whole", 0.66], ["front", 0.3], ["front", 0.88], ["open", 0.8], ["apart", 0.7], ["power", 0.7],
  ["moon", 0.26], ["moon", 0.48], ["moon", 0.7], ["moon", 0.92], ["pinslot", 0.6], ["saros", 0.3], ["saros", 0.93], ["sky", 0.4], ["drawing", 0.44], ["drawing", 0.9],
  ["explore", 0.4], ["close", 0.78],
];

/** The beats laid end to end, each LENGTH windows tall: `p`, everywhere, is how far down that strip the page is. */
export interface Span { id: string; from: number; to: number }
export const SPANS: Span[] = [];
for (const [id, len] of Object.entries(LENGTH)) { const from = SPANS.at(-1)?.to ?? 0; SPANS.push({ id, from, to: from + len }); }
export const TOTAL = SPANS.at(-1)!.to;
export const spanAt = (p: number): Span => SPANS.find((s) => p < s.to) ?? SPANS.at(-1)!;
export const place = (id: string, at: number): number => { const s = SPANS.find((x) => x.id === id)!; return s.from + (s.to - s.from) * at; };
export const HALTS = STOPS.map(([id, at]) => place(id, at));

/** The page's colour turns at the start of a scene, when the last words have gone and before the next arrive: halfway between two grounds nothing reads well. */
export const TURN = 0.3;
const PAPER: Record<string, typeof WHITE> = { drawing: BLUE, sky: NIGHT };
const paper = (s?: Span) => PAPER[s?.id ?? ""] ?? WHITE;
const turns = (s: Span) => paper(s) !== paper(SPANS[SPANS.indexOf(s) - 1]);
const light = (c: number[]) => c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((n, x, i) => n + x * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a: number[], b: number[]) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
/** The ground at a point, and an ink that can be read on it. The bar along the top never leaves, so while the ground turns its ink goes as far towards black or white as it must. */
export function sheet(p: number): { ground: RGB; ink: RGB } {
  const s = spanAt(p), to = paper(s), t = Math.min(1, (p - s.from) / TURN);
  if (!turns(s) || t >= 1) return to;
  const from = paper(SPANS[SPANS.indexOf(s) - 1]), e = t * t * (3 - 2 * t);
  const ground = to.ground.map((x, i) => from.ground[i] + (x - from.ground[i]) * e) as RGB;
  const pale = light(ground) < 0.179, ink = (light(from.ink) > light(to.ink)) === pale ? from.ink : to.ink;    // 0.179: where black and white read equally well
  for (let k = 0; ; k += 0.1) {
    const c = ink.map((x) => x + ((pale ? 1 : 0) - x) * Math.min(1, k)) as RGB;
    if (k >= 1 || contrast(c, ground) >= 4.6) return { ground, ink: c };
  }
}

/** How far a beat's words are in: they arrive once the picture is on its way and leave before the next. */
export function presence(s: Span, p: number): number {
  const edge = Math.min(0.26, (s.to - s.from) * 0.2);
  const inn = s === SPANS[0] ? 1 : (p - s.from - (turns(s) ? TURN : 0)) / edge, out = s === SPANS.at(-1) ? 1 : (s.to - p) / (edge * 0.7);
  const t = Math.max(0, Math.min(1, inn, out));
  return t * t * (3 - 2 * t);
}
/** With reduced motion the picture changes in cuts: the last place "Next" would have stopped in the scene the page is on, or its first. */
export function rest(p: number): number {
  const s = spanAt(p), own = HALTS.filter((h) => h >= s.from && h < s.to);
  return own.filter((h) => h <= p + 0.02).at(-1) ?? own[0];
}

const train = (name: string) => TRAINS.find((t) => t.name === name)!.gears;
export function sets(found: string[]): Record<string, Set<string>> {
  const moon = [...train("Sidereal Moon"), ...train("Lunar anomaly")];
  return {
    found: new Set(found),
    scan: new Set(found.filter((id) => !outsideFragmentA(id))),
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
