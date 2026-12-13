// Board rendering: terrain with readable cover, movement and attack overlays that never hide
// the tiles beneath, unit figures, combat effects and floating damage numbers.
import { BOARD } from './config.js';
import { glyphAt } from './grid.js';
import { tileHash } from './rng.js';
import { drawHpBar, drawUnitFigure } from './render-units.js';

export const tileCenter = (x, y) => ({
  px: BOARD.ox + (x + 0.5) * BOARD.tile,
  py: BOARD.oy + (y + 0.5) * BOARD.tile,
});

export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainTile(ctx, state, x, y, t) {
  const { ox, oy, tile } = BOARD;
  const px = ox + x * tile, py = oy + y * tile;
  const glyph = glyphAt(state.map, x, y);
  const theme = state.map.theme;
  ctx.fillStyle = (x + y) % 2 ? theme.grassA : theme.grassB;
  ctx.fillRect(px, py, tile, tile);
  // Deterministic grass speckles.
  ctx.fillStyle = 'rgba(255,255,220,0.13)';
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (tile - 12);
    const sy = py + 6 + tileHash(x, y, i + 9) * (tile - 12);
    ctx.fillRect(sx, sy, 2.4, 4.5);
  }
  if (glyph === '~' || glyph === '=') {
    ctx.fillStyle = theme.water;
    ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const wy = py + 13 + i * 18 + Math.sin(t * 1.6 + x + i) * 1.6;
      ctx.beginPath();
      ctx.moveTo(px + 7, wy);
      ctx.quadraticCurveTo(px + tile / 2, wy - 5, px + tile - 7, wy);
      ctx.stroke();
    }
    if (glyph === '=') { // bridge planks over the water
      ctx.fillStyle = '#9a6a35';
      ctx.fillRect(px + 3, py + 8, tile - 6, tile - 16);
      ctx.fillStyle = '#7d5527';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 6 + i * 11, py + 8, 3, tile - 16);
      ctx.fillStyle = '#5d3f1c';
      ctx.fillRect(px + 3, py + 6, tile - 6, 5);
      ctx.fillRect(px + 3, py + tile - 11, tile - 6, 5);
    }
  } else if (glyph === 'F') {
    for (const [tx, ty, s] of [[18, 34, 1], [40, 26, 1.15], [30, 46, 0.9]]) {
      ctx.fillStyle = '#5d3f1c';
      ctx.fillRect(px + tx - 2.4, py + ty, 4.8, 10);
      ctx.fillStyle = '#274d2a';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 26 * s);
      ctx.lineTo(px + tx - 12 * s, py + ty + 2);
      ctx.lineTo(px + tx + 12 * s, py + ty + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#35663a';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 26 * s);
      ctx.lineTo(px + tx - 7 * s, py + ty - 6);
      ctx.lineTo(px + tx + 7 * s, py + ty - 6);
      ctx.closePath(); ctx.fill();
    }
  } else if (glyph === 'H') {
    ctx.fillStyle = '#8a7a52';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + tile - 8);
    ctx.lineTo(px + tile / 2, py + 10);
    ctx.lineTo(px + tile - 6, py + tile - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8925f';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2, py + 10);
    ctx.lineTo(px + tile - 6, py + tile - 8);
    ctx.lineTo(px + tile / 2, py + tile - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2 - 7, py + 21);
    ctx.lineTo(px + tile / 2, py + 10);
    ctx.lineTo(px + tile / 2 + 7, py + 21);
    ctx.quadraticCurveTo(px + tile / 2, py + 26, px + tile / 2 - 7, py + 21);
    ctx.fill();
  } else if (glyph === '+') {
    ctx.fillStyle = '#7d7f8a';
    ctx.fillRect(px + 7, py + 16, tile - 14, tile - 24);
    ctx.fillStyle = '#9a9ca8';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 12, py + 8, 8, 12);
    ctx.fillStyle = '#5d5f6a';
    ctx.fillRect(px + tile / 2 - 7, py + 30, 14, tile - 38);
    ctx.strokeStyle = '#4a4c56'; ctx.lineWidth = 1.4;
    ctx.strokeRect(px + 7, py + 16, tile - 14, tile - 24);
    ctx.fillStyle = '#ffd75e'; // banner
    ctx.fillRect(px + tile / 2 - 1, py + 2, 2.4, 14);
    ctx.beginPath();
    ctx.moveTo(px + tile / 2 + 1, py + 2);
    ctx.lineTo(px + tile / 2 + 13, py + 6);
    ctx.lineTo(px + tile / 2 + 1, py + 11);
    ctx.closePath(); ctx.fill();
  } else if (glyph === 'R') {
    ctx.fillStyle = '#6a6d78';
    for (const [rx, ry, rw, rh] of [[8, 26, 26, 30], [28, 14, 28, 42], [20, 34, 22, 22]]) {
      ctx.beginPath();
      ctx.moveTo(px + rx, py + ry + rh);
      ctx.lineTo(px + rx + rw / 2, py + ry);
      ctx.lineTo(px + rx + rw, py + ry + rh);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(px + 42, py + 14); ctx.lineTo(px + 50, py + 34); ctx.lineTo(px + 40, py + 34);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(12,16,10,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function drawOverlays(ctx, state, t) {
  const { ox, oy, tile } = BOARD;
  const pulse = 0.5 + Math.sin(t * 4) * 0.14;
  for (const tileInfo of state.reachable || []) {
    if (tileInfo.cost === 0) continue;
    const px = ox + tileInfo.x * tile, py = oy + tileInfo.y * tile;
    ctx.fillStyle = `rgba(64,156,255,${0.34 * pulse + 0.16})`;
    ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    ctx.strokeStyle = 'rgba(160,214,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(px + 2.5, py + 2.5, tile - 5, tile - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(String(tileInfo.cost), px + tile - 5, py + 4);
  }
  for (const tileInfo of state.attackTiles || []) {
    const px = ox + tileInfo.x * tile, py = oy + tileInfo.y * tile;
    ctx.fillStyle = `rgba(255,64,48,${0.2 * pulse + 0.1})`;
    ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    ctx.strokeStyle = 'rgba(255,110,90,0.95)';
    ctx.lineWidth = 2.2;
    const c = 13; // corner brackets keep the board readable under the range
    for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + tile - 3, py + 3, -1, 1],
                                    [px + 3, py + tile - 3, 1, -1], [px + tile - 3, py + tile - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const c = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = tileCenter(state.pathPreview.at(-1).x, state.pathPreview.at(-1).y);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(end.px, end.py, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Keyboard cursor.
  if (state.cursor) {
    const px = ox + state.cursor.x * tile, py = oy + state.cursor.y * tile;
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    roundedRect(ctx, px + 3, py + 3, tile - 6, tile - 6, 7);
    ctx.stroke();
  }
}

function drawEffects(ctx, state) {
  for (const fx of state.effects) {
    const k = Math.min(1, fx.t / fx.dur);
    if (fx.kind === 'projectile') {
      const x = fx.x + (fx.x2 - fx.x) * k, y = fx.y + (fx.y2 - fx.y) * k - Math.sin(k * Math.PI) * 0.55;
      const c = tileCenter(x, y);
      const tail = tileCenter(x - (fx.x2 - fx.x) * 0.09, y - (fx.y2 - fx.y) * 0.09 + 0.05);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tail.px, tail.py - 14); ctx.lineTo(c.px, c.py - 14); ctx.stroke();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath(); ctx.arc(c.px, c.py - 14, fx.magic ? 7 : 3.6, 0, Math.PI * 2); ctx.fill();
      if (fx.magic) {
        ctx.fillStyle = fx.color;
        ctx.beginPath(); ctx.arc(c.px, c.py - 14, 11 * (0.7 + k * 0.5), 0, Math.PI * 2);
        ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
      }
    } else if (fx.kind === 'slash') {
      const c = tileCenter(fx.x, fx.y);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.beginPath();
      ctx.arc(c.px, c.py - 8, 26, -2.2 + k * 1.6, -0.7 + k * 1.6);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'burst') {
      const c = tileCenter(fx.x, fx.y);
      ctx.fillStyle = fx.color;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + fx.seed;
        const dist = 8 + k * 42;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath();
        ctx.arc(c.px + Math.cos(ang) * dist, c.py - 12 + Math.sin(ang) * dist * 0.8, 3.4 * (1 - k) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'ring') {
      const c = tileCenter(fx.x, fx.y);
      ctx.strokeStyle = fx.color; ctx.lineWidth = 3.4;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(c.px, c.py + 16, 12 + k * 34, 5 + k * 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  for (const fl of state.floaters) {
    const c = tileCenter(fl.x, fl.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fl.t / fl.dur);
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,10,16,0.85)';
    const yy = c.py - 46 - fl.t * 34 + (fl.dy || 0);
    ctx.strokeText(fl.text, c.px + (fl.dx || 0), yy);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, c.px + (fl.dx || 0), yy);
    ctx.restore();
  }
}

export function drawBoard(ctx, state, t) {
  const { ox, oy, tile, cols, rows } = BOARD;
  // Frame.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#2a2118';
  roundedRect(ctx, ox - 7, oy - 7, cols * tile + 14, rows * tile + 14, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c9a44d'; ctx.lineWidth = 2;
  roundedRect(ctx, ox - 7, oy - 7, cols * tile + 14, rows * tile + 14, 12);
  ctx.stroke();

  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) drawTerrainTile(ctx, state, x, y, t);
  drawOverlays(ctx, state, t);

  const active = state.units.find((u) => u.id === state.activeId);
  if (active && active.hp > 0) {
    const c = tileCenter(active.drawX ?? active.x, active.drawY ?? active.y);
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(c.px, c.py + 24, 26, 9, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    const bounce = Math.sin(t * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(c.px - 8, c.py - 58 + bounce);
    ctx.lineTo(c.px + 8, c.py - 58 + bounce);
    ctx.lineTo(c.px, c.py - 47 + bounce);
    ctx.closePath(); ctx.fill();
  }

  const sorted = [...state.units].filter((u) => u.hp > 0)
    .sort((a, b) => (a.drawY ?? a.y) - (b.drawY ?? b.y));
  for (const unit of sorted) {
    const c = tileCenter(unit.drawX ?? unit.x, unit.drawY ?? unit.y);
    const facing = unit.side === 'player' ? 1 : -1;
    const spent = state.queueDone && state.queueDone.has(unit.id);
    ctx.save();
    if (spent && unit.id !== state.activeId) ctx.globalAlpha = 0.62;
    drawUnitFigure(ctx, unit, c.px, c.py + 4, tile, facing, state.frozen ? 1.2 : t);
    ctx.restore();
    drawHpBar(ctx, unit, c.px, c.py + 24);
    // Action-point pips for the active unit.
    if (unit.id === state.activeId) {
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = i < unit.ap ? '#ffe27a' : 'rgba(255,255,255,0.25)';
        ctx.strokeStyle = 'rgba(10,10,16,0.8)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(c.px - 8 + i * 16, c.py - 40, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
  drawEffects(ctx, state);

  if (state.banner) {
    const bw = 520, bh = 54;
    const bx = ox + (cols * tile - bw) / 2, by = oy + 14;
    ctx.save();
    ctx.fillStyle = state.banner.enemy ? 'rgba(90,18,18,0.92)' : 'rgba(18,52,96,0.92)';
    roundedRect(ctx, bx, by, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff6d8';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.text, bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  }
}
