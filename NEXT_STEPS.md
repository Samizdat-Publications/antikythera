# Where things stand, and how to keep it

_Updated 2026-12-25. Version 1.0 is finished, deployed and written up. Read this first in a new
session; NOTES.md has the decisions, newest entry last; CLAUDE.md has the rebuild order and the
deploy command._

## Next: one rebuild, for the back and the front

Found by the reading of the back gearing against the papers, each checked at the figure. The dials and the month names are corrected already;
the parts below need Blender, so they wait for one rebuild (CLAUDE.md has the order), together with the front display, whose changes are written.
Nothing is to be deployed until it is done.

1. `e3`, `d2` and `m1` are solid discs, not four-spoked wheels (SI Figs S10, S16a, S25). Only b1 has spokes. Drop the spoke of e3 from
   `build_all.py` and from section 2 of `docs/ACCURACY-2026-12-25.md`.
2. The crown wheel `a1` has a square keyway in a thick hub (SI Figs S10b, S11c). Ours has a 0.98 mm bore with a 2.2 mm round axle through it.
3. A bridge on the back of `e3` holds `k1` and `k2`, with a pierced lug and a pin; part of it survives (Freeth and Jones 2012, section 2.4.3; SI Figs S1, S25).
4. The arbor of axis e runs to the back plate, and that of axis m stops behind `m3` (SI Fig. S20). Ours are the other way round.
5. `k1` and `k2`, `e5` and `e6` stand 0.95 mm apart. The paper has the faces touching (SI 5.5.2). Fill the space with spacers or close it.
6. The back arbors are plain 1 mm rods. S16a and S16c show square holes and cross pins on m, f, e and d.
7. The sliding pointers are 4.2 by 2.2 mm and the Exeligmos pointer is 5.4 mm across and 1.0 thick (Freeth and Jones 2012, 2.8); ours are 3.4 by 0.9
   and 4.6 by 0.6. The guides must open to fit, and the back cover must still clear.
8. `n3` is marked `derived` in `data/gears.json`; it is as hypothetical as `m3` and `n1`.

Ready and waiting for the same rebuild: the eclipse inscriptions beside the Saros dial (Freeth 2014, Figs 8 and 9). `back_inscriptions` is drawn, `dials.py`
lays it on the back plate, and the back opening is 154 mm wide instead of 148 to match his Fig. 9. When the model is built, look at them on both sites: at the back
in the vitrine and the manuscript, with Inside on and off again, and on the main page as bronze, as drawing, and with the machine apart.

Written and waiting too, for the front display (section 6 of `docs/ACCURACY-2026-12-25.md`): the Moon's ball the right way round, the marks and
scales redrawn, round stones and Sun, the Dragon Hand's two silver ends, straight hands, the calendar's clips and pin. Tried in a small build of
the front alone, beside Fig. 7. **The web code and the model must change together:** `gearGraph.ts` now expects q1 to turn as `b0 - b3`, and
the model on the site still says `b3 - b0`, so with the old model the Moon is wrong by twice its age. After the rebuild look at the Moon at
first and last quarter on both sites, at the calendar pin when the ring is lifted, at `check_fit.py` for the hands over the stones, at the
trails (they start from the stones and the Sun), and film the front clips again: `view-front`, `leaf06`, `leaf07`, `leaf11` and the landing page's.

When the box coming apart is filmed again, keep the machine further from the sides: on a wide screen the hub's stage crops the front disc at its right edge.

## Version 1.0, done and live

The exhibit: https://antikytheraexhibit.com (landing page at /landing)
The landing page (2026-10-18): https://antikythera-5fq.pages.dev, a museum exhibit in five rooms from `site/`,
its clips filmed frame by frame off the live exhibit. It replaces the project page below as the public link.
The older project page address, https://samizdat-publications.github.io/antikythera/, now only redirects to the
landing page (`docs/index.html`, 2026-10-23); the September page is in git history.

