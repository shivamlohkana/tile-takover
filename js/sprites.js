var TT = globalThis.TT = globalThis.TT || {};

/**
 * Pixel-art characters drawn in code (20x31 px, auto-outlined), based on the
 * two reference avatars: the girl (long wavy hair, headphones, hoodie with
 * toggles, pleated skirt, chunky boots) and the boy (spiky hair, glasses,
 * hoodie, crossbody bag, cargo shorts, sneakers).
 * 4-frame run cycle, front + back view. Each frame is rendered once and cached.
 */
TT.sprites = (function () {
  const W = 20, H = 31, PAD = 1, OUTLINE = '#1a1622';
  const cache = new Map();
  const sh = (c, a) => TT.util.shade(c, a);
  const LIFT = [[2, 0], [0, 0], [0, 2], [0, 0]];   // leg lift per frame (left, right)
  const ARM = [1, 0, -1, 0];

  function girl(P, L, view, f) {
    const hair = L.hair, hd = sh(hair, -0.4), hl = sh(hair, 0.3), skin = L.skin, sk = sh(skin, -0.15);
    const hood = L.hoodie, hd2 = sh(hood, -0.35), hl2 = sh(hood, 0.2);
    const b = f % 2 === 1 ? -1 : 0, lift = LIFT[f], arm = ARM[f], back = view === 'back';

    if (!back) { // hair behind the body
      P(3, 5 + b, 14, 14, hair);
      P(2, 8 + b, 1, 3, hair); P(2, 13 + b, 1, 3, hair); P(17, 10 + b, 1, 3, hair); P(17, 15 + b, 1, 2, hair);
      P(4, 19 + b, 3, 1, hair); P(13, 19 + b, 3, 1, hair);
      P(3, 10 + b, 1, 8, hd); P(16, 10 + b, 1, 8, hd);
    }
    for (const [x, up] of [[5, lift[0]], [11, lift[1]]]) { // legs + chunky boots
      P(x + 1, 24 - up, 2, 3, skin);
      P(x, 26 - up, 4, 4, '#1b1a21');
      P(x, 27 - up, 4, 1, '#77768a');
      P(x, 29 - up, 4, 1, '#0e0d12');
    }
    P(5, 22 + b, 10, 3, '#f2f2f6'); P(4, 24 + b, 12, 1, '#f2f2f6');          // skirt
    for (const x of [6, 9, 12]) P(x, 23 + b, 1, 2, '#cfd0dc');
    P(3, 15 + b + arm, 2, 6, hood); P(3, 15 + b + arm, 1, 6, hd2); P(3, 21 + b + arm, 2, 1, skin);
    P(15, 15 + b - arm, 2, 6, hood); P(16, 15 + b - arm, 1, 6, hd2); P(15, 21 + b - arm, 2, 1, skin);
    P(5, 14 + b, 10, 8, hood); P(5, 15 + b, 1, 7, hd2); P(14, 15 + b, 1, 7, hd2); P(5, 21 + b, 10, 1, hd2);

    if (!back) {
      P(7, 14 + b, 6, 1, hl2);
      for (const [x, y] of [[8, 16], [11, 16], [8, 18], [11, 18]]) P(x, y + b, 1, 1, '#e2b54a');
      P(9, 16 + b, 2, 1, '#b8892c'); P(9, 18 + b, 2, 1, '#b8892c');
      P(6, 5 + b, 8, 8, skin); P(7, 13 + b, 6, 1, skin);                    // face
      P(6, 12 + b, 1, 1, sk); P(13, 12 + b, 1, 1, sk);
      P(7, 9 + b, 2, 2, '#3a2620'); P(11, 9 + b, 2, 2, '#3a2620');          // eyes
      P(7, 9 + b, 1, 1, '#ffffff'); P(11, 9 + b, 1, 1, '#ffffff');
      P(6, 8 + b, 3, 1, '#1a1414'); P(11, 8 + b, 3, 1, '#1a1414');          // lashes
      P(7, 11 + b, 1, 1, '#f3a6a0'); P(12, 11 + b, 1, 1, '#f3a6a0');        // blush
      P(9, 12 + b, 2, 1, '#d98a85');
      P(6, 3 + b, 8, 1, hair); P(5, 4 + b, 10, 3, hair);                    // bangs
      P(5, 7 + b, 1, 7, hair); P(14, 7 + b, 1, 7, hair); P(7, 7 + b, 1, 1, hair); P(12, 7 + b, 1, 1, hair);
      P(7, 4 + b, 3, 1, hl);
    } else {
      P(6, 13 + b, 8, 3, hl2); P(7, 15 + b, 6, 1, hd2);                     // hood
      P(6, 3 + b, 8, 1, hair); P(4, 4 + b, 12, 16, hair);
      P(3, 7 + b, 1, 10, hair); P(16, 7 + b, 1, 10, hair);
      P(5, 20 + b, 4, 1, hair); P(11, 20 + b, 4, 1, hair);
      P(7, 5 + b, 2, 12, hl); P(11, 6 + b, 1, 10, hd);
    }
    if (L.phones) {
      const w = '#f5f5f8', g = '#c9c9d4';
      P(5, 2 + b, 10, 1, w); P(4, 3 + b, 1, 2, w); P(15, 3 + b, 1, 2, w);
      P(3, 6 + b, 2, 5, w); P(15, 6 + b, 2, 5, w); P(3, 9 + b, 2, 2, g); P(15, 9 + b, 2, 2, g);
    }
  }

  function boy(P, L, view, f) {
    const hair = L.hair, hd = sh(hair, -0.4), hl = sh(hair, 0.3), skin = L.skin, sk = sh(skin, -0.15);
    const hood = L.hoodie, hd2 = sh(hood, -0.35), hl2 = sh(hood, 0.2);
    const b = f % 2 === 1 ? -1 : 0, lift = LIFT[f], arm = ARM[f], back = view === 'back';
    const spikes = [[4, 2], [5, 0], [8, -1], [11, 0], [13, 1], [15, 3], [3, 4]];

    for (const [x, up] of [[5, lift[0]], [11, lift[1]]]) { // legs + sneakers
      P(x + 1, 23 - up, 2, 2, skin);
      P(x + 1, 25 - up, 2, 1, '#2a2a30');
      P(x, 26 - up, 4, 3, '#d92b2b');
      P(x + 1, 26 - up, 1, 1, '#ff8080');
      P(x, 29 - up, 4, 1, '#f4f4f4');
    }
    P(5, 20 + b, 10, 4, '#6b7d45'); P(9, 22 + b, 2, 2, '#4e5c32');           // cargo shorts
    P(5, 21 + b, 1, 2, '#55653a'); P(14, 21 + b, 1, 2, '#55653a'); P(6, 21 + b, 2, 1, '#7d9052');
    P(3, 14 + b + arm, 2, 6, hood); P(3, 14 + b + arm, 1, 6, hd2); P(3, 20 + b + arm, 2, 1, skin);
    P(15, 14 + b - arm, 2, 6, hood); P(16, 14 + b - arm, 1, 6, hd2); P(15, 20 + b - arm, 2, 1, skin);
    P(5, 13 + b, 10, 8, hood); P(5, 14 + b, 1, 6, hd2); P(14, 14 + b, 1, 6, hd2); P(5, 20 + b, 10, 1, hd2);

    if (!back) {
      P(7, 13 + b, 6, 1, hl2); P(8, 14 + b, 1, 3, '#d9d9e0'); P(11, 14 + b, 1, 3, '#d9d9e0');
      if (L.bag) {
        for (let k = 0; k < 6; k++) P(13 - k, 13 + k + b, 1, 1, '#e8622a');
        P(4, 17 + b, 5, 3, '#e8622a'); P(4, 17 + b, 5, 1, '#ff8f5a'); P(6, 18 + b, 1, 1, '#5a2d14');
      }
      P(6, 4 + b, 8, 9, skin); P(6, 11 + b, 1, 2, sk); P(13, 11 + b, 1, 2, sk);   // face
      P(5, 8 + b, 1, 2, skin); P(14, 8 + b, 1, 2, skin);                         // ears
      if (L.glasses) {
        const k = '#141414';
        P(6, 7 + b, 8, 1, k); P(6, 10 + b, 4, 1, k); P(10, 10 + b, 4, 1, k);
        P(6, 7 + b, 1, 4, k); P(9, 7 + b, 1, 4, k); P(10, 7 + b, 1, 4, k); P(13, 7 + b, 1, 4, k);
        P(7, 8 + b, 2, 2, '#ffffff'); P(11, 8 + b, 2, 2, '#ffffff');
        P(8, 9 + b, 1, 1, '#2a1d14'); P(12, 9 + b, 1, 1, '#2a1d14');
      } else {
        P(7, 8 + b, 2, 2, '#ffffff'); P(8, 8 + b, 1, 2, '#2a1d14');
        P(11, 8 + b, 2, 2, '#ffffff'); P(12, 8 + b, 1, 2, '#2a1d14');
        P(7, 7 + b, 2, 1, hd); P(11, 7 + b, 2, 1, hd);
      }
      P(9, 11 + b, 2, 1, '#b86b5a');
      P(5, 2 + b, 10, 3, hair); P(5, 5 + b, 1, 3, hair); P(14, 5 + b, 1, 3, hair);   // spiky hair
      P(6, 5 + b, 2, 1, hair); P(9, 5 + b, 1, 1, hair); P(12, 5 + b, 2, 1, hair);
      for (const [x, y] of spikes) P(x, y + b, 2, 2, hair);
      P(7, 2 + b, 3, 1, hl); P(11, 1 + b, 2, 1, hl);
    } else {
      P(6, 12 + b, 8, 3, hl2);                                                      // hood
      if (L.bag) { for (let k = 0; k < 6; k++) P(6 + k, 13 + k + b, 1, 1, '#e8622a'); P(14, 17 + b, 2, 3, '#e8622a'); }
      P(7, 11 + b, 6, 1, skin);
      P(5, 1 + b, 10, 10, hair); P(4, 4 + b, 1, 5, hair); P(15, 4 + b, 1, 5, hair);
      for (const [x, y] of spikes) P(x, y + b, 2, 2, hair);
      P(7, 3 + b, 3, 1, hl); P(6, 9 + b, 8, 1, hd);
    }
  }

  function outline(src) {
    const c = document.createElement('canvas');
    c.width = W + PAD * 2; c.height = H + PAD * 2;
    const x = c.getContext('2d');
    x.drawImage(src, PAD, PAD);
    const w = c.width, h = c.height, img = x.getImageData(0, 0, w, h), d = img.data;
    const a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const [r, g, bl] = TT.util.hexToRgb(OUTLINE);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const i = y * w + xx;
      if (a[i]) continue;
      if ((xx > 0 && a[i - 1]) || (xx < w - 1 && a[i + 1]) || (y > 0 && a[i - w]) || (y < h - 1 && a[i + w])) {
        d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = bl; d[i * 4 + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function get(look, view, frame) {
    if (!look._k) look._k = [look.gender, look.hoodie, look.hair, look.skin, look.phones ? 1 : 0, look.glasses ? 1 : 0, look.bag ? 1 : 0].join('|');
    const key = look._k + '|' + view + '|' + frame;
    let c = cache.get(key);
    if (c) return c;
    const raw = document.createElement('canvas');
    raw.width = W; raw.height = H;
    const ctx = raw.getContext('2d');
    ctx.translate(0, 1);
    const P = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    (look.gender === 'girl' ? girl : boy)(P, look, view, frame);
    c = outline(raw);
    cache.set(key, c);
    return c;
  }

  const frameAt = t => Math.floor(t * 10) % 4;

  function drawPreview(canvas, look, t) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = get(look, 'front', frameAt(t));
    const sc = Math.max(1, Math.floor(Math.min(canvas.width / s.width, canvas.height / s.height)));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s, Math.round((canvas.width - s.width * sc) / 2), canvas.height - s.height * sc, s.width * sc, s.height * sc);
  }

  return { get, frameAt, drawPreview };
})();
