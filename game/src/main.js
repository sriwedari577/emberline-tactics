// Emberline Tactics — game state machine: initiative turn order, 2 action points per
// activation, movement, attacks with counterattacks, class specials, enemy AI turns,
// three maps, and win/lose flow. Rendering lives in render-board.js and render-ui.js.
import { chooseEnemyAction } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { forecast, healAmount, rollAttack } from './combat.js';
import { CLASSES } from './config.js';
import { alliesInRange, attackRing, glyphAt, manhattan, movementRange, targetsInRange, terrainAt, unitAt } from './grid.js';
import { attachInput, tileAtPixel } from './input.js';
import { MAPS } from './maps.js';
import { drawBoard } from './render-board.js';
import { drawInterface, drawOverlay } from './render-ui.js';
import { makeRng } from './rng.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  mapIndex: 0, map: MAPS[0], units: [], queue: [], queueDone: new Set(),
  activeId: null, round: 1, phase: 'title', phaseLabel: 'Turn order: fastest acts first',
  inspectUnit: null, forecast: null, hint: null, hintTitle: null, log: [], buttons: [],
  reachable: [], attackTiles: [], pathPreview: null, cursor: { x: 2, y: 3 },
  banner: null, effects: [], floaters: [], overlay: { kind: 'title' },
  stats: { dealt: 0, taken: 0, kills: 0 }, canUndo: false, specialMode: false,
  frozen: false, fast: params.has('autotest'), busy: false, gen: 0, time: 0,
};
let rng = makeRng(Number(params.get('seed')) || 7);
let undoSnapshot = null;
let nextId = 1;

const activeUnit = () => state.units.find((u) => u.id === state.activeId) || null;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, state.fast ? 0 : ms));
function logLine(text) { state.log.push(text); if (state.log.length > 30) state.log.shift(); }
function announce(text, enemy = false) { state.banner = { text, enemy, t: 0 }; }

function makeUnit(spec, side, map) {
  const cls = CLASSES[spec.cls];
  // Heroes are veterans (+6 HP, +1 ATK); the company hits softer on early maps.
  const hp = cls.hp + (side === 'player' ? 6 : 0);
  const atk = cls.atk + (side === 'player' ? 1 : (map.enemyAtkDelta || 0));
  return {
    id: nextId++, cls: spec.cls, name: spec.name, side, x: spec.x, y: spec.y,
    drawX: spec.x, drawY: spec.y, hp, maxHp: hp, mov: cls.mov, atk,
    def: cls.def, spd: cls.spd, range: cls.range, hit: cls.hit, crit: cls.crit,
    ap: 0, cooldown: 0, counterReady: true, movedThisTurn: 0, shakeT: 0,
    hasMoved: false, hasActed: false, // one move and one action per activation
  };
}

function loadMap(index) {
  state.gen++;
  state.mapIndex = index;
  state.map = MAPS[index];
  nextId = 1;
  state.units = [
    ...state.map.player.map((s) => makeUnit(s, 'player', state.map)),
    ...state.map.enemy.map((s) => makeUnit(s, 'enemy', state.map)),
  ];
  state.round = 1;
  state.effects = []; state.floaters = []; state.banner = null;
  state.forecast = null; state.specialMode = false; undoSnapshot = null; state.canUndo = false;
  buildQueue();
  logLine(state.map.name + ' — ' + state.map.objective);
}

function buildQueue() {
  state.queue = state.units.filter((u) => u.hp > 0)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
  state.queueDone = new Set();
}

function setActive(unit) {
  state.activeId = unit.id;
  state.inspectUnit = unit;
  state.cursor = { x: unit.x, y: unit.y };
  state.phase = unit.side === 'player' ? 'player' : 'enemy';
  state.phaseLabel = unit.side === 'player'
    ? 'YOUR TURN — ' + unit.name + ' acts (' + unit.ap + ' AP)'
    : 'ENEMY TURN — ' + unit.name + ' acts';
}

function specialRange(unit) {
  if (unit.cls === 'archer') return [2, 4];
  if (unit.cls === 'mage') return [1, 2];
  if (unit.cls === 'cleric') return [0, 2];
  return [1, 1];
}

