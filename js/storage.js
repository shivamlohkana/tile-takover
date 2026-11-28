var TT = globalThis.TT = globalThis.TT || {};

/** Save data in localStorage. Everything still works if storage is blocked. */
TT.store = (function () {
  const KEY = 'tileTakeover.v1';
  const defaults = () => ({ best: 0, coins: 0, streak: 0, lastDay: '', skin: 'sunny', owned: ['sunny'], sound: true, records: [], games: 0, name: '', gender: '', difficulty: 'medium' });
  let data;
  try { data = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { data = defaults(); }
  if (!['easy', 'medium', 'hard'].includes(data.difficulty)) data.difficulty = 'medium';

  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode etc. */ }
  }

  return {
    get data() { return data; },
    save,
    bumpStreak() {
      const today = day(new Date());
      if (data.lastDay === today) return;
      const yesterday = day(new Date(Date.now() - 864e5));
      data.streak = data.lastDay === yesterday ? data.streak + 1 : 1;
      data.lastDay = today;
      save();
    },
    addRecord(r) {
      data.games++;
      data.records.push(r);
      data.records.sort((a, b) => b.pct - a.pct);
      data.records = data.records.slice(0, 10);
      if (r.pct > data.best) data.best = r.pct;
      save();
    },
  };
})();
