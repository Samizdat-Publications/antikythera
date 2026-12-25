/** The bench: match a cycle of the sky with pairs of gears, and see how far off you drift. */
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
const MIN = 12, MAX = 223, YEAR = 365.24219;
type Pair = [number, number];
interface Goal { id: string; name: string; value: number; what: string; unit: string; machine: Pair[] }
const cycles = (days: number) => YEAR / days;
/** Periods in days, modern mean values (tropical month; synodic periods of the planets). */
export const GOALS: Goal[] = [
  { id: "moon", name: "the Moon round the zodiac", value: cycles(27.321582), what: "trips a year", unit: "The Moon", machine: [[64, 38], [48, 24], [127, 32]] },
  { id: "mercury", name: "Mercury's cycle", value: cycles(115.8775), what: "cycles a year", unit: "Mercury", machine: [[51, 72], [89, 20]] },
  { id: "venus", name: "Venus's cycle", value: cycles(583.9214), what: "cycles a year", unit: "Venus", machine: [[51, 44], [34, 63]] },
  { id: "mars", name: "Mars's cycle", value: cycles(779.9361), what: "cycles a year", unit: "Mars", machine: [[56, 64], [38, 71]] },
  { id: "jupiter", name: "Jupiter's cycle", value: cycles(398.884), what: "cycles a year", unit: "Jupiter", machine: [[56, 64], [45, 43]] },
  { id: "saturn", name: "Saturn's cycle", value: cycles(378.0919), what: "cycles a year", unit: "Saturn", machine: [[56, 52], [61, 68]] },
];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export function largestPrime(n: number): number { let m = 1; for (let f = 2; f * f <= n; f++) while (n % f === 0) { m = f; n /= f; } return n > 1 ? n : m; }
/** The convergents of a number's continued fraction, up to a denominator. */
export function convergents(x: number, most: number): [number, number][] {
  const out: [number, number][] = [];
  let [h0, h1, k0, k1] = [0, 1, 1, 0], v = x;
  for (let i = 0; i < 12; i++) {
    const a = Math.floor(v);
    [h0, h1] = [h1, a * h1 + h0]; [k0, k1] = [k1, a * k1 + k0];
    if (k1 > most) break;
    out.push([h1, k1]);
    if (v - a < 1e-9) break;
    v = 1 / (v - a);
  }
  return out;
}
/** Degrees a ratio strays from the real cycle in a century. */
export const drift = (ratio: number, real: number) => Math.abs(ratio - real) * 36000;
const degrees = (d: number) => (d < 0.095 ? "under 0.1°" : d < 100 ? `${d.toFixed(1)}°` : d < 540 ? `${Math.round(d)}°` : `${d < 3600 ? (d / 360).toFixed(1) : Math.round(d / 360).toLocaleString("en-US")} turns`);