function refreshOverlays() {
  const unit = activeUnit();
  state.reachable = []; state.attackTiles = []; state.pathPreview = null;
  if (!unit || unit.hp <= 0 || state.overlay) return;
  if (state.specialMode) {
    state.attackTiles = attackRing(unit.x, unit.y, specialRange(unit));
    return;
  }
  if (unit.ap > 0 && !unit.hasMoved) state.reachable = movementRange(state.map, state.units, unit);
  if (unit.ap > 0 && !unit.hasActed) state.attackTiles = attackRing(unit.x, unit.y, unit.range);
}

function updateForecast(tile) {
  const unit = activeUnit();
  state.forecast = null;
  if (!unit || state.phase !== 'player' || !tile) return;
  const target = unitAt(state.units, tile.x, tile.y);
  if (!target) return;
  const d = manhattan(unit, target);
  if (state.specialMode) {
    const r = specialRange(unit);
    if (target.side !== unit.side && d >= r[0] && d <= r[1] && unit.cls !== 'cleric') {
      state.forecast = { attacker: unit, defender: target, specialName: CLASSES[unit.cls].special,
        fc: forecast(state.map, unit, target, { piercing: unit.cls === 'archer' }) };
    }
    return;
  }
  if (target.side !== unit.side && d >= unit.range[0] && d <= unit.range[1]) {
    state.forecast = { attacker: unit, defender: target, fc: forecast(state.map, unit, target) };
  } else if (unit.cls === 'cleric' && target.side === unit.side && target !== unit && d >= 1 && d <= 2 && target.hp < target.maxHp) {
    state.forecast = { heal: true, attacker: unit, defender: target,
      amount: Math.min(healAmount(unit), target.maxHp - target.hp) };
  }
}

function checkEnd() {
  const playersAlive = state.units.some((u) => u.side === 'player' && u.hp > 0);
  const enemiesAlive = state.units.some((u) => u.side === 'enemy' && u.hp > 0);
  if (enemiesAlive && playersAlive) return false;
  state.phase = 'over';
  state.reachable = []; state.attackTiles = [];
  if (!enemiesAlive) {
    const final = state.mapIndex >= MAPS.length - 1;
    state.phaseLabel = 'VICTORY — ' + state.map.name + ' cleared';
    state.overlay = { kind: 'victory', final, message: final
      ? 'The Ashen Company is routed. All three maps cleared!'
      : state.map.name + ' is yours. The company falls back…' };
    sfx.victory();
  } else {
    state.phaseLabel = 'DEFEAT — the line breaks';
    state.overlay = { kind: 'defeat', message: 'Every hero has fallen at ' + state.map.name + '.' };
    sfx.defeat();
  }
  statusEl.textContent = state.phaseLabel;
  return true;
}

async function animateMove(unit, path) {
  if (state.fast || path.length < 2) { unit.drawX = unit.x; unit.drawY = unit.y; return; }
  const gen = state.gen;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      if (gen !== state.gen) return;
      unit.drawX = from.x + (to.x - from.x) * (s / steps);
      unit.drawY = from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 0.12;
      await wait(18);
    }
  }
  unit.drawX = unit.x; unit.drawY = unit.y;
}

async function doMove(unit, tile) {
  if (unit.side === 'player') {
    undoSnapshot = { unitId: unit.id, x: unit.x, y: unit.y, ap: unit.ap, moved: unit.movedThisTurn };
    state.canUndo = true;
  }
  unit.x = tile.path.at(-1).x; unit.y = tile.path.at(-1).y;
  unit.movedThisTurn += tile.cost;
  unit.hasMoved = true;
  unit.ap -= 1;
  sfx.move();
  const terrain = terrainAt(state.map, unit.x, unit.y);
  logLine(unit.name + ' moves to ' + terrain.name.toLowerCase() + ' (' + tile.cost + ' movement).');
  refreshOverlays();
  await animateMove(unit, tile.path);
}

function addFloater(unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, t: 0, dur: 1.25 });
}

