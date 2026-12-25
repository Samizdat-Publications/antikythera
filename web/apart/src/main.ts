/** Antikythera, taken apart: scrolling moves the story and the machine's date together. */
import { EPOCHS, mechanismState, anomalyCorrection, RATE, PIN_SLOT } from "../../src/mech/mechanism";
import { calibrate } from "../../src/astro/calibration";
import { fitDevicePhases } from "../../src/astro/phases";
import { formatJd, jdToCivil, formatYear, TROPICAL_YEAR } from "../../src/astro/jd";
import { glyphByMonth } from "../../src/astro/eym";
import machineUrl from "../assets/machine.glb?url";
import eclipses from "../assets/eclipses.json";
import scanUrl from "../../public/models/fragment_a.glb?url";
import { Stage, type Look } from "./stage";
import { FIRST, KEYS, LENGTH, STOPS, sets } from "./story";
import { FOUND } from "./data";
import { Notes } from "./notes";
import { Explorer } from "./explore";
import { SkyChart } from "./sky";
import { startMend } from "./mend";
import { startProblems, startSources } from "./study";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const CALM = matchMedia("(prefers-reduced-motion: reduce)");
const EPOCH = EPOCHS[0];
const calib = calibrate(EPOCH.jdn);
const GLYPHS = glyphByMonth();

// ---------------------------------------------------------------- the timeline: beats laid end to end
interface Beat { id: string; el: HTMLElement; from: number; to: number }
const beats: Beat[] = [];
let total = 0;
for (const el of document.querySelectorAll<HTMLElement>("[data-beat]")) {
  const id = el.dataset.beat!, len = LENGTH[id];
  beats.push({ id, el, from: total, to: total + len });
  total += len;
}
type Full = Look & { follow?: string };
const keys: { p: number; look: Full }[] = [];
{
  let look: Full = { ...FIRST };
  for (const { beat, at, ...change } of KEYS) {
    look = { ...look, follow: undefined, ...change };
    const b = beats.find((x) => x.id === beat)!;
    keys.push({ p: b.from + (b.to - b.from) * at, look });
  }
}
const story = $("#story");
story.style.setProperty("--long", String(total));
const stage = (() => { try { return new Stage($<HTMLCanvasElement>("#machine")); } catch { return null; } })();
// a place in the page for each link to land on, where the beat has settled; first in the story, so Tab goes on into the beat
if (stage) story.prepend(...beats.map((b) => {
  const a = document.createElement("i");
  a.id = b.id; a.className = "anchor";
  a.style.top = `calc(${b.from + (b.to - b.from) * (b.id === "top" ? 0 : 0.36)} * 100vh)`;
  return a;
})); else for (const b of beats) b.el.id = b.id;

if (!stage) document.documentElement.classList.add("no-webgl");
const notes = stage ? new Notes(stage, $<SVGSVGElement>("#notes")) : null;

/** The picture at a point of the story, blended between the two keys either side of it. */
function lookAt(p: number): { look: Look; mix: Stage["mix"] } {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].p <= p) i++;
  const a = keys[i], b = keys[i + 1];
  const raw = clamp((p - a.p) / (b.p - a.p)), t = ease(raw);
  const A = a.look, B = b.look;
  const years = lerp(A.years, B.years, raw);
  const n = (k: "yaw" | "pitch" | "fov" | "apart" | "open" | "shell" | "faces" | "draft" | "scan" | "machine" | "fade" | "trace" | "light") => lerp(A[k], B[k], t);
  const v = <T extends number[]>(x: T, y: T) => x.map((q, j) => lerp(q, y[j], t)) as T;
  const fov = Math.exp(lerp(Math.log(A.fov), Math.log(B.fov), t));
  // the text colour changes over quickly: halfway between dark and light nothing can be read
  const look: Look = {
    years, yaw: n("yaw"), pitch: n("pitch"), fov, apart: n("apart"), open: n("open"), shell: n("shell"), faces: n("faces"), draft: n("draft"),
    scan: n("scan"), machine: n("machine"), fade: n("fade"), trace: n("trace"), light: n("light"),
    target: v(A.target, B.target), fit: A.fit.map((q, j) => Math.exp(lerp(Math.log(q), Math.log(B.fit[j]), t))) as [number, number],
    region: v(A.region, B.region), regionNarrow: v(A.regionNarrow, B.regionNarrow), ground: v(A.ground, B.ground), ink: A.ink.map((q, j) => lerp(q, B.ink[j], clamp((t - 0.46) / 0.08))) as Look["ink"], focus: B.focus,
  };
  if ((A.follow || B.follow) && stage?.graph) {
    stage.graph.setYears(years);
    const spot = (l: Full) => { const w = l.follow ? stage.where(l.follow) : null; return w ? [w.x, w.y, w.z] as Look["target"] : l.target; };
    look.target = v(spot(A), spot(B));
  }
  return { look, mix: A.focus !== B.focus || A.fade !== B.fade ? { a: A, b: B, t } : null };
}

