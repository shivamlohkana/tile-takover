// Regression test: controls must work in EVERY new match, however you got there
// (pause -> Quit, Space -> Quit, game over -> Menu, PLAY AGAIN, Multiplayer -> Back).
// Bug fixed: after pause -> Quit to menu, the next match ignored keys and mouse.
// Run: node tests/controls.test.js
const { chromium } = require('playwright'); const path = require('path');
const errors = [];
const check = (ok, msg) => { console.log((ok ? '  ok - ' : '  FAIL - ') + msg); if (!ok) errors.push(msg); };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 650 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem('tileTakeover.v1', JSON.stringify({ name: 'Shivam', gender: 'boy' })));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  const dir = () => p.evaluate(() => ({ x: TT.app.game.human.dx, y: TT.app.game.human.dy }));
  const winNow = () => p.evaluate(() => {
    const g = TT.app.game, h = g.human;
    for (const q of g.players) if (q !== h && q.alive) g.eliminate(q, null);
    for (let i = 0; i < g.grid.size; i++) g.grid.setOwner(i, h.id);
  });

  async function controlsWork(label) {
    await p.waitForTimeout(400);
    // keyboard: steer to the opposite vertical direction
    const d0 = await dir();
    const key = d0.y > 0.3 ? 'ArrowUp' : 'ArrowDown';
    await p.keyboard.down(key); await p.waitForTimeout(250); await p.keyboard.up(key);
    const d1 = await dir();
    const keysOk = key === 'ArrowUp' ? d1.y < -0.9 : d1.y > 0.9;
    // mouse / touch joystick: drag the opposite horizontal way to the current heading
    const toLeft = d1.x > -0.5;
    await p.mouse.move(500, 325); await p.mouse.down();
    await p.mouse.move(toLeft ? 380 : 620, 325, { steps: 6 }); await p.waitForTimeout(200); await p.mouse.up();
    const d2 = await dir();
    const mouseOk = toLeft ? d2.x < -0.9 : d2.x > 0.9;
    // Space pauses (clock stops) and resumes
    await p.keyboard.press('Space'); await p.waitForTimeout(150);
    const t1 = await p.evaluate(() => TT.app.game.time); await p.waitForTimeout(400);
    const t2 = await p.evaluate(() => TT.app.game.time);
    const paused = t1 === t2 && await p.isVisible('#pause');
    await p.keyboard.press('Space'); await p.waitForTimeout(300);
    const resumed = !(await p.isVisible('#pause')) && (await p.evaluate(() => TT.app.game.time)) > t2;
    check(keysOk && mouseOk && paused && resumed,
      `${label}: keys ${keysOk ? '✓' : '✗'}  mouse ${mouseOk ? '✓' : '✗'}  Space pause ${paused ? '✓' : '✗'}  resume ${resumed ? '✓' : '✗'}`);
  }

  await p.click('#playBtn'); await controlsWork('first match');

  await p.click('#pauseBtn'); await p.click('#quitBtn'); await p.waitForTimeout(300);
  await p.click('#playBtn'); await controlsWork('pause button -> Quit -> PLAY SOLO');

  await p.keyboard.press('Space'); await p.click('#quitBtn'); await p.waitForTimeout(300);
  await p.keyboard.press('Space'); await controlsWork('Space -> Quit -> Space (start)');

  await p.keyboard.press('Escape'); await p.click('#quitBtn'); await p.waitForTimeout(300);
  await p.click('#mpBtn'); await p.click('#mpBack'); await p.waitForTimeout(300);
  await p.click('#playBtn'); await controlsWork('Quit -> Multiplayer -> Back -> PLAY SOLO');

  await winNow(); await p.waitForSelector('#over:not(.hidden)');
  await p.click('#menuBtn'); await p.waitForTimeout(300);
  await p.click('#playBtn'); await controlsWork('game over -> Menu -> PLAY SOLO');

  await winNow(); await p.waitForSelector('#over:not(.hidden)');
  await p.click('#againBtn'); await controlsWork('game over -> PLAY AGAIN');

  // paused, then game knocked out behind? -> quit -> difficulty change -> play
  await p.click('#pauseBtn'); await p.click('#quitBtn'); await p.waitForTimeout(300);
  await p.click('.seg button[data-d=hard]'); await p.click('#playBtn'); await controlsWork('Quit -> pick Hard -> PLAY SOLO');

  await b.close();
  if (errors.length) { console.error('\nFAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('\ncontrols test passed');
})().catch(e => { console.error(e); process.exit(1); });
