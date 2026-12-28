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
import { FIRST, HALTS, KEYS, SKY, SPANS, STOPS, TOTAL, contrast, place, presence, rest, sets, sheet, spanAt, type Depth } from "./story";
import { FOUND } from "./data";
import { Notes } from "./notes";
import { Explorer } from "./explore";
import { SkyChart } from "./sky";
import { startMend } from "./mend";
import { startProblems, startSources } from "./study";
import { startPapers } from "./papers";
import { drag } from "./drag";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const CALM = matchMedia("(prefers-reduced-motion: reduce)");
const EPOCH = EPOCHS[0];
const calib = calibrate(EPOCH.jdn);
const GLYPHS = glyphByMonth();

// ---------------------------------------------------------------- the timeline: beats laid end to end
const beats = SPANS.map((s) => Object.assign(s, { el: $(`[data-beat="${s.id}"]`) }));
type Full = Look & { follow?: string };
const keys: { p: number; look: Full; aim: [number, Depth, Depth]; span: boolean }[] = [];
{
  let look: Full = { ...FIRST }, aim: [number, Depth, Depth] = FIRST.target, fit: [number | "span", number] = FIRST.fit;
  for (const { beat, at, target, fit: f, ...change } of KEYS) {
    look = { ...look, follow: undefined, ...change }; aim = target ?? aim; fit = f ?? fit;
    keys.push({ p: place(beat, at), look: { ...look, target: [aim[0], 0, 0], fit: [Number(fit[0]) || 1, fit[1]] }, aim, span: fit[0] === "span" });
  }
}
/** Now the model is here, the places the story gives by the names of parts, each with the machine as far apart as it is at that point. */
function measureKeys(s: Stage): void {
  for (const { look, aim: [, ...to], span } of keys) {
    s.pose(look);
    const [[a, b], [near, far]] = to.map((d, i) => (Array.isArray(d) ? d : [d, d]).map((e) => (typeof e === "number" ? e : s.where(e)?.[i ? "z" : "y"] ?? 0)));
    look.target[1] = (a + b) / 2; look.target[2] = (near + far) / 2;
    if (span) look.fit[0] = Math.abs(far - near) * 1.06;
  }
}
const story = $("#story");
story.style.setProperty("--long", String(TOTAL));
const stage = (() => { try { return new Stage($<HTMLCanvasElement>("#machine")); } catch { return null; } })();
// a place in the page for each link to land on, where the beat has settled; first in the story, so Tab goes on into the beat
if (stage) story.prepend(...beats.map((b) => {
  const a = document.createElement("i");
  a.id = b.id; a.className = "anchor";
  const stop = STOPS.find(([id]) => id === b.id)![1];
  a.style.setProperty("--at", String(place(b.id, stop < 0.45 ? stop : 0.36)));      // on the scene's first stop, unless something is still to move before it
  return a;
}));
/** Without the 3D picture, whatever the reason, the story is plain text down the page: every word and link in it still works. */
let flat = false;
function goFlat(why: string): void {
  const here = p > 0.5 ? spanAt(p) : null;
  flat = true; stopAuto();
  document.documentElement.classList.add("no-webgl"); document.documentElement.removeAttribute("style"); $("#stage").removeAttribute("style");
  for (const a of story.querySelectorAll(".anchor")) a.remove();
  for (const b of beats) b.el.id = b.id;
  $("#loading").textContent = why; $("#loading").hidden = false;
  if (here) document.getElementById(here.id)!.scrollIntoView({ behavior: "instant" });
}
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
  const look: Look = {
    years, yaw: n("yaw"), pitch: n("pitch"), fov, apart: n("apart"), open: n("open"), shell: n("shell"), faces: n("faces"), draft: n("draft"),
    scan: n("scan"), machine: n("machine"), fade: n("fade"), trace: n("trace"), light: n("light"),
    target: v(A.target, B.target), fit: A.fit.map((q, j) => Math.exp(lerp(Math.log(q), Math.log(B.fit[j]), t))) as [number, number],
    region: v(A.region, B.region), regionNarrow: v(A.regionNarrow, B.regionNarrow), ...sheet(p), focus: B.focus,
  };
  if ((A.follow || B.follow) && stage?.graph) {
    stage.pose(look);                                                 // the wheel followed must be where this picture has it, not where the last one did
    const spot = (l: Full) => { const w = l.follow ? stage.where(l.follow) : null; return w ? [w.x, w.y, w.z] as Look["target"] : l.target; };
    look.target = v(spot(A), spot(B));
  }
  return { look, mix: A.focus !== B.focus || A.fade !== B.fade ? { a: A, b: B, t } : null };
}

