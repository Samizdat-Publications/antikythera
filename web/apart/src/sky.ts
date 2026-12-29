/**
 * The sky chart: Earth in the middle, every body where the gears put it, and a second mark where it really was.
 * The machine's position comes from the same gear graph that turns the 3D model; the real one from astronomy-engine.
 */
import { skyLongitude, skyLongitudes } from "../../src/astro/truth";
import { MACHINE_YEAR, formatJd, gregorianToJdn } from "../../src/astro/jd";
import type { Look, Stage } from "./stage";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const TAU = Math.PI * 2, DEG = Math.PI / 180;
/** The date on the visitor's own calendar, which near midnight is not the one in Greenwich. */
const today = () => { const d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
interface Body { id: string; name: string; display: string; device: string; R: number; span: number; n: number; colour: string }
const BODIES: Body[] = [
  { id: "moon", name: "Moon", display: "moon", device: "k2", R: 0.15, span: 0.07, n: 40, colour: "#f3efe2" },
  { id: "mercury", name: "Mercury", display: "mercury", device: "mercury_ptr", R: 0.26, span: 0.45, n: 70, colour: "#6fd6c8" },
  { id: "venus", name: "Venus", display: "venus", device: "venus_ptr", R: 0.35, span: 1.6, n: 90, colour: "#f58fc4" },
  { id: "sun", name: "Sun", display: "true_sun", device: "true_sun_ptr", R: 0.44, span: 0.8, n: 40, colour: "#ffd36b" },
  { id: "mars", name: "Mars", display: "mars", device: "ma80a", R: 0.57, span: 2.2, n: 110, colour: "#ff7a5c" },
  { id: "jupiter", name: "Jupiter", display: "jupiter", device: "ju65a", R: 0.72, span: 1.5, n: 80, colour: "#dcd3f2" },
  { id: "saturn", name: "Saturn", display: "saturn", device: "sa86a", R: 0.87, span: 1.8, n: 80, colour: "#a9b0c9" },
];
const SIGNS = ["Ram", "Bull", "Twins", "Crab", "Lion", "Maiden", "Claws", "Scorpion", "Archer", "Goat", "Waterman", "Fishes"];
const MACHINE = "#eeb469", REAL = "#7fc4ff";

export class SkyChart {
  /** the date the visitor asked for; null while the scroll sets it */
  private set: number | null = null;
  private wind: { from: number; to: number; t: number; secs: number } | null = null;
  private body = "mars";
  private on = 0;
  private drawn = "";
  private curve: { body: string; from: number; to: number; pts: [number, number][]; worst: number } | null = null;
  private geom = new Map<string, { a: [number, number]; r: number; pin: string; k: number }>();
  /** Where each body stood at even steps of time: scrolling adds a sample now and then instead of working the whole trail out again. */
  private past = new Map<string, Map<number, { lon: number; rho: number }>>();
  private rows = new Map<string, HTMLTableRowElement>();
  private range = $<HTMLInputElement>("#year");

  constructor(private stage: Stage, private epoch: number, private touch: () => void) {
    this.range.addEventListener("change", () => this.reach(Number(this.range.value)));
    this.range.addEventListener("input", () => { this.wind = null; this.set = Number(this.range.value); this.touch(); });
    for (const b of document.querySelectorAll<HTMLButtonElement>("[data-year]")) b.addEventListener("click", () => this.go(b.dataset.year === "today" ? this.yearsOf(today()) : Number(b.dataset.year)));
    const day = $<HTMLInputElement>("#birthday");
    day.addEventListener("change", () => { const d = day.valueAsDate; if (d) this.go(this.yearsOf(d)); });
    const body = $("#errors tbody");
    for (const b of BODIES) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<th scope="row"><button type="button" aria-pressed="false"><i style="background:${b.colour}"></i>${b.name}</button></th><td></td>`;
      tr.querySelector("button")!.addEventListener("click", () => { this.body = b.id; this.curve = null; this.touch(); });
      body.append(tr); this.rows.set(b.id, tr);
    }
  }
  private yearsOf(d: Date): number { return (gregorianToJdn(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) - this.epoch) / MACHINE_YEAR; }

  ready(): void {
    const g = this.stage.graph;
    for (const b of BODIES) {
      const c = (g.get(b.device)?.coupling ?? {}) as Record<string, number | string>;
      const slot = c.type === "pin_slot";
      const a: [number, number] = slot ? [Number(c.dx), Number(c.dy)] : [Number(c.cx), Number(c.cy)];
      const r = Number(slot ? c.r : c.d);
      this.geom.set(b.id, { a, r, pin: String(slot ? c.pin : c.epicycle), k: b.R / Math.max(Math.hypot(...a), r) });
    }
  }

  /** The slider covers one 76-year cycle, and as many centuries as it takes to hold a later date. */
  private reach(years: number): void { this.range.max = String(years <= 76 ? 76 : Math.ceil(years / 100) * 100); }

  /** Wind the machine to a date, quickly but visibly. */
  go(years: number): void {
    const from = this.set ?? this.stage.look?.years ?? 0;
    this.wind = { from, to: years, t: 0, secs: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.min(4.5, 1.2 + Math.log10(1 + Math.abs(years - from))) };
    this.touch();
  }
  nudge(dy: number): void { this.wind = null; this.set = Math.max(0, (this.set ?? this.stage.look?.years ?? 0) + dy); this.touch(); }

  step(dt: number): boolean {
    const w = this.wind;
    if (!w) return false;
    w.t = w.secs ? Math.min(1, w.t + dt / w.secs) : 1;
    const u = w.t < 0.5 ? 4 * w.t ** 3 : 1 - (-2 * w.t + 2) ** 3 / 2;
    this.set = w.from + (w.to - w.from) * u;
    if (w.t >= 1) this.wind = null;
    return true;
  }
  bend(l: Look, on: number): void {
    this.on = on;
    if (on < 0.02) { if (this.set !== null) $<HTMLInputElement>("#birthday").value = ""; this.set = null; this.wind = null; return; }
    if (this.set !== null) l.years += (this.set - l.years) * on;                       // leaving, the machine winds back to the story's own date
  }

  private where(b: Body): { lon: number; rho: number } {
    const g = this.stage.graph, q = this.geom.get(b.id)!, t = g.localZ(q.pin);
    return { lon: g.reading(b.display), rho: Math.hypot(q.a[0] + q.r * Math.cos(t), q.a[1] + q.r * Math.sin(t)) * q.k };
  }

  /** Forget what is on the chart, so that it is drawn again. */
  redraw(): void { this.drawn = ""; }

  draw(years: number): void {
    const c = $<HTMLCanvasElement>("#chart"), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    const same = `${years} ${this.body} ${w} ${h} ${devicePixelRatio} ${!!this.wind}`, turning = !!this.wind || (this.set !== null && this.on < 0.999);
    if (this.drawn === same) return;
    this.drawn = same;
    const g = this.stage.graph, jd = this.epoch + years * MACHINE_YEAR;
    const x = pen(c, w, h), cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 30, ink = "#e4e9f6";
    // the zodiac runs clockwise from the top, as on the dial beside it and on the bronze
    const P = (lon: number, rho: number): [number, number] => [cx + rho * R * Math.sin(lon * DEG), cy - rho * R * Math.cos(lon * DEG)];
    x.strokeStyle = ink; x.globalAlpha = 0.45; x.lineWidth = 1;
    ring(x, cx, cy, R); ring(x, cx, cy, R * 0.93);
    for (let i = 0; i < 72; i++) { const [a, b] = P(i * 5, i % 6 ? 0.965 : 0.93), [d, e] = P(i * 5, 1); x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }
    x.globalAlpha = 0.75; x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `500 ${w < 420 ? 10 : 12}px Commissioner, sans-serif`;
    SIGNS.forEach((s, i) => { const a = i * 30 + 15, [px, py] = P(a, 1 + 15 / R); x.save(); x.translate(px, py); x.rotate((Math.cos(a * DEG) < -0.05 ? a + 180 : a) * DEG); x.fillText(s, 0, 0); x.restore(); });

    const real = skyLongitudes(jd);
    const spots = BODIES.map((b) => {
      const trail: [number, number][] = [];
      if (!turning) {
        const step = b.span / b.n, last = Math.floor(years / step), kept = this.past.get(b.id) ?? new Map();
        if (kept.size > b.n * 6) kept.clear();
        this.past.set(b.id, kept);
        for (let k = last - b.n + 1; k <= last; k++) {
          let m = kept.get(k);
          if (!m) { g.setYears(k * step); m = this.where(b); kept.set(k, m); }
          trail.push(P(m.lon, m.rho));
        }
      }
      return { b, trail };
    });
    g.setYears(years);
    const names: { s: string; x: number; y: number; chosen: boolean }[] = [];
    x.globalAlpha = 1;
    x.fillStyle = "#6fb6d8"; dot(x, cx, cy, 5);
    for (const { b, trail } of spots) {
      const m = this.where(b), t = real[b.id];
      if (trail.length) trail.push(P(m.lon, m.rho));
      const err = wrap(m.lon - t), chosen = b.id === this.body;
      x.strokeStyle = b.colour;
      for (let i = 1; i < trail.length; i++) { x.globalAlpha = (chosen ? 0.95 : 0.55) * (i / trail.length) ** 1.6; x.lineWidth = chosen ? 2 : 1.3; x.beginPath(); x.moveTo(...trail[i - 1]); x.lineTo(...trail[i]); x.stroke(); }
      const [bx, by] = P(m.lon, m.rho), [tx, ty] = P(t, m.rho);
      if (chosen) {                                                  // the gap between bronze and sky, drawn as the angle it is
        x.globalAlpha = 0.16; x.fillStyle = REAL; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 0.93 * R, (m.lon - 90) * DEG, (m.lon - err - 90) * DEG, err > 0); x.closePath(); x.fill();
        x.globalAlpha = 0.9; x.lineWidth = 1.2; x.strokeStyle = MACHINE; seg(x, [cx, cy], P(m.lon, 0.93)); x.strokeStyle = REAL; seg(x, [cx, cy], P(t, 0.93));
      }
      x.globalAlpha = 1; x.lineWidth = 3; x.strokeStyle = MACHINE; seg(x, P(m.lon, 0.93), P(m.lon, 0.995)); x.strokeStyle = REAL; seg(x, P(t, 0.93), P(t, 0.995));
      x.lineWidth = 1.5; x.strokeStyle = REAL; ring(x, tx, ty, 6);
      x.fillStyle = b.colour; dot(x, bx, by, chosen ? 7 : 5.5);
      names.push({ s: b.name, x: bx, y: by, chosen });
      const row = this.rows.get(b.id)!;
      row.cells[1].textContent = `${Math.abs(err) < 0.05 ? "0.0" : (err > 0 ? "+" : "\u2212") + Math.abs(err).toFixed(1)}°`;
      row.classList.toggle("on", chosen);
      row.querySelector("button")!.setAttribute("aria-pressed", String(chosen));
    }
    // each name goes beside its dot, on the first side where it is clear of the other dots and names
    const size = w < 420 ? 11 : 13, taken = [...names.map((n) => [n.x - 7, n.y - 7, n.x + 7, n.y + 7]), [cx - 6, cy - 6, cx + 6, cy + 6]];
    x.textAlign = "left"; x.fillStyle = ink;
    for (const n of names) {
      x.font = `${n.chosen ? 700 : 500} ${size}px Commissioner, sans-serif`;
      const wide = x.measureText(n.s).width, places = [[10, -9], [-10 - wide, -9], [10, 11], [-10 - wide, 11], [12, 1], [-12 - wide, 1], [-wide / 2, -17], [-wide / 2, 18]];
      if (n.x > cx + R * 0.62) places.sort((a, b) => Number(a[0] > 0) - Number(b[0] > 0));
      const box = ([dx, dy]: number[]) => [n.x + dx, n.y + dy - size * 0.6, n.x + dx + wide, n.y + dy + size * 0.6];
      const at = places.find((q) => { const b = box(q); return !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]); }) ?? places[0];
      taken.push(box(at)); x.fillText(n.s, n.x + at[0], n.y + at[1]);
    }
    if (document.activeElement !== this.range || this.wind) { if (years > Number(this.range.max) || (!this.wind && years <= 76)) this.reach(years); this.range.value = String(years); }
    $("#year-out").textContent = years < 100 ? `${years.toFixed(1)}, ${formatJd(jd)}` : `${Math.round(years).toLocaleString("en-US")}, ${formatJd(jd)}`;
    if (!turning) this.residual(years);
  }

  /** The chosen body's error through the years around this one: the shape of what a single circle cannot do. */
  private residual(years: number): void {
    const c = $<HTMLCanvasElement>("#residual"), w = c.clientWidth, h = c.clientHeight, g = this.stage.graph;
    if (!w) return;
    const from = Math.max(0, Math.floor(years / 5) * 5 - 5), to = from + 15;
    const k = this.curve;
    if (!k || k.body !== this.body || k.from !== from) {
      const b = BODIES.find((q) => q.id === this.body)!, pts: [number, number][] = [], n = this.body === "moon" ? 1800 : 260;          // the Moon's error turns over twice a month: a point every three days
      const off = (y: number): number => { g.setYears(y); return wrap(g.reading(b.display) - skyLongitude(this.epoch + y * MACHINE_YEAR, b.id)); };
      for (let i = 0; i <= n; i++) { const y = from + (15 * i) / n; pts.push([y, off(y)]); }
      // the curve steps over the very tip of a peak, so the worst is looked for again, finely, round every peak that comes near it
      const size = pts.map((q) => Math.abs(q[1])), top = Math.max(...size);
      let worst = top;
      size.forEach((s, i) => {
        if (s < 0.85 * top || s < (size[i - 1] ?? 0) || s < (size[i + 1] ?? 0)) return;
        for (let j = -6; j <= 6; j++) { const y = pts[i][0] + (j / 6) * (15 / n); if (y >= from && y <= to) worst = Math.max(worst, Math.abs(off(y))); }
      });
      g.setYears(years);
      this.curve = { body: this.body, from, to, pts, worst };
    }
    const { pts } = this.curve!, x = pen(c, w, h), ink = "#e4e9f6";
    const top = Math.max(2, ...pts.map((q) => Math.abs(q[1]))), tick = [180, 90, 45, 30, 20, 10, 5, 2, 1].find((q) => q <= top)!;
    const X = (y: number) => 34 + ((y - from) / 15) * (w - 50), Y = (d: number) => (h - 18) / 2 - (d / top) * ((h - 18) / 2 - 8);
    x.strokeStyle = x.fillStyle = ink; x.font = "11px Commissioner, sans-serif"; x.textBaseline = "middle"; x.textAlign = "right"; x.lineWidth = 1;
    for (const d of [tick, 0, -tick]) { x.globalAlpha = d ? 0.2 : 0.5; seg(x, [34, Y(d)], [w - 16, Y(d)]); x.globalAlpha = 0.8; x.fillText(`${d > 0 ? "+" : d < 0 ? "\u2212" : ""}${Math.abs(d)}°`, 30, Y(d)); }
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    for (const y of [from, from + 5, from + 10, to]) x.fillText(String(y), X(y), h - 3);
    x.globalAlpha = 1; x.strokeStyle = MACHINE; x.lineWidth = 1.8; x.lineJoin = "round"; x.beginPath();
    pts.forEach(([y, d], i) => { const jump = i && Math.abs(d - pts[i - 1][1]) > 180; if (!i || jump) x.moveTo(X(y), Y(d)); else x.lineTo(X(y), Y(d)); });
    x.stroke();
    x.globalAlpha = 0.9; x.strokeStyle = REAL; x.lineWidth = 1.5; seg(x, [X(years), 4], [X(years), h - 18]);
    const b = BODIES.find((q) => q.id === this.body)!;
    const more = document.createElement("span");
    more.className = "more"; more.textContent = from < 150 ? WHY[this.body] : "By now the machine has had centuries for small errors to add up.";
    $("#residual-cap").replaceChildren(`${b.name}, machine minus sky, years ${from} to ${to}. Worst here: ${this.curve!.worst.toFixed(1)}°. `, more);
  }
}
const WHY: Record<string, string> = {
  moon: "The fast wobble is evection, a tug from the Sun that this gearing leaves out. The slow drift is the gearing: 254 circuits in 19 years of 365\u00bc days is a hair too slow.",
  sun: "One off-center pin does well, because Earth's orbit is nearly a circle.",
  mercury: "One circle on another cannot follow so stretched an orbit.",
  venus: "Venus has the roundest orbit of all, so a single circle on a circle nearly works.",
  mars: "Mars has a stretched orbit, and one circle on another cannot bend enough. It took Ptolemy, about three centuries later, to do better.",
  jupiter: "The slow swell is Jupiter's own stretched orbit, once round in 12 years.",
  saturn: "The slow swell is Saturn's own stretched orbit, once round in 29 years.",
};

function pen(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const d = Math.min(devicePixelRatio || 1, 2);
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext("2d")!;
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.globalAlpha = 1;
  return x;
}
const ring = (x: CanvasRenderingContext2D, a: number, b: number, r: number) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); };
const dot = (x: CanvasRenderingContext2D, a: number, b: number, r: number) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
const seg = (x: CanvasRenderingContext2D, a: [number, number], b: [number, number]) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); };
