import { Viewer, REDUCE_MOTION, type Theme } from "./scene/viewer";
import { EPOCHS, mechanismState, zodiacAt, type MechanismState, type Calibration } from "./mech/mechanism";
import { ownTurn } from "./mech/gearGraph";
import { civilToJdn, formatJd, MACHINE_YEAR } from "./astro/jd";
import { drawMoon } from "./ui/moon";
import { calibrate, CELL_FULL_MOON, type CalibrationSet } from "./astro/calibration";
import { loadCanon, nextEclipse, prevEclipse, eclipsesBetween, describeType, skyState, moonLibration, type EclipseRow } from "./astro/truth";
import { glyphByMonth, OBSERVED_HOURS } from "./astro/eym";
import { parapegmaAt } from "./astro/parapegma";
import { auditSaros, errorBands, type ErrorBands } from "./ui/analytics";
import { Tour } from "./ui/tour";
import { Onboarding } from "./ui/onboarding";
import { renderInspector, trainFor, trainsFor, trainRowId, TRAINS } from "./ui/inspector";
import { Cosmos } from "./ui/cosmos";
import { canvasToBlob, downloadBlob, snapshotName } from "./ui/snapshot";
import { fitDevicePhases, type PhaseFit } from "./astro/phases";
import type { Chart } from "chart.js/auto";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const NAMES: Record<string, string> = {
  a1: "crown wheel on the crank", b1: "main wheel", b2: "main-wheel pinion", b3: "moon pointer gear", b0: "mean-sun gear",
  c1: "c1", c2: "c2", d1: "d1", d2: "d2 (127 teeth)", e1: "e1", e2: "e2", e3: "lunar-apsides platform", e4: "Saros pickup",
  e5: "anomaly input", e6: "anomaly output", k1: "pin gear", k2: "slot gear", f1: "f1", f2: "f2", g1: "Saros pointer gear",
  g2: "g2", h1: "h1", h2: "h2", i1: "Exeligmos gear", l1: "l1", l2: "l2", m1: "m1", m2: "m2", m3: "m3", n1: "Metonic pointer gear",
  n3: "games drive", n2: "Callippic drive", o1: "games dial gear", p1: "p1", p2: "p2", cal1: "Callippic gear", q1: "phase-ball crown gear",
  nod49: "fixed gear, nodes", nod62: "nodes epicycle", nod64: "nodes epicycle", nod48: "dragon-hand output",
  fix51: "fixed gear, Mercury and Venus", me72: "Mercury", me89: "Mercury", me40: "Mercury idler", me20: "Mercury epicycle",
  ve44: "Venus", ve34: "Venus", ve26: "Venus idler", r1: "Fragment D's wheel, given to Venus in 2021", fix56: "fixed gear, Sun and superior planets",
  sa52: "Saturn and true Sun", sa61: "Saturn", sa40: "Saturn idler", sa68: "Saturn pin gear", sa86a: "Saturn slot gear", sa86b: "Saturn ring gear",
  ju64: "Mars and Jupiter", ju45: "Jupiter", ju40: "Jupiter idler", ju43: "Jupiter pin gear", ju65a: "Jupiter slot gear", ju65b: "Jupiter ring gear",
  ma38: "Mars", ma40: "Mars idler", ma71: "Mars pin gear", ma80a: "Mars slot gear", ma80b: "Mars ring gear", su56: "true-Sun epicycle",
  mercury_ptr: "Mercury follower", venus_ptr: "Venus follower", true_sun_ptr: "true-Sun follower", calendar_ring: "Egyptian calendar ring",
  pin_metonic: "Metonic follower pin", pin_saros: "Saros follower pin",
};
const GLYPHS = glyphByMonth();

const canvas = $<HTMLCanvasElement>("#stage");
let years = 0;
let epoch = EPOCHS[0];
let calib: CalibrationSet = calibrate(epoch.jdn);
let playing = false;
let speed = 1; // years per second
let last = performance.now();
let canon: { solar: EclipseRow[]; lunar: EclipseRow[] } | null = null;

/** No WebGL: the label says so and the exhibit stands as the rendered still, over the dead canvases. */
function showStill(): void {
  const label = $("#loading");
  label.hidden = true;
  const img = document.createElement("img");
  img.className = "still";
  img.src = "./still/iso.jpg";
  img.alt = "The reconstruction in its case, a rendered still";
  $(".plate").append(img);
  label.classList.add("over-still");
  label.innerHTML = `this browser cannot draw the machine in 3D<span class="sub">here it is as a rendered still; the column and the walkthrough need WebGL</span>`;
  label.hidden = false;
}
// a context lost and not given back within five seconds is lost for good, and the label stops promising
let lostTimer = 0;
// the model is here: until it is, the label is still reporting the download and must not be hidden
let modelReady = false;
// the last line the download wrote, so a context restored mid-download puts the progress back at once
// rather than leaving "the graphics driver reset" up until the next chunk arrives
let progressLine = `loading the mechanism<span class="sub">69 gears, 17 trains</span>`;

