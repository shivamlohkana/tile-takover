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
    const [r, g, b] = TT.util.hexToRgb(color);
    this.lightLand = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.68; // e.g. yellow land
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
    // per-player match stats (used for every human, host or remote)
    this.kos = 0; this.deaths = 0; this.peak = 0; this.coins = 0; this.milestoneIdx = 0;
    this.wantDir = null;   // steering request from keyboard/touch or from the network
    this.gone = false;     // left a multiplayer match
    this.result = null;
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

/** Character looks for the pixel-art sprites (see sprites.js). */
TT.looks = {
  human(gender) {
    return gender === 'girl'
      ? { gender: 'girl', hoodie: '#24232b', hair: '#1c1517', skin: '#f6d3bf', phones: true }
      : { gender: 'boy', hoodie: '#24232b', hair: '#7a4a26', skin: '#f2c49b', glasses: true, bag: true };
  },
  bot(gender, color) {
    const C = TT.CONFIG, pick = a => a[Math.floor(Math.random() * a.length)];
    return {
      gender, hoodie: color, hair: pick(C.HAIRS), skin: pick(C.SKINS_TONES),
      phones: gender === 'girl' && Math.random() < 0.55,
      glasses: gender === 'boy' && Math.random() < 0.5,
      bag: gender === 'boy' && Math.random() < 0.6,
    };
  },
};
