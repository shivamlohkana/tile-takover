var TT = globalThis.TT = globalThis.TT || {};

(function () {
  const canvas = document.getElementById('game');
  const renderer = new TT.Renderer(canvas);

  TT.skinColor = () => (TT.CONFIG.SKINS.find(s => s.id === TT.store.data.skin) || TT.CONFIG.SKINS[0]).color;
  TT.audio.enabled = TT.store.data.sound;

  const app = {
    game: null,
    mode: 'menu', // menu | play | over
    paused: false,
    overTimer: 0,

    start() {
      TT.store.bumpStreak();
      this.game = new TT.Game({ humanColor: TT.skinColor() });
      this.mode = 'play';
      this.paused = false;
      this.overTimer = 0;
      TT.input.reset();
      TT.input.setEnabled(true);
      renderer.snap(this.game);
      ui.showGame();
    },

    toMenu() {
      this.game = new TT.Game({ attract: true }); // bots play in the background
      this.mode = 'menu';
      this.paused = false;
      TT.input.setEnabled(false);
      renderer.snap(this.game);
      ui.showMenu();
    },

    pause(on) {
      if (this.mode !== 'play' || this.paused === on) return;
      this.paused = on;
      TT.input.setEnabled(!on);
      if (on) ui.show('pause'); else ui.hide('pause');
    },
  };

  const ui = new TT.UI(app);
  TT.app = app;
  TT.input.init(canvas);
  app.toMenu();

  addEventListener('keydown', e => {
    if ((e.code === 'Escape' || e.code === 'KeyP') && app.mode === 'play') { app.pause(!app.paused); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && (app.mode === 'menu' || app.mode === 'over') && !ui.isOpen('skins') && !ui.isOpen('records')) {
      e.preventDefault();
      TT.audio.init();
      app.start();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.pause(true); });

  function finishRun(g) {
    const r = g.result, d = TT.store.data;
    const newBest = r.peak > d.best + 1e-9;
    d.coins += r.coins;
    TT.store.addRecord({ pct: +r.peak.toFixed(1), time: Math.round(r.time), kos: r.kos, win: r.win, date: Date.now() });
    ui.showOver(r, newBest);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const g = app.game;
    if (g) {
      if (!app.paused) g.update(dt);
      for (const ev of g.drainEvents()) ui.handle(g, ev);
      if (app.mode === 'play') {
        ui.update(g, dt);
        if (g.over) {
          app.overTimer += dt;
          if (app.overTimer > 1.6) {
            app.mode = 'over';
            TT.input.setEnabled(false);
            finishRun(g);
          }
        }
      }
      renderer.draw(g, app.paused ? 0 : dt);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Offline support when served over http(s) (service workers don't run from file://).
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
