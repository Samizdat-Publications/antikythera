/**
 * The sky the machine tracks, drawn geocentrically from the gear graph itself.
 *
 * Every planetary output of the mechanism is a pin-and-slot or a pin-follower: the
 * pointer's direction is the direction, seen from the slot axis, of a point
 *     q = a + r·u(t)       (a = fixed offset in the carrier frame, r = pin radius, t = pin angle)
 * which is exactly an epicycle on a deferent. So each body is drawn at the point q itself,
 * rotated so that its direction from Earth equals the pointer's dial reading, and scaled so
 * the larger of |a| and r is the body's deferent radius. The distance |q| and the reading
 * then come straight from the machine, and the trail a body leaves over a few years is the
 * path Ptolemy would draw: the outer planets loop backwards each time the Earth overtakes them.
 * Verdigris ticks on the zodiac ring mark the true longitudes (astronomy-engine) for comparison.
 *
 * Canvas convention: ecliptic longitude increases clockwise from +X, as on the front dial.
 */
import type { GearGraph } from "../mech/gearGraph";
import { skyLongitudes } from "../astro/truth";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

interface BodySpec {
  id: string; label: string; glyph: string; display: string; device: string;
  R: number;            // deferent radius as a fraction of the zodiac ring
  span: number;         // years of trail
  samples: number;      // trail samples across the span
  hold?: false;         // false: never held open by a long exposure (see EXPOSURE_CAP)
  colour: string;       // the stone on the front dial (vitrine)
  inkColour: string;    // the same body in the manuscript's inks
}

const BODIES: BodySpec[] = [
  { id: "moon", label: "Moon", glyph: "☾", display: "moon", device: "k2", R: 0.17, span: 0.085, samples: 60, hold: false, colour: "#e9e5d9", inkColour: "#6b655c" },
  { id: "mercury", label: "Mercury", glyph: "☿", display: "mercury", device: "mercury_ptr", R: 0.27, span: 0.5, samples: 150, colour: "#5cc9bd", inkColour: "#3e8f80" },
  { id: "venus", label: "Venus", glyph: "♀", display: "venus", device: "venus_ptr", R: 0.36, span: 1.7, samples: 190, colour: "#5d7ee6", inkColour: "#3d5aa8" },
  { id: "sun", label: "Sun", glyph: "☉", display: "true_sun", device: "true_sun_ptr", R: 0.45, span: 1.0, samples: 90, colour: "#ffcf6e", inkColour: "#b8892a" },
  { id: "mars", label: "Mars", glyph: "♂", display: "mars", device: "ma80a", R: 0.58, span: 2.3, samples: 230, colour: "#e0553a", inkColour: "#a8462c" },
  { id: "jupiter", label: "Jupiter", glyph: "♃", display: "jupiter", device: "ju65a", R: 0.74, span: 1.6, samples: 150, colour: "#efeaf8", inkColour: "#7a5a3a" },
  { id: "saturn", label: "Saturn", glyph: "♄", display: "saturn", device: "sa86a", R: 0.9, span: 1.8, samples: 150, colour: "#8d8894", inkColour: "#3a3532" },
];

/** The stones' colours by body, for the trails on the front dial: the vitrine's stone and the manuscript's ink. */
export const STONE_COLOURS: Record<string, { stone: string; ink: string }> = Object.fromEntries(BODIES.map((b) => [b.id, { stone: b.colour, ink: b.inkColour }]));

const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

interface Sample { years: number; lon: number; rho: number; ux: number; uy: number }
/** A trail sample, with the longitude's cosine and sine kept: a long exposure redraws these
 *  thousands of times a frame, and the trigonometry was most of the cost of doing it. */
function sample(years: number, lon: number, rho: number): Sample {
  const a = lon * DEG;
  return { years, lon, rho, ux: Math.cos(a), uy: Math.sin(a) };
}

