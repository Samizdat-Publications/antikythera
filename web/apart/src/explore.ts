/** The part of the story where the machine is the visitor's: turn it, pull it apart, ask any wheel what it is. */
import { TRAINS } from "../../src/ui/inspector";
import { ownTurn } from "../../src/mech/gearGraph";
import type { Look, Part, Stage } from "./stage";
import { drag } from "./drag";
import { GEARS, MESHES, TRAIN_NAMES, gear, job, jobs, partName, size, wheelName } from "./data";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const mix2 = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

const TEETH = GEARS.reduce((n, g) => n + g.teeth, 0), GRAMS = Math.round(GEARS.reduce((n, g) => n + (size(g.id)?.grams ?? 0), 0) / 5) * 5;
export class Explorer {
  private pull = 1; private draft = 0; private draftGoal = 0; private show = "";
  private on = 0;
  private card = $("#card");
  /** a hand on the machine: how far it has gone, and when it last moved */
  private held: { moved: number; at: number } | null = null;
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
    sel.addEventListener("change", () => { this.show = sel.value; this.describe(null); });
    const pull = $<HTMLInputElement>("#pull");
    pull.addEventListener("input", () => { this.pull = Number(pull.value); this.touch(); });
    $<HTMLInputElement>("#blueprint").addEventListener("change", (e) => { this.draftGoal = (e.target as HTMLInputElement).checked ? 1 : 0; this.touch(); });
    $("#closer").addEventListener("click", () => this.zoom(1.3));
    $("#further").addEventListener("click", () => this.zoom(1 / 1.3));
    const c = stage.canvas;
    drag(c, {
      start: (e) => { if (this.on < 0.5) return false; this.held = { moved: 0, at: e.timeStamp }; this.spin = 0; return true; },
      move: (e, dx, dy) => {
        const h = this.held!, hand = stage.hand;
        h.moved += Math.abs(dx) + Math.abs(dy);
        if (h.moved <= 6 || this.on < 0.5) return;
        hand.yaw -= dx * 0.35;
        if (e.pointerType === "mouse") hand.pitch = Math.max(-80, Math.min(80, hand.pitch + dy * 0.3));
        this.spin = Math.max(-160, Math.min(160, (-dx * 350) / Math.max(8, e.timeStamp - h.at)));
        h.at = e.timeStamp; c.style.cursor = "grabbing"; this.touch();
      },
      end: (e) => {
        const h = this.held!; this.held = null; c.style.cursor = "";
        if (e.type !== "pointerup" || e.timeStamp - h.at > 90) this.spin = 0;
        if (e.type === "pointerup" && h.moved <= 6 && this.on > 0.5) this.describe(stage.pick(e.offsetX, e.offsetY));
      },
    });
    c.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
      if (!d || this.on < 0.5 || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); this.spin = 0;
      stage.hand.yaw += d[0]; stage.hand.pitch = Math.max(-80, Math.min(80, stage.hand.pitch + d[1])); this.touch();
    });
    c.addEventListener("pointermove", (e) => { if (!this.held && this.on > 0.5 && e.pointerType === "mouse") c.style.cursor = stage.pick(e.offsetX, e.offsetY) ? "pointer" : ""; });
  }
  private wants: string | null = null;
  /** Pick a wheel from elsewhere on the page: it lights up once the machine is in view, pulled apart, with the wheels it works with. */
  choose(id: string): void {
    this.wants = id; this.show = TRAINS.find((t) => t.gears.includes(id))?.name ?? ""; this.pull = 1;             // its own train alone, so it is not lost among the rest
    $<HTMLSelectElement>("#show").value = this.show; $<HTMLInputElement>("#pull").value = "1";
    this.touch();
  }
  private zoom(k: number): void { this.stage.hand.zoom = Math.max(0.7, Math.min(6, this.stage.hand.zoom * k)); this.touch(); }

  ready(): void { this.describe(null); }

  /** Where the shown wheels are and how much room they take, eased towards so choosing a job moves in on it. */
  private near: { target: [number, number, number]; size: number; k: number } | null = null;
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
    if (!this.held && Math.abs(this.spin) > 1) { h.yaw += this.spin * dt; this.spin *= Math.exp(-dt * 4); moved = true; }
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
    this.stage.canvas.classList.toggle("live", on > 0.5); this.stage.canvas.tabIndex = on > 0.5 ? 0 : -1;
    if (on < 0.5 && this.stage.canvas.style.cursor) this.stage.canvas.style.cursor = "";
    if (on < 0.5 && this.stage.picked) { this.stage.picked = null; this.describe(null); }
    if (on > 0.6 && this.wants) { const p = this.stage.parts.get(this.wants); this.wants = null; if (p) { this.describe(p); this.card.focus({ preventScroll: true }); } }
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
    // the parts chosen come forward as the scene arrives and go back as it leaves; the case is the slider's all the way through
    const m = this.stage.mix, chosen: Look = { ...l, focus: this.show, fade: 1, trace: this.show === "found" ? 0.35 : 0.07, faces: 0 };
    if (this.show) { this.stage.mix = { a: { ...(m?.a ?? l), shell: l.shell }, b: chosen, t: on }; l.fade = mix(l.fade, 1); }
    else if (m) this.stage.mix = { a: { ...m.a, shell: l.shell }, b: { ...m.b, shell: l.shell }, t: m.t };
  }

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
      if (this.show === "found") { this.card.innerHTML = `<h3>What was found</h3><p>These thirty wheels are in the fragments, most of them broken. The other thirty-nine are worked out from them, from the inscriptions, and from the sky.</p>`; return; }
      this.card.innerHTML = `<h3>Sixty-nine wheels</h3><p>Thirty were found, thirty-nine are proposed. Between them they have ${TEETH.toLocaleString("en-US")} teeth, and in solid bronze they would weigh about ${GRAMS} grams. Pick one.</p>`;
      return;
    }
    const g = gear(id), was = (found: boolean, s = found ? "Found in the wreck" : "Proposed, not found") => `<p class="was ${found ? "found" : ""}">${s}</p>`;
    if (!g) {
      const names: Record<string, [string, string, boolean?, string?]> = {
        front_plate: ["Front plate", "Carries the zodiac and calendar rings.", true, "Found in the wreck, in part"], back_plate: ["Back plate", "Carries the two spiral dials and, beside the lower one, short notes on the eclipses it predicts.", true, "Found in the wreck, in part"],
        zodiac_ring: ["Zodiac ring", "Twelve signs of 30 degrees, starting from the Ram.", true, "Found in the wreck, in part"], calendar_ring: ["Calendar ring", "The Egyptian year. It lifts off, so it can be slipped a day every four years, and a pin on its back drops into one of 365 holes.", true, "Found in the wreck, in part"],
        back_upper_dial: ["19-year calendar", "A spiral of 235 months in five turns.", true, "Found in the wreck, in part"], back_lower_dial: ["Eclipse spiral", "223 months in four turns, with a mark where an eclipse is possible.", true, "Found in the wreck, in part"],
        parapegma_upper: ["Star calendar, upper plate", "When which stars rise and set.", true, "Found in the wreck, in part"], parapegma_lower: ["Star calendar, lower plate", "When which stars rise and set.", true, "Found in the wreck, in part"],
        calendar_clip: ["Clip", "One of four around the calendar ring, as the 2021 team draws them. They hold the ring down and let it be lifted out."],
        thumb_catch: ["Thumb catch", "One of four at the corners of the front plate. Behind each, a bolt slides across the joint and holds the plate to the star calendar, as the 2021 team draws it. One of the four survives, at the lower left. This one follows it.", false],
        thumb_catch_2: ["Thumb catch", "It came up in Fragment C with its bolt, which slides across the joint and holds the front plate to the star calendar. The other three corners follow it, as the 2021 team draws them.", true],
        // what holds the wheels: Freeth et al. 2021, supplement 5.2, 5.3 and 6.2
        pillars: ["Pillars", "Four short and four long, standing on the main wheel to carry the plates in front of it. Two of each survive, one of the long ones only as a stump, and marks on the wheel show where the others stood.", true, "Found in the wreck, in part"],
        strap: ["Strap", "A straight plate on the four short pillars. It rides round on the main wheel and carries wheels for Mercury and Venus.", false],
        d_plate: ["D-plate", "It came up in Fragment D, a lump of its own. In the 2021 model it holds the last two wheels for Venus against the back of the Strap.", true, "Found in the wreck, in part"],
        circular_plate: ["Circular Plate", "A round plate on the four long pillars. It carries the wheels for Mars, Jupiter, Saturn and the uneven Sun.", false],
        sub_plate: ["Sub-Plate", "Fixed just behind the front dials. It holds still the wheel of 56 that the Sun, Mars, Jupiter and Saturn all roll round.", false],
        main_plate: ["Main Plate", "Fixed in the middle of the box, behind the main wheel. The wheels that work the back dials turn in it. Its full outline here is ours.", true, "Found in the wreck, in part"],
        fixed_tube: ["Fixed tube", "Runs through the middle of the main wheel without turning. Its front end is lost. In the 2021 model that end holds still two wheels: one that Mercury and Venus roll round, and one for the Dragon Hand.", true, "Found in the wreck, in part"],
        mercury_ptr: ["Mercury's arm", "Slotted, and pushed by a pin on Mercury's wheel.", false], venus_ptr: ["Venus's arm", "Slotted, and pushed by a pin on Venus's wheel.", false], true_sun_ptr: ["The Sun's arm", "Slotted, and pushed by an off-center pin.", false],
      };
      const [t, s, found, how] = names[id] ?? names[p.id] ?? names[id.replace(/_\d$/, "")] ?? ["Part of the case", "Its look is a guess: hardly any wood survives."];
      this.card.innerHTML = `<h3>${t}</h3>${found === undefined ? "" : was(found, how)}<p>${s}</p>`;
      return;
    }
    const m = size(id), node = this.stage.graph.get(id);
    const { rate, carried, fixed } = node ? ownTurn(node) : { rate: 0, carried: false, fixed: true };
    const speed = fixed ? "Never" : (Math.abs(rate - 1) < 1e-6 ? "once a year" : rate > 1 ? `${rate.toFixed(rate < 10 ? 2 : 1)} times a year` : `once in ${(1 / rate).toFixed(1)} years`) + (carried ? ", on its own arbor" : "");
    const mates = MESHES.filter((x) => x.includes(id)).map(([a, b]) => (a === id ? b : a));
    const rows: [string, string][] = [["Teeth", String(g.teeth)]];
    if (m) rows.push(["Across", `${m.across.toFixed(1)} mm`], ["Thick", `${m.thick.toFixed(1)} mm`], ["Weight", `${m.grams.toFixed(m.grams < 10 ? 1 : 0)} g in bronze`]);
    rows.push(["Turns", speed]);
    if (mates.length) rows.push(["Meshes with", mates.map((x) => `<button type="button" data-id="${x}">${partName(x)}</button>`).join(" ")]);
    const found = g.status === "surviving", other = p.id !== id && p.found !== found;            // a hand, ring or axle picked on a wheel need not share the wheel's fate
    this.card.innerHTML = `<h3>${wheelName(id)}</h3>${was(found, other ? `This wheel ${found ? "was found in the wreck" : "is proposed"}. The part picked on it ${p.found ? "was found" : "is proposed"}.` : undefined)}<p>${fixed ? "Held still. The wheels that ride round it turn because it doesn't." : jobs(id).slice(0, 2).join(" ")}</p><dl>${rows.map(([a, b]) => `<div${a === "Thick" ? ' class="thick"' : ""}><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
    this.wire();
  }
  private wire(): void {
    for (const b of this.card.querySelectorAll<HTMLButtonElement>("[data-id]")) b.addEventListener("click", () => { this.describe(this.stage.parts.get(b.dataset.id!) ?? null); this.card.focus({ preventScroll: true }); });      // the button pressed is gone with the old card
  }
  static readonly count = GEARS.length;
}
