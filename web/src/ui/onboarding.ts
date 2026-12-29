/**
 * Onboarding walkthrough: a sequence of steps that explain the machine, each
 * driving the scene (camera, crank, x-ray, isolated trains) and pointing at the
 * relevant panel, with optional narration from web/public/audio/tour.json.
 */
import { FOUND_YEARS } from "../scene/fragment";

export interface StepHooks {
  view(name: string): void;
  setYears(y: number): void;
  play(on: boolean, speedYearsPerSec?: number): void;
  xray(on: boolean): void;
  isolate(ids: string[]): void;
  /** the thirty wheels found in the fragments, the other thirty-nine as ghosts */
  survives(on: boolean): void;
  focus(selector: string | null): void;
  jumpNextLunarEclipse(): void;
  setEpoch(id: string): void;
  /** the CT scan of Fragment A over the reconstruction: 0 = model only, 1 = the corroded original only */
  fragment(opacity: number): void;
  /** the Sky view on the stage */
  sky(on: boolean): void;
  /** the room's light: "spot" brings it down around the exhibit, "bench" lights the wheels at the back from one side */
  mood(name: "room" | "spot" | "bench"): void;
  /** put the scene back the way a visitor expects after the tour */
  reset(): void;
}

export interface Step {
  id: string;
  title: string;
  body: string;
  clip?: string;              // id in tour.json
  run(h: StepHooks): void;
}

const LUNAR_TRAIN = ["b2", "c1", "c2", "d1", "d2", "e2", "e5", "k1", "k2", "e6", "e1", "b3", "l1", "l2", "m1", "m3", "e3"];

