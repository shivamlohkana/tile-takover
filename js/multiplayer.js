var TT = globalThis.TT = globalThis.TT || {};

/**
 * Multiplayer rooms.
 *  - The HOST runs the real game (TT.Game) in their browser, with bots filling
 *    empty slots. It sends a snapshot on join, then 20 updates/second
 *    (player positions + only the map tiles that changed + events).
 *  - CLIENTS show a TT.MirrorGame and send only their steering direction.
 * Players can join in the middle of a match.
 */
TT.Multiplayer = class Multiplayer {
  constructor(app, ui) {
    this.app = app;
    this.ui = ui;
    this.role = null;          // 'host' | 'client'
    this.code = '';
    this.clients = new Map();  // host: conn -> { conn, profile, pid }
    this.handle = null;
    this.conn = null;          // client: connection to host
    this.sendT = 0;
    this.evq = [];
    this.resultsSent = false;
    this.lastIn = { x: 0, y: 0, t: 0 };
    this.closed = false;
    this.lastSeen = performance.now();
    // Heartbeat: WebRTC often never reports a closed tab, so everyone pings
    // once a second and anyone silent for 6 s is treated as gone.
    this.beat = setInterval(() => this.heartbeat(), 1000);
  }

  static get TIMEOUT() { return 6000; }

  heartbeat() {
    if (this.closed) return;
    const now = performance.now();
    if (this.role === 'host') {
      this.broadcast({ t: 'ping' });
      for (const c of [...this.clients.values()]) {
        if (now - c.lastSeen > Multiplayer.TIMEOUT) { try { c.conn.close(); } catch (e) { /* ignore */ } this.onClientClose(c.conn); }
      }
    } else if (this.role === 'client' && this.conn) {
      try { if (this.conn.open) this.conn.send({ t: 'ping' }); } catch (e) { /* ignore */ }
      if (now - this.lastSeen > Multiplayer.TIMEOUT) this.hostGone();
    }
  }

  static get MAX_HUMANS() { return 12; }

  myProfile() {
    const d = TT.store.data;
    return { name: d.name || 'Player', gender: d.gender || 'boy', color: TT.skinColor() };
  }

  sanitize(p) {
    p = p && typeof p === 'object' ? p : {};
    const colors = TT.CONFIG.SKINS.map(s => s.color);
    return {
      name: String(p.name || 'Player').replace(/[<>]/g, '').trim().slice(0, 12) || 'Player',
      gender: p.gender === 'girl' ? 'girl' : 'boy',
      color: colors.includes(p.color) ? p.color : colors[0],
    };
  }

  // ======================================================================= HOST
  create() {
    this.role = 'host';
    this.ui.mpStatus('Creating room…');
    this.handle = TT.net.host({
      onOpen: code => {
        if (this.closed) return;
        this.code = code;
        this.app.mode = 'lobby';
        this.ui.showLobby(this.lobbyInfo(), true);
      },
      onConn: conn => this.onConn(conn),
      onError: e => this.fail(e),
    });
  }

  lobbyInfo() {
    const me = this.myProfile();
    return {
      code: this.code,
      difficulty: TT.CONFIG.DIFFICULTY[TT.CONFIG.MULTIPLAYER_DIFFICULTY].label,
      players: this.dedupeColors([{ name: me.name, gender: me.gender, color: me.color, host: true }]
        .concat([...this.clients.values()].map(c => ({ name: c.profile.name, gender: c.profile.gender, color: c.profile.color })))),
    };
  }

  /** Same rule the game uses: a colour already taken gets swapped for a free one. */
  dedupeColors(list) {
    const used = new Set();
    for (const p of list) {
      if (used.has(p.color)) p.color = TT.CONFIG.PALETTE.find(c => !used.has(c)) || p.color;
      used.add(p.color);
    }
    return list;
  }

  lobbyMsg() { return Object.assign({ t: 'lobby' }, this.lobbyInfo()); }

  broadcastLobby() {
    this.broadcast(this.lobbyMsg());
    if (this.app.mode === 'lobby') this.ui.showLobby(this.lobbyInfo(), true);
  }

  broadcast(m) {
    for (const c of this.clients.values()) {
      try { TT.net.send(c.conn, m); } catch (e) { /* ignore */ }
    }
  }

  onConn(conn) {
    conn.on('data', TT.net.receiver(m => this.onClientMsg(conn, m)));
    const drop = () => this.onClientClose(conn);
    conn.on('close', drop);
    conn.on('error', drop);
  }

  onClientMsg(conn, m) {
    if (!m || typeof m !== 'object') return;
    const known = this.clients.get(conn);
    if (known) known.lastSeen = performance.now();
    if (m.t === 'ping') return;
    const g = this.app.game;
    if (m.t === 'hello') {
      if (this.clients.has(conn)) return;
      if (this.clients.size + 1 >= Multiplayer.MAX_HUMANS) {
        conn.send({ t: 'full' });
        setTimeout(() => conn.close(), 500);
        return;
      }
      const c = { conn, profile: this.sanitize(m.profile), pid: -1, lastSeen: performance.now() };
      this.clients.set(conn, c);
      if (this.app.mode === 'play' && g && !g.over && !g.isMirror) {
        const p = g.addHuman(c.profile, c.profile.color);   // join mid-match
        if (!p) { conn.send({ t: 'full' }); return; }
        c.pid = p.id;
        this.sendStart(c);
        this.broadcast({ t: 'meta', players: this.meta() });
      } else if (this.app.mode === 'lobby') {
        this.broadcastLobby();
      } else {
        conn.send(this.lobbyMsg()); // host is on the results screen: wait for next match
      }
    } else if (m.t === 'in') {
      const c = this.clients.get(conn);
      const x = +m.x, y = +m.y;
      if (c && c.pid >= 0 && g && !g.isMirror && isFinite(x) && isFinite(y)) {
        const p = g.players[c.pid];
        if (p) p.wantDir = { x, y };
      }
    }
  }

  onClientClose(conn) {
    const c = this.clients.get(conn);
    if (!c) return;
    this.clients.delete(conn);
    const g = this.app.game;
    if (c.pid >= 0 && g && !g.isMirror && g.players[c.pid]) {
      g.removePlayer(g.players[c.pid]);
      this.broadcast({ t: 'meta', players: this.meta() });
    }
    if (this.app.mode === 'lobby') this.broadcastLobby();
  }

  meta() {
    return this.app.game.players.map(p => ({ id: p.id, name: p.name, color: p.color, look: p.look, isHuman: p.isHuman, gone: p.gone }));
  }

  playerTuples() {
    return this.app.game.players.map(p => [
      p.id, Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.dx * 1000), Math.round(p.dy * 1000),
      p.alive ? 1 : 0, p.flash > 0 ? 1 : 0, Math.max(0, Math.round(p.respawnTimer * 10)), p.trail.length, p.kos,
    ]);
  }

  /** Host pressed START (or PLAY AGAIN). */
  start() {
    if (this.role !== 'host') return;
    const me = this.myProfile();
    const list = [...this.clients.values()];
    const humans = [{ profile: me, color: me.color }].concat(list.map(c => ({ profile: c.profile, color: c.profile.color })));
    const botCount = Math.max(3, 11 - humans.length);
    const game = new TT.Game({ humans, botCount, difficulty: TT.CONFIG.MULTIPLAYER_DIFFICULTY });
    list.forEach((c, k) => { c.pid = k + 1; });
    this.lastOwner = Int8Array.from(game.grid.owner);
    this.lastTrail = Int8Array.from(game.grid.trail);
    this.evq = [];
    this.resultsSent = false;
    this.sendT = 0;
    this.app.beginMatch(game);
    for (const c of list) this.sendStart(c);
  }

  sendStart(c) {
    const g = this.app.game;
    try {
      TT.net.send(c.conn, {
        t: 'start', you: c.pid, n: g.n,
        owner: TT.rle.encode(g.grid.owner), trail: TT.rle.encode(g.grid.trail),
        players: this.meta(), state: this.playerTuples(), time: g.time, botSpeed: g.diff.speed,
      });
    } catch (e) { /* ignore */ }
  }

  serEvent(e) {
    return {
      type: e.type, who: e.who ? e.who.id : null, by: e.by ? e.by.id : null,
      reason: e.reason, pct: e.pct, coins: e.coins, secs: e.secs, gained: e.gained,
    };
  }

  /** Called every frame on the host after the game updated. */
  hostTick(dt, events) {
    const g = this.app.game;
    if (this.role !== 'host' || !g || g.isMirror || !this.lastOwner) return;
    for (const e of events) if (e.type !== 'over') this.evq.push(this.serEvent(e));
    this.sendT += dt;
    if (this.sendT < 0.05) return;
    this.sendT = 0;

    const own = g.grid.owner, tr = g.grid.trail, lo = this.lastOwner, lt = this.lastTrail, diff = [];
    for (let i = 0; i < own.length; i++) {
      if (own[i] !== lo[i] || tr[i] !== lt[i]) { diff.push(i, own[i], tr[i]); lo[i] = own[i]; lt[i] = tr[i]; }
    }
    if (this.clients.size) this.broadcast({ t: 's', time: g.time, p: this.playerTuples(), g: diff, ev: this.evq });
    this.evq = [];

    if (g.over && !this.resultsSent) {
      this.resultsSent = true;
      for (const c of this.clients.values()) {
        const p = g.players[c.pid];
        if (p && p.result) { try { TT.net.send(c.conn, { t: 'result', r: p.result }); } catch (e) { /* ignore */ } }
      }
    }
  }

  // ===================================================================== CLIENT
  join(code) {
    code = TT.net.cleanCode(code);
    if (code.length !== 5) { this.ui.mpStatus('Enter the 5-character room code', true); return false; }
    this.role = 'client';
    this.code = code;
    this.ui.mpStatus(`Connecting to room ${code}…`);
    this.handle = TT.net.join(code, {
      onOpen: conn => {
        if (this.closed) return;
        this.conn = conn;
        this.lastSeen = performance.now();
        conn.on('data', TT.net.receiver(m => this.onHostMsg(m)));
        const gone = () => this.hostGone();
        conn.on('close', gone);
        conn.on('error', gone);
        conn.send({ t: 'hello', profile: this.myProfile() });
        this.ui.mpStatus('Connected! Joining…');
      },
      onError: e => this.fail(e),
    });
    return true;
  }

  onHostMsg(m) {
    if (!m || typeof m !== 'object' || this.closed) return;
    this.lastSeen = performance.now();
    if (m.t === 'ping') return;
    const app = this.app, g = app.game;
    switch (m.t) {
      case 'lobby':
        if (app.mode === 'play' && g && g.isMirror && !g.over) return;
        app.mode = 'lobby';
        this.ui.showLobby(m, false);
        break;
      case 'start':
        this.lastIn = { x: 0, y: 0, t: 0 };
        app.beginMatch(new TT.MirrorGame(m));
        break;
      case 's':
        if (g && g.isMirror) g.applyState(m);
        break;
      case 'meta':
        if (g && g.isMirror) g.applyMeta(m.players);
        break;
      case 'result':
        if (g && g.isMirror && !g.over) {
          g.result = m.r;
          g.over = true;
          g.events.push({ type: 'over', rank: m.r.rank, winnerName: m.r.winner });
        }
        break;
      case 'full':
        this.fail({ type: 'full' });
        break;
    }
  }

  /** Called every frame on a client: send our steering to the host. */
  clientTick() {
    const g = this.app.game;
    if (this.role !== 'client' || !g || !g.isMirror || this.app.mode !== 'play' || g.over) return;
    const d = TT.input.getDir();
    if (!d) return;
    g.steerLocal(d);
    const l = Math.hypot(d.x, d.y) || 1;
    const x = +(d.x / l).toFixed(3), y = +(d.y / l).toFixed(3), now = performance.now();
    if (x !== this.lastIn.x || y !== this.lastIn.y || now - this.lastIn.t > 400) {
      if (Math.abs(x - this.lastIn.x) + Math.abs(y - this.lastIn.y) < 0.02 && now - this.lastIn.t < 60) return;
      try { if (this.conn && this.conn.open) this.conn.send({ t: 'in', x, y }); } catch (e) { /* ignore */ }
      this.lastIn = { x, y, t: now };
    }
  }

  hostGone() {
    if (this.closed) return;
    this.close();
    this.app.toMenu();
    this.ui.showMP('The host closed the room.', true);
  }

  // ===================================================================== both
  fail(e) {
    if (this.closed) return;
    const msg = e && e.type === 'full' ? 'That room is full.' : TT.net.explain(e);
    const inMatch = this.app.mode === 'play' || this.app.mode === 'over' || this.app.mode === 'lobby';
    this.close();
    if (inMatch) this.app.toMenu();
    this.ui.showMP(msg, true);
  }

  leave() {
    this.close();
    this.app.toMenu();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.beat);
    try { if (this.handle) this.handle.destroy(); } catch (e) { /* ignore */ }
    this.handle = null;
    this.conn = null;
    this.clients.clear();
    if (this.app.mp === this) this.app.mp = null;
  }
};