- A working 69-gear reconstruction (Freeth et al. 2021) built from one gear table in Blender, exported
  to glTF and driven date by date in three.js; every rate an exact fraction, tested in Python and TS.
- Two versions of the same exhibit: the museum vitrine (default) and the Hellenistic manuscript
  (`?theme=manuscript`), both with the overture, the walkthrough (fourteen narrated leaves), Inside,
  Taken apart, the crank drag, pointer trails, the Sky view, the lit Moon, the eclipse predictor against
  NASA's canon, the accuracy chart, the gear trains, Fragment A's CT scan.
- The finishing run of 2026-09-17 (branch `v1`, merged): launch metadata and a share image, install
  as an app and work offline, click a gear to see its train (touch too), save this view as a picture,
  today and Share, context-loss recovery and a still for browsers without WebGL, quality tiers, the
  parapegma letters where Bitsakis and Jones 2016 read them, the manuscript's running head at every
  width. The decisions are in NOTES.md under 2026-09-17.
- 2026-09-18: the deferred minors cleared, the three-quarter view pulled back so the case is not
  shaved off at wide aspects, the README rewritten around eight screenshots of the running exhibit,
  and the project page written. The decisions are in NOTES.md under 2026-09-18.
- 2026-09-20: the long exposure on the Sky stage (`long exposure` in the stage bar, `?expose=1`):
  the trails keep their whole history, so Venus's eight-year pentagram and Mars's chain of loops draw
  themselves as the crank turns. Building it turned up two bugs that were already shipped: the sky
  trails were being rebuilt from scratch every frame at ten years a second, and the manuscript's Moon
  is now the photograph in the page's inks rather than an engraving. The decisions and the numbers
  are in NOTES.md under 2026-09-20.
- 2026-09-20: the case boards were given a real box unwrap in `box_bm` (blender/dials.py), the
  model rebuilt headless and the four lining planes removed from the web layer. Both the outside and
  the inside of the case are the same wood at the same scale now. The decisions, and the two
  headless Blender commands the rebuild used, are in NOTES.md under 2026-09-20.
- 2026-09-18, after release: four pointers (date, Games, Callippic, Exeligmos) were being drawn about
  a pivot off their arbor, because `gltf-transform optimize` folds a mesh's centre into the node's own
  translation when that node has no children. `web/src/mech/pivots.ts` puts the pivot back at load.
  Watch for it: a pointer that loses its last child will be hit the same way, and the tell is a
  pointer that reads backwards or seems to turn about its point. The case lining is wood now, not a
  flat dark panel.