async function strike(attacker, defender, opts = {}) {
  const fc = forecast(state.map, attacker, defender, opts);
  const ranged = manhattan(attacker, defender) > 1 || attacker.cls === 'mage' || attacker.cls === 'cleric';
  if (ranged) {
    state.effects.push({ kind: 'projectile', x: attacker.x, y: attacker.y, x2: defender.x, y2: defender.y,
      t: 0, dur: state.fast ? 0.01 : 0.42, color: attacker.cls === 'mage' ? '#c07aff' : '#ffd75e',
      magic: attacker.cls === 'mage' });
    if (attacker.cls === 'mage') sfx.magic(); else sfx.shoot();
  } else {
    state.effects.push({ kind: 'slash', x: defender.x, y: defender.y, t: 0, dur: state.fast ? 0.01 : 0.34, color: '#fff3c4' });
    sfx.swing();
  }
  await wait(ranged ? 430 : 300);
  const roll = rollAttack(rng, fc);
  if (!roll.hit) {
    sfx.miss();
    addFloater(defender, 'MISS', '#c9bfa5');
    const why = fc.notes.find((n) => n.includes('hit')) || 'the blow goes wide';
    logLine(attacker.name + ' misses ' + defender.name + ' — ' + why + '.');
    return { hit: false, killed: false };
  }
  const wasAlive = defender.hp > 0;
  defender.hp = Math.max(0, defender.hp - roll.dmg);
  defender.shakeT = 0.3;
  if (attacker.side === 'player') state.stats.dealt += roll.dmg; else state.stats.taken += roll.dmg;
  state.effects.push({ kind: 'burst', x: defender.x, y: defender.y, t: 0, dur: state.fast ? 0.01 : 0.45,
    color: roll.crit ? '#ffe27a' : '#ff9a3c', seed: rng.next() * 3 });
  if (roll.crit) sfx.crit(); else sfx.hit();
  addFloater(defender, (roll.crit ? 'CRIT ' : '') + '-' + roll.dmg, roll.crit ? '#ffe27a' : '#ffb84d');
  logLine(attacker.name + (roll.crit ? ' crits ' : ' hits ') + defender.name + ' for ' + roll.dmg +
    (defender.hp > 0 ? ' (' + defender.hp + ' HP left).' : ' — ' + defender.name + ' falls!'));
  if (defender.hp <= 0 && wasAlive) {
    sfx.death();
    if (defender.side === 'enemy') state.stats.kills++;
    state.queueDone.add(defender.id);
  }
  await wait(320);
  return { hit: true, killed: defender.hp <= 0, dmg: roll.dmg };
}

async function doAttack(attacker, defender, opts = {}) {
  attacker.hasActed = true;
  attacker.ap -= 1;
  undoSnapshot = null; state.canUndo = false;
  const result = await strike(attacker, defender, opts);
  // Ember splash: a mage's blast scorches enemies standing beside the target.
  if (attacker.cls === 'mage' && result.hit && !opts.special) {
    for (const bystander of state.units.filter((u) => u.hp > 0 && u.side !== attacker.side && u !== defender && manhattan(defender, u) <= 1)) {
      const splash = Math.max(1, Math.floor(result.dmg / 2));
      bystander.hp = Math.max(0, bystander.hp - splash);
      addFloater(bystander, '-' + splash, '#ff9a3c');
      logLine('Ember splash scorches ' + bystander.name + ' for ' + splash + '.');
      if (bystander.hp <= 0) { if (bystander.side === 'enemy') state.stats.kills++; state.queueDone.add(bystander.id); }
    }
  }
  if (checkEnd()) return;
  // Counterattack from a surviving defender in range, once per round.
  if (defender.hp > 0 && !opts.noCounter) {
    const back = manhattan(defender, attacker);
    if (back >= defender.range[0] && back <= defender.range[1] && defender.counterReady) {
      defender.counterReady = false;
      logLine(defender.name + ' counterattacks!');
      await strike(defender, attacker, { noCounter: true });
      checkEnd();
    }
  }
}

async function doHeal(cleric, target) {
  cleric.hasActed = true;
  cleric.ap -= 1;
  undoSnapshot = null; state.canUndo = false;
  const amount = Math.min(healAmount(cleric), target.maxHp - target.hp);
  target.hp += amount;
  sfx.heal();
  state.effects.push({ kind: 'ring', x: target.x, y: target.y, t: 0, dur: state.fast ? 0.01 : 0.6, color: '#8dff9a' });
  addFloater(target, '+' + amount, '#8dff9a');
  logLine(cleric.name + ' mends ' + target.name + ' for ' + amount + ' HP.');
  await wait(380);
}

