// The samizdatpublications.com film, filmed from the main page's own 3D stage one frame at a time: no page around it,
// a camera of its own, hard cuts. Fill __PARAMS__ with showcase_page.json (and "only": [frames] for a test), then run it
// with the Playwright MCP browser_run_code_unsafe(filename=...) against `npm run apart` (port 5181).
async (page) => {
  const P = __PARAMS__;
  const S = 'C:/Users/stewa/Documents/Claude/Blender Tests/antikythera/.playwright-mcp/film/' + P.name + '/';
  await page.setViewportSize({ width: P.w, height: P.h });
  await page.goto(P.url || 'http://localhost:5181/');
  await page.waitForFunction(() => window.__apart && window.__apart.ready, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate((P) => {
    const st = window.__apart.stage, cv = st.canvas;
    document.documentElement.style.overflow = 'hidden';
    for (const s of ['body *']) { const e = document.createElement('style'); e.textContent = s + '{visibility:hidden!important}'; document.head.append(e); }
    cv.style.cssText = `visibility:visible!important;position:fixed!important;left:0!important;top:0!important;width:${P.w}px!important;height:${P.h}px!important;transform:none!important;opacity:1!important;z-index:99999`;
    for (let q = cv.parentElement; q && q !== document.body; q = q.parentElement) { q.style.transform = 'none'; q.style.contain = 'none'; q.style.opacity = '1'; }
    const keep = document.createElement('style'); keep.textContent = `#${cv.id || 'stage'}{visibility:visible!important}`; document.head.append(keep); cv.style.setProperty('visibility', 'visible', 'important');
    window.requestAnimationFrame = () => 0;                                   // the page stops drawing; only this script does
    st.w = 0; st.resize(); st.hand.yaw = st.hand.pitch = 0; st.hand.zoom = 1; st.mix = null;
    const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
    const E = { lin: (t) => t, out: (t) => 1 - (1 - t) ** 3, inout: (t) => t * t * (3 - 2 * t) };
    const T = []; for (const s of P.scenes) for (let i = 0, n = Math.round(s.dur * P.fps); i < n; i++) T.push([s, n > 1 ? i / (n - 1) : 0]);
    window.__film = (i) => {
      const [s, t] = T[i], a = { ...P.base, ...s.a }, b = { ...a, ...s.b }, l = { region: P.region, regionNarrow: P.region };
      for (const k of Object.keys(a)) {
        const e = s.ease?.[k], u = Array.isArray(e) ? E.inout(Math.min(1, Math.max(0, (t - e[0]) / (e[1] - e[0])))) : E[e || 'lin'](t);
        const x = k === 'ground' || k === 'ink' ? hex(a[k]) : a[k], y = k === 'ground' || k === 'ink' ? hex(b[k]) : b[k];
        l[k] = typeof x === 'number' ? x + (y - x) * u : Array.isArray(x) ? x.map((v, j) => v + (y[j] - v) * u) : u < 0.5 ? x : y;
      }
      document.body.style.background = document.documentElement.style.background = `rgb(${l.ground.map((c) => Math.round(c * 255)).join(',')})`;
      st.apply(l);
      // a scene can leave out parts that would stand between the camera and the wheels ("hide": names of parts)
      for (const n of new Set(P.scenes.flatMap((q) => q.hide || []))) st.scene.getObjectByName(n)?.traverse((o) => o.layers.set((s.hide || []).includes(n) ? 1 : 0));
      st.render(); return T.length;
    };
  }, P);
  const n = await page.evaluate(() => window.__film(0));
  const list = P.only || Array.from({ length: n }, (_, i) => i);
  for (const i of list) {
    await page.evaluate((i) => { window.__film(i); }, i);
    await page.screenshot({ path: S + `f_${String(i).padStart(4, '0')}.${i === 0 || P.png ? 'png' : 'jpg'}`, ...(i === 0 || P.png ? { type: 'png' } : { type: 'jpeg', quality: 95 }) });
    if (i === 0) await page.screenshot({ path: S + 'f_0000.jpg', type: 'jpeg', quality: 95 });       // the poster is frame 0 as a PNG
  }
  return `ok ${list.length} of ${n}`;
}
