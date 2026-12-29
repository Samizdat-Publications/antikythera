/**
 * The stage: one WebGL canvas, one machine, and a `Look` that says everything about the picture. The
 * story hands it a Look for where the scroll is; nothing here keeps state of its own between Looks, so
 * jumping to a place and scrolling to it give the same picture.
 *
 * Coordinates are the model's: millimetres, +Z out of the front dial, +Y up.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { corrode } from "../../src/scene/fragment";
import { GearGraph, outsideFragmentA } from "../../src/mech/gearGraph";
import { restorePointerPivots } from "../../src/mech/pivots";
import { dressMaterials, INK } from "../../src/scene/materials";
import { AO } from "../../src/scene/shaders";
import { studioEnvironment } from "../../src/scene/room";
import { spread } from "./story";

export type RGB = [number, number, number];
/** [x0, y0, x1, y1] as fractions of the stage: the space the machine is fitted into. */
export type Region = [number, number, number, number];

export interface Look {
  years: number;
  /** point looked at, mm */
  target: [number, number, number];
  /** degrees: 0 faces the front dial, 180 the back; positive yaw walks round to the machine's right */
  yaw: number; pitch: number;
  /** what must fit in the region, mm */
  fit: [number, number];
  /** degrees; near 0 the picture is a drawing without perspective */
  fov: number;
  region: Region; regionNarrow: Region;
  /** 0 closed, 1 every wheel slid out along its arbor */
  apart: number;
  /** 0 in place, 1 the case and the two faces lifted clear */
  open: number;
  /** how solid the case is, and the faces (plates and dials) */
  shell: number; faces: number;
  /** 0 bronze, 1 a line drawing on the ground colour */
  draft: number;
  /** the CT scan of Fragment A, and the machine itself */
  scan: number; machine: number;
  /** named set of parts kept solid, and how far the rest fade to outline (0 not at all) */
  focus: string; fade: number;
  /** strength of the faded parts' outlines */
  trace: number;
  ground: RGB; ink: RGB;
  light: number;
}

export interface Part {
  id: string;
  kind: "gear" | "pointer" | "face" | "case" | "other";
  /** found, but in another fragment than A, whose scan the second scene lays over the wheels */
  elsewhere: boolean;
  /** the wheel a pointer is fixed to, else its own id */
  owner: string;
  /** whether anything of it survives in the fragments */
  found: boolean;
  node: THREE.Object3D;
  meshes: THREE.Mesh[];
  mats: THREE.Material[];
  u: { uSolid: { value: number }; uPaint: { value: number } };
  lines: THREE.LineSegments[];
  lineMat: THREE.LineBasicMaterial;
  solid: number; line: number;
}

interface Mover { node: THREE.Object3D; part: Part; z0: number; world: THREE.Vector3; local: THREE.Vector3; parent: Mover | null; side: -1 | 0 | 1; push: [number, number]; carry: number; lift: number; lx: number; ly: number }