let viewer: Viewer;
try {
  // three throws from the renderer when no WebGL context can be had; ?webgl=0 takes the same path on purpose
  if (new URLSearchParams(location.search).get("webgl") === "0") throw new Error("webgl disabled by ?webgl=0");
  viewer = new Viewer({
    canvas,
    url: "./models/antikythera.glb?v=ce4bd9bb",                             // the file's own fingerprint: tools/build-pages.mjs holds it to that
    onProgress: (loaded, total) => {
      const mb = (n: number) => (n / 1048576).toFixed(1);
      progressLine = `loading the mechanism<span class="sub">${total ? `${mb(loaded)} of ${mb(total)} MB` : `${mb(loaded)} MB`} · 69 gears, 17 trains</span>`;
      $("#loading").innerHTML = progressLine;
    },
    onError: () => {
      $("#loading").innerHTML = `the mechanism could not be loaded<span class="sub">the model file did not arrive. Check the connection and reload the page.</span>`;
    },
    onReady: (g) => {
      modelReady = true;
      $("#loading").hidden = true;
      g.setCalibration(calib.pointers);
      fitPhases();
      cosmos.attach(g);
      applyVisibility();
      update();
      renderInspector($("#inspector"), g, (ids) => { viewer.isolate(ids); caption(); });
    },
    onContextLost: () => {
      const label = $("#loading");
      label.innerHTML = `the graphics driver reset<span class="sub">restoring the machine</span>`;
      label.hidden = false;
      clearTimeout(lostTimer);
      lostTimer = window.setTimeout(() => {
        label.innerHTML = `the graphics context was lost<span class="sub">reload the page to bring the machine back</span>`;
      }, 5000);
    },
    onContextRestored: () => {
      clearTimeout(lostTimer);
      // mid-load the label goes back to the progress line it was showing, so the reset notice does not
      // outlive the reset while the rest of the model comes down
      if (modelReady) $("#loading").hidden = true;
      else $("#loading").innerHTML = progressLine;
      viewer.render();
    },
  });
} catch (err) {
  showStill();
  throw err;                                                          // nothing below this line has a machine to work with
}
// the overture has finished (the wheels are home): close the plates, then invite or start the crank
let overtureDone = false;
viewer.onAssembled = () => {
  applyVisibility();
  if (overtureDone) return;                                           // "taken apart" unticked later: the plates close, nothing else
  overtureDone = true;
  setTimeout(registerWorker, 3000);
  if (readUrl()) return;                                              // a link to a particular state: show that, and nothing else competes
  // every visit that is not a shared link opens on the invitation to the narrated walkthrough: without it
  // visitors were left at a machine with a column of controls and no idea where to start. No autoplay:
  // narration starts from that click; "explore on your own" sets the crank turning instead.
  $("#begin").hidden = false;
};

// ---- the address carries the exhibit's state, so a view can be sent as a link
/**
 * The address for the state on screen. The theme param is left as the theme switch wrote it.
 * `forSharing` drops the debug switches, which belong to the visitor who typed them and not to
 * the link: a tester keeps `?quality=low` across a reload, and nobody is handed it in a share.
 */
function stateUrl(forSharing = false): URL {
  const u = new URL(location.href);
  const set = (k: string, v: string | null) => (v == null ? u.searchParams.delete(k) : u.searchParams.set(k, v));
  if (forSharing) for (const k of ["webgl", "quality", "fps", "trails", "hdri"]) u.searchParams.delete(k);
  set("epoch", epoch.id !== EPOCHS[0].id ? epoch.id : null);
  set("years", Math.abs(years) > 1e-4 ? years.toFixed(4) : null);
  set("view", viewer.currentView !== "iso" && viewer.currentView !== "free" ? viewer.currentView : null);
  set("inside", $<HTMLInputElement>("#xray").checked ? "1" : null);
  set("apart", $<HTMLInputElement>("#apart").checked ? "1" : null);
  set("sky", stageEl.classList.contains("sky") ? "1" : null);
  set("expose", $<HTMLInputElement>("#expose").checked ? "1" : null);
  set("lib", $<HTMLInputElement>("#libration").checked ? "1" : null);
  set("survives", $<HTMLInputElement>("#survives").checked ? "1" : null);
  return u;
}
let urlTimer = 0;
function writeUrl(): void {
  if (!overtureDone) return;                                          // nothing is written until the linked state has been read
  clearTimeout(urlTimer);
  urlTimer = window.setTimeout(() => history.replaceState(null, "", stateUrl()), 300);
}
/** Apply a linked state after the overture; true if the address carried one. */
function readUrl(): boolean {
  const q = new URLSearchParams(location.search);
  const keys = ["epoch", "years", "view", "inside", "apart", "sky", "expose", "lib", "survives"];
  if (!keys.some((k) => q.has(k))) return false;
  const ep = q.get("epoch");
  if (ep && EPOCHS.some((e) => e.id === ep)) { $<HTMLSelectElement>("#epoch").value = ep; $<HTMLSelectElement>("#epoch").dispatchEvent(new Event("change")); }
  $<HTMLInputElement>("#libration").checked = q.get("lib") === "1";
  const y = parseFloat(q.get("years") ?? "");
  if (Number.isFinite(y)) setYears(y, true);
  $<HTMLInputElement>("#xray").checked = q.get("inside") === "1" || q.get("view") === "pinslot";      // behind the plates there is nothing else to see
  $<HTMLInputElement>("#apart").checked = q.get("apart") === "1";
  applyVisibility();
  const v = q.get("view");
  if (v && v in PLATES) viewer.view(v);
  if (q.get("sky") === "1") setSky(true);
  if (q.get("expose") === "1") { $<HTMLInputElement>("#expose").checked = true; cosmos.setExposure(true); }
  if (q.get("survives") === "1") setSurvives(true);
  update(true);                                                      // the column follows even when the link sets no years (lib=1 at the epoch)
  caption();                                                          // a linked state has to say what it is
  return true;
}
$("#begin-btn").addEventListener("click", () => { $("#begin").hidden = true; onboarding.start(); });
$("#begin-skip").addEventListener("click", () => {
  $("#begin").hidden = true;
  try { localStorage.setItem("am_onboarded", "1"); } catch { /* ignore */ }
  setPlaying(true, 0.0821918);
});
loadCanon().then((c) => { canon = c; update(); refreshAnalytics(); });
(window as unknown as { __viewer: Viewer }).__viewer = viewer;

// ---- the sky it tracks: the small diagram in the column and the same thing over the stage
const cosmos = new Cosmos([$<HTMLCanvasElement>("#cosmos"), $<HTMLCanvasElement>("#cosmos-stage")]);
(window as unknown as { __cosmos: Cosmos }).__cosmos = cosmos;      // alongside __viewer, for timing the sky from the console
// and the few controls a script needs to film the exhibit deterministically (the project page's clips):
// the crank stopped, the date stepped by hand, the walkthrough opened at a given leaf
(window as unknown as { __app: object }).__app = {
  setPlaying: (on: boolean, spd?: number) => setPlaying(on, spd),
  setYears: (y: number) => setYears(y, true),
  get years() { return years; },
  get playing() { return playing; },
  onboarding: () => onboarding,
  setSky: (on: boolean) => setSky(on),
};
const retro = $<HTMLCanvasElement>("#retro");

