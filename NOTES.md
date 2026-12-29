# Antikythera: decisions log

Plan of record: `~/.claude/plans/i-would-like-to-bubbly-boot.md` (approved 2026-09-12).

## Decisions
- 2026-09-12 Baseline reconstruction = Freeth et al. 2021 "Cosmos" (CC-BY). Disputed parts parametric.
- 2026-09-12 No third-party geometry imported. Every gear generated from `data/gears.json`.
- 2026-09-12 Time coordinate = Julian Day Number; proleptic Julian calendar for BC; astronomical year numbering.
- 2026-09-12 Epochs: Carman & Evans 205 BC (JDN 1646680) default; Voulgaris 178 BC (JDN 1656764) toggle.

## Reference assets (assets/raw, gitignored)
See README "Attributions" for licences.
- 2026-09-12 Epoch JDNs verified with two independent algorithms: 12 May 205 BC = **1646679** (the
  research note said 1646680; that came from a Wikipedia formula that truncates toward zero and is off
  by one for negative years), 22 Dec 178 BC = 1656764. Cross-check: the glyph model's month-2 lunar
  glyph lands on NASA's partial lunar eclipse of 11 Jun 205 BC and month 8 on the total of 5 Dec 205 BC.
- 2026-09-12 Superior-planet trains read off Freeth 2021 Supp. Fig. S23b: Saturn 56~52+61~40~68⊕86~86,
  Jupiter 56~64+45~40~43⊕65~65, Mars 56~64+38~40~71⊕80~80, true Sun 56~52~56⊕follower. Table S9 offsets
  Mars 6.58 / Jupiter 1.58 / Saturn 1.50 mm; pin radii 10.00 / 8.22 / 14.37 mm.
- 2026-09-12 Back-train arbor directions taken from Thomas Weibel's CC-BY model (assets/raw); distances
  always recomputed from tooth counts and modules.
- 2026-09-12 Web export pipeline gotchas (all fixed): the glTF exporter must have `export_texcoords=True` or
  the dial textures have no UVs; `gltf-transform optimize` must run with `--join false --flatten false
  --palette false` or it merges the gears into one mesh and kills the node hierarchy the gear graph needs;
  Blender driver variables that read another driven object's rotation must be SINGLE_PROP
  (`rotation_euler[2]`), not TRANSFORMS/LOCAL_SPACE, which returned 0 for chain-driven objects in 5.1.
- 2026-09-12 Pointer calibration: at years = 0 every gear sits at zero and each pointer carries an
  assembly offset equal to the real sky at the epoch (astronomy-engine); the lunar pin is assumed at
  apogee at the epoch (the reason Carman & Evans / Freeth 2014 picked that full moon).
- 2026-09-12 Schematic (not attested) content: most of the parapegma's Greek phrasing, Saros glyph
  hours outside the 15 surviving cells (Freeth 2014 Table S3), the Games dial 4th year (Halieia),
  Callippic dial existence. (The parapegma index letters and their positions were schematic until
  2026-09-17; they now follow Bitsakis and Jones 2016, see that entry.)
- 2026-09-12 Deployed: https://antikythera.stewartgregerson.workers.dev (Cloudflare Workers static assets,
  `npx wrangler deploy --assets web/dist` after `npm run build`). Source: private repo
  github.com/Samizdat-Publications/antikythera. The Claude Design mockup round was skipped in favour of
  building the dashboard directly so Stewart can review the live thing.
- 2026-09-13 Design critique (two independent assessments: design-director review + `impeccable`
  detector) verdict on the first dashboard: generic dark-card SaaS look (Cormorant + IBM Plex Mono,
  eight identical cards, 11px text, moon glow, glassy card, chart-blue), no progressive disclosure,
  the column jittered while the crank ran, the walkthrough card covered the exhibit, no primary
  action. Heuristic total 22/40. Restyled to the museum-vitrine direction in `.impeccable.md`:
  Marcellus + Alegreya, catalogue column with hairline rules, collapsed advanced sections,
  "Turn the crank" as the one filled button, 4 Hz column updates while playing with fixed-height
  eclipse rows, walkthrough docked under the stage, human names in the hover, JD moved off the header.
  Lighting: hand-built warm gallery PMREM environment, shadow-casting key + back key, GTAO pass.
- 2026-09-13 (night) Lighting phases b–c. The glTF exporter had been shipping each dial's grey *bump*
  image as its normal texture (a Bump node has no glTF equivalent), which tilted every dial face by a
  constant ~55° and washed the engraving out; `tools/gen_surface_maps.py` now derives real tangent-space
  normals from the bump maps and `dials.py` wires a NormalMap node. Bronze gets procedural tileable maps
  (spun/concentric for turned parts, brushed+hammered for plates, roughness with sparse tarnish, faintly
  mottled albedo) drawn at 2048 px per 160 mm; `blender/surface.py` box-projects UVs on the 127 meshes
  that had none (gear UVs centred on the axis so the spun map is concentric), textures the materials in
  Blender so the GLB carries them, and bakes ambient occlusion to a vertex colour with OptiX. Moving parts
  are baked with only static parts, same-axis parts and wheels ≥ 40 mm radius as occluders, so nothing
  rotation-dependent is frozen in; the bake is honest and harsh (plates sit flush on dials, so hidden
  faces are 0) and the web shader lifts it with pow(ao, 0.6) and feeds it into *indirect* light only
  (never the albedo), at 0.9 strength, 0.45 in X-ray where the occluding plates are hidden.
  Web: spot key (decay 0) with PCF shadows, cool fill for the case volume, selective bloom (Sun ball,
  stones, moon ball painted with glow materials while everything else is black), BokehPass only on the
  idle iso preset, vignette + static per-pixel grain in the final composite (nothing animates), ACES 0.85,
  great-circle camera tweens with a slight pull-back, an intro dolly on load, picking only when the
  pointer moves (was a 9 ms raycast every frame), and an auto-quality guard that drops bloom/DoF when the
  median frame exceeds 26 ms. Cloudflare Workers caps static assets at 25 MiB; the textured GLB was 31,
  so `gltf-transform webp --quality 90` runs after `optimize` in the rebuild order.
  Phase d (Poly Haven HDRI) NOT done: it needs a download and Stewart asked to be asked first; the
  hand-built PMREM gallery (key panel + a small bright lamp disc for glints, cool fill, rim strip, floor
  bounce) is the environment. Stewart's note tonight: the dark vitrine look is "sort of bland"; he wants
  to try the Hellenistic-manuscript theme next, plus more animation, and suggested a higher-quality
  moon/cosmos simulation that shows how complex the motion being tracked is.
- 2026-09-13 (night) Second design critique, after the lighting pass. Two independent assessments
  (design-director sub-agent with fresh 1600 px screenshots; `npx impeccable --json web/index.html`).
  Heuristic total 25/40 (was 22): status 3, real-world 3, control 3, consistency 2, error prevention 2,
  recognition 2, flexibility 2, minimalism 3, error recovery 1, help 4. AI-slop verdict: no tells (the
  residue was the segmented control + pill checkboxes, carousel dots, a stock Chart.js legend and stones
  that bloomed LED-white). Detector: five typography warnings, all on uppercase panel summaries whose
  italic hints it counted as body text, and the loading label's tracking; treated as false positives
  except the tracking, which was reduced. The two P0s: (1) "the exhibit reads as a lit paper poster on
  black": no floor, plinth or contact shadow, head-on back light so the spirals cast nothing, matte
  plates; (2) the walkthrough's peak steps (pin and slot, Mars) framed the wrong gears and scrolled the
  wrong element. Acted on tonight: stone plinth + floor with the spot's pool and contact shadow; raking
  key on the back dials and a raking fill on the front; plates and dials back to metal (darker albedo
  multiplier instead of matte); "Inside" replaces the X-ray checkbox and is an animation (case boards
  part outwards, plates and dials lift ±90 mm along the axis and fade, 1.1 s, reversed on close);
  isolating a train ghosts the rest at 13 % instead of hiding it; the pin-and-slot camera targets k2's
  live world position; the walkthrough is a wall label over the lower-left of the stage (the stage keeps
  its full height), closing it keeps the scene, the last step leaves the crank turning; first visit shows
  one "Begin the walkthrough" invitation instead of autoplaying blocked narration; the crank runs at a
  month per second on arrival for returning visitors; idle 12 s → slow orbit; space bar = crank; HUD is
  Front / Back / Three-quarter / Crank / Sky + Inside + an "Exhibit" disclosure (case, Fragment A); hover
  label restyled (name in Marcellus, teeth and period in words, status as a small-caps tag); glossary
  titles on the ledger terms; loader progress and a label-voice failure message; the front-dial ledger
  collapsed; a Sources colophon; the moon disc drawn like the phase ball. Not done: pointer trails on the
  3D Mars stone (the Sky view covers it), URL state, drag-the-crank, tablet camera framing.
- 2026-09-13 (night) "The sky it tracks": `web/src/ui/cosmos.ts` draws the machine's own cosmos. Every
  planetary output is a pin-and-slot or pin-follower, i.e. the direction of q = a + r·u(t) from the slot
  axis, which is an epicycle on a deferent; each body is drawn at q, rotated so its direction equals the
  pointer's dial reading and scaled so the larger of |a| and r is its deferent radius. The mirror
  ambiguity does not matter: |q| is the same either way and the direction is forced. Trails are sampled
  from the gear graph (setYears backwards over 0.085–2.3 years per body, then restored), so Mars, Venus
  and Mercury show their real retrograde loops with the mechanism's own ratios (Mars e = 6.58/10 = 0.66,
  the Sun's equation of centre e = 1.375/32.7). Verdigris ticks are astronomy-engine truth. Shown small in
  the column and full size on the stage ("Sky" in the view segment).
- 2026-09-13 (night) The Sky view exposed a calibration gap: the pointers were set on the true longitude at
  the epoch, but each anomaly device (pin-and-slot, pin-follower) has a second degree of freedom, the
  pin's phase when the crank reads zero, which was the Blender zero, so Mars drifted up to ±40° within a
  synodic period. `web/src/astro/phases.ts` now turns each device's pin (su56, me20, r1, ma71, ju43, sa68;
  `GearGraph.setPhase`) to the phase minimising the RMS error of its pointer against astronomy-engine over
  ±1.5 cycles around the epoch (36 trial phases, then a refinement; the pointer is re-zeroed at the epoch
  for every trial), then re-applies the pointer calibration. Result at the Carman & Evans epoch: true Sun
  rms 0.3°, Saturn 1.2°, Jupiter 1.3°, Venus 1.8°, Mercury 4.9° (worst 12°), Mars 7.4° (worst 21°): the
  irreducible error of one epicycle against Mars's eccentric orbit, shown in "Against the real sky".
  The Moon's phase was already right by construction (pin at apogee at the epoch).
- 2026-09-13 (afternoon) Stewart: the vitrine is "stunning", keep it no matter what; the manuscript is a
  *separate version*, both preserved. Built as a theme in the same app so they never drift: `data-theme`
  on <html> (chosen before paint from `?theme=` or localStorage), a `[data-theme="manuscript"]` token block
  in style.css (parchment, iron-gall ink, red-ochre rubrics, gold leaf, verdigris ink; IM Fell English SC +
  Cardo; an SVG feTurbulence fibre on the page), `Viewer.setTheme` (a second PMREM "studio" environment with
  a north-light window, vellum wall texture, lighter floor/plinth/case wood, lower spot, exposure 1.0,
  vignette 0.2, bloom 0.32) and ink palettes in the Sky view, the moon disc (hatched) and the chart.
  The vitrine path is untouched: `setTheme("vitrine")` restores exactly the constructor values.
- 2026-09-13 (late afternoon) Stewart: the manuscript "turned out to be the better one, almost perfect"; push it.
  The stage is now a plate in the codex: the two canvases sit in a `.plate` wrapper (both versions;
  the vitrine draws nothing on it), the manuscript sets it in from the page inside a double rule
  (outline + box-shadow rings) and captions it underneath from `main.ts caption()`: a plate number in
  HUD order (Front I, Back II, Three-quarter III, Crank IV, Sky V; pin-and-slot VI, top VII, Fragment A
  VIII), how the machine is seen, its state ("opened", "the Mars train alone") and the date its pointers
  are set to, refreshed at the column's 4 Hz. The walkthrough card numbers its leaves in lower-case
  roman and opens each with a red-ochre versal (`::first-letter`); sections in the column are parted by
  a hedera (U+2766, the ivy leaf of Greek and Roman inscriptions) instead of a rule; every box is square.
  The front plate's "tarnish" on parchment turned out to be the *albedo* map (mean 0.78/0.55/0.28, a
  ±25 % mottle), not the roughness map: a `mapMix` uniform in the PlateBronze shader now blends each
  texel toward the map's mean (0.35 in the manuscript, 1.0 in the vitrine), with colour ×0.98 instead of
  ×0.72 and roughness 1.05 instead of 1.35. The no-AO material clones keep the shader hook now (the AO
  block is behind USE_COLOR anyway) so the plate meshes without a bake get the same blend. The vellum
  wall is a 1024 px canvas with per-pixel noise and 700 short fibres, so it no longer reads as a CG
  gradient. Motion: (1) the **overture** on load, `Viewer.assemble()`: the plates, dials and case start
  lifted (the Inside state, unanimated), every gear node is pushed out along Z by 2.8× its world depth
  (a wheel on a carrier gets the difference from its carrier's push), and slides home with an ease-out
  quint over 1.7 s after a delay of up to 0.95 s proportional to depth, so the stack builds outward from
  the main wheel; the camera starts side-on (3.3, 1.15, 0.45 × the iso preset) where the spread along
  the arbors shows and dollies in over 3.8 s; `onAssembled` hands back to main.ts, which closes the
  plates (the reveal reversed, 1.1 s) and then shows the invitation or starts the crank at a month a
  second 1.6 s later. Skipped under prefers-reduced-motion. (2) **Drag the crank**: hovering any part of
  a1 (knob, arm, axle, even through the case board) shows "drag the handle to wind it" and a grab cursor;
  pointerdown takes the pointer's angle about the crank's projected centre and each move turns the
  machine by Δangle/2π/(223/48) years, sign from which side of the crank the camera is; OrbitControls are
  off for the drag and winding by hand stops the motor. Verified in the browser: two turns of the handle
  = 0.4305 years exactly. Testing gotcha: with the Browser pane hidden, requestAnimationFrame is
  throttled and `Vector3.project(camera)` reads stale matrices; a test must call `viewer.render()`
  itself between moves, or its screen angles and the viewer's disagree; time-based tweens (the
  overture, the reveal) simply stall until something wakes the tab, so drive `render()` on an interval
  to verify a sequence (measured that way: model 2.0 s, wheels home 3.6 s, plates closed 5.0 s, crank
  running 5.1 s).
  (3) **Taken apart** (Exhibit ▾): the same spread as a state. `Viewer.setApart(on)` tweens every
  wheel's push fraction between 0 and 1 (outermost first going out, innermost first coming home,
  ease-out quint, 1.7 s + up to 0.95 s of stagger), implies Inside, and the machine keeps turning
  while apart because only `position.z` is offset and the gear graph only writes rotations (and
  `position.x` for the spiral pins). The overture is now just `setApart(true, false)` then
  `setApart(false)`; `onAssembled` fires after any slide home, and main.ts only runs the
  invitation-or-crank logic the first time (`overtureDone`). The caption says ", taken apart".