// ---------------------------------------------------------------- scroll
let view = innerHeight;
const wanted = () => (view ? clamp(scrollY / view, 0, total - 0.0001) : 0);
let p = wanted(), dirty = true, last = performance.now(), started = false;
const touch = () => { dirty = true; };
addEventListener("scroll", touch, { passive: true });
/** Zero while the page has no size, as in a frame that is loaded before it is shown. */
function measureView(): void { view = Math.max(0, (story.offsetHeight - $("#stage").offsetHeight) / total || innerHeight); }
addEventListener("resize", () => { measureView(); touch(); });

const explorer = stage ? new Explorer(stage, touch) : null;
const sky = stage ? new SkyChart(stage, EPOCH.jdn, touch) : null;

/** How far a beat's words are in: they arrive once the picture is on its way and leave before the next. */
function presence(b: Beat, at: number): number {
  const first = b === beats[0], lastOne = b === beats[beats.length - 1];
  const len = b.to - b.from, edge = Math.min(0.26, len * 0.2);
  const inn = first ? 1 : clamp((at - b.from) / edge), out = lastOne ? 1 : clamp((b.to - at) / (edge * 0.7));
  return ease(Math.min(inn, out));
}
const now: Record<string, number> = {};
let sway = 0;
function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (!view || (stage && !stage.canvas.clientHeight)) { measureView(); dirty = true; return; }
  auto(dt);
  const goal = CALM.matches ? rest(wanted()) : wanted();
  const gap = goal - p;
  if (Math.abs(gap) > 0.0004) { p = CALM.matches ? goal : p + gap * (1 - Math.exp(-dt * 7.5)); dirty = true; } else if (gap) { p = goal; dirty = true; }
  if (stage?.graph && stage.resize()) dirty = true;
  if (explorer?.step(dt) || sky?.step(dt)) dirty = true;
  if (started && p < 0.9 && !CALM.matches) { sway += dt; dirty = true; }      // until the page moves on the box turns a little and its dials run
  if (!dirty) return;
  dirty = false;
  paint();
}
/** With reduced motion the picture changes in cuts: each beat shows its settled view. */
function rest(q: number): number {
  const b = beats.find((x) => q < x.to) ?? beats[beats.length - 1];
  const ks = keys.filter((k) => k.p >= b.from && k.p <= b.to);
  const passed = ks.filter((k) => k.p <= q);
  return (passed[passed.length - 1] ?? ks[0] ?? { p: q }).p;
}