class Body {
  a: [number, number];
  r: number;
  pin: string;
  scale: number;
  trail: Sample[] = [];
  /** Years between samples. Starts at the spec's own and doubles as a long exposure fills up. */
  step: number;
  lon = 0;
  trueLon = 0;
  constructor(readonly spec: BodySpec, graph: GearGraph) {
    this.step = spec.span / spec.samples;
    const n = graph.get(spec.device);
    const c = (n?.coupling ?? {}) as Record<string, number | string>;
    if (c.type === "pin_slot") { this.a = [c.dx as number, c.dy as number]; this.r = c.r as number; this.pin = c.pin as string; }
    else { this.a = [(c.cx as number) ?? 1, (c.cy as number) ?? 0]; this.r = (c.d as number) ?? 0; this.pin = (c.epicycle as string) ?? ""; }
    this.scale = spec.R / Math.max(Math.hypot(...this.a), this.r);
  }
  /**
   * The mechanism's geometry now: the pointer reading (degrees clockwise), |q| in diagram
   * units, and the two rotating vectors (offset a, pin r·u(t)) turned so that q points the
   * way the pointer does. Vectors are in the Blender frame (CCW); the canvas flips y.
   */
  measure(graph: GearGraph): { lon: number; rho: number; A: [number, number]; B: [number, number] } {
    const t = graph.localZ(this.pin);
    const bx = this.r * Math.cos(t), by = this.r * Math.sin(t);
    const qx = this.a[0] + bx, qy = this.a[1] + by;
    const lon = graph.reading(this.spec.display);
    const base = -lon * DEG - Math.atan2(qy, qx);
    const c = Math.cos(base), sn = Math.sin(base), k = this.scale;
    const rot = (x: number, y: number): [number, number] => [(x * c - y * sn) * k, (x * sn + y * c) * k];
    return { lon, rho: Math.hypot(qx, qy) * k, A: rot(this.a[0], this.a[1]), B: rot(bx, by) };
  }
  /** Throw the trail away and go back to the spec's own sampling. */
  reset(): void { this.trail = []; this.step = this.spec.span / this.spec.samples; }
}

/**
 * The long exposure. Ordinarily each body keeps only the last `span` years, which is one
 * retrograde loop for Mars and rather less for the rest: at ten years a second that is a
 * quarter of a second of wall time, so the trail is a short worm racing round the ring and
 * never becomes a shape. With the exposure open the trail keeps everything instead, and the
 * figure each body actually makes, Saturn's thirty-year rosette, Jupiter's twelve, Mars's
 * chain of loops, draws itself as the crank turns.
 *
 * Two things keep it honest. Memory is bounded: at `EXPOSURE_CAP` samples the trail is thinned
 * by half and the sampling step doubles, so the exposure runs for as long as you like at a
 * resolution that falls off slowly. And time is sampled between frames, not once a frame: at
 * ten years a second a frame is a sixth of a year, which is 240 degrees of Mercury, so drawing
 * frame to frame would join a body to itself by chords through the middle of its own circle.
 *
 * The Moon is never held open (`hold: false`). It goes round more than twelve times a year, so
 * as the thinning coarsens its step the chords cut straight across its own circle and a hundred
 * years of it is a spiked star through the middle of the diagram: an artefact of the sampling,
 * not a figure the machine makes, and it says something false about where the Moon goes. Its own
 * month-long loop is there to see at rest, which is where it means anything.
 */
const EXPOSURE_CAP = 3000;          // samples per body: about 7 ms a frame to draw both canvases
// Graph evaluations allowed in one frame's walk. A sub-step is cheap (a hundredth of a millisecond),
// and the work per year of crank is the same whatever the cap, so a generous one costs nothing in
// throughput and buys the slow frames their accuracy: at 32 a frame of ten years put Mars across the
// sky in straight lines, which is a lie about where it went.
const SUBSTEPS = 128;
// Years in one frame that the turning crank could still account for. Generous on purpose: at ten
// years a second this tolerates a machine down to half a frame a second, and a slow machine then
// gets a coarse exposure (the walk below still samples the path between the two frames) rather
// than silently getting none, which is what a tight limit gives, since every frame reads as a jump.
const CONTINUOUS_MAX = 25;

