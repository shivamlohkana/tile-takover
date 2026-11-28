var TT = globalThis.TT = globalThis.TT || {};

(function () {
  const canvas = document.getElementById('game');
  const renderer = new TT.Renderer(canvas);

  TT.skinColor = () => (TT.CONFIG.SKINS.find(s => s.id === TT.store.data.skin) || TT.CONFIG.SKINS[0]).color;
  TT.audio.enabled = TT.store.data.sound;

  const app = {
    game: null,
    mode: 'menu', // menu | lobby | play | over
    paused: false,
    overTimer: 0,
    mp: null,           // TT.Multiplayer while in a room
    pendingRoom: null,  // room code from a ?room= link

    hasProfile() { const d = TT.store.data; return !!(d.name && d.gender); },

    /** Solo match against bots. */
    start() {
      if (!this.hasProfile()) { ui.showProfile(true); return; }
      if (this.mp) this.mp.close();
      const d = TT.store.data;
      this.beginMatch(new TT.Game({ humanColor: TT.skinColor(), profile: { name: d.name, gender: d.gender }, difficulty: d.difficulty }));
    },

    /** Start showing a match (solo game, host game, or a client mirror). */
    /** Every match and every return to the menu starts from a clean input state. */
    resetPause() {
      this.paused = false;
      this.overlay = false;   // "pause menu is open" - was left on after Quit, which blocked all controls
      ui.hide('pause');
    },

    beginMatch(game) {
      TT.store.bumpStreak();
      this.game = game;
      this.mode = 'play';
      this.resetPause();
      this.overTimer = 0;
      TT.input.reset();
      TT.input.setEnabled(true);
      renderer.snap(game);
      ui.showGame();
    },

    toMenu() {
      if (this.mp) this.mp.close();
      this.game = new TT.Game({ attract: true }); // bots play in the background
      this.mode = 'menu';
      this.resetPause();
      TT.input.setEnabled(false);
      renderer.snap(this.game);
      ui.showMenu();
    },

    openMP(code) {
      if (!this.hasProfile()) { this.pendingRoom = code || null; ui.showProfile(true); return; }
      ui.showMP('');
      if (code) { document.getElementById('codeInput').value = code; this.joinRoom(code); }
    },

    createRoom() {
      if (this.mp) this.mp.close();
      this.mp = new TT.Multiplayer(this, ui);
      this.mp.create();
    },

    joinRoom(code) {
      if (this.mp) this.mp.close();
      this.mp = new TT.Multiplayer(this, ui);
      if (!this.mp.join(code)) this.mp = null;
    },

    pause(on) {
      if (this.mode !== 'play' || !!(this.paused || this.overlay) === on) return;
      document.getElementById('pauseNote').classList.toggle('hidden', !this.mp);
      // In multiplayer the match can't stop for everyone: only the overlay shows.
      this.paused = this.mp ? false : on;
      this.overlay = on;
      TT.input.setEnabled(!on);
      if (on) ui.show('pause'); else ui.hide('pause');
    },
  };

  const ui = new TT.UI(app);
  TT.app = app;
  TT.ui = ui;
  TT.input.init(canvas);
  app.toMenu();

  const roomParam = TT.net.cleanCode(new URLSearchParams(location.search).get('room'));
  if (!app.hasProfile()) { if (roomParam) app.pendingRoom = roomParam; ui.showProfile(true); } // first visit
  else if (roomParam) app.openMP(roomParam);

  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if ((e.code === 'Space' || e.code === 'Escape' || e.code === 'KeyP') && app.mode === 'play') {
      e.preventDefault();                      // stop Space from also "clicking" a focused button
      if (e.repeat) return;                    // holding Space shouldn't flicker
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      app.pause(!(app.paused || app.overlay));
      return;
    }
    if ((e.code === 'Enter' || e.code === 'Space') && app.mode === 'menu' && ui.isOpen('menu')) {
      e.preventDefault();
      TT.audio.init();
      app.start();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !app.mp) app.pause(true); });
  addEventListener('beforeunload', () => { if (app.mp) app.mp.close(); });

  function finishRun(g) {
    const r = g.result, d = TT.store.data;
    if (!r) return;
    const newBest = r.peak > d.best + 1e-9;
    d.coins += r.coins;
    TT.store.addRecord({ pct: +r.peak.toFixed(1), rank: r.rank, time: Math.round(r.time), kos: r.kos, date: Date.now(), mp: !!app.mp, diff: app.mp ? 'medium' : d.difficulty });
    ui.showOver(r, newBest);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const g = app.game;
    if (g) {
      if (g.isMirror) {
        if (app.mp) app.mp.clientTick();
        g.update(dt);
      } else {
        if (g.human && app.mode === 'play' && !app.overlay) g.human.wantDir = TT.input.getDir();
        if (!app.paused) g.update(dt);
      }
      const events = g.drainEvents();
      for (const ev of events) ui.handle(g, ev);
      if (app.mp && app.mp.role === 'host') app.mp.hostTick(dt, events);
      if (app.mode === 'play') {
        ui.update(g, dt);
        if (g.over) {
          app.overTimer += dt;
          if (app.overTimer > 2.2) {
            app.mode = 'over';
            app.overlay = false;
            TT.input.setEnabled(false);
            finishRun(g);
          }
        }
      }
      renderer.draw(g, app.paused ? 0 : dt);
    }
    ui.tick(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Offline support when served over http(s) (service workers don't run from file://).
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