- 2026-09-21: the sky's libration on the Moon face (`the sky's libration` under the Moon, `?lib=1`).
  The face turns to the real Moon's libration from astronomy-engine while the light stays the
  machine's; opt-in and labelled as the sky's. NOTES.md, 2026-09-21.

- 2026-09-23: a review by three read-only agents (code, the historical claims, performance and
  accessibility) and a pass on everything it found, then the five recommendations Stewart approved:
  the copy corrected against the sources, a first visit eleven megabytes lighter, the keyboard and
  screen reader fixed, the Sun pointer brought back to its depth (it stood 35 mm off the plate), the
  bronze under AgX, a museum plinth, the spirals cut as slots, only what survives, SEO and a share
  card, the phone's framing, and viewer.ts split. NOTES.md, both 2026-09-23 entries; the ledger is
  `docs/plans/2026-09-23-review-run.md`.

- 2026-09-24: the walkthrough card is a raised lower third that lifts itself to stay on screen, the
  narration is Arthur's, and the project page is a landing page filmed from the running exhibit
  (`docs/plans/2026-09-24-landing.md` says how to film it again after a visual change).

- 2026-10-23: a second accuracy pass with Gemini 4 Argon as referee, on the code and on a narrated screen
  recording, before writing to the Freeth team. Fixed: the 3D Moon pointer (up to 20° off; the lunar pin was
  never phase-fitted), the Voulgaris epoch's eclipse audit, the Saros and Metonic month phase, citations
  (Freeth 2014 for the epoch, Budiselic 2020, Edmunds 2011), leaf 13's accuracy claim, three leaves' staging.
  `docs/ACCURACY-2026-10-23.md`; NOTES.md, 2026-10-23.

- 2026-10-23, later: the exhibit opens on the invitation to the narrated walkthrough on every visit that is
  not a shared link; the narration is re-recorded in ElevenLabs' "David - Documentary" on the v3 model (the
  voice picked for Seked); the landing page's year plays by itself with a crank slider instead of taking
  over the scroll.

- 2026-12-21: version 1.4 (live the same day), Tony Freeth's second set of corrections and real pins and slots
  (`docs/ACCURACY-2026-12-21.md`; NOTES.md, 2026-12-21). The landing page's clips, the README's
  pictures, the Blender renders, the no-WebGL still and both share images were made again the same day. **Still showing
  October's machine:** `docs/screens/` (linked from nowhere) and the clips in `docs/landing/` that the README does not use. The rest was
  made again on 2026-12-25 (NOTES.md, fourth round).
- Next: the directed show, a four-minute one-button tour to stand in front of the walkthrough. The design and
  the script are in `docs/superpowers/specs/2026-12-21-directed-show-design.md`; build nothing until Stewart has
  approved it. Then the looks and the phone layout, then the student extras, then the release checks (Safari,
  iPhone, a school laptop, accessibility).

## The main page and the exhibit's new address (live since 2026-12-25)

* **`web/apart/`, "Antikythera, taken apart", is the main page** at antikytheraexhibit.com. It is a scroll-driven page for
  students: it takes the machine apart, then hands it over. It shares the exhibit's gear code. An older version is on branch
  `taken-apart`. Stewart means to send it to Tony Freeth as a short demonstration.
* **The exhibit is at `/exhibit/`**, with every old shared link forwarded there. The landing page stays at `/landing`.
* **The layout in front of b1 is rebuilt from the 2021 supplement** (`docs/ACCURACY-2026-12-25.md`), for both sites at once.

To release a change, after Stewart's yes: `npm run build` and `npm run apart:build` in `web/`, `node tools/build-pages.mjs`,
`npx wrangler@4 pages dev site-dist --port 8790` with `node tools/check-pages.mjs` beside it, then the deploy command in
CLAUDE.md, then `node tools/check-pages.mjs https://antikytheraexhibit.com`. Push `main` the same day. The release before this one is
deployment `d9aeceea` in the Pages project, should it ever have to go back.

Still open: a cross-check of every measurement against Freeth's papers by a second model (findings are verified here before anything
changes), Safari and a real phone, and the publishers' links, which refuse automatic checks.

```
cd web && npm run apart          # http://localhost:5181 (or the preview "antikythera-apart")
cd web && npm run apart:test     # 26 tests
cd web && npm run apart:build    # type check, then web/apart/dist, plain files with relative paths: any host, any folder
cd web && npm run apart:model    # after a new antikythera.glb: remakes assets/machine.glb
```

The scenes are the rows of `web/apart/src/story.ts`; the words are in `web/apart/index.html`. `window.__apart.go("apart", 0.6)`
in the console jumps to a scene. If a gear changes, `assets/cad-parts.json` (diameter, thickness, weight from the CAD copy)
has to be remade too; `apart.test.ts` checks that it still covers all 69 wheels.

## Maintenance guide (for sessions at any effort level)

**Change copy or a panel.** Edit `web/index.html` (the page), `web/src/ui/onboarding.ts` (the
walkthrough leaves), `web/src/main.ts` (ledger rows, labels). Voice: a museum label, lowercase button
labels, no em dashes anywhere (`LC_ALL=C.UTF-8 grep -rnP "\x{2014}"` must print nothing). Both versions
share every feature; only `[data-theme="manuscript"]` rules in `web/src/ui/style.css` may differ, and
the manuscript rules must come after the vitrine ones in the file (a media query adds no specificity).