export class Cosmos {
  private bodies: Body[] = [];
  private graph: GearGraph | null = null;
  private lastYears = NaN;
  private jd = 0;
  private hovered: string | null = null;
  private exposure = false;
  theme: "vitrine" | "manuscript" = "vitrine";

  constructor(private canvases: HTMLCanvasElement[]) {
    for (const c of canvases) c.addEventListener("pointerleave", () => { this.hovered = null; });
  }

  setTheme(t: "vitrine" | "manuscript"): void { this.theme = t; }

  /** Open or close the long exposure. Either way the trails start again from where the machine is. */
  setExposure(on: boolean): void {
    if (on === this.exposure) return;
    this.exposure = on;
    for (const b of this.bodies) b.reset();
    if (Number.isFinite(this.lastYears)) this.rebuild(this.lastYears);   // the ordinary window, to open from
  }
  get exposed(): boolean { return this.exposure; }
  private stone(id: string): string {
    const b = BODIES.find((x) => x.id === id);
    return b ? (this.theme === "manuscript" ? b.inkColour : b.colour) : "#fff";
  }

  attach(graph: GearGraph): void {
    this.graph = graph;
    this.bodies = BODIES.map((s) => new Body(s, graph));
    this.lastYears = NaN;
  }

  /**
   * Call whenever the machine moves. `continuous` says the crank is turning (playing, or a hand
   * on the crank) rather than the visitor having jumped somewhere; a jump throws the trails away
   * and samples a fresh window, which is also what closes an exposure.
   *
   * The distinction matters more than it looks. A frame at ten years a second advances a sixth
   * of a year, so a flat threshold of 0.05 called every single frame a jump, and the trails were
   * being rebuilt from scratch, a thousand evaluations of the gear graph, sixty times a second.
   */
  tick(years: number, jd: number, continuous = false): void {
    const g = this.graph;
    if (!g) return;
    this.jd = jd;
    const dy = years - this.lastYears;
    const jump = !Number.isFinite(this.lastYears) || dy < 0 || dy > (continuous ? CONTINUOUS_MAX : 0.05);
    if (jump) this.rebuild(years);
    else if (dy > 0) this.advance(years);
    this.lastYears = years;
    // every time, never on a timer: it costs a tenth of a millisecond, and at a year a second a sky an eighth of a second
    // old is six weeks out, which the ring then shows as the machine's error
    const sky = skyLongitudes(jd);
    for (const b of this.bodies) b.trueLon = sky[b.spec.id] ?? b.trueLon;
  }

  /**
   * One frame of movement: walk the machine from where it was to where it is in steps fine
   * enough for the quickest body, measuring every body on the way, then put it back. The walk
   * is capped, so a very fast crank samples more coarsely rather than stalling. Then each trail
   * is trimmed: to the last `span` years ordinarily, or, with the exposure open, thinned by half
   * whenever it fills, so the figure keeps its whole history at a resolution that falls slowly.
   */
  private advance(years: number): void {
    const g = this.graph!;
    const from = this.lastYears, dt = years - from;
    const finest = Math.min(...this.bodies.map((b) => b.step));
    const n = Math.max(1, Math.min(SUBSTEPS, Math.ceil(dt / finest)));
    for (let i = 1; i <= n; i++) {
      const y = from + (dt * i) / n;
      g.setYears(y);
      for (const b of this.bodies) {
        const last = b.trail[b.trail.length - 1];
        if (last && y - last.years < b.step) continue;
        const m = b.measure(g);
        b.trail.push(sample(y, m.lon, m.rho));
      }
    }
    for (const b of this.bodies) {
      if (!this.exposure || b.spec.hold === false) {
        while (b.trail.length && years - b.trail[0].years > b.spec.span) b.trail.shift();
      } else if (b.trail.length > EXPOSURE_CAP) {
        b.trail = b.trail.filter((_, i) => i % 2 === 0);             // thin by half, and take twice as long a step
        b.step *= 2;
      }
    }
    g.setYears(years);
    for (const b of this.bodies) b.lon = b.measure(g).lon;
  }

