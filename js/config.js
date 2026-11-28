var TT = globalThis.TT = globalThis.TT || {};

TT.CONFIG = {
  GRID: 72,               // map is GRID x GRID tiles
  PLAYER_SPEED: 7.0,      // tiles per second
  BOT_SPEED: 6.3,
  BOT_COUNT: 5,
  START_RADIUS2: 7,       // starting land = tiles within sqrt(7) of spawn point (~25 tiles)
  RESPAWN_DELAY: 2.5,     // seconds before a knocked-out bot comes back
  HEAD_HOME_TRAIL: 34,    // trail length that triggers the "Head home!" warning
  MILESTONES: [5, 10, 20, 30, 40, 50, 60, 75, 90, 100],
  KO_COINS: 25,

  BOT_NAMES: ['Mango', 'Bolt', 'Pixel', 'Waffle', 'Rocket', 'Sprout', 'Nova', 'Pebble', 'Jelly', 'Comet'],
  PALETTE: ['#ffc928', '#ff3d6e', '#8a5cff', '#20c9a6', '#2f9bff', '#ff8a1f', '#e056fd', '#3b3f8f', '#ff6b4a'],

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
