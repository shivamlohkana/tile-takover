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
    this.pickGender = null;
    this.profileFirst = false;
    const click = fn => () => { TT.audio.init(); TT.audio.play('click'); fn(); };

    $('playBtn').onclick = click(() => app.start());
    $('againBtn').onclick = click(() => (app.mp && app.mp.role === 'host' ? app.mp.start() : app.start()));
    $('menuBtn').onclick = click(() => (app.mp ? app.mp.leave() : app.toMenu()));
    $('pauseBtn').onclick = click(() => app.pause(true));
    $('resumeBtn').onclick = click(() => app.pause(false));
    $('quitBtn').onclick = click(() => (app.mp ? app.mp.leave() : app.toMenu()));
    // multiplayer
    $('mpBtn').onclick = click(() => app.openMP());
    $('mpBack').onclick = click(() => this.showMenu());
    $('createRoom').onclick = click(() => app.createRoom());
    $('joinRoom').onclick = click(() => app.joinRoom($('codeInput').value));
    $('codeInput').addEventListener('input', e => { e.target.value = TT.net.cleanCode(e.target.value); });
    $('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); app.joinRoom(e.target.value); } });
    $('startMatch').onclick = click(() => app.mp && app.mp.start());
    $('leaveLobby').onclick = click(() => (app.mp ? app.mp.leave() : app.toMenu()));
    $('copyCode').onclick = click(() => {
      const code = $('roomCode').textContent;
      const done = () => { $('lobbyHint').textContent = 'Code copied! Send it to your friends'; };
      try { navigator.clipboard.writeText(code).then(done, done); } catch (e) { done(); }
    });
    $('skinBtn').onclick = click(() => { this.renderSkins(); this.show('skins'); });
    $('recBtn').onclick = click(() => { this.renderRecords(); this.show('records'); });
    $('editProfile').onclick = click(() => this.showProfile(false));
    $('menuAvatar').onclick = click(() => this.showProfile(false));
    $('soundBtn').onclick = () => {
      const d = TT.store.data;
      d.sound = !d.sound; TT.audio.enabled = d.sound; TT.store.save();
      TT.audio.init(); TT.audio.play('click');
      this.refreshMenu();
    };
    document.querySelectorAll('.seg button[data-d]').forEach(b => {
      b.onclick = click(() => { TT.store.data.difficulty = b.dataset.d; TT.store.save(); this.refreshMenu(); });
    });
    document.querySelectorAll('.close').forEach(b => {
      b.onclick = click(() => { b.closest('.screen').classList.add('hidden'); this.refreshMenu(); });
    });
    document.querySelectorAll('.gender').forEach(b => {
      b.onclick = click(() => { this.pickGender = b.dataset.g; this.markGender(); });
    });
    $('profileOk').onclick = () => this.submitProfile();
    $('nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.submitProfile(); } });
  }

  show(id) { this.$(id).classList.remove('hidden'); }
  hide(id) { this.$(id).classList.add('hidden'); }
  isOpen(id) { return !this.$(id).classList.contains('hidden'); }

  // ---------------------------------------------------------------- profile
  showProfile(first) {
    const d = TT.store.data;
    this.profileFirst = first;
    this.pickGender = d.gender || null;
    this.$('nameInput').value = d.name || '';
    this.$('profileErr').classList.add('hidden');
    this.markGender();
    this.hide('menu');
    this.show('profile');
    setTimeout(() => { try { this.$('nameInput').focus(); } catch (e) {} }, 50);
  }

  markGender() {
    document.querySelectorAll('.gender').forEach(b => b.classList.toggle('sel', b.dataset.g === this.pickGender));
  }

  submitProfile() {
    const name = this.$('nameInput').value.trim().replace(/\s+/g, ' ').slice(0, 12);
    if (!name || !this.pickGender) {
      this.$('profileErr').classList.remove('hidden');
      TT.audio.init(); TT.audio.play('bonk');
      return;
    }
    TT.audio.init(); TT.audio.play('capture');
    const d = TT.store.data;
    d.name = name; d.gender = this.pickGender;
    TT.store.save();
    this.hide('profile');
    if (this.app.pendingRoom) { const c = this.app.pendingRoom; this.app.pendingRoom = null; this.showMenu(); this.app.openMP(c); }
    else this.showMenu();
  }

  /** Animate the character previews (called every frame). */
  tick(t) {
    if (this.isOpen('profile')) {
      TT.sprites.drawPreview(this.$('pvBoy'), TT.looks.human('boy'), t);
      TT.sprites.drawPreview(this.$('pvGirl'), TT.looks.human('girl'), t);
    } else if (this.isOpen('menu')) {
      TT.sprites.drawPreview(this.$('menuAvatar'), TT.looks.human(TT.store.data.gender), t);
    }
  }

  // ---------------------------------------------------------------- menu
  refreshMenu() {
    const d = TT.store.data, $ = this.$;
    $('mName').textContent = d.name || 'You';
    $('mBest').textContent = (+d.best).toFixed(1);
    $('mCoins').textContent = d.coins;
    $('mStreak').textContent = d.streak;
    $('soundBtn').innerHTML = d.sound ? '&#128266;' : '&#128263;';
    document.querySelectorAll('.seg button[data-d]').forEach(b => b.classList.toggle('sel', b.dataset.d === d.difficulty));
  }

  showMenu() {
    this.refreshMenu();
    ['hud', 'pause', 'over', 'skins', 'records', 'profile', 'mp', 'lobby'].forEach(i => this.hide(i));
    this.show('menu');
  }

  // ---------------------------------------------------------------- multiplayer
  showMP(msg = '', err = false) {
    ['menu', 'hud', 'pause', 'over', 'skins', 'records', 'profile', 'lobby'].forEach(i => this.hide(i));
    this.show('mp');
    this.mpStatus(msg, err);
  }

  mpStatus(msg, err = false) {
    const el = this.$('mpStatus');
    el.textContent = msg || '';
    el.classList.toggle('err', !!err);
    const busy = !!msg && !err;
    this.$('createRoom').disabled = busy;
    this.$('joinRoom').disabled = busy;
  }

  showLobby(info, isHost) {
    const $ = this.$;
    ['menu', 'hud', 'pause', 'over', 'skins', 'records', 'profile', 'mp'].forEach(i => this.hide(i));
    this.show('lobby');
    $('roomCode').textContent = info.code;
    $('hostControls').classList.toggle('hidden', !isHost);
    $('lobbyWait').classList.toggle('hidden', isHost);
    $('lobbyBots').textContent = `Bots: ${info.difficulty || 'Medium'} · first to 100% wins`;
    if (!isHost) $('lobbyWait').textContent = `Waiting for the host to start… (bots: ${info.difficulty || 'Medium'})`;
    $('lobbyHint').textContent = isHost ? 'Share this code. Friends tap MULTIPLAYER → type it → JOIN' : 'You\'re in! Get ready…';
    const n = info.players.length;
    $('lobbyPlayers').innerHTML = info.players.map(p =>
      `<li><i style="background:${p.color}"></i><span>${TT.util.esc(p.name)}</span><small>${p.gender === 'girl' ? 'girl' : 'boy'}${p.host ? ' · host' : ''}</small></li>`).join('') +
      `<li><i style="background:#ccc"></i><span>+ ${Math.max(3, 11 - n)} bots</span><small>fill the map</small></li>`;
    this.refreshMenu();
  }

  showGame() {
    ['menu', 'pause', 'over', 'skins', 'records', 'profile', 'mp', 'lobby'].forEach(i => this.hide(i));
    this.show('hud');
    this.$('toasts').innerHTML = '';
    this.$('warn').classList.add('hidden');
    this.$('respawn').classList.add('hidden');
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
        if (ev.who === h) {
          this.toast(ev.by ? `${this.nm(ev.by)} took all your land!` : 'You lost all your land!', 'bad');
          A.play('lose');
        } else if (ev.by === h) {
          this.toast(`You took all of ${this.nm(ev.who)}'s land!`, 'good');
          this.banner('KNOCKOUT!', `+${TT.CONFIG.KO_COINS} COINS`);
          A.play('ko');
        }
        break;
      case 'join':
        if (ev.who && ev.who !== h) this.toast(`${this.nm(ev.who)} joined the match!`, 'good');
        break;
      case 'leave':
        if (ev.who && ev.who !== h) this.toast(`${this.nm(ev.who)} left the match`);
        break;
      case 'respawn':
        if (ev.who !== h) break;
        this.toast('You\'re back! Fresh land, go get it', 'good');
        break;
      case 'milestone':
        if (ev.who !== h) break;
        this.banner(`${ev.pct}% OF THE MAP!`, `+${ev.coins} COINS`);
        A.play('milestone');
        break;
      case 'over': {
        const name = ev.who ? ev.who.name : ev.winnerName;
        const iWon = ev.who ? ev.who === h : ev.rank === 1;
        this.banner(iWon ? 'MAP CONQUERED!' : `${TT.util.esc(name || 'SOMEONE').toUpperCase()} WINS!`, iWon ? 'YOU OWN 100% OF THE MAP' : 'THEY OWN 100% OF THE MAP');
        A.play(iWon ? 'win' : 'lose');
        break;
      }
    }
  }

  update(game, dt) {
    const h = game.human, $ = this.$;
    if (!h) return;
    const pct = h.alive ? game.pct(h) : 0;
    $('pct').innerHTML = pct.toFixed(1) + '<small>%</small>';
    $('barFill').style.width = Math.min(100, pct) + '%';
    $('meta').textContent = `${game.kos} KO · \u23F1 ${TT.util.fmtTime(game.time)}`;

    const dead = !h.alive && !game.over;
    $('respawn').classList.toggle('hidden', !dead);
    if (dead) $('respawnT').textContent = h.respawnTimer > 0 ? `Back in ${Math.ceil(h.respawnTimer)}` : 'Waiting for free land…';

    const trailLen = game.isMirror ? h.trailLen || 0 : h.trail.length;
    const warn = h.alive && trailLen >= TT.CONFIG.HEAD_HOME_TRAIL;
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
      return `<li class="${r.p === game.human ? 'me' : ''}"><i style="background:${r.p.color}"></i>` +
        `<span>${rank}. ${TT.util.esc(r.p.name)}</span><b>${r.v.toFixed(1)}</b></li>`;
    }).join('');
  }

  showOver(res, newBest) {
    const $ = this.$, mp = this.app.mp, me = this.app.game && this.app.game.human;
    const client = mp && mp.role === 'client';
    $('againBtn').classList.toggle('hidden', !!client);
    $('overWait').classList.toggle('hidden', !client);
    $('menuBtn').textContent = mp ? 'Leave room' : 'Menu';
    const medal = ['&#129351;', '&#129352;', '&#129353;'][res.rank - 1] || '';
    const iWon = res.rank === 1 && res.finalPct >= 99.99;
    $('overTitle').innerHTML = iWon ? 'You conquered the map! &#127942;' : `${TT.util.esc(res.winner || 'Someone')} wins!`;
    $('overSub').innerHTML = `${medal} You finished <b>#${res.rank}</b> of ${res.total}` + (res.rankCoins ? ` · +${res.rankCoins} coins` : '');
    $('overBadge').classList.toggle('hidden', !newBest);
    $('overStats').innerHTML = [
      ['Final land', res.finalPct.toFixed(1) + '%'],
      ['Biggest', res.peak.toFixed(1) + '%'],
      ['Knockouts', res.kos],
      ['Times KO\'d', res.deaths],
      ['Coins', '+' + res.coins],
      ['Time', TT.util.fmtTime(res.time)],
    ].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
    $('standings').innerHTML = res.standings.slice(0, 5).map((s, i) =>
      `<li class="${me && s.id === me.id ? 'me' : ''}"><i style="background:${s.color}"></i><span>${i + 1}. ${TT.util.esc(s.name)}</span><b>${s.pct.toFixed(1)}%</b></li>`).join('');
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
      ? recs.map(r => `<li><b>${(+r.pct).toFixed(1)}%</b> ${r.rank === 1 ? '&#127942;' : ''} <small>${r.mp ? 'online' : (r.diff || '')} · · ${r.kos} KO · ${TT.util.fmtTime(r.time)} · ${new Date(r.date).toLocaleDateString()}</small></li>`).join('')
      : '<li><small>No matches yet. Go play!</small></li>';
  }
};