export function startLab(): void {
  let goal = GOALS[0], pairs: Pair[] = [[60, 30], [60, 30], [100, 30]];
  const sel = $<HTMLSelectElement>("#goal");
  for (const g of GOALS) sel.append(new Option(g.name, g.id));
  const box = $("#pairs"), result = $("#result"), canvas = $<HTMLCanvasElement>("#gears");
  const START: Record<string, Pair[]> = { moon: [[60, 30], [60, 30], [100, 30]], mercury: [[60, 40], [60, 30]], venus: [[50, 80]], mars: [[45, 100]], jupiter: [[90, 100]], saturn: [[96, 100]] };

  const ratio = () => pairs.reduce((r, [a, b]) => (r * a) / b, 1);
  function build(): void {
    box.replaceChildren(...pairs.map((pr, i) => {
      const row = document.createElement("fieldset");
      row.className = "pair";
      row.innerHTML = `<legend>Pair ${i + 1}</legend>` + (["Driver", "Driven"] as const).map((n, j) => `<label>${n} <input type="number" min="${MIN}" max="${MAX}" step="1" inputmode="numeric" value="${pr[j]}" aria-label="${n} of pair ${i + 1}, teeth" /><input type="range" min="${MIN}" max="${MAX}" step="1" value="${pr[j]}" tabindex="-1" aria-hidden="true" /></label>`).join("");
      const inputs = [...row.querySelectorAll("input")];
      inputs.forEach((el, k) => {
        el.addEventListener("input", () => { const v = Math.round(Number(el.value)); if (v >= MIN && v <= MAX) { pr[k >> 1] = v; inputs[k ^ 1].value = String(v); score(); } });
        el.addEventListener("change", () => { el.value = String(pr[k >> 1]); });
      });
      return row;
    }));
    $<HTMLButtonElement>("#add-pair").disabled = pairs.length >= 4;
    $<HTMLButtonElement>("#drop-pair").disabled = pairs.length <= 1;
    score();
  }
  function score(): void {
    const r = ratio(), off = drift(r, goal.value), theirs = drift(goal.machine.reduce((q, [a, b]) => (q * a) / b, 1), goal.value);
    let n = 1, d = 1;
    for (const [a, b] of pairs) { n *= a; d *= b; }
    const k = gcd(n, d); n /= k; d /= k;
    const verdict = off < theirs * 0.98 ? "Closer than the machine." : off <= theirs * 1.02 ? "Level with the machine." : `The machine manages ${degrees(theirs)}.`;
    result.innerHTML = [["Your fraction", `${n.toLocaleString("en-US")}/${d.toLocaleString("en-US")}`], ["As a number", r.toFixed(5)], ["You want", goal.value.toFixed(5)], ["Off after 100 years", `${degrees(off)}. ${verdict}`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
    result.classList.toggle("hot", off <= theirs * 1.02);
    draw();
  }
  function pick(id: string): void {
    goal = GOALS.find((g) => g.id === id)!; pairs = START[id].map((q) => [...q] as Pair);
    $("#goal-note").textContent = `${goal.unit} makes ${goal.value.toFixed(5)} ${goal.what}. Your last wheel has to do the same when the first one turns once a year.`;
    $("#ladder tbody").innerHTML = convergents(goal.value, 1200).filter(([a, b]) => a > 1 || b > 1).map(([a, b]) => `<tr><td>${a}/${b}</td><td>${degrees(drift(a / b, goal.value))}</td><td>${Math.max(largestPrime(a), largestPrime(b))}</td></tr>`).join("")
      + (() => { const [a, b] = goal.machine.reduce(([x, y], [u, v]) => [x * u, y * v], [1, 1]), k = gcd(a, b); return `<tr class="theirs"><td>${a / k}/${b / k}, the machine</td><td>${degrees(drift(a / b, goal.value))}</td><td>${Math.max(largestPrime(a / k), largestPrime(b / k))}</td></tr>`; })();
    build();
  }
  sel.addEventListener("change", () => pick(sel.value));
  $("#add-pair").addEventListener("click", () => { pairs.push([40, 40]); build(); });
  $("#drop-pair").addEventListener("click", () => { pairs.pop(); build(); });
  $("#reveal").addEventListener("click", () => { pairs = goal.machine.map((q) => [...q] as Pair); build(); });

  // the wheels themselves, at true relative size, turning at true relative speed
  let turn = 0, seen = false, last = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  function draw(): void {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const x = canvas.getContext("2d")!;
    // each pair meshes along a line; pairs share an axle, so the train walks to the right, bending up and down
    const at: { x: number; y: number; n: number; a: number; layer: number }[] = [];
    let px = 0, py = 0, angle = turn;
    pairs.forEach(([a, b], i) => {
      const bend = (i % 2 ? 1 : -1) * 0.5, gap = (a + b) / 2;
      at.push({ x: px, y: py, n: a, a: angle, layer: i });
      const nx = px + gap * Math.cos(bend), ny = py + gap * Math.sin(bend);
      const out = -angle * (a / b) + bend * (1 + a / b) + Math.PI + Math.PI / b;
      at.push({ x: nx, y: ny, n: b, a: out, layer: i });
      px = nx; py = ny; angle = out;
    });
    const l = Math.min(...at.map((g) => g.x - g.n / 2)), r = Math.max(...at.map((g) => g.x + g.n / 2)), t = Math.min(...at.map((g) => g.y - g.n / 2)), b = Math.max(...at.map((g) => g.y + g.n / 2));
    const s = Math.min((w - 24) / (r - l), (h - 24) / (b - t), 2.6);
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    x.translate(w / 2 - (s * (l + r)) / 2, h / 2 - (s * (t + b)) / 2);
    const order = [...at].sort((p, q) => q.n - p.n);
    for (const g of order) {
      const R = (g.n / 2) * s, tooth = Math.min(1.1 * s, R * 0.2);
      x.beginPath();
      for (let i = 0; i < g.n; i++) { const a0 = g.a + (i / g.n) * Math.PI * 2, half = Math.PI / g.n; x.lineTo(g.x * s + (R + tooth) * Math.cos(a0), g.y * s + (R + tooth) * Math.sin(a0)); x.lineTo(g.x * s + (R - tooth) * Math.cos(a0 + half), g.y * s + (R - tooth) * Math.sin(a0 + half)); }
      x.closePath();
      x.fillStyle = ["#b9803f", "#cc9450", "#a97236", "#d6a363"][g.layer % 4]; x.strokeStyle = "#0d2f30"; x.lineWidth = 1; x.fill(); x.stroke();
      x.beginPath(); x.moveTo(g.x * s, g.y * s); x.lineTo(g.x * s + R * 0.78 * Math.cos(g.a), g.y * s + R * 0.78 * Math.sin(g.a)); x.strokeStyle = "#0d2f3088"; x.lineWidth = Math.max(1.5, R * 0.04); x.stroke();
    }
    x.fillStyle = "#0d2f30"; x.textAlign = "center"; x.textBaseline = "middle";
    at.forEach((g, i) => {
      // two wheels on one axle would write their counts on top of each other: the larger one's goes out on its rim
      const mate = i % 2 ? at[i + 1] : at[i - 1], R = (g.n / 2) * s, r = mate ? (mate.n / 2) * s : 0, f = Math.max(11, Math.min(20, Math.max(R, r) * 0.4));
      const out = !mate || R < r || (R === r && i % 2) ? 0 : R - r > f * 2.4 ? (R + r) / 2 : R + f * 1.3;
      const cy = g.y * s - out;
      x.beginPath(); x.arc(g.x * s, cy, f * 1.05, 0, 7); x.fillStyle = "#e4ede7"; x.fill();
      x.fillStyle = "#0d2f30"; x.font = `700 ${f}px Commissioner, sans-serif`; x.fillText(String(g.n), g.x * s, cy + 1);
    });
  }
  const run = (t: number) => { if (!seen) return; if (!still.matches) { turn += Math.min(0.05, (t - last) / 1000) * 0.32; draw(); } last = t; requestAnimationFrame(run); };
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { last = performance.now(); draw(); requestAnimationFrame(run); } }).observe(canvas);
  addEventListener("resize", draw);
  pick("moon");
}
