// Deterministic screenshot setups (?shot=cover|planning|enemy|victory&seed=N).
// Each arranges a real mid-battle state through the same state the game itself uses,
// then freezes it: overlays, forecast, effects and log are exactly what a player would see.
import { forecast } from './combat.js';

function place(state, name, x, y, hp) {
  const unit = state.units.find((u) => u.name === name);
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

// Everyone ahead of the active unit in initiative has already acted this round:
// mark them done so the ribbon checkmarks and dimmed figures tell the truth.
function markActedBefore(state, unit) {
  const at = state.queue.indexOf(unit.id);
  state.queueDone = new Set(state.queue.slice(0, Math.max(0, at)));
}

export function applyShot(state, shot, helpers) {
  state.frozen = true;
  state.overlay = null;
  if (shot === 'cover') {
    helpers.loadMap(1); // Bannerfall Ruins, mid-battle
    const mira = place(state, 'Mira', 5, 4, 24);
    place(state, 'Tobin', 4, 3, 21);
    place(state, 'Sable', 4, 5, 15);
    const joren = place(state, 'Joren', 6, 6, 27);
    place(state, 'Odette', 2, 4, 22);
    const ghor = place(state, 'Warden Ghor', 6, 4, 19);
    place(state, 'Skirmisher Vex', 6, 3, 14);
    place(state, 'Hexer Ilsa', 6, 5, 19);
    place(state, 'Lancer Rho', 7, 6, 16);
    place(state, 'Ash Acolyte', 9, 4, 22);
    place(state, 'Marauder Pell', 8, 3, 26);
    state.round = 3;
    mira.ap = 2;
    helpers.setActive(mira);
    markActedBefore(state, mira);
    state.cursor = { x: 6, y: 4 };
    state.inspectUnit = ghor;
    state.forecast = { attacker: mira, defender: ghor, fc: forecast(state.map, mira, ghor) };
    state.pathPreview = null;
    state.effects.push(
      { kind: 'projectile', x: 4, y: 3, x2: 6, y2: 3, t: 0.55, dur: 1, color: '#ffd75e' },
      { kind: 'ring', x: 8, y: 3, t: 0.35, dur: 1, color: '#8dff9a' },
      { kind: 'slash', x: 7, y: 6, t: 0.35, dur: 1, color: '#fff3c4' },
    );
    state.floaters.push(
      { x: 6, y: 3, text: '-7', color: '#ffb84d', t: 0.25, dur: 1.4 },
    );
    state.log = [
      'Round 3 — Joren charges Lancer Rho for 11 (charge +3 ATK).',
      'Tobin hits Skirmisher Vex for 7. Forest cover nearly saved her.',
      'Ash Acolyte mends Marauder Pell back to 26 HP.',
      'Mira to act: 2 AP. Warden Ghor is in sword range.',
    ];
    state.hintTitle = 'ORDERS';
    void joren;
  } else if (shot === 'planning') {
    helpers.loadMap(0); // Ford of Cinders, planning the crossing
    const sable = place(state, 'Sable', 4, 5, 19);
    place(state, 'Mira', 6, 3, 30);
    place(state, 'Tobin', 3, 2, 21);
    place(state, 'Joren', 5, 6, 27);
    place(state, 'Odette', 3, 4, 22);
    const karg = place(state, 'Brute Karg', 6, 5, 30);
    place(state, 'Skirmisher Vex', 8, 2, 21);
    place(state, 'Hexer Ilsa', 8, 5, 19);
    place(state, 'Lancer Rho', 8, 6, 27);
    place(state, 'Marauder Pell', 9, 4, 30);
    state.round = 2;
    sable.ap = 2;
    helpers.setActive(sable);
    markActedBefore(state, sable);
    state.cursor = { x: 6, y: 5 };
    state.inspectUnit = karg;
    state.forecast = { attacker: sable, defender: karg, fc: forecast(state.map, sable, karg) };
    state.pathPreview = [{ x: 4, y: 5 }, { x: 5, y: 5 }];
    state.log = [
      'Round 2 — Mira holds the bridgehead.',
      'Joren eyes the forest flank south of the river.',
      'Sable to act: ember magic halves Brute Karg’s defence.',
    ];
  } else if (shot === 'enemy') {
    helpers.loadMap(1);
    place(state, 'Mira', 6, 4, 17);
    place(state, 'Tobin', 4, 4, 12);
    place(state, 'Sable', 5, 5, 19);
    place(state, 'Joren', 6, 6, 20);
    place(state, 'Odette', 3, 4, 22);
    const ilsa = place(state, 'Hexer Ilsa', 7, 5, 13);
    place(state, 'Warden Ghor', 7, 4, 22);
    place(state, 'Skirmisher Vex', 6, 3, 21);
    place(state, 'Lancer Rho', 7, 6, 27);
    place(state, 'Ash Acolyte', 9, 4, 18);
    place(state, 'Marauder Pell', 8, 3, 30);
    state.round = 4;
    ilsa.ap = 1;
    helpers.setActive(ilsa);
    markActedBefore(state, ilsa);
    state.phase = 'enemy';
    state.phaseLabel = 'ENEMY TURN — the Ashen Company acts';
    state.banner = { text: '⚔ ENEMY TURN — Hexer Ilsa casts!', enemy: true, t: 0 };
    state.inspectUnit = ilsa;
    state.cursor = { x: 6, y: 4 };
    state.effects.push(
      { kind: 'projectile', x: 7, y: 5, x2: 6, y2: 4, t: 0.62, dur: 1, color: '#c07aff', magic: true },
      { kind: 'burst', x: 6, y: 4, t: 0.3, dur: 1, color: '#ff9a3c', seed: 1.3 },
      { kind: 'slash', x: 7, y: 4, t: 0.4, dur: 1, color: '#ff8a70' },
    );
    state.floaters.push(
      { x: 6, y: 4, text: '-9', color: '#ff5a4d', t: 0.1, dur: 1.4, dx: -34, dy: 62 },
      { x: 7, y: 4, text: 'COUNTER -8', color: '#ffe27a', t: 0.45, dur: 1.4, dx: 34 },
    );
    state.log = [
      'Warden Ghor hits Mira for 5. Mira counterattacks for 8!',
      'Skirmisher Vex misses Tobin — forest cover -20% hit.',
      'Hexer Ilsa casts Ember Nova at Mira…',
    ];
    state.hintTitle = 'ENEMY TURN';
    state.hint = 'The Ashen Company hunts your wounded and ends its moves on cover. Watch the turn order: Joren opens round 5 beside Lancer Rho.';
  } else if (shot === 'victory') {
    helpers.loadMap(2); // The Ember Throne, taken
    place(state, 'Mira', 8, 4, 18);
    place(state, 'Tobin', 7, 3, 14);
    place(state, 'Sable', 7, 5, 11);
    place(state, 'Joren', 8, 3, 21);
    place(state, 'Odette', 6, 4, 22);
    for (const u of state.units) if (u.side === 'enemy') u.hp = 0;
    state.round = 7;
    state.stats = { dealt: 548, taken: 336, kills: 18 };
    helpers.setActive(state.units.find((u) => u.name === 'Mira'));
    state.phase = 'over';
    state.phaseLabel = 'VICTORY — the Ember Throne is taken';
    state.overlay = { kind: 'victory', final: true, message: 'The Ashen Company is routed. All three maps cleared!' };
    state.log = [
      'Joren tramples the Throne Guard — the last of the company falls!',
      'Odette’s Radiant Mend keeps every hero standing.',
      'Victory in 7 rounds. The ember line holds.',
    ];
  }
  helpers.refreshOverlays();
  if (shot === 'enemy' || shot === 'victory') { state.reachable = []; state.attackTiles = []; state.pathPreview = null; }
}