function buildLegend(): void {
  $("#cosmos-legend").replaceChildren(...cosmos.list.map((b) => {
    const btn = document.createElement("button");
    const dot = document.createElement("i"); dot.style.background = b.colour;
    btn.append(dot, b.label);
    btn.addEventListener("pointerenter", () => cosmos.hover(b.id));
    btn.addEventListener("pointerleave", () => cosmos.hover(null));
    btn.addEventListener("focus", () => cosmos.hover(b.id));          // the keyboard lights a body as the pointer does
    btn.addEventListener("blur", () => cosmos.hover(null));
    return btn;
  }));
}
buildLegend();

// ---- two versions of the exhibit: the vitrine (default) and the manuscript, both always kept
function currentTheme(): Theme { return document.documentElement.dataset.theme === "manuscript" ? "manuscript" : "vitrine"; }
function applyTheme(t: Theme, persist = true): void {
  if (t === "manuscript") document.documentElement.dataset.theme = "manuscript";
  else delete document.documentElement.dataset.theme;
  // the browser chrome follows the version: parchment by day, lamp-black at night
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) themeColor.content = t === "manuscript" ? "#efe6d3" : "#17120e";
  document.querySelectorAll<HTMLButtonElement>(".theme-switch [data-set-theme]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setTheme === t)));
  viewer.setTheme(t);
  cosmos.setTheme(t);
  buildLegend();
  if (persist) {
    try { localStorage.setItem("am_theme", t); } catch { /* ignore */ }
    const url = new URL(location.href);
    if (t === "manuscript") url.searchParams.set("theme", "manuscript"); else url.searchParams.delete("theme");
    history.replaceState(null, "", url);
  }
  if (viewer.graph) { refreshAnalytics(); update(true); }
}
document.querySelectorAll<HTMLButtonElement>(".theme-switch [data-set-theme]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.setTheme as Theme)));
applyTheme(currentTheme(), false);
const stageEl = $(".stage");
function setSky(on: boolean): void {
  stageEl.classList.toggle("sky", on);
  $("#sky-btn").setAttribute("aria-pressed", String(on));
  if (on) document.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((x) => x.setAttribute("aria-pressed", "false"));
  caption();
  writeUrl();
}

/**
 * The manuscript's plate caption under the stage: which plate this is, how the machine is
 * seen, and the date its pointers are set to. Hidden by CSS in the vitrine.
 */
const PLATES: Record<string, [string, string]> = {
  "front": ["I", "seen from the front"],
  "front-close": ["I", "seen from the front, close to the dial"],
  "back": ["II", "seen from the back"],
  "back-upper": ["II", "seen from the back, close to the Metonic spiral"],
  "back-lower": ["II", "seen from the back, close to the Saros spiral"],
  "iso": ["III", "seen three-quarter on"],
  "crank": ["IV", "seen from the right, where the crank is"],
  "pinslot": ["VI", "opened at the pin and slot"],
  "top": ["VII", "seen from above"],
};
function caption(): void {
  if (currentTheme() !== "manuscript") return;
  const el = $("#plate-caption");
  const date = formatJd(epoch.jdn + years * MACHINE_YEAR);
  const no = (n: string) => `<span class="plate-no">Plate ${n}</span>`;
  if (stageEl.classList.contains("sky")) {
    const held = $<HTMLInputElement>("#expose").checked ? ", the trails held open" : "";
    el.innerHTML = `${no("V")}The sky it tracks, Earth at the centre and each body on its epicycle${held}, set to ${date}`;
    return;
  }
  if (viewer.fragmentShown) {
    el.innerHTML = `${no("VIII")}${viewer.fragmentAlpha >= 0.98 ? "Fragment A, the largest piece the divers brought up, from the CT scan of the original" : "Fragment A from the CT scan, laid over the reconstruction, whose main wheel is turned to where it was found"}`;
    return;
  }
  const v = PLATES[viewer.currentView];
  const ids = viewer.isolatedTrain;
  const train = ids.length ? TRAINS.find((t) => t.gears.length === ids.length && t.gears.every((x, i) => x === ids[i])) : undefined;
  const apart = $<HTMLInputElement>("#apart").checked;
  const state = $<HTMLInputElement>("#survives").checked ? ", only the thirty gears that survive" : apart ? ", taken apart" : train ? `, the ${train.name} train alone` : $<HTMLInputElement>("#xray").checked && viewer.currentView !== "pinslot" ? ", opened" : "";
  el.innerHTML = `${v ? no(v[0]) : ""}The mechanism ${v ? v[1] : "as you have turned it"}${state}, set to ${date}`;
}
$("#sky-btn").addEventListener("click", () => setSky(!stageEl.classList.contains("sky")));
// the long exposure: the trails keep everything instead of the last span, so each body draws the
// whole figure it makes. Opening or closing it starts the trails again from where the machine is.
$("#expose").addEventListener("change", (e) => {
  cosmos.setExposure((e.target as HTMLInputElement).checked);
  caption();
  writeUrl();
});
// the sky's libration on the Moon face: the machine's light, the real Moon's rocking
$("#libration").addEventListener("change", () => { update(true); writeUrl(); });

// ---- sounds (crank loop, eclipse chime)
const tour = new Tour();
tour.load();
$("#sfx").addEventListener("change", (e) => tour.setSfx((e.target as HTMLInputElement).checked));
let lastSarosCell = -1;

// ---- the exhibit as it stands when a visitor walks up: the whole machine, closed, on the room's light
function resetExhibit(): void {
  viewer.setMood("room");
  viewer.isolate([]);
  showFragment(0);
  setSky(false);
  setSurvives(false);
  $<HTMLInputElement>("#xray").checked = false;
  $<HTMLInputElement>("#apart").checked = false;
  $<HTMLInputElement>("#expose").checked = false;
  cosmos.setExposure(false);
  applyVisibility();
  setPlaying(false, 1);
  viewer.view("iso");
}

// ---- onboarding walkthrough
let focused: HTMLElement | null = null;
function setPlaying(on: boolean, spd?: number): void {
  playing = on;
  if (spd !== undefined) { speed = spd; $<HTMLSelectElement>("#speed").value = String(spd); }
  $("#play").textContent = playing ? "Stop the crank" : "Turn the crank";
  $("#play").setAttribute("aria-pressed", String(playing));
  last = performance.now();
  if (!playing) update(true);
}
/** This Saros cell's full moon and new moon (machine time): 17 and 36 of its 38 EYu (Freeth 2014). */
function cellMoons(s: MechanismState): [number, number] {
  const SYN = MACHINE_YEAR / (235 / 19);
  const fm = s.jd + (CELL_FULL_MOON - (s.sarosMonthsElapsed % 1)) * SYN;
  return [fm, fm + (19 / 38) * SYN];
}
/** True when the glyph in this Saros cell lands on a real eclipse in NASA's canon (penumbral-only does not count). */
function glyphHit(s: MechanismState): boolean {
  const g = GLYPHS.get(s.sarosCell);
  if (!g || !canon) return false;
  const [fmJd, nmJd] = cellMoons(s);
  const lun = g.lunar && eclipsesBetween(canon.lunar, fmJd - 1.6, fmJd + 1.6).some((r) => r.type[0] !== "N");
  const sol = g.solar && eclipsesBetween(canon.solar, nmJd - 1.6, nmJd + 1.6).length > 0;
  return !!(lun || sol);
}
const onboarding = new Onboarding({
  view: (v) => viewer.view(v),
  setYears,
  play: setPlaying,
  xray: (on) => { $<HTMLInputElement>("#xray").checked = on; applyVisibility(); },
  isolate: (ids) => viewer.isolate(ids),
  survives: (on) => setSurvives(on),
  focus: (sel) => {
    focused?.classList.remove("focus");
    focused = null;
    const el = sel ? document.querySelector<HTMLElement>(sel) : null;
    if (el) {
      const panel = el.closest(".panel") as HTMLElement | null;
      panel?.querySelectorAll("details").forEach((d) => { d.open = true; });
      focused = panel ?? el;
      focused.classList.add("focus");
      el.scrollIntoView({ behavior: REDUCE_MOTION.matches ? "auto" : "smooth", block: el === panel ? "start" : "center" });     // a row to the centre; a whole panel (the Sky) from its top, diagram and strip together
    }
  },
  jumpNextLunarEclipse: () => {
    if (!canon) return;
    const r = nextEclipse(canon.lunar, epoch.jdn + years * MACHINE_YEAR + 0.5);
    if (r) setYears((r.jd - epoch.jdn) / MACHINE_YEAR);
  },
  setEpoch: (id) => { $<HTMLSelectElement>("#epoch").value = id; $<HTMLSelectElement>("#epoch").dispatchEvent(new Event("change")); },
  fragment: showFragment,
  sky: setSky,
  mood: (m) => viewer.setMood(m),
  reset: resetExhibit,
});
addEventListener("keydown", (e) => {                                   // space turns the crank, unless a field has focus
  const t = e.target as HTMLElement | null;
  if (e.key !== " " || (t && /^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY|A)$/.test(t.tagName))) return;
  e.preventDefault();
  setPlaying(!playing);
});
onboarding.load();
// the walkthrough over (finished or closed), the visitor gets the whole machine back, closed and turning,
// rather than whatever the last leaf left (a train alone, the plates lifted): folding the card keeps the scene
onboarding.onLayout = (px) => { viewer.setFrameShift(px); stageEl.style.setProperty("--tour-shift", `${px}px`); };
onboarding.onDone = () => {
  resetExhibit();
  if (!REDUCE_MOTION.matches) setPlaying(true, 0.0821918);
};
viewer.holdOrbit = () => onboarding.active;                    // closing keeps the scene, but the room lights come back up
$("#tour-btn").addEventListener("click", () => onboarding.start());
// the address for the state on screen, put on the clipboard so a visitor can send what they have set up
const shareBtn = $<HTMLButtonElement>("#share-btn");
let shareTimer = 0;
// on a phone or tablet the device's own share sheet (Messages, Facebook, WhatsApp...); on a desktop,
// where that sheet is an odd little window, the link goes on the clipboard as before
const shareSheet = (): boolean => typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
shareBtn.addEventListener("click", async () => {
  const url = stateUrl(true).toString();
  if (shareSheet()) {
    try {
      await navigator.share({ title: "Antikythera Cosmos", text: `The Antikythera mechanism, set to ${$("#date-main").textContent}`, url });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;           // the visitor closed the sheet: nothing more to do
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    clearTimeout(shareTimer);
    shareBtn.textContent = "link copied";
    shareTimer = window.setTimeout(() => { shareBtn.textContent = "Share"; }, 1600);
  } catch {
    window.prompt("copy this link", url);                             // no clipboard: the link is still there to be taken
  }
});
let chart: Chart | undefined;
/**
 * The accuracy panel: 80 years sampled daily and three Saros audited against the canon take the
 * main thread for a second or more on a phone, and Chart.js is a third of the bundle, so none of it
 * is done until a visitor opens the panel (or the walkthrough opens it for them). After that it
 * follows the epoch as before.
 */
const accuracyPanel = $<HTMLCanvasElement>("#chart-moon").closest("details") as HTMLDetailsElement;
accuracyPanel.addEventListener("toggle", () => { if (accuracyPanel.open) refreshAnalytics(); });
let bands: { epochJdn: number; data: ErrorBands } | null = null;
const idle = (fn: () => void): void => {
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 1000 }); else setTimeout(fn, 50);
};
let audited = -1;                                                     // the epoch the audit rows were last written for
function refreshAnalytics(): void {
  if (!accuracyPanel.open) return;
  const cv = $<HTMLCanvasElement>("#chart-moon");
  const draw = () => {
    if (!bands || bands.epochJdn !== epoch.jdn) return;
    const data = bands.data;
    import("./ui/chart").then(({ drawErrorChart }) => { chart = drawErrorChart(cv, data, chart); });
  };
  if (bands?.epochJdn === epoch.jdn) draw();
  else { const jdn = epoch.jdn; idle(() => { if (bands?.epochJdn !== jdn) bands = { epochJdn: jdn, data: errorBands(jdn, mechCalibration(), -40, 40) }; draw(); }); }
  if (!canon || audited === epoch.jdn) return;
  audited = epoch.jdn;
  const a = auditSaros(epoch.jdn, calib.sarosMonth0, canon, 669);
  setDl($("#audit-dl"), [
    ["months audited", `${a.months} (3 Saros, 54 yr)`],
    ["lunar glyphs", `${a.lunar.predicted} predicted`],
    ["  hits", `${a.lunar.hits} (+${a.lunar.penumbralOnly} penumbral only)`],
    ["  false alarms", `${a.lunar.falseAlarms}`],
    ["  missed", `${a.lunar.missed}`],
    ["solar glyphs", `${a.solar.predicted} predicted`],
    ["  hits", `${a.solar.hits} (somewhere on Earth)`],
    ["  false alarms", `${a.solar.falseAlarms}`],
    ["  missed", `${a.solar.missed}`],
  ]);
}

