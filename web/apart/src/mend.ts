/** Finish the broken wheel: some teeth of a wheel survive; find the count that lines up with all of them, then see what the number was for. */
import { drag } from "./drag";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Broken { id: string; teeth: number; kept: number; start: number; range: [number, number]; slack: number; name: string; told: string; fits?: string; ask?: string }
/** Tooth counts are the model's. How much is left of each is made up for practice, except r1, which does have all but three of its teeth (Freeth et al. 2021). */
export const WHEELS: Broken[] = [
  { id: "c1", teeth: 38, kept: 13, start: 28, range: [20, 60], slack: 0.16, name: "38 is twice 19.",
    told: "Wait 19 years and the full moons fall on the same dates again. The makers built that 19 into this small wheel, which helps carry the Moon round the dial." },
  { id: "d2", teeth: 127, kept: 34, start: 104, range: [90, 160], slack: 0.16, name: "127 is half of 254.",
    told: "The Moon goes round the zodiac 254 times in those 19 years. And 127 is prime: no set of smaller wheels multiplies up to it, so somebody had to divide a circle into 127 and file every tooth." },
  { id: "e3", teeth: 223, kept: 37, start: 186, range: [170, 270], slack: 0.37, name: "223 is the eclipse number.",
    told: "Eclipses come round again after 223 lunar months. Only one of the counts that fit means anything in the sky, so that is the one. Through a few smaller wheels, this one drives the eclipse hand on the back.",
    fits: "It fits. So do its neighbors: anything from 221 to 225 lines up, because this piece is short and worn. The metal can't settle it.", ask: "Ask the sky" },
  { id: "r1", teeth: 63, kept: 60, start: 50, range: [40, 90], slack: 0.16, name: "63 fits Venus.",
    told: "This one was found on its own, in a separate lump, with nothing left of the wheels it turned with. The front cover names a 462-year cycle for Venus, and 63 and 462 share the factors 3 and 7. That is part of why Freeth's team put it in Venus's gears." },
];

/** How far tooth i of a wheel of `real` teeth sits from the nearest tooth of a wheel of `guess`, in teeth, when the first ones are lined up. */
export const miss = (i: number, real: number, guess: number): number => { const x = (i * guess) / real; return Math.abs(x - Math.round(x)); };
/** How many teeth line up, counted from the first until one does not: the only count that always grows as the guess gets closer. */
export const lined = (w: Broken, guess: number): number => { let n = 0; while (n < w.kept && miss(n, w.teeth, guess) <= w.slack) n++; return n; };
export const fits = (w: Broken, guess: number): boolean => lined(w, guess) === w.kept;

const INK = "#0d2f30", RUST = "#5d8273", RUST_DARK = "#33544b", NEW = "#dcb67c";

