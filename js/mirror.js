var TT = globalThis.TT = globalThis.TT || {};

/** Run-length encoding for map arrays: [value, count, value, count, ...] */
TT.rle = {
  encode(arr) {
    const out = [];
    for (let i = 0; i < arr.length;) {
      const v = arr[i];
      let j = i + 1;
      while (j < arr.length && arr[j] === v) j++;
      out.push(v, j - i);
      i = j;
    }
    return out;
  },
  decode(runs, size) {
    const a = new Int8Array(size).fill(-1);
    let k = 0;
    for (let r = 0; r + 1 < runs.length && k < size; r += 2) {
      const v = runs[r] | 0, n = Math.min(runs[r + 1] | 0, size - k);
      a.fill(v, k, k + n);
      k += n;
    }
    return a;
  },
};

TT.b64 = {
  fromI8(arr) {
    const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  },
  toI8(str) {
    const s = atob(str), u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return new Int8Array(u.buffer);
  },
};

/**
 * Client side of a multiplayer match: a read-only copy of the host's game.
 * It has the same shape the renderer and HUD expect (grid, players, fx,
 * human, pct(), timeLeft()...). Positions are smoothed and extrapolated
 * between the host's 20 updates per second.
 */
TT.MirrorGame = class MirrorGame {
  constructor(m) {
    this.isMirror = true;
    this.attract = false;
    this.n = m.n;
    this.grid = new TT.Grid(m.n);
    const size = m.n * m.n;
    const own = TT.rle.decode(m.owner, size), tr = TT.rle.decode(m.trail, size);
    for (let i = 0; i < own.length; i++) if (own[i] >= 0) this.grid.setOwner(i, own[i]);
    this.grid.trail.set(tr);
    this.players = [];
    this.fx = new TT.Effects();
    this.events = [];
    this.time = m.time;
    this.duration = m.duration;
    this.over = false;
    this.result = null;
    this.applyMeta(m.players);
    this.human = this.players[m.you];
    for (const a of m.state || []) this.applyPlayer(a, true);
  }

  get kos() { return this.human ? this.human.kos : 0; }

  applyMeta(list) {
    for (const d of list) {
      let p = this.players[d.id];
      if (!p) {
        p = new TT.Player(d.id, d.name, d.color, d.isHuman);
        p.look = d.look;
        p.sx = 0; p.sy = 0; p.recv = performance.now(); p.trailLen = 0;
        this.players[d.id] = p;
      }
      p.gone = !!d.gone;
      if (p.gone) p.alive = false;
    }
  }

  applyPlayer(a, snap) {
    const p = this.players[a[0]];
    if (!p) return;
    const wasAlive = p.alive;
    p.alive = !!a[5] && !p.gone;
    p.sx = a[1] / 100; p.sy = a[2] / 100;
    if (p !== this.human || !p.localDir) { p.dx = a[3] / 1000; p.dy = a[4] / 1000; }
    if (a[6]) p.flash = Math.max(p.flash, 0.4);
    p.respawnTimer = a[7] / 10;
    p.trailLen = a[8];
    p.kos = a[9];
    p.recv = performance.now();
    if (snap || (!wasAlive && p.alive) || Math.hypot(p.sx - p.x, p.sy - p.y) > 2.5) { p.x = p.sx; p.y = p.sy; }
    p.tx = Math.floor(p.x); p.ty = Math.floor(p.y);
  }

  applyState(m) {
    this.time = m.time;
    for (const a of m.p) this.applyPlayer(a, false);
    const g = m.g, grid = this.grid;
    for (let k = 0; k < g.length; k += 3) {
      const i = g[k];
      grid.setOwner(i, g[k + 1]);
      grid.trail[i] = g[k + 2];
    }
    if (m.ev) this.ingest(m.ev);
  }

  ingest(evs) {
    const P = id => (id === null || id === undefined ? null : this.players[id] || null);
    for (const e of evs) {
      const ev = Object.assign({}, e, { who: P(e.who), by: P(e.by) });
      const w = ev.who;
      if (w && (ev.type === 'home' || ev.type === 'ko')) this.fx.burst(w.x, w.y, w.color, ev.type === 'ko' ? 40 : 16, ev.type === 'ko' ? 7 : 5);
      if (w && ev.type === 'capture' && w === this.human) this.fx.text(w.x, w.y - 1.6, '+' + (+ev.gained).toFixed(1) + '%');
      this.events.push(ev);
    }
  }

  /** Client-side prediction for our own runner: turn instantly on input. */
  steerLocal(d) {
    const h = this.human;
    if (!h || !d) return;
    const l = Math.hypot(d.x, d.y);
    if (l < 1e-4) return;
    h.dx = d.x / l; h.dy = d.y / l; h.localDir = true;
  }

  update(dt) {
    const now = performance.now(), C = TT.CONFIG;
    for (const p of this.players) {
      if (!p || !p.alive) continue;
      const age = Math.min(0.3, (now - p.recv) / 1000);
      const sp = p.isHuman ? C.PLAYER_SPEED : C.BOT_SPEED;
      const px = p.sx + p.dx * sp * age, py = p.sy + p.dy * sp * age;
      const k = Math.min(1, dt * 12);
      p.x += (px - p.x) * k; p.y += (py - p.y) * k;
      p.tx = Math.max(0, Math.min(this.n - 1, Math.floor(p.x)));
      p.ty = Math.max(0, Math.min(this.n - 1, Math.floor(p.y)));
      p.anim += dt;
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    }
    this.fx.update(dt);
  }

  pct(p) { return (this.grid.counts[p.id] * 100) / this.grid.size; }
  timeLeft() { return Math.max(0, this.duration - this.time); }
  drainEvents() { const e = this.events; this.events = []; return e; }
};