const yearsInput = $<HTMLInputElement>("#years");
const yearsVal = $("#years-val");
const hover = $("#hover");

const fmt = (x: number, digits = 2) => x.toFixed(digits);
const signed = (x: number, digits = 2) => `${x >= 0 ? "+" : ""}${x.toFixed(digits)}`;
function wrap180(d: number): number { return ((d + 180) % 360 + 360) % 360 - 180; }

/** Glosses for the terms a museum label would footnote (shown on hover). */
const GLOSS: Record<string, string> = {
  "Saros": "the Saros: 223 lunar months (18 years 11 days), after which eclipses repeat; the lower back spiral counts them",
  "Exeligmos": "three Saros cycles (54 years); the small dial adds 0, 8 or 16 hours to the glyph's eclipse time",
  "Metonic": "the Metonic cycle: 235 lunar months equal 19 solar years; the upper back spiral counts them",
  "Callippic": "a conjectural dial (no trace of it survives) for the Callippic period: four Metonic cycles less one day, 76 years",
  "Games": "the four-year round of the games (Isthmia, Olympia, Nemea, Pythia, with the lesser Naa and Halieia)",
  "Dragon hand": "the pointer that tracks the Moon's nodes, where eclipses can happen (18.6-year cycle; reconstructed, nothing of it survives)",
  "Egyptian date": "the Egyptian calendar on the front ring, 365 days as the 2021 model has it: 12 months of 30 and 5 extra (a count of the holes under the ring has been read as 354, a lunar year; that reading is disputed)",
  "Sun": "the true-Sun pointer with its golden ball, which reads the zodiac and the parapegma letters; its pin and follower add the yearly wobble",
  "mean (date)": "the Sun's average place, which the date pointer carries round the Egyptian calendar",
  "anomaly": "the pin-and-slot correction: how far the Moon's pointer stands ahead of the Moon's average place, or behind it, at most about 6.5 degrees",
  "Julian Day": "the astronomers' day count, one number for any date, so that BC dates need no calendar arithmetic",
  "Phase": "how much of the Moon's face is lit, shown by the half-dark ball on the front dial",
  "parapegma": "the star calendar on the plates above and below the dial: risings and settings of stars, each keyed by a letter to a degree of the zodiac (Bitsakis and Jones 2016)",
};