export function startMend(show: (id: string) => void): void {
  const canvas = $<HTMLCanvasElement>("#broken"), slide = $<HTMLInputElement>("#count"), out = $("#count-out"), say = $("#mend-say"), told = $("#told"), where = $("#mend-which");
  const next = $<HTMLButtonElement>("#mend-next"), see = $<HTMLButtonElement>("#mend-see"), ask = $<HTMLButtonElement>("#mend-ask"), fewer = $<HTMLButtonElement>("#fewer"), more = $<HTMLButtonElement>("#more");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let at = 0, guess = WHEELS[0].start, solved = false, open = 0, turn = 0, seen = false, last = 0, busy = false;
  let pits: [number, number, number][] = [], rim: number[] = [];
  const wheel = () => WHEELS[at];

  function load(i: number): void {
    at = i; solved = false; open = 0; turn = 0;
    const w = wheel();
    guess = w.start;
    let seed = w.teeth * 7919;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    pits = Array.from({ length: 900 }, () => [rnd(), rnd(), rnd()]);
    rim = Array.from({ length: 48 }, () => rnd());
    slide.min = String(w.range[0]); slide.max = String(w.range[1]); slide.value = String(guess);
    for (const e of [slide, fewer, more]) e.disabled = false;
    where.textContent = `Wheel ${i + 1} of ${WHEELS.length}. ${w.kept} teeth left.`;
    told.hidden = true; ask.hidden = true;
    tell(); wake();
  }
  /** `done`: the hand has come to rest there. Passing over the answer on the way to somewhere else does not count. */
  function set(n: number, done = true): void {
    if (solved) return;
    const w = wheel();
    guess = Math.round(clamp(n, ...w.range)); slide.value = String(guess);
    tell();
    if (fits(w, guess)) { if (w.fits) { say.textContent = w.fits; ask.textContent = w.ask!; ask.hidden = false; } else if (done && guess === w.teeth) solve(); } else ask.hidden = true;
    wake();
  }
  function tell(): void {
    const w = wheel(), n = lined(w, guess);
    out.textContent = String(guess);
    say.textContent = n === w.kept ? "Every tooth lines up." : `${n === 1 ? "Only the first tooth lines" : `The first ${n} teeth line`} up. After that the drawn teeth are too ${guess < w.teeth ? "wide" : "narrow"}.`;
  }
  function solve(): void {
    const w = wheel(), had = document.activeElement;
    solved = true; guess = w.teeth; slide.value = String(guess); for (const e of [slide, fewer, more]) e.disabled = true; out.textContent = String(guess); ask.hidden = true;
    say.textContent = "Every tooth lines up.";
    $("#told-h").textContent = w.name; $("#told-p").textContent = w.told;
    next.textContent = at < WHEELS.length - 1 ? "Next wheel" : "Start again";
    told.hidden = false;
    if (had === slide || had === fewer || had === more || had === ask) told.focus({ preventScroll: true });       // they have just gone out of use
    if (still.matches) open = 1;
    wake();
  }
  slide.addEventListener("input", () => set(Number(slide.value), false));
  slide.addEventListener("change", () => set(Number(slide.value)));
  fewer.addEventListener("click", () => set(guess - 1));
  more.addEventListener("click", () => set(guess + 1));
  ask.addEventListener("click", solve);
  next.addEventListener("click", () => { load((at + 1) % WHEELS.length); slide.focus({ preventScroll: true }); if (canvas.getBoundingClientRect().top < 40) canvas.scrollIntoView(); });
  see.addEventListener("click", () => show(wheel().id));
  // a hand on the picture works too: drag sideways to add or take away teeth
  let n = 0;
  drag(canvas, { start: () => { n = guess; return !solved; }, move: (_, dx) => set(n += dx / 12, false), end: () => set(guess) });

  /** One tooth's outline from its centre angle, for a wheel of radius 1. */
  const tooth = (x: Path2D, a: number, n: number, first: boolean) => {
    const half = Math.PI / n, top = 1 + 2.2 / n, low = 1 - 2.6 / n;
    const p = (r: number, q: number): [number, number] => [r * Math.cos(q), r * Math.sin(q)];
    if (first) x.moveTo(...p(low, a - half)); else x.lineTo(...p(low, a - half));
    x.lineTo(...p(top, a - half * 0.16)); x.lineTo(...p(top, a + half * 0.16)); x.lineTo(...p(low, a + half));
  };

  function draw(): void {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    const x = canvas.getContext("2d")!, W = wheel(), N = W.teeth;
    // the piece sits at the top of the wheel; its first tooth, on the left, is where both wheels are lined up
    const arc = (W.kept / N) * TAU, a0 = -Math.PI / 2 - arc / 2 + Math.PI / N, whole = arc > 4.5;
    const inner = whole ? 0.3 : 0.7;
    const box = whole ? [-1.06, 1.06, -1.06, 1.06] : [-Math.sin(Math.min(Math.PI / 2, arc / 2)) * 1.04, Math.sin(Math.min(Math.PI / 2, arc / 2)) * 1.04, -1.05, -Math.cos(arc / 2) * inner + 0.04];
    const near = Math.min((w * 0.9) / (box[1] - box[0]), (h * 0.84) / (box[3] - box[2])), full = Math.min(w, h) / 2.14;
    const t = open * open * (3 - 2 * open);
    const s = Math.exp(lerp(Math.log(near), Math.log(full), t));
    const cy = lerp(-near * ((box[2] + box[3]) / 2), 0, t);
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    x.translate(w / 2, h / 2 + cy); x.scale(s, s);
    x.lineJoin = "round";
    const spin = turn;

    // the whole wheel, as a drawing while it is a guess and in new bronze once it is right
    const ghost = new Path2D();
    for (let i = 0; i < guess; i++) tooth(ghost, a0 + (i / guess) * TAU, guess, !i);
    ghost.closePath();
    x.save(); x.rotate(spin);
    if (t > 0) { x.globalAlpha = t; x.fillStyle = NEW; x.fill(ghost); x.globalAlpha = 1; }

    // what is left of the real one
    const piece = new Path2D();
    for (let i = 0; i < W.kept; i++) tooth(piece, a0 + (i / N) * TAU, N, !i);
    const a1 = a0 + ((W.kept - 0.5) / N) * TAU, b0 = a0 - Math.PI / N;
    if (whole) for (let i = 0; i <= 8; i++) {                                           // nearly all there: only a bite out of the rim
      const q = i / 8, r = lerp(1 - 2.6 / N, 0.8 + rim[i] * 0.07, clamp(Math.min(q, 1 - q) * 6)), a = lerp(a1, b0 + TAU, q);
      piece.lineTo(r * Math.cos(a), r * Math.sin(a));
    } else for (let i = 0; i <= 40; i++) {                                              // the break, ragged but the same each time
      const q = i / 40, edge = Math.min(q, 1 - q) * 40, r = lerp(1 - 2.6 / N, inner + (rim[i % 48] - 0.5) * 0.09, clamp(edge / 3));
      const a = lerp(a1, b0, q) + (rim[(i + 17) % 48] - 0.5) * 0.02;
      piece.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    piece.closePath();
    const body = x.createRadialGradient(0, 0, whole ? 0.05 : inner, 0, 0, 1);
    body.addColorStop(0, RUST_DARK); body.addColorStop(0.35, RUST); body.addColorStop(1, "#7a9d8c");
    x.fillStyle = body; x.fill(piece);
    x.save(); x.clip(piece);
    for (const [u, v, k] of pits) {
      const a = lerp(b0, a1, u), r = whole ? Math.sqrt(v) : lerp(inner - 0.05, 1, v), big = k > 0.94 ? 5 : 1;
      x.globalAlpha = (0.12 + ((k * 7) % 1) * 0.3) / Math.sqrt(big); x.fillStyle = k > 0.6 ? "#a9c4b0" : k > 0.22 ? "#264740" : "#8f6a3a";
      x.beginPath(); x.ellipse(r * Math.cos(a), r * Math.sin(a), (0.002 + ((k * 13) % 1) * 0.007) * big, (0.002 + ((v * 17) % 1) * 0.005) * big, u * 97, 0, TAU); x.fill();
    }
    x.globalAlpha = 1;
    // a tooth that lines up shows its bronze
    const run = solved ? W.kept : lined(W, guess);
    const metal = x.createRadialGradient(0, 0, 1 - 7 / N, 0, 0, 1 + 2.2 / N);
    metal.addColorStop(0, "#9a5f1f"); metal.addColorStop(1, "#d08f42");
    for (let i = 0; i < run; i++) {
      const a = a0 + (i / N) * TAU, one = new Path2D();
      tooth(one, a, N, true); one.lineTo((1 - 7 / N) * Math.cos(a + Math.PI / N), (1 - 7 / N) * Math.sin(a + Math.PI / N)); one.lineTo((1 - 7 / N) * Math.cos(a - Math.PI / N), (1 - 7 / N) * Math.sin(a - Math.PI / N)); one.closePath();
      x.fillStyle = metal; x.fill(one);
    }
    x.restore();
    x.globalAlpha = 1; x.lineWidth = 1.2 / s; x.strokeStyle = RUST_DARK; x.stroke(piece);
    x.lineWidth = lerp(1.5, 1, t) / s; x.strokeStyle = INK; x.globalAlpha = lerp(0.85, 0.5, t); x.stroke(ghost);
    x.globalAlpha = 0.55; x.beginPath(); x.arc(0, 0, whole || t > 0.5 ? 0.11 : 0.05, 0, TAU);
    if (t > 0.5) { x.globalAlpha = 1; x.fillStyle = "#e4ede7"; x.fill(); }
    x.stroke();
    x.restore();
  }

  function tick(now: number): void {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    let more = false;
    if (solved && open < 1) { open = Math.min(1, open + dt / 1.3); more = true; }
    if (solved && open >= 1 && !still.matches) { turn += (dt * 14) / wheel().teeth; more = true; }
    draw();
    if (more && seen) requestAnimationFrame(tick); else busy = false;
  }
  function wake(): void { if (busy || !seen) return; busy = true; last = performance.now(); requestAnimationFrame(tick); }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
  addEventListener("resize", wake);
  load(0);
}