// ---------------------------------------------------------------- scroll
let view = innerHeight;
const wanted = () => (view ? clamp(scrollY / view, 0, TOTAL - 0.0001) : 0);
let p = wanted(), dirty = true, last = performance.now(), started = false;
const touch = () => { dirty = true; };
/** Zero while the page has no size, as in a frame that is loaded before it is shown. */
function measureView(): void {
  const frame = $("#stage").getBoundingClientRect();
  view = Math.max(0, (story.offsetHeight - frame.height) / TOTAL || innerHeight);
  // the sky chart's words take as many lines as they need, and the dial above them ends where they begin
  const end = Math.min(SKY[3], ($(".sky-text").getBoundingClientRect().top - frame.top - 22) / (frame.height || 1));
  for (const k of keys) if (spanAt(k.p).id === "sky") k.look.region = [SKY[0], SKY[1], SKY[2], Math.max(0.2, end)];
}
/** What the reader is at, in terms that outlast a change of window: which block of the page, and how far into it. */
const blocks = [story, ...document.querySelectorAll<HTMLElement>("main > .sheet")];
const size = (el: HTMLElement) => (el === story && !flat ? view : el.offsetHeight);
let held = { el: story, at: 0 }, shape = "";
function hold(): void {
  const el = blocks.filter((b) => b.offsetTop <= scrollY + 1).at(-1) ?? story;
  held = { el, at: (scrollY - el.offsetTop) / (size(el) || 1) };
}
addEventListener("scroll", () => { hold(); touch(); }, { passive: true });
addEventListener("resize", () => {
  const was = shape;
  measureView(); shape = `${view} ${innerWidth}`; ours = null; touch();
  if (shape !== was) scrollTo({ top: held.el.offsetTop + held.at * size(held.el), behavior: "instant" });       // not for a phone's address bar, which changes neither
});

const explorer = stage ? new Explorer(stage, touch) : null;
const sky = stage ? new SkyChart(stage, EPOCH.jdn, touch) : null;

const now: Record<string, number> = {};
let sway = 0;
function frame(t: number): void {
  if (!stage || flat) return;
  requestAnimationFrame(frame);
  const dt = clamp((t - last) / 1000, 0, 0.1); last = t;
  if (!view || !stage.canvas.clientWidth || !stage.canvas.clientHeight) { measureView(); dirty = true; return; }
  auto(dt);
  const goal = CALM.matches ? rest(wanted()) : wanted();
  const gap = goal - p;
  if (Math.abs(gap) > 0.0004) { p = CALM.matches ? goal : p + gap * (1 - Math.exp(-dt * 7.5)); dirty = true; } else if (gap) { p = goal; dirty = true; }
  if (stage.graph && stage.resize()) dirty = true;
  if (explorer?.step(dt) || sky?.step(dt)) dirty = true;
  if (started && p < 0.9 && !CALM.matches) { sway += dt; dirty = true; }      // until the page moves on the box turns a little and its dials run
  if (!dirty) return;
  dirty = false;
  paint();
}
/** Beats whose picture runs the full width; in the others a wash of ground colour keeps the machine off the words. */
const WIDE = new Set(["apart", "explore", "sky"]);
/** The graphics card has dropped the picture, for now; and the scan of the wreck never came. */
let dropped = false, lumpLost = false;
function paint(): void {
  if (!stage || flat) return;
  for (const b of beats) {
    const v = presence(b, p);
    if (now[b.id] === v) continue;
    now[b.id] = v;
    b.el.style.opacity = v.toFixed(3);
    b.el.classList.toggle("on", v > 0.5);
    b.el.style.visibility = v > 0.01 ? "visible" : "hidden";
  }
  const here = spanAt(p), n = SPANS.indexOf(here);
  const column = (id = here.id) => (WIDE.has(id) ? 0 : 1);
  $("#veil").style.opacity = lerp(column(beats[n - 1]?.id), column(), ease(clamp((p - here.from) / 0.3))).toFixed(3);
  const inside = clamp((p - here.from) / (here.to - here.from));
  const wait = dropped ? "The picture stopped. It should come back by itself. If it doesn't, reload the page."
    : here.id === "wreck" && started && !stage.lump ? (lumpLost ? "The scan of this piece didn't arrive. Reload the page to try again." : "Bringing up the wreck") : "";
  if (wait) $("#loading").textContent = wait;
  $("#loading").hidden = !wait && started;
  document.body.classList.toggle("timed", p >= place("whole", 0));
  document.body.classList.toggle("decked", playing || wanted() > 0.3);
  rackAt(n);
  const { look, mix } = lookAt(p);
  if (p < 1) look.yaw += Math.sin(sway * 0.32) * 9 * (1 - ease(clamp(p / 0.9)));
  if (p < 1.6) look.years += sway * 0.006 * (1 - ease(clamp(p / 1.6)));          // unwound again by the time the box has cleared
  if (stage.graph) {
    stage.mix = mix;
    explorer!.bend(look, now.explore ?? 0);
    sky!.bend(look, now.sky ?? 0);
    stage.apply(look);
    stage.render();
    notes!.draw(here.id, inside, now[here.id] ?? 0);
    if ((now.sky ?? 0) > 0.05) sky!.draw(look.years);
    if (here.id === "pinslot") swing(look.years);
  }
  colour(look);
  loosen();
  if (here.id === "moon") steps(inside);
  if (here.id === "saros") eclipse(look.years);
  readout(look.years);
}

