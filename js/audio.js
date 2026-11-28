var TT = globalThis.TT = globalThis.TT || {};

/** Sound effects synthesized with WebAudio - no audio files to download. */
TT.audio = {
  enabled: true,
  ctx: null,
  last: {},

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
  },

  tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, slide = 0) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.03);
  },

  play(name) {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < 60) return; // de-dupe bursts
    this.last[name] = now;
    const seq = (notes, step, dur, type, vol) => notes.forEach((f, i) => this.tone(f, dur, type, vol, i * step));
    switch (name) {
      case 'click': this.tone(660, 0.06, 'sine', 0.08); break;
      case 'capture': seq([523, 659, 784], 0.055, 0.12, 'triangle', 0.1); break;
      case 'cut': this.tone(900, 0.2, 'sawtooth', 0.06, 0, 0.35); seq([784, 1047], 0.08, 0.1, 'triangle', 0.08); break;
      case 'bonk': this.tone(200, 0.28, 'square', 0.09, 0, 0.45); break;
      case 'warn': this.tone(440, 0.09, 'square', 0.04); this.tone(440, 0.09, 'square', 0.04, 0.14); break;
      case 'milestone': seq([659, 784, 988, 1319], 0.08, 0.16, 'triangle', 0.1); break;
      case 'ko': seq([392, 523, 659, 784, 1047], 0.07, 0.18, 'square', 0.06); break;
      case 'win': seq([523, 659, 784, 1047, 784, 1047, 1319], 0.1, 0.22, 'triangle', 0.1); break;
      case 'lose': seq([392, 330, 262, 196], 0.16, 0.26, 'triangle', 0.1); break;
    }
  },
};
