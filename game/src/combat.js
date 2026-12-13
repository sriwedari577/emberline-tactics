// Combat mathematics: damage forecasts the player can trust, then the roll that resolves them.
// Every modifier is named in the forecast so a miss or a shrug always explains itself.
import { glyphAt, manhattan, terrainAt } from './grid.js';

export function forecast(map, attacker, defender, opts = {}) {
  const notes = [];
  let atk = attacker.atk;
  let hit = attacker.hit;
  if (glyphAt(map, attacker.x, attacker.y) === 'H') { atk += 2; hit += 10; notes.push('high ground +2 ATK, +10% hit'); }
  if (attacker.cls === 'rider' && attacker.movedThisTurn >= 3) { atk += 3; notes.push('charge +3 ATK (moved 3+)'); }
  if (opts.piercing) notes.push('piercing: defence ignored');
  const defTerrain = terrainAt(map, defender.x, defender.y);
  let guard = opts.piercing ? 0 : defender.def + defTerrain.defBonus;
  if (attacker.cls === 'mage' && !opts.piercing) { guard = Math.ceil(guard / 2); notes.push('ember magic halves defence'); }
  if (defTerrain.defBonus > 0 && !opts.piercing) notes.push(defTerrain.name.toLowerCase() + ' cover +' + defTerrain.defBonus + ' DEF');
  if (defTerrain.evade > 0) { hit -= defTerrain.evade; notes.push(defTerrain.name.toLowerCase() + ' cover -' + defTerrain.evade + '% hit'); }
  const dmg = Math.max(1, atk - guard);
  hit = Math.max(5, Math.min(100, hit));
  // Counterattack: a surviving defender strikes back if the attacker stands in its weapon ring.
  let counter = null;
  const back = manhattan(defender, attacker);
  if (!opts.noCounter && back >= defender.range[0] && back <= defender.range[1] && defender.counterReady) {
    const inner = forecast(map, defender, attacker, { noCounter: true });
    counter = { dmg: inner.dmg, hit: inner.hit, lethal: inner.dmg >= attacker.hp };
    const atkTerrain = terrainAt(map, attacker.x, attacker.y);
    if (atkTerrain.defBonus > 0 || atkTerrain.evade > 0) {
      notes.push('your ' + atkTerrain.name.toLowerCase() + ' cover softens the counter');
    }
  }
  return { dmg, hit, crit: attacker.crit, lethal: dmg >= defender.hp, notes, counter };
}

export function rollAttack(rng, fc) {
  if (!rng.chance(fc.hit)) return { hit: false, crit: false, dmg: 0 };
  const crit = rng.chance(fc.crit);
  return { hit: true, crit, dmg: crit ? Math.round(fc.dmg * 1.5) : fc.dmg };
}

export function healAmount(cleric) {
  return 8 + Math.floor(cleric.atk / 2);
}
