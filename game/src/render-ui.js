// Interface rendering: title and turn-order ribbon, unit card, damage forecast panel,
// action buttons, battle log, and the title / help / victory / defeat overlays.
import { BOARD, CLASSES, PANEL, SHORTCUTS, VIEW } from './config.js';
import { glyphAt, terrainAt } from './grid.js';
import { roundedRect } from './render-board.js';
import { drawHpBar, drawUnitFigure } from './render-units.js';

const INK = '#f4ead2';
const DIM = '#c9bfa5';
const GOLD = '#ffd75e';

export function fitFont(ctx, text, maxWidth, weight, startSize) {
  let size = startSize;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxWidth && size > 9) {
    size -= 0.5;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  }
  return size;
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return Math.min(lines.length, maxLines);
}

function panelBox(ctx, x, y, w, h, fill = 'rgba(24,28,40,0.94)') {
  ctx.save();
  ctx.fillStyle = fill;
  roundedRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,77,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function drawButton(ctx, state, id, x, y, w, h, label, enabled = true, primary = false) {
  state.buttons.push({ id, x, y, w, h, enabled });
  ctx.save();
  ctx.fillStyle = !enabled ? 'rgba(70,74,88,0.85)' : primary ? '#b8860b' : '#2e4a73';
  roundedRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = enabled ? GOLD : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = enabled ? '#fff6d8' : '#9aa0b0';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fitFont(ctx, label, w - 14, '800', 16);
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawTurnRibbon(ctx, state, t) {
  const x0 = 468, width = VIEW.w - x0 - 24;
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TURN ORDER · ROUND ' + state.round, x0, 22);
  ctx.fillStyle = DIM;
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.phaseLabel, x0 + width, 22);
  const order = state.queue.map((id) => state.units.find((u) => u.id === id)).filter(Boolean);
  const chipW = Math.min(66, width / Math.max(1, order.length));
  order.forEach((unit, i) => {
    const cx = x0 + i * chipW;
    const active = unit.id === state.activeId;
    const done = state.queueDone.has(unit.id);
    ctx.fillStyle = active ? 'rgba(120,88,10,0.95)' : unit.side === 'player' ? 'rgba(23,58,96,0.92)' : 'rgba(96,28,28,0.92)';
    roundedRect(ctx, cx + 2, 34, chipW - 4, 62, 9); ctx.fill();
    ctx.strokeStyle = active ? GOLD : 'rgba(244,234,210,0.4)';
    ctx.lineWidth = active ? 2.6 : 1.2; ctx.stroke();
    ctx.save();
    if (unit.hp <= 0 || done) ctx.globalAlpha = 0.45;
    drawUnitFigure(ctx, unit, cx + chipW / 2, 62, 46, unit.side === 'player' ? 1 : -1, state.frozen ? 1.2 : t);
    ctx.restore();
    if (unit.hp > 0) drawHpBar(ctx, unit, cx + chipW / 2, 86, chipW - 14);
    else {
      ctx.fillStyle = '#ff8a70'; ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillText('✕', cx + chipW / 2, 90);
    }
    if (done && unit.hp > 0 && !active) { // already acted this round
      ctx.fillStyle = '#8dff9a';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('✓', cx + chipW - 6, 44);
    }
    if (active) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(cx + chipW / 2 - 7, 26);
      ctx.lineTo(cx + chipW / 2 + 7, 26);
      ctx.lineTo(cx + chipW / 2, 34);
      ctx.closePath(); ctx.fill();
    }
  });
  ctx.restore();
}

