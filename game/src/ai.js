// Enemy AI: one decision at a time. It weighs expected damage, kills, counterattack risk,
// wounded targets and defensive ground, so it flanks into forests and finishes the hurt.
import { forecast, healAmount } from './combat.js';
import { alliesInRange, manhattan, movementRange, targetsInRange, terrainAt } from './grid.js';

function attackScore(map, units, unit, target, from) {
  const ghost = { ...unit, x: from.x, y: from.y, movedThisTurn: unit.movedThisTurn + (from.cost || 0) };
  const fc = forecast(map, ghost, target);
  let score = fc.dmg * (fc.hit / 100) * 10;
  if (fc.lethal) score += 90;                                   // finish a unit outright
  if (target.hp <= target.maxHp * 0.4) score += 18;             // focus the wounded
  if (target.cls === 'cleric' || target.cls === 'mage') score += 12; // hunt soft, dangerous targets
  if (fc.counter) score -= fc.counter.dmg * (fc.counter.hit / 100) * 6;
  if (fc.counter && fc.counter.lethal) score -= 70;             // do not suicide into a counter
  score += terrainAt(map, from.x, from.y).defBonus * 4;         // end the move on good ground
  // Threat: every foe who could reach this tile next activation makes it worse.
  const threat = units.filter((u) => u.hp > 0 && u.side !== unit.side && u !== target &&
    manhattan(from, u) <= u.mov + u.range[1]).length;
  score -= threat * 8;
  return score;
}

export function chooseEnemyAction(state, unit) {
  const { map, units } = state;
  const players = units.filter((u) => u.hp > 0 && u.side === 'player');
  if (!players.length || unit.ap <= 0 || unit.hasActed) return { type: 'wait' };

  // A cleric mends the most wounded ally in reach before it thinks about fighting.
  if (unit.cls === 'cleric') {
    const hurt = alliesInRange(units, unit, [1, 2]).filter((a) => a.hp < a.maxHp - 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) return { type: 'heal', target: hurt };
    if (unit.cooldown <= 0) {
      const wounded = units.filter((u) => u.side === unit.side && u.hp > 0 && u.hp < u.maxHp - 3 && manhattan(unit, u) <= 2);
      if (wounded.length >= 2) return { type: 'special', target: unit };
    }
  }

  // Specials when they clearly pay: a nova or cleave catching two, a piercing shot at armour.
  if (unit.cooldown <= 0) {
    if (unit.cls === 'mage') {
      for (const t of targetsInRange(units, unit, [1, 2])) {
        const caught = players.filter((p) => manhattan(t, p) <= 1).length;
        if (caught >= 2) return { type: 'special', target: t };
      }
    }
    if (unit.cls === 'blade') {
      const adjacent = targetsInRange(units, unit, [1, 1]);
      if (adjacent.length >= 2) return { type: 'special', target: adjacent[0] };
    }
    if (unit.cls === 'archer') {
      const armoured = targetsInRange(units, unit, [2, 4]).find((t) => t.def >= 4);
      if (armoured) return { type: 'special', target: armoured };
    }
  }

  // Best attack available now, or after one move if a second action point remains.
  let best = null;
  const consider = (from, moveFirst) => {
    for (const target of players) {
      const d = manhattan(from, target);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      const score = attackScore(map, units, unit, target, from) - (moveFirst ? 2 : 0);
      if (!best || score > best.score) best = { score, target, from, moveFirst };
    }
  };
  consider({ x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }, false);
  let reachable = [];
  if (unit.ap >= 2 && !unit.hasMoved) {
    reachable = movementRange(map, units, unit);
    for (const tile of reachable) if (tile.cost > 0) consider(tile, true);
  }
  if (best && best.score > 4) {
    if (best.moveFirst) return { type: 'move', path: best.from.path, cost: best.from.cost };
    return { type: 'attack', target: best.target };
  }

  // Nothing worth hitting: advance on the nearest player, ending on cover when possible.
  if (unit.hasMoved) return { type: 'wait' };
  if (!reachable.length) reachable = movementRange(map, units, unit);
  let advance = null;
  for (const tile of reachable) {
    const nearest = Math.min(...players.map((p) => manhattan(tile, p)));
    const threat = players.filter((p) => manhattan(tile, p) <= p.mov + p.range[1]).length;
    const score = -nearest * 10 + terrainAt(map, tile.x, tile.y).defBonus * 5 + tile.cost - threat * 13;
    if (!advance || score > advance.score) advance = { score, tile };
  }
  if (advance && advance.tile.cost > 0) return { type: 'move', path: advance.tile.path, cost: advance.tile.cost };
  return { type: 'wait' };
}

export function aiHealValue(unit) { return healAmount(unit); }