function setDl(el: HTMLElement, rows: [string, string][]): void {
  el.replaceChildren(...rows.flatMap(([k, v]) => {
    const dt = document.createElement("dt");
    if (k.startsWith("  ")) { dt.className = "sub"; k = k.trimStart(); }
    dt.textContent = k;
    if (GLOSS[k]) dt.title = GLOSS[k];
    const dd = document.createElement("dd"); dd.textContent = v;
    return [dt, dd];
  }));
}

function mechCalibration(): Partial<Calibration> {
  return {
    sunLon0: calib.sunLon0, moonLon0: calib.moonLon0,
    apogee0: calib.apogee0,             // where the pin's phase puts the apogee (astro/phases.ts)
    node0: calib.node0, egyptianDay0: calib.egyptianDay0,
    metonicMonth0: calib.metonicMonth0, metonicYearOffset: calib.metonicYear0 - 1,
    callippicOffset: calib.callippicYears0, sarosMonth0: calib.sarosMonth0,
    exeligmos0: calib.exeligmos0, gamesYear0: calib.gamesYear0,
  };
}

function setYears(y: number, force = false): void {
  years = Math.max(-300, Math.min(2400, y));
  yearsInput.value = String(years);
  update(force);
}

function eclipsePanel(s: MechanismState): void {
  const el = $("#eclipse");
  const g = GLYPHS.get(s.sarosCell);
  const parts: string[] = [];
  const [fmJd, nmJd] = cellMoons(s);
  const mech = g
    ? `${g.lunar ? "Σ: a possible lunar eclipse" : ""}${g.lunar && g.solar ? "<br/>" : ""}${g.solar ? "Η: a possible solar eclipse" : ""}`
    : "no glyph: no eclipse expected this month";
  parts.push(`<div class="ecl-row"><span class="k">Saros cell ${s.sarosCell}</span><span class="v ${g ? "mech" : "quiet"}">${mech}</span></div>`);
  if (g) {
    const obs = OBSERVED_HOURS[s.sarosCell];
    const hrs: string[] = [];
    // the glyphs keep time on a 12-hour scale, the day's hours from dawn and the night's from dusk (stored here 1..24 from dawn)
    const hour = (h?: number) => (h == null ? "hour not preserved" : `hour ${h > 12 ? h - 12 : h} of the ${h > 12 ? "night" : "day"}, plus ${s.exeligmosHours} from the Exeligmos dial`);
    if (g.lunar) hrs.push(`Σ ${hour(obs?.lunar)}`);
    if (g.solar) hrs.push(`Η ${hour(obs?.solar)}`);
    parts.push(`<div class="ecl-row"><span class="k">the glyph reads</span><span class="v">${hrs.join("<br/>")}</span></div>`);
  }
  if (canon) {
    const lun = eclipsesBetween(canon.lunar, fmJd - 1.6, fmJd + 1.6);
    const sol = eclipsesBetween(canon.solar, nmJd - 1.6, nmJd + 1.6);
    const truthL = lun.length ? lun.map((r) => `${describeType(r, true)}, ${formatJd(r.jd, true)}`).join("; ") : "none";
    const truthS = sol.length ? sol.map((r) => `${describeType(r, false)}, ${formatJd(r.jd, true)}`).join("; ") : "none";
    const verdict = (pred: boolean, real: EclipseRow[], lunar: boolean): [string, string] => {
      const realNonPen = real.filter((r) => !(lunar && r.type[0] === "N"));
      if (pred && realNonPen.length) return ["a hit", "verdict-hit"];
      if (pred && !realNonPen.length) return [real.length ? "penumbral only" : "a false alarm", "verdict-miss"];
      if (!pred && realNonPen.length) return ["missed", "verdict-miss"];
      return ["quiet, correctly", "quiet"];
    };
    const [vl, cl] = verdict(!!g?.lunar, lun, true);
    const [vs, cs] = verdict(!!g?.solar, sol, false);
    parts.push(`<div class="ecl-row"><span class="k">NASA, this month</span><span class="v two">lunar: ${truthL}<br/>solar: ${truthS}</span></div>`);
    parts.push(`<div class="ecl-row"><span class="k">verdict</span><span class="v"><span class="${cl}">lunar ${vl}</span> · <span class="${cs}">solar ${vs}</span></span></div>`);
    const nl = nextEclipse(canon.lunar, s.jd), ns = nextEclipse(canon.solar, s.jd);
    parts.push(`<div class="ecl-row"><span class="k">next, per NASA</span><span class="v two">${nl ? `lunar, ${describeType(nl, true)}, ${formatJd(nl.jd, true)}` : ""}<br/>${ns ? `solar, ${describeType(ns, false)}, ${formatJd(ns.jd, true)}` : ""}</span></div>`);
  } else {
    parts.push(`<div class="ecl-row"><span class="k"></span><span class="v quiet">loading NASA's eclipse canon…</span></div>`);
  }
  el.innerHTML = parts.join("");
}

