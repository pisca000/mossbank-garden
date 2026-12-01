// Mossbank Garden — tuning, palette and the garden's layout. Every number
// the game balances on lives here, so a balance change never touches the
// simulation or the renderer.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// The beds: 5 columns by 4 rows of plots, the hero of the screen.
export const BEDS = { cols: 5, rows: 4, x: 36, y: 96, plotW: 162, plotH: 104, gap: 10 };
export const POND = { x: 1150, y: 664, rx: 88, ry: 30 };
export const GOAL_COINS = 350;
export const SEASON_DAYS = 7;
export const TOTAL_DAYS = 28;

export const SEASONS = [
  { name: 'Spring', color: '#7ec850', sky: '#bfe8a8', tint: 'rgba(126,200,80,0.10)' },
  { name: 'Summer', color: '#f2b234', sky: '#ffe9a8', tint: 'rgba(242,178,52,0.10)' },
  { name: 'Autumn', color: '#d97b2b', sky: '#f7c98a', tint: 'rgba(217,123,43,0.12)' },
  { name: 'Winter', color: '#7fb2d9', sky: '#dfeef7', tint: 'rgba(127,178,217,0.14)' },
];

// Each crop pays off on its own schedule. `days` is the growth time when
// watered in its favourite season; out of season it grows slower, and in
// Winter only the frost carrot grows at all. `fav` is the season index.
export const CROPS = {
  sunpetal: { name: 'Sunpetal', seed: 4, days: 2, sell: 5, fav: 0, color: '#ffd23f', leaf: '#4e9b3a', desc: 'Fast and sunny. Best in Spring.' },
  moonbean: { name: 'Moonbean', seed: 7, days: 3, sell: 9, fav: 1, color: '#b79cff', leaf: '#3f7d4e', desc: 'Climbs high. Best in Summer.' },
  tomato: { name: 'Ember Tomato', seed: 11, days: 4, sell: 15, fav: 1, color: '#e5484d', leaf: '#2f7a33', desc: 'Slow, heavy, worth it. Best in Summer.' },
  carrot: { name: 'Frost Carrot', seed: 8, days: 3, sell: 11, fav: 3, color: '#f2a33c', leaf: '#5d8a48', desc: 'Sweet after frost. Best in Winter.' },
  squash: { name: 'Star Squash', seed: 16, days: 5, sell: 22, fav: 2, color: '#f2c14e', leaf: '#3d7a3f', desc: 'The big autumn prize. Best in Autumn.' },
};
export const CROP_ORDER = ['sunpetal', 'moonbean', 'tomato', 'carrot', 'squash'];

// Growth stages, shown as a fraction of the crop's full growth.
export const STAGES = [
  { at: 0, name: 'Seed' },
  { at: 0.25, name: 'Sprout' },
  { at: 0.55, name: 'Leafy' },
  { at: 0.8, name: 'Budding' },
  { at: 1, name: 'Ready' },
];

export const CAN = { max: 100, perWater: 25, refill: 100 };
export const WEED_CHANCE = 0.16;
export const BEE_BONUS = 2; // coins a bee-pollinated harvest earns extra, per crop

export const PALETTE = {
  skySpring: '#bfe8a8',
  soil: '#7a5230',
  soilDark: '#5f3d22',
  soilWet: '#4e3018',
  bedWood: '#8a6b46',
  grass: '#69a84f',
  grassDark: '#558a3e',
  path: '#d9c49a',
  water: '#4d9ec7',
  waterDeep: '#2f7ba8',
  panel: 'rgba(20, 28, 20, 0.82)',
  panelLight: 'rgba(255, 251, 235, 0.94)',
  ink: '#2c2417',
  hudText: '#f7f0da',
  hudMuted: '#d8cdb2',
  coin: '#ffd23f',
  can: '#7fb2d9',
  canDark: '#4d7fa8',
  gardenerShirt: '#3f7d4e',
  gardenerHat: '#f2c14e',
  gardenerSkin: '#e8b88a',
  weed: '#2e5d33',
  bee: '#ffd23f',
  snow: '#eef6fb',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'mossbank.best';
