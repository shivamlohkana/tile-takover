// Unit tests for the capture (loop fill) algorithm. Run: node tests/grid.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ctx = { console, Math }; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['util.js', 'config.js', 'grid.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f), 'utf8'), ctx);
const { TT } = ctx;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok -', name); }

test('loop encloses interior tiles', () => {
  const g = new TT.Grid(10), I = (x, y) => g.idx(x, y);
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) g.setOwner(I(x, y), 0);
  const trail = [[3,1],[4,1],[5,1],[5,2],[5,3],[5,4],[4,4],[3,4],[2,4],[1,4],[1,3]].map(([x, y]) => I(x, y));
  trail.forEach(i => (g.trail[i] = 0));
  const r = g.claim(0, trail);
  assert.strictEqual(g.counts[0], 4 + 11 + 5);
  for (const [x, y] of [[2,3],[3,2],[3,3],[4,2],[4,3]]) assert.strictEqual(g.owner[I(x, y)], 0);
  assert.strictEqual(g.owner[I(6, 6)], -1);
  assert.ok(trail.every(i => g.trail[i] === -1), 'trail cleared');
  assert.strictEqual(r.changed.length, 16);
});

test('enemy land inside the loop is stolen and counts update', () => {
  const g = new TT.Grid(10), I = (x, y) => g.idx(x, y);
  g.setOwner(I(0, 0), 0);
  g.setOwner(I(2, 2), 1);
  const trail = [[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[2,3],[1,3],[0,3],[0,2],[0,1]].map(([x, y]) => I(x, y));
  const r = g.claim(0, trail);
  assert.strictEqual(g.owner[I(2, 2)], 0);
  assert.strictEqual(g.counts[1], 0);
  assert.ok(r.prev.includes(1));
});

test('open line along the wall claims nothing extra', () => {
  const g = new TT.Grid(8), I = (x, y) => g.idx(x, y);
  g.setOwner(I(0, 0), 0);
  const trail = [I(1, 0), I(2, 0), I(3, 0)];
  g.claim(0, trail);
  assert.strictEqual(g.counts[0], 4);
});

test('nearestOwned finds closest tile', () => {
  const g = new TT.Grid(12);
  g.setOwner(g.idx(9, 9), 2); g.setOwner(g.idx(3, 4), 2);
  assert.strictEqual(g.nearestOwned(2, 2, 2), g.idx(3, 4));
  assert.strictEqual(g.nearestOwned(5, 2, 2), -1);
});

console.log(`grid tests: ${passed} passed`);