/** Beats whose picture runs the full width; in the others a wash of ground colour keeps the machine off the words. */
const WIDE = new Set(["apart", "explore", "sky"]);
function paint(): void {
  if (!stage) return;                                                 // without 3D the story is plain text, all of it showing
  let years = 0;
  for (const b of beats) {
    const v = presence(b, p);
    if (now[b.id] === v) continue;
    now[b.id] = v;
    b.el.style.opacity = v.toFixed(3);
    b.el.classList.toggle("on", v > 0.5);
    b.el.style.visibility = v > 0.01 ? "visible" : "hidden";
  }
  const n = Math.max(0, beats.findIndex((b) => p < b.to)), here = beats[n];
  const column = (b: Beat | undefined) => (!b || WIDE.has(b.id) ? 0 : 1);
  $("#veil").style.opacity = lerp(column(beats[n - 1] ?? here), column(here), ease(clamp((p - here.from) / 0.3))).toFixed(3);
  const inside = clamp((p - here.from) / (here.to - here.from));
  const waiting = here.id === "wreck" && started && !stage.lump;
  if (waiting) $("#loading").textContent = "Bringing up the wreck";
  $("#loading").hidden = !waiting && !!stage.graph;
  document.body.classList.toggle("timed", n >= beats.findIndex((b) => b.id === "whole"));
  document.body.classList.toggle("decked", playing || p > 0.3);
  rackAt(n);
  if (stage.graph) {
    const { look, mix } = lookAt(p);
    if (p < 1) look.yaw += Math.sin(sway * 0.32) * 9 * (1 - ease(clamp(p / 0.9)));
    if (p < 1.6) look.years += sway * 0.006 * (1 - ease(clamp(p / 1.6)));          // unwound again by the time the box has cleared
    stage.mix = mix;
    explorer!.bend(look, now.explore ?? 0);
    if ((now.explore ?? 0) > 0.5 && explorer!.framed) stage.mix = null;
    sky!.bend(look, now.sky ?? 0);
    years = look.years;
    stage.apply(look);
    stage.render();
    notes!.draw(here.id, inside, now[here.id] ?? 0);
    explorer!.after(now.explore ?? 0);
    if ((now.sky ?? 0) > 0.05) sky!.draw(years);
    colour(look);
  }
  if (here.id === "moon") steps(inside);
  if (here.id === "pinslot" && stage.graph) swing(years);
  if (here.id === "saros") eclipse(years);
  readout(years);
}

let lastInk = "";
function colour(l: Look): void {
  const css = (c: number[]) => `rgb(${c.map((x) => Math.round(clamp(x) * 255)).join(" ")})`;
  const g = css(l.ground), ink = css(l.ink);
  if (g + ink === lastInk) return;
  lastInk = g + ink;
  const s = $("#stage").style;
  s.setProperty("--ground", g); s.setProperty("--ink", ink);
  const r = document.documentElement.style;
  r.setProperty("--bar-ground", g); r.setProperty("--bar-ink", ink);
}

// ---------------------------------------------------------------- the date in the corner: a ring that is one year
const when = $<HTMLButtonElement>("#when"), arm = $("#arm");
$("#when .months").setAttribute("d", Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, q = (r: number) => `${(32 + r * Math.sin(a)).toFixed(1)} ${(32 - r * Math.cos(a)).toFixed(1)}`; return `M${q(17)}L${q(20)}`; }).join(""));
let shown = "";
function readout(years: number): void {
  arm.setAttribute("transform", `rotate(${((years * 360) % 360).toFixed(1)} 32 32)`);
  const text = formatJd(EPOCH.jdn + years * TROPICAL_YEAR);
  if (text !== shown) { shown = text; $("#date").textContent = text; }
  if ((now.close ?? 0) > 0.1) $("#tally").textContent = `You just moved its sky ${years.toFixed(1)} years, with every wheel in step.`;
}
{
  let from: number | null = null;
  const angle = (e: PointerEvent) => { const r = when.querySelector("svg")!.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); };
  when.addEventListener("pointerdown", (e) => { stopAuto(); from = angle(e); when.setPointerCapture(e.pointerId); e.preventDefault(); when.focus({ preventScroll: true }); });
  when.addEventListener("pointermove", (e) => {
    if (from === null) return;
    const a = angle(e);
    let d = a - from; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    from = a;
    const years = d / (Math.PI * 2);
    if (sky && (now.sky ?? 0) > 0.6) { sky.nudge(years); return; }
    // the scroll that moves the date this far, where the story is now; a slow stretch still moves at a hand's pace
    const slope = (lookYears(p + 0.02) - lookYears(p)) / 0.02;
    scrollBy({ top: clamp(years / Math.max(slope, 0.03), -0.4, 0.4) * view, behavior: "instant" as ScrollBehavior });
  });
  const end = () => { from = null; };
  when.addEventListener("pointerup", end); when.addEventListener("pointercancel", end);
  when.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (d) { e.preventDefault(); scrollBy({ top: d * view * 0.12 }); }
  });
}
function lookYears(q: number): number {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].p <= q) i++;
  const a = keys[i], b = keys[i + 1];
  return lerp(a.look.years, b.look.years, clamp((q - a.p) / (b.p - a.p)));
}