async function doSpecial(unit, targetTile) {
  unit.hasActed = true;
  unit.ap -= 1;
  unit.cooldown = 3;
  state.specialMode = false;
  undoSnapshot = null; state.canUndo = false;
  const target = targetTile ? unitAt(state.units, targetTile.x, targetTile.y) : null;
  logLine(unit.name + ' unleashes ' + CLASSES[unit.cls].special + '!');
  if (unit.cls === 'blade') {
    for (const foe of targetsInRange(state.units, unit, [1, 1])) await strike(unit, foe, { noCounter: true });
  } else if (unit.cls === 'archer' && target) {
    await strike(unit, target, { piercing: true, noCounter: true });
  } else if (unit.cls === 'mage' && targetTile) {
    state.effects.push({ kind: 'burst', x: targetTile.x, y: targetTile.y, t: 0, dur: state.fast ? 0.01 : 0.6, color: '#ff9a3c', seed: 0.7 });
    sfx.magic();
    const caught = state.units.filter((u) => u.hp > 0 && u.side !== unit.side &&
      Math.abs(u.x - targetTile.x) + Math.abs(u.y - targetTile.y) <= 1);
    for (const foe of caught) await strike(unit, foe, { noCounter: true });
    if (!caught.length) logLine('The nova scorches empty ground.');
  } else if (unit.cls === 'rider' && target) {
    const result = await strike(unit, target, {});
    if (result.hit && target.hp > 0 && unit.hp > 0) {
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      const nx = target.x + dx, ny = target.y + dy;
      if (nx >= 0 && ny >= 0 && nx < 12 && ny < 8 && !unitAt(state.units, nx, ny) &&
          Number.isFinite(terrainAt(state.map, nx, ny).moveCost)) {
        target.x = nx; target.y = ny; target.drawX = nx; target.drawY = ny;
        logLine(target.name + ' is shoved back by the trample!');
      }
    }
  } else if (unit.cls === 'cleric') {
    sfx.heal();
    for (const ally of state.units.filter((u) => u.hp > 0 && u.side === unit.side && manhattan(unit, u) <= 2)) {
      const amount = Math.min(healAmount(unit), ally.maxHp - ally.hp);
      if (amount > 0) {
        ally.hp += amount;
        addFloater(ally, '+' + amount, '#8dff9a');
        state.effects.push({ kind: 'ring', x: ally.x, y: ally.y, t: 0, dur: state.fast ? 0.01 : 0.6, color: '#8dff9a' });
      }
    }
    logLine('Radiant light mends every nearby ally.');
    await wait(420);
  }
  checkEnd();
}

async function runEnemyActivation(unit, gen) {
  await wait(520);
  while (unit.ap > 0 && unit.hp > 0 && gen === state.gen && state.phase === 'enemy') {
    const action = chooseEnemyAction(state, unit);
    if (action.type === 'move') {
      const tile = movementRange(state.map, state.units, unit)
        .find((t) => t.x === action.path.at(-1).x && t.y === action.path.at(-1).y);
      if (!tile) break;
      await doMove(unit, tile);
    } else if (action.type === 'attack') {
      await doAttack(unit, action.target);
    } else if (action.type === 'heal') {
      await doHeal(unit, action.target);
    } else if (action.type === 'special') {
      await doSpecial(unit, { x: action.target.x, y: action.target.y });
    } else break;
    if (state.phase === 'over') return;
    await wait(260);
  }
}

async function startActivation(unit) {
  unit.ap = 2;
  unit.movedThisTurn = 0;
  unit.hasMoved = false;
  unit.hasActed = false;
  if (glyphAt(state.map, unit.x, unit.y) === '+' && unit.hp < unit.maxHp) {
    const healed = Math.min(4, unit.maxHp - unit.hp);
    unit.hp += healed;
    addFloater(unit, '+' + healed, '#8dff9a');
    logLine(unit.name + ' rests in the fort and recovers ' + healed + ' HP.');
  }
  setActive(unit);
  state.specialMode = false;
  undoSnapshot = null; state.canUndo = false;
  state.forecast = null;
  refreshOverlays();
  statusEl.textContent = state.phaseLabel;
  if (unit.side === 'enemy') {
    announce('⚔ ENEMY TURN — ' + unit.name + ' acts', true);
    sfx.turn();
    state.busy = true;
    const gen = state.gen;
    await runEnemyActivation(unit, gen);
    state.busy = false;
    if (gen === state.gen && state.phase !== 'over') endActivation();
  } else {
    sfx.select();
  }
}