  /** Sample the gear graph backwards over each body's span, then put the machine back. */
  private rebuild(years: number): void {
    const g = this.graph!;
    for (const b of this.bodies) {
      b.reset();
      const n = b.spec.samples;
      for (let i = 0; i < n; i++) {
        const y = years - b.spec.span * (1 - i / (n - 1));
        g.setYears(y);
        const m = b.measure(g);
        b.trail.push(sample(y, m.lon, m.rho));
      }
    }
    g.setYears(years);
    for (const b of this.bodies) b.lon = b.measure(g).lon;
  }

  draw(): void {
    for (const c of this.canvases) {
      if (!c.isConnected || c.clientWidth === 0 || c.closest("[hidden]")) continue;
      this.drawOn(c);
    }
  }

  private drawOn(canvas: HTMLCanvasElement): void {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const big = w > 500;
    const narrow = big && w < 700;                                             // a phone: the HUD row sits over the top of the stage
    const cx = w / 2, cy = h / 2 + (narrow ? 26 : 0), Rz = Math.min(w, h - (narrow ? 52 : 0)) / 2 - (big ? 34 : 18);
    const P = (lon: number, rho: number): [number, number] => [cx + rho * Rz * Math.cos(lon * DEG), cy + rho * Rz * Math.sin(lon * DEG)];
    const ms = this.theme === "manuscript";
    const bronze = ms ? "84,60,36" : "201,151,63", vellum = ms ? "58,44,30" : "232,222,204", verdigris = ms ? "52,118,100" : "96,176,158";

    // the zodiac ring
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${bronze},0.55)`;
    ctx.beginPath(); ctx.arc(cx, cy, Rz, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(${bronze},0.3)`;
    ctx.beginPath(); ctx.arc(cx, cy, Rz * 0.94, 0, TAU); ctx.stroke();
    for (let i = 0; i < 36; i++) {
      const major = i % 3 === 0;
      const a = i * 10 * DEG;
      ctx.strokeStyle = `rgba(${bronze},${major ? 0.6 : 0.3})`;
      ctx.beginPath();
      ctx.moveTo(cx + Rz * 0.94 * Math.cos(a), cy + Rz * 0.94 * Math.sin(a));
      ctx.lineTo(cx + Rz * (major ? 1 : 0.97) * Math.cos(a), cy + Rz * (major ? 1 : 0.97) * Math.sin(a));
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(${vellum},0.75)`;
    ctx.font = `${big ? 15 : 11}px "Segoe UI Symbol", "Noto Sans Symbols", "Apple Symbols", sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 + 15) * DEG;
      ctx.fillText(SIGNS[i], cx + Rz * 1.0 * Math.cos(a) + (big ? 20 : 11) * Math.cos(a), cy + Rz * Math.sin(a) + (big ? 20 : 11) * Math.sin(a));
    }

    // Earth
    ctx.fillStyle = `rgba(${vellum},0.9)`;
    ctx.beginPath(); ctx.arc(cx, cy, big ? 4 : 2.6, 0, TAU); ctx.fill();

    for (const b of this.bodies) {
      const col = this.stone(b.spec.id);
      const emph = this.hovered === null || this.hovered === b.spec.id;
      const alpha = emph ? 1 : 0.25;
      // deferent
      ctx.strokeStyle = `rgba(${bronze},${0.13 * alpha})`;
      ctx.beginPath(); ctx.arc(cx, cy, b.spec.R * Rz, 0, TAU); ctx.stroke();
      // trail, fading into the past. With the exposure open the figure can run to thousands of
      // samples, far too many to stroke one segment at a time (that is 1 fps), so everything
      // older than the last span is one path at one faint weight, and only the head, the part
      // that says where the body is and which way it is going, is drawn segment by segment
      // with the fade. The exposure's own alpha is low, so a dense figure still reads as dense.
      const n = b.trail.length;
      if (n > 1) {
        const w0 = big ? 1.6 : 1.1;
        const held = this.exposure && b.spec.hold !== false;
        const head = held ? Math.max(1, n - b.spec.samples) : 1;
        if (head > 1) {
          ctx.lineWidth = w0 * 0.85;
          ctx.lineJoin = "round";
          ctx.strokeStyle = hexToRgba(col, 0.2 * alpha);
          ctx.beginPath();
          for (let i = 0; i <= head; i++) {
            const t = b.trail[i], rz = t.rho * Rz;
            if (i) ctx.lineTo(cx + rz * t.ux, cy + rz * t.uy); else ctx.moveTo(cx + rz * t.ux, cy + rz * t.uy);
          }
          ctx.stroke();
          ctx.lineJoin = "miter";
        }
        for (let i = head === 1 ? 1 : head + 1; i < n; i++) {
          const k = held ? (i - head) / Math.max(1, n - 1 - head) : i / (n - 1);
          const [x0, y0] = P(b.trail[i - 1].lon, b.trail[i - 1].rho);
          const [x1, y1] = P(b.trail[i].lon, b.trail[i].rho);
          // in the manuscript the trail is a pen stroke: the nib's pressure varies a little along the line
          ctx.lineWidth = ms ? w0 * (0.75 + 0.45 * Math.sin(i * 0.9) * Math.sin(i * 0.37) + 0.35 * k) : w0;
          ctx.strokeStyle = hexToRgba(col, (0.08 + 0.72 * k * k) * alpha);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        ctx.lineWidth = 1;
      }
      if (!n) continue;
      // the epicycle: the larger vector is the deferent, the smaller the circle carrying the body
      const m = b.measure(this.graph!);
      const lonNow = m.lon;
      const [px, py] = P(lonNow, m.rho);
      const big1 = Math.hypot(...m.A) >= Math.hypot(...m.B);
      const D = big1 ? m.A : m.B, E = big1 ? m.B : m.A;
      const dx = cx + D[0] * Rz, dy = cy - D[1] * Rz;                 // Blender y up -> canvas y down
      ctx.strokeStyle = `rgba(${bronze},${0.35 * alpha})`;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(dx, dy); ctx.stroke();
      ctx.strokeStyle = hexToRgba(col, 0.45 * alpha);
      ctx.beginPath(); ctx.arc(dx, dy, Math.hypot(...E) * Rz, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(px, py); ctx.stroke();
      // the pointer: Earth through the body to the ring
      const [rx, ry] = P(lonNow, 0.94);
      ctx.strokeStyle = `rgba(${bronze},${0.22 * alpha})`;
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.setLineDash([]);
      // the body
      ctx.fillStyle = hexToRgba(col, alpha);
      ctx.beginPath(); ctx.arc(px, py, big ? 5 : 3.2, 0, TAU); ctx.fill();
      if (big || this.hovered === b.spec.id) {
        ctx.fillStyle = `rgba(${vellum},${0.85 * alpha})`;
        ctx.font = `${big ? 13 : 11}px Alegreya, Georgia, serif`;
        ctx.textAlign = "left";
        ctx.fillText(b.spec.label, px + 8, py - 8);
      }
      // machine tick (bronze) and true tick (verdigris) on the ring, with the error arc between
      const tick = (lon: number, rgb: string, len: number) => {
        ctx.strokeStyle = `rgba(${rgb},${0.95 * alpha})`;
        ctx.lineWidth = big ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Rz * 0.94 * Math.cos(lon * DEG), cy + Rz * 0.94 * Math.sin(lon * DEG));
        ctx.lineTo(cx + Rz * (0.94 + len) * Math.cos(lon * DEG), cy + Rz * (0.94 + len) * Math.sin(lon * DEG));
        ctx.stroke();
        ctx.lineWidth = 1;
      };
      tick(lonNow, bronze, 0.06);
      tick(b.trueLon, verdigris, 0.06);
      const err = ((b.trueLon - lonNow + 540) % 360) - 180;
      if (Math.abs(err) > 0.4) {
        ctx.strokeStyle = `rgba(${verdigris},${0.7 * alpha})`;
        ctx.lineWidth = big ? 3 : 2;
        ctx.beginPath(); ctx.arc(cx, cy, Rz * 0.955, lonNow * DEG, (lonNow + err) * DEG, err < 0); ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    if (big) {
      ctx.fillStyle = `rgba(${vellum},0.6)`;
      ctx.font = `italic 13px Alegreya, Georgia, serif`;
      ctx.textAlign = "left";
      ctx.fillText("bronze ticks: what the machine shows · verdigris: the true sky · each body sits on its own epicycle, as the gears place it", 16, h - 14);
    }
  }

  /**
   * The retrograde strip: each body's longitude against time over its own trail, so a loop in the
   * diagram is a backwards step here. Longitude runs up the strip (0° at the bottom, 360° at the top,
   * the twelve signs as bands); time runs left to right and ends now, at the right edge.
   */
  drawStrip(canvas: HTMLCanvasElement): void {
    if (!canvas.isConnected || canvas.clientWidth === 0 || canvas.closest("[hidden]")) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ms = this.theme === "manuscript";
    const bronze = ms ? "84,60,36" : "201,151,63", vellum = ms ? "58,44,30" : "232,222,204";
    const left = 22, right = w - 6, top = 4, bottom = h - 14;
    const span = Math.max(...this.bodies.map((b) => b.spec.span));            // the longest trail sets the width
    const X = (yearsAgo: number) => right - (yearsAgo / span) * (right - left);
    const Y = (lon: number) => bottom - (lon / 360) * (bottom - top);
    ctx.font = `10px "Segoe UI Symbol", "Noto Sans Symbols", "Apple Symbols", sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < 12; i++) {                                              // the twelve signs as bands
      const y0 = Y(i * 30), y1 = Y(i * 30 + 30);
      ctx.fillStyle = `rgba(${bronze},${i % 2 ? 0.04 : 0.09})`;
      ctx.fillRect(left, y1, right - left, y0 - y1);
      ctx.fillStyle = `rgba(${vellum},0.55)`;
      ctx.fillText(SIGNS[i], left / 2, (y0 + y1) / 2);
    }
    ctx.strokeStyle = `rgba(${bronze},0.35)`; ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1);
    const now = this.lastYears;
    for (const b of this.bodies) {
      const col = this.stone(b.spec.id);
      const emph = this.hovered === null || this.hovered === b.spec.id;
      ctx.strokeStyle = hexToRgba(col, 0.9 * (emph ? 1 : 0.25));
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let prev: Sample | null = null;
      for (const s of b.trail) {
        if (now - s.years > span) { prev = null; continue; }                  // an open exposure runs older than the strip is wide
        const x = X(now - s.years), y = Y(s.lon);
        if (prev && Math.abs(s.lon - prev.lon) > 180) ctx.moveTo(x, y);        // the wrap at 360°: lift the pen
        else if (prev) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        prev = s;
      }
      ctx.stroke();
      ctx.fillStyle = hexToRgba(col, emph ? 1 : 0.25);
      ctx.beginPath(); ctx.arc(right - 1, Y(b.lon), 2.4, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = `rgba(${vellum},0.6)`;
    ctx.font = `italic 10.5px ${ms ? "Cardo" : "Alegreya"}, Georgia, serif`;
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText(`${span.toFixed(1)} years ago`, left + 2, h - 3);
    ctx.textAlign = "right";
    ctx.fillText("now", right - 1, h - 3);
  }

  /** Which body the pointer is over (for emphasis); pass null to clear. */
  hover(id: string | null): void { this.hovered = id; }
  get list(): { id: string; label: string; colour: string }[] { return BODIES.map((b) => ({ id: b.id, label: b.label, colour: this.stone(b.id) })); }
}


function hexToRgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
