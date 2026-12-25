// The README's fourteen walkthrough stills, from the running exhibit (port 5177). Run like the film scripts; then
//   python tools/landing/readme_media.py
async (page) => {
  const S = 'C:/Users/stewa/Documents/Claude/Blender Tests/antikythera/.playwright-mcp/film/';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5177/');
  await page.waitForFunction(() => window.__viewer && window.__viewer.graph && !document.body.innerText.includes('loading the mechanism'), null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });      // a silent set
  await page.getByRole('button', { name: /walkthrough/i }).first().click();
  for (let i = 1; i <= 14; i++) {
    await page.waitForTimeout(6500);                                                               // the camera has arrived and the scene has settled
    await page.screenshot({ path: `${S}leaf_${String(i).padStart(2, '0')}.png` });
    if (i < 14) await page.getByRole('button', { name: /next/i }).first().click();
  }
  return 'ok 14 stills';
}