const PLANET_DRIVERS: [string, string, string][] = [
  ["Mercury", "mercury", "mercury_ptr"], ["Venus", "venus", "venus_ptr"],
  ["Mars", "mars", "ma80b"], ["Jupiter", "jupiter", "ju65b"], ["Saturn", "saturn", "sa86b"],
];
function planetRows(): [string, string][] {
  const g = viewer.graph;
  if (!g) return [];
  return PLANET_DRIVERS.map(([label, display, driver]) => [label, `${fmt(g.reading(display, driver), 1)}°`]);
}

let lastDom = 0;
function update(force = false): void {
  const s: MechanismState = mechanismState(years, epoch.jdn, mechCalibration());
  viewer.setYears(years);
  cosmos.tick(years, s.jd, playing || viewer.cranking);          // the crank turning is not a jump, however fast
  const now = performance.now();
  if (playing && !force && now - lastDom < 250) return;     // the column updates four times a second while the crank runs
  lastDom = now;
  $("#date-main").textContent = formatJd(s.jd);
  $("#date-sub").textContent = `${years >= 0 ? "" : "−"}${Math.abs(years).toFixed(2)} years since the epoch`;
  caption();
  yearsVal.textContent = years.toFixed(4);
  const trueSun = viewer.graph ? viewer.graph.reading("true_sun") : s.sunMean;   // the pointer that reads the zodiac and the parapegma
  const zod = zodiacAt(trueSun);
  const pp = parapegmaAt(trueSun);
  const ppRow = pp.ahead === 0
    ? `${pp.letter} · ${pp.event}${pp.status === "restored" || pp.status === "figure" ? " (restored)" : ""}${pp.nameRestored ? " (name restored)" : ""}`
    : `${pp.letter} in ${pp.ahead.toFixed(1)}°: ${pp.event}`;
  setDl($("#front-dl"), [
    ["Sun", `${fmt(trueSun, 1)}° · ${zod.sign.split(" ")[0]} ${fmt(zod.deg, 1)}°`],
    ["  mean (date)", `${fmt(s.sunMean, 1)}°`],
    ["Moon", `${fmt(s.moon, 1)}°`],
    ["  anomaly", `${signed(s.moonAnomaly)}°`],
    ["Dragon hand", `${fmt(s.nodes, 1)}° (asc. node)`],
    ["Egyptian date", `${s.egyptianMonth} ${s.egyptianDayOfMonth}`],
    ["parapegma", ppRow],
    ...planetRows(),
  ]);
  const pdt = [...$("#front-dl").querySelectorAll("dt")].find((x) => x.textContent === "parapegma");
  pdt?.nextElementSibling?.classList.toggle("on-letter", pp.ahead === 0);   // the row lights while the pointer is on a letter
  // libration is the sky's: the machine's phase ball has one face, so it is only drawn when asked for
  let lib: { lon: number; lat: number } | null = null;
  if ($<HTMLInputElement>("#libration").checked) { try { lib = moonLibration(s.jd); } catch { lib = null; } }
  setDl($("#moon-dl"), [
    ["Phase", s.phaseName],
    ["Elongation", `${fmt(s.elongation, 1)}°`],
    ["Illuminated", `${fmt(s.illuminated * 100, 0)} %`],
    ["Age", `${fmt(s.moonAgeDays, 1)} d`],
    ...(lib ? [["Libration", `${fmt(Math.abs(lib.lon), 1)}°${lib.lon >= 0 ? "E" : "W"}\u00a0· ${fmt(Math.abs(lib.lat), 1)}°${lib.lat >= 0 ? "N" : "S"}`] as [string, string]] : []),
  ]);
  setDl($("#back-dl"), [
    ["Metonic", `cell ${s.metonicCell} / 235 · turn ${s.metonicTurn + 1}`],
    ["  month", s.metonicMonthName],
    ["  year", `${s.metonicYear} of 19`],
    ["Callippic", `quarter ${s.callippicQuarter + 1} of 4`],
    ["Games", `year ${s.gamesYear}: ${s.gamesNames.join(" · ")}`],
    ["Saros", `cell ${s.sarosCell} / 223 · turn ${s.sarosTurn + 1}`],
    ["Exeligmos", `+${s.exeligmosHours} h`],
  ]);
  try {
    const sky = skyState(s.jd);
    setDl($("#sky-dl"), [
      ["Julian Day", s.jd.toFixed(2)],
      ["Sun true", `${fmt(sky.sunLon, 2)}° · Δ ${signed(wrap180(trueSun - sky.sunLon))}°`],
      ["Moon true", `${fmt(sky.moonLon, 2)}° · Δ ${signed(wrap180(s.moon - sky.moonLon))}°`],
      ["Moon mean-only", `Δ ${signed(wrap180(s.moonMean - sky.moonLon))}°`],
      ["Phase true", `${fmt(sky.elongation, 1)}° · Δ ${signed(wrap180(s.elongation - sky.elongation), 1)}°`],
      ["Illuminated", `${fmt(sky.illuminated * 100, 0)} %`],
    ]);
  } catch (e) {
    setDl($("#sky-dl"), [["ephemeris", String(e)]]);
  }
  drawMoon($<HTMLCanvasElement>("#moon"), s.elongation, currentTheme() === "manuscript", lib?.lon ?? 0, lib?.lat ?? 0);
  eclipsePanel(s);
  if (s.sarosCell !== lastSarosCell) {
    // a glyph has come round: the chime, and when NASA agrees the room dims for a breath (not at the speeds where months fly past)
    if (lastSarosCell >= 0 && GLYPHS.has(s.sarosCell) && (!playing || speed <= 0.1)) {
      tour.chime();
      if (glyphHit(s)) viewer.eclipseBeat();
    }
    lastSarosCell = s.sarosCell;
  }
  if (!playing) writeUrl();
}