**Check and build.** `cd web && npx tsc --noEmit && npx vitest run && npx vite build`; Python:
`cd python && python -m pytest`. Dev server: the `antikythera-web` entry in `.claude/launch.json`
(port 5177). Browser-pane gotchas are at the end of NOTES.md's 2026-09-17 entry.

**Change the landing page.** It is `site/` (hand-written, no build), deployed to Cloudflare Pages as the README
says; its clips are filmed with `tools/landing/` (NOTES.md, 2026-10-23). `docs/index.html` is only a redirect to it.

**Refilm the project page.** After a visible change, the clips in `docs/landing/` go stale. The
recipe, with the capture harness, is `docs/plans/2026-09-24-landing.md`; `tools/landing_clips.py`
turns the captured frames into the WebP clips and posters.

**Deploy.** The three sites go out together to Cloudflare Pages: `cd web && npm run build && npm run apart:build && cd ..
&& node tools/build-pages.mjs && npx wrangler@4 pages deploy site-dist --project-name antikythera --branch main`,
then push. If the GLB or any texture changed, bump `CACHE` in `web/public/sw.js` first. Do not run
`wrangler deploy --assets web/dist`, the command this guide used to give: since 2026-10-30 the Worker only forwards
the old workers.dev address, and that would put a second copy of the exhibit in place of the redirect.

**Change the Sky stage.** `web/src/ui/cosmos.ts` draws it from the gear graph: `BODIES` holds each
body's deferent radius, trail span and colours, `advance` samples the machine between frames, and the
long exposure is `EXPOSURE_CAP` (memory) and `SUBSTEPS` (accuracy). Time anything you change from the
console with `window.__cosmos`: `c.setExposure(true)`, then step `c.tick(y, jd, true)` yourself in a
loop rather than trusting the frame rate, since a headless or hidden browser throttles rAF to about
1 fps and every fps reading you take there will be wrong.

**Re-narrate a leaf.** `tools/narration.py` holds one clip per walkthrough leaf, in the order of
`STEPS` in `web/src/ui/onboarding.ts`, each the leaf's body said aloud: change the two together.
Delete that clip's mp3 in `web/public/audio/`, run `python tools/narration.py` (needs
`ELEVENLABS_API_KEY`; it regenerates only missing clips). Never a voice that imitates a real person.

**Tune the look.** The vitrine tone-maps with AgX (exposure 0.72), the manuscript with ACES (1.0);
`setTheme` in `web/src/scene/viewer.ts` sets both, with the final pass's `saturation`, `vignette` and
`grain`. The material families are tuned by name in `web/src/scene/materials.ts`, the room in
`room.ts`, the shader hooks in `shaders.ts`. Try values live first: `__viewer.tuning.plateMix.value`,
`__viewer.plate.mat`, the materials on `__viewer.root`, `__viewer.renderer.toneMappingExposure`, and
pin the camera (`__viewer.controls.autoRotateSpeed = 0`) or the idle orbit wanders off mid-test.

**Change a dial face or the parapegma.** `python tools/gen_dial_textures.py`, then with Blender
closed: `& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" -b build/antikythera.blend
--python blender/export_glb.py`, then the three gltf-transform steps in CLAUDE.md, then bump `CACHE`.
The parapegma table lives twice, in `web/src/astro/parapegma.ts` and `tools/gen_dial_textures.py`;
change both.

**Change a gear, a board or anything else in the model.** `data/gears.json` or the script that builds
the part, then the full rebuild order in CLAUDE.md (Blender open with the Lab MCP add-on), then
`python -m pytest` and the web tests, then bump `CACHE`. With Blender closed, the same rebuild runs
headless in two invocations, and this is the easier way:

```
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" -b --factory-startup `
    --python-exit-code 1 --python blender/build_all.py -- --out build
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" -b build/antikythera.blend `
    --python-exit-code 1 --python blender/dials.py --python blender/surface.py --python blender/export_glb.py
