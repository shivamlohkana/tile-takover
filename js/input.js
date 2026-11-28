var TT = globalThis.TT = globalThis.TT || {};

/** Floating joystick (mouse / touch / pen) + WASD / arrow keys. */
TT.input = (function () {
  const st = { active: false, pid: null, ox: 0, oy: 0, dir: null, keys: new Set(), enabled: false };
  const RADIUS = 50;
  let joy = null, knob = null;

  function showJoy(ox, oy, dx, dy) {
    if (!joy) return;
    joy.style.display = 'block';
    joy.style.transform = `translate(${ox - 60}px, ${oy - 60}px)`;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  function hideJoy() { if (joy) joy.style.display = 'none'; }

  function keyOf(e) {
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': return 'u';
      case 'ArrowDown': case 'KeyS': return 'd';
      case 'ArrowLeft': case 'KeyA': return 'l';
      case 'ArrowRight': case 'KeyD': return 'r';
    }
    return null;
  }
  function fromKeys() {
    let x = 0, y = 0;
    if (st.keys.has('l')) x--;
    if (st.keys.has('r')) x++;
    if (st.keys.has('u')) y--;
    if (st.keys.has('d')) y++;
    if (x || y) st.dir = { x, y };
  }

  function init(target) {
    joy = document.getElementById('joy');
    knob = document.getElementById('joyKnob');

    target.addEventListener('pointerdown', e => {
      if (!st.enabled) return;
      if (TT.audio) TT.audio.init();
      st.active = true; st.pid = e.pointerId;
      st.ox = e.clientX; st.oy = e.clientY;
      try { target.setPointerCapture(e.pointerId); } catch (_) {}
      showJoy(st.ox, st.oy, 0, 0);
    });
    target.addEventListener('pointermove', e => {
      if (!st.active || e.pointerId !== st.pid) return;
      let dx = e.clientX - st.ox, dy = e.clientY - st.oy;
      const l = Math.hypot(dx, dy);
      if (l > RADIUS) { // drag the base along so the stick never "runs out"
        st.ox += dx * (1 - RADIUS / l); st.oy += dy * (1 - RADIUS / l);
        dx = e.clientX - st.ox; dy = e.clientY - st.oy;
      }
      if (l > 6) st.dir = { x: dx, y: dy };
      showJoy(st.ox, st.oy, dx, dy);
    });
    const end = e => {
      if (e.pointerId !== st.pid) return;
      st.active = false; st.pid = null;
      hideJoy();
    };
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);

    const typing = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    addEventListener('keydown', e => {
      if (typing(e)) return;
      const k = keyOf(e);
      if (!k) return;
      e.preventDefault();
      if (!st.enabled) return;
      if (TT.audio) TT.audio.init();
      st.keys.add(k); fromKeys();
    });
    addEventListener('keyup', e => {
      const k = keyOf(e);
      if (!k) return;
      st.keys.delete(k); if (st.enabled) fromKeys();
    });
    addEventListener('blur', () => st.keys.clear());
  }

  return {
    init,
    getDir: () => st.dir,
    reset() { st.dir = null; st.active = false; st.keys.clear(); hideJoy(); },
    setEnabled(b) { st.enabled = b; if (!b) { st.active = false; hideJoy(); } },
  };
})();