function applyVisibility(): void {
  const g = viewer.graph;
  if (!g) return;
  const apart = $<HTMLInputElement>("#apart").checked;
  // wheels shown alone (a train, or only what survives) need the case open too, or unticking "taken apart"
  // under them would close it over the very wheels on show
  const inside = $<HTMLInputElement>("#xray").checked || viewer.fragmentShown || apart || viewer.isolatedTrain.length > 0;
  const caseBox = $<HTMLInputElement>("#case");
  viewer.setCase(caseBox.checked);
  viewer.setApart(apart);
  viewer.setInside(inside);
  caseBox.disabled = inside;                                          // the case is already off the plinth
  viewer.setAOStrength(inside ? 0.45 : 0.9);
  caption();
  writeUrl();
}

yearsInput.addEventListener("input", () => setYears(parseFloat(yearsInput.value), true));
$("#play").addEventListener("click", () => setPlaying(!playing));
$<HTMLSelectElement>("#speed").addEventListener("change", (e) => { speed = parseFloat((e.target as HTMLSelectElement).value); });
$<HTMLSelectElement>("#epoch").addEventListener("change", (e) => {
  epoch = EPOCHS.find((x) => x.id === (e.target as HTMLSelectElement).value) ?? EPOCHS[0];
  calib = calibrate(epoch.jdn);
  $("#epoch-note").hidden = epoch === EPOCHS[0];
  viewer.graph?.setCalibration(calib.pointers);
  fitPhases();
  setYears(0);
  refreshAnalytics();
});

