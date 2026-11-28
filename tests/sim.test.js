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
console.log('sim tests passed');