function endActivation() {
  const unit = activeUnit();
  if (unit) state.queueDone.add(unit.id);
  state.banner = null;
  if (checkEnd()) return;
  const nextIdInQueue = state.queue.find((id) => {
    const u = state.units.find((x) => x.id === id);
    return u && u.hp > 0 && !state.queueDone.has(id);
  });
  if (nextIdInQueue !== undefined) {
    startActivation(state.units.find((u) => u.id === nextIdInQueue));
    return;
  }
  // New round: initiative re-rolled by speed, counters and cooldowns refresh.
  state.round++;
  for (const u of state.units) {
    u.counterReady = true;
    if (u.cooldown > 0) u.cooldown--;
  }
  buildQueue();
  announce('— ROUND ' + state.round + ' —');
  logLine('Round ' + state.round + ' begins. Turn order refreshes.');
  const first = state.units.find((u) => u.id === state.queue[0]);
  if (first) startActivation(first);
}

async function afterPlayerAction() {
  refreshOverlays();
  const unit = activeUnit();
  if (!unit || state.phase === 'over') return;
  setActive(unit); // refresh AP in the phase label
  refreshOverlays();
  if (unit.ap <= 0) {
    await wait(240);
    if (state.phase !== 'over') endActivation();
  }
}

async function playerClickTile(tile) {
  const unit = activeUnit();
  if (!unit || state.phase !== 'player' || state.busy || state.overlay) return;
  state.cursor = tile;
  const target = unitAt(state.units, tile.x, tile.y);
  if (target) state.inspectUnit = target;
  if (unit.ap <= 0) return;
  state.busy = true;
  try {
    if (state.specialMode) {
      if (unit.hasActed || unit.cooldown > 0) { state.specialMode = false; refreshOverlays(); return; }
      const r = specialRange(unit);
      const d = manhattan(unit, tile);
      const valid = unit.cls === 'cleric' ? true
        : unit.cls === 'blade' ? targetsInRange(state.units, unit, [1, 1]).length > 0
        : d >= r[0] && d <= r[1] && (unit.cls === 'mage' || (target && target.side !== unit.side));
      if (valid) { await doSpecial(unit, tile); await afterPlayerAction(); }
      else { state.specialMode = false; refreshOverlays(); }
      return;
    }
    const d = target ? manhattan(unit, target) : -1;
    if (target && target.side !== unit.side && !unit.hasActed && d >= unit.range[0] && d <= unit.range[1]) {
      await doAttack(unit, target);
      await afterPlayerAction();
    } else if (target && unit.cls === 'cleric' && !unit.hasActed && target.side === unit.side && target !== unit && d >= 1 && d <= 2 && target.hp < target.maxHp) {
      await doHeal(unit, target);
      await afterPlayerAction();
    } else {
      const dest = state.reachable.find((t) => t.x === tile.x && t.y === tile.y && t.cost > 0);
      if (dest) { await doMove(unit, dest); await afterPlayerAction(); }
    }
  } finally {
    state.busy = false;
    updateForecast(tile);
  }
}

