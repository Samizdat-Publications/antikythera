// The main page's machine taken apart, written out as it stands on its stage, for showcase_model.mjs to make small.
// Run like the film (see showcase_page_tpl.js) against `npm run apart` (port 5181); saves .playwright-mcp/apart_raw.glb.
// The big plates are left out: they would hide the wheels from most sides of a model that people turn by hand.
async (page) => {
  const OUT = 'C:/Users/stewa/Documents/Claude/Blender Tests/antikythera/.playwright-mcp/apart_raw.glb';
  const HIDE = ['main_plate', 'back_plate', 'front_plate', 'sub_plate', 'parapegma_upper', 'parapegma_lower', 'back_upper_dial', 'back_lower_dial',
    'thumb_catch_0', 'thumb_catch_1', 'thumb_catch_2', 'thumb_catch_3', 'catch_bolt_0', 'catch_bolt_1', 'catch_bolt_2', 'catch_bolt_3', 'calendar_clip_0', 'calendar_clip_1', 'calendar_clip_2', 'calendar_clip_3', 'calendar_pin', 'ptr_metonic', 'ptr_metonic_bar', 'ptr_saros', 'ptr_saros_bar', 'ptr_exeligmos', 'ptr_callippic', 'ptr_games'];
  await page.goto('http://localhost:5181/');
  await page.waitForFunction(() => window.__apart && window.__apart.ready, null, { timeout: 90000 });
  const wait = page.waitForEvent('download');
  const n = await page.evaluate(async (HIDE) => {
    const { GLTFExporter } = await import('/@fs/C:/Users/stewa/Documents/Claude/Blender Tests/antikythera/web/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
    window.requestAnimationFrame = () => 0;
    const st = window.__apart.stage, l = { ...st.look, apart: 1, open: 0, faces: 1, shell: 0, scan: 0, machine: 1, focus: '', fade: 0, trace: 0, years: 0.96 };
    st.apply(l); st.scene.updateMatrixWorld(true);
    const skip = new Set(); for (const h of HIDE) st.scene.getObjectByName(h)?.traverse((o) => skip.add(o));
    let root = st.scene.getObjectByName('b1'); while (root.parent && root.parent !== st.scene) root = root.parent;
    const out = new root.constructor(); let count = 0;
    root.traverse((o) => {
      if (!o.isMesh || skip.has(o) || o.name.startsWith('case_')) return;
      const m = o.material, c = o.clone(false), p = new m.constructor();
      Object.assign(p, { name: m.name, map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: m.roughness, metalness: m.metalness });
      if (m.color) p.color.copy(m.color); if (m.normalScale) p.normalScale.copy(m.normalScale);
      c.material = p; c.children.length = 0; c.matrixAutoUpdate = true; o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.userData = {}; out.add(c); count++;
    });
    const buf = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false, maxTextureSize: 1024 });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf])); a.download = 'apart_raw.glb'; document.body.append(a); a.click(); return count;
  }, HIDE);
  await (await wait).saveAs(OUT);
  return `${n} parts`;
}
