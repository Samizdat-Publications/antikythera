/** The part of the story where the machine is the visitor's: turn it, pull it apart, ask any wheel what it is. */
import { TRAINS } from "../../src/ui/inspector";
import type { Look, Part, Stage } from "./stage";
import { GEARS, MESHES, TRAIN_NAMES, gear, job, jobs, partName, size } from "./data";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const mix2 = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

export class Explorer {
  private pull = 1; private draft = 0; private draftGoal = 0; private show = "";
  private on = 0;
  private card = $("#card");
  private drag: { x: number; y: number; moved: number; at: number } | null = null;
  /** degrees a second the machine still coasts at after a flick */
  private spin = 0;

  constructor(private stage: Stage, private touch: () => void) {
    const sel = $<HTMLSelectElement>("#show");
    const groups: [string, [string, string][]][] = [["", [["", "every part"], ["found", "only what was found"]]], ["One job at a time", TRAINS.map((t) => [t.name, TRAIN_NAMES[t.name]])]];
    for (const [name, opts] of groups) {
      const into: HTMLElement = name ? Object.assign(document.createElement("optgroup"), { label: name }) : sel;
      for (const [v, s] of opts) into.append(new Option(s, v));
      if (name) sel.append(into);
    }
    sel.addEventListener("change", () => { this.show = sel.value; this.describe(null); this.touch(); });
    const pull = $<HTMLInputElement>("#pull");
    pull.addEventListener("input", () => { this.pull = Number(pull.value); this.touch(); });
    $<HTMLInputElement>("#blueprint").addEventListener("change", (e) => { this.draftGoal = (e.target as HTMLInputElement).checked ? 1 : 0; this.touch(); });
    $("#closer").addEventListener("click", () => this.zoom(1.3));
    $("#further").addEventListener("click", () => this.zoom(1 / 1.3));
    const c = stage.canvas;
    c.addEventListener("pointerdown", (e) => { if (this.on < 0.5 || e.button) return; this.drag = { x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp }; this.spin = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => {
      const d = this.drag;
      if (!d) { if (this.on > 0.5 && e.pointerType === "mouse") c.style.cursor = stage.pick(e.offsetX, e.offsetY) ? "pointer" : "grab"; return; }
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
      if (d.moved > 6) { stage.hand.yaw -= dx * 0.35; if (e.pointerType === "mouse") stage.hand.pitch = Math.max(-80, Math.min(80, stage.hand.pitch + dy * 0.3)); this.spin = Math.max(-160, Math.min(160, (-dx * 350) / Math.max(8, e.timeStamp - d.at))); d.at = e.timeStamp; c.style.cursor = "grabbing"; this.touch(); }
    });
    c.addEventListener("pointerup", (e) => {
      const d = this.drag; this.drag = null; c.style.cursor = "grab";
      if (d && e.timeStamp - d.at > 90) this.spin = 0;
      if (d && d.moved <= 6) this.describe(stage.pick(e.offsetX, e.offsetY));
    });
    c.addEventListener("pointercancel", () => { this.drag = null; });
  }
  private wants: string | null = null;
  /** Pick a wheel from elsewhere on the page: it lights up once the machine is in view. */
  choose(id: string): void { this.wants = id; this.touch(); }
  private zoom(k: number): void { this.stage.hand.zoom = Math.max(0.7, Math.min(6, this.stage.hand.zoom * k)); this.touch(); }

  ready(): void { this.describe(null); }

  /** Where the shown wheels are and how much room they take, eased towards so choosing a job moves in on it. */
  private near: { target: [number, number, number]; size: number; k: number } | null = null;
  get framed(): boolean { return this.show !== ""; }
  private frame(): { target: [number, number, number]; size: number } | null {
    const set = this.show && this.show !== "found" ? this.stage.sets[this.show] : null;
    if (!set) return null;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const id of set) {
      const w = this.stage.where(id), g = gear(id);
      if (!w) continue;
      const r = g ? (g.module * g.teeth) / 2 : 12;
      [w.x, w.y, w.z].forEach((v, i) => { const q = i === 2 ? 4 : r; lo[i] = Math.min(lo[i], v - q); hi[i] = Math.max(hi[i], v + q); });
    }
    if (lo[0] === Infinity) return null;
    return { target: lo.map((v, i) => (v + hi[i]) / 2) as [number, number, number], size: Math.max(70, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])) };
  }

  /** Let go of the machine and it eases on for a moment; leave the beat and it comes back to the story's own view. */
  step(dt: number): boolean {
    const h = this.stage.hand;
    let moved = false;
    if (!this.drag && Math.abs(this.spin) > 1) { h.yaw += this.spin * dt; this.spin *= Math.exp(-dt * 4); moved = true; }
    if (this.on < 0.5 && (h.yaw || h.pitch || h.zoom !== 1)) {
      const k = Math.exp(-dt * 6);
      h.yaw = ((h.yaw + 540) % 360 + 360) % 360 - 180;
      h.yaw *= k; h.pitch *= k; h.zoom = 1 + (h.zoom - 1) * k;
      if (Math.abs(h.yaw) + Math.abs(h.pitch) + Math.abs(h.zoom - 1) < 0.02) { h.yaw = h.pitch = 0; h.zoom = 1; }
      moved = true;
    }
    if (this.on > 0.3 && this.stage.graph) {
      const goal = this.frame(), n = this.near, k = 1 - Math.exp(-dt * 5);
      if (goal && !n) { this.near = { ...goal, k: 0 }; moved = true; }
      else if (n) {
        const to = goal ? 1 : 0;
        if (Math.abs(to - n.k) > 0.002 || (goal && Math.abs(goal.size - n.size) + goal.target.reduce((q, v, i) => q + Math.abs(v - n.target[i]), 0) > 0.6)) {
          n.k += (to - n.k) * k; moved = true;
          if (goal) { n.size += (goal.size - n.size) * k; n.target = n.target.map((v, i) => v + (goal.target[i] - v) * k) as [number, number, number]; }
        } else if (!goal) this.near = null;
      }
    }
    if (this.draft !== this.draftGoal) { this.draft += Math.sign(this.draftGoal - this.draft) * Math.min(dt * 2.5, Math.abs(this.draftGoal - this.draft)); moved = this.on > 0; }
    return moved;
  }

  bend(l: Look, on: number): void {
    this.on = on;
    this.stage.canvas.classList.toggle("live", on > 0.5);
    if (on < 0.5 && this.stage.picked) { this.stage.picked = null; this.describe(null); }
    if (on > 0.6 && this.wants) { const p = this.stage.parts.get(this.wants); this.wants = null; if (p) this.describe(p); }
    if (on <= 0) return;
    const k = this.pull, mix = (a: number, b: number) => a + (b - a) * on;
    l.apart = mix(l.apart, l.apart * k); l.open = mix(l.open, ease(Math.min(1, k * 1.4)));
    l.shell = mix(l.shell, this.show ? 0 : Math.max(0, 1 - k * 6));
    l.draft = Math.max(l.draft, this.draft * on);
    const n = this.near;
    if (n) {
      const q = n.k * on, fit = this.stage.narrow ? n.size * 1.05 : n.size * 1.2;
      l.target = l.target.map((v, i) => mix2(v, n.target[i], q)) as Look["target"];
      l.fit = [Math.exp(mix2(Math.log(l.fit[0]), Math.log(fit), q)), Math.exp(mix2(Math.log(l.fit[1]), Math.log(fit * 0.72), q))];
    }
    if (this.show && on > 0.5) { l.focus = this.show; l.fade = 1; l.trace = this.show === "found" ? 0.35 : 0.07; l.faces = 0; this.stage.mix = null; }
  }
  after(_on: number): void { /* the card stays with the beat's own fade */ }

  describe(p: Part | null): void {
    const id = p?.owner ?? null;
    this.stage.picked = id;
    this.touch();
    if (!p || !id) {
      const t = TRAINS.find((q) => q.name === this.show);
      if (t) {
        const wheels = t.gears.filter((q) => gear(q));
        this.card.innerHTML = `<h3>${TRAIN_NAMES[t.name]}</h3><p>${job(t.name)}</p><p>${wheels.length} wheels, in the order the motion passes through them. The number is the teeth.</p><p class="wheels">${wheels.map((q) => `<button type="button" data-id="${q}">${gear(q)!.teeth}</button>`).join(" ")}</p>`;
        this.wire();
        return;
      }
      if (this.show === "found") { this.card.innerHTML = `<h3>What was found</h3><p>These thirty wheels are in the fragments, most of them broken. Everything else here is worked out from them, from the inscriptions, and from the sky.</p>`; return; }
      this.card.innerHTML = `<h3>Sixty-nine wheels</h3><p>Thirty were found, thirty-nine are proposed. Between them they have 3,955 teeth, and in solid bronze they would weigh about 475 grams. Pick one.</p>`;
      return;
    }
    const g = gear(id);
    if (!g) {
      const names: Record<string, [string, string]> = {
        front_plate: ["Front plate", "Carries the zodiac and calendar rings."], sub_plate: ["Inner front plate", "Sits just behind the dials."], back_plate: ["Back plate", "Carries the two spiral dials."],
        zodiac_ring: ["Zodiac ring", "Twelve signs of 30 degrees, starting from the Ram."], calendar_ring: ["Calendar ring", "The Egyptian year. It lifts off, so it can be slipped a day every four years."],
        back_upper_dial: ["19-year calendar", "A spiral of 235 months in five turns."], back_lower_dial: ["Eclipse spiral", "223 months in four turns, with a mark where an eclipse is due."],
        parapegma_upper: ["Star calendar, upper plate", "When which stars rise and set."], parapegma_lower: ["Star calendar, lower plate", "When which stars rise and set."],
        frame: ["Bearing plate", "Rides round on the main wheel, on pillars, and holds the far ends of the planet axles. Pillar stumps survive. The plate is proposed."],
        mercury_ptr: ["Mercury's arm", "Slotted, and pushed by a pin on Mercury's wheel."], venus_ptr: ["Venus's arm", "Slotted, and pushed by a pin on Venus's wheel."], true_sun_ptr: ["The Sun's arm", "Slotted, and pushed by an off-center pin."],
      };
      const [t, s] = names[id] ?? names[p.id] ?? ["Part of the case", "Its look is a guess: hardly any wood survives."];
      this.card.innerHTML = `<h3>${t}</h3><p>${s}</p>`;
      return;
    }
    const m = size(id), node = this.stage.graph.get(id);
    const rate = Math.abs(node?.rate ?? 0);
    const speed = rate < 1e-9 ? "Never. It is fixed" : rate >= 1 ? `${rate.toFixed(rate < 10 ? 2 : 1)} times a year` : `once in ${(1 / rate).toFixed(1)} years`;
    const mates = MESHES.filter((x) => x.includes(id)).map(([a, b]) => (a === id ? b : a));
    const rows: [string, string][] = [["Teeth", String(g.teeth)]];
    if (m) rows.push(["Across", `${m.across.toFixed(1)} mm`], ["Thick", `${m.thick.toFixed(1)} mm`], ["Weight", `${m.grams.toFixed(m.grams < 10 ? 1 : 0)} g in bronze`]);
    rows.push(["Turns", speed]);
    if (mates.length) rows.push(["Meshes with", mates.map((x) => `<button type="button" data-id="${x}">${partName(x)}, ${gear(x)?.teeth}</button>`).join(" ")]);
    const found = g.status === "surviving";
    this.card.innerHTML = `<h3>Wheel ${id}</h3><p class="was ${found ? "found" : ""}">${found ? "Found in the wreck" : "Proposed, not found"}</p><p>${jobs(id).slice(0, 2).join(" ")}</p><dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
    this.wire();
  }
  private wire(): void {
    for (const b of this.card.querySelectorAll<HTMLButtonElement>("[data-id]")) b.addEventListener("click", () => this.describe(this.stage.parts.get(b.dataset.id!) ?? null));
  }
  static readonly count = GEARS.length;
}