let lastInk = "";
function colour(l: Look): void {
  const css = (c: number[]) => `rgb(${c.map((x) => Math.round(clamp(x) * 255)).join(" ")})`;
  const g = css(l.ground), ink = css(l.ink);
  if (g + ink === lastInk) return;
  lastInk = g + ink;
  document.documentElement.style.setProperty("--here", contrast(l.ground, [0.69, 0.42, 0.13]) >= contrast(l.ground, [0.93, 0.71, 0.41]) ? "#b06c22" : "#eeb469");      // the tooth in mesh, in whichever bronze shows better on this ground
  const s = $("#stage").style;
  s.setProperty("--ground", g); s.setProperty("--ink", ink);
  const r = document.documentElement.style;
  r.setProperty("--bar-ground", g); r.setProperty("--bar-ink", ink);
}

// ---------------------------------------------------------------- the date in the corner: a ring that is one year
const when = $<HTMLButtonElement>("#when"), arm = $("#arm");
/** Outside the sky chart the date is only shown: the story sets it. */
let loosen = () => {};
$("#when .months").setAttribute("d", Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, q = (r: number) => `${(32 + r * Math.sin(a)).toFixed(1)} ${(32 - r * Math.cos(a)).toFixed(1)}`; return `M${q(17)}L${q(20)}`; }).join(""));
let shown = "";
function readout(years: number): void {
  arm.setAttribute("transform", `rotate(${((years * 360) % 360).toFixed(1)} 32 32)`);
  const text = formatJd(EPOCH.jdn + years * TROPICAL_YEAR);
  if (text !== shown) { shown = text; $("#date").textContent = text; }
  if ((now.close ?? 0) > 0.1) $("#tally").textContent = `You just moved its sky ${years.toFixed(1)} years, with every wheel in step.`;
}
{
  let from = 0;
  const angle = (e: PointerEvent) => { const r = when.querySelector("svg")!.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); };
  /** On the sky chart the ring winds the machine itself. */
  const free = () => started && (now.sky ?? 0) > 0.6;
  loosen = () => { const on = free(); if (when.disabled === on) { when.disabled = !on; $("#date-note").textContent = on ? "drag the ring to move it" : "the date on the dials"; } };
  drag(when, {
    start(e) { if (!free()) return false; stopAuto(); from = angle(e); e.preventDefault(); when.focus({ preventScroll: true }); return true; },
    move(e) {
      const a = angle(e);
      let d = a - from; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      from = a;
      if (free()) sky!.nudge(d / (Math.PI * 2));
    },
  });
  when.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d || !free()) return;
    e.preventDefault(); stopAuto(); sky!.nudge(d / 24);
  });
}