// ---------------------------------------------------------------- beats with something to do
function steps(t: number): void {
  const n = t < 0.12 ? 0 : t < 0.3 ? 1 : t < 0.52 ? 2 : t < 0.74 ? 3 : 4;
  for (const el of document.querySelectorAll<HTMLElement>('[data-beat="moon"] [data-step]')) el.classList.toggle("lit", Number(el.dataset.step) <= n);
}
{
  const X = (deg: number) => 16 + (deg / 360) * 296, Y = (d: number) => 72 - d * 8;
  const pts = Array.from({ length: 121 }, (_, i) => `${X(i * 3).toFixed(1)},${Y((anomalyCorrection((i * 3 * Math.PI) / 180) * -180) / Math.PI).toFixed(1)}`);
  $("#swing").innerHTML = `<path class="axis" d="M16 72H312M16 12V132"/><text x="16" y="146">far from Earth</text><text x="164" y="146" text-anchor="middle">near</text><text x="312" y="146" text-anchor="end">far again</text>
    <text x="20" y="${Y(6.5) - 5}">6.5° ahead</text><text x="20" y="${Y(-6.5) + 3}">6.5° behind</text><polyline points="${pts.join(" ")}"/><circle id="swing-dot" r="6"/>`;
}
function swing(years: number): void {
  const s = mechanismState(years, EPOCH.jdn, calib);
  const m = s.meanAnomaly, d = -(anomalyCorrection((m * Math.PI) / 180, PIN_SLOT.d, PIN_SLOT.r) * 180) / Math.PI;
  const dot = $("#swing-dot");
  dot.setAttribute("cx", (16 + (m / 360) * 296).toFixed(1)); dot.setAttribute("cy", (72 - d * 8).toFixed(1));
}
let lastCell = -1;
function eclipse(years: number): void {
  const s = mechanismState(years, EPOCH.jdn, calib as never);
  if (s.sarosCell === lastCell) return;
  lastCell = s.sarosCell;
  $("#cell").textContent = `${s.sarosCell} of 223`;
  const g = GLYPHS.get(s.sarosCell);
  $("#eclipse").classList.toggle("hot", !!g);
  $("#glyph").textContent = !g ? "nothing this month" : g.lunar && g.solar ? "Σ and Η: eclipses of the Moon and the Sun" : g.lunar ? (s.sarosCell === 20 ? "Σ, an eclipse of the Moon, at the 6th hour of the night" : "Σ: an eclipse of the Moon") : "Η: an eclipse of the Sun";
  const month = TROPICAL_YEAR / RATE.moonSynodic, start = EPOCH.jdn + years * TROPICAL_YEAR - (s.sarosMonthsElapsed % 1) * month;
  const due = (r: { jd: number; type: string }) => r.jd >= start && r.jd < start + month && r.type[0] !== "N";
  const moon = eclipses.lunar.find(due), hit = moon ?? eclipses.solar.find(due);
  const kind = (t: string) => (t[0] === "T" ? "total" : t[0] === "A" ? "annular" : t[0] === "H" ? "hybrid" : "partial");
  $("#nasa").textContent = hit ? `a ${kind(hit.type)} eclipse of the ${moon ? "Moon" : "Sun"}, ${formatJd(hit.jd)}` : "no eclipse in this cell";
}