function pressButton(id) {
  const unit = activeUnit();
  if (id === 'start') {
    state.overlay = null;
    sfx.turn();
    if (state.phase === 'title' || !unit) {
      const first = state.units.find((u) => u.id === state.queue[0]);
      if (first) startActivation(first);
    } else refreshOverlays();
  } else if (id === 'next') {
    state.overlay = null;
    loadMap(state.mapIndex + 1);
    announce('⚔ ' + state.map.name.toUpperCase());
    const first = state.units.find((u) => u.id === state.queue[0]);
    if (first) startActivation(first);
  } else if (id === 'restart') {
    const wasFinalVictory = state.overlay && state.overlay.kind === 'victory' && state.overlay.final;
    state.overlay = null;
    if (wasFinalVictory) state.stats = { dealt: 0, taken: 0, kills: 0 };
    loadMap(wasFinalVictory ? 0 : state.mapIndex);
    const first = state.units.find((u) => u.id === state.queue[0]);
    if (first) startActivation(first);
  } else if (id === 'special' && unit && state.phase === 'player' && !state.busy) {
    // The keyboard path must obey the same gates the button shows: one action
    // per activation, and the special's cooldown.
    if (unit.ap <= 0 || unit.hasActed || unit.cooldown > 0) {
      state.hintTitle = CLASSES[unit.cls].special.toUpperCase();
      state.hint = unit.cooldown > 0
        ? CLASSES[unit.cls].special + ' is ready in ' + unit.cooldown + ' round' + (unit.cooldown > 1 ? 's.' : '.')
        : unit.name + ' has already acted this activation.';
      return;
    }
    if (unit.cls === 'blade' && !targetsInRange(state.units, unit, [1, 1]).length) {
      state.hintTitle = 'CLEAVE';
      state.hint = 'No enemy stands beside ' + unit.name + ' — move adjacent first, then press F.';
      return;
    }
    if (unit.cls === 'cleric' &&
        !state.units.some((u) => u.hp > 0 && u.side === unit.side && u.hp < u.maxHp && manhattan(unit, u) <= 2)) {
      state.hintTitle = 'RADIANT MEND';
      state.hint = 'No wounded ally stands within 2 tiles of ' + unit.name + '.';
      return;
    }
    if (unit.cls === 'cleric' || unit.cls === 'blade') {
      state.busy = true;
      doSpecial(unit, { x: unit.x, y: unit.y }).then(afterPlayerAction).finally(() => { state.busy = false; });
    } else {
      state.specialMode = !state.specialMode;
      state.hintTitle = CLASSES[unit.cls].special.toUpperCase();
      state.hint = CLASSES[unit.cls].specialText + '. Click a red-bracketed target (Esc cancels).';
      refreshOverlays();
    }
  } else if (id === 'undo' && unit && undoSnapshot && undoSnapshot.unitId === unit.id && !state.busy) {
    unit.x = undoSnapshot.x; unit.y = undoSnapshot.y;
    unit.drawX = unit.x; unit.drawY = unit.y;
    unit.ap = undoSnapshot.ap; unit.movedThisTurn = undoSnapshot.moved; unit.hasMoved = false;
    undoSnapshot = null; state.canUndo = false;
    logLine(unit.name + ' undoes the move.');
    setActive(unit);
    refreshOverlays();
  } else if (id === 'end' && unit && state.phase === 'player' && !state.busy) {
    logLine(unit.name + ' ends the turn with ' + unit.ap + ' AP unspent.');
    endActivation();
  }
}

function onMove({ px, py }) {
  const tile = tileAtPixel(px, py);
  if (!tile || state.frozen) return;
  state.cursor = tile;
  const hovered = unitAt(state.units, tile.x, tile.y);
  if (hovered) state.inspectUnit = hovered;
  else if (activeUnit()) state.inspectUnit = activeUnit();
  const dest = state.reachable.find((t) => t.x === tile.x && t.y === tile.y && t.cost > 0);
  state.pathPreview = dest && state.phase === 'player' ? dest.path : null;
  updateForecast(tile);
}

function onClick({ px, py }) {
  const button = [...state.buttons].reverse()
    .find((b) => b.enabled && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (button) { pressButton(button.id); return; }
  const tile = tileAtPixel(px, py);
  if (tile) playerClickTile(tile);
}

function onKey(code) {
  if (state.frozen) return;
  const moveCursor = (dx, dy) => {
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(7, state.cursor.y + dy)),
    };
    onMove({ px: 24 + (state.cursor.x + 0.5) * 62, py: 112 + (state.cursor.y + 0.5) * 62 });
  };
  if (code === 'ArrowLeft' || code === 'KeyA') moveCursor(-1, 0);
  else if (code === 'ArrowRight' || code === 'KeyD') moveCursor(1, 0);
  else if (code === 'ArrowUp' || code === 'KeyW') moveCursor(0, -1);
  else if (code === 'ArrowDown' || code === 'KeyS') moveCursor(0, 1);
  else if (code === 'Enter') {
    if (state.overlay) pressButton(state.overlay.kind === 'victory' || state.overlay.kind === 'defeat'
      ? (state.overlay.kind === 'victory' && !state.overlay.final ? 'next' : 'restart') : 'start');
    else playerClickTile(state.cursor);
  } else if (code === 'Space') pressButton('end');
  else if (code === 'KeyF') pressButton('special');
  else if (code === 'KeyU') pressButton('undo');
  else if (code === 'KeyM') { setMuted(!isMuted()); logLine(isMuted() ? 'Sound muted.' : 'Sound on.'); }
  else if (code === 'KeyH') {
    if (state.overlay && state.overlay.kind === 'help') pressButton('start');
    else if (!state.overlay) state.overlay = { kind: 'help' };
  } else if (code === 'KeyR' && !state.busy) pressButton('restart');
  else if (code === 'Escape') {
    if (state.specialMode) { state.specialMode = false; refreshOverlays(); }
    else if (state.overlay && state.overlay.kind === 'help') pressButton('start');
  }
}