// ---------------------------------------------------------------- beats with something to do
function steps(t: number): void {
  const n = t < 0.12 ? 0 : t < 0.3 ? 1 : t < 0.52 ? 2 : t < 0.74 ? 3 : 4;
  for (const el of document.querySelectorAll<HTMLElement>('[data-beat="moon"] [data-step]')) el.classList.toggle("lit", Number(el.dataset.step) <= n);
}
{
  const X = (deg: number) => 16 + (deg / 360) * 296, Y = (d: number) => 72 - d * 8;
  const pts = Array.from({ length: 121 }, (_, i) => `${X(i * 3).toFixed(1)},${Y((anomalyCorrection((i * 3 * Math.PI) / 180) * 180) / Math.PI).toFixed(1)}`);
  $("#swing").innerHTML = `<path class="axis" d="M16 72H312M16 12V132"/><text x="16" y="146">far from Earth</text><text x="164" y="146" text-anchor="middle">near</text><text x="312" y="146" text-anchor="end">far again</text>
    <text x="238" y="${Y(6.5) + 34}" text-anchor="middle">6.5° ahead</text><text x="90" y="${Y(-6.5) - 26}" text-anchor="middle">6.5° behind</text><polyline points="${pts.join(" ")}"/><circle id="swing-dot" r="6"/>`;
}
function swing(years: number): void {
  const s = mechanismState(years, EPOCH.jdn, calib);
  const m = s.meanAnomaly, d = (anomalyCorrection((m * Math.PI) / 180, PIN_SLOT.d, PIN_SLOT.r) * 180) / Math.PI;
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
  $("#glyph").textContent = !g ? "nothing this month" : g.lunar && g.solar ? "Σ and Η: possible eclipses of the Moon and the Sun" : g.lunar ? (s.sarosCell === 20 ? "Σ, a possible eclipse of the Moon, at the 6th hour of the night" : "Σ: a possible eclipse of the Moon") : "Η: a possible eclipse of the Sun";
  const month = TROPICAL_YEAR / RATE.moonSynodic, start = EPOCH.jdn + years * TROPICAL_YEAR - (s.sarosMonthsElapsed % 1) * month;
  const due = (r: { jd: number; type: string }) => r.jd >= start && r.jd < start + month && r.type[0] !== "N";
  const moon = eclipses.lunar.find(due), hit = moon ?? eclipses.solar.find(due);
  const kind = (t: string) => (t[0] === "T" ? "total" : t[0] === "A" ? "annular" : t[0] === "H" ? "hybrid" : "partial");
  $("#nasa").textContent = hit ? `a ${kind(hit.type)} eclipse of the ${moon ? "Moon" : "Sun"}, ${formatJd(hit.jd, true)}` : "no eclipse in this cell";
}