function drawUnitCard(ctx, state, t) {
  const { x, y, w } = PANEL;
  const unit = state.inspectUnit || state.units.find((u) => u.id === state.activeId);
  panelBox(ctx, x, y + 58, w, 132);
  if (!unit) return;
  const cls = CLASSES[unit.cls];
  drawUnitFigure(ctx, unit, x + 52, y + 122, 78, unit.side === 'player' ? 1 : -1, state.frozen ? 1.2 : t);
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = unit.side === 'player' ? '#9fd0ff' : '#ffb09a';
  fitFont(ctx, unit.name, 250, '900', 24);
  ctx.fillText(unit.name, x + 102, y + 82);
  ctx.fillStyle = INK;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(cls.label + ' · ' + (unit.side === 'player' ? 'Emberline' : 'Ashen Company') + ' · ' + cls.weapon, x + 102, y + 106);
  // HP bar with numbers.
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundedRect(ctx, x + 102, y + 118, 200, 15, 5); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffb84d' : '#ff5a4d';
  if (frac > 0) { roundedRect(ctx, x + 102, y + 118, 200 * frac, 15, 5); ctx.fill(); }
  ctx.fillStyle = '#10131c';
  ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HP ' + unit.hp + ' / ' + unit.maxHp, x + 202, y + 126);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 14px system-ui, sans-serif';
  const apText = unit.id === state.activeId ? 'AP ' + '●'.repeat(unit.ap) + '○'.repeat(Math.max(0, 2 - unit.ap)) : 'AP —';
  ctx.fillText(apText, x + 316, y + 126);
  ctx.fillStyle = INK;
  ctx.font = '800 15.5px system-ui, sans-serif';
  const stats = `MOV ${unit.mov}   ATK ${unit.atk}   DEF ${unit.def}   SPD ${unit.spd}   RANGE ${unit.range[0]}–${unit.range[1]}   HIT ${unit.hit}%`;
  fitFont(ctx, stats, w - 122, '800', 15.5);
  ctx.fillText(stats, x + 102, y + 150);
  const terrain = terrainAt(state.map, unit.x, unit.y);
  ctx.fillStyle = DIM;
  ctx.font = '700 13.5px system-ui, sans-serif';
  const special = unit.cooldown > 0
    ? `Special ${cls.special}: ready in ${unit.cooldown} round${unit.cooldown > 1 ? 's' : ''}`
    : `Special [F] ${cls.special}: ${cls.specialText}`;
  fitFont(ctx, special + ' · Standing: ' + terrain.name, w - 118, '700', 13.5);
  ctx.fillText(special + ' · Standing: ' + terrain.name, x + 102, y + 172);
  ctx.restore();
}

function drawForecast(ctx, state) {
  const { x, y, w } = PANEL;
  panelBox(ctx, x, y + 198, w, 118, 'rgba(34,26,20,0.95)');
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const f = state.forecast;
  if (f && f.heal) {
    ctx.fillStyle = '#8dff9a';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText('HEAL PREVIEW', x + 16, y + 218);
    ctx.fillStyle = INK; ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(`${f.attacker.name} mends ${f.defender.name}: +${f.amount} HP`, x + 16, y + 246);
    ctx.fillStyle = DIM; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('Healing never misses and draws no counterattack.', x + 16, y + 272);
  } else if (f) {
    const { attacker, defender, fc } = f;
    ctx.fillStyle = GOLD;
    ctx.font = '900 19px system-ui, sans-serif';
    fitFont(ctx, `DAMAGE PREVIEW${f.specialName ? ' · ' + f.specialName.toUpperCase() : ''}`, w - 32, '900', 19);
    ctx.fillText(`DAMAGE PREVIEW${f.specialName ? ' · ' + f.specialName.toUpperCase() : ''}`, x + 16, y + 218);
    ctx.fillStyle = INK; ctx.font = '900 20px system-ui, sans-serif';
    const line = `${attacker.name} → ${defender.name}:  ${fc.dmg} DMG · ${fc.hit}% HIT · ${fc.crit}% CRIT${fc.lethal ? ' · LETHAL!' : ''}`;
    fitFont(ctx, line, w - 32, '900', 20);
    ctx.fillText(line, x + 16, y + 246);
    ctx.fillStyle = fc.counter ? '#ffb09a' : '#8dff9a';
    ctx.font = '800 15.5px system-ui, sans-serif';
    ctx.fillText(fc.counter
      ? `Counterattack: ${fc.counter.dmg} DMG at ${fc.counter.hit}%${fc.counter.lethal ? ' — it would kill you!' : ''}`
      : 'No counterattack: defender cannot reach you.', x + 16, y + 272);
    ctx.fillStyle = DIM; ctx.font = '700 13.5px system-ui, sans-serif';
    wrapText(ctx, fc.notes.length ? 'Why: ' + fc.notes.join(' · ') : 'Why: open ground, no modifiers.', x + 16, y + 296, w - 32, 16, 1);
  } else {
    ctx.fillStyle = GOLD;
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(state.hintTitle || 'ORDERS', x + 16, y + 218);
    ctx.fillStyle = INK; ctx.font = '700 15.5px system-ui, sans-serif';
    wrapText(ctx, state.hint || 'Blue tiles are movement (number = terrain cost). Red brackets are weapon range. Hover an enemy to preview damage before you commit.', x + 16, y + 244, w - 32, 21, 3);
  }
  ctx.restore();
}