export const STEPS: Step[] = [
  {
    id: "welcome", title: "A machine that models the sky", clip: "welcome",
    body: "This is a working reconstruction of the Antikythera mechanism, the geared astronomical calculator pulled from a Roman-era shipwreck in 1901. Thirty of its gears survive in the fragments, most with their tooth counts estimated from broken rims in the X-ray scans; the other thirty-nine follow the model Tony Freeth's team at UCL published in 2021. Sixty-six of them turn here, at the ratios their teeth give, and three are held still for others to roll round, so every pointer moves as that model says the bronze would have.",
    run: (h) => { h.mood("room"); h.sky(false); h.fragment(0); h.isolate([]); h.xray(false); h.view("iso"); h.setYears(0); h.play(false); h.focus(null); },
  },
  {
    id: "found", title: "What the divers found", clip: "discovery",
    body: "In 1901 sponge divers working a Roman-era wreck off Antikythera brought up a corroded lump of bronze. It lay unregarded until May 1902, when Spyridon Stais, visiting the museum his cousin Valerios directed, noticed a gearwheel in it. Today it is 82 fragments, about a third of the machine, in the National Archaeological Museum in Athens. This is Fragment A, the largest, from a CT scan of the original: two thousand years of seawater have turned the metal to a crust of corrosion, but the four spokes of the main wheel still show through it.",
    run: (h) => { h.mood("spot"); h.sky(false); h.isolate([]); h.xray(false); h.play(false); h.setYears(FOUND_YEARS); h.fragment(1); h.view("fragment"); h.focus(null); },
  },
  {
    id: "xray", title: "Seeing inside the corrosion", clip: "xray",
    body: "In 2005 an eight-tonne X-ray machine was shipped to Athens and scanned the fragments slice by slice. Inside the crust were the gears, their teeth countable where the rims survive, and thousands of letters of Greek, many of them read for the first time since antiquity. Here the reconstruction is laid inside the scan so the wheels show through the corrosion.",
    run: (h) => { h.mood("spot"); h.sky(false); h.survives(true); h.play(false); h.setYears(FOUND_YEARS); h.fragment(0.45); h.xray(true); h.view("fragment"); h.focus(null); },
  },
  {
    id: "crank", title: "One crank, one year", clip: "crank",
    body: "Everything starts at the crank on the right. It turns a 48-tooth crown wheel against the 223-tooth main wheel: about four and two-thirds turns of the crank move the main wheel once round, which is one year. Every other pointer is geared off that single rotation.",
    run: (h) => { h.mood("room"); h.fragment(0); h.xray(false); h.isolate(["a1", "b1"]); h.view("crank-input"); h.play(true, 0.0821918); h.focus("#panel-crank"); },
  },
  {
    id: "epoch", title: "Why everything is counted from an epoch", clip: "epoch",
    body: "The machine has no clock inside it. It was set by hand once, on one particular day, and after that it only counts turns. That day is the epoch. Nothing on the bronze states it, so scholars have inferred it, by different methods. Carman and Evans, and Freeth, both in 2014, arrived at the full moon of 12 May 205 BC for the start of the Saros dial, both from the eclipse glyphs, and Freeth with the caution that his model is not exact; Voulgaris and colleagues argue for the eclipse of 22 Dec 178 BC. Switch to it and every dial moves to that date on Freeth's eclipse cycle; their proposal begins the cycle itself there, so this is not a test of it. The epoch is a setting, not the day it was made: the wreck went down around 70 to 60 BC. Because the machine only knows turns, dates here are written as years since epoch, and its errors grow the further you crank from it.",
    run: (h) => { h.fragment(0); h.isolate([]); h.xray(false); h.play(false); h.setYears(0); h.view("front"); h.focus("#epoch"); },
  },
  {
    id: "zodiac", title: "The front dial is the sky", clip: "zodiac",
    body: "The inner ring is the zodiac, twelve signs of 30°. The outer ring names the months of the Egyptian calendar, with its 365 days as the 2021 model has it; the owner could slip it round a day every four years. A count of the holes beneath the ring has been read as 354, a lunar year, but that reading is disputed, and this copy keeps the 365-day ring. The date pointer, on its narrow ring, reads the calendar; the true-Sun pointer, rising from its golden sphere, reads the zodiac. The plates above and below carry the parapegma, a list of star risings and settings keyed to letters on the dial.",
    run: (h) => { h.isolate([]); h.xray(false); h.view("front-close"); h.play(false); h.focus("#front-dl"); },
  },
  {
    id: "moon", title: "The Moon and its phase", clip: "moon",
    body: "The moon pointer is driven through three pairs of gears, 64 on 38, 48 on 24 and 127 on 32, whose counts multiply out to exactly 254/19: in nineteen years the Moon circles the zodiac 254 times, the Metonic relation. The little ball in the window of the round cap, half pale and half dark, turns once a lunar month, driven by a differential between the mean Sun, taken off the main wheel, and the Moon, showing the phase. Watch it now at a month per second. The Moon in the column is lit the way the ball is; its face is the near side as NASA's LROC cameras mapped it.",
    run: (h) => { h.isolate([]); h.xray(false); h.view("front-close"); h.play(true, 0.0821918); h.focus("#moon"); },
  },
  {
    id: "pinslot", title: "The pin and slot", clip: "pinslot",
    body: "Hidden at the back are two 50-tooth gears face to face on axes offset by 1.1 mm, a pin on one riding in a slot on the other. As they turn, the slotted gear runs up to 6.5° ahead, then as far behind: the Moon hurrying near perigee and lagging near apogee. The pair rides on a 223-tooth platform that creeps round in just under nine years, so the swing follows the slowly turning lunar orbit. Nothing this intricate survives from the next thousand years.",
    run: (h) => { h.mood("bench"); h.play(true, 0.0821918); h.xray(true); h.isolate(LUNAR_TRAIN); h.view("pinslot"); h.focus("#train-lunar-anomaly"); },
  },
  {
    id: "backdials", title: "The calendars on the back", clip: "backdials",
    body: "The upper spiral is the Metonic calendar: 235 months in five turns, nineteen years. Its month names belong to a Corinthian family of calendars, most likely that of Epirus in north-west Greece. Inside it a small dial counts the four-year cycle of the games: the Isthmia, Olympia, Nemea and Pythia, and two lesser games, the Naa at Dodona and the Halieia of Rhodes. A second, conjectural dial opposite it, of which no trace survives, is given to the 76-year Callippic period. Each spiral pointer is a bar that slides through a guide on its arbor: a pin at its tip runs in the groove, and the current month is the cell just outside the pin. This scale starts at the bottom of its dial; the one below starts at the top.",
    run: (h) => { h.mood("room"); h.isolate([]); h.xray(false); h.view("back-upper"); h.play(true, 0.0821918); h.focus("#back-dl"); },
  },
  {
    id: "saros", title: "Predicting eclipses", clip: "saros",
    body: "The lower spiral is the Saros: 223 months, after which eclipses repeat. In Freeth's 2014 reconstruction fifty-one cells carry glyphs, eighteen of them surviving: Σ for a possible lunar eclipse and Η for a possible solar one, with the hour. A Saros is a third of a day longer than 6,585 days, so the small Exeligmos dial adds 0, 8 or 16 hours. The panel compares the glyph in the current cell with NASA's catalogue of real eclipses. We have jumped to the next lunar eclipse.",
    run: (h) => { h.isolate([]); h.xray(false); h.play(false); h.jumpNextLunarEclipse(); h.view("saros"); h.focus("#eclipse"); },
  },
  {
    id: "cosmos", title: "The planets", clip: "cosmos",
    body: "The 2021 reconstruction adds a cosmos on the front: rings for Mercury, Venus, the true Sun, Mars, Jupiter and Saturn, each planet with its own epicyclic module and a coloured stone. Two periods are read on the cover inscription, 462 years for Venus and 442 for Saturn; the others, and all the planetary gearing but one wheel of 63 teeth, found in Fragment D and given to Venus by the paper, are the 2021 team's reconstruction. The team also proposes that each ring was marked where the Sun stands on it at its planet's greatest elongations, stations, conjunctions and oppositions, with index letters keying those marks to the lines of the cover inscription; here they are cut where this machine puts them. Watch the red stone of Mars now, at a month a second: its pin-and-slot has the largest offset, and the ring slows, stops and runs backwards through its retrograde loop.",
    run: (h) => { h.sky(false); h.isolate([]); h.xray(false); h.view("front-close"); h.play(true, 0.0821918); h.focus("#train-mars"); },
  },
  {
    id: "sky", title: "The sky it tracks", clip: "sky",
    body: "The same machine drawn as a sky: Earth in the middle, each body where its own epicycle puts it, trailing the path it has followed. The outer planets loop backwards each time the Earth overtakes them. These are the loops a Greek epicycle predicts: the geometry Apollonius developed and Ptolemy later refined. The green ticks on the rim are the true sky, so you can see how close the bronze comes.",
    run: (h) => { h.isolate([]); h.xray(false); h.sky(true); h.play(true, 0.0821918); h.focus("#panel-cosmos"); },
  },
  {
    id: "accuracy", title: "How good was it?", clip: "accuracy",
    body: "Here a turn of the main wheel is 365¼ days, the year the machine keeps by moving its calendar ring a day every fourth year. That makes the mean Sun fall behind by only a degree in 130 years, so its band on the chart is mostly the real Sun's yearly swing about its mean. The Moon, thanks to the pin and slot, stays within about three degrees for ten years either side of the epoch; what remains is the evection and variation, which the machine does not model, and a slow drift of about a degree every twenty-two years, because 254 turns in 19 years is not quite the Moon's true rate. The planets keep the model's period relations exactly, but one epicycle each cannot follow their loops: Mars strays by up to 47°, more than a sign and a half, within ten years of the epoch, and the machine brings its loops round every 2.14 years like clockwork, where the real ones come anywhere from 2.09 to 2.21 years apart. Over three Saros cycles from May 205 BC most lunar glyphs land on real eclipses, and every solar glyph falls in a month with a solar eclipse somewhere on Earth, though many could not have been seen from Greece. One caution: these wheels are cut perfectly, and the originals were filed by hand. A 2025 simulation, using the tooth errors Edmunds estimated in 2011, argues that errors that large would have jammed it, so either the maker worked finer than the corroded remains now show, or it never ran this smoothly.",
    run: (h) => { h.sky(false); h.isolate([]); h.xray(false); h.play(false); h.view("front"); h.focus("#chart-moon"); },
  },
  {
    id: "explore", title: "Explore", clip: "explore",
    body: "Drag to orbit, scroll to zoom, hover a gear for its tooth count and rate, and click it to see its train alone. Inside lifts the plates away; Taken apart spreads the wheels out, layer by layer. Drag the crank handle to wind it by hand, or press the space bar; jump to the next eclipse, type a year, or press today and see how far twenty-two centuries have carried the pointers. Share copies a link to whatever you have set up, and save this view keeps it as a picture. Tick crank & chime in the top bar to hear it. Every pointer is driven by the gear table, and the column beside the machine holds it against the real sky.",
    run: (h) => { h.mood("room"); h.sky(false); h.fragment(0); h.isolate([]); h.xray(false); h.view("iso"); h.play(true, 0.0821918); h.focus(null); },   // leave it turning, as a museum would
  },
];