// ---------------------------------------------------------------- play it for me, and the row of keys that goes with it
const PACES: [number, string][] = [[1, "normal"], [1.5, "one and a half times"], [2, "double"], [0.5, "half"]];
let playing = false, pace = 0, carry = 0;
/** Where Play last left the page: if it is somewhere else by the next frame, somebody moved it. */
let ours: number | null = null;
/** A move under way to a chosen place in the story. */
let glide: { from: number; to: number; t: number; seconds: number; end?: boolean } | null = null;
/** How long Play has rested on the last scene, whose button should be seen before the page moves on. */
let rested = 0;
const jump = (q: number) => scrollTo({ top: q * view, behavior: "instant" });
/** Words in a scene, without the one line that stands in for them while it plays. */
const count = (el: HTMLElement) => ((el.textContent ?? "").replace(el.querySelector(".gist")?.textContent ?? "", "")).trim().split(/\s+/).length;
function auto(dt: number): void {
  if (!glide && !(playing && started)) { ours = null; return; }                     // Play pressed early waits for the machine to arrive
  if (ours !== null && Math.abs(scrollY - ours) > 2) { stopAuto(); return; }
  if (glide) {
    glide.t = Math.min(1, glide.t + dt / glide.seconds);
    jump(lerp(glide.from, glide.to, ease(glide.t)));
    if (glide.t >= 1) { const end = glide.end; glide = null; if (end) { stopAuto(); return; } }
  } else {
    const at = wanted(), b = beats[SPANS.indexOf(spanAt(at))], long = b.to - b.from;
    if (at > TOTAL - 0.01) { rested += dt * PACES[pace][0]; ours = scrollY; if (rested > 2) onward(); return; }
    rested = 0;
    // brisk: time to take in the picture, the heading and the one line under it. Whoever wants every word can pause it or slow it down
    const words = count(b.el);
    const seconds = b.id === "top" ? 1.25 : clamp(words / 16 + 0.75, 2.5, Math.max(4.5, long * 1.45));
    carry += (long * view * dt * PACES[pace][0]) / seconds;
    const whole = Math.floor(carry);
    carry -= whole;
    if (whole) scrollBy({ top: whole, behavior: "instant" });
  }
  ours = scrollY;
}
const run = $<HTMLButtonElement>("#run"), rack = $("#rack");
function setPlaying(on: boolean): void {
  if (playing === on) return;
  playing = on; carry = 0;
  document.body.classList.toggle("playing", on);
  run.setAttribute("aria-label", on ? "Pause" : "Play");
  touch();
}
function stopAuto(): void { glide = null; ours = null; setPlaying(false); }
/** Travel to a place in the story, slowly enough to see what happens on the way. */
function travel(q: number): void {
  const from = wanted();
  ours = null;
  if (CALM.matches) { jump(q); return; }
  glide = { from, to: q, t: 0, seconds: clamp(0.7 + Math.abs(q - from) * 0.55, 0.9, 2.6) };
}
/** Past the last scene to the papers, so that the end of the story is not taken for the end of the page. */
function onward(): void {
  const papers = $("#papers"), top = papers.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(papers).scrollMarginTop || "0");
  if (CALM.matches) { stopAuto(); papers.scrollIntoView(); return; }
  ours = null;
  glide = { from: scrollY / view, to: top / view, t: 0, seconds: 1.8, end: true };
}
function hop(way: 1 | -1): void {
  const at = glide?.to ?? wanted();
  const q = way > 0 ? HALTS.find((s) => s > at + 0.05) : HALTS.filter((s) => s < at - 0.05).at(-1);
  if (q !== undefined) travel(q);
  else if (way > 0) onward();
}
$("#play").addEventListener("click", (e) => { setPlaying(true); if (!(e as MouseEvent).detail) run.focus({ preventScroll: true }); });          // pressed from the keyboard, it hands on to the Pause key, since it is about to go
run.addEventListener("click", () => { const on = !playing; stopAuto(); if (on && wanted() > TOTAL - 0.05) { jump(0); p = 0; } setPlaying(on); });
$("#next").addEventListener("click", () => hop(1));
$("#back").addEventListener("click", () => hop(-1));
$("#pace").addEventListener("click", () => {
  pace = (pace + 1) % PACES.length;
  $("#pace-out").textContent = `${PACES[pace][0]}×`;
  $("#pace").setAttribute("aria-label", `Playing speed: ${PACES[pace][1]}. Press to change it.`);
});
// a hand on the page takes over; a hand on the keys does not, unless it drags the page along, which cancels its press
for (const e of ["wheel", "pointercancel"] as const) addEventListener(e, stopAuto, { passive: true });
addEventListener("pointerdown", (e) => { if (!(e.target as Element).closest("#play, .keys, .rack")) stopAuto(); }, { passive: true });
addEventListener("click", (e) => { if ((e.target as Element).closest('a[href^="#"]')) stopAuto(); });
addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement;
  if (flat || e.altKey || e.ctrlKey || e.metaKey || t.closest("input, select, textarea, dialog, #when, #rack, #machine")) return;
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
const settled = (n: number) => HALTS[STOPS.findIndex(([id]) => id === beats[n].id)];
{
  const name = $("#rack-name"), under = (e: PointerEvent) => { const r = teeth[0].getBoundingClientRect(), z = teeth[teeth.length - 1].getBoundingClientRect(); return Math.round(clamp((e.clientX - r.left) / (z.right - r.left) * beats.length - 0.5, 0, beats.length - 1)); };
  const say = (n: number) => { name.textContent = `${n + 1} of ${beats.length}: ${titles[n]}`; name.style.left = `${((n + 0.5) / beats.length) * 100}%`; };
  rack.addEventListener("pointermove", (e) => { const n = under(e); say(n); teeth.forEach((t, i) => t.classList.toggle("near", i === n)); });
  rack.addEventListener("pointerleave", () => { for (const t of teeth) t.classList.remove("near"); });
  rack.addEventListener("focus", () => say(Math.max(0, inMesh)));
  rack.addEventListener("click", (e) => travel(settled(under(e as PointerEvent))));
  rack.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    const n = e.key === "Home" ? 0 : e.key === "End" ? beats.length - 1 : d ? clamp((glide ? SPANS.indexOf(spanAt(glide.to)) : inMesh) + d, 0, beats.length - 1) : -1;
    if (n < 0) return;
    e.preventDefault(); say(n); travel(settled(n));
  });
}