// Headless self-play for verification: the AI drives both sides through all three maps.
async function runAutotest() {
  state.overlay = null;
  loadMap(0);
  const first = state.units.find((u) => u.id === state.queue[0]);
  startActivation(first);
  let steps = 0;
  while (steps++ < 4000) {
    await wait(1);
    if (state.overlay && state.overlay.kind === 'victory') {
      if (state.overlay.final) break;
      pressButton('next');
      continue;
    }
    if (state.overlay && state.overlay.kind === 'defeat') break;
    const unit = activeUnit();
    if (!unit || state.busy || state.phase !== 'player') continue;
    // Mirror the board so the enemy AI logic can drive the player side too.
    const mirrored = state.units.map((u) => ({ ...u, side: u.side === 'player' ? 'enemy' : 'player' }));
    const mirrorUnit = mirrored.find((u) => u.id === unit.id);
    const action = chooseEnemyAction({ map: state.map, units: mirrored }, mirrorUnit);
    state.busy = true;
    try {
      if (action.type === 'move') {
        const tile = movementRange(state.map, state.units, unit)
          .find((t) => t.x === action.path.at(-1).x && t.y === action.path.at(-1).y);
        if (tile) await doMove(unit, tile); else unit.ap = 0;
      } else if (action.type === 'attack') {
        await doAttack(unit, state.units.find((u) => u.id === action.target.id));
      } else if (action.type === 'heal') {
        await doHeal(unit, state.units.find((u) => u.id === action.target.id));
      } else if (action.type === 'special') {
        await doSpecial(unit, { x: action.target.x, y: action.target.y });
      } else unit.ap = 0;
    } finally { state.busy = false; }
    if (state.phase !== 'over' && unit.ap <= 0) endActivation();
    else if (state.phase !== 'over') refreshOverlays();
  }
  const result = {
    overlay: state.overlay ? state.overlay.kind : 'none',
    final: !!(state.overlay && state.overlay.final),
    mapIndex: state.mapIndex, round: state.round, steps,
    stats: state.stats,
    playersAlive: state.units.filter((u) => u.side === 'player' && u.hp > 0).length,
  };
  window.__autotest = result;
  document.title = 'AUTOTEST ' + JSON.stringify(result);
  statusEl.textContent = document.title;
}

function tick(now) {
  const dt = Math.min(0.05, (now - (tick.last || now)) / 1000);
  tick.last = now;
  if (!state.frozen) {
    state.time += dt;
    for (const fx of state.effects) fx.t += dt;
    state.effects = state.effects.filter((fx) => fx.t < fx.dur);
    for (const fl of state.floaters) fl.t += dt;
    state.floaters = state.floaters.filter((fl) => fl.t < fl.dur);
    if (state.banner) { state.banner.t += dt; if (state.banner.t > 1.7) state.banner = null; }
    for (const u of state.units) {
      if (u.shakeT > 0) {
        u.shakeT -= dt;
        u.drawX = u.x + (Math.random() - 0.5) * 0.14;
        if (u.shakeT <= 0) u.drawX = u.x;
      }
    }
  }
  drawInterface(ctx, state, state.frozen ? 1.2 : state.time);
  drawBoard(ctx, state, state.frozen ? 1.2 : state.time);
  drawOverlay(ctx, state);
  requestAnimationFrame(tick);
}

loadMap(0);
const firstUnit = state.units.find((u) => u.id === state.queue[0]);
if (firstUnit) { firstUnit.ap = 2; setActive(firstUnit); }
state.phase = 'title';
state.phaseLabel = 'Turn order: fastest acts first — Joren the Rider opens';
refreshOverlays();
if (params.get('shot')) {
  applyShot(state, params.get('shot'), { loadMap, setActive, refreshOverlays });
}
attachInput(canvas, { onMove, onClick, onKey });
window.EMBERLINE = { state, pressButton, playerClickTile, loadMap, startActivation, endActivation };
requestAnimationFrame(tick);
if (params.has('autotest')) runAutotest();
