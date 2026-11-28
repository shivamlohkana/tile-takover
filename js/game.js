var TT = globalThis.TT = globalThis.TT || {};

/**
 * Game rules. Pure logic (no DOM): movement, trails, capture, cutting,
 * trapping, knock-outs, respawns and milestones. UI reads `events`.
 */
TT.Game = class Game {
  constructor({ humanColor = TT.CONFIG.SKINS[0].color, humanName = 'You', attract = false } = {}) {
    const C = TT.CONFIG;
    this.n = C.GRID;
    this.grid = new TT.Grid(this.n);
    this.fx = new TT.Effects();
    this.players = [];
    this.events = [];
    this.time = 0;
    this.kos = 0;
    this.peak = 0;
    this.coinsEarned = 0;
    this.milestoneIdx = 0;
    this.over = false;
    this.result = null;
    this.attract = attract;

    let id = 0;
    this.human = null;
    if (!attract) {
      this.human = new TT.Player(id++, humanName, humanColor, true);
      this.players.push(this.human);
    }
    const colors = TT.util.shuffle(C.PALETTE.filter(c => c !== humanColor));
    const names = TT.util.shuffle(C.BOT_NAMES.slice());
    for (let k = 0; k < C.BOT_COUNT; k++) {
      const b = new TT.Player(id++, names[k], colors[k % colors.length], false);
      b.ai = new TT.BotAI(b, this);
      this.players.push(b);
    }
    for (const p of this.players) {
      const s = this.findSpawnSpot();
      if (s) this.spawn(p, s.x, s.y);
    }
  }

  emit(ev) { this.events.push(ev); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  pct(p) { return (this.grid.counts[p.id] * 100) / this.grid.size; }

  // ---------------------------------------------------------------- spawning
  findSpawnSpot() {
    const n = this.n, g = this.grid, r = 3;
    for (let pass = 0; pass < 2; pass++) {
      const minDist = pass === 0 ? 10 : 5;
      for (let t = 0; t < 300; t++) {
        const x = TT.util.randInt(r + 2, n - r - 3), y = TT.util.randInt(r + 2, n - r - 3);
        let ok = true;
        for (let yy = y - r; yy <= y + r && ok; yy++)
          for (let xx = x - r; xx <= x + r && ok; xx++) {
            const i = g.idx(xx, yy);
            if (g.owner[i] !== -1 || g.trail[i] !== -1) ok = false;
          }
        if (!ok) continue;
        for (const p of this.players) {
          if (p.alive && Math.hypot(p.x - x, p.y - y) < minDist) { ok = false; break; }
        }
        if (ok) return { x, y };
      }
    }
    return null;
  }

  spawn(p, cx, cy) {
    const g = this.grid, R2 = TT.CONFIG.START_RADIUS2;
    for (let y = cy - 3; y <= cy + 3; y++)
      for (let x = cx - 3; x <= cx + 3; x++)
        if (g.inBounds(x, y) && (x - cx) ** 2 + (y - cy) ** 2 <= R2) g.setOwner(g.idx(x, y), p.id);
    p.alive = true;
    p.trail = [];
    p.home = { x: cx, y: cy };
    p.place(cx, cy);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const d = dirs[TT.util.randInt(0, 3)];
    p.setDir(d[0], d[1]);
    p.flash = 1;
    if (p.ai) p.ai.reset();
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    this.time += this.over ? 0 : dt;
    for (const p of this.players) {
      if (!p.alive) {
        if (!p.isHuman) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            const s = this.findSpawnSpot();
            if (s) this.spawn(p, s.x, s.y); else p.respawnTimer = 2;
          }
        }
        continue;
      }
      if (p.isHuman) {
        const d = TT.input && TT.input.getDir();
        if (d) p.setDir(d.x, d.y);
      } else {
        p.ai.update(dt);
      }
      this.move(p, dt);
      if (p.alive) p.anim += dt;
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    }
    this.fx.update(dt);

    const h = this.human;
    if (h && h.alive && !this.over) {
      const pct = this.pct(h);
      if (pct > this.peak) this.peak = pct;
      const M = TT.CONFIG.MILESTONES;
      while (this.milestoneIdx < M.length && pct >= M[this.milestoneIdx]) {
        const m = M[this.milestoneIdx++];
        const coins = m * 2;
        this.coinsEarned += coins;
        this.emit({ type: 'milestone', pct: m, coins });
      }
      if (this.grid.counts[h.id] >= this.grid.size) this.finish(true);
    }
  }

  move(p, dt) {
    const sp = p.isHuman ? TT.CONFIG.PLAYER_SPEED : TT.CONFIG.BOT_SPEED;
    let nx = p.x + p.dx * sp * dt, ny = p.y + p.dy * sp * dt;
    const lo = 0.5, hi = this.n - 0.5;
    let hit = false;
    if (nx < lo) { nx = lo; hit = true; }
    if (nx > hi) { nx = hi; hit = true; }
    if (ny < lo) { ny = lo; hit = true; }
    if (ny > hi) { ny = hi; hit = true; }
    if (hit && p.ai) p.ai.onWall();

    const tx = Math.floor(nx), ty = Math.floor(ny);
    // Walk tile by tile (never diagonally) so trails are always 4-connected
    // and the flood fill can't leak through a corner.
    let guard = 0;
    while ((p.tx !== tx || p.ty !== ty) && guard++ < 8) {
      let sx = p.tx, sy = p.ty;
      const needX = sx !== tx, needY = sy !== ty;
      if (needX && (!needY || Math.abs(nx - (sx + 0.5)) >= Math.abs(ny - (sy + 0.5)))) sx += Math.sign(tx - sx);
      else sy += Math.sign(ty - sy);
      p.tx = sx; p.ty = sy;
      if (!this.enterTile(p, sx, sy)) return; // sent home / knocked out
    }
    p.x = nx; p.y = ny;
  }

  /** Returns false if the player was teleported or removed. */
  enterTile(p, x, y) {
    const g = this.grid, i = g.idx(x, y);
    const t = g.trail[i];
    if (t >= 0) {
      if (t === p.id) {
        // Re-entering one of the last two trail tiles is just a tight turn.
        if (p.trail.lastIndexOf(i) < p.trail.length - 2) { this.sendHome(p, 'self', null); return false; }
        return true;
      }
      const v = this.players[t];
      if (v && v.alive) this.sendHome(v, 'cut', p);
    }
    if (g.owner[i] === p.id) {
      if (p.trail.length) this.closeLoop(p);
    } else {
      p.trail.push(i);
      g.trail[i] = p.id;
    }
    return true;
  }

  closeLoop(p) {
    const g = this.grid, n = this.n;
    const { changed, prev } = g.claim(p.id, p.trail);
    p.trail = [];
    if (!changed.length) return;

    const mark = g.mark;
    mark.fill(0);
    for (const i of changed) mark[i] = 1;

    // Anyone standing inside, or whose trail got swallowed, goes home.
    for (const q of this.players) {
      if (q === p || !q.alive) continue;
      if (mark[g.idx(q.tx, q.ty)]) { this.sendHome(q, 'trapped', p); continue; }
      for (const c of q.trail) if (mark[c]) { this.sendHome(q, 'cut', p); break; }
    }
    // Anyone who lost their last tile is knocked out.
    const victims = new Set(prev.filter(v => v >= 0 && v !== p.id));
    for (const vid of victims) {
      const q = this.players[vid];
      if (q && q.alive && g.counts[vid] === 0) this.eliminate(q, p);
    }

    const gained = (changed.length * 100) / g.size;
    if (p.isHuman) {
      this.fx.text(p.x, p.y - 1.2, '+' + gained.toFixed(1) + '%');
      const step = Math.max(1, Math.floor(changed.length / 24));
      for (let k = 0; k < changed.length; k += step) {
        const c = changed[k];
        this.fx.burst((c % n) + 0.5, Math.floor(c / n) + 0.5, p.color, 2, 2.5);
      }
    }
    this.emit({ type: 'capture', who: p, tiles: changed.length, gained });
  }

  clearTrail(p) {
    this.grid.clearTrail(p.id, p.trail);
    p.trail = [];
  }

  sendHome(p, reason, by) {
    this.fx.burst(p.x, p.y, p.color, 16, 5);
    this.clearTrail(p);
    const g = this.grid;
    if (g.counts[p.id] <= 0) { this.eliminate(p, by); return; }
    let i = g.inBounds(p.home.x, p.home.y) ? g.idx(p.home.x, p.home.y) : -1;
    if (i < 0 || g.owner[i] !== p.id) i = g.nearestOwned(p.id, p.home.x, p.home.y);
    const hx = i % this.n, hy = Math.floor(i / this.n);
    p.home = { x: hx, y: hy };
    p.place(hx, hy);
    p.flash = 1.2;
    if (p.ai) p.ai.reset();
    this.emit({ type: 'home', who: p, reason, by });
  }

  eliminate(p, by) {
    if (!p.alive) return;
    this.clearTrail(p);
    // Any scraps of land left (e.g. self-inflicted) go neutral.
    if (this.grid.counts[p.id] > 0) {
      const own = this.grid.owner;
      for (let i = 0; i < own.length; i++) if (own[i] === p.id) this.grid.setOwner(i, -1);
    }
    p.alive = false;
    p.respawnTimer = TT.CONFIG.RESPAWN_DELAY;
    this.fx.burst(p.x, p.y, p.color, 40, 7);
    if (by && by === this.human && p !== this.human) {
      this.kos++;
      this.coinsEarned += TT.CONFIG.KO_COINS;
    }
    this.emit({ type: 'ko', who: p, by });
    if (p === this.human) this.finish(false);
  }

  finish(win) {
    if (this.over) return;
    this.over = true;
    if (win) this.peak = 100;
    this.result = { win, peak: this.peak, time: this.time, kos: this.kos, coins: this.coinsEarned };
    this.emit({ type: 'over', win });
  }
};
