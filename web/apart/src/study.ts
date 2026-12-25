/** Problems with checks and worked answers, the downloads, and the citation. */
import { GEARS, size } from "./data";
import gearsUrl from "../../public/data/gears.json?url";

const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector(q) as T;
interface Problem { ask: string; unit: string; answer: number; within: number; near: string; work: string }
export const PROBLEMS: Problem[] = [
  { ask: "In the 2021 model Venus makes 289 cycles, from bright evening star to bright evening star, in 462 years of 365.25 days. How many days is one cycle?", unit: "days", answer: 583.9, within: 0.6,
    near: "Turn the years into days first, then share them out.",
    work: "462 × 365.25 = 168,745.5 days, shared among 289 cycles, is 583.9 days, about 19 months. The modern figure is 583.92. The 462 is written on the front cover of the machine." },
  { ask: "The Moon goes round the zodiac 254 times in 19 years. In the same 19 years, how many full moons are there?", unit: "full moons", answer: 235, within: 0,
    near: "A full moon needs the Moon to catch the Sun again, and the Sun has moved.",
    work: "The Moon has to lap the Sun. In 19 years the Moon makes 254 rounds and the Sun makes 19, so it laps the Sun 254 − 19 = 235 times. That is the number of months on the upper back dial." },
  { ask: "Saturn makes 427 cycles in 442 years. You have to build that ratio from pairs of gears. What is the largest prime you can't avoid? Some wheel has to have that many teeth, or a multiple of it.", unit: "", answer: 61, within: 0,
    near: "Factor both numbers.",
    work: "427 = 7 × 61 and 442 = 2 × 13 × 17. Nothing smaller multiplies up to 61, so some wheel must have 61 teeth or a multiple. The 2021 model has a 61-tooth wheel in Saturn's train for this reason." },
  { ask: "In the pin and slot, the two centers are 1.1 mm apart, and in the machine on this page the pin sits 9.67 mm from its own center. What is the most the slotted wheel can run ahead of the pin wheel, in degrees?", unit: "degrees", answer: 6.53, within: 0.15,
    near: "Draw the triangle: the two centers and the pin. When is the angle at the pin largest?",
    work: "The lead is the angle at the pin in the triangle formed by the two centers and the pin. By the sine rule its sine is at most 1.1/9.67, so the angle is at most arcsin(0.1138) = 6.5°. The first term of the Moon's real unevenness is 6.3°." },
  { ask: "An eclipse comes back after 223 lunar months of 29.53059 days, but not at the same time of day. How many of these cycles until it does, to within an hour or so?", unit: "cycles", answer: 3, within: 0,
    near: "Work out the days, then look at what is left after the whole ones.",
    work: "223 × 29.53059 = 6585.32 days. The third of a day left over puts the next eclipse eight hours later, a third of the way round the Earth. After three cycles, 54 years, the thirds add up to a whole day. A small dial on the back of the machine counts exactly this." },
];

export function startProblems(): void {
  const list = $("#problem-list");
  PROBLEMS.forEach((q, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<p id="q${i}">${q.ask}</p><form><input type="text" inputmode="decimal" autocomplete="off" aria-labelledby="q${i}" /><span>${q.unit}</span><button class="button small">Check</button><output aria-live="polite"></output></form><details><summary>Show the working</summary><p>${q.work}</p></details>`;
    const out = li.querySelector("output")!, inp = li.querySelector("input")!;
    li.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = parseFloat(inp.value.replace(",", "."));
      const ok = Number.isFinite(v) && Math.abs(v - q.answer) <= q.within + 1e-9;
      out.textContent = !Number.isFinite(v) ? "Type a number first." : ok ? "Right." : `Not yet. ${q.near}`;
      li.classList.toggle("right", ok);
    });
    list.append(li);
  });
}

export function startSources(): void {
  $<HTMLAnchorElement>("#dl-gears").href = gearsUrl;
  const csv = ["id,teeth,module_mm,axle,layer_z_mm,outside_diameter_mm,thickness_mm,weight_g_bronze,status", ...GEARS.map((g) => [g.id, g.teeth, g.module, g.arbor, g.z, size(g.id)?.across ?? "", size(g.id)?.thick ?? g.thick, size(g.id)?.grams ?? "", g.status].join(","))].join("\r\n");
  $<HTMLAnchorElement>("#dl-csv").href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const copy = $<HTMLButtonElement>("#copy-cite");
  let back = 0;
  copy.addEventListener("click", async () => {
    const text = $("#cite").textContent!.trim();
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { getSelection()?.selectAllChildren($("#cite")); copy.textContent = "Selected. Press Ctrl+C"; }
    clearTimeout(back);
    back = window.setTimeout(() => { copy.textContent = "Copy the citation"; }, 2400);
  });
}
