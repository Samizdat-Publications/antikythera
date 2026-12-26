// Where every part of the machine stands on 12 May 205 BC, read off the running exhibit (`npm run dev`, port 5177), for blender/hero_render.py:
// the Blender file knows the gearing but not how the hands are set, which web/src/mech does when the page loads.
//     node tools/landing/epoch_pose.mjs        -> tools/landing/epoch_pose.json: "turn", each part's own turn as [x, y, z, w],
//                                                  and "place", where the parts that slide stand (the followers in the two spirals, the calendar's pin)
// Needs Playwright: run it from a folder that has it, or set PLAYWRIGHT to the package.json of one that has.
import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)("playwright");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
await page.goto("http://127.0.0.1:5177/?view=front&years=0");
await page.waitForFunction(() => window.__viewer?.graph, null, { timeout: 60000 });
await page.waitForTimeout(6000);
const pose = await page.evaluate(() => {
  window.__app.setPlaying(false); window.__app.setYears(0, true);
  const out = {}, place = {};
  window.__viewer.root.traverse((n) => { if (n.name && Math.abs(n.quaternion.w) < 0.9999999) out[n.name] = n.quaternion.toArray().map((x) => +x.toFixed(6)); });
  for (const id of ["pin_metonic", "pin_saros", "calendar_pin"]) place[id] = window.__viewer.root.getObjectByName(id).position.toArray().map((x) => +x.toFixed(4));
  return { turn: out, place };
});
fs.writeFileSync(new URL("./epoch_pose.json", import.meta.url), JSON.stringify(pose, null, 0).replaceAll('],"', '],\n"').replace('},"place', '},\n"place') + "\n");
console.log(Object.keys(pose.turn).length, "parts turned,", JSON.stringify(pose.place));
await browser.close();
