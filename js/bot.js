var TT = globalThis.TT = globalThis.TT || {};

/**
 * Bot brain. Each bot has its own personality:
 *   greed - how far it dares to wander from home
 *   aggr  - how likely it is to chase a nearby enemy trail
 * States: home (plan a loop) -> out (follow waypoints) -> return (go to nearest own tile).
 */
TT.BotAI = class BotAI {
  constructor(bot, game) {
    this.b = bot;
    this.g = game;
    this.greed = TT.util.rand(5, 12);
    this.aggr = TT.util.rand(0.2, 0.8);
    this.reset();
  }

  reset() {
    this.state = 'home';
    this.wps = [];
    this.prey = -1;
    this.homeTarget = null;
    this.think = Math.random() * 0.3;
  }

  onWall() {
    this.wps = [];
    this.state = this.b.trail.length ? 'return' : 'home';
  }

  center(i) { const n = this.g.n; return { x: (i % n) + 0.5, y: Math.floor(i / n) + 0.5 }; }

  update(dt) {
    const b = this.b, g = this.g, grid = g.grid, n = g.n;
    this.think -= dt;

    if (this.think <= 0) {
      this.think = 0.18 + Math.random() * 0.15;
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
        if (b.trail.length > this.greed * 3 || danger < 3 + b.trail.length * 0.12) this.state = 'return';
      }

      // Opportunity: an enemy trail tile close by?
      this.prey = -1;
      if (Math.random() < this.aggr && b.trail.length < this.greed * 2) {
        let best = 6 + this.aggr * 4;
        for (const q of enemies) {
          for (const c of q.trail) {
            const p = this.center(c);
            const d = Math.hypot(p.x - b.x, p.y - b.y);
            if (d < best) { best = d; this.prey = c; }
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
    if (this.state === 'home' && this.wps.length === 0) this.plan();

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
    const k = Math.min(1, dt * 8);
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

  /** Plan a rectangular-ish excursion: out, sideways, then home. */
  plan() {
    const b = this.b, n = this.g.n, m = 1.5;
    const cl = p => ({ x: TT.util.clamp(p.x, m, n - m), y: TT.util.clamp(p.y, m, n - m) });
    // Prefer heading toward the centre a bit, so bots don't hug walls.
    const toC = Math.atan2(n / 2 - b.y, n / 2 - b.x);
    const a = Math.random() < 0.35 ? toC + TT.util.rand(-0.8, 0.8) : Math.random() * Math.PI * 2;
    const L1 = this.greed * TT.util.rand(0.6, 1.1) + 3;
    const L2 = this.greed * TT.util.rand(0.4, 0.9) + 1;
    const turn = Math.random() < 0.5 ? 1 : -1;
    const ax = Math.cos(a), ay = Math.sin(a);
    const p1 = cl({ x: b.x + ax * L1, y: b.y + ay * L1 });
    const p2 = cl({ x: p1.x - ay * turn * L2, y: p1.y + ax * turn * L2 });
    this.wps = [p1, p2];
    this.state = 'out';
  }
};