interface Manifest { clips: { id: string; file: string }[] }

export class Onboarding {
  private el: HTMLElement;
  private index = -1;
  private audio = new Audio();
  private files = new Map<string, string>();
  narrate = true;
  private fitting = false;
  onDone: (() => void) | null = null;
  /** told how far the card reaches over the stage canvas, halved: the viewer moves the picture that far right */
  onLayout: ((shiftPx: number) => void) | null = null;

  constructor(private hooks: StepHooks, private steps: Step[] = STEPS) {
    this.el = document.createElement("div");
    this.el.className = "onboard";
    this.el.setAttribute("role", "region");
    this.el.setAttribute("aria-label", "walkthrough");
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="onboard-card">
        <div class="onboard-head"><span class="onboard-step"></span><span class="onboard-mini-title"></span><span class="onboard-head-btns"><button class="onboard-min" title="fold the card away; the narration goes on" aria-label="fold the walkthrough card">–</button><button class="onboard-close" title="close" aria-label="close the walkthrough">✕</button></span></div>
        <h3 class="onboard-title"></h3>
        <p class="onboard-body" aria-live="polite"></p>
        <div class="onboard-foot">
          <label class="chk"><input type="checkbox" class="onboard-narrate" checked /> narration</label>
          <span class="onboard-keys small">← → keys · Esc closes</span>
          <button class="mini onboard-more" aria-expanded="false" hidden>more</button>
          <span class="btns"><button class="mini onboard-prev">back</button><button class="mini onboard-next">next</button></span>
        </div>
        <span class="onboard-progress"><i></i></span>
      </div>`;
    (document.getElementById("onboard-slot") ?? document.body).replaceWith(this.el);
    this.el.id = "onboard-slot";
    this.el.querySelector(".onboard-close")!.addEventListener("click", () => this.close());
    this.el.querySelector(".onboard-min")!.addEventListener("click", () => this.setFolded(!this.el.classList.contains("folded")));
    try { if (localStorage.getItem("am_tour_folded") === "1") this.setFolded(true); } catch { /* ignore */ }
    this.el.querySelector(".onboard-more")!.addEventListener("click", () => this.setOpen(!this.el.classList.contains("open")));
    this.el.querySelector(".onboard-prev")!.addEventListener("click", () => this.prev());
    this.el.querySelector(".onboard-next")!.addEventListener("click", () => this.next());
    this.el.querySelector<HTMLInputElement>(".onboard-narrate")!.addEventListener("change", (e) => {
      this.narrate = (e.target as HTMLInputElement).checked;
      if (!this.narrate) this.audio.pause(); else this.speak();
    });
    addEventListener("keydown", (e) => {
      if (this.el.hidden) return;
      // a key meant for a control is left to it: Enter on a button presses that button, the arrows move a slider
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      if (e.key === "Enter" && t && /^(BUTTON|A|SUMMARY)$/.test(t.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "Enter") this.next();
      else if (e.key === "ArrowLeft") this.prev();
      else if (e.key === "Escape") this.close();
    });
  }

  async load(base = "./audio"): Promise<void> {
    try {
      const m = (await (await fetch(`${base}/tour.json`)).json()) as Manifest;
      for (const c of m.clips) this.files.set(c.id, c.file);
    } catch { /* narration optional */ }
  }

  get active(): boolean { return !this.el.hidden; }

  /** Folded: one line (leaf, title, back/next) at the foot of the stage; the narration and the scene carry on. */
  setFolded(on: boolean): void {
    this.el.classList.toggle("folded", on);
    requestAnimationFrame(() => this.fit());
    (this.el.querySelector(".onboard-min") as HTMLButtonElement).textContent = on ? "+" : "–";
    (this.el.querySelector(".onboard-min") as HTMLButtonElement).title = on ? "open the card" : "fold the card away; the narration goes on";
    try { localStorage.setItem("am_tour_folded", on ? "1" : "0"); } catch { /* ignore */ }
  }

  /** On a phone the card shows the first lines of a leaf, so the machine can be seen above it; open, it shows them all. */
  private setOpen(on: boolean): void {
    this.el.classList.toggle("open", on);
    const b = this.el.querySelector(".onboard-more") as HTMLButtonElement;
    b.textContent = on ? "less" : "more"; b.setAttribute("aria-expanded", String(on));
    this.fit();
  }

  start(at = 0): void {
    if (!this.fitting) {
      this.fitting = true;
      const refit = () => this.fit();
      addEventListener("resize", refit);
      window.visualViewport?.addEventListener("resize", refit);
      window.visualViewport?.addEventListener("scroll", refit);
    }
    this.el.hidden = false;
    document.getElementById("begin")?.setAttribute("hidden", "");     // however it was started, the invitation has done its job
    this.index = at - 1;
    this.next();
  }

  next(): void {
    if (this.index + 1 >= this.steps.length) { this.close(); return; }
    this.index++;
    this.show();
  }

  prev(): void {
    if (this.index <= 0) return;
    this.index--;
    this.show();
  }

  /** Closing ends the walkthrough (main.ts puts the whole machine back); folding the card keeps the scene. */
  close(): void {
    this.el.hidden = true;
    this.onLayout?.(0);
    this.audio.pause();
    this.hooks.focus(null);
    try { localStorage.setItem("am_onboarded", "1"); } catch { /* ignore */ }
    this.onDone?.();
  }

  private show(): void {
    const s = this.steps[this.index];
    const ms = document.documentElement.dataset.theme === "manuscript";        // the manuscript numbers its leaves in roman
    const num = (n: number) => (ms ? roman(n) : String(n));
    this.el.querySelector(".onboard-step")!.textContent = `Walkthrough · ${num(this.index + 1)} of ${num(this.steps.length)}`;
    this.el.querySelector(".onboard-title")!.textContent = s.title;
    this.el.querySelector(".onboard-mini-title")!.textContent = s.title;
    this.el.querySelector(".onboard-body")!.textContent = s.body;
    (this.el.querySelector(".onboard-progress i") as HTMLElement).style.width = `${((this.index + 1) / this.steps.length) * 100}%`;
    (this.el.querySelector(".onboard-prev") as HTMLButtonElement).disabled = this.index === 0;
    this.el.querySelector(".onboard-next")!.textContent = this.index === this.steps.length - 1 ? "finish" : "next";
    s.run(this.hooks);
    this.speak();
    (this.el.querySelector(".onboard-body") as HTMLElement).scrollTop = 0;
    this.setOpen(false);
  }

  /**
   * Keep the whole card on screen. The stage can run past what the window shows (browser toolbars,
   * a zoomed or embedded page, a phone's address bar), which put back and next out of reach, so the
   * card is lifted by however much of it would fall below the visible area.
   */
  fit(): void {
    if (this.el.hidden) return;
    // a wide stage takes the card as a column down its left, so the prose never sits over the machine;
    // a narrow one (a phone, a small window) keeps it as a lower third
    const stage = this.el.parentElement;
    const canvas = stage?.querySelector("canvas") ?? null;
    const docked = !!stage && stage.clientWidth >= 840 && stage.clientHeight >= 500;
    this.el.classList.toggle("docked", docked);
    const body = this.el.querySelector(".onboard-body") as HTMLElement;
    (this.el.querySelector(".onboard-more") as HTMLButtonElement).hidden = docked || (!this.el.classList.contains("open") && body.scrollHeight <= body.clientHeight + 2);
    this.el.style.setProperty("--onboard-lift", "0px");
    const vv = window.visualViewport;
    const visibleBottom = vv ? vv.offsetTop + vv.height : innerHeight;
    const over = this.el.getBoundingClientRect().bottom - (visibleBottom - 12);
    if (over > 0) this.el.style.setProperty("--onboard-lift", `${Math.ceil(over)}px`);
    let shift = 0;
    if (docked && canvas && !this.el.classList.contains("folded")) {
      const r = this.el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
      shift = Math.max(0, r.right - c.left) / 2;
    }
    this.onLayout?.(shift);
  }

  private speak(): void {
    const s = this.steps[this.index];
    this.audio.pause();
    if (!this.narrate || !s?.clip) return;
    const f = this.files.get(s.clip);
    if (!f) return;
    this.audio.src = `./${f}`;
    this.audio.play().catch(() => undefined);
  }
}

/** Lower-case roman numerals, as a scribe would number a folio. */
export function roman(n: number): string {
  const t: [number, string][] = [[10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]];
  let out = "";
  for (const [v, s] of t) while (n >= v) { out += s; n -= v; }
  return out;
}

export function firstVisit(): boolean {
  try { return !localStorage.getItem("am_onboarded"); } catch { return true; }
}