export function drawInterface(ctx, state, t) {
  state.buttons = [];
  // Backdrop.
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, state.map.theme.sky);
  grad.addColorStop(0.55, '#141a26');
  grad.addColorStop(1, '#0d1017');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(255,160,60,0.5)';
  for (let i = 0; i < 26; i++) { // drifting embers, deterministic
    const ex = (i * 173 + (state.frozen ? 0 : t * 14)) % VIEW.w;
    const ey = (i * 97 + (state.frozen ? 0 : Math.sin(t + i) * 8)) % VIEW.h;
    ctx.globalAlpha = 0.12 + (i % 5) * 0.05;
    ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Title block: name as specification, then the cause-and-effect caption.
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD;
  ctx.font = '900 33px Georgia, serif';
  ctx.fillText('EMBERLINE TACTICS', 24, 30);
  ctx.fillStyle = INK;
  ctx.font = '800 14.5px system-ui, sans-serif';
  ctx.fillText('Turn-based grid battles: outrange · outflank · hold the ford', 24, 58);
  ctx.fillStyle = '#ffb84d';
  ctx.font = '700 13px system-ui, sans-serif';
  wrapText(ctx, 'Forest cover cuts hit chance → strike from high ground, flank the bridge, break the line.', 24, 80, 428, 16, 2);
  ctx.restore();

  drawTurnRibbon(ctx, state, t);

  // Objective strip above the unit card.
  const { x, y, w } = PANEL;
  panelBox(ctx, x, y, w, 50);
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD; ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(state.map.name, x + 14, y + 16);
  ctx.fillStyle = DIM; ctx.font = '700 12.5px system-ui, sans-serif';
  wrapText(ctx, state.map.objective, x + 14, y + 36, w - 28, 14, 1);
  ctx.restore();

  drawUnitCard(ctx, state, t);
  drawForecast(ctx, state);

  // Action buttons.
  const active = state.units.find((u) => u.id === state.activeId);
  const playerTurn = state.phase === 'player' && active && active.side === 'player';
  const bw = (w - 24) / 3;
  drawButton(ctx, state, 'special', x, y + 324, bw, 42,
    active && active.cooldown > 0 ? `Special (${active.cooldown})` : 'Special [F]',
    playerTurn && active.cooldown <= 0 && active.ap > 0 && !active.hasActed);
  drawButton(ctx, state, 'undo', x + bw + 12, y + 324, bw, 42, 'Undo move [U]', playerTurn && state.canUndo);
  drawButton(ctx, state, 'end', x + (bw + 12) * 2, y + 324, bw, 42, 'End turn [Space]', playerTurn, true);

  // Battle log.
  panelBox(ctx, x, y + 374, w, 122);
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = GOLD; ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('BATTLE LOG', x + 14, y + 388);
  ctx.font = '700 13.5px system-ui, sans-serif';
  state.log.slice(-5).forEach((line, i) => {
    ctx.fillStyle = i === state.log.slice(-5).length - 1 ? INK : DIM;
    fitFont(ctx, line, w - 28, '700', 13.5);
    ctx.fillText(line, x + 14, y + 410 + i * 17);
  });
  ctx.restore();

  // Bottom strip: terrain legend plus every shortcut, inside the canvas edges.
  panelBox(ctx, 24, 622, VIEW.w - 48, 74);
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = INK; ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('TERRAIN  🌲 Forest = cover -20% hit, +2 DEF   ⛰ High ground = +2 ATK, +10% hit   ♜ Fort = +3 DEF, heals 4   🌊 River = impassable, hold the bridge', 40, 644);
  ctx.fillStyle = DIM; ctx.font = '700 13.5px system-ui, sans-serif';
  fitFont(ctx, SHORTCUTS + '   ·   Click blue tile to move, red-bracketed enemy to attack', VIEW.w - 80, '700', 13.5);
  ctx.fillText(SHORTCUTS + '   ·   Click blue tile to move, red-bracketed enemy to attack', 40, 672);
  ctx.restore();
}

