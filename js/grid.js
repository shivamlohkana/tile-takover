var TT = globalThis.TT = globalThis.TT || {};

/**
 * Map data. Two typed arrays of n*n bytes each:
 *   owner[i] = player id that owns the tile, or -1
 *   trail[i] = player id whose trail is on the tile, or -1
 * counts[id] keeps a running total of tiles per owner so % is O(1).
 */
TT.Grid = class Grid {
  constructor(n) {
    this.n = n;
    this.size = n * n;
    this.owner = new Int8Array(this.size).fill(-1);
    this.trail = new Int8Array(this.size).fill(-1);
    this.counts = new Int32Array(32);
    this.outside = new Uint8Array(this.size);
    this.queue = new Int32Array(this.size);
    this.mark = new Uint8Array(this.size);
  }

  idx(x, y) { return y * this.n + x; }
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n; }

  setOwner(i, id) {
    const prev = this.owner[i];
    if (prev === id) return;
    if (prev >= 0) this.counts[prev]--;
    this.owner[i] = id;
    if (id >= 0) this.counts[id]++;
  }

  /** Remove every trail tile belonging to `id` from the listed indices. */
  clearTrail(id, cells) {
    for (const i of cells) if (this.trail[i] === id) this.trail[i] = -1;
  }

  /**
   * Player `id` closed a loop. Turn the trail into land, then flood-fill from
   * the map border over everything that is NOT id's land: whatever the fill
   * cannot reach is enclosed and becomes id's land too.
   * Returns { changed: [indices], prev: [previous owners] }.
   */
  claim(id, trailCells) {
    const n = this.n, N = this.size, own = this.owner, out = this.outside, q = this.queue;
    const changed = [], prev = [];

    for (const i of trailCells) {
      if (this.trail[i] === id) this.trail[i] = -1;
      if (own[i] !== id) { changed.push(i); prev.push(own[i]); this.setOwner(i, id); }
    }

    out.fill(0);
    let head = 0, tail = 0;
    const push = i => { if (!out[i] && own[i] !== id) { out[i] = 1; q[tail++] = i; } };
    for (let x = 0; x < n; x++) { push(x); push((n - 1) * n + x); }
    for (let y = 0; y < n; y++) { push(y * n); push(y * n + n - 1); }
    while (head < tail) {
      const i = q[head++], x = i % n;
      if (x > 0) push(i - 1);
      if (x < n - 1) push(i + 1);
      if (i >= n) push(i - n);
      if (i < N - n) push(i + n);
    }

    for (let i = 0; i < N; i++) {
      if (!out[i] && own[i] !== id) { changed.push(i); prev.push(own[i]); this.setOwner(i, id); }
    }
    return { changed, prev };
  }

  /** Nearest tile owned by id, searching outward in square rings. -1 if none. */
  nearestOwned(id, x0, y0) {
    const n = this.n;
    if (this.counts[id] <= 0) return -1;
    if (this.inBounds(x0, y0) && this.owner[this.idx(x0, y0)] === id) return this.idx(x0, y0);
    for (let r = 1; r < n; r++) {
      let best = -1, bestD = 1e9;
      for (let k = -r; k <= r; k++) {
        const cand = [[x0 + k, y0 - r], [x0 + k, y0 + r], [x0 - r, y0 + k], [x0 + r, y0 + k]];
        for (const [x, y] of cand) {
          if (!this.inBounds(x, y)) continue;
          const i = this.idx(x, y);
          if (this.owner[i] === id) {
            const d = (x - x0) * (x - x0) + (y - y0) * (y - y0);
            if (d < bestD) { bestD = d; best = i; }
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
};