// ---------------------------------------------------------------- the bar
const links = [...document.querySelectorAll<HTMLAnchorElement>(".bar nav a[data-from]")];
const story1 = new IntersectionObserver((es) => { for (const e of es) document.body.classList.toggle("in-story", e.isIntersecting); }, { rootMargin: "-55% 0px -40% 0px" });
story1.observe(story);
/** Marks the link to the part being read. A link that is not showing leads nowhere just now, so it is passed over. */
function spy(): void {
  const past = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < innerHeight * 0.5;
  let on = links.filter((a) => a.offsetWidth && past(a.dataset.from!)).at(-1);
  if ((on?.dataset.from === "sky" && past("drawing")) || (on?.dataset.from === "explore" && past("close"))) on = undefined;      // the drawing and the last scene have no link of their own
  if (on ? on.hasAttribute("aria-current") : !links.some((a) => a.hasAttribute("aria-current"))) return;
  for (const a of links) if (a === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  if (nav.scrollWidth > nav.clientWidth && (on || !past("wreck"))) nav.scrollTo({ left: on ? on.offsetLeft - nav.offsetLeft - 28 : 0 });
}
const nav = links[0].parentElement!;
nav.addEventListener("scroll", () => nav.classList.toggle("slid", nav.scrollLeft > 6), { passive: true });
addEventListener("scroll", spy, { passive: true });

// ---------------------------------------------------------------- go
startMend((id) => { explorer?.choose(id); scrollTo({ top: place("explore", 0.5) * view, behavior: CALM.matches ? "instant" : "smooth" }); });
startPapers(); startProblems(); startSources();
measureView(); shape = `${view} ${innerWidth}`; p = wanted();
const pause = () => new Promise<void>((r) => ("requestIdleCallback" in window ? requestIdleCallback(() => r(), { timeout: 200 }) : setTimeout(r, 16)));
async function begin(): Promise<void> {
  if (!stage) { goFlat("This browser can't show the 3D machine. Everything else on the page still works."); return; }
  stage.canvas.addEventListener("webglcontextlost", () => { dropped = true; touch(); });
  stage.canvas.addEventListener("webglcontextrestored", () => { dropped = false; touch(); });
  stage.sets = sets(FOUND);
  stage.resize();
  await stage.load(machineUrl, (f) => { if (!dropped) $("#loading").textContent = f > 0.02 && f < 1 ? `Fetching sixty-nine gears, ${Math.round(f * 100)}%` : "Fetching sixty-nine gears"; });
  stage.graph.setCalibration(calib.pointers);
  fitDevicePhases(stage.graph, EPOCH.jdn, calib.pointers);
  stage.graph.setYears(0);
  stage.scene.updateMatrixWorld(true);
  measureKeys(stage);
  notes!.measured();
  explorer!.ready(); sky!.ready();
  stage.warm(FIRST);
  document.body.classList.add("ready");
  started = true; touch();
  // the opening picture is up: now the wreck, and every outline, while it is being read
  const lump = stage.loadScan(scanUrl, pause).then(() => stage.warm({ ...FIRST, scan: 1, machine: 0 })).catch(() => { lumpLost = true; }).then(touch);
  await stage.drawLines(pause);
  touch();
  await lump;
}
requestAnimationFrame(frame);
begin().catch((e) => { console.error(e); if (!started) goFlat("The machine didn't arrive. Check the connection and reload the page. Everything else here still works."); });
// the browser looked for a link's place before the story had made it
if (location.hash && (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "navigate") document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
hold(); spy();
document.fonts?.addEventListener("loadingdone", () => { measureView(); sky?.redraw(); touch(); });       // names are measured in the page's own letters

/** For tests: go to a beat and draw it at once. */
Object.assign(window, {
  __apart: {
    stage, beats, get ready() { return started && !!stage && (lumpLost || stage.lump) && !!stage.parts.size && [...stage.parts.values()].some((x) => x.lines.length); },
    go(id: string, at: number) { const q = place(id, at); jump(q); p = q; stage?.resize(); paint(); return p; },
    get p() { return p; }, sky, explorer, civil: (y: number) => { const c = jdToCivil(EPOCH.jdn + y * TROPICAL_YEAR); return `${c.day}/${c.month}/${formatYear(c.year)}`; },
  },
});
