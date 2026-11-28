var TT = globalThis.TT = globalThis.TT || {};

/** HUD + menus (plain DOM). */
TT.UI = class UI {
  constructor(app) {
    const $ = id => document.getElementById(id);
    this.$ = $;
    this.app = app;
    this.lbT = 0;
    this.hintT = 0;
    this.warnOn = false;
    const click = fn => () => { TT.audio.init(); TT.audio.play('click'); fn(); };

    $('playBtn').onclick = click(() => app.start());
    $('againBtn').onclick = click(() => app.start());
    $('menuBtn').onclick = click(() => app.toMenu());
    $('pauseBtn').onclick = click(() => app.pause(true));
    $('resumeBtn').onclick = click(() => app.pause(false));
    $('quitBtn').onclick = click(() => app.toMenu());
    $('skinBtn').onclick = click(() => { this.renderSkins(); this.show('skins'); });
    $('recBtn').onclick = click(() => { this.renderRecords(); this.show('records'); });
    $('soundBtn').onclick = () => {
      const d = TT.store.data;
      d.sound = !d.sound; TT.audio.enabled = d.sound; TT.store.save();
      TT.audio.init(); TT.audio.play('click');
      this.refreshMenu();
    };
    document.querySelectorAll('.close').forEach(b => {
      b.onclick = click(() => { b.closest('.screen').classList.add('hidden'); this.refreshMenu(); });
    });
  }

  show(id) { this.$(id).classList.remove('hidden'); }
  hide(id) { this.$(id).classList.add('hidden'); }
  isOpen(id) { return !this.$(id).classList.contains('hidden'); }

  refreshMenu() {
    const d = TT.store.data, $ = this.$;
    $('mBest').textContent = (+d.best).toFixed(1);
    $('mCoins').textContent = d.coins;
    $('mStreak').textContent = d.streak;
    $('soundBtn').innerHTML = d.sound ? '&#128266;' : '&#128263;';
    $('avatar').style.setProperty('--c', TT.skinColor());
  }

  showMenu() {
    this.refreshMenu();
    ['hud', 'pause', 'over', 'skins', 'records'].forEach(i => this.hide(i));
    this.show('menu');
  }

  showGame() {
    ['menu', 'pause', 'over', 'skins', 'records'].forEach(i => this.hide(i));
    this.show('hud');
    this.$('toasts').innerHTML = '';
    this.$('warn').classList.add('hidden');
    this.warnOn = false;
    this.hintT = 7;
    this.$('hint').classList.remove('hidden');
    this.lbT = 0;
  }

  toast(html, kind = '') {
    const box = this.$('toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = html;
    box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 2200);
  }

  banner(big, small) {
    const b = this.$('banner');
    b.innerHTML = `<div class="b1">${big}</div>${small ? `<div class="b2">${small}</div>` : ''}`;
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  }

  nm(p) { return `<b style="color:${p.color}">${TT.util.esc(p.name)}</b>`; }

  handle(game, ev) {
    const h = game.human, A = TT.audio;
    if (!h) return; // attract mode: silent
    switch (ev.type) {
      case 'capture':
        if (ev.who === h) A.play('capture');
        break;
      case 'home':
        if (ev.who === h) {
          if (ev.reason === 'self') this.toast('You crossed your own trail!', 'bad');
          else this.toast(`${this.nm(ev.by)} ${ev.reason === 'trapped' ? 'trapped' : 'cut'} you! Back to base`, 'bad');
          A.play('bonk');
        } else if (ev.by === h) {
          this.toast(ev.reason === 'trapped' ? `You trapped ${this.nm(ev.who)}!` : `You cut ${this.nm(ev.who)}'s trail`, 'good');
          A.play('cut');
        }
        break;
      case 'ko':
        if (ev.by === h && ev.who !== h) {
          this.toast(`You took all of ${this.nm(ev.who)}'s land!`, 'good');
          this.banner('KNOCKOUT!', `+${TT.CONFIG.KO_COINS} COINS`);
          A.play('ko');
        }
        break;
      case 'milestone':
        this.banner(`${ev.pct}% OF THE MAP!`, `+${ev.coins} COINS`);
        A.play('milestone');
        break;
      case 'over':
        A.play(ev.win ? 'win' : 'lose');
        if (ev.win) this.banner('YOU OWN IT ALL!', '');
        break;
    }
  }

  update(game, dt) {
    const h = game.human, $ = this.$;
    if (!h) return;
    const pct = game.pct(h);
    $('pct').innerHTML = pct.toFixed(1) + '<small>%</small>';
    $('barFill').style.width = Math.min(100, pct) + '%';
    $('meta').textContent = `${game.kos} KO · ${TT.util.fmtTime(game.time)}`;

    const warn = h.alive && h.trail.length >= TT.CONFIG.HEAD_HOME_TRAIL;
    if (warn !== this.warnOn) {
      this.warnOn = warn;
      $('warn').classList.toggle('hidden', !warn);
      if (warn) TT.audio.play('warn');
    }
    if (this.hintT > 0) {
      this.hintT -= dt;
      if (this.hintT <= 0) $('hint').classList.add('hidden');
    }
    this.lbT -= dt;
    if (this.lbT <= 0) { this.lbT = 0.3; this.renderLB(game); }
  }

  renderLB(game) {
    const list = game.players.filter(p => p.alive).map(p => ({ p, v: game.pct(p) })).sort((a, b) => b.v - a.v);
    const rows = list.slice(0, 5);
    const hi = list.findIndex(r => r.p === game.human);
    if (hi >= 5) rows[4] = list[hi];
    this.$('lb').innerHTML = rows.map(r => {
      const rank = list.indexOf(r) + 1;
      return `<li class="${r.p.isHuman ? 'me' : ''}"><i style="background:${r.p.color}"></i>` +
        `<span>${rank}. ${TT.util.esc(r.p.isHuman ? 'You' : r.p.name)}</span><b>${r.v.toFixed(1)}</b></li>`;
    }).join('');
  }

  showOver(res, newBest) {
    const $ = this.$;
    $('overTitle').textContent = res.win ? 'Map conquered!' : 'Knocked out!';
    $('overBadge').classList.toggle('hidden', !newBest);
    $('overStats').innerHTML = [
      ['Best size', res.peak.toFixed(1) + '%'],
      ['Time', TT.util.fmtTime(res.time)],
      ['Knockouts', res.kos],
      ['Coins', '+' + res.coins],
    ].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
    this.hide('hud');
    this.show('over');
  }

  renderSkins() {
    const d = TT.store.data, $ = this.$;
    $('sCoins').textContent = d.coins;
    const grid = $('skinGrid');
    grid.innerHTML = '';
    for (const s of TT.CONFIG.SKINS) {
      const owned = d.owned.includes(s.id);
      const btn = document.createElement('button');
      btn.className = 'skin' + (d.skin === s.id ? ' sel' : '') + (owned ? '' : ' locked') + (!owned && d.coins >= s.price ? ' afford' : '');
      btn.innerHTML = `<i style="background:${s.color}"></i>${s.name}<small>${owned ? (d.skin === s.id ? 'Using' : 'Owned') : '&#129689; ' + s.price}</small>`;
      btn.onclick = () => {
        TT.audio.init();
        if (owned) { d.skin = s.id; TT.audio.play('click'); }
        else if (d.coins >= s.price) { d.coins -= s.price; d.owned.push(s.id); d.skin = s.id; TT.audio.play('capture'); }
        else { TT.audio.play('bonk'); return; }
        TT.store.save();
        this.renderSkins();
        this.refreshMenu();
      };
      grid.appendChild(btn);
    }
  }

  renderRecords() {
    const recs = TT.store.data.records;
    this.$('recList').innerHTML = recs.length
      ? recs.map(r => `<li><b>${(+r.pct).toFixed(1)}%</b> ${r.win ? '&#127942;' : ''} <small>· ${r.kos} KO · ${TT.util.fmtTime(r.time)} · ${new Date(r.date).toLocaleDateString()}</small></li>`).join('')
      : '<li><small>No runs yet. Go play!</small></li>';
  }
};
