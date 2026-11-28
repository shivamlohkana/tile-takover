var TT = globalThis.TT = globalThis.TT || {};

TT.Player = class Player {
  constructor(id, name, color, isHuman) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.isHuman = isHuman;
    this.trailColor = TT.util.mix(color, '#ffffff', 0.62);
    this.sideColor = TT.util.shade(color, -0.3);
    this.headColor = TT.util.shade(color, 0.12);
    this.x = 0; this.y = 0;        // position in tile units (centre of tile = +0.5)
    this.dx = 1; this.dy = 0;      // unit heading
    this.tx = 0; this.ty = 0;      // current tile
    this.home = { x: 0, y: 0 };
    this.trail = [];               // tile indices, in order
    this.alive = false;
    this.respawnTimer = 0;
    this.anim = Math.random() * 10;
    this.flash = 0;
    this.ai = null;
  }

  setDir(x, y) {
    const l = Math.hypot(x, y);
    if (l > 1e-4) { this.dx = x / l; this.dy = y / l; }
  }

  place(tx, ty) {
    this.tx = tx; this.ty = ty;
    this.x = tx + 0.5; this.y = ty + 0.5;
  }
};