- 2026-09-13 (evening) Stewart, on the walkthrough's planets step: "this scene is broken, it spins
  around the centre axis and the shadows of the dials in the background make the geometry look weird".
  Two causes. (1) The step isolated the Mars train and ran at a year per second, and the Mars module
  rides on b1, which therefore wheeled round once a second. The step now watches the dial itself
  (plates on, front-close, four months a second: b1 turns in three seconds, Mars's loop every six)
  and the text says to watch the red stone. (2) Ghosted gears (13 % opacity) and lifting plates
  still cast full shadows, so the isolated train received the sweeping shadows of parts that were
  all but invisible; `isolate()` now turns `castShadow` off on every ghost and the reveal turns it off
  on lifted plates (back on when they close). Stewart also asked for "a view where it shows the
  original rusted metal they found and then the X-ray view showing the gears inside": two leaves
  after the welcome, "What the divers found" (Fragment A's CT scan alone, opacity 1, reusing the
  unused `discovery` narration) and "Seeing inside the corrosion" (the scan at 0.45 over the model
  with the plates lifted, crank at a month a second; new `xray` clip, 24 s), plus "The sky it tracks"
  after the planets (the Sky view on the stage, trails at four months a second; new `sky` clip,
  28 s). New step hooks `fragment(opacity)` and `sky(on)`; `showFragment()` in main.ts drives the
  Exhibit slider too; the manuscript caption distinguishes the scan alone from the scan over the
  model. Fourteen leaves now.
- 2026-09-13 (evening) Backlog batch. **URL state**: `?epoch=&years=&view=&inside=1&apart=1&sky=1`
  (with `?theme=`) written by `writeUrl()` (300 ms debounce; while the crank runs nothing is written,
  the stop writes once) and read by `readUrl()` in `onAssembled` after the overture; a link with state
  shows that state and neither the invitation nor the auto-crank runs. Gotcha found on the first try:
  `applyVisibility()` and `update()` write the URL during loading, which wiped the linked params before
  they were read, so the writer is a no-op until `overtureDone`. **Eclipse beat**: when a Saros glyph
  cell comes round and NASA's canon agrees (`glyphHit`: a non-penumbral lunar eclipse within ±1.6 d of
  the cell's full moon, or any solar within ±1.6 d of its new moon), `Viewer.eclipseBeat()` dips the key,
  the back key and the environment (×0.2, ×0.2, ×0.4 at the trough, sin^1.4 over 1.8 s) and the chime
  plays; both are gated to speeds of a month a second or slower, or a jump, so ten years a second is
  not a strobe. `lightBase` is captured at the end of `setTheme`. **Narrow stages** keep the horizontal
  view of a 6:5 stage (`resize()` widens the vertical fov, capped at 72°) so a portrait phone is not
  cut off, and below 900 px the top bar stacks (title and date, then the actions). **Inspector**: gears that are `hypothesised`/`derived` are set in italic ink-faint with a
  title, `surviving` upright (30 survive, 38 hypothesised, 1 derived). **Manuscript plinth** is oak
  (0x6b5238 / 0x7d6144) by day, a scholar's table under the case.
- 2026-09-13 (evening) The opened back in the manuscript read as rust. Tried in the live scene: AO
  strength 0.15 (no change), GTAO off (no change), the back key at 2.6 (no change), a second window
  behind in the studio environment (barely). The cause was the back key's direction: it rakes the
  spirals from the left for the vitrine's engraving, and on the bare gears from behind that is a
  grazing angle, so they showed only their albedo through a dim, blurry reflection. By day the back
  key now comes from behind (−200, 260, −560) at 1.9 and the opened back is gold; the vitrine keeps
  the rake. The second window behind stays (harmless). Also: the accuracy chart's Chart.js legend is
  gone; a `.chart-legend` line of swatches under the chart is written by `drawErrorChart`, in the
  column's own voice. The manuscript's Sky trails are pen strokes now: the line width wanders by a
  little (two slow sines on the sample index, plus a slight thickening toward the present).
- 2026-09-13 (evening) Per-leaf lighting in the walkthrough. `Viewer.setMood("room" | "spot")` tweens
  a multiplier on the environment, the key and the back key (spot: 0.42 / 1.15 / 0.9, 0.9 s ease-out);
  `stepLights()` now owns all three intensities every frame as base × mood × beat, so the eclipse
  beat and the mood compose, and `setTheme` marks the lights unsettled so the mood is re-applied over
  the new base. Leaves that drop the room: "What the divers found", "Seeing inside the corrosion",
  "The pin and slot"; the crank, back-dials, welcome and explore leaves bring it back; closing the
  walkthrough keeps the scene but restores the room (`onDone`), and `reset` does too. The explore
  leaf now names Taken apart, the crank drag and the crank & chime box (a critique leftover: the
  sounds were found by accident).
- 2026-09-13 (night) Down the backlog. **Fragment A alignment**: with b1 isolated and the scan at
  50 % from 175 mm straight on, the scan's spokes lie diagonally across b1's cross at rotation 0;
  turned −45° about the axis (`FRAGMENT_POSE.rotation = [0, π/2, −π/4]`) they fall under b1's spokes
  at the epoch, and the scan's rim follows b1's rim on the left. +45° put dark bars across the
  spokes. Judged from screenshots at a few hundred pixels; the position is untouched. **Retrograde
  strip** (`Cosmos.drawStrip`, `#retro` under the Sky panel): each body's trail as longitude against
  time, 0–360° up the strip with the twelve signs as bands, the longest span (Mars, 2.3 yr) across
  the width, the pen lifted at the 360° wrap, the present at the right edge with a dot per body.
  **Parapegma row** in the front-dial ledger: the 24 attested lines (Bitsakis & Jones 2016) with
  English glosses in main.ts; the index letters sit at 2.2° and 17.2° into each sign as the texture
  draws them (schematic), so the row names the letter under the mean-Sun pointer within ±0.6° (the
  row goes accent-coloured) or the next letter ahead and how far. **Performance**: `?fps=1` shows
  fps, median and worst frame of the last 60 (this machine: 120 fps, 8.4 ms median); the bloom pass is
  skipped when the camera is behind the machine with the plates on and nothing taken apart, since
  every glowing part is on the front (`glowVisible`). Not done: merging static meshes (an export
  job), the 3D lit moon.
- 2026-09-13 (late) Stewart: go ahead on the HDRI; Table S3 authorised; touch works on a real
  device; the walkthrough card takes too much of the viewport; the Sky leaf should scroll the whole
  Sky panel into view. **Lighting phase d**: two Poly Haven HDRIs (CC0, 1k, ~1.7 MB each) in
  `web/public/hdri/`: `studio_small_09` (a small dark photo studio with softboxes) for the vitrine,
  `artist_workshop` (big windows, warm wood) for the manuscript, loaded with RGBELoader and turned into
  the environment with `PMREMGenerator.fromEquirectangular`; the hand-built rooms stand in until the
  file arrives and stay as the fallback (`?hdri=0` keeps them). Each is rotated so its main source
  sits front-left (0.6 rad / 2.4 rad) and scaled to the old exposure (0.7 / 1.05). Judged at full
  size: the vitrine's HDRI lifts the case wood and the plinth out of the black without losing the
  plate's glow (Stewart had called the vitrine "very dark"); the manuscript's needed 1.05 to match
  the hand-built brightness. `lightBase.env` follows the HDRI so the beat and moods compose.
  **Walkthrough card**: wider and lower (760 px, 14.5 px body, 82ch), and foldable: the "–" button
  folds it to one line at the foot of the stage (leaf, title, back/next) while the narration and the
  scene go on; remembered in `am_tour_folded`. **Focus**: a whole panel now scrolls to its top
  (`block: "start"`), a row to the centre, so the Sky leaf shows diagram, legend and strip together.
  **Parity**: the two versions are the same app with the same leaves and controls; only the frame,
  caption, hederae and inks differ. Stewart still finds the manuscript easier to see and the vitrine
  "cooler"; both stay. His "gaps in the geometry" by day: measured, the plates (x ±87, y −170..150)
  sit 10 mm inside the case (inner faces x ±81, y −171..151, z −49..41), so the boards' lit inner faces
  frame each dial; in pale oak that frame read as gaps. `Viewer.lineCase()` adds four thin dark boards
  0.3 mm inside the case (role "case", so Inside, the case box and the overture treat them as boards).
  **Table S3** (done by an Opus sub-agent, ~140k tokens): `tools/gen_dial_textures.py` carries
  `OBSERVED_HOURS` (the 15 surviving cells, a copy of eym.ts's table); those cells are cut solid with
  their real hours (two-event cells as "ΣωρΒ ΗΓ  Ε", the second event without "ωρ" to fit the cell),
  every other glyph cell keeps its schematic hour in a fainter ink (`INK_FAINT`, 45 % toward the
  plate, and a shallower cut on the bump). `blender/export_glb.py` now reloads every file image
  before exporting, so a texture change needs only gen_dial_textures → export_glb → the three
  gltf-transform steps (no build_all/dials/surface): web/public/models/antikythera.glb is 9.80 MiB.
- 2026-09-13 (late night) The rest of the backlog. **Hero renders** re-done (`blender/hero_render.py`,
  95 s for five views at 256 samples): the world is now the same Poly Haven studio HDRI the web vitrine is lit
  by, the 2k file in `assets/raw/hdri` (gitignored, CC0) with the 1k copy in `web/public/hdri` as the
  fallback, kept out of the frame by a Light Path "Is Camera Ray" mix so the camera still sees the dark room.
  This model stands +Y up inside Blender's Z-up world, so the equirect is turned a quarter turn about X and
  then about the studio's own zenith by the angle that puts its brightest patch (the mean of 32x64-pixel
  blocks, a softbox rather than a hot pixel; Blender's equirect has u = 0.5 - atan2(y, x) / 2pi) high and
  front-left, where the web key is. The three-light rig stays. The pin-and-slot view, seen from inside with
  the plates stripped, is flooded by the studio and was rendered at `HDRI_STRENGTH=0.5`. **Pointer trails**
  (`web/src/scene/trails.ts`): a long exposure of the stones. While the crank runs, the Sun ball and the five
  planet stones each leave a ribbon on their own plane (a flat strip 1.1 mm wide with four-component vertex
  colours, so the alpha fades and the width tapers toward the tail) holding the last 0.55 s of wall time, so
  at ten years a second the Sun is a full ring, Saturn a short arc, and Mars doubles back on itself. The
  samples are taken from the gear graph in sub-steps between frames (no more than 10 deg of the fastest body
  per sample, at most 32 sub-steps, the graph put back afterwards), so nothing aliases into chords; a jump of
  more than 1.5 years or a sleeping tab starts the trails again. The Moon's ball sits 6.5 mm from the hub and
  gets no trail. The ribbon meshes carry `isLine = true` so GTAOPass leaves them out of its depth and normal
  passes (it hides lines and points there), or they would draw an occlusion band under themselves; in the
  bloom pass they wear a dimmer copy of their own colour. Cost at ten years a second, front-close, 1.5 dpr:
  10.2 -> 12.3 ms median; nothing at rest (the trails fade and the meshes go invisible). `?trails=0`. **The
  Moon panel** (`web/src/ui/moon.ts`) is a lit sphere now: the near side's albedo from NASA's LROC colour
  mosaic (CGI Moon Kit, public domain, 1k, `web/public/textures/moon_1k.jpg`; north up, lunar east right),
  shaded per pixel on the 2-D canvas at device resolution with the Lommel-Seeliger law (flat to the limb at
  full, brightest at the limb at quarter) and 3.5 % earthshine, the light from the machine's elongation
  (0 new, 90 first quarter lit on the right). The manuscript draws the same tone field as an engraving:
  cross-hatch below 0.11, a single hatch below 0.26, a stipple on the maria below 0.4, parchment above, with
  a small ordered dither so the steps do not band. The old discs stand in until the map has loaded, and
  `litPolygon` (tested) is kept for them. **The accuracy chart** sampled every 5 days, which aliased the
  Moon's monthly wobble into moire; it now samples daily (about 450 ms for 80 years, computed once per epoch
  in an idle callback after the first paint) and folds each year into least and most, drawn as three bands
  (Moon with the pin-and-slot, Moon mean-only, Sun), so the drift and the size of the wobble read at once.
  Monthly windows were tried first and looked like a saw at 990 windows across 260 px. **The manuscript's
  top bar** is a running head now: no boxes, the actions in the rubric face parted by hederae, the version in
  hand underlined in red ochre, and every manuscript checkbox a small square drawn in ink (the OS widget was
  the last web thing on the page). **Merging static meshes: measured and not done.** The web scene has 142
  meshes and draws 1053 calls a frame from the front (895 from the back; 1.13 M triangles), seven passes over
  the same meshes (beauty, GTAO depth and normals, two shadow maps, bloom). Only the six b1 pillars and the
  front and sub plates share a material, a parent and a reveal direction; the four case boards part in four
  directions, the nine tubes belong to different arbors and travel with their wheels when taken apart, and
  everything else is a gear or a pointer. Merging the eight would save about 50 calls, 5 %, for a 10 MB model
  churn; the frame is fill-bound (GTAO and bloom at full resolution), not call-bound. Left as is.

- 2026-09-17 **Version 1.0, the finishing run.** Fable 5.1 coordinated Opus subagents through the
  superpowers subagent-driven-development loop (plan `docs/plans/2026-09-17-final.md`; one implementer at
  a time, a task review after each, a scoped re-review after each fix round, a whole-branch review at
  the end), all on branch `v1`, merged into main at the close. What landed, and the decisions taken:
  **Launch metadata**: description, Open Graph and Twitter cards, `web/public/manifest.webmanifest`,
  icons and the share image drawn by `tools/gen_icons.py` from the favicon motif and the hero render
  (the crop rule `OG_FOCUS` only bites on a source wider than 1200 px after scaling; the 1920x1200 hero
  has no horizontal slack); `theme-color` follows the version (lamp-black `#17120e`, parchment `#efe6d3`,
  hex literals in index.html, main.ts and the manifest, not tied to the OKLCH tokens in style.css);
  three's deprecated `RGBELoader` swapped for `HDRLoader`; the last em dashes removed everywhere (the
  narration transcripts too; the audio is unchanged). **Click a gear**: `Viewer.onSelect` fires on a
  press that moved under 6 CSS px (`CLICK_SLOP`) and released over the same gear; the pick now runs
  synchronously on pointerdown (`pickNow`) so a touch tap, and the crank on touch, have a hovered id;
  main.ts routes the selection through the inspector row's own click so the column and the scene
  never disagree; `trainFor` names the first train listing a gear (fix56 reads as True Sun, ju64 as
  Mars). **Save this view**: `Viewer.snapshot()` raises the pixel ratio to min(3, 2x), which must also
  be handed to both EffectComposers (they cache the ratio at construction), renders once, issues
  `toBlob` synchronously and restores in the same task; the button's title says "larger than the
  screen" because at dpr 2 the cap makes it 1.5x, not 2x; the Sky view saves its own 2-D canvas.
  **today and Share**: today is `civilToJdn` of the UTC date (2026-09-17 = JDN 2461301, 2230.36 years
  after the epoch; the Sun then reads 2.7 deg off and the Moon 117 deg, the Metonic cycle's two hours
  per nineteen years made visible); `stateUrl()` is the one builder of the address and Share copies
  it (prompt fallback when the clipboard is unavailable); the explore clip was re-narrated (`tour_explore`,
  31.7 s). Gotcha: `tools/narration.py` writes `duration: null` for clips it does not regenerate; the
  app never reads `duration`, so the two values were put back by hand and the script left alone.
  **Resilience**: `webglcontextlost` shows a label and the machine draws again on restore (three
  rebuilds its own state; one `render()` is enough, verified with `WEBGL_lose_context`); a browser
  without WebGL (`?webgl=0` to test) shows `web/public/still/iso.jpg` under a scrim, and the module
  stops, so the column and the version switch are inert there. **Offline**: `web/public/sw.js`
  (registered only in production builds) keeps the page network-first with an offline fallback stored
  under the path alone (the app's state lives in the query string), Vite's hashed bundles cache-first,
  and models, HDRIs, textures, data, icons and the still stale-while-revalidate; `/audio/` is never
  intercepted (Range requests). Deploy rule: bump `CACHE` in sw.js whenever the GLB or a texture
  changes, or a fresh bundle can meet the previous model for one visit; old hashed bundles accumulate
  until the name is bumped. **Quality tiers**: `Viewer.setQualityTier(0|1|2)` (1 drops bloom and DoF,
  2 also GTAO, 1024 shadow maps and one pixel per pixel, the cap handed to the composers too); the
  guard measures 90 frames, may escalate once more after another 90, and stands down under
  `?quality=high|medium|low`. **The parapegma as Bitsakis and Jones 2016 read it** (Almagest 7.1,
  open access at NYU's archive; the verified digest that drove the change is
  `docs/research/parapegma-bitsakis-jones-2016.md`, and the run's ledger with every ruling is
  `docs/plans/2026-09-17-final-ledger.md`): two alphabetic sequences, one per plate, four columns of a season each running clockwise;
  a letter stands immediately clockwise of a graduation mark and graduation 1 is the sign boundary, so
  the degree into the sign is the graduation less one; 13 letters read on the bronze of Fragment C
  (Virgo 19 and 21, Libra 1, 11, 14, 16, Scorpio 1, 4, 17, 22, Sagittarius 1, 3, 7), 6 from the numerals
  after the parapegma lines (Aries 21, Taurus 1, 11, 17, 25, Gemini 10; the paper's Greek reads KA for
  Aries lambda where its English says 24, KA was taken), 5 restored at sign boundaries (Capricorn alpha,
  Aries iota, Gemini pi, Cancer mu, Leo pi), 18 lost and not drawn; solid ink for the 13, faint for the
  11, in `web/src/astro/parapegma.ts` (with `parapegmaAt`, tested) and the same table in
  `tools/gen_dial_textures.py`; the plates carry the four columns with the editors' brackets for
  restored names and a rule for lost lines, the Greek phrasing still reconstructed; the model was
  re-exported headless (`blender.exe -b build/antikythera.blend --python blender/export_glb.py`,
  exit 0, GLB 9.80 to 9.85 MiB) since Blender's socket was not open. Left as it was: the one attested
  numeral (11) in PP1 col. i is not drawn because the paper cannot say which line carries it; the
  0.6 deg "on the letter" window does not wrap past 360. **Narrow widths**: the manuscript running
  head overran the title between 900 and 1200 px once Share joined it, and the title ran under the
  date on a phone; the fixes live in two media blocks appended at the end of style.css because the
  existing blocks precede the manuscript section and a media query adds no specificity, which also
  explained three manuscript phone rules that had been dead since the manuscript was built (moved).
  Browser-pane testing gotchas: with the pane hidden, requestAnimationFrame and timers are
  throttled, so drive `window.__viewer.render()` from `javascript_tool` in loops under 30 iterations;
  pin the camera first (`__viewer.view("front")`, `controls.autoRotate = false`) or the idle orbit
  moves the target between screenshot and click; the pane's drag tool reports "page navigated"
  because the app rewrites the address with replaceState; synthetic PointerEvents with a made-up
  pointerId make OrbitControls throw a harmless NotFoundError.
- 2026-09-18 Stewart: the walkthrough ran too fast to make sense of the Moon's phases or the Sky chart. Every leaf that
  turned the crank at a year a second (crank, back dials) or four months a second (planets, sky) now runs at a
  month a second, the speed the Moon leaf already used; the planets leaf's text says so. Free exploration keeps
  a year a second as the default.
- 2026-09-18 **Version 1.0 called, and the project page written.** The last of the finishing run's
  deferred minors were cleared, so the backlog in NEXT_STEPS.md is now only taste calls and things
  deliberately left: `trainsFor` names every train a shared wheel turns in (the fixed 56 under the
  Sun and the three outer planets used to call itself True Sun, and the 64 named for Jupiter called
  itself Mars), the parapegma's 0.6 deg window is measured round the circle so 359.8 deg stands on
  iota, a context restored mid-download puts the progress line back instead of leaving the reset
  notice up, `tools/narration.py` carries over the durations of clips it does not regenerate, and a
  test in `web/src/ui/theme.test.ts` holds the two browser-chrome hexes together across index.html,
  the manifest and main.ts (they cannot be the OKLCH tokens: the colour is read before any
  stylesheet is in hand). Two earlier items were already done in the finishing run and are struck:
  the Share button carries `aria-live="polite"` and its label changes, and the "twice the screen"
  comments were corrected. **The three-quarter view was framed too tight**: at fov 38 the iso preset
  stood 561 mm out and the case filled the frame exactly, so the top corner and the plinth were
  shaved off at every stage wider than 6:5. The preset is now 1.18x further out, [354, -260, 496].
  Caught by screenshotting the app at 1600x1000 for the README, which is an argument for taking the
  pictures. **The project page** is `docs/index.html`, served by GitHub Pages from the `docs` folder
  (with `.nojekyll`): the exhibit's own palette and type, the hero render, the eight screenshots in
  `docs/screens/`, the ledger of counts, how it is built, how the numbers are checked, and the
  sources. One CSS trap worth remembering: `.hero { padding: 40px 0 8px }` reset `.wrap`'s side
  gutter to zero through the shorthand, so the hero ran to the edge on a phone; it is written as
  `padding-top`/`padding-bottom` now. The screenshots were taken with Playwright against the dev
  server, pinning the camera first (`__viewer.view(name, 0)`, `controls.autoRotate = false`,
  `lastInput = performance.now()`) because the idle orbit starts after twelve seconds and had
  wandered the camera inside the case in the first attempts.
- 2026-09-18 Stewart: the walkthrough could not be moved on because the leaf's text ran off the
  screen with nothing to scroll. The card is `position: absolute; bottom: 22px` in the stage with no
  cap on its height, so on a short window it grew upward, up behind the top bar, and the stage's
  clipping took the title and the first lines with it. Reproduced by walking all fourteen leaves at
  a set of sizes: fine at 1366x768 and 1280x620, but at 844x390 (a phone on its side, and about what
  a short window or a browser pane gives) twelve of the fourteen were cut, the Explore leaf by 81 px,
  and in the manuscript at that size every one of them. The card now caps at the stage,
  `max-height: calc(100% - var(--onboard-bottom) - 16px)`, and is a flex column so the head, the
  foot and the progress rule hold their places while `.onboard-body` scrolls (thin scrollbar,
  `scrollbar-gutter: stable` so the prose does not shift between leaves, `overscroll-behavior:
  contain` so the page behind does not move). `--onboard-bottom` carries the offset the narrow and
  manuscript blocks already set, so each keeps its own. Folded mode is untouched, and nothing
  changes on a window tall enough to have shown the whole card before.
- 2026-09-18 Stewart, on the Games dial at walkthrough leaf 9: "the dial on the right seems flipped,
  it's rotating around the pointy end." He was right, and it was four pointers, not one. **What the
  optimiser did:** `gltf-transform optimize` packs mesh positions into a quantized range and makes up
  for it with a transform on the node carrying the mesh, so the mesh comes out centred on its own
  origin and the node moves to where that centre belongs. A node with children cannot take the
  compensation and is given a child to carry it instead. The Metonic and Saros pointers have follower
  pins, the planet rings have stones, the Moon has its disc: those kept their pivots on the arbor. The
  date, Games, Callippic and Exeligmos pointers have no children, so their own translations were
  overwritten: `ptr_date` sat 33.6 mm off b1's axis, the three small ones 4 mm off theirs. The machine
  writes each pointer's assembly offset onto exactly those nodes, so the offset swung the pointer
  bodily round the arbor instead of turning it on the arbor: the body lay at bearing φ while pointing
  along φ+θ. At this epoch the Games and Callippic offsets are both a half turn (the epoch falls in
  games year 3 and Callippic quarter 2), which put the tip 1.8 mm the wrong side of the arbor and the
  blunt hub out at the 9.5 mm rim, exactly as Stewart described. Exeligmos escaped notice only because
  its offset is zero at this epoch; at another epoch it would have gone the same way.
  **The mend** is `web/src/mech/pivots.ts`, called on the loaded scene before `GearGraph` reads
  `am_pointer`: each displaced pointer is hung under a new pivot on the arbor, keeps its offset as its
  own translation, and the pivot inherits `am_pointer`, which is Blender's arrangement restored. Done
  at load rather than in the export because the optimiser will do it again to any pointer that loses
  its last child. Five tests in `pivots.test.ts` hold the geometry, including that the total angle up
  the chain is unchanged. **Nothing the exhibit reports was ever wrong**: `reading()` sums rotation.z
  up the chain and that sum was already right. Checked by reading all ten displays at 3 years from the
  deployed build and the mended one: identical to four decimals. Only the drawing was wrong.
- 2026-09-18 Stewart, on the case: "the wooden box is like a two way mirror, on the outside it's
  textured but from the inside it looks like there's no wall there." The boards are solid and
  double-sided, so nothing was missing; what he was seeing was `lineCase`'s lining. The boards' inner
  faces take the box unwrap's narrow 9 mm strip of u across their 90 mm of depth, so the grain smears
  into vertical streaks, and the lining was added (2026-09-13) to cover that with a dark panel. Flat,
  untextured and near-black in the vitrine, the panel read as a hole. The lining is now the wood's own
  material cloned and taken to half its light, with the plane's UVs scaled to the boards' own 120 mm
  to the UV unit, so the grain runs on at the right size and follows the theme through `tuneLining`.
  The deeper fix, giving the case boards a proper box unwrap in `box_bm`, would want a Blender rebuild
  and is in NEXT_STEPS.
- 2026-09-20: **the case boards got a real box unwrap, and the lining went.** The deeper fix left in
  NEXT_STEPS on 2026-09-18. `box_bm` in `blender/dials.py` projected x for u on every face, which is
  right for a thin plate lying in the xy plane and wrong for a board standing on edge: `case_left` and
  `case_right` are 9 mm thick in x, so their broad faces took a 9 mm strip of u across 340 mm of
  height and the grain smeared into vertical streaks. It now picks, per face, the two axes the face
  actually spans, which is the same rule `surface.py`'s `box_uvs` already used for meshes arriving
  without UVs; the span stays the boards' own 120 mm, so the outside is pixel for pixel what it was.
  Only faces whose normal is dominantly x change. Rebuilt headless in two invocations, no Blender
  session and no MCP: `blender -b --factory-startup --python blender/build_all.py -- --out build`,
  then `blender -b build/antikythera.blend --python blender/dials.py --python blender/surface.py
  --python blender/export_glb.py` (Blender takes several `--python` flags and runs them in order,
  which is the headless equivalent of the socket's one long session). The AO bake fell back to the
  CPU, the Intel Arc driver being older than oneAPI wants, and still finished inside three minutes.
  **The rebuild is faithful:** the rig verified at 69 gears and a worst error of 5.3e-05 rad, and
  `dist/gears.json` came out byte for byte the file already deployed. `case_left`'s UVs now run
  -1.000..1.833 in u and -0.833..2.000 in v where they used to be a line. The optimiser displaced
  exactly the four childless pointers again (date, Games, Callippic, Exeligmos) and `pivots.ts` mended
  all four at load, as it was written to; all fourteen displays at three years read identical to six
  decimals against the deployed build. **The lining is gone**: `lineCase` and `tuneLining` are removed
  from `web/src/scene/viewer.ts` with the four planes and the cloned material, because the boards'
  own inner faces now carry the grain at the right scale and the baked AO keeps the inside of the box
  darker than the outside. Checked in both versions at the front, close to the dial and from inside
  the case; the manuscript's pale oak was where the old panel read as a hole, and it reads as a wall
  now. `CACHE` bumped to `antikythera-v2`.
- 2026-09-20: the project page now links the plan and the ledger from "How it is built". Pages serves
  the whole `docs` folder, so `docs/plans/` was already public; linking it makes that a decision
  rather than an accident. Read them first for anything private: there is nothing in them but the
  work, and the only key they mention is `ELEVENLABS_API_KEY` by name, never its value.
- 2026-09-20 Stewart, two asks: the long exposure on the Sky stage, and "on the lighter version can
  we have the moon still look like the moon like the dark version".
  **The Moon in the manuscript** was an engraving: the photograph thresholded into cross-hatching on
  the night side, a stipple on the maria, bare parchment on the highlands. It is the same photograph
  now, taken through the page's inks instead: a sepia duotone (`SEPIA` in `web/src/ui/moon.ts`) from
  iron-gall brown to parchment-white, with the map's own greys deciding everything between, so the
  craters and the maria are the LROC mosaic's and not a pattern. Two things had to be got right.
  **Contrast**: the first pass boosted the albedo and lifted the gamma, which clipped the highlands
  and left the maria pale, a flat biscuit disc; `grey * shade * 1.45` with no lift separates them.
  **The night side**: against the vitrine's black panel an unlit limb simply disappears, but the same
  ink on cream is a mud-coloured disc, and a twelve-per-cent crescent read as a full Moon with a
  bright edge. The night side is washed thin instead (alpha `0.2 + 0.8 * lit^0.45`), so the page shows
  through it and a crescent is a crescent. Checked at full, gibbous, quarter and a thin crescent. The
  vitrine is untouched.
  **The long exposure** (`long exposure` in the stage bar, on the Sky stage only, `?expose=1`, carried
  by Share): the trails keep their whole history instead of the last `span`, so the figure each body
  makes draws itself. Venus's eight-year pentagram, Mars's chain of retrograde loops, Saturn's
  rosette. Three things came out of building it, and two of them were bugs that were already shipped:
  - **The trails were being rebuilt from scratch sixty times a second.** `tick` called any move of
    more than 0.05 years a jump, and a frame at ten years a second is 0.167 years, so every frame at
    the top speed threw all seven trails away and re-sampled them, about a thousand evaluations of
    the gear graph per frame. `tick` now takes a `continuous` flag, which `main.ts` sets from
    `playing || viewer.cranking`, because only the caller knows whether the crank is turning or the
    visitor jumped. Measured: tick 5.78 ms -> 0.45 ms a frame at that speed. Then the sub-stepping
    below put some of it back deliberately, to 1.38 ms, and the whole Sky stage is still cheaper than
    it was.
  - **A tight continuity ceiling fails silently on a slow machine.** With the ceiling at 2 years a
    frame, anything under 5 fps read as a jump every frame and the exposure quietly accumulated
    nothing. It is 25 now, so a slow machine gets a coarse exposure rather than none.
  - **The sub-step cap was too mean.** Drawing frame to frame joins a body to itself by chords across
    its own circle (a sixth of a year is 240 degrees of Mercury), so `advance` walks the machine
    between frames as `trails.ts` does. At 32 steps a slow frame put Mars across the sky in straight
    lines; a sub-step costs about a hundredth of a millisecond and the work per year of crank is the
    same whatever the cap, so it is 128, which also took the Sun's ring from a visible polygon to a
    circle at ordinary speeds.
  **What it cost and what bounds it.** Memory is bounded by thinning: at `EXPOSURE_CAP` = 3000 samples
  a trail drops every other sample and doubles its step, so an exposure runs as long as you like at a
  resolution that falls off slowly (600 years still sits at ~1800 samples). Drawing thousands of
  segments one `stroke()` at a time is 1 fps, so everything older than the last span is one path at
  one faint weight and only the head keeps the per-segment fade; each sample also carries its own
  cosine and sine, since the trigonometry was most of the redraw. Measured at 120 years, both canvases:
  tick 1.45 ms, draw 5.26 ms a frame, against 1.38 and 3.39 with the exposure shut.
  **The Moon is never held open** (`hold: false`). It goes round twelve times a year, so as the
  thinning coarsens its step the chords cut across its own circle and a century of it is a spiked star
  through the middle of the diagram: an artefact of the sampling that says something false about where
  the Moon goes. Its month-long loop is still there at rest, which is where it means anything.
  The retrograde strip skips samples older than its own width, or an open exposure would draw outside
  its box. `window.__cosmos` is exposed alongside `__viewer`, which is how all of the above was timed.
- 2026-09-21: **the sky's libration on the Moon face** (`the sky's libration` under the Moon, `?lib=1`,
  carried by Share). The last buildable line of the backlog. The machine's phase ball shows one face
  always, so this is the sky's, not the machine's, and the panel says so twice: the box is named for
  the sky, and the foot says the face is turned to where the real Moon stood that day under the
  machine's light. The light, the terminator and every number above the new row stay the machine's;
  only which part of the map falls on the disc changes. `moonLibration` in `web/src/astro/truth.ts`
  takes the sub-Earth point from astronomy-engine's `Libration` (Meeus ch. 53, through `timeFromJd`,
  so no JS `Date` ever touches a BC date); `selenographic` in `web/src/ui/moon.ts` tilts the view by
  the latitude and turns it by the longitude before the map lookup, and three tests hold it (no
  libration is the mean face, the disc's centre lands on the sub-Earth point, the limbs move the
  right way). The position angle of the axis is left out: the Moon is drawn north up, as its
  terminator already is. Checked by eye at the extremes (7.9 W 6.7 S against 7.9 E 6.7 N): Mare
  Crisium sits on the limb in one and well inside it in the other. **Cost**: the map lookup is now
  cached per libration to a tenth of a degree (under a texel of the 1k map); a draw is 1.07 ms with
  the face still and 2.45 ms when the libration changes every call, and the panel only redraws four
  times a second while the crank turns. Off by default, because the panel's first job is to show
  the machine's Moon.
- 2026-09-23: **the review before calling it final** (Opus 5.5, with three read-only reviewers:
  code, the historical claims, performance and accessibility). What was wrong, and is fixed:
  **The copy claimed more than the sources.** The Moon leaf said "five gears" and listed six (three
  meshing pairs, 64/38 x 48/24 x 127/32); the X-ray machine was eight tonnes, not twelve; the Games
  gloss named Delphi (a place) for the Pythia and left out the Naa and the Halieia that the dial model
  already had; the welcome said every tooth count was read from the scans when 39 of the 69 gears
  are the 2021 model's and most surviving counts are estimated from broken rims; only Venus's 462
  and Saturn's 442 are read on the cover inscription; the loops are an epicycle's, which Ptolemy
  refined, not Ptolemy's; the month names are a Corinthian-family calendar, probably Epirus, not a
  dialect; the solar hits count an eclipse anywhere on Earth; Voulgaris et al. is Almagest 14.1
  (2023). Added: Stais in 1902 and the 82 fragments, the epoch is not the date it was made (wreck
  c. 70-60 BC), the 2024 recount of the calendar ring's holes points to 354 not 365 (the ring is still
  drawn with 365 as Freeth 2021 has it, and says so), and the 2025 argument (Szigety and Arenas, a
  preprint) that teeth as uneven as the measured ones would have jammed. `tools/narration.py` is now
  one clip per leaf in walkthrough order, each the leaf said aloud; the unused `metonic` clip is gone.
  "A green crust" became "a crust of corrosion", since the CT texture renders terracotta.
  **Performance** (measured by the reviewer, 10 Mbps): a first visit moved 35.8 MB because the worker
  registered on `load` and fetched the model a second time alongside the page, plus the fragment and
  both rooms; it now registers three seconds after the machine assembles, when its fetch of the model
  is a revalidation, and `/models/` and `/hdri/` are cache-first with no background refresh (CACHE v3;
  they change only with a CACHE bump anyway). `fragment_a.glb` was raw float geometry: meshopt takes it
  from 10.64 to 3.16 MB (a WebP pass on top saved 60 KB and meant quantising twice, so not done).
  `errorBands` ran in an idle callback with a 3 s timeout whether or not anyone looked: 1.3 s of main
  thread on desktop and about 6 s on a throttled phone. The chart, the bands and the Saros audit now
  wait until "How accurate was it?" is opened, and Chart.js is its own chunk (`web/src/ui/chart.ts`,
  70 KB gzip out of the first load). `web/public/_headers` gives `/assets/*` a year, immutable.
  **Accessibility.** Enter on the walkthrough's next button went two leaves and back did nothing (the
  card's global key handler also fired); arrows on the years slider turned leaves; Space on a panel
  header turned the crank; the Manuscript theme button carried `data-theme="manuscript"` and so took
  the manuscript's whole token block (2.29:1 in the vitrine), now `data-set-theme`; `--ink-faint` was
  3.2:1 and 3.7:1, now 4.5:1 or better on every ground (vitrine L 0.60, manuscript 0.48); reduced
  motion now also stops the idle orbit and the crank starting on a return visit, and smooth scrolling;
  the canvases are `role="img"`, the chart is labelled, the title is an `h1`; the card is a labelled
  region whose body is a polite live region; the sky legend lights a body on focus.
  **Also:** the view buttons and the Exhibit menu had no ground and vanished over lit bronze in the
  close views; a `?lib=1` link at the epoch left the Moon's column without the libration row
  (`readUrl` now ends with `update(true)`); a saved picture's object URL is revoked after 4 s, not at
  once (Safari). **The back dial texture:** the Games dial's second lines ran across the divider and
  into each other, and the Metonic spiral's long month names ran into the next cell on the inner
  turns; the Games names now sit level at the middle of each quarter and `Dial.text` takes a `fit`
  width so a name is set smaller to fit its cell. Model re-exported headless; 10.28 MB.
  **Environment gotcha:** OneDrive was not running, and 1,589 files in `web/node_modules` and four
  reflogs in `.git/logs/refs` were cloud-only stubs that nothing could read (tsc, vitest and git commit
  all failed with UNKNOWN or "unable to append"). `npm ci` rewrote `node_modules`; the four reflogs
  were renamed `*.onedrive-stub` (not deleted) so git could start new ones. Check with
  `attrib` for an `O` flag if a tool fails to read a file for no reason.
- 2026-09-23, later: **Stewart approved the review's five recommendations**; the ledger is
  `docs/plans/2026-09-23-review-run.md`.
  **The "floating crank" was the Sun pointer.** Stewart's side view showed a stack standing far out
  of the front with a glowing ball at its tip. The crank itself was right (axle from the wall, knob at
  x 108). `blender/dials.py` placed the tubes, rings and pointers of the three pin-follower carriers
  (`mercury_ptr` z 10, `venus_ptr` 11.5, `true_sun_ptr` 29.5 in `followers`) as if they sat at zero,
  because it looked their depth up in the gears alone: the Sun's pointer and ball stood at z 65-71,
  35 mm off the plate (z 30), and Mercury and Venus 10 mm too far out, out of the intended order.
  `HOST_Z` now holds gears and followers alike. The stack runs date 33, Saturn 33.8, Jupiter 34.6,
  Mars 35.4, Sun 36.2, Venus 37, Mercury 37.8, dragon 38.6, Moon 40. Stacked that tight, the old
  round stones (3.6 mm high on rings 0.8 mm apart) and the Sun's 2.6 mm ball were swept by the
  pointers above them, so the stones are inlays (scale z 0.22), the ball is r 1.9 inside its
  pointer's layer, and the dragon's head is flattened to 0.35.
  **The bronze.** ACES pushed lit bronze to saturated yellow, which is why the gears read as gold
  foil whatever the albedo; the vitrine now tone-maps with AgX at exposure 0.72, gives colour back
  with a `saturation` uniform in the final pass (1.15, applied in linear light before the tone map),
  and the gear bronze is 0.8 of its exported colour with roughness 0.92, the plates' mottle halved
  (`PLATE_MIX` 0.5, colour 0.62), vignette 0.62, grain 0.024. The manuscript keeps ACES at 1.0:
  under AgX its parchment went grey, and it was balanced under ACES in the first place. Tuned live
  through `__viewer.tuning` (the shared shader uniforms) and the materials on `__viewer.root`.
  **The plinth** is a RoundedBoxGeometry block, a dark shadow gap and an eased top slab with a
  canvas speckle, so the spot rolls along its edges instead of flaring into a white line.
  **The spirals** are cut as slots in `tools/gen_dial_textures.py`: 0.8 mm of `SLOT` ink, bump depth
  8, with one more turn drawn as a rule to close the outside; at 2048 px the old 0.2 mm hairline had
  vanished. The model grew from 10.3 to 11.0 MB with the busier normal maps.
  **Only what survives** (Exhibit menu, `?survives=1`) isolates the 30 gears whose `am_status` is
  `surviving`; `Viewer.onIsolate` hands back the very array passed to `isolate`, so a train a
  visitor clicks unticks the box by itself. **Front and Back** stand at 670 mm aimed at y -32: at
  560 the case top sat under the view bar. **A phone's portrait stage** keeps only 0.9 of the 6:5
  width of view (`keep` in `resize`), so the machine fills the height. **The colophon** says the
  Halieia points to Rhodes and the months to Epirus (Iversen 2017), and names no maker.
  **SEO and sharing:** a descriptive `<title>`, canonical, robots, `og:site_name`, `og:locale`,
  `og:image:type`, `twitter:image:alt`, a JSON-LD WebApplication, `robots.txt` and `sitemap.xml`
  (the root only: `?theme=manuscript` canonicalises to it). The share image is recut from new hero
  renders under `og.jpg?v=2`, since Facebook and the rest cache by address. Share uses
  `navigator.share` where the pointer is coarse (phones, tablets) and the clipboard elsewhere.
  **The hero renders run headless** now: `blender -b build/antikythera.blend --python
  blender/hero_render.py` (all five views in under four minutes on this machine), then
  `python tools/gen_icons.py`. **viewer.ts** is 962 lines: the room, the shaders and the material
  dressing moved to `room.ts`, `shaders.ts` and `materials.ts`; interaction and animation stay in
  the class, whose state they share.
- 2026-09-24: **the walkthrough card, Arthur, and the landing page.** Stewart could not reach the
  card's back and next: the stage ran past what his window showed and the card was pinned 22 px off
  the stage's foot. It is a lower third now (`--onboard-bottom: max(22px, 9%)`), and
  `Onboarding.fit()` lifts it by however much would fall below `visualViewport` on every leaf,
  resize and fold; `#app` takes `100dvh`. Measured with the page forced 300 px taller than the window:
  the card still ends at 891 of 903. **Narration** re-recorded in full in Arthur, an older British
  documentary voice from the ElevenLabs library that Stewart chose from four auditions (George, Liam
  Dale, AK, Arthur); `narration.py` finds him by id. Imitations of real people were ruled out.
  **Found while filming:** unticking taken apart under only what survives closed the case over the
  survivors; `applyVisibility` now keeps it open while any wheels are isolated. **The landing page**
  (`docs/index.html`) is filmed from the running exhibit, frame by frame off the WebGL canvas with the
  date stepped by hand (`docs/plans/2026-09-24-landing.md`, `tools/landing_clips.py`), since no ffmpeg
  was at hand and animated WebP plays in a README too: a hero that scrolls a year of the crank (40
  frames, with dials for the crank's 4.65 turns against the main wheel's one), the fourteen leaves in
  a sticky stage whose address bar is a real link to that state and which Arthur reads on request,
  seven views, the exhibit itself in an iframe on request, and phones. 24 MB of clips, loaded as they
  come into view. **OneDrive** came back overnight and put stale cloud copies of nine files over the
  committed ones, keeping ours as `*-StewartPC`; every copy matched HEAD, so HEAD was restored.
- 2026-09-26: **moved out of OneDrive.** The project now lives in
  `C:\Users\stewa\Documents\Claude\Blender Tests\antikythera`; the OneDrive copy is stale (OneDrive
  rolled its `.git` back to 8ce219c) and is left for Stewart to remove. The new copy was checked against
  `origin/main`: its "modified" files were line endings only and its eight `*-StewartPC` conflict copies
  matched HEAD byte for byte, so both were cleared. The nine scripts that defaulted `REPO` or `ROOT` to
  the OneDrive path now point at the new one. The two audition voices (AK, Liam Dale) were removed from
  the ElevenLabs library; Arthur is the only one kept.
- 2026-10-18: **accuracy pass against Freeth et al. 2021** (paper, SI and Fig. 3 read directly; full
  table in `docs/ACCURACY-2026-10-18.md`). Every tooth count, train, period relation (Mercury 1513/480,
  Venus 289/462, Mars 133/284, Jupiter 315/344, Saturn 427/442, nodes -5/93), Table S8 count and Table S9
  offset matches. Fixed: leaf 7 said the phase ball differences the sun and moon *pointers*, but the
  2021 model (and this app) feeds it the mean Sun through b0 (narration script updated, the clip still
  needs re-recording); the landing page no longer says the 69 gears are "rebuilt from the real tooth
  counts", says only the numbers 462 and 442 are read, calls 1513/480 Mercury's epicycle, lists the
  dragon hand as hypothetical in the paper itself, and gains a "Where this copy departs from the 2021
  paper" note (display simplified, true-Sun eccentricity 1/24 our choice, pointers fitted to a modern
  ephemeris, module and layout geometry). The SI caption to Fig. S22(e) says 40 ~ 24 for Mercury where
  Fig. 3e says 40 ~ 20; the app follows 20.
- 2026-10-23: **second accuracy pass, with Gemini 4 Argon as a referee** before writing to the Freeth team
  (`docs/ACCURACY-2026-10-23.md` has the table; `gemini-4-argon` is reachable with this repo's own key, through
  `tools/gem.py`). Every finding was checked against the code, a measurement or a source first; one was rejected
  (the claim that 2008 dropped the Callippic dial). **The 3D Moon pointer was up to 20° off the sky**: the lunar
  pin-and-slot (k1) was never phase-fitted, so its anomaly ran roughly opposite, while the column, computed
  separately, was right; `phases.ts` now fits k1 with the planets (3D and column agree within 0.75°).
  **The Voulgaris epoch broke the eclipse audit** (0 hits, 66 false alarms): the Saros and Metonic cells were
  set as if every epoch were a full moon. `calibrate` keeps the cell as a fraction now, and in Freeth's EYM a cell
  opens at the first crescent with its full moon at 17/38, so cell 1 opens 17/38 of a month before 12 May 205 BC;
  the 178 BC epoch lands 0.96 into cell 119, a surviving solar glyph, on NASA's annular eclipse.
  `calibration.test.ts` pins both epochs' audits and the column Moon. `apogee0` is the ephemeris apogee, not the
  Moon's own longitude. The front column reads the zodiac and the parapegma off the true-Sun pointer. Copy:
  12 May 205 BC is credited to Carman and Evans *and* Freeth (both 2014); the calendar ring's 354 is Budiselic
  et al. 2020's measurements analysed by Woan and Bayley 2024, not a recount; the 2025 jamming preprint simulated
  Edmunds 2011's error estimates; leaf 13's "within about two degrees" was measured and is now "about three and a
  half near the epoch, then a degree every eighteen years" (254/19 runs 0.056° a year fast against a tropical
  year). Narration for leaves 5, 6 and 13 re-recorded in Arthur and checked by transcript (Gemini 3.5 Flash) and
  loudness (-23 LUFS, as the neighbours). The README's fourteen stills were re-shot from the fixed build: leaf 7
  still showed the pre-18-October text. **Filming without a browser launch:** this session's sandbox cannot spawn
  Chromium, but the Playwright MCP can: `page.screenshot` in a loop at ~4 fps off the dev server, then ffmpeg with
  the leaf's mp3 laid back in, gives a narrated video a model can watch.
  The video critique moved three leaves: leaf 10 has a `saros` camera above the card, leaf 4 isolates a1 and b1
  from a `crank-input` camera, and `Viewer.holdOrbit` keeps the idle orbit still while the walkthrough is open
  (it was carrying the camera round to the case's blank side mid-sentence). Both Gemini runs said 2008 dropped
  the Callippic dial; it did not (Freeth et al. 2008 SI, "Metonic, Olympiad & Callippic Dials"). Treat a
  confident repeat from the same model as one claim, not two.
- 2026-10-23, later: **a new landing page** (`site/`, https://antikythera-5fq.pages.dev), rebuilt from
  scratch. The one bold idea: the scroll is the crank. A sticky stage draws 73 frames of the front dial
  (one every 1/72 turn of b1, from 12 May 205 BC) on a canvas by scroll position, with the date (from
  `python/mech/jd.py`, matching the exhibit's own readout), the Saros cell, and notes for the three glyph
  months that year read off the exhibit's eclipse panel as it was filmed (cell 2 a hit plus the unglyphed
  total solar eclipse of 25 Jun 205 BC as a miss; cell 8 two hits; cell 13 a hit). Forum and Newsreader on
  lamp-black and bronze. **Filming** is `tools/landing/`: `shots.json` holds each shot (URL, setup, dolly,
  orbit, date step, frames), `mkshot.py` writes a Playwright script into `.playwright-mcp/shots/` from
  `film_tpl.js`, run it with the Playwright MCP's `browser_run_code_unsafe(filename=...)` against the dev
  server; it hides everything but the stage canvas, steps the date, waits two frames and screenshots, so
  motion is exact. `encode.py` (run from `.playwright-mcp/`) makes the loops (last second crossfaded into
  the first), posters, WebP scrub frames and `og.jpg`. A Gemini critic watched a scroll-through; taken:
  the dial refilmed pulled back, a pointer key, notes that linger, "Hellenistic" dropped from the
  manuscript edition (Ptolemy is Roman-era; the app's tooltip too). Rejected: b1 224 teeth (Table S8: 223),
  an 18-year platform (e3: 8.88). **The hub** (samizdat-e0x.pages.dev) reel takes a project's
  `showcase.json` clip unless `projects.json` gives a `clip`; Antikythera's now points at
  `docs/media/hub-reel.mp4`, a 12-second cut (fragment, the scan with the wheels inside, taken apart, the
  sky's long exposure). The hub was deployed from a build whose page text matched the live one line for
  line; Hearthfall's newer local hub clip (committed, not pushed) was swapped back to the live copy so
  this deploy published nothing of another project's.
- 2026-10-23, evening: **three changes after Stewart tried it.** (1) The landing page's scroll-driven year
  read badly in practice: each wheel step only turned the dial, and visitors would not know anything lay
  below it. It now sits after the back dials as an ordinary 16:9 stage that plays the year by itself while
  on screen (8 frames a second), holds 4.5 s on each glyph month so its note can be read, and has a pause
  button and a crank slider; ordinary months show a quiet "no glyph, and NASA has none" line, true of every
  glyph-less cell that year. (2) The exhibit opens on the invitation to the narrated walkthrough on every
  visit that is not a shared link (it was first visits only, and returning visitors got lost); the panel
  has its own ground so it reads over the wood in both themes. (3) The narration is re-recorded in
  ElevenLabs' "David - Documentary" on `eleven_v3` with Seked's settings (stability 0.5, similarity 0.8,
  style 0, speaker boost), the voice picked by ear for Seked on 21 October; `pick_voice` asks for the id
  directly, since a library voice may not be in the account list. Years are spelled out in the epoch leaf
  ("two hundred and five BC"; v3 read 205 as "two-oh-five"). All fourteen clips transcript-checked by
  Gemini; loudness -16 to -18 LUFS. The Arthur clips are not kept in the repo (git has them).
  Fragment A's stray rod and hairline are in the scan mesh itself; NEXT_STEPS has how to cut them.
- 2026-10-23, last: **the walkthrough card stands beside the machine, and the end of the tour puts the
  machine back.** On a stage at least 840 by 500 px the card is a column down the left (`.onboard.docked`,
  chosen in `Onboarding.fit`), and `Viewer.setFrameShift` moves the picture right by half the width the card
  covers, with `camera.setViewOffset`, so nothing moves in the scene and the machine is simply drawn centred
  in the space beside the card; the Sky's 2D canvas follows by `--tour-shift`. Smaller stages (phones) keep the
  lower third. Finishing or closing the walkthrough now runs `resetExhibit()` (the whole machine, closed, at
  the three-quarter view, turning); folding the card still keeps the scene. **A real bug under the "plate
  left off" report:** the pin-and-slot leaf lifts the plates and isolates a train in the same moment, and the
  two each recorded the other's temporary material, so after the train was let go nine parts of b1's frame
  (the circular plate, strap, pillars and calendar ring) wore a disposed lift copy at 0 % opacity. `isolate`
  now keeps the part's own material when it is mid-lift, `finishReveal` leaves a ghost a ghost, and a mesh
  nested in two lifted roles is cloned once. Starting the walkthrough by any route hides the invitation.
- 2026-10-29: **Tony Freeth replied, and this pass fixes what he called out** (ledger:
  `docs/ACCURACY-2026-10-29.md`). Before it: git tag `v1.2-pre-freeth-review`; live Worker version
  31f4c6d1-33c2-42ad-828b-4637e0a04f96 (`npx wrangler rollback` to it if needed); the web GLB of that version is
  also kept, untracked, at `build/antikythera.web-pre-freeth.glb`. What changed and why it is built this way:
  * **a1** stands on b1's front face at the rim and turns the same way as b1's teeth carry it. The solver's spur
    rule is negated for a pair flagged `crown_same_sense` in `gears.json`; `test_input_crown_gear` pins +223/48.
  * **Front display = Fig. 7.** Ring radii live in one table, `FRONT_RINGS` in `tools/gen_dial_textures.py`,
    written to `dials.json` for `dials.py`. One texture (`front_rings.png`, material `FrontRings`) serves every
    ring: each ring mesh has planar UVs in its own frame, so it carries its own band round. Stone at local +x;
    marks clockwise from it. The index-letter angles (`RING_EVENTS`) were measured on the machine (Sun's place
    on each ring at each event, 40 years, averaged); the paper gives none. Z order: rings at their tube tops
    (outer lowest), then the Sun's ray at 38.5 (lifted over Venus and Mercury so it reads them, carried by the
    golden sphere), Dragon Hand 39.2, central disc 40.25 to 41.35 and Earth dome on the Moon arbor (round, so
    turning with the Moon does not show), Moon pointer 41.45. A `ptr_*` object without `am_role` is deleted at
    the end of `dials.py` as a build_all placeholder: give every new pointer part a role.
  * **The phase ball was buried** at z 14 on q1, behind the front plate, since M3. It now rides the Moon pointer
    (r 21) as node `phase_ball` with q1's rate about local x; `GearGraph.setCalibration` sets its phase from the
    Moon and Sun pointers (black half forward at New Moon). Its black half is on local +y.
  * **Back dials.** Spirals start at the top. A pointer set to `deg` faces front-view angle -deg; a back-view
    angle a is front-view 180 - a. The old offsets ignored the mirror, so the pointers did not stand in the cells
    the panel named. Pointers end at the last turn's outer edge, no tails. Games dial tilted 8° anticlockwise,
    year 1 lower right, anticlockwise (its pointer turns +1/4, anticlockwise seen from the back); Callippic now
    numbered clockwise, the way its pointer turns.
  * **Text:** Spyridon Stais (not Valerios) first saw the gears; 354 holes presented as a disputed reading, never
    as fact; planet accuracy measured and
    stated (Mars up to 54° within ten years, loops every 2.135 years against the sky's 2.09 to 2.21). Four
    narration clips re-recorded in David and transcript-checked by Gemini.
- 2026-10-29, later: **audit against the figures** (same ledger, section 2). Two reviewers reading the model as the
  2021 team would, plus Gemini 4 Argon; every finding checked against the sources (Gemini's "Saros starts at the
  bottom" and "27 solar glyphs" were wrong: Freeth 2014 revised the 2008 count to 28). Things to know:
  * **Zodiac zero is at the top** (`ZODIAC_ZERO_DEG` = 90 in both `gen_dial_textures.py` and `gearGraph.ts`). Front
    displays read and set from it; back dials do not. The calendar ring is turned at runtime (`calendar_day0`).
  * **Phase drive is real now:** mean-Sun tube (b0's tube, next to b3) up to b0 at z 42 under the dome; q1 (z 47) is
    re-parented to `ptr_moon` in `dials.py` so the Moon pointer's setting carries it; the ball and the gold arm are q1's
    children. The runtime phase is set on q1.
  * **Layer order** Strap to CP: true-Sun follower 16.1, Mars 17.3/18.6, Jupiter 19.9/21.2, Saturn 22.5/23.6. The
    tubes' back ends in `dials.py` follow it.
  * **Back pointers** are a guide (`ptr_metonic`, `ptr_saros`, the am_pointer) plus a bar (`ptr_*_bar`) parented to the
    follower pin, so the bar slides with the pin. The pin's spiral coupling adds the turns made at the epoch.
  * **Calendars:** a Metonic cycle starts at the first new Moon after the autumnal equinox of 221 BC (computed with
    astronomy-engine); the Games pointer runs from straight down there; the Callippic from six cycles earlier.
    Metonic cells come from one table in two places (`metonic_cells()` in Python, `metonicCellInfo` in TS).
  * **Open, deliberately:** Fig. 7's index letters look mirrored against the paper's rule; Metonic start top vs
    2008 bottom; b1's spokes, bearings and pillars; planet pins and pointer zeros fitted separately (stations a few
    degrees off symmetric about opposition). Ask Freeth about the first two.
- 2026-10-29, last: **the domain opens the exhibit.** `functions/_middleware.js` sends a request for
  antikytheraexhibit.com `/` (or `/index.html`) to the Worker exhibit with a 302, unless the Referer is the
  Samizdat hub (samizdatpublications.com, samizdat-e0x.pages.dev, the GitHub Pages hub) or the domain itself, or
  the URL carries `?landing`. `/about` always serves the landing page. Typed visits and links from email therefore
  reach the working machine. To undo: drop the `url.hostname === HOME` block. `_routes.json` needs "/", "/index.html"
  and "/about" after finish-site.mjs.
- 2026-10-30: **one address for everything.** antikytheraexhibit.com serves the exhibit at `/` and the landing page
  at `/landing`, both from the Pages project `antikythera`: `tools/build-pages.mjs` puts web/dist at the root of
  `site-dist/` and site/index.html beside it as landing.html (no shared paths), runs the kit's finish-site, then
  routes `/`, `/about`, `/landing`, `/landing/` and `/audio/*` through functions (the narration plays through
  `<audio>`, which needs byte ranges on Pages, so `functions/audio/` re-exports the media function). The referrer
  rule of 2026-10-29 is gone: the hub links to /landing directly. The workers.dev Worker is now `worker/redirect.js`,
  a 301 to the domain keeping path and query (shared views still open). Landing media addresses carry `?v=13`
  because `/media/*` is cached a week and visitors were still seeing the old hero clip. The sky section now
  comes before the year scrub. To put the exhibit back on the Worker: restore `[assets]` in wrangler.toml.
- 2026-10-30, later: **slow loads were HTTP/3.** On Stewart's line (78 Mb/s by speed test) Chrome fetched the
  13 MB model in about a second over HTTP/2 and in 9 to 42 s once it switched to HTTP/3 (QUIC), even from a warm
  edge cache; curl, which speaks HTTP/1.1, was always fast. Measured by launching Chrome with and without
  `--disable-quic`. The fix is the zone setting (Speed, Protocol Optimization, HTTP/3 off for
  antikytheraexhibit.com), which needs the dashboard: wrangler's token is zone read only. Also added
  `functions/models/` (re-exported for /hdri and /data): .glb, .json and .hdr are not on Cloudflare's cacheable
  list, so they came from the Pages asset store every time; the function keeps them in the edge cache under a
  per-build key (`functions/build.json`, gitignored, written by build-pages) and says `X-Edge-Cache: hit|miss`.
  Some requests are routed to ATL instead of YYZ on both Pages and workers.dev; that is Cloudflare's, not ours.
- 2026-10-30: **the CT scan could land on the front dial.** The walkthrough's steps 2 and 3 ask for Fragment A;
  on a slow line it arrived after the visitor had moved on and took the opacity of the step that started the
  download, and two overlapping requests loaded it twice and left an uncontrolled copy in the scene. Now the
  load is shared and takes the opacity asked for last. Reproduced by delaying fragment_a.glb 15 s in Playwright.
  Done the same day: HTTP/3 (with QUIC) switched off for the antikytheraexhibit.com zone in the dashboard; the
  site stopped sending `alt-svc: h3` at once. The other zones (samizdatpublications.com, antikytherexhibit.com)
  were left as they were.
- 2026-11-21: **showcase media for samizdatpublications.com** (spec: `samizdat-site/docs/SHOWCASE-MEDIA.md`).
  `showcase.json` gains `media` (film, poster, model) and `models: []`; the older `hero` fields stay.
  **The film** (`showcase/film.mp4`, 2560x1440, 60 fps, 12 s, CRF 18) is the machine taken apart, still turning,
  on one full turntable orbit with the gallery set hidden. `tools/landing/showcase_tpl.js` films it off the dev
  server through the Playwright MCP (`showcase_shot.json` holds the shot; 780 frames in four chunks), and
  `encode_showcase.py` cuts it: frames 720..779 repeat the camera angles of 0..59 with the gears further on, so
  the gears alone crossfade there and the camera never jumps; the film starts at frame 540 (the side view, where
  the spread reads best) so the loop's ends are two consecutive captures. The poster is frame 540 as a PNG.
  Gemini 4 Argon said ship; its "pointer jumps at the seam" was measured and rejected (seam step 1.05 against
  0.7 to 1.0 elsewhere). **The model** (`showcase/model.glb`, 2.6 MB) is exported from the running exhibit with
  three's GLTFExporter in the apart state at years 0.9 (the poster's moment), then `showcase_model.mjs` drops
  COLOR_0 and centres and optimises it. COLOR_0 is the AO bake, which the exhibit applies to indirect light
  only (`withVertexAO`); a plain glTF viewer multiplies it into the base colour and its zeros turned whole wheels
  black under the site's lighting. About 154k triangles, over the spec's "about 100,000": the simplifier cannot
  collapse the hard-edged teeth and the count is spread evenly over the 69 wheels (b1 is 7.5k), so it was kept.
  Starting view yaw 300, pitch 12 (the poster's angle), fit 0.75, checked in a copy of the site's stage lighting.
- 2026-11-22: **the showcase film is now the story cut**, which replaces the turntable: the closed box, the case
  parting and the plates lifting, every wheel out along its arbor, the crank easing up to speed and back down, the
  wheels home, the case closed (12 s, 2560x1440, 60 fps). `tools/landing/showcase_story_tpl.js` replaces
  `performance.now` in the page with a virtual clock stepped 1/60 s per frame and calls `setInside` and `setApart`
  at set times (`showcase_story.json`), so the exhibit's own tweens are filmed frame-exact; each chunk replays the
  clock from zero, and the chunk joins measure like any other frame step. The camera swings 45° each way on a
  cosine (front three-quarter on the box, side-on when the spread is widest) and stands back to 720 mm while the
  tall box is shut, 560 mm while the wheels are out. The last 0.5 s crossfades into renders of a box never opened
  (`pristine`): closing the case left it a little different from the page's first state (setInside resets every
  part's castShadow). The poster is the closed box, frame 0. Gemini 4 Argon: ship; it noted the case's top and
  bottom boards reach the frame edge for a moment as they part and return (the exhibit's own 110 mm), left as is.
  The turntable cut can still be encoded with `python tools/landing/encode_showcase.py showcase_shot` while its
  frames are in `.playwright-mcp/film/showcase/`. The model (`showcase/model.glb`) is unchanged.

## 2026-12-21: a second set of corrections, and pins and slots you can see

Freeth's second set of corrections, all in; the ledger is `docs/ACCURACY-2026-12-21.md`. What to know when touching these parts:

* **Back dials.** The spirals' start angles, radii and pitches live in `tools/gen_dial_textures.py` (`METONIC_*`,
  `SAROS_*`) and travel in `dials.json`; the web's copy of the starts is `SPIRAL_START_DEG` in `mechanism.ts`, used by
  both `calibration.ts` (pointer settings) and `gearGraph.ts` (follower pins). The two dials interlock with about half
  a millimetre between them: `python/tests/test_back_dials.py` fails if a pitch is changed so they touch. Each dial's
  mesh is cut to its spiral's own outer edge (`spiral_dial_bm`), not to a circle.
* **The back plate shows 146 mm wide** between new wooden rails (`case_rail_*`), because the distance between arbors n
  and g caps the dials at about 72 mm radius. Widen the plate and the dials stop short of its edges again.
* **The front is three plates**: `front_plate` is only the square round the dials; `parapegma_upper` and `_lower` are
  whole plates now (role `dial`, as before), from `PARAPEGMA_PLATES`. `parapegma()` sets the lettering as large as the
  longest line and the number of lines allow.
* **The Moon phase cap** (`moon_cap`) is a child of `ptr_moon`, so the pointer's setting carries the window round with the
  ball. q1, b0 and `phase_axle` are still there, inside it; the face plate has a 10 mm hole under the Earth's dome because
  q1 stands taller than the cap.
* **Pins and slots.** `gear_gen.gear_bmesh(slot=...)` cuts the slot (through a solid web, or through a widened spoke on the
  two spoked wheels, sa86a and ma80a); `build_all.py` stands a `slotpin_*` on each pin gear. Both lie on local +x, which is
  what the `pin_slot` coupling's atan2 assumes.
* **Baked shading.** The occlusion lives at the vertices, so a plate with eight of them, all under the frame, baked black
  (parapegma 0.01 of 1). `gridded()` cuts the flat parts into cells of 5 to 9 mm, the back dials are laid in rings, and
  `surface.py` now bakes the dials with every moving part hidden: a pointer's shadow used to stay where it stood at the
  epoch. `AM_BAKE=new` bakes only parts that have none yet.
* **Taken apart**, the Moon's cap and pointer now travel out with the ball they hold; they ride on b3's arbor and used to
  stay behind among the wheels (`viewer.ts`, `ptr_moon`).
* **Filming again** takes about six minutes: the shots in `tools/landing/shots.json` run three pages at a time in one
  Playwright browser (about ten frames a second together), and `tools/landing/encode.py` now writes straight into
  `site/media`. It also cures the share image, which had black bars at both sides since October: the crop was wider than
  the frame. The crown-wheel shot has a new angle, since the crank hid the wheel from the old one.
* **Returning visitors got the old machine once more.** The first visit after a deployment is answered by the service worker
  of the previous one, which handed the new page the old model from its shelf; the second visit was right. The model's
  address now carries the start of its SHA-1 (`models/antikythera.glb?v=...`), which the old worker cannot have, and
  `tools/build-pages.mjs` stops the build if the address is out of date. Rehearsed with October's site and worker on a
  local server, then the new one in its place: right on the first visit, and still opens with the server stopped.
* **Case boards** have their origins at their own centres now, and `box_bm(grain=...)` lays the wood once along each board.
* `tools/gen_dial_textures.py` draws its six faces two at a time (106 s one after another; six at once ran out of memory).
* The word "handle" on the landing page became "small crank"; the narration was not re-recorded, since nothing it says is
  wrong for the new parts.

## 2026-12-25: a second site, "Antikythera, taken apart" (`web/apart/`), and a CAD copy

A standalone page beside the exhibit, not a change to it. One long scroll drives the real model: the box, the wreck, the
X-ray, what was found, the front, the exploded view, five trains of gears, a blueprint, a part you handle yourself, the sky
chart, then a workbench, five problems and the sources. It is meant for a college reader with ten minutes.

* **Same machine, same code.** It imports `GearGraph`, the calendar, the sky and the case physics from `web/src`; nothing
  about the mechanism is written twice. The model is a slimmer copy of the exhibit's GLB (`npm run apart:model`, 4.6 MB):
  smaller textures, same nodes and extras. The GLB of the exhibit is untouched.
* **Scroll is the clock.** `story.ts` holds one row per scene (camera, how far apart, how much shell, light, ground color) and
  `main.ts` interpolates between rows; the crank turns with the scroll, so the date on the page is the date in the gears.
  Play is a button that scrolls for you at a reading pace. Nothing loops by itself. Reduced motion cuts between scenes.
* **Every wheel leaves along its own axle**, in the order it sits in the box. Dashed lines keep the axles visible.
* **Found and proposed are drawn differently**: bronze for the thirty wheels in the fragments, lines for the thirty-nine that
  are argued for. The crank, the Earth dome and the Moon ball are lines too, since none of them was found.
* **Mars is worse here than in the exhibit's caption.** The exhibit quotes a worst of 21 degrees, over a cycle and a half on
  either side of the start. Over fifteen years from day one it reaches 54. The page says which stretch it means.
* **The eclipse table** is one twenty-year slice of NASA's canon (46 lunar, 46 solar rows). The whole canon is 4 MB and the
  readout said "no eclipse" while it was still loading.
* **Sizes and weights come from solids.** The machine was built again as a CAD model (3D Builds): 181 bodies, 69 toothed
  wheels, 3,955 teeth. Bronze is taken at 8.8 g/cm3; the wheels come to 475 g and the whole machine to 3.4 kg. The CAD
  diameters agree with the web model's meshes to 0.07 mm and the thicknesses to 0.01 mm, all 69 of them. No clashes at 20
  crank positions; positions in between are not proven. `assets/cad-parts.json` is what the page reads.
* a1 and q1 are 1.5 and 1.0 mm thick in `gears.json` but 2.54 and 1.9 mm as built, because crown teeth stand up from the disc.
* **Layout has two forms, not three**: the machine beside the words, or above them when the window is taller than wide (up to
  1100 px). The style sheet and `stage.ts` use the same media query, so they cannot disagree. Checked at 1920, 1440, 1280 by
  640, 1024, 820 by 1180, 390, 360 by 640 and 844 by 390.
* **A frame with no size yet.** Loaded in a hidden frame or pane, the story measured zero, the scroll position became NaN
  and stayed NaN: no heading, "NaN undefined" for a date. The page now waits for a size before it does any arithmetic.

## 2026-12-25: version two of "Antikythera, taken apart" (branch `taken-apart-v2`)

Stewart's notes on version one: Play too slow and a hang going into the bronze, too much about the crank, and a gear bench
nobody knew how to use. Version one stays on `taken-apart`.

* **Play is about 90 seconds**, down from nearly four minutes. The hang was real: every outline was sent to the graphics card,
  and measured, on the first frame that showed it (over half a second). `Stage.upload`, `warm` and `compile` now do that while the
  opening is on screen. Slowest frame from the opening to the front dial: 50 ms.
* **It opens on the wreck, not the handle.** Lump, shipwreck, X-rays, the 2021 model by Tony Freeth's team, and only then the
  whole machine. "More complex than anything known for a thousand years" is from the abstract of Freeth et al. 2006; the
  team's debt to Rehm, Price and Wright is from the 2021 paper. The green of the lump is ours (an X-ray has no color) and the
  page says so.
* **The crank is gone from the corner.** A ring that is one year shows the date on the dials and can still be dragged.
* **The bench became a broken wheel** (`src/mend.ts`): one slider, find the tooth count that lines up with every tooth left.
  Teeth are counted from the first until one misses; counting every match made a worse guess look better. Counts are the model's
  (c1 38, d2 127, e3 223, r1 63). The 223 fits five counts on purpose, so the sky has to settle it. Only r1's damage is real:
  all but three of its teeth survive (Freeth et al. 2021).
* **CAD copy:** no clashes at 217 positions over the full travel (15 turns). It also showed that in our layout `ve26` cuts
  0.45 mm into the Dragon Hand's tube, and that `fix51`, `nod49`, `ve2` and `ve3` have nothing drawn to hold them. The exhibit's
  model has the same faults; not changed.

## 2026-12-25, later: the layout rebuilt from the supplement, and the new page moves to the root

The wheels in front of b1 had the right teeth at depths and angles of our own, and nothing held them. The ledger is `docs/ACCURACY-2026-12-25.md`.

* **`data/gears.json` has a `structure` section**, and the followers have a thickness, hub and bore. `blender/structure.py` builds
  everything that is not a wheel from it; `dials.py` calls it. `BORE_R` in `build_all.py` says what each wheel turns on.
* **z = 0 is the middle of b1.** The central disk ends at 2.55, the Strap is 17.55 to 19.15, the Circular Plate 28.85 to 30.85, the
  front plate's middle is 36.2 (it was 30.5; `UP` in `dials.py` is the difference, added to the display's old depths).
* **Roles:** `arbor` (never faded: arbors, pipes, tube, bar, bracket), `frame_b1` (pillars), `plate_b1` (Strap, D-plate, Circular Plate
  and its studs), `plate` (Main Plate and Sub-Plate). A plate's origin lies in the plate, because the sites lift it by that.
* **Bearings:** a wheel fixed to its arbor is bored 0.02 mm small, one that runs on a stud 0.02 mm large. `check_fit.py` reports
  0 of 206 parts touching; run it after any change to a depth.
* **`drill()` in `dials.py`** bores a finished flat part with an exact boolean and keeps its UVs. It fails on a mesh whose own parts
  overlap (the Dragon Hand was drawn again as one outline for that reason).
* **The five-hour window:** Antigravity's quota is one account for every project; it empties in under an hour with several jobs.

## 2026-12-25, second round: behind the main wheel, and the rings on one level

An independent check of the first round against the supplement's figures found more; every finding was measured again before
anything moved. Sources and numbers are in section 2 of `docs/ACCURACY-2026-12-25.md`.

* **Freeth's papers win.** Where another reconstruction or measurement disagrees, follow Freeth et al. 2021, then 2014 and 2008.
  The angles of l and m were from another model until now; they are read off the CT slice in Fig. S16a (l 37.0, m by its mesh).
* **Depths behind b1**: Main Plate -7.4, then wheels face to face to -16.4, back plate -20.25 (`structure.back_plate_z`). Only
  `CASE_D` changes in the case: 79.5 mm. `structure.py` reads depths from the wheels (`F` front face, `K` back face), so moving a
  layer in `gears.json` moves its arbors.
* **`mesh_play_mm`** in `gears.json` gives four pairs of wheels their centre distance where the axes are fixed by the fragment and
  the modules by measurement. `ring_r_in` makes e4 a ring, and `check_clearances` lets a wheel stand inside it.
* **`gear_gen`**: `squared()` is the outline of a round bar filed to four flats; `make_gear(bore=...)` takes any outline;
  `cup_bmesh()` is the metal left under a countersink.
* **The rings lie on one level** (`RING_Z` in `dials.py`), flush with the Zodiac. Their arms start at the tubes' front ends, each
  outer one 0.65 mm further back (`ARM_Z`), pass behind the rings inside them and turn up at the end.
* **Both sites separate layers by order, not by depth**: the layers at the back are 1.4 mm apart, so a plain stretch leaves a clump.
* **Back dials**: pitches 5.85 and 7.65 mm, textures 154 mm across, `BACK_SHOWN_W` 148 (154 since the eighth round of 2026-12-25). If an axis at the back moves, run
  `test_back_dials.py`; its message gives the gap left between the spirals.
* **Shading baked into the display** (`surface.py`): a hand or ring is shaded only by what is fixed to it and by what is the same all
  the way round (`ROUND`). A hand that moves past used to leave its shadow on the rings at the place where it started. The date ring
  now carries the same material as the other rings, and its hand is a part of its own (`date_hand`).
* The Earth dome is fixed to b3's arbor, so both viewers must send it out with the Moon's cap when the machine comes apart.
* The exhibit's dev server ignores `web/apart` and `dist`: a file being written there stopped it.
* `check_fit.py` takes dates after `--`; two runs with half the dates each finish in half the time.

## 2026-12-25, third round: the scan of Fragment A, and hands that crossed

* **The shared CT surface of Fragment A is a mirror image.** Compare any photograph: the straight edge of the case is on the left seen
  from the front. `tools/register_fragment.py` turns it round, drops the loose rod, and finds the main wheel's rim and arbor and the
  axes c and e, so `web/public/models/fragment_a.glb` is in the model's own coordinates. No pose in either viewer: if the scan looks
  wrong, fix the script, never the viewer. This replaces the -45 degree turn "by eye" of 2026-09-13.
* **`FOUND_YEARS` = 0.0169** (`web/src/scene/fragment.ts`): the time at which b1 stands as it was found. Every scene with the scan and
  the wheels together stays there. If the epoch's calibration of b1 changes, run the script again; it prints the value.
* The scan has no texture any more. `corrode()` in the same file paints it for both sites. 200,000 triangles, 1.2 MB.
* With the scan laid over the wheels the exhibit hides the display and the crank, and walkthrough step 3 shows only the thirty wheels
  that were found: they are the ones the scan can be compared with.
* **`check_fit.py` also sweeps every display part right round** and compares what they sweep. The viewer sets the hands' angles, so
  checking dates alone missed the Sun's hand crossing the Date hand.
* `fragment_a.glb` carries `?v=` like the machine; `tools/build-pages.mjs` refuses to run until both addresses match.

## 2026-12-25, fourth round: pictures and films from the final model

* **Plates run on under the frame.** The bake gives the points under it no light, and the triangles that cross the frame's edge carried
  that black out into view like a scorch mark. `heal()` in `surface.py` now gives those points the light found at the edge.
* **Black dots on wheel edges** came from reading the vertex shading at the middle of a pixel that a sliver of a triangle does not
  cover. Both sites declare it `centroid` (`inside()` in `web/src/scene/shaders.ts` and `web/apart/src/stage.ts`).
* **The film for samizdatpublications.com** (`showcase/`) is 12 seconds from the main page's own stage: the machine taken apart and
  closing up, Fragment A clearing to its wheels, the front dial running. A scene in `showcase_page.json` can have `states` and `turns`:
  the page is drawn twice and the two pictures dissolved, because the page's own fade is a screen of dots that shows up in a film.
  `python tools/landing/mkpage.py`, run `.playwright-mcp/shots/page.js`, `python tools/landing/encode_showcase.py showcase_page`.
  The poster is its first frame. The model is `showcase_export.js`, then `node tools/landing/showcase_model.mjs`.
* **The landing page's clips** are filmed again (all but the sky, which the model does not touch): `shots.json`, `mkshot.py`, `encode.py`.
  The two shots of the scan now stand at `FOUND_YEARS` with only the thirty found wheels inside.
* **The README's pictures** have a script of their own: `python tools/landing/readme_media.py shots`, run the seven `rv_*` scripts and
  `readme_stills.js`, then `python tools/landing/readme_media.py`.

## 2026-12-25, fifth round: two critics, and the recess on Spoke A

* **Spoke A of the main wheel has a flat-bottomed recess** (Fig. S12a: 10.3 by 10.5 mm, 1.1 mm deep, centre 31.6 mm out), and the foot of
  Mercury's fixed arbor sits in it. `structure.b1.flat_A` in `data/gears.json`; `gear_bmesh(flats=)` cuts it.
* **While the main page plays by itself each scene says one line** (`.gist` in `index.html`), because nobody can read three paragraphs at
  that pace. Paused, or stepped with Next, a scene says everything. The gist is left out of the word count that sets the pace.
* **The date ring in the bar only winds the machine on the sky chart.** Anywhere else it used to scroll the story, which surprised people.
* **The explorer shows the train of the wheel that was asked for** and lets the rest fade, so a small wheel can be found.
* **The broken wheel is solved when the hand comes to rest** on the right count, not when a sweep passes over it.
* Proposed wheels have no letters in the papers, so the page calls them by what they turn ("Venus's wheel, 44 teeth"), not by our ids.
* **The exhibit's walkthrough card** keeps to three lines on a narrow stage, with "more" for the rest; docked beside the machine it is as
  it was. The exhibit's top bar has "Main page" (`../`).
* The pale ground of the main page stays `#eaf1ec`.

## 2026-12-25: the main page goes live

* antikytheraexhibit.com opens on "Antikythera, taken apart"; the exhibit is at `/exhibit/` and old shared links are forwarded there.
* **Cloudflare marks the tag of a file it compressed with `W/`**, and `functions/exhibit/models/[[path]].js` compared tags to the letter, so a
  returning browser fetched `gears.json` again every time. It compares them without the mark now. This only shows on the real domain.
* Cloudflare also adds a bot-check script to every page on the domain. `tools/check-pages.mjs` leaves it out before it compares.

## 2026-12-25, sixth round: the measurements read against the papers a part at a time

* **`review/MEASUREMENTS.md` is written by `review/make_checklist.py`** from the data the model is built from. Change a source note in the
  script, never in the list. Findings are checked at the figure by hand before anything moves; four of the first twenty-four were wrong.
* **Five layers between the Strap and the Circular Plate** (21.9, 23.4, 24.9, 26.4 and 27.9 mm), held by a test. The follower of the
  true Sun stays behind them at 19.85.
* `structure.cp_arbors` and `structure.mercury_arbors` in `data/gears.json` hold the new arbor sizes. `BORE_R` in `build_all.py` must
  follow them: a wheel with no entry gets a 0.98 mm bore, which is how the 56 of the true Sun came to have an arbor through its metal.
* **`check_fit.py` does not compare a wheel with an arbor that is fixed to it**, so a wrong bore passes. Look at the bore by eye, or run the
  CAD copy, which does compare them.
* **`check_fit.py` needs the finished machine.** `dials.py` does not save: run it with `--python-expr` and save a copy, then check that.
* **`ownTurn(n)` in `web/src/mech/gearGraph.ts`** is what a wheel card says about a wheel's turning: a wheel carried by b1 on its own
  arbor, a wheel of the case against the case. Both sites use it.
* **Opening the exhibit's box** (`setInside` in `viewer.ts`): only the outer plates, the dials and the boards travel. The inner plates fade
  where they stand. Sent out with the front plate, the Sub-Plate swept its arms through the rings.
* **The film for samizdatpublications.com is the closed box coming apart again** (`showcase_story.json`), filmed from the corrected machine
  with the camera nearer while the wheels are out. Write the shot scripts into `.playwright-mcp/shots/` with the frames split in two
  (`only`), a last one with `pristine`, and one with `png` for frame 0. Two browsers at once and no more: each takes 2.5 GB.
* **The CAD copy** is made by `.playwright-mcp/cadgen/gen.py` from the same data and passes the solid check at 25 positions of the crank:
  261 parts. Its figures go to `web/apart/assets/cad-parts.json`, its two files to `web/apart/public/`.
* **The Sky view's true positions ran behind the machine.** `Cosmos.tick` refreshed them every 120 ms to save time it did not need to save
  (a tenth of a millisecond each). With the crank at a year a second that is up to six weeks: the ring drew a false error, and kept it if the crank stopped
  in between. It reads the sky at every tick now, with a test (`cosmos.test.ts`). The main page's own sky always did.
* **Four landing clips had been missed when the scan was turned the right way round:** `fragment` and `xray` still showed Fragment A mirrored,
  and `sky` and `scrub` were as old. All are filmed again, with `apart`, `crank`, `pinslot` and `cosmos`. Before saying every clip is new, list the
  files by the date of their last commit.
* **The two dev servers need a cache each** (`cacheDir` in `web/apart/vite.config.ts`). On one cache the second to start threw out the
  exhibit's chart library, and its accuracy chart stayed blank. The built site was never affected.

## 2026-12-25, seventh round: the back dials, and what the back gearing still needs

* **The back dials are redrawn; the model file is not rebuilt yet.** `assets/textures/back_*.png`, the month table of the exhibit and the
  landing text are ahead of the GLB until the rebuild listed at the top of NEXT_STEPS.md is run. Do not deploy between the two.
* **The repeated month is Machaneus (4), not Eukleios (6).** It is the one place where a later reading replaces the 2008 paper. The table of preserved
  months in Jones 2020 is in `test_metonic.py` and `web/src/mech/metonic.test.ts`, so the dial and the panel cannot part.
* **`excluded_days()`** spreads 22 numerals over 47 months; it gives the eight that survive and every one that can be read in the 2021 figure.
  The one it cannot settle is day 26 in cell 13 (25 is possible). The 2008 supplement, section 3.2, would: archive.nyu.edu was down.
* **Month 143 has a lunar glyph only.** Freeth 2014, Fig. 4 draws a solar one there too, against the paper's own rule and count. We follow the text.
* **The dial tests read the drawing itself:** `Recorder` in `test_back_dials.py` stands in for `Dial` and notes every piece of lettering with its place
  and angle. Use it for anything that has to stand a certain way up.
* **The eclipse inscriptions are ink, not a plate.** `back_inscriptions()` draws the lettering alone on a clear ground (`back_inscriptions.png`, one colour, the text in its
  alpha), and `lettering_bm` lays two flat pieces 0.2 mm above the back plate as its child, so the bronze under them is the plate's own in every theme and nothing has a seam.
  `INK` in `web/src/scene/materials.ts` is what both sites know it by: it is see-through, throws no shadow, lets a click through to the plate and gets no outline.
  `surface.py` leaves it out of the shading bake, where it would turn the plate black. A new part with see-through ink should use the same material name.
* **Text and places are data:** `ECLIPSE_LINES`, `ECLIPSE_INDEX` and `ECLIPSE_RULES`, in the pixels of Freeth 2014, Fig. 8, with the editors' brackets. `[ ]` is restored and `( )` read
  with doubt; both are cut faint. Lines are spread between the ends they have in the figure, kept clear of our dial, which is up to 0.8 mm wider at the upper right than his.
* **The back opening is 154 mm.** The correction of 28 November was that the dials run to the plate's edge. In Freeth 2014, Fig. 9 they do so with 3 to 8 mm to spare, and the text
  stands in the widest of those margins, so 148 was a little tight. `test_back_dials.py` holds the four margins to the figure.
* `gen_dial_textures.py` takes the names of the faces to draw. Greek upsilon is drawn with the Latin Y of the same face (`cut_forms`), because Palatino's has curled arms.

## 2026-12-25, eighth round: the front display

* **Unroll the figure.** Sampling Fig. 7 along circles about its middle turns the dial into a strip with degrees along it, and the same done to our own
  textures lies under it. That showed in one look what a list of findings had not: the scales' marks, the letters' places, the hands' shapes.
* **The marks on the rings come from `python/mech/synodic.py`,** not from a table. The old ones were read off the running machine, whose pins and pointers
  are fitted to the sky separately (`phases.ts`), so they carried that fit. The circles alone give Fig. 7's angles to 0.2 degrees in most cases, so that is
  how the figure was made too. The fit itself is left as it is: it is how the machine is set, and it keeps the hands near the sky.
  So on the running machine the Sun comes to a mark up to about 4 degrees early or late.
* **Which side of the stone is still open.** Our marks follow the text; the letters in Fig. 7 are on the other side. The angles do not depend on it: `INDEX_LETTERS` has the side.
* **The Moon's ball was turned by `b3 - b0`;** the teeth make it `b0 - b3`. It passed every look because it is right at New and Full Moon, and a gibbous
  Moon lit from the wrong side looks like a Moon. `frontDial.test.ts` now checks it against the Sun pointer all the way round and against the teeth.
* **The ball's arbor stays hidden.** The figures of 2021 draw it as a stalk on the face of the cap; the correction of 28 November puts it behind the cap. The correction wins.
* **Heights in front of the dial:** ring faces 39.5, stones to 42.15, the Sun's ray 42.3 to 42.9, the Sun to 43.7, the Dragon Hand 43.8 to 45.85, the cap from 45.9.
  `UP`, `SUN_Z` and `ROD_Z` in `dials.py` and the z of b0 and q1 in `gears.json` move together.
* **The calendar's pin** is moved along the ring to the nearest hole when the machine is set (`gearGraph.ts`), since the ring is set by the day and the holes are in the plate.
* A size given to `Dial.text` is the type size, not the height of a capital, which is 0.69 of it. A finding that the star calendar's letters were too large had read one as the other.

## 2026-12-25, ninth round: the back gearing, the astronomy and the words

* **Square arbors take metal from small wheels.** Half the square's diagonal must stay 0.25 mm inside the root circle (`test_layout.py`). h2 has 15 teeth and p2 12, so
  axes h and p are thinner than the rest. `structure.back_arbors.squares` has a side for every wheel; `build_all.py` cuts the hole and `structure.py` the arbor from it.
* **`bearing[...]` in `structure.py`** is the hole each arbor needs in the Main Plate, set where the arbor is made. A new arbor needs an entry or the plate is cut too small.
* **NASA's canon is in Dynamical Time.** `inUt()` in `truth.ts` takes the difference off as the tables are loaded, so nothing after that has to know.
  `web/apart/assets/eclipses.json` is stored in Universal Time already: do not convert it twice.
* **The Moon of the ephemeris library runs about half an hour ahead of NASA's tables around 205 BC** (0.28 degrees; nothing today). The two use different values for the Moon's
  slowing. The test for the eclipse clock allows 0.4 degrees for it.
* **`mechanismState` starts from the mean Moon and the mean Sun.** The mean Moon is solved so that mean plus anomaly gives the sky at the epoch.
* **The planets' error figures move with the fit.** `.playwright-mcp/planet-err.mjs` reads them off the running exhibit: Mars 51.5 degrees within ten years, the Moon 3.5, Venus 7.7,
  Mercury 13.4, Jupiter 11.5, Saturn 12.9. If `phases.ts` changes, the landing page, the walkthrough and its narration have to say the new figure for Mars.
* **The month scene of the main page is seen from the front now.** The wheel of 127 is solid, so from behind it hid the four small wheels its own sum names. The chosen wheels get
  their edges drawn too (`EDGED` in `stage.ts`), because bronze on bronze shows nothing.
* **A mark on the Saros dial is a possible eclipse**, and the wheel of 63 is Venus's by proposal. Keep both wordings: they are the two that were too strong everywhere.

## 2026-12-25, tenth round: the light on the new parts, and the films

* **Solid wheels hid the pin and slot.** With e3 and e4 solid, as the papers have them, k1, k2 and the bridge stood in front of a disc of the same bronze under an even light,
  and all that could be read was the gap under the bridge. Three things bring them out: the back light comes round while the plates are off (`backAt`, `turnBackLight` in
  `viewer.ts`) with its shadow bias let down, so that a 1 mm step throws a shadow; the walkthrough's leaf has a mood of its own, `bench`, with little light from the room; and
  with the Moon's train alone on show, e3 wears a darker copy of its metal. The shape is untouched.
* **A shadow bias made for plates swallows gears.** `normalBias` 0.8 is the thickness of two wheels. It is 0.12 with the plates off and 0.8 with them on, where it keeps the spirals clean.
* **The stones do not shine.** Their glow was set when they were a third of the size. At the size of Fig. 7 the rock crystal for Saturn lit its own ring like a lamp, so the
  bloom takes 8 percent of a stone's colour now. The golden Sun and the Moon's ball keep theirs.
* **The showcase film** stands further back (`r` 560) and looks at a point 48 mm further forward while the wheels are apart (`cApart`), since they spread further to the front than to the back.
* **The studio renders are set to a date.** The Blender file knows how fast each hand turns, not where it is set, so the Sun, the Moon and the Moon's ball contradicted one another
  in every render so far, the share picture among them. `tools/landing/epoch_pose.mjs` reads every part's place on 12 May 205 BC off the running exhibit, and
  `hero_render.py` takes it from there at `YEARS=0`: a full Moon opposite the Sun. Run it again when `phases.ts` or a hand changes.
* **The hub's reel** is cut from the landing clips: 3 s each of `fragment`, `xray` and `apart` from 0.5 s in, and 3.4 s of `sky` from 4 s in.
* **The CAD copy has 257 parts and 685 g of wheels** (565 before: e3, d2 and m1 are solid now and a1 has its hub). It leaves out the inscriptions, which are ink.
* **The worst error on the main page is looked for between the samples** (`residual` in `web/apart/src/sky.ts`): the drawn curve steps over the tip of Mars's peak and said 51 where
  the landing page says 52. It is 51.5.
* **The dip in the light in some clips** is the exhibit's own, when an eclipse month comes round (`eclipseBeat`). It is not a fault of the filming.
* **Start the local Pages server again after `build-pages.mjs`.** Left running over a new `site-dist`, it fails the edge cache checks and then stops answering; a fresh one passes all 602.
* **After a deploy, the bare address of a landing clip or picture still gives the old one for up to a week** (Cloudflare keeps `/media/` that long). The pages ask with `?v=17`, so no visitor
  sees it; `tools/check-pages.mjs` asks the same way now. Cloudflare also adds tags of its own to every page it serves, so a live page is about 1 KB longer than ours.

## 2026-12-26, eleventh round: the pictures against the papers, and the main page on phones

* **`epoch_pose.json` has two parts now**: `turn`, each part's rotation, and `place`, where the three parts that slide stand (`pin_metonic`, `pin_saros`, `calendar_pin`).
  Rotations alone left the followers at the start of their spirals. One view alone: run Blender with
  `--python-expr "VIEWS='back'; exec(open('blender/hero_render.py').read())"`; it takes about 45 seconds.
* **The `crank` clip keeps the roles `arbor`, `tube`, `frame_b1` and `plate_b1`.** With `plate_b1` hidden the planets' wheels hang in the air. Media addresses are at `?v=19`.
* **Check the main page with a touch screen, not only a narrow window.** The larger touch sizes sit behind `(pointer: coarse)`, so a narrow desktop window never shows them.
  `.playwright-mcp/shots/touch.js` opens such a window; bring it to the front first, since a hidden page does not finish loading.
* **Grid columns on the phone controls are `minmax(0, 1fr) auto`.** With a plain `1fr` the slider's own width pushed the zoom buttons off the screen.
* **The short text of a scene (`.gist`) shows while the page plays itself, and in the sky scene on short screens.** The long one is hidden then.
* **The active tooth of the rack takes whichever of two bronzes has more contrast with the ground**, not a fixed threshold: on the pale ground and on the night the darker one scores almost the same.
* **An old service worker can make the dev page look wrong** (weights of 0 grams, a date a day late): one left on the same port by an old version serves stale data. Unregister it in that browser.

## 2026-12-26, twelfth round: the sky chart moves up, and the index marks are settled

* **On the main page the sky chart (`sky`) stands before the drawing and the hands-on scene (`explore`).** The order is eclipse, sky chart, drawing, take it apart, back in the box, so the
  scene where the parts can be handled is the last thing before the box closes. `LENGTH`, `KEYS` and `STOPS` in `web/apart/src/story.ts` and the sections and links in
  `web/apart/index.html` must keep one order (a test holds the first three to the page). A key carries over whatever it does not name from the key before it, so a scene that moves
  needs everything named again.
* **The box closes on screen now.** `close` used to follow the sky chart, where the case was already shut. It follows the opened machine, so the parts slide in and then the boards.
* **The main page's sky chart runs clockwise with the Ram at the top**, like the dial beside it and the bronze. It ran anticlockwise from the right, as star charts do, so the two
  pictures side by side turned opposite ways.
* **The marks on the planets' rings stay where they are.** `test_the_sun_pointer_meets_each_mark_when_its_event_comes` turns each planet's device through a whole cycle and finds the
  Sun pointer on each letter as its event comes. The paper's text asks for exactly that; its Fig. 7 draws the stations and elongations on the other side of the stone. The landing page says so.

## 2026-12-28, thirteenth round: his whole list of papers, and the back plate measured

* **Measure his figures, never judge them by eye.** Two earlier passes said the back plate matched Fig. 9 of 2014, and only its side margins did. Take the picture out of the PDF at its full
  size (`pdfimages`), find the scale from a length the text gives, and compose ours beside it at the same scale.
* **Go through the whole list of publications.** The paper of 2019 on the eclipse index letters had never been opened here, and it revises two lines of the drawing of 2014.
* **The back spirals are half circles from two centres** (`python/mech/spiral.py`; the browser has the same in `spiralGroove`, `web/src/mech/mechanism.ts`; the Blender driver holds it as one
  expression of under 256 characters, checked against Python as it is built). `groove(r0, pitch, turns)` is the distance from the arbor. Never go back to `r0 + pitch * turns`.
* **Small dials, plate and case follow Fig. 9.** Arbor angles of o, p, cal, h and i in `data/gears.json` put the small dials where the figure has them; `PLATE_H` 314, `CASE_H` 330,
  `PLATE_CY` -6.5. The plinth and floor of the exhibit went up 8.5 mm with the case.
* **m1 turns over the front ends of the arbors n and cal**, so those two have no cap in front of the Main Plate.
* **A turn of the main wheel is 365.25 days** (`MACHINE_YEAR` in `web/src/astro/jd.ts`; SI 6.4.2 and 6.4.4). It was the tropical year. The numbers in the walkthrough, its narration and the
  landing page were measured again: `.playwright-mcp/cadgen/epoch/err.mjs <epoch JDN>` for the pointers, `aud.mjs` for the eclipse marks.
* **Star calendar statuses**: `figure` is a letter that only Fig. 7 of 2021 gives a place, drawn in the faint ink of the restored ones.
* **Draw at most two dial faces at a time**: `python tools/gen_dial_textures.py front_rings front_dial`. All of them at once ran out of memory. Run `gen_surface_maps.py` after.
* **Only `surface.py` saves the .blend.** `dials.py`, `surface.py` and `export_glb.py` go in one Blender run, or the plates are lost.
* **The CAD copy's back hands ride a cam** (`frame rim = track(...)` in the dial, `rides(...)` in the assembly), since the groove is no longer an even spiral. The track covers one turn from
  just before the starting date.
* **The bolts behind the front plate** (`catch_bolt_0..3`) travel with it on the main page (`stage.ts`). The Moon cap has a back plate and a spacer.

## 2026-12-28, fourteenth round: a second reader's findings

* **Every finding was measured on the paper before it was built.** The second reader (Antigravity) gave a guide 1 mm too long and a groove overrun twice too big, and one 30th numeral that it was right to call wrong.
  `docs/ACCURACY-2026-12-28.md`, section 6, has what stood.
* **The rule for faint ink**: all scales, numerals and index letters of the rings in full ink, as he draws them. Faint only for letters restored in the inscriptions that are read letter by letter:
  the star calendar with its letters on the zodiac, and the eclipse inscriptions.
* **`fitDevicePhases` (`web/src/astro/phases.ts`) chooses one number for each planet**, the pin's phase. The stone's place on its ring follows from the rule that it meets the mean Sun at conjunction.
  It writes `calib.pointers`, `calib.moonLon0` and `calib.apogee0` back, so it needs the whole `CalibrationSet`, and the readouts then equal the hands. The planets no longer start on the true sky exactly
  (Mercury about 3 degrees off, Mars about 1, on 12 May 205 BC). Worst within ten years: Moon 3.0, Mercury 12.2, Venus 7.0, Mars 46.7, Jupiter 11.5, Saturn 13.1.
* **The back plate is two layers** (`sheet_bm` in `blender/dials.py`): the dials lie in pockets of the back one, level with it. Their edges come from `python/mech/spiral.py` (`point`, `strip`, `OVERRUN`).
* **Flat parts are cut into cells (`gridded`) before the ambient occlusion is baked**, since it is baked at the vertices. A plain box takes the shade of its corners.
* **Sweep a whole year for clashes, not fifteen dates**: the brush of ma71 against a1 lasted two weeks a year and fell between them. Three dates inside it are now among the defaults of `check_fit.py`.
* **`check_fit.py` needs `dials.py` run before it in the same Blender**, or it looks at the placeholder pointers of `build_all.py`.
* **The CAD generator reads the drawing** (`.playwright-mcp/cadgen/drawing.py`): a new shape helper in `dials.py` needs its recorder there. The dials, the pockets, the sliding hands and the case boards are written
  by hand in `gen.py`, with true arcs.
* **A redraw over a saved file left 16 parts in the model twice** (`washer_e.001` and the like), in the same place, so nothing showed. `clear_collection` in `blender/dials.py` names every part now, the build stops if a doubled
  name is left, and `web/src/mech/model.test.ts` checks the packed model.
* **Two hands survive in part**, the Metonic's and the hub of the Exeligmos's (Freeth and Jones 2012, 2.8): `CARRIED` in `blender/structure.py`.

## 2026-12-28, fifteenth round: a third reader, cold

* **The reader was Codex on its newest model**, given the papers, the finished files and pictures of the running pages, and told what had already been settled. `docs/ACCURACY-2026-12-28.md`, section 6, has what stood.
* **The front plates are 163 mm wide, not 174** (`FRONT_W` in `blender/dials.py`): the plate itself is square, not only what the case leaves showing. The back plate and the Main Plate stay 174.
* **The case boards are cut with real grooves** (`board_cuts`, `carve`), by exact booleans before the cells and the texture coordinates are made. `check_fit.py` therefore no longer skips the case against the plates and the crank, nor the star calendar.
* **The window in the Moon's cap is 2.95 mm in radius** and the ball 3.0, with its middle 1.1 mm behind the inner face: it turns freely and nothing shows round it.
* **What was found is told part by part** (`am_found`). A part in two materials arrives in three.js as a group with a mesh for each, and the flag sits on the group: `stage.ts` hands it down.
* **`outsideFragmentA`** (`web/src/mech/gearGraph.ts`) names what was found in Fragments B, C and D. With the scan up and only the found parts shown, those step aside, on both pages.
* **A crown wheel's rate is the turns it makes about its own axle** (`python/mech/ratios.py`): q1 is 235/19 a year, not that plus its carrier's.
* **To see which clips a change touches**, take one frame of every shot in `shots.json` and compare it with the same frame of the last film. Only `hero`, `cosmos`, `phase` (the window), `xray` and the view of what survives had changed.

## 2026-12-29, sixteenth round: the corrections read through once more

* **The same reader went through its own round's corrections**, eleven findings, all of which held up in some part. The front face as a whole was measured against three figures and agrees.
* **The front plate comes out** (`CATCH_SLIDE`, `board_cuts` in `blender/dials.py`): a 2 mm shaft joins each catch to its bolt through a 6.1 mm slot, and beside the square plate the side boards are open to the front. The star calendar's plates stay in their grooves, and the strap stays on the dial's side of the joint, as Fig. S25 has it, so the bolt needs no socket on the next plate: it reaches behind it. `check_fit.py` slides the catches and lifts the plate.
* **A plate that lifts away while the scan is being moved stays away** (`asideOthers` in `viewer.ts`). It used to come back over the wheels when the scan was cleared.
* **A ray meets the mesh of a hidden wheel** in three.js, since only the wheel above it is marked hidden: `isShown` asks all the way up.
* **Say "layer by layer" of the parts taken apart**, not "along its own axle": the two crown wheels lie across the rest.
* **The baked shade of the lettered faces eases off too** (`uShade` in `web/apart/src/stage.ts`): their material multiplies it into the colour, past `AO.strength`, so a plate out in the open had black edges.
