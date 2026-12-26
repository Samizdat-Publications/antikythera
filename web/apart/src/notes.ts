/** What is written over the 3D picture: names, tooth counts, dimensions and a scale bar, drawn as SVG each frame. */
import * as THREE from "three";
import type { Stage } from "./stage";
import { gear } from "./data";

type P = [number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const f = (n: number) => n.toFixed(1);

export class Notes {
  private box = new THREE.Box3(); private ring = new THREE.Box3();
  private was = "";
  constructor(private stage: Stage, private svg: SVGSVGElement) {}

  measured(): void {
    const ring = this.stage.parts.get("calendar_ring"); if (ring) this.ring.setFromObject(ring.node, true);
    this.box.makeEmpty();
    for (const p of this.stage.parts.values()) if (p.kind === "case" && p.id !== "case_crank_collar") this.box.expandByObject(p.node);
  }
  get size(): THREE.Vector3 { return this.box.getSize(new THREE.Vector3()); }

  draw(beat: string, t: number, alpha: number): void {
    let out = "";
    const s = this.stage;
    if (s.graph && alpha > 0.02) {
      if (beat === "front") out = this.dial();
      else if (beat === "apart") out = this.layers(t > 0.3 ? 1 : 0);
      else if (beat === "power") out = this.teeth(["b1"]);
      else if (beat === "moon") out = this.teeth(this.moonStep(t));
      else if (beat === "pinslot") out = this.pin();
      else if (beat === "saros") out = this.cell(t > 0.87);
      else if (beat === "drawing") out = t < 0.6 ? this.elevation() + this.scale() : this.layers(t > 0.76 ? 1 : 0) + this.scale();
    }
    this.svg.style.opacity = String(alpha);
    if (out !== this.was) this.svg.innerHTML = this.was = out;
  }

  private moonStep(t: number): string[] {
    if (t < 0.1) return [];
    if (t < 0.3) return ["b2", "c1"];
    if (t < 0.52) return ["b2", "c1", "c2", "d1"];
    if (t < 0.74) return ["b2", "c1", "c2", "d1", "d2", "e2"];
    return ["d2"];                                                        // the words have moved on to the 127
  }
  private text(x: number, y: number, s: string, anchor = "middle", cls = ""): string {
    return `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
  }
  private line(a: P, b: P, cls = ""): string { return `<path class="${cls}" d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}"/>`; }

  private pen = document.createElement("canvas").getContext("2d")!;
  private wide(s: string, size = this.stage.narrow ? 12 : 14, weight = 650): number {
    this.pen.font = `${weight} ${size}px Commissioner, "Segoe UI", sans-serif`;
    return this.pen.measureText(s).width + size * 0.9;
  }
  /** A name on a plate of the ground colour, so it reads over bronze and paper alike. `anchor` is which edge sits at x. */
  private tag(x: number, y: number, s: string, anchor: "start" | "middle" | "end" = "middle", size = this.stage.narrow ? 12 : 14, weight = 650, room = this.stage.canvas.clientWidth): string {
    const w = this.wide(s, size, weight), h = size * 1.5;
    const at = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2, left = room ? Math.max(4, Math.min(room - w - 4, at)) : at;
    return `<rect x="${f(left)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="3"/><text x="${f(left + w / 2)}" y="${f(y + size * 0.35)}" text-anchor="middle" style="font-size:${size}px;font-weight:${weight}">${esc(s)}</text>`;
  }

  /** Each wheel's tooth count beside it: drivers on the left, the wheels they drive on the right. */
  private teeth(ids: string[]): string {
    const st = this.stage, size = st.narrow ? 15 : 20;
    return ids.map((id, i) => {
      const g = gear(id), w = st.where(id);
      if (!g || !w) return "";
      const r = (g.module * g.teeth) / 2;
      if (id === "b1") { const [x, y] = st.project(V(w.x, w.y + r, w.z)); return this.tag(x, y - size, String(g.teeth), "middle", size, 800); }
      const side = i % 2 ? 1 : -1, [x, y] = st.project(V(w.x + side * r, w.y, w.z));                 // the rim itself: a wheel seen at a slant is narrower than its size
      return this.line([x, y], [x + side * 16, y]) + this.tag(x + side * 16, y, String(g.teeth), side > 0 ? "start" : "end", size, 800);
    }).join("");
  }

  /** The hands of the front dial, each named beside the rim where it points. */
  private dial(): string {
    const st = this.stage, [cx, cy] = st.project(V(0, 0, st.where("front_plate")?.z ?? 0));
    const px = 1 / st.mmPerPx;
    const hands: [string, string][] = [["ptr_moon", "Moon"], ["ring_true_sun", "Sun"], ["ring_mercury", "Mercury"], ["ring_venus", "Venus"], ["ring_mars", "Mars"], ["ring_jupiter", "Jupiter"], ["ring_saturn", "Saturn"], ["ptr_dragon", "Dragon Hand"], ["ptr_date", "Date"]];
    const reach: Record<string, number> = { ptr_moon: 64, ring_true_sun: 64, ring_mercury: 36, ring_venus: 41, ring_mars: 52, ring_jupiter: 57, ring_saturn: 62, ptr_dragon: 64, ptr_date: 72 };
    const pts = hands.map(([id, name]) => {
      const w = st.where(id, [40, 0, 0]);
      if (!w) return null;
      const a = Math.atan2(w.y, w.x);
      return { id, name, a, want: a, w: this.wide(name) };
    }).filter((p) => p !== null).sort((p, q) => p.a - q.a);
    const R = 89, tall = st.narrow ? 18 : 21;
    for (let k = 0; k < 40; k++) for (let i = 0; i < pts.length; i++) {        // push crowded names apart round the rim, until one is clear above the other or beside it
      const p = pts[i], q = pts[(i + 1) % pts.length];
      let gap = q.want - p.want; if (i === pts.length - 1) gap += Math.PI * 2;
      const m = p.want + gap / 2, need = (Math.min(tall / Math.abs(Math.cos(m)), Math.max(p.w, q.w) / Math.abs(Math.sin(m))) + 4) / (R * px) - gap;
      if (need > 0) { p.want -= need / 2; q.want += need / 2; }
    }
    return pts.map((p) => {
      const from: P = [cx + Math.cos(p.a) * (reach[p.id] + 3) * px, cy - Math.sin(p.a) * (reach[p.id] + 3) * px];
      const mid: P = [cx + Math.cos(p.want) * R * px, cy - Math.sin(p.want) * R * px];
      const c = Math.cos(p.want), x = cx + c * R * px, y = cy - Math.sin(p.want) * R * px;
      const stone = /^ring_(?!true)/.test(p.id) ? st.project(st.where(p.id, [reach[p.id], 0, 0])!) : null;          // the stones are small: a ring round each
      return (stone ? `<circle class="stone-halo" cx="${f(stone[0])}" cy="${f(stone[1])}" r="${f(3 * px)}"/><circle class="stone" cx="${f(stone[0])}" cy="${f(stone[1])}" r="${f(3 * px)}"/>` : "")
        + this.line(from, mid, "halo") + this.line(from, mid) + this.tag(x, y, p.name, c > 0.35 ? "start" : c < -0.35 ? "end" : "middle");
    }).join("");
  }

  /** The layers of the machine pulled apart, named from above and below in turn. */
  private layers(on: number): string {
    if (!on || this.stage.canvas.clientHeight < 480) return "";
    const st = this.stage;
    const names: [string, string, number, 1 | -1][] = [
      ["front_plate", "front dial", 76, 1], ["ring_jupiter", "planet rings", 57, -1], ["ju64", "planet gears", 34, 1], ["b1", "main wheel, 223", 64, -1],
      ["d2", "the 127", 31, 1], ["e3", "turntable for pin and slot", 52, -1], ["g1", "eclipse train", 14, 1], ["back_lower_dial", "back dials", 70, -1],
    ];
    const taken: { side: number; row: number; x: number; w: number }[] = [];         // each name goes on the first row where it is clear of those already there
    const top = st.project(V(0, 122, 0))[1], bottom = st.project(V(0, -152, 0))[1];
    return names.map(([id, name, r, side]) => {
      const w = st.where(id);
      if (!w || (st.narrow && /^(g1|ju64|ring_jupiter|e3)$/.test(id))) return "";
      const c = id === "front_plate" || id === "back_lower_dial" ? 0 : w.y;
      const [x, y] = st.project(V(w.x, c + side * r, w.z));
      const wide = this.wide(name);
      let row = 0;
      while (taken.some((t) => t.side === side && t.row === row && Math.abs(t.x - x) < (t.w + wide) / 2 + 8)) row++;
      taken.push({ side, row, x, w: wide });
      const ly = side > 0 ? top - row * 24 : bottom + 8 + row * 24;
      return this.line([x, y], [x, ly]) + this.tag(x, ly, name);
    }).join("");
  }

  private pin(): string {
    const st = this.stage, a = st.where("k1"), b = st.where("k2"), pin = st.where("slotpin_k1");
    if (!a || !b || !pin) return "";
    const pa = st.project(a), pb = st.project(b), pp = st.project(pin);
    const cross = (p: [number, number, boolean], cls: string) => `<path class="${cls}" d="M${f(p[0] - 9)} ${f(p[1])}h18M${f(p[0])} ${f(p[1] - 9)}v18"/>`;
    const px = 1 / st.mmPerPx, away = pp[0] >= pa[0] ? 1 : -1;
    // the name goes out to the side the pin is on; where the words are in the way it goes up or down instead, so its line never crosses the two centers
    const shut = away < 0 && !st.narrow && pp[0] - 17 * px < st.canvas.clientWidth * 0.43, end: P = shut ? [pp[0], pp[1] + (pp[1] > pa[1] ? 9 : -9) * px] : [pp[0] + away * 10 * px, pp[1] - 4 * px];
    return `<circle class="pin" cx="${f(pp[0])}" cy="${f(pp[1])}" r="${f(0.8 * px)}"/>` + cross(pa, "ax1") + cross(pb, "ax2")
      + this.line(shut ? [pp[0], pp[1] + Math.sign(end[1] - pp[1]) * px] : [pp[0] + away * px, pp[1] - 0.4 * px], end, "strong") + this.tag(end[0], end[1], "pin, in its slot", shut ? "middle" : away > 0 ? "start" : "end")
      + this.line([pa[0], pa[1] + 10], [pa[0], pa[1] + 4.6 * px]) + this.tag(pa[0], pa[1] + 5 * px, "two centers, 1.1 mm apart");
  }

  /** A ring round the eclipse hand's pin; once the picture has moved in, round the mark in the cell the pin is at. */
  private cell(near: boolean): string {
    const w = this.stage.where("pin_saros"), c = this.stage.where("ptr_saros");
    if (!w) return "";
    if (near && c) {
      const d = Math.hypot(w.x - c.x, w.y - c.y), [mx, my] = this.stage.project(V(w.x + ((w.x - c.x) / d) * 3.7, w.y + ((w.y - c.y) / d) * 3.7, w.z)), r = 3.1 / this.stage.mmPerPx;
      return `<circle class="stone-halo" cx="${f(mx)}" cy="${f(my)}" r="${f(r)}"/><circle cx="${f(mx)}" cy="${f(my)}" r="${f(r)}"/>` + this.line([mx, my + r], [mx, my + r + 26]) + this.tag(mx, my + r + 34, "\u03A3, the Moon");
    }
    const [x, y] = this.stage.project(w);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${this.stage.narrow ? 11 : 17}"/>`;
  }

  /** A dimension: two extension lines, a measure between them, the figure on it. */
  private dim(a: THREE.Vector3, b: THREE.Vector3, off: P, label: string): string {
    const p = this.stage.project(a), q = this.stage.project(b);
    const p2: P = [p[0] + off[0], p[1] + off[1]], q2: P = [q[0] + off[0], q[1] + off[1]];
    const ang = Math.atan2(q2[1] - p2[1], q2[0] - p2[0]);
    const tick = (c: P, dir: number) => { const u = ang + (dir > 0 ? 0 : Math.PI), l = 9; return `<path class="fill" d="M${f(c[0])} ${f(c[1])}L${f(c[0] + l * Math.cos(u + 0.3))} ${f(c[1] + l * Math.sin(u + 0.3))}L${f(c[0] + l * Math.cos(u - 0.3))} ${f(c[1] + l * Math.sin(u - 0.3))}Z"/>`; };
    const mid: P = [(p2[0] + q2[0]) / 2, (p2[1] + q2[1]) / 2];
    const vertical = Math.abs(Math.sin(ang)) > 0.7;
    const t = vertical ? `<g transform="translate(${f(mid[0])} ${f(mid[1])}) rotate(-90)">${this.tag(0, 0, label, "middle", undefined, undefined, 0)}</g>` : this.tag(mid[0], mid[1], label);
    const k = (v: number) => Math.sign(v) * 6;
    return this.line([p[0] + k(off[0]), p[1] + k(off[1])], [p2[0] + k(off[0]), p2[1] + k(off[1])], "thin") + this.line([q[0] + k(off[0]), q[1] + k(off[1])], [q2[0] + k(off[0]), q2[1] + k(off[1])], "thin")
      + this.line(p2, q2) + tick(p2, 1) + tick(q2, -1) + t;
  }
  private elevation(): string {
    const { min, max } = this.box, z = max.z, s = this.size, d = this.ring;
    const k = this.stage.narrow || this.stage.canvas.clientHeight < 480 ? 0.42 : 1;
    return this.dim(V(min.x, min.y, z), V(max.x, min.y, z), [0, 34 * k], `${s.x.toFixed(0)} mm`)
      + this.dim(V(min.x, min.y, z), V(min.x, max.y, z), [-38 * k, 0], `${s.y.toFixed(0)} mm`)
      + this.dim(V(d.min.x, d.max.y, z), V(d.max.x, d.max.y, z), [0, this.stage.narrow ? -10 : -18], `${(d.max.x - d.min.x).toFixed(0)} mm across the dial`);
  }
  private scale(): string {
    const px = 50 / this.stage.mmPerPx, h = this.stage.canvas.clientHeight, w = this.stage.canvas.clientWidth;
    const y = this.stage.narrow ? h * 0.53 + 16 : h - 96, x = this.stage.narrow ? w - px - 24 : w * 0.95 - px;
    return this.line([x, y], [x + px, y], "strong") + this.line([x, y - 5], [x, y + 5], "strong") + this.line([x + px, y - 5], [x + px, y + 5], "strong") + this.text(x + px / 2, y - 8, "50 mm");
  }
}