const DEG = Math.PI / 180;
const NARROW = matchMedia("(max-width: 1100px) and (max-aspect-ratio: 1/1)");            // the same test as the stylesheet's
const shared = { uPaper: { value: new THREE.Color() }, uInk: { value: new THREE.Color() }, uShade: { value: 1 } };
const LINE_ANGLE = 24;
const EDGED = /^(pin|moon\d?)$/;
/** Fixed to a wheel, not the wheel, and found by nobody: the model marks all the rest of these with `am_found`. */
const EXTRA = /^venus_ptr_pin/;
/** Of what does not turn with a wheel: the plates that ride on the main wheel lift away as layers of their own, and the pillars stay on it. */
const support = (o: THREE.Object3D): string | null => {
  const role = o.userData.am_role;
  return role === "frame_b1" ? "pillars" : role === "plate_b1" && !/^stud_/.test(o.name) ? o.name : null;
};
/** The rings of the front dial lie flush, one inside the other. They draw out like a telescope: the outermost stays nearest the dial. */
const RINGS = ["date", "saturn", "jupiter", "mars", "true_sun", "venus", "mercury"];
const isPointer = (n: string) => /^(ptr_|ring_)/.test(n);
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** The baked shading, read inside the part of the pixel a triangle covers. Read at the middle, which a sliver can miss, it runs away to black. */
const inside = (chunk: string) => chunk.replaceAll("varying", "centroid varying");
/** Adds the fade (a fine screen, so nothing needs sorting) and the change from bronze to drawn paper. */
function dress(src: THREE.Material, u: Part["u"], dial: boolean): THREE.Material {
  const m = src.clone(), ink = INK.test(src.name);
  const before = src.onBeforeCompile, key = src.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    before.call(src, sh, r);
    Object.assign(sh.uniforms, u, shared);
    sh.vertexShader = sh.vertexShader.replace("#include <color_pars_vertex>", inside(THREE.ShaderChunk.color_pars_vertex));
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <color_pars_fragment>", inside(THREE.ShaderChunk.color_pars_fragment))
      .replace("#include <common>", `#include <common>
        uniform float uSolid; uniform float uPaint; uniform vec3 uPaper; uniform vec3 uInk; uniform float uShade;`)
      // the lettered faces carry the baked shade in their colour: it eases off with the other parts', or a plate out in the open keeps black edges
      .replace("#include <color_fragment>", dial ? "#ifdef USE_COLOR\n diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, uShade );\n#endif" : "#include <color_fragment>")
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if ( uSolid < 0.999 ) {
          float screen = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) );
          if ( screen >= uSolid ) discard;
        }`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        {
          vec3 drawn = ${ink ? "uInk" : "uPaper"};
          ${dial && !ink ? `
          #ifdef USE_MAP
            // engraving is darker than the metal round it, whatever shade that metal is
            vec3 lum = vec3( 0.3, 0.59, 0.11 );
            float cut = dot( texture2D( map, vMapUv ).rgb, lum ) / max( 0.004, dot( texture2D( map, vMapUv, 5.0 ).rgb, lum ) );
            drawn = mix( uInk, uPaper, smoothstep( 0.58, 0.9, cut ) );
          #endif