```

After a change to `dials.py` alone, set `AM_BAKE=new` in the environment and run only the second line: it
bakes the parts that have no ambient occlusion yet and leaves the gears' as they are, minutes instead of twenty.
A flat part must carry vertices where it is seen (`gridded` in `dials.py`): the occlusion is baked at vertices,
and a plate whose only corners are under the frame comes out black.

Several `--python` flags run in order in one session, which is what the socket gave. Nothing prints
each script's `result`, so check the rebuild instead: `build/rig_dump.json` carries the verification
report (69 gears, worst error under 1e-4 rad), and `dist/gears.json` should come out byte for byte
the `web/public/data/gears.json` already deployed unless the gear table itself changed. Then the
three gltf-transform steps in CLAUDE.md, then `CACHE`.

**Hero renders.** Headless, with Blender closed: `& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe"
-b build/antikythera.blend --python blender/hero_render.py` (all five views, under four minutes),
then `python tools/gen_icons.py` to refresh the share image and the still, then bump the `?v=` on
`og.jpg` in `web/index.html` (three places) so the social networks fetch it again.

## Backlog (small, unranked; none blocks anything)

The finishing run's deferred minors are all cleared (2026-09-18). What is left is either a limit of
the sources or something deliberately out of scope:

- The one attested parapegma numeral (11) in PP1 col. i is not drawn, because the paper cannot place
  its line. Nothing to fix until someone publishes a placement.
- Fragment A's scan is lined up by measurement since 2026-12-25 (`tools/register_fragment.py`, then `blender/fragment.py` and one
  `gltf-transform meshopt`). The source is `assets/raw/antikythera_mechanism_main_fragment_ct.zip` (gitignored, 43 MB: keep it out
  of any disk cleanup); it is unpacked into `build/fragment/`, which is safe to delete.
- If a slow GPU ever matters more, the two-round quality guard could be given a third round. (The
  other half of this line was stale: the service worker has precached the model on install since
  version 1.0.)

## Taste calls Stewart may want to reverse

- 2026-09-23: the vitrine under AgX with a little saturation given back; the plates' mottle at half
  strength; the planet stones flattened to inlays and the Sun's ball smaller (both so the pointers
  can pass over them); the new plinth; Front and Back further out. All in `viewer.ts`,
  `materials.ts` and `blender/dials.py`, each a number or two.
- The Cycles hero renders still use Blender's own plate material, which is more orange than the web
  plate now is; `blender/surface.py` could follow the web's halved mottle.

- The saved picture is capped at three times the device pixel ratio, so on a retina screen it is 1.5x
  the screen, and the label says "larger than the screen"; raising the cap to 4 costs a 23-megapixel
  frame.
- Share falls back to a `window.prompt` when the clipboard is unavailable (insecure contexts).
- The share image is the hero render cropped to 1200x630 with the dial slightly left of centre; a
  wider render would let `OG_FOCUS` in `tools/gen_icons.py` centre it.
- The eleven parapegma letters not read on the bronze are cut in the same faint ink as the schematic
  Saros hours; the colophon says so.
- The manuscript's Moon is a sepia duotone of the LROC photograph (`SEPIA` in `web/src/ui/moon.ts`),
  and its night side is washed to a fifth so the page shows through. Darker night, or a warmer or
  cooler ramp, is a five-line change; the old cross-hatched engraving is in git if it is ever wanted.
- The long exposure is opt-in, a checkbox on the Sky stage, rather than something the top speed turns
  on by itself. The Moon is left out of it on purpose (see NOTES.md, 2026-09-20).
- The sky's libration is opt-in, and off in a fresh visit, because the panel's first job is the
  machine's Moon. Turning it on by default is one `checked` attribute in `web/index.html`; the
  position-angle tilt of the lunar axis is left out on purpose (the terminator is drawn upright too).
