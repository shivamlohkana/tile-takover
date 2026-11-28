var TT = globalThis.TT = globalThis.TT || {};

/** Tiny particle + floating-text system. Coordinates are in tile units. */
TT.Effects = class Effects {
  constructor() { this.parts = []; this.texts = []; }

  burst(x, y, color, count = 14, power = 4) {
    const R = TT.util.rand;
    for (let k = 0; k < count && this.parts.length < 700; k++) {
      const a = Math.random() * Math.PI * 2, sp = R(0.3, 1) * power;
      const life = R(0.45, 0.9);
      this.parts.push({ x, y, z: 0.2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(3, 7), life, max: life, color, size: R(0.12, 0.26) });
    }
  }

  text(x, y, str, color = '#ffd23a') { this.texts.push({ x, y, str, color, life: 1.3, max: 1.3 }); }

  update(dt) {
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vz -= 20 * dt; p.z += p.vz * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.6; p.vy *= 0.6; }
      p.life -= dt;
    }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const t of this.texts) { t.y -= dt * 0.9; t.life -= dt; }
    this.texts = this.texts.filter(t => t.life > 0);
  }
};