/** Turn each anomaly device's pin to the phase the sky had at the epoch; report how well the machine then tracks. */
let phaseReport: PhaseFit[] = [];
function fitPhases(): void {
  const g = viewer.graph;
  if (!g) return;
  const t0 = performance.now();
  phaseReport = fitDevicePhases(g, epoch.jdn, calib);
  console.info(`[antikythera] device phases fitted in ${(performance.now() - t0).toFixed(0)} ms: ` +
    phaseReport.map((r) => `${r.display} ${r.phaseDeg.toFixed(1)}° (rms ${r.rmsDeg.toFixed(1)}°, worst ${r.worstDeg.toFixed(1)}°)`).join("; "));
  (window as unknown as { __phases: PhaseFit[] }).__phases = phaseReport;
  const label: Record<string, string> = { moon: "Moon", true_sun: "true Sun", mercury: "Mercury", venus: "Venus", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn" };
  setDl($("#phase-dl"), phaseReport.map((r) => [label[r.display] ?? r.display, `rms ${r.rmsDeg.toFixed(1)}° · worst ${r.worstDeg.toFixed(1)}°`]));
}
$("#epoch-btn").addEventListener("click", () => setYears(0));
$("#xray").addEventListener("change", applyVisibility);
/** The CT scan of Fragment A over the reconstruction; the slider in the Exhibit menu follows. */
let fragmentWanted = 0;
function showFragment(a: number): void {
  fragmentWanted = a;
  $<HTMLInputElement>("#fragment").value = String(Math.round(a * 100));
  if (a <= 0) { viewer.setFragmentOpacity(0); applyVisibility(); return; }
  // on a slow line the scan can arrive after the walkthrough has moved on, so it takes the opacity
  // asked for last, not the one that started the download (which once laid it over the front dial)
  viewer.loadFragment("./models/fragment_a.glb?v=a7c56ce6").then(() => { viewer.setFragmentOpacity(fragmentWanted); applyVisibility(); });
}
$<HTMLInputElement>("#fragment").addEventListener("input", (e) => showFragment(parseInt((e.target as HTMLInputElement).value, 10) / 100));
$("#case").addEventListener("change", applyVisibility);
// only what survives: the thirty gears found in the fragments, the reconstructed thirty-nine as ghosts, and
// with them the supports nobody has found (the pillars, the Main Plate and some of the arbors were).
// The same array goes to isolate each time, so onIsolate can tell this set from a train a visitor clicked.
let surviving: string[] = [];
function setSurvives(on: boolean): void {
  const g = viewer.graph;
  if (!g) return;
  if (!surviving.length) surviving = [...g.nodes.values()].filter((n) => n.status === "surviving").map((n) => n.id);
  const shown = viewer.isolatedTrain === surviving;
  if (on !== shown) viewer.isolate(on ? surviving : [], on);
  $<HTMLInputElement>("#survives").checked = on;
  caption();
  writeUrl();
}
viewer.onIsolate = (ids) => { $<HTMLInputElement>("#survives").checked = ids.length > 0 && ids === surviving; };
$<HTMLInputElement>("#survives").addEventListener("change", (e) => setSurvives((e.target as HTMLInputElement).checked));
$("#apart").addEventListener("change", applyVisibility);
// the stage as a picture: the Sky view is its own 2-D canvas, already drawn at the screen's resolution;
// the machine is drawn again larger than the screen (the pixel ratio raised to at most 3)
const saveBtn = $<HTMLButtonElement>("#save-view");
let saveFailedTimer = 0;
saveBtn.addEventListener("click", async () => {
  if (saveBtn.disabled) return;
  clearTimeout(saveFailedTimer);
  saveBtn.disabled = true;
  saveBtn.textContent = "saving";
  const sky = stageEl.classList.contains("sky");
  try {
    const blob = sky ? await canvasToBlob($<HTMLCanvasElement>("#cosmos-stage")) : await viewer.snapshot();
    const view = sky ? "sky" : viewer.fragmentShown && viewer.fragmentAlpha >= 0.98 ? "fragment-a" : viewer.currentView;
    downloadBlob(blob, snapshotName(view, formatJd(epoch.jdn + years * MACHINE_YEAR)));
    saveBtn.textContent = "save this view";
  } catch {
    saveBtn.textContent = "could not save";
    saveFailedTimer = window.setTimeout(() => { saveBtn.textContent = "save this view"; }, 2000);
  } finally {
    saveBtn.disabled = false;
  }
});
document.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((b) =>
  b.addEventListener("click", () => { setSky(false); viewer.view(b.dataset.view as string); }),
);
viewer.onCrank = (dy) => {                                            // winding by hand stops the motor
  if (playing) setPlaying(false);
  setYears(years + dy, true);
};
viewer.onView = (name) => {
  const base = name.split("-")[0];
  document.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.view === base)));
  caption();
  writeUrl();
};
document.querySelectorAll<HTMLButtonElement>("[data-jump]").forEach((b) =>
  b.addEventListener("click", () => {
    if (!canon) return;
    const jd = epoch.jdn + years * MACHINE_YEAR;
    const [dir, kind] = (b.dataset.jump as string).split("-");
    const rows = kind === "solar" ? canon.solar : canon.lunar;
    const r = dir === "next" ? nextEclipse(rows, jd + 0.5) : prevEclipse(rows, jd - 0.5);
    if (r) setYears((r.jd - epoch.jdn) / MACHINE_YEAR);
  }),
);
$("#goto").addEventListener("click", () => {
  const y = parseInt($<HTMLInputElement>("#goto-year").value, 10);
  if (Number.isFinite(y)) setYears((civilToJdn(y, 1, 1) - epoch.jdn) / MACHINE_YEAR);
});
// the present day on the visitor's own calendar, turned into a Julian Day like every other date here
$("#today").addEventListener("click", () => {
  const now = new Date();
  const jdn = civilToJdn(now.getFullYear(), now.getMonth() + 1, now.getDate());
  setYears((jdn - epoch.jdn) / MACHINE_YEAR);
});
renderInspector($("#inspector"), null, (ids) => viewer.isolate(ids));
// clicking a gear does what choosing its train in the column does, through the row itself so the two never disagree
viewer.onSelect = (id) => {
  const t = trainFor(id);
  if (!t) return;
  const row = document.getElementById(trainRowId(t));
  if (!row) return;
  const panel = row.closest("details");
  if (panel) panel.open = true;
  row.click();
  if (row.getAttribute("aria-pressed") === "true") row.scrollIntoView({ block: "center", behavior: "smooth" });
};
canvas.addEventListener("pointerleave", () => { hover.textContent = ""; });
viewer.onHover = (id) => {
  hover.replaceChildren();
  if (!id || !viewer.graph) return;
  const n = viewer.graph.get(id);
  const el = (cls: string, text: string) => { const s = document.createElement("span"); s.className = cls; s.textContent = text; return s; };
  hover.append(el("name", NAMES[id] ?? id));
  if (n?.teeth) {
    const { rate: r, carried, fixed } = ownTurn(n);
    const turns = fixed ? "fixed" : (Math.abs(r - 1) < 1e-6 ? "turns once a year" : r > 1 ? `turns ${r.toFixed(r >= 10 ? 1 : 2)} times a year` : `one turn every ${(1 / r).toFixed(1)} years`) + (carried ? " on its own arbor" : "");
    hover.append(el("meta", `${n.teeth} teeth · ${turns}`));
  }
  if (n?.status) hover.append(el("tag", n.status));
  if (id === "a1") hover.append(el("tag", "drag the handle to wind it"));
  else {
    const ts = trainsFor(id);                                          // a shared wheel says so, and names the train the click will light
    if (ts.length > 1) hover.append(el("tag", `shared by ${ts.map((t) => t.name).join(", ")} · click for ${ts[0].name}`));
    else if (ts.length === 1) hover.append(el("tag", "click to see its train"));
  }
  hover.append(el("id", id));
};

// `?fps=1`: a small frame-time readout in the corner of the stage, for tuning
const fpsEl = new URLSearchParams(location.search).get("fps") === "1" ? Object.assign(document.createElement("div"), { className: "fps" }) : null;
if (fpsEl) $(".stage").append(fpsEl);
function loop(now: number): void {
  if (playing) {
    setYears(years + ((now - last) / 1000) * speed);
  }
  tour.crankRunning(playing || viewer.cranking);
  last = now;
  viewer.render();
  cosmos.draw();
  cosmos.drawStrip(retro);
  if (fpsEl) { const st = viewer.stats(); fpsEl.textContent = `${st.fps.toFixed(0)} fps · ${st.medianMs.toFixed(1)} ms median · ${st.worstMs.toFixed(0)} ms worst`; }
  requestAnimationFrame(loop);
}
update();
requestAnimationFrame(loop);

// the exhibit off the network: a service worker keeps the model, the textures and the sky data, so
// a second visit, or a kiosk with nothing to dial out to, opens what it opened before. Nothing of
// it shows in the room; a browser that will not have one simply goes to the network every time.
// It is registered once the machine has assembled, not on load: filling the shelf fetches the
// model, the fragment and both rooms, and on a first visit that must not compete with the page's
// own download of the model (the one it fetches is then the browser's cached copy).
function registerWorker(): void {
  if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => { /* no worker, no harm */ });
}