` : ""}
          gl_FragColor.rgb = mix( gl_FragColor.rgb, drawn, uPaint );
        }`);
  };
  m.customProgramCacheKey = () => key + (ink ? "|ink" : dial ? "|dial" : "|part");
  (m as THREE.MeshStandardMaterial).polygonOffset = true;
  (m as THREE.MeshStandardMaterial).polygonOffsetFactor = ink ? -1 : 1;          // the lettering stays in front of its plate
  (m as THREE.MeshStandardMaterial).polygonOffsetUnits = ink ? -1 : 1;
  return m;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 20000);
  graph!: GearGraph;
  readonly parts = new Map<string, Part>();
  /** named sets of parts, filled by the story */
  sets: Record<string, Set<string>> = {};
  private movers: Mover[] = [];
  private key = new THREE.DirectionalLight(0xfff0dc, 2.4);
  private fill = new THREE.DirectionalLight(0xcfe3e6, 0.7);
  private scan: THREE.Object3D | null = null;
  private scanU = { uSolid: { value: 0 }, uPaint: { value: 0 } };
  private axes: { line: THREE.Line; ends: [Mover, Mover] }[] = [];
  private axisMat = new THREE.LineDashedMaterial({ color: 0xffffff, transparent: true, opacity: 0, dashSize: 9, gapSize: 3.5 });
  private raycaster = new THREE.Raycaster();
  private w = 1; private h = 1;
  narrow = false;
  /** mm across one CSS pixel at the target, for the scale bar */
  mmPerPx = 1;
  look!: Look;
  /** extra turn given by a hand on the machine, degrees, and a closer view */
  hand = { yaw: 0, pitch: 0, zoom: 1 };
  picked: string | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.reflect();
    canvas.addEventListener("webglcontextrestored", () => this.reflect());              // three.js puts back all the rest by itself
    const c = this.key.shadow.camera;
    c.left = c.bottom = -430; c.right = c.top = 430; c.near = 100; c.far = 2600;
    this.key.castShadow = true;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.7; this.key.shadow.radius = 3;
    this.scene.add(this.key, this.key.target, this.fill, this.fill.target);
    AO.strength.value = 0.75;
  }

  /** The room the bronze reflects: drawn once on the card, so drawn again if the card forgets it. */
  private reflect(): void {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;
    pmrem.dispose();
  }

  async load(url: string, progress: (f: number) => void): Promise<void> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url, (e) => progress(e.total ? e.loaded / e.total : 0));
    const root = gltf.scene;
    // a part in two materials arrives as a group with a mesh for each, and only the group says whether it was found
    root.traverse((o) => { const from = gltf.parser.associations.get(o); if (from && from.nodes === undefined && o.parent) o.userData.am_found ??= o.parent.userData.am_found; });
    restorePointerPivots(root);
    dressMaterials(root, "manuscript");
    this.graph = new GearGraph(root);
    this.scene.add(root);
    root.updateMatrixWorld(true);
    const dome = root.getObjectByName("earth_dome");                 // the Earth in the middle of the Moon's cap: it goes where the cap goes, not with the wheel both hang on
    if (dome) root.getObjectByName("ptr_moon")?.attach(dome);
    this.collect(root);
    this.layOut();
  }

  /** Split the tree into parts: every wheel, every pointer or ring, every plate, dial and board. */
  private collect(root: THREE.Object3D): void {
    const ids = new Map<THREE.Object3D, string>();
    for (const n of this.graph.nodes.values()) if (n.teeth || /_ptr$/.test(n.id)) ids.set(n.object, n.id);
    const make = (o: THREE.Object3D, id: string, kind: Part["kind"], owner: string, found: boolean): Part => {
      const p: Part = {
        id, kind, owner, found, elsewhere: outsideFragmentA(o.name), node: o, meshes: [], mats: [], lines: [], solid: 1, line: 0,
        u: { uSolid: { value: 1 }, uPaint: { value: 0 } },
        lineMat: new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      };
      this.parts.set(id, p);
      return p;
    };
    const walk = (o: THREE.Object3D, part: Part | null, mover: Mover | null) => {
      const role = String(o.userData.am_role ?? "");
      let id = ids.get(o), kind: Part["kind"] = "gear";
      // the spacers and brackets on the Main Plate are part of it and travel with it, and so do the bolts behind the front plate
      const on = role !== "plate" ? null : /^(spacer|bracket|rim_bracket)_/.test(o.name) ? "main_plate" : /^catch_bolt_/.test(o.name) ? "front_plate" : null;
      const home = (on && root.getObjectByName(on)) || o;
      if (home !== o) { id = home.name; kind = "face"; }
      if (!id && isPointer(o.name) && o.userData.am_pointer) { id = o.name; kind = "pointer"; }
      else if (!id && (role === "plate" || role === "dial")) { id = o.name; kind = "face"; }
      else if (!id && role === "case") { id = o.name; kind = "case"; }
      else if (!id && (support(o) || (o as THREE.Mesh).isMesh && !part)) { id = support(o) ?? o.name; kind = "other"; }
      const mark = o.userData.am_found as number | undefined, found = mark === undefined ? !!id && this.graph.get(id)?.status === "surviving" : mark === 1;
      let here = part, mv = mover;
      const fresh = !!id && !this.parts.has(id);
      if (id && !fresh) here = this.parts.get(id)!;
      if (id && (fresh || (/^(main|front)_plate$/.test(id) && here !== part))) {
        if (fresh) here = make(home, id, kind, kind === "pointer" ? part?.owner ?? id : id, found);
        const world = home.getWorldPosition(new THREE.Vector3());
        const side = (kind === "face" && id !== "main_plate") || kind === "pointer" ? (world.z > 0 ? 1 : -1) : 0;
        const push: [number, number] = [0, 0];
        if (/^case_(right|crank)/.test(id)) push[0] = 1; else if (/^case_left/.test(id)) push[0] = -1;
        else if (id === "case_top") push[1] = 1; else if (id === "case_bottom") push[1] = -1;
        if (kind !== "other" || (role === "plate_b1" && part?.kind === "gear")) this.movers.push(mv = { node: o, part: here!, z0: world.z, world, local: o.position.clone(), parent: mover, side: /^case_rail/.test(id) ? -1 : side as -1 | 0 | 1, push, carry: 0, lift: 0, lx: 0, ly: 0 });
      }
      if ((o as THREE.Mesh).isMesh && here) {                       // an axle goes with its wheel, unless only one of the two was found; the bolts always go with the front plate
        const loose = on === "front_plate" ? false : mark === undefined ? EXTRA.test(o.name) : found !== here.found, extra = here.owner + "+";
        (loose ? this.parts.get(extra) ?? make(o, extra, "other", here.owner, mark === 1) : here).meshes.push(o as THREE.Mesh);
      }
      for (const c of [...o.children]) walk(c, here, mv);
    };
    walk(root, null, null);
    for (const p of this.parts.values()) {
      const made = new Map<THREE.Material, THREE.Material>();
      for (const m of p.meshes) {
        const swap = (src: THREE.Material) => {
          let d = made.get(src);
          if (!d) { d = dress(src, p.u, p.kind === "face" && !/Bronze/.test(src.name)); made.set(src, d); p.mats.push(d); }
          return d;
        };
        m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
        m.userData.part = p.id;
      }
    }
  }

  /**
   * How far each layer travels when the machine comes apart. The layers keep their order; every gap
   * between neighbours is stretched and given a little extra, so wheels a millimetre apart part cleanly.
   */
  private layOut(): void {
    const layers = this.movers.filter((m) => m.part.kind !== "case");
    const out = spread(layers.map((m) => ({ z: m.z0, rank: RINGS.indexOf(m.part.id.replace(/^(ptr|ring)_/, "")) + 1 })));
    layers.forEach((m, i) => { m.carry = out[i]; });
    layers.sort((a, b) => a.z0 + a.carry - b.z0 - b.carry);
    const arbors = new Map<string, Mover[]>();
    for (const m of layers) {
      if (m.parent || m.part.kind !== "gear" || m.part.id === "a1") continue;
      const k = `${m.world.x.toFixed(1)},${m.world.y.toFixed(1)}`;
      arbors.set(k, [...(arbors.get(k) ?? []), m]);
    }
    for (const on of arbors.values()) {
      const { x, y } = on[0].world, all = Math.hypot(x, y) < 1 ? layers : on;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, 0), new THREE.Vector3(x, y, 1)]), this.axisMat);
      line.visible = false;
      this.scene.add(line);
      this.axes.push({ line, ends: [all[0], all[all.length - 1]] });
    }
  }

  /** The drawn lines: made a few meshes at a time once the picture is up, since it takes a moment. */
  async drawLines(step: () => Promise<void>): Promise<void> {
    let n = 0;
    const fresh: THREE.BufferGeometry[] = [];
    for (const p of this.parts.values()) for (const m of p.meshes) {
      if (INK.test((m.material as THREE.Material).name)) continue;       // lettering has no edges to outline
      const tris = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, LINE_ANGLE), p.lineMat);
      l.raycast = () => undefined;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      l.geometry.boundingSphere = m.geometry.boundingSphere;        // the same shape: measuring every outline again cost half a second when they first showed
      l.visible = false;
      m.add(l);
      p.lines.push(l); fresh.push(l.geometry);
      if ((n += tris) > 9000) { n = 0; this.upload(fresh.splice(0)); await step(); }
    }
    this.upload(fresh);
    await this.compile();
  }

  private warmScene = new THREE.Scene();
  private warmCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private warmTarget = new THREE.WebGLRenderTarget(4, 4);
  /**
   * Send geometry to the graphics card now, out of sight. Left alone it goes on the first frame that
   * shows it, and all the outlines at once stopped the picture for more than half a second.
   */
  private upload(gs: THREE.BufferGeometry[]): void {
    if (!gs.length) return;
    const mat = new THREE.LineBasicMaterial();
    for (const g of gs) { const l = new THREE.LineSegments(g, mat); l.frustumCulled = false; this.warmScene.add(l); }
    const was = this.renderer.getRenderTarget(), auto = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(this.warmTarget);
    this.renderer.render(this.warmScene, this.warmCamera);
    this.renderer.setRenderTarget(was);
    this.renderer.shadowMap.autoUpdate = auto;
    this.warmScene.clear(); mat.dispose();
  }
  /** Draw the whole machine once where nobody sees it, so its textures are on the card before the story brings it in. */
  warm(l: Look): void {
    const mix = this.mix, was = this.look; this.mix = null;
    this.apply(l);
    this.renderer.setRenderTarget(this.warmTarget);
    this.render();
    this.renderer.setRenderTarget(null);
    this.mix = mix;
    if (was) this.apply(was);
  }
  get lump(): boolean { return !!this.scan; }
  /** Build every shader the story will need, with the shadow and without it, before a scene asks for one. */
  private async compile(): Promise<void> {
    const on = this.key.castShadow, jobs: Promise<unknown>[] = [];
    for (const shadow of [true, false]) { this.key.castShadow = shadow; jobs.push(this.renderer.compileAsync(this.scene, this.camera)); }
    this.key.castShadow = on;
    await Promise.all(jobs);
  }

  async loadScan(url: string, step: () => Promise<void>): Promise<void> {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    const g = gltf.scene;
    const maps = new Set<THREE.Texture>(), shapes: THREE.BufferGeometry[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const s = (m.material as THREE.MeshStandardMaterial).clone();
      s.roughness = 0.88; s.metalness = 0.12; s.envMapIntensity = 0.75;
      corrode(m.geometry); s.vertexColors = true; s.color.set(0xffffff); s.map = null;
      for (const t of [s.map, s.normalMap, s.roughnessMap, s.metalnessMap, s.aoMap]) if (t) maps.add(t);
      shapes.push(m.geometry);
      m.material = dress(s, this.scanU, false);
      m.castShadow = m.receiveShadow = true;
    });
    g.visible = false;
    for (const t of maps) { await step(); this.renderer.initTexture(t); }
    for (const q of shapes) { await step(); this.upload([q]); }
    this.scan = g;
    this.scene.add(g);
    await this.compile();
  }

  resize(): boolean {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, w < 800 ? 2 : 1.75);
    if (!w || !h || w === this.w && h === this.h && this.renderer.getPixelRatio() === dpr) return false;
    this.w = w; this.h = h; this.narrow = NARROW.matches;
    const side = w < 820 ? 1024 : 2048;
    if (this.key.shadow.mapSize.x !== side) { this.key.shadow.mapSize.set(side, side); this.key.shadow.map?.dispose(); this.key.shadow.map = null; }
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    return true;
  }

  /** Every part where the Look has it, without the picture of it. */
  pose(l: Look): void { this.graph.setYears(l.years); this.placeParts(l); }

  /** Put the picture where the Look says. */
  apply(l: Look): void {
    this.look = l;
    this.pose(l);
    shared.uPaper.value.setRGB(...l.ground); shared.uInk.value.setRGB(...l.ink);       // display values, used after tone mapping
    shared.uShade.value = 1 - 0.8 * Math.max(l.apart, l.open);
    AO.strength.value = 0.75 * shared.uShade.value;                                     // the baked shade is the closed box's: parts out in the open lose it
    this.placeCamera(l);
    this.shade(l);
  }

  private placeParts(l: Look): void {
    for (const m of this.movers) {
      const p = m.part;
      let lift = l.apart * m.carry, x = 0, y = 0;
      if (p.kind === "case") { x = m.push[0] * l.open * 130; y = m.push[1] * l.open * 90; lift = m.side * l.open * 60 + (m.side ? l.apart * -70 : 0); }
      else if (m.side) lift += m.side * l.open * 34;
      if (p.id === "a1") x = l.apart * 118;
      const up = m.parent;
      m.lift = lift;
      m.lx = x; m.ly = y;
      m.node.position.z = m.local.z + (m.lift - (up?.lift ?? 0)) / this.scaleOf(m.node.parent);
      if (x || p.kind === "case" || p.id === "a1") { m.node.position.x = m.local.x + x; m.node.position.y = m.local.y + y; }
    }
    const o = l.apart * l.machine * (1 - l.fade * 0.8);
    this.axisMat.opacity = o * 0.7;
    this.axisMat.color.setRGB(...l.ink, THREE.SRGBColorSpace);
    for (const a of this.axes) {
      a.line.visible = o > 0.02;
      if (!a.line.visible) continue;
      const pos = a.line.geometry.attributes.position as THREE.BufferAttribute;
      a.ends.forEach((m, i) => pos.setZ(i, m.z0 + l.apart * m.carry + (i ? 14 : -14))); pos.needsUpdate = true;
      a.line.computeLineDistances();
      a.line.geometry.computeBoundingSphere();
    }
  }
  private scaleOf(o: THREE.Object3D | null): number { return o ? o.scale.z || 1 : 1; }

  private placeCamera(l: Look): void {
    const r = this.narrow ? l.regionNarrow : l.region;
    const { w, h } = this;
    const rw = (r[2] - r[0]) * w, rh = (r[3] - r[1]) * h;
    const cx = ((r[0] + r[2]) / 2) * w, cy = ((r[1] + r[3]) / 2) * h;
    this.mmPerPx = Math.max(l.fit[0] / rw, l.fit[1] / rh) / this.hand.zoom;
    const dist = (this.mmPerPx * h) / 2 / Math.tan((l.fov * DEG) / 2);
    const yaw = (l.yaw + this.hand.yaw) * DEG, pitch = clamp(l.pitch + this.hand.pitch, -85, 85) * DEG;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const c = this.camera, t = new THREE.Vector3(...l.target);
    c.fov = l.fov; c.aspect = w / h;
    c.near = Math.max(1, dist - 900); c.far = dist + 900;
    c.position.copy(t).addScaledVector(dir, dist);
    c.up.set(0, 1, 0);
    c.lookAt(t);
    c.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    c.updateMatrixWorld();
    // the light goes round with the viewer, high on the left, so both faces are lit alike
    const ly = yaw - 0.72, lp = 0.78;
    this.key.position.set(Math.sin(ly) * Math.cos(lp), Math.sin(lp), Math.cos(ly) * Math.cos(lp)).multiplyScalar(1300).add(t);
    this.key.target.position.copy(t);
    this.fill.position.set(Math.sin(yaw + 1.1), 0.1, Math.cos(yaw + 1.1)).multiplyScalar(900).add(t);
    this.fill.target.position.copy(t);
    this.key.intensity = 2.5 * l.light; this.fill.intensity = 0.75 * l.light;
    this.scene.environmentIntensity = 0.62 * l.light;
    this.scene.environmentRotation.set(0, yaw, 0);
  }

  /** How solid and how outlined each part is, for a Look; also used to blend two Looks with different focus. */
  weights(l: Look, out: Map<string, [number, number]>): void {
    const set = this.sets[l.focus];
    // a wheel brings what is fixed to it, all but the Earth's dome, which sits on the Moon's axle and has no part in the Moon's trains
    const kept = (p: Part) => (l.focus === "found" ? p.found : l.focus === "scan" ? p.found && !p.elsewhere && !this.parts.get(p.owner)?.elsewhere : set.has(p.id) || (p.id.endsWith("+") && p.id !== "b3+" && set.has(p.owner)));
    for (const p of this.parts.values()) {
      let solid = 1, line = 0;
      if (p.kind === "case") solid = l.shell; else if (p.kind === "face") solid = l.faces * (/^(parapegma|sub_plate|main_plate|back_|thumb)/.test(p.id) ? Math.max(l.shell, clamp((l.apart + l.open) * 6)) : 1);
      else if (p.kind === "pointer") solid = Math.max(l.faces, set && kept(p) ? 1 : 0);
      if (set && !kept(p) && p.kind !== "case" && p.kind !== "face") {
        const s = p.kind === "gear" || p.kind === "other" ? 1 : l.faces;
        solid = s * (1 - l.fade);
        line = s * l.fade * l.trace;
      }
      if (EDGED.test(l.focus) && set?.has(p.id)) line = l.fade * (l.focus === "pin" ? 0.85 : 0.6);      // bronze on bronze: the slot, or a small wheel before a big one, only shows with its edges drawn
      out.set(p.id, [solid * l.machine, line * l.machine]);
    }
  }

  private blendA = new Map<string, [number, number]>();
  private blendB = new Map<string, [number, number]>();
  /** Set by the story when two Looks with different focus are being mixed. */
  mix: { a: Look; b: Look; t: number } | null = null;

  private shade(l: Look): void {
    let get: (id: string) => [number, number];
    if (this.mix) {
      const { a, b, t } = this.mix;
      this.weights(a, this.blendA); this.weights(b, this.blendB);
      get = (id) => { const p = this.blendA.get(id)!, q = this.blendB.get(id)!; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    } else { this.weights(l, this.blendA); get = (id) => this.blendA.get(id)!; }
    for (const p of this.parts.values()) {
      let [solid, line] = get(p.id);
      line = Math.max(line, solid * l.draft);
      p.solid = solid; p.line = line;
      p.u.uSolid.value = solid; p.u.uPaint.value = l.draft;
      const hot = p.id === this.picked || (this.picked !== null && p.owner === this.picked && p.kind !== "pointer");      // not the ring or hand it turns, which may stand far off
      p.lineMat.opacity = hot ? 1 : line; p.lineMat.color.setRGB(...l.ink, THREE.SRGBColorSpace);
      for (const m of p.mats) { m.visible = solid > 0.01; if ("emissive" in m) (m as THREE.MeshStandardMaterial).emissive.setHex(hot && l.draft < 0.5 ? 0x3a2408 : 0); }
      for (const m of p.meshes) m.castShadow = solid > 0.5 && l.draft < 0.5;
      for (const s of p.lines) s.visible = line > 0.015 || hot;
    }
    this.key.castShadow = l.draft < 0.98 && l.machine + l.scan > 0.2;
    if (this.scan) { this.scan.visible = l.scan > 0.01; this.scanU.uSolid.value = l.scan; }
  }

  render(): void { this.renderer.render(this.scene, this.camera); }

  /** Stage pixels of a point in the model. */
  project(v: THREE.Vector3): [number, number, boolean] {
    const q = v.clone().project(this.camera);
    return [((q.x + 1) / 2) * this.w, ((1 - q.y) / 2) * this.h, q.z < 1];
  }
  where(id: string, off: [number, number, number] = [0, 0, 0]): THREE.Vector3 | null {
    const o = this.parts.get(id)?.node ?? this.scene.getObjectByName(id);
    return o ? o.localToWorld(new THREE.Vector3(...off)) : null;
  }

  /** The part under a point of the stage: the first one solid or outlined enough to be seen. */
  pick(x: number, y: number): Part | null {
    this.raycaster.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera);
    const seen = [...this.parts.values()].filter((p) => p.solid > 0.4).flatMap((p) => p.meshes);
    const hit = this.raycaster.intersectObjects(seen, false)[0];
    return hit ? this.parts.get(hit.object.userData.part as string) ?? null : null;
  }
}
