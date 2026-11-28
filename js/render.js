var TT = globalThis.TT = globalThis.TT || {};

/**
 * Pseudo-3D canvas renderer: owned tiles are raised blocks, trails are flat,
 * the camera follows the player with a little look-ahead. Only the visible
 * part of the map is drawn each frame.
 */
TT.Renderer = class Renderer {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 0, y: 0 };
    this.fontFamily = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.c.width = Math.round(this.w * this.dpr);
    this.c.height = Math.round(this.h * this.dpr);
    this.T = Math.round(TT.util.clamp(Math.min(this.w, this.h) / 16, 22, 40));
  }

  focus(game) {
    const h = game.human;
    if (h && h.alive) return h;
    if (h && !game.attract) return null; // stay where the player died
    return game.players.find(p => p.alive) || null;
  }

  snap(game) {
    const f = this.focus(game), T = this.T;
    if (f) { this.cam.x = f.x * T; this.cam.y = f.y * T; }
    else { this.cam.x = this.cam.y = (game.n * T) / 2; }
  }

  draw(game, dt) {
    const ctx = this.ctx, T = this.T, E = Math.max(4, Math.round(T * 0.22)), n = game.n, g = game.grid;
    const f = this.focus(game);
    if (f) {
      const k = 1 - Math.exp(-dt * 5);
      this.cam.x += ((f.x + f.dx * 1.5) * T - this.cam.x) * k;
      this.cam.y += ((f.y + f.dy * 1.5) * T - this.cam.y) * k;
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#7dc95c';
    ctx.fillRect(0, 0, this.w, this.h);

    const ox = Math.round(this.w / 2 - this.cam.x), oy = Math.round(this.h * 0.52 - this.cam.y);
    ctx.translate(ox, oy);

    const W = n * T, R = Math.round(T * 0.6);
    // border wall
    ctx.fillStyle = '#5aa641';
    ctx.fillRect(-R, -R - E, W + 2 * R, W + 2 * R);
    ctx.fillStyle = '#3f7f2f';
    ctx.fillRect(-R, W + R - E, W + 2 * R, E + 2);

    const x0 = Math.max(0, Math.floor(-ox / T) - 1), x1 = Math.min(n - 1, Math.ceil((this.w - ox) / T) + 1);
    const y0 = Math.max(0, Math.floor(-oy / T) - 1), y1 = Math.min(n - 1, Math.ceil((this.h - oy) / T) + 2);
    if (x1 < x0 || y1 < y0) { this.drawFx(game, T, E); return; }

    // grass checkerboard
    ctx.fillStyle = '#9be36a';
    ctx.fillRect(x0 * T, y0 * T, (x1 - x0 + 1) * T, (y1 - y0 + 1) * T);
    ctx.fillStyle = '#8fd85f';
    for (let y = y0; y <= y1; y++)
      for (let x = x0 + ((x0 + y) & 1); x <= x1; x += 2) ctx.fillRect(x * T, y * T, T, T);

    // trails on open grass (flat, slightly lifted)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * n + x, t = g.trail[i];
        if (t < 0 || g.owner[i] >= 0) continue;
        ctx.fillStyle = game.players[t].trailColor;
        ctx.fillRect(x * T, y * T - 2, T, T);
      }
    }

    // owned blocks, back to front so lower rows cover the sides above them
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const o = g.owner[y * n + x];
        if (o < 0) continue;
        const p = game.players[o];
        ctx.fillStyle = p.sideColor;
        ctx.fillRect(x * T, y * T - E, T, T + E);
        ctx.fillStyle = p.color;
        ctx.fillRect(x * T, y * T - E, T - 1, T - 1);
      }
    }

    // trails crossing someone's land: drawn ON TOP of the blocks in a bright
    // light-yellow (white on very light land) with the runner's colour as a
    // border, gently pulsing, so they are always easy to spot.
    const pulse = 0.82 + 0.18 * Math.sin(performance.now() / 160);
    const bw = Math.max(2, Math.round(T * 0.1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * n + x, t = g.trail[i], o = g.owner[i];
        if (t < 0 || o < 0) continue;
        const runner = game.players[t], land = game.players[o];
        const tx = x * T, ty = y * T - E;
        ctx.fillStyle = land.lightLand ? '#ffffff' : '#fff3a6';
        ctx.fillRect(tx, ty, T - 1, T - 1);
        ctx.fillStyle = runner.id === o ? runner.sideColor : runner.color;
        ctx.globalAlpha = pulse;
        ctx.fillRect(tx, ty, T - 1, bw);
        ctx.fillRect(tx, ty + T - 1 - bw, T - 1, bw);
        ctx.fillRect(tx, ty, bw, T - 1);
        ctx.fillRect(tx + T - 1 - bw, ty, bw, T - 1);
        ctx.globalAlpha = 1;
      }
    }

    // players, sorted by depth
    const ps = game.players.filter(p => p.alive).sort((a, b) => a.y - b.y);
    for (const p of ps) this.drawPlayer(ctx, p, T, E, game);

    this.drawFx(game, T, E);
  }

  drawFx(game, T, E) {
    const ctx = this.ctx;
    for (const p of game.fx.parts) {
      const s = p.size * T;
      ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x * T - s / 2, p.y * T - E - p.z * T - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of game.fx.texts) {
      ctx.globalAlpha = Math.min(1, t.life / t.max * 2);
      ctx.font = `900 ${Math.round(T * 0.75)}px ${this.fontFamily}`;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(42,36,64,.9)';
      ctx.strokeText(t.str, t.x * T, t.y * T);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x * T, t.y * T);
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(ctx, p, T, E, game) {
    const g = game.grid;
    const lift = g.owner[g.idx(p.tx, p.ty)] >= 0 ? E : 0;
    const sx = p.x * T, sy = p.y * T - lift;
    const view = p.dy < -0.55 ? 'back' : 'front';
    const spr = TT.sprites.get(p.look, view, TT.sprites.frameAt(p.anim * 1.3));
    const h = T * 1.8, w = (spr.width / spr.height) * h;

    ctx.save();
    if (p.flash > 0 && Math.floor(p.flash * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy, T * 0.36, T * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(sx, sy);
    if (p.dx < -0.25) ctx.scale(-1, 1);            // face the way we run
    ctx.rotate(p.dx * (p.dx < -0.25 ? -0.08 : 0.08)); // slight lean
    ctx.drawImage(spr, -w / 2, -h + T * 0.06, w, h);
    ctx.restore();

    const label = p.name;
    ctx.font = `900 ${Math.round(T * 0.5)}px ${this.fontFamily}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(42,36,64,.85)';
    const ly = sy - h - T * 0.12;
    ctx.strokeText(label, sx, ly);
    ctx.fillStyle = p.isHuman ? '#ffd23a' : '#ffffff';
    ctx.fillText(label, sx, ly);
    if (p.isHuman) { // little arrow so you can always find yourself
      ctx.fillStyle = '#ffd23a';
      ctx.beginPath(); ctx.moveTo(sx - 5, ly + T * 0.3); ctx.lineTo(sx + 5, ly + T * 0.3); ctx.lineTo(sx, ly + T * 0.3 + 6); ctx.fill();
    }
  }
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
