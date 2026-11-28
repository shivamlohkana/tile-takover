var TT = globalThis.TT = globalThis.TT || {};

TT.CONFIG = {
  GRID: 90,               // map is GRID x GRID tiles
  PLAYER_SPEED: 7.2,      // tiles per second
  BOT_COUNT: 10,          // (hard; see DIFFICULTY)
  START_RADIUS2: 7,       // starting land = tiles within sqrt(7) of spawn point (~25 tiles)
  RESPAWN_DELAY: 2,       // seconds before a knocked-out bot comes back
  HUMAN_RESPAWN: 3,       // seconds before you come back after a knock-out
  // Bot difficulty presets. "hard" = the original v2 bots.
  //   speed: tiles/s, think: decision interval range (s), aggr/range/raid: multipliers
  //   for trail hunting and land raids, ramp: how much bots toughen up over time,
  //   caution: how early they run home when someone threatens their trail.
  DIFFICULTY: {
    easy:   { label: 'Easy',   botCount: 7,  speed: 5.6, think: [0.35, 0.55], aggr: 0.3,  range: 0.55, raid: 0.3,  ramp: 0,   caution: 0.45 },
    medium: { label: 'Medium', botCount: 9,  speed: 6.3, think: [0.18, 0.32], aggr: 0.65, range: 0.8,  raid: 0.65, ramp: 0.5, caution: 0.75 },
    hard:   { label: 'Hard',   botCount: 10, speed: 6.8, think: [0.1, 0.2],   aggr: 1,    range: 1,    raid: 1,    ramp: 1,   caution: 1 },
  },
  MULTIPLAYER_DIFFICULTY: 'medium',
  HEAD_HOME_TRAIL: 34,    // trail length that triggers the "Head home!" warning
  MILESTONES: [5, 10, 15, 20, 30, 40, 50, 60, 75, 90, 100],
  KO_COINS: 25,
  RANK_COINS: [100, 60, 40, 20],

  BOY_NAMES: ['Arjun', 'Leo', 'Kabir', 'Max', 'Rohan', 'Kai', 'Dev', 'Ethan', 'Ishaan', 'Noah', 'Aarav', 'Zayn', 'Vihaan', 'Finn'],
  GIRL_NAMES: ['Mia', 'Anaya', 'Zara', 'Lily', 'Diya', 'Ava', 'Sara', 'Kiara', 'Ruby', 'Isha', 'Luna', 'Myra', 'Aisha', 'Nora'],
  HAIRS: ['#1c1517', '#7a4a26', '#3d2a1e', '#c98b3e', '#5a3a24', '#2b2b33', '#a0522d'],
  SKINS_TONES: ['#f6d3bf', '#f2c49b', '#d9a37a', '#b97c55', '#8a5a3c'],
  PALETTE: ['#ffc928', '#ff3d6e', '#8a5cff', '#20c9a6', '#2f9bff', '#ff8a1f', '#e056fd', '#3b3f8f',
    '#ff6b4a', '#00c2e0', '#c0392b', '#8d5a3b'],

  SKINS: [
    { id: 'sunny', name: 'Sunny', color: '#ffc928', price: 0 },
    { id: 'cherry', name: 'Cherry', color: '#ff3d6e', price: 50 },
    { id: 'ocean', name: 'Ocean', color: '#2f9bff', price: 100 },
    { id: 'grape', name: 'Grape', color: '#8a5cff', price: 150 },
    { id: 'mint', name: 'Mint', color: '#20c9a6', price: 250 },
    { id: 'flame', name: 'Flame', color: '#ff8a1f', price: 400 },
    { id: 'orchid', name: 'Orchid', color: '#e056fd', price: 600 },
    { id: 'night', name: 'Night', color: '#3b3f8f', price: 900 },
  ],
};
