// Browser smoke test: opens index.html in headless Chromium, plays for a while
// with the keyboard, checks for errors and saves screenshots to test-output/.
// Run: node tests/smoke.test.js   (needs: npm i -g playwright, or a local install)
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const out = path.join(__dirname, '..', 'test-output');
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const vp of [{ name: 'laptop', width: 1280, height: 720 }, { name: 'phone', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    page.on('pageerror', e => errors.push(`${vp.name}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${vp.name} console: ${m.text()}`); });
    await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, `${vp.name}-menu.png`) });
    await page.click('#playBtn');
    // Draw a square loop: right, down, left, up - several times.
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    for (let lap = 0; lap < 3; lap++) {
      for (const k of keys) { await page.keyboard.down(k); await page.waitForTimeout(700 + lap * 250); await page.keyboard.up(k); }
      if (lap === 0) await page.screenshot({ path: path.join(out, `${vp.name}-play.png`) });
    }
    const state = await page.evaluate(() => {
      const g = TT.app.game;
      return { mode: TT.app.mode, pct: g.human ? g.pct(g.human) : 0, alive: g.human && g.human.alive, time: g.time,
        lb: document.getElementById('lb').children.length };
    });
    console.log(vp.name, JSON.stringify(state));
    if (state.lb < 1) errors.push(vp.name + ': leaderboard empty');
    await page.screenshot({ path: path.join(out, `${vp.name}-later.png`) });
    // Force a game over to test the end screen.
    await page.evaluate(() => { const g = TT.app.game; if (g.human.alive) g.eliminate(g.human, null); });
    await page.waitForTimeout(2200);
    const overShown = await page.isVisible('#over');
    if (!overShown) errors.push(vp.name + ': game over screen not shown');
    await page.screenshot({ path: path.join(out, `${vp.name}-over.png`) });
    await page.close();
  }
  await browser.close();
  if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('smoke test passed - screenshots in test-output/');
})();
