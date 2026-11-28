var TT = globalThis.TT = globalThis.TT || {};

/**
 * Game rules. Pure logic (no DOM): movement, trails, capture, cutting,
 * trapping, knock-outs, respawns and milestones.
 * There is no timer: the match ends when one player owns 100% of the map.
 * Knocked-out players respawn, but only on free land (never stealing it),
 * so 100% is always reachable.
 */
TT.Game = class Game {
  /**
   * humans: [{ profile: {name, gender}, color }] - first one is the local player.
   * (Single-player can still pass humanColor + profile.)
   */
  constructor({ humanColor = TT.CONFIG.SKINS[0].color, profile = { name: 'You', gender: 'boy' }, humans = null,
    botCount = null, difficulty = 'medium', attract = false } = {}) {
    const C = TT.CONFIG;
    this.difficulty = C.DIFFICULTY[difficulty] ? difficulty : 'medium';
    this.diff = C.DIFFICULTY[this.difficulty];
    if (botCount === null) botCount = this.diff.botCount;
    this.n = C.GRID;
    this.grid = new TT.Grid(this.n);
    this.fx = new TT.Effects();
    this.players = [];
    this.events = [];
    this.time = 0;
    this.winner = null;
    this.over = false;
    this.result = null;
    this.attract = attract;

    if (!humans) humans = attract ? [] : [{ profile, color: humanColor }];
    this.human = null;
    for (const h of humans) {
      const p = this.makeHuman(h.profile, h.color);
      if (!this.human) this.human = p;
    }
    const taken = new Set(this.players.map(p => p.color));
    const colors = TT.util.shuffle(C.PALETTE.filter(c => !taken.has(c)));
    let id = this.players.length;
    const boys = TT.util.shuffle(C.BOY_NAMES.slice()), girls = TT.util.shuffle(C.GIRL_NAMES.slice());
    const types = ['hunter', 'raider', 'builder', 'balanced', 'hunter', 'raider', 'balanced', 'hunter', 'builder', 'raider'];
    for (let k = 0; k < botCount; k++) {
      const gender = k % 2 ? 'girl' : 'boy';
      const name = (gender === 'girl' ? girls : boys).pop() || 'Bot' + k;
      const b = new TT.Player(id++, name, colors.length ? colors[k % colors.length] : C.PALETTE[k % C.PALETTE.length], false);
      b.look = TT.looks.bot(gender, b.color);
      b.ai = new TT.BotAI(b, this, types[k % types.length]);
      this.players.push(b);
    }
    for (const p of this.players) {
      const s = this.findSpawnSpot();
      if (s) this.spawn(p, s.x, s.y);
    }
  }

  /** Create a human player with a colour nobody else is using. */
  makeHuman(profile, color) {
    const C = TT.CONFIG;
    const used = new Set(this.players.filter(p => !p.gone).map(p => p.color));
    if (!color || used.has(color)) color = C.PALETTE.find(c => !used.has(c)) || C.PALETTE[this.players.length % C.PALETTE.length];
    const p = new TT.Player(this.players.length, (profile && profile.name) || 'Player', color, true);
    p.look = TT.looks.human(profile && profile.gender);
    this.players.push(p);
    return p;
  }

  /** Multiplayer: someone joined in the middle of a match. */
  addHuman(profile, color) {
    if (this.players.length >= 30) return null;
    const p = this.makeHuman(profile, color);
    const s = this.findSpawnSpot();
    if (s) this.spawn(p, s.x, s.y); else p.respawnTimer = 0;
    this.emit({ type: 'join', who: p });
    return p;
  }

  /** Multiplayer: someone left. Their land becomes free. */
  removePlayer(p) {
    if (!p || p.gone) return;
    p.gone = true;
    if (p.alive) {
      this.clearTrail(p);
      const own = this.grid.owner;
      for (let i = 0; i < own.length; i++) if (own[i] === p.id) this.grid.setOwner(i, -1);
      p.alive = false;
    }
    this.emit({ type: 'leave', who: p });
  }

  get kos() { return this.human ? this.human.kos : 0; }
  get deaths() { return this.human ? this.human.deaths : 0; }
  get peak() { return this.human ? this.human.peak : 0; }

  emit(ev) { this.events.push(ev); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  pct(p) { return (this.grid.counts[p.id] * 100) / this.grid.size; }

  // ---------------------------------------------------------------- spawning
  /** Free 5x5 area (no land, no trails) away from other players, or null. */
  findSpawnSpot() {
    const n = this.n, g = this.grid, r = 2;
    for (const minDist of [12, 6, 3]) {
      for (let t = 0; t < 250; t++) {
        const x = TT.util.randInt(r + 2, n - r - 3), y = TT.util.randInt(r + 2, n - r - 3);
        let ok = true;
        for (let yy = y - r; yy <= y + r && ok; yy++)
          for (let xx = x - r; xx <= x + r && ok; xx++) {
            const i = g.idx(xx, yy);
            if (g.trail[i] !== -1 || g.owner[i] !== -1) ok = false;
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
    const g = this.grid, R2 = TT.CONFIG.START_RADIUS2, losers = new Set();
    for (let y = cy - 3; y <= cy + 3; y++)
      for (let x = cx - 3; x <= cx + 3; x++)
        if (g.inBounds(x, y) && (x - cx) ** 2 + (y - cy) ** 2 <= R2) {
          const i = g.idx(x, y);
          if (g.owner[i] >= 0 && g.owner[i] !== p.id) losers.add(g.owner[i]);
          g.setOwner(i, p.id);
        }
    p.alive = true;
    p.trail = [];
    p.home = { x: cx, y: cy };
    p.place(cx, cy);
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const d = dirs[TT.util.randInt(0, 3)];
    p.setDir(d[0], d[1]);
    p.flash = 1.5;
    if (p.ai) p.ai.reset();
    for (const id of losers) {
      const q = this.players[id];
      if (q && q.alive && g.counts[id] === 0) this.eliminate(q, null);
    }
    if (p.isHuman) this.emit({ type: 'respawn', who: p });
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (!this.over) this.time += dt;
    for (const p of this.players) {
      if (p.gone) continue;
      if (!p.alive) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0 && !this.over) {
          const s = this.findSpawnSpot();
          if (s) this.spawn(p, s.x, s.y); else p.respawnTimer = 0.5; // waiting for free land
        }
        continue;
      }
      if (p.isHuman) {
        if (this.over) continue; // freeze the player when the whistle blows
        if (p.wantDir) p.setDir(p.wantDir.x, p.wantDir.y);
      } else {
        p.ai.update(dt);
      }
      this.move(p, dt);
      if (p.alive) p.anim += dt;
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    }
    this.fx.update(dt);

    if (!this.over) {
      const M = TT.CONFIG.MILESTONES;
      for (const h of this.players) {
        if (!h.isHuman || !h.alive) continue;
        const pct = this.pct(h);
        if (pct > h.peak) h.peak = pct;
        while (h.milestoneIdx < M.length && pct >= M[h.milestoneIdx]) {
          const m = M[h.milestoneIdx++];
          const coins = m * 2;
          h.coins += coins;
          this.emit({ type: 'milestone', who: h, pct: m, coins });
        }
      }
      // Victory: someone owns the whole map.
      if (!this.attract) {
        for (const p of this.players) {
          if (p.alive && this.grid.counts[p.id] >= this.grid.size) { this.finish(p); break; }
        }
      }
    }
  }

  move(p, dt) {
    const sp = p.isHuman ? TT.CONFIG.PLAYER_SPEED : this.diff.speed;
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
      this.fx.text(p.x, p.y - 1.6, '+' + gained.toFixed(1) + '%');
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
    // Back to the closest tile of your own land from where you got hit,
    // not all the way to the original spawn point.
    const i = g.nearestOwned(p.id, p.tx, p.ty);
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
    if (this.grid.counts[p.id] > 0) {
      const own = this.grid.owner;
      for (let i = 0; i < own.length; i++) if (own[i] === p.id) this.grid.setOwner(i, -1);
    }
    p.alive = false;
    this.fx.burst(p.x, p.y, p.color, 40, 7);
    if (p.isHuman) {
      p.deaths++;
      p.respawnTimer = TT.CONFIG.HUMAN_RESPAWN;
    } else {
      p.respawnTimer = TT.CONFIG.RESPAWN_DELAY;
    }
    if (by && by.isHuman && by !== p) {
      by.kos++;
      by.coins += TT.CONFIG.KO_COINS;
    }
    if (by && by.ai) by.ai.kos = (by.ai.kos || 0) + 1;
    this.emit({ type: 'ko', who: p, by });
  }

  standings() {
    return this.players
      .filter(p => !p.gone)
      .map(p => ({ id: p.id, name: p.name, color: p.color, isHuman: p.isHuman, pct: p.alive ? this.pct(p) : 0 }))
      .sort((a, b) => b.pct - a.pct);
  }

  resultFor(p, st = this.standings()) {
    const rank = st.findIndex(s => s.id === p.id) + 1;
    const rankCoins = TT.CONFIG.RANK_COINS[rank - 1] || 0;
    return {
      rank, total: st.length, rankCoins,
      finalPct: p.alive ? this.pct(p) : 0,
      peak: p.peak, time: this.time, kos: p.kos, deaths: p.deaths,
      coins: p.coins + rankCoins, standings: st,
    };
  }

  finish(winner = null) {
    if (this.over) return;
    this.over = true;
    this.winner = winner;
    if (winner && winner.isHuman) winner.peak = 100;
    const st = this.standings();
    for (const p of this.players) if (p.isHuman && !p.gone) p.result = this.resultFor(p, st);
    for (const p of this.players) if (p.alive) this.clearTrail(p);
    this.result = this.human ? this.human.result : null;
    if (this.result && winner) this.result.winner = winner.name;
    for (const p of this.players) if (p.result && winner) p.result.winner = winner.name;
    this.emit({ type: 'over', rank: this.result ? this.result.rank : 0, who: winner });
  }
};
