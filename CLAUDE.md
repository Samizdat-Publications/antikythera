# Antikythera Cosmos: project instructions

A working 3D reconstruction of the Antikythera mechanism (Freeth et al. 2021
"Cosmos" model, 69 gears) built parametrically in Blender 5.1, exported to glTF,
and driven date by date in a three.js dashboard that compares the machine with
the real sky. **This repo is standalone.** It has nothing to do with the 2D
character/animation project in the sibling `2d/` folder; never write there.

Start every session by reading `NEXT_STEPS.md` (current state, backlog) and
`NOTES.md` (decisions and gotchas). Design direction lives in `.impeccable.md`.

## Layout

```
data/gears.json          single source of truth: every gear, module, arbor, layer, coupling
data/eclipses_*.json     NASA Five Millennium Canon, slimmed (Espenak & Meeus; attribute)
python/mech/             exact ratio solver, arbor layout, tooth outlines, Freeth 2014
                         eclipse-year model, Julian Day maths   -> `cd python && python -m pytest`
tools/gen_dial_textures.py   dial faces drawn in mm (Pillow)  -> assets/textures
tools/narration.py       ElevenLabs narration + sfx -> web/public/audio (needs ELEVENLABS_API_KEY env)
tools/gem.py, gen_textures_gemini.py   Gemini image textures (key in .env, gitignored)
tools/bl.py              socket client for the live Blender session (127.0.0.1:9876)
blender/build_all.py     gears + drivers; blender/dials.py plates/dials/pointers/case; blender/structure.py (called by
                         dials.py) arbors, pillars, Strap, Circular Plate, Main Plate; blender/check_fit.py finds clashes
blender/export_glb.py    -> dist/antikythera.glb + dist/gears.json; blender/fragment.py CT scan
web/apart/               the main page, "Antikythera, taken apart": same model and code (`npm run apart` 5181, `apart:build`,
                         `apart:test`, `apart:model` after the GLB changes)
web/                     Vite + TypeScript + three.js dashboard (`npm run dev` on port 5177,
                         `npm run build`, `npx vitest run`)
docs/index.html          a redirect to the landing page (GitHub Pages serves `docs/` on `main`, so the old
                         project address still lands somewhere current)
docs/screens/            screenshots of the running exhibit, used by the page and the README
```

## Rebuild order (Blender open with the Lab MCP add-on enabled)

```
python tools/gen_dial_textures.py
python tools/gen_surface_maps.py                  # bronze normal/roughness/albedo + dial normal maps
python tools/bl.py blender/build_all.py 600
python tools/bl.py blender/dials.py 600
python tools/bl.py blender/surface.py 1800        # UVs, textured materials, AO bake (--set BAKE=0 to skip)
python tools/bl.py blender/export_glb.py 600
cd web && npx gltf-transform optimize ../dist/antikythera.glb public/models/antikythera.glb --texture-size 2048 --compress meshopt --texture-compress false --palette false --join false --flatten false
cd web && npx gltf-transform webp public/models/antikythera.glb public/models/antikythera.glb --quality 90
cd web && npx gltf-transform meshopt public/models/antikythera.glb public/models/antikythera.glb --level medium   # webp decodes meshopt; re-apply
```
Cloudflare caps each static asset at 25 MiB, so the WebP step is not optional.
Hero renders: `python tools/bl.py blender/hero_render.py 1800` -> docs/renders/*.jpg.

Deploy (main page, exhibit and landing together, Cloudflare Pages project `antikythera`; ask Stewart first):
`cd web && npm run build && npm run apart:build && cd .. && node tools/build-pages.mjs && npx wrangler@4 pages deploy site-dist --project-name antikythera --branch main`
Before deploying a changed GLB, put the start of its SHA-1 in the model's address in `web/src/main.ts` and
`web/public/sw.js` (`tools/build-pages.mjs` refuses to run until both match, and prints the address) and bump `CACHE` in
`sw.js`. The new address is what gets a returning visitor the new machine on their first visit; the bump clears the old copy.
URL switches: `?theme=manuscript`, `?view=&years=&epoch=&inside=1&apart=1&sky=1&expose=1&lib=1` (Share writes them),
`?fps=1`, `?quality=low|medium|high`, `?trails=0`, `?hdri=0`, `?webgl=0` (the no-WebGL still).
→ https://antikytheraexhibit.com, the Pages project `antikythera`, assembled into the gitignored `site-dist/` by
`tools/build-pages.mjs`: the main page (`web/apart/dist`) at `/`, the exhibit (`web/dist`) at `/exhibit/`, the landing page
(`site/index.html`) at `/landing`, and `site/root/` for what must stand at the top (robots, sitemap, 404, the `sw.js` that
retires the old root worker). **Until Stewart approves the release on `taken-apart-v2`, the live domain still has the exhibit
at `/`.** `functions/_middleware.js` forwards www, antikytherexhibit.com and antikythera-5fq.pages.dev to the domain,
/about, /landing/ and ?landing to /landing, and `/` with any of the exhibit's own query names (its old shared links) to
/exhibit/, so the main page must never use one of those names. `functions/media` and `functions/exhibit/audio` answer byte
ranges (Safari); `functions/exhibit/models` and its re-exports keep the heavy files in the edge cache.
Check a build: `npx wrangler@4 pages dev site-dist --port 8790` with `node tools/check-pages.mjs` beside it; after a deploy,
`node tools/check-pages.mjs https://antikytheraexhibit.com`. The old address antikythera.stewartgregerson.workers.dev is a
Worker (`worker/redirect.js`, `npx wrangler deploy`) that forwards there, path and query kept. Landing clips carry `?v=`;
bump it when a clip changes (browsers keep /media/ a week). The Samizdat hub links to /landing.
Source: github.com/Samizdat-Publications/antikythera (public since 2026-09-18).
The older project page address https://samizdat-publications.github.io/antikythera/ (GitHub Pages, `main` `/docs`)
only redirects to the landing page.

## Conventions that must not drift

- Every gear comes from `data/gears.json`; no imported third-party geometry.
- Rates are rotations per year of b1, clockwise seen from the front = positive;
  Blender `rotation_euler.z = -2π·rate_rel·years`. The web `GearGraph` reproduces every
  driver rule from glTF extras (`am_*` custom properties). Keep Python, Blender and TS in step.
- Time is Julian Day inside; proleptic Julian calendar for BC; astronomical years
  (205 BC = -204). Never JS `Date` for BC dates.
- Epoch default: full moon 12 May 205 BC = JDN 1646679 (Carman & Evans); toggle 22 Dec
  178 BC = JDN 1656764 (Voulgaris).
- Truth sources: NASA canon for eclipses, astronomy-engine for positions; say so in the UI.
- Commit small, push, deploy; log decisions in NOTES.md.
