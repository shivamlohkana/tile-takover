var TT = globalThis.TT = globalThis.TT || {};

/**
 * Thin wrapper around PeerJS (WebRTC data channels).
 * The free PeerJS cloud server is only used to introduce browsers to each
 * other via the room code; game data then flows directly between players.
 * Self-hosted matchmaking: add ?peerHost=HOST&peerPort=PORT[&peerPath=/][&peerSecure=1] to the URL.
 */
TT.net = (function () {
  const PREFIX = 'tiletakeover-v3-';
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I

  function options() {
    const q = new URLSearchParams(location.search);
    const o = {
      debug: 0,
      config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] },
    };
    if (q.get('peerHost')) {
      o.host = q.get('peerHost');
      o.port = +(q.get('peerPort') || 9000);
      o.path = q.get('peerPath') || '/';
      o.secure = q.get('peerSecure') === '1';
    }
    return o;
  }

  function newCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return s;
  }

  function cleanCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }

  function explain(err) {
    const t = err && err.type;
    if (t === 'peer-unavailable') return 'Room not found. Check the code (or the room was closed).';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed')
      return 'Can\'t reach the matchmaking server. Check your internet connection.';
    if (t === 'browser-incompatible') return 'This browser does not support multiplayer (WebRTC).';
    if (t === 'timeout') return 'Could not connect to the room. Try again, or try another network.';
    if (t === 'no-lib') return 'Multiplayer library failed to load.';
    return 'Connection problem: ' + (t || (err && err.message) || 'unknown');
  }

  /** Host: claim a fresh room code. cb: { onOpen(code, peer), onConn(conn), onError(err) } */
  function host(cb) {
    if (typeof Peer === 'undefined') { cb.onError({ type: 'no-lib' }); return null; }
    let tries = 0, alive = true;
    const handle = { peer: null, destroy() { alive = false; if (this.peer) this.peer.destroy(); } };
    const attempt = () => {
      const code = newCode();
      const peer = new Peer(PREFIX + code, options());
      handle.peer = peer;
      peer.on('open', () => { if (alive) cb.onOpen(code, peer); });
      peer.on('connection', conn => { if (alive) cb.onConn(conn); });
      peer.on('disconnected', () => { try { if (alive && !peer.destroyed) peer.reconnect(); } catch (e) {} });
      peer.on('error', e => {
        if (e.type === 'unavailable-id' && tries++ < 5) { peer.destroy(); attempt(); return; }
        if (e.type === 'peer-unavailable') return; // irrelevant for a host
        if (alive) cb.onError(e);
      });
    };
    attempt();
    return handle;
  }

  /** Client: connect to a room. cb: { onOpen(conn, peer), onError(err) } */
  function join(code, cb) {
    if (typeof Peer === 'undefined') { cb.onError({ type: 'no-lib' }); return null; }
    let done = false;
    const peer = new Peer(options());
    const fail = e => { if (done) return; done = true; cb.onError(e); };
    const timer = setTimeout(() => fail({ type: 'timeout' }), 15000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + cleanCode(code), { reliable: true, serialization: 'json' });
      conn.on('open', () => { if (done) return; done = true; clearTimeout(timer); cb.onOpen(conn, peer); });
      conn.on('error', fail);
    });
    peer.on('error', e => { clearTimeout(timer); fail(e); });
    return { peer, destroy() { done = true; clearTimeout(timer); peer.destroy(); } };
  }

  // PeerJS JSON channels refuse messages over ~16 KB, so big messages (the
  // map on join, a huge capture) are split into chunks and glued back together.
  const CHUNK = 12000;
  let chunkSeq = 0;
  function send(conn, obj) {
    if (!conn || !conn.open) return;
    const str = JSON.stringify(obj);
    if (str.length <= CHUNK) { conn.send(obj); return; }
    const id = ++chunkSeq, n = Math.ceil(str.length / CHUNK);
    for (let i = 0; i < n; i++) conn.send({ t: 'chunk', id, i, n, d: str.slice(i * CHUNK, (i + 1) * CHUNK) });
  }
  /** Wrap a message handler so it transparently re-assembles chunks. */
  function receiver(handler) {
    const parts = new Map();
    return m => {
      if (!m || m.t !== 'chunk') { handler(m); return; }
      if (!Number.isInteger(m.n) || m.n > 400 || typeof m.d !== 'string') return;
      let e = parts.get(m.id);
      if (!e) { e = { got: 0, arr: new Array(m.n) }; parts.set(m.id, e); }
      if (e.arr[m.i] === undefined) { e.arr[m.i] = m.d; e.got++; }
      if (e.got === m.n) {
        parts.delete(m.id);
        let obj = null;
        try { obj = JSON.parse(e.arr.join('')); } catch (err) { return; }
        handler(obj);
      }
    };
  }

  return { host, join, send, receiver, cleanCode, explain, available: () => typeof Peer !== 'undefined' };
})();
