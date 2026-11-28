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

    // trails (flat, slightly lifted)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const t = g.trail[y * n + x];
        if (t < 0) continue;
        const p = game.players[t];
        ctx.fillStyle = p.trailColor;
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
    const s = T * 1.35;
    const run = Math.sin(p.anim * 14);

    ctx.save();
    if (p.flash > 0 && Math.floor(p.flash * 12) % 2 === 0) ctx.globalAlpha = 0.45;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy, s * 0.3, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();

    // legs
    const lw = s * 0.12, lh = s * 0.32;
    ctx.fillStyle = '#262838';
    ctx.fillRect(sx - s * 0.15 + run * s * 0.05, sy - lh, lw, lh - Math.max(0, run) * s * 0.07);
    ctx.fillRect(sx + s * 0.03 - run * s * 0.05, sy - lh, lw, lh - Math.max(0, -run) * s * 0.07);

    // body
    const bob = Math.abs(run) * s * 0.03;
    const by = sy - lh - s * 0.36 - bob;
    ctx.fillStyle = p.sideColor;
    ctx.strokeStyle = 'rgba(42,36,64,.9)'; ctx.lineWidth = Math.max(1.5, s * 0.045);
    rr(ctx, sx - s * 0.23, by, s * 0.46, s * 0.42, s * 0.13); ctx.stroke(); ctx.fill();
    ctx.fillStyle = p.color;
    rr(ctx, sx - s * 0.23, by, s * 0.46, s * 0.36, s * 0.13); ctx.fill();
    // arms
    ctx.fillStyle = p.sideColor;
    ctx.beginPath(); ctx.arc(sx - s * 0.27, by + s * 0.18 - run * s * 0.05, s * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + s * 0.27, by + s * 0.18 + run * s * 0.05, s * 0.075, 0, Math.PI * 2); ctx.fill();

    // head
    const hy = by - s * 0.16, hr = s * 0.21;
    const fx = p.dx * s * 0.06, fy = Math.max(0, p.dy) * s * 0.03;
    if (p.isHuman) {
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath(); ctx.arc(sx, hy, hr, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
      ctx.fillStyle = '#1d1d26';
      ctx.beginPath(); ctx.arc(sx, hy - s * 0.02, hr * 1.04, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
      if (p.dy > -0.6) {
        ctx.fillStyle = '#1d1d26';
        ctx.fillRect(sx - s * 0.09 + fx, hy + s * 0.01 + fy, s * 0.05, s * 0.07);
        ctx.fillRect(sx + s * 0.04 + fx, hy + s * 0.01 + fy, s * 0.05, s * 0.07);
      }
    } else {
      ctx.fillStyle = p.headColor;
      ctx.beginPath(); ctx.arc(sx, hy, hr * 1.08, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
      // antenna
      ctx.strokeStyle = '#262838'; ctx.lineWidth = Math.max(1.5, s * 0.03);
      ctx.beginPath(); ctx.moveTo(sx, hy - hr); ctx.lineTo(sx + s * 0.05, hy - hr - s * 0.12); ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(sx + s * 0.05, hy - hr - s * 0.13, s * 0.045, 0, Math.PI * 2); ctx.fill();
      if (p.dy > -0.6) {
        ctx.fillStyle = '#22232f';
        rr(ctx, sx - s * 0.17 + fx, hy - s * 0.06 + fy, s * 0.34, s * 0.13, s * 0.06); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(sx - s * 0.1 + fx, hy - s * 0.03 + fy, s * 0.05, s * 0.05);
        ctx.fillRect(sx + s * 0.05 + fx, hy - s * 0.03 + fy, s * 0.05, s * 0.05);
      }
    }
    ctx.restore();

    // name label
    const label = p.isHuman ? 'You' : p.name;
    ctx.font = `900 ${Math.round(T * 0.52)}px ${this.fontFamily}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(42,36,64,.85)';
    ctx.strokeText(label, sx, hy - s * 0.42);
    ctx.fillStyle = p.isHuman ? '#ffd23a' : '#ffffff';
    ctx.fillText(label, sx, hy - s * 0.42);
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
