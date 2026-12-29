// The eight screenshots in docs/screens, from the running exhibit (port 5177). Run like the film scripts.
async (page) => {
  const S = 'C:/Users/stewa/Documents/Claude/Blender Tests/antikythera/docs/screens/';
  const SHOTS = { vitrine: '?view=iso&years=0', front: '?view=front&years=0', back: '?view=back&years=8.3', inside: '?view=iso&years=2.1&inside=1', apart: '?view=iso&years=3.2&apart=1', sky: '?sky=1&years=12.4', manuscript: '?theme=manuscript&view=front&years=12.4', train: '?view=back&years=5.5&inside=1' };
  await page.setViewportSize({ width: 1600, height: 1000 });
  const fs = await import('node:fs'), since = Date.now() - 3600e3;                                // those taken in the last hour stay: run it again if one fails
  for (const [name, q] of Object.entries(SHOTS).filter(([n]) => fs.statSync(S + n + '.jpg').mtimeMs < since)) {
    await page.goto('about:blank'); await page.goto('http://127.0.0.1:5177/' + q + '&quality=high', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__viewer && window.__viewer.graph && !window.__viewer.assembling && document.querySelector('#loading')?.hidden, null, { timeout: 90000 }); await page.waitForTimeout(6500);
    await page.evaluate(() => { window.__viewer.holdOrbit = () => true; window.__viewer.controls.autoRotate = false; window.__app.setPlaying(false); });
    if (name === 'train') { await page.evaluate(() => { const row = document.getElementById('train-saros'); row.closest('details').open = true; row.click(); row.scrollIntoView({ block: 'center' }); }); await page.waitForTimeout(3500); }
    await page.waitForTimeout(800); await page.screenshot({ path: S + name + '.jpg', type: 'jpeg', quality: 86 });
  }
  return 'ok ' + Object.keys(SHOTS).length + ' screens';
}
