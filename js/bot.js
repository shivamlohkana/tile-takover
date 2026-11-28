var TT = globalThis.TT = globalThis.TT || {};

/**
 * Bot brain. Personalities:
 *   hunter   - hunts other players' trails from far away, likes to target you
 *   raider   - plans loops that cut into other players' land
 *   builder  - big, greedy loops in open space
 *   balanced - a bit of everything
 * Bots get greedier and more aggressive as the match goes on.
 * States: home (plan a loop) -> out (follow waypoints) -> return (nearest own tile).
 */
TT.BotAI = class BotAI {
  constructor(bot, game, type = 'balanced') {
    const R = TT.util.rand;
    this.b = bot;
    this.g = game;
    this.type = type;
    const P = {
      hunter: { greed: R(6, 10), aggr: R(0.85, 1), range: R(13, 17), raid: 0.25, humanBias: 0.6 },
      raider: { greed: R(8, 13), aggr: R(0.6, 0.8), range: R(10, 13), raid: 0.7, humanBias: 0.8 },
      builder: { greed: R(11, 16), aggr: R(0.45, 0.6), range: R(8, 10), raid: 0.2, humanBias: 1 },
      balanced: { greed: R(8, 12), aggr: R(0.65, 0.85), range: R(10, 13), raid: 0.4, humanBias: 0.85 },
    }[type] || {};
    Object.assign(this, P);
    this.kos = 0;
    this.reset();
  }

  reset() {
    this.state = 'home';
    this.wps = [];
    this.prey = -1;
    this.homeTarget = null;
    this.think = Math.random() * 0.2;
  }

  get d() { return this.g.diff || TT.CONFIG.DIFFICULTY.hard; }

  onWall() {
    this.wps = [];
    this.state = this.b.trail.length ? 'return' : 'home';
  }

  center(i) { const n = this.g.n; return { x: (i % n) + 0.5, y: Math.floor(i / n) + 0.5 }; }

  /** 0 at match start -> 1 after ~8 minutes, scaled by difficulty. */
  ramp() {
    return Math.min(1, this.g.time / 480) * this.d.ramp;
  }

  update(dt) {
    const b = this.b, g = this.g, grid = g.grid;
    const r = this.ramp(), D = this.d;
    const greed = this.greed * (1 + 0.4 * r);
    const aggr = Math.min(1, this.aggr * D.aggr + 0.2 * r);
    this.think -= dt;

    if (this.think <= 0) {
      this.think = TT.util.rand(D.think[0], D.think[1]);
      const enemies = g.players.filter(q => q !== b && q.alive);

      // Danger: how close is any enemy head to my head or my trail?
      if (b.trail.length) {
        let danger = 1e9;
        for (const q of enemies) {
          danger = Math.min(danger, Math.hypot(q.x - b.x, q.y - b.y));
          for (let k = 0; k < b.trail.length; k += 2) {
            const c = this.center(b.trail[k]);
            const d = Math.hypot(q.x - c.x, q.y - c.y);
            if (d < danger) danger = d;
          }
        }
        const nerve = this.type === 'hunter' ? 0.09 : 0.12;
        if (b.trail.length > greed * 3 || danger < (2.5 + b.trail.length * nerve) * D.caution) this.state = 'return';
      }

      // Opportunity: an enemy trail tile within reach? (score = distance, lower is better)
      this.prey = -1;
      if (Math.random() < aggr && b.trail.length < greed * 2.2) {
        let best = this.range * D.range * (1 + 0.3 * r);
        for (const q of enemies) {
          if (q.trail.length < 2) continue;
          const bias = q.isHuman ? this.humanBias : 1;
          // Aim a little ahead along their trail: the newest tiles are where they are going.
          const from = Math.max(0, q.trail.length - 40);
          for (let k = from; k < q.trail.length; k++) {
            const p = this.center(q.trail[k]);
            const d = Math.hypot(p.x - b.x, p.y - b.y) * bias;
            if (d < best) { best = d; this.prey = q.trail[k]; }
          }
        }
      }

      if (this.state === 'return') {
        const i = grid.nearestOwned(b.id, b.tx, b.ty);
        this.homeTarget = i >= 0 ? this.center(i) : null;
      }
    }

    const onOwn = grid.owner[grid.idx(b.tx, b.ty)] === b.id;
    if (this.state === 'return' && b.trail.length === 0 && onOwn) { this.state = 'home'; this.wps = []; }
    if (this.state === 'home' && this.wps.length === 0) this.plan(greed);

    let target = null;
    if (this.prey >= 0 && grid.trail[this.prey] >= 0 && grid.trail[this.prey] !== b.id) {
      target = this.center(this.prey);
    } else if (this.state === 'return') {
      if (!this.homeTarget) {
        const i = grid.nearestOwned(b.id, b.tx, b.ty);
        this.homeTarget = i >= 0 ? this.center(i) : null;
      }
      target = this.homeTarget;
    } else {
      while (this.wps.length && Math.hypot(this.wps[0].x - b.x, this.wps[0].y - b.y) < 0.9) this.wps.shift();
      if (this.wps.length) target = this.wps[0];
      else this.state = b.trail.length ? 'return' : 'home';
    }
    if (!target) return;

    let dx = target.x - b.x, dy = target.y - b.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    [dx, dy] = this.avoid(dx, dy);
    const k = Math.min(1, dt * 9);
    b.setDir(b.dx + (dx - b.dx) * k, b.dy + (dy - b.dy) * k);
  }

  /** Rotate the wanted heading until the tile just ahead isn't our own trail. */
  avoid(dx, dy) {
    const angles = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3, 3.0];
    for (const a of angles) {
      const c = Math.cos(a), s = Math.sin(a);
      const rx = dx * c - dy * s, ry = dx * s + dy * c;
      if (this.safe(this.b.x + rx * 1.05, this.b.y + ry * 1.05) && this.safe(this.b.x + rx * 0.6, this.b.y + ry * 0.6)) return [rx, ry];
    }
    return [dx, dy];
  }

  safe(x, y) {
    const n = this.g.n;
    if (x < 0.5 || y < 0.5 || x > n - 0.5 || y > n - 0.5) return false;
    const grid = this.g.grid, i = grid.idx(Math.floor(x), Math.floor(y));
    if (grid.trail[i] !== this.b.id) return true;
    return this.b.trail.lastIndexOf(i) >= this.b.trail.length - 2;
  }

  /** Nearest tile of someone else's land, sampled around the bot. */
  findEnemyLand(radius) {
    const g = this.g, grid = g.grid, b = this.b;
    let best = null, bestD = 1e9;
    for (let t = 0; t < 60; t++) {
      const x = Math.floor(b.x + TT.util.rand(-radius, radius)), y = Math.floor(b.y + TT.util.rand(-radius, radius));
      if (!grid.inBounds(x, y)) continue;
      const o = grid.owner[grid.idx(x, y)];
      if (o < 0 || o === b.id || !g.players[o].alive) continue;
      const d = Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y);
      if (d < bestD) { bestD = d; best = { x: x + 0.5, y: y + 0.5, d }; }
    }
    return best;
  }

  /** Plan an excursion: out, sideways, then home. Raiders aim into enemy land. */
  plan(greed) {
    const b = this.b, n = this.g.n, m = 1.5, R = TT.util.rand;
    const cl = p => ({ x: TT.util.clamp(p.x, m, n - m), y: TT.util.clamp(p.y, m, n - m) });
    let a, L1;
    const raid = Math.random() < this.raid * this.d.raid ? this.findEnemyLand(greed * 2) : null;
    if (raid) {
      a = Math.atan2(raid.y - b.y, raid.x - b.x) + R(-0.25, 0.25);
      L1 = Math.min(raid.d + R(2, 5), greed * 1.8);
    } else {
      const toC = Math.atan2(n / 2 - b.y, n / 2 - b.x);
      a = Math.random() < 0.35 ? toC + R(-0.8, 0.8) : Math.random() * Math.PI * 2;
      L1 = greed * R(0.6, 1.1) + 3;
    }
    const L2 = greed * R(0.4, 0.9) + 1;
    const turn = Math.random() < 0.5 ? 1 : -1;
    const ax = Math.cos(a), ay = Math.sin(a);
    const p1 = cl({ x: b.x + ax * L1, y: b.y + ay * L1 });
    const p2 = cl({ x: p1.x - ay * turn * L2, y: p1.y + ax * turn * L2 });
    this.wps = [p1, p2];
    this.state = 'out';
  }
};