// ---------------------------------------------------------------- play it for me, and the row of keys that goes with it
const PACES: [number, string][] = [[1, "normal"], [1.5, "one and a half times"], [2, "double"], [0.5, "half"]];
let playing = false, pace = 0, carry = 0, playedFrom = 0;
/** A move under way to a chosen place in the story. */
let glide: { from: number; to: number; t: number; seconds: number } | null = null;
const stops = STOPS.map(([id, at]) => { const b = beats.find((x) => x.id === id)!; return b.from + (b.to - b.from) * at; });
const jump = (q: number) => scrollTo({ top: q * view, behavior: "instant" as ScrollBehavior });
function auto(dt: number): void {
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / glide.seconds);
    jump(lerp(glide.from, glide.to, ease(glide.t)));
    if (glide.t >= 1) { glide = null; playedFrom = wanted(); }
    return;
  }
  if (!playing) return;
  const at = wanted(), b = beats.find((x) => at < x.to) ?? beats[beats.length - 1], turn = b.from + (b.to - b.from) * 0.3;
  if ((b.id === "explore" && at > turn && playedFrom < turn) || at > total - 0.01) { stopAuto(); return; }       // the visitor's turn, or the end
  // brisk: time to take in the picture and the heading. Whoever wants every word can pause it or slow it down
  const words = (b.el.textContent ?? "").trim().split(/\s+/).length;
  const seconds = b.id === "top" ? 2.5 : clamp(words / 8 + 1.5, 5, Math.max(9, (b.to - b.from) * 2.9));
  carry += ((b.to - b.from) * view * dt * PACES[pace][0]) / seconds;
  const whole = Math.floor(carry);
  if (whole) { carry -= whole; scrollBy({ top: whole, behavior: "instant" as ScrollBehavior }); }
}
const deck = $("#deck"), run = $<HTMLButtonElement>("#run"), rack = $("#rack");
function setPlaying(on: boolean): void {
  if (playing === on) return;
  playing = on; carry = 0; playedFrom = wanted();
  document.body.classList.toggle("playing", on);
  run.setAttribute("aria-label", on ? "Pause" : "Play");
  touch();
}
function stopAuto(): void { glide = null; setPlaying(false); }
/** Travel to a place in the story, slowly enough to see what happens on the way. */
function travel(q: number): void {
  const from = wanted();
  if (CALM.matches) { jump(q); return; }
  glide = { from, to: q, t: 0, seconds: clamp(0.7 + Math.abs(q - from) * 0.55, 0.9, 2.6) };
}
function hop(way: 1 | -1): void {
  const at = glide?.to ?? wanted();
  const q = way > 0 ? stops.find((s) => s > at + 0.05) : [...stops].reverse().find((s) => s < at - 0.05);
  if (q !== undefined) travel(q);
  else if (way > 0) { stopAuto(); $("#lab").scrollIntoView(); }
}
$("#play").addEventListener("click", () => setPlaying(true));
run.addEventListener("click", () => { if (!playing && wanted() > total - 0.05) jump(0); glide = null; setPlaying(!playing); });
$("#next").addEventListener("click", () => hop(1));
$("#back").addEventListener("click", () => hop(-1));
$("#pace").addEventListener("click", () => {
  pace = (pace + 1) % PACES.length;
  $("#pace-out").textContent = `${PACES[pace][0]}×`;
  $("#pace").setAttribute("aria-label", `Playing speed: ${PACES[pace][1]}. Press to change it.`);
});
// a hand on the page takes over; a hand on the keys does not
for (const e of ["wheel", "touchmove"] as const) addEventListener(e, stopAuto, { passive: true });
addEventListener("pointerdown", (e) => { const t = e.target as Element; if (!t.closest("#play") && (!deck.contains(t) || t.closest("#when"))) stopAuto(); }, { passive: true });
addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement;
  if (e.altKey || e.ctrlKey || e.metaKey || t.closest("input, select, textarea, #when, #rack")) return;
  if (document.body.classList.contains("in-story") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); hop(e.key === "ArrowRight" ? 1 : -1); return; }
  if (/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End)$/.test(e.key) || (e.key === " " && !t.closest("button, a, summary"))) stopAuto();
});

// the rack: a toothed bar with a tooth for each scene, the one in mesh in bronze
const teeth = beats.map(() => rack.appendChild(document.createElement("i")));
const titles = beats.map((b) => (b.el.querySelector("h1, h2")!.textContent ?? "").replace(/\s+/g, " ").trim());
rack.setAttribute("aria-valuemax", String(beats.length));
let inMesh = -1;
function rackAt(n: number): void {
  if (n === inMesh) return;
  inMesh = n;
  teeth.forEach((t, i) => { t.className = i < n ? "past" : i === n ? "here" : ""; });
  rack.setAttribute("aria-valuenow", String(n + 1)); rack.setAttribute("aria-valuetext", `${n + 1} of ${beats.length}: ${titles[n]}`);
}
const settled = (n: number) => stops[STOPS.findIndex(([id]) => id === beats[n].id)];
{
  const name = $("#rack-name"), under = (e: PointerEvent) => { const r = teeth[0].getBoundingClientRect(), z = teeth[teeth.length - 1].getBoundingClientRect(); return Math.round(clamp((e.clientX - r.left) / (z.right - r.left) * beats.length - 0.5, 0, beats.length - 1)); };
  const say = (n: number) => { name.textContent = titles[n]; name.style.left = `${((n + 0.5) / beats.length) * 100}%`; };
  rack.addEventListener("pointermove", (e) => { const n = under(e); say(n); teeth.forEach((t, i) => t.classList.toggle("near", i === n)); });
  rack.addEventListener("pointerleave", () => { for (const t of teeth) t.classList.remove("near"); });
  rack.addEventListener("focus", () => say(Math.max(0, inMesh)));
  rack.addEventListener("click", (e) => travel(settled(under(e as PointerEvent))));
  rack.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    const n = e.key === "Home" ? 0 : e.key === "End" ? beats.length - 1 : d ? clamp((glide ? beats.findIndex((b) => glide!.to < b.to) : inMesh) + d, 0, beats.length - 1) : -1;
    if (n < 0) return;
    e.preventDefault(); say(n); travel(settled(n));
  });
}

