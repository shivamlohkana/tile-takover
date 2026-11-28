// Headless simulation: bots play against each other for a few minutes of game
// time. Checks invariants (counts match the map, no crashes). Run: node tests/sim.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['util.js', 'config.js', 'grid.js', 'player.js', 'effects.js', 'bot.js', 'game.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), ctx);
const { TT } = ctx;

for (const attract of [true, false]) {
  const game = new TT.Game({ attract });
  let captures = 0, homes = 0, kos = 0;
  const dt = 1 / 60;
  for (let f = 0; f < 60 * 180; f++) {
    if (game.human && game.human.alive && f % 90 === 0) {
      // Human "player": a simple random-steering stand-in for the keyboard.
      const a = Math.random() * Math.PI * 2; game.human.setDir(Math.cos(a), Math.sin(a));
    }
    game.update(dt);
    for (const e of game.drainEvents()) {
      if (e.type === 'capture') captures++;
      if (e.type === 'home') homes++;
      if (e.type === 'ko') kos++;
    }
  }
  // invariant: counts equal actual ownership
  const real = new Array(32).fill(0);
  for (const o of game.grid.owner) if (o >= 0) real[o]++;
  for (let i = 0; i < 32; i++) assert.strictEqual(real[i], game.grid.counts[i], 'count mismatch for ' + i);
  // invariant: every trail tile belongs to a live player and is in their trail list
  for (let i = 0; i < game.grid.size; i++) {
    const t = game.grid.trail[i];
    if (t >= 0) assert.ok(game.players[t].alive && game.players[t].trail.includes(i), 'orphan trail tile');
  }
  const table = game.players.map(p => `${p.name}:${game.pct(p).toFixed(1)}%${p.alive ? '' : '(out)'}`).join('  ');
  console.log(`${attract ? 'bots only' : 'with human'} 3min -> captures ${captures}, sent home ${homes}, KOs ${kos}`);
  console.log('   ', table);
  assert.ok(captures > 20, 'bots should capture land');
}
// Sent home -> nearest own tile, not the far-away spawn point.
{
  const game = new TT.Game({});
  const h = game.human, g = game.grid, n = game.n;
  game.update = () => {};
  for (let i = 0; i < g.size; i++) if (g.owner[i] === h.id) g.setOwner(i, -1);
  for (let y = 5; y < 8; y++) for (let x = 5; x < 8; x++) g.setOwner(g.idx(x, y), h.id);    // far block
  for (let y = 60; y < 63; y++) for (let x = 60; x < 63; x++) g.setOwner(g.idx(x, y), h.id); // near block
  h.home = { x: 6, y: 6 };
  h.place(58, 58);
  game.sendHome(h, 'cut', game.players[1]);
  assert.ok(h.tx >= 60 && h.tx <= 62 && h.ty >= 60 && h.ty <= 62, 'went to nearest block, got ' + h.tx + ',' + h.ty);
  console.log('sent home -> nearest own block', h.tx + ',' + h.ty, '(spawn was 6,6)');
}

// No timer: KO -> respawn, match only ends when someone owns 100%.
{
  const game = new TT.Game({ difficulty: 'hard' });
  const h = game.human;
  for (let f = 0; f < 60 * 5; f++) game.update(1 / 60);
  game.eliminate(h, null);
  assert.ok(!game.over, 'KO must not end the match');
  for (let f = 0; f < 60 * 4; f++) game.update(1 / 60);
  assert.ok(h.alive, 'human respawns on free land after a KO');
  assert.strictEqual(h.deaths, 1);
  for (let f = 0; f < 60 * 60 * 15; f += 60) game.update(1);   // 15 "minutes" of coarse steps
  assert.ok(game.over === false || game.winner, 'no time limit');
  // hand the whole map to the human -> victory
  for (const p of game.players) if (p !== h) game.eliminate(p, null);
  if (!h.alive) game.spawn(h, 10, 10);
  for (let i = 0; i < game.grid.size; i++) game.grid.setOwner(i, h.id);
  game.update(1 / 60);
  assert.ok(game.over && game.winner === h, 'owning 100% ends the match');
  assert.strictEqual(h.result.rank, 1);
  console.log('no timer: KO -> respawn; 100% -> win, rank', h.result.rank);
}

// Difficulty presets
{
  const e = new TT.Game({ difficulty: 'easy' }), m = new TT.Game({ difficulty: 'medium' }), hd = new TT.Game({ difficulty: 'hard' });
  assert.ok(e.diff.speed < m.diff.speed && m.diff.speed < hd.diff.speed, 'speeds increase with difficulty');
  assert.strictEqual(e.players.length - 1, 7); assert.strictEqual(m.players.length - 1, 9); assert.strictEqual(hd.players.length - 1, 10);
  // Bots hunting a human trail: count how often a stand-still human trail gets cut per difficulty.
  const cuts = {};
  for (const d of ['easy', 'medium', 'hard']) {
    let total = 0;
    for (let run = 0; run < 3; run++) {
      const g = new TT.Game({ difficulty: d });
      const h = g.human;
      for (let f = 0; f < 60 * 40; f++) {
        if (h.alive && f % 120 === 0) { const a = Math.random() * 6.28; h.setDir(Math.cos(a), Math.sin(a)); }
        g.update(1 / 60);
        for (const ev of g.drainEvents()) if (ev.type === 'home' && ev.who === h && ev.by) total++;
      }
    }
    cuts[d] = total;
  }
  console.log('times bots cut the human in 2 min (easy/medium/hard):', cuts.easy, cuts.medium, cuts.hard);
}
console.log('sim tests passed');
