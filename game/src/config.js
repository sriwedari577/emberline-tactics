// Emberline Tactics — static configuration: canvas layout, unit classes, terrain rules.
export const VIEW = { w: 1280, h: 720 };
export const BOARD = { ox: 24, oy: 112, tile: 62, cols: 12, rows: 8 };
export const PANEL = { x: 788, y: 112, w: 468, h: 496 };

export const CLASSES = {
  blade:  { label: 'Blade',  badge: 'B', hp: 30, mov: 4, atk: 11, def: 4, spd: 7,  range: [1, 1], hit: 90, crit: 10,
            weapon: 'Oathsword', special: 'Cleave', specialText: 'Hit every adjacent enemy at once' },
  archer: { label: 'Archer', badge: 'A', hp: 21, mov: 4, atk: 10, def: 2, spd: 9,  range: [2, 3], hit: 88, crit: 15,
            weapon: 'Yew longbow', special: 'Piercing Shot', specialText: 'Range +1, ignores all defence' },
  mage:   { label: 'Mage',   badge: 'M', hp: 19, mov: 3, atk: 13, def: 1, spd: 6,  range: [1, 2], hit: 85, crit: 10,
            weapon: 'Ember staff', special: 'Ember Nova', specialText: 'Blast a tile and everything beside it' },
  rider:  { label: 'Rider',  badge: 'R', hp: 27, mov: 6, atk: 10, def: 3, spd: 11, range: [1, 1], hit: 90, crit: 12,
            weapon: 'Ash lance', special: 'Trample', specialText: 'Strike and shove the enemy one tile' },
  cleric: { label: 'Cleric', badge: 'C', hp: 22, mov: 4, atk: 8,  def: 2, spd: 8,  range: [1, 2], hit: 92, crit: 5,
            weapon: 'Dawn mace', special: 'Radiant Mend', specialText: 'Heal every ally within 2 tiles' },
};

// Terrain: moveCost Infinity = impassable. defBonus cuts damage taken, evade cuts attacker hit chance.
export const TERRAIN = {
  '.': { name: 'Meadow',  moveCost: 1, defBonus: 0, evade: 0,  note: 'Open ground. No cover.' },
  '=': { name: 'Bridge',  moveCost: 1, defBonus: 0, evade: 0,  note: 'The only dry crossing.' },
  'F': { name: 'Forest',  moveCost: 2, defBonus: 2, evade: 20, note: 'Cover: -20% to be hit, +2 DEF. Costs 2 to enter.' },
  'H': { name: 'High ground', moveCost: 2, defBonus: 1, evade: 0, note: '+2 ATK and +10% hit from above. Costs 2 to enter.' },
  '+': { name: 'Fort',    moveCost: 2, defBonus: 3, evade: 10, note: '+3 DEF, -10% to be hit, heals 4 HP each activation.' },
  '~': { name: 'River',   moveCost: Infinity, defBonus: 0, evade: 0, note: 'Impassable. Hold the bridge.' },
  'R': { name: 'Crags',   moveCost: Infinity, defBonus: 0, evade: 0, note: 'Impassable rock. Blocks the lane.' },
};

export const SIDE_COLORS = {
  player: { main: '#2e7fd9', dark: '#174a80', light: '#9fd0ff', trim: '#ffd75e' },
  enemy:  { main: '#c73e3e', dark: '#6e1d1d', light: '#ffb09a', trim: '#2b2b33' },
};

export const SHORTCUTS = 'Arrows/WASD cursor · Enter confirm · F special · U undo move · Space end turn · H help · M mute · R restart';