// ---------------------------------------------------------------- the bar
const links = [...document.querySelectorAll<HTMLAnchorElement>(".bar nav a")];
const story1 = new IntersectionObserver((es) => { for (const e of es) document.body.classList.toggle("in-story", e.isIntersecting); }, { rootMargin: "-55% 0px -40% 0px" });
story1.observe(story);
const spots = links.map((a) => ({ a, el: document.getElementById(a.dataset.from!)! }));
addEventListener("scroll", () => {
  let on: HTMLAnchorElement | null = null;
  for (const s of spots) if (s.el.getBoundingClientRect().top < view * 0.5) on = s.a;
  if (on?.hasAttribute("aria-current")) return;
  for (const a of links) if (a === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  const nav = links[0].parentElement!;
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: on.offsetLeft - nav.offsetLeft - 20 });
}, { passive: true });

// ---------------------------------------------------------------- go
startMend((id) => {
  const b = beats.find((x) => x.id === "explore")!;
  if (!stage) { b.el.scrollIntoView(); return; }
  explorer!.choose(id);
  scrollTo({ top: (b.from + (b.to - b.from) * 0.5) * view, behavior: CALM.matches ? ("instant" as ScrollBehavior) : "smooth" });
});
startProblems(); startSources();
measureView(); p = wanted();
const pause = () => new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 200 }) : setTimeout(r, 16)));
async function begin(): Promise<void> {
  const label = $("#loading");
  if (!stage) { label.textContent = "This browser can't show the 3D machine. Everything below still works."; paint(); return; }
  stage.sets = sets(FOUND);
  stage.resize();
  try {
    await stage.load(machineUrl, (f) => { label.textContent = f > 0.02 && f < 1 ? `Fetching sixty-nine gears, ${Math.round(f * 100)}%` : "Fetching sixty-nine gears"; });
  } catch {
    label.textContent = "The machine didn't arrive. Check the connection and reload the page.";
    paint(); return;
  }
  stage.graph.setCalibration(calib.pointers);
  fitDevicePhases(stage.graph, EPOCH.jdn, calib.pointers);
  stage.graph.setYears(0);
  stage.scene.updateMatrixWorld(true);
  notes!.measured();
  explorer!.ready(); sky!.ready();
  stage.warm(FIRST);
  document.body.classList.add("ready");
  started = true; touch();
  // the opening picture is up: now the wreck, and every outline, while it is being read
  const lump = stage.loadScan(scanUrl, pause).then(() => { stage.warm({ ...FIRST, scan: 1, machine: 0 }); touch(); }, () => undefined);
  await stage.drawLines(pause);
  await lump;
  touch();
}
requestAnimationFrame(frame);
void begin();

/** For tests: go to a beat and draw it at once. */
Object.assign(window, {
  __apart: {
    stage, beats, get ready() { return started && !!stage?.lump && !!stage.parts.size && [...stage.parts.values()].some((x) => x.lines.length); },
    go(id: string, at: number) { const b = beats.find((x) => x.id === id)!; const q = b.from + (b.to - b.from) * at; scrollTo({ top: q * view, behavior: "instant" as ScrollBehavior }); p = q; stage?.resize(); paint(); return p; },
    get p() { return p; }, sky, explorer, civil: (y: number) => { const c = jdToCivil(EPOCH.jdn + y * TROPICAL_YEAR); return `${c.day}/${c.month}/${formatYear(c.year)}`; },
  },
});