function overlayPanel(ctx, title, titleColor) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,14,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 660, h = 392, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(22,26,38,0.97)';
  roundedRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = titleColor;
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  fitFont(ctx, title, w - 60, '900', 44);
  ctx.fillText(title, VIEW.w / 2, y + 56);
  ctx.restore();
  return { x, y, w, h };
}

export function drawOverlay(ctx, state) {
  if (!state.overlay) return;
  const o = state.overlay;
  if (o.kind === 'title' || o.kind === 'help') {
    const box = overlayPanel(ctx, o.kind === 'title' ? 'EMBERLINE TACTICS' : 'HOW TO PLAY', GOLD);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK; ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText('Five heroes. Three maps. One bridge too few.', VIEW.w / 2, box.y + 102);
    ctx.textAlign = 'left'; ctx.font = '700 16.5px system-ui, sans-serif'; ctx.fillStyle = DIM;
    const lines = [
      '• Units act in turn order (fastest first): one move + one action per activation (2 AP).',
      '• Move on blue tiles (number = terrain cost), attack red-bracketed enemies.',
      '• Hover any enemy: damage, hit chance and counterattack preview before you commit.',
      '• Forest cover and forts protect you; high ground and a rider charge hit harder.',
      '• Every class has a special [F]: cleave, piercing shot, nova, trample, radiant mend.',
      '• Defeat the whole Ashen Company to take the map. Lose everyone and the ford falls.',
    ];
    lines.forEach((line, i) => { fitFont(ctx, line, box.w - 90, '700', 16.5); ctx.fillText(line, box.x + 46, box.y + 142 + i * 30); });
    ctx.restore();
    drawButton(ctx, state, 'start', VIEW.w / 2 - 150, box.y + box.h - 76, 300, 52,
      o.kind === 'title' ? '▶  Start battle' : '▶  Back to battle', true, true);
  } else if (o.kind === 'victory' || o.kind === 'defeat') {
    const won = o.kind === 'victory';
    const box = overlayPanel(ctx, won ? (o.final ? '🏆 THE FORD IS YOURS' : '⚔ MAP COMPLETE') : '☠ THE LINE BREAKS',
      won ? '#8dff9a' : '#ff8a70');
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = INK; ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(o.message, VIEW.w / 2, box.y + 112);
    ctx.font = '700 17px system-ui, sans-serif'; ctx.fillStyle = DIM;
    const stats = [
      `Rounds fought: ${state.round}      Heroes standing: ${state.units.filter((u) => u.side === 'player' && u.hp > 0).length} / ${state.units.filter((u) => u.side === 'player').length}`,
      `Damage dealt: ${state.stats.dealt}      Damage taken: ${state.stats.taken}      Enemies felled: ${state.stats.kills}`,
      won && !o.final ? 'The company falls back to stronger ground…' : won ? 'All three maps cleared. The ember line holds.' : 'The Ashen Company takes the crossing.',
    ];
    stats.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, box.y + 162 + i * 34));
    ctx.restore();
    drawButton(ctx, state, won && !o.final ? 'next' : 'restart', VIEW.w / 2 - 170, box.y + box.h - 84, 340, 54,
      won && !o.final ? '▶  Next map' : won ? '↻  Play again' : '↻  Retry map', true, true);
  }
}
