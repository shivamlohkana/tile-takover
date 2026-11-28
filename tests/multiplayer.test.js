// End-to-end multiplayer test with three real browsers talking over WebRTC.
// Needs a local PeerJS matchmaking server and a static server:
//   npx peerjs --port 9000 --path /        (from the "peer" dev dependency)
//   python -m http.server 8765
// BASE can point elsewhere, e.g. BASE='http://127.0.0.1:8765/index.html?peerHost=127.0.0.1&peerPort=9000'
// Run: node tests/multiplayer.test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/index.html?peerHost=localhost&peerPort=9000';
const out = path.join(__dirname, '..', 'test-output'); fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
function check(ok, msg) { if (!ok) errors.push(msg); console.log((ok ? '  ok - ' : '  FAIL - ') + msg); }

async function player(browser, name, gender, url) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await page.addInitScript(([n, g]) => {
    if (!localStorage.getItem('tileTakeover.v1')) localStorage.setItem('tileTakeover.v1', JSON.stringify({ name: n, gender: g, minutes: 10 }));
  }, [name, gender]);
  await page.goto(url);
  return page;
}

(async () => {
  const browser = await chromium.launch();
  // Host creates a room
  const A = await player(browser, 'Host', 'girl', BASE);
  await A.click('#mpBtn');
  await A.click('#createRoom');
  await A.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('roomCode').textContent), null, { timeout: 15000 });
  const code = await A.textContent('#roomCode');
  check(true, 'host created room ' + code);

  // Friend joins with the code typed in
  const B = await player(browser, 'Friend', 'boy', BASE);
  await B.click('#mpBtn');
  await B.fill('#codeInput', code.toLowerCase());
  await B.click('#joinRoom');
  await B.waitForSelector('#lobby:not(.hidden)', { timeout: 15000 });
  await A.waitForFunction(() => document.querySelectorAll('#lobbyPlayers li').length === 3);
  check(await B.isVisible('#lobbyWait'), 'friend sees lobby, waiting for host');
  await A.screenshot({ path: path.join(out, 'mp-lobby-host.png') });

  // Wrong code gives a clear error
  const X = await player(browser, 'Lost', 'boy', BASE);
  await X.click('#mpBtn'); await X.fill('#codeInput', 'ZZZZ9'); await X.click('#joinRoom');
  await X.waitForFunction(() => document.getElementById('mpStatus').classList.contains('err'), null, { timeout: 20000 });
  check(/not found/i.test(await X.textContent('#mpStatus')), 'wrong code -> "Room not found"');
  await X.context().close();

  // Host starts
  await A.click('#startMatch');
  await B.waitForFunction(() => TT.app.mode === 'play' && TT.app.game && TT.app.game.isMirror, null, { timeout: 10000 });
  check(true, 'match started on both screens');
  const pidB = await B.evaluate(() => TT.app.game.human.id);
  // Friend steers: hold right then down
  await B.keyboard.down('ArrowRight'); await sleep(900); await B.keyboard.up('ArrowRight');
  await B.keyboard.down('ArrowDown'); await sleep(900); await B.keyboard.up('ArrowDown');
  const wantB = await A.evaluate(id => TT.app.game.players[id].wantDir, pidB);
  check(wantB && wantB.y > 0.9, 'host receives friend\'s steering ' + JSON.stringify(wantB));
  await sleep(1500);
  // Map + positions agree
  const sync = await Promise.all([A, B].map(p => p.evaluate(() => {
    const g = TT.app.game;
    return { owner: Array.from(g.grid.owner), pos: g.players.map(p => p.alive ? [p.x, p.y] : null), names: g.players.map(p => p.name) };
  })));
  let diff = 0; for (let i = 0; i < sync[0].owner.length; i++) if (sync[0].owner[i] !== sync[1].owner[i]) diff++;
  check(diff < 40, `map in sync (tiles different right now: ${diff} of ${sync[0].owner.length})`);
  let maxd = 0; sync[0].pos.forEach((p, i) => { const q = sync[1].pos[i]; if (p && q) maxd = Math.max(maxd, Math.hypot(p[0] - q[0], p[1] - q[1])); });
  check(maxd < 3, 'player positions in sync (max gap ' + maxd.toFixed(2) + ' tiles)');
  check(sync[1].names.includes('Host') && sync[0].names.includes('Friend'), 'both see each other by name');
  await B.screenshot({ path: path.join(out, 'mp-friend-view.png') });

  // Third player joins mid-match via a link
  const C = await player(browser, 'Late', 'girl', BASE + '&room=' + code);
  await C.waitForFunction(() => TT.app.mode === 'play' && TT.app.game && TT.app.game.isMirror, null, { timeout: 15000 });
  await sleep(600);
  check(await A.evaluate(() => TT.app.game.players.some(p => p.name === 'Late' && p.alive)), 'late player joined mid-match via ?room= link');
  check(await B.evaluate(() => TT.app.game.players.some(p => p.name === 'Late')), 'existing player sees the newcomer');

  // Friend leaves -> host removes them
  await B.context().close();
  await A.waitForFunction(id => TT.app.game.players[id].gone, pidB, { timeout: 12000 }).catch(() => {});
  check(await A.evaluate(id => TT.app.game.players[id].gone, pidB), 'player who left is removed');

  // Pause in multiplayer must not stop the match
  const t0 = await A.evaluate(() => TT.app.game.time);
  await A.keyboard.press('Escape'); await sleep(700);
  const t1 = await A.evaluate(() => TT.app.game.time);
  check(t1 > t0 + 0.4, 'match keeps running while host has the pause menu open');
  await A.click('#resumeBtn');

  // Host owns the whole map -> match over, results on every screen
  await A.evaluate((() => { const g = TT.app.game, h = g.human;
      for (const p of g.players) if (p !== h && p.alive) g.eliminate(p, null);
      for (let i = 0; i < g.grid.size; i++) g.grid.setOwner(i, h.id); }));
  await C.waitForSelector('#over:not(.hidden)', { timeout: 10000 });
  await A.waitForSelector('#over:not(.hidden)', { timeout: 10000 });
  check(await C.isVisible('#overWait'), 'friend sees results + "waiting for host"');
  check(/Host wins/i.test(await C.textContent('#overTitle')), 'friend sees who conquered the map');
  check(await A.evaluate(() => TT.app.game.difficulty === 'medium'), 'multiplayer bots use Medium');
  await C.screenshot({ path: path.join(out, 'mp-results-friend.png') });
  // Host starts the next match; friend follows automatically
  await A.click('#againBtn');
  await C.waitForFunction(() => TT.app.mode === 'play' && !TT.app.game.over, null, { timeout: 10000 });
  check(true, 'PLAY AGAIN starts the next match for everyone');

  // Host closes the room -> friend is told
  await A.context().close();
  await C.waitForSelector('#mp:not(.hidden)', { timeout: 20000 });
  check(/closed/i.test(await C.textContent('#mpStatus')), 'friend is told when the host leaves');

  await browser.close();
  if (errors.length) { console.error('\nFAIL\n' + errors.join('\n')); process.exit(1); }
  console.log('\nmultiplayer test passed');
})().catch(e => { console.error(e); process.exit(1); });
