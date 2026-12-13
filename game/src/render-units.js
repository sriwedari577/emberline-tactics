// Unit portraits drawn as vector silhouettes: each class reads at a glance by shape alone —
// shield and plume, hood and bow, pointed hat and staff, horse and lance, robe and halo.
import { CLASSES, SIDE_COLORS } from './config.js';

export function drawUnitFigure(ctx, unit, cx, cy, size, facing, t) {
  const c = SIDE_COLORS[unit.side];
  const s = size / 62;
  const bob = Math.sin(t * 2.4 + unit.id * 1.7) * 1.4 * s;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(facing * s, s);
  ctx.lineJoin = 'round';
  // Ground shadow and team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#7cc4ff' : '#ff8a70';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(0, 24, 19, 6, 0, 0, Math.PI * 2); ctx.stroke();

  const body = (w, top, bottom, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w, bottom); ctx.lineTo(-w * 0.72, top); ctx.lineTo(w * 0.72, top); ctx.lineTo(w, bottom);
    ctx.closePath(); ctx.fill();
  };
  const head = (y, skin = '#f0c297') => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, y, 7.5, 0, Math.PI * 2); ctx.fill();
  };
  const horns = () => {
    if (unit.side !== 'enemy') return;
    ctx.fillStyle = '#e8ddc8';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 6, -24); ctx.lineTo(dir * 13, -31); ctx.lineTo(dir * 8, -19);
      ctx.closePath(); ctx.fill();
    }
  };

  if (unit.cls === 'blade') {
    body(11, -14, 22, c.dark);
    ctx.fillStyle = c.main; ctx.fillRect(-8, -14, 16, 20);           // cuirass
    ctx.fillStyle = c.trim; ctx.fillRect(-8, -2, 16, 3);             // belt
    head(-20); horns();
    ctx.fillStyle = '#cfd8e3';                                       // helm
    ctx.beginPath(); ctx.arc(0, -21, 8.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = unit.side === 'player' ? '#ffd75e' : '#c73e3e';  // plume
    ctx.beginPath(); ctx.moveTo(-2, -29); ctx.quadraticCurveTo(6, -36, 11, -30); ctx.quadraticCurveTo(4, -28, 0, -26); ctx.fill();
    ctx.fillStyle = c.main;                                          // tower shield
    ctx.beginPath(); ctx.moveTo(-17, -12); ctx.lineTo(-6, -12); ctx.lineTo(-6, 8); ctx.quadraticCurveTo(-11.5, 16, -17, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(-11.5, -1, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e9f2fb'; ctx.lineWidth = 3.4;                 // sword
    ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(20, -18); ctx.stroke();
    ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(11, -6); ctx.stroke();
  } else if (unit.cls === 'archer') {
    body(10, -13, 22, c.dark);
    ctx.fillStyle = unit.side === 'player' ? '#3f7a4e' : '#5a3a4e';
    ctx.beginPath(); ctx.moveTo(-10, 22); ctx.lineTo(-7, -13); ctx.lineTo(7, -13); ctx.lineTo(10, 22); ctx.closePath(); ctx.fill();
    head(-19); horns();
    ctx.fillStyle = unit.side === 'player' ? '#2f5d3b' : '#43293a';  // hood
    ctx.beginPath(); ctx.moveTo(-9, -14); ctx.quadraticCurveTo(-8, -30, 2, -30); ctx.quadraticCurveTo(9, -26, 8, -14); ctx.quadraticCurveTo(0, -19, -9, -14); ctx.fill();
    ctx.strokeStyle = '#9a6a35'; ctx.lineWidth = 3;                  // bow
    ctx.beginPath(); ctx.arc(10, -6, 16, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 1.2;                // string + arrow
    const bx = 10 + Math.cos(1.25) * 16, by = Math.sin(1.25) * 16;
    ctx.beginPath(); ctx.moveTo(bx, -6 - by); ctx.lineTo(2, -6); ctx.lineTo(bx, -6 + by); ctx.stroke();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(22, -6); ctx.stroke();
    ctx.fillStyle = '#e9f2fb';
    ctx.beginPath(); ctx.moveTo(22, -9); ctx.lineTo(27, -6); ctx.lineTo(22, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(-13, -16, 5, 13);        // quiver
  } else if (unit.cls === 'mage') {
    body(12, -12, 23, unit.side === 'player' ? '#4b3a8f' : '#5e2438'); // robe
    ctx.fillStyle = c.trim;
    for (const [sx, sy] of [[-5, 4], [4, 10], [-2, 16]]) { ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, Math.PI * 2); ctx.fill(); }
    head(-18); horns();
    ctx.fillStyle = unit.side === 'player' ? '#372a6e' : '#451a2b';  // pointed hat
    ctx.beginPath(); ctx.moveTo(-11, -21); ctx.quadraticCurveTo(-2, -40, 9, -38); ctx.quadraticCurveTo(4, -30, 10, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim; ctx.fillRect(-11, -23, 21, 3.4);
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;                  // staff
    ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(16, -22); ctx.stroke();
    const glow = 0.75 + Math.sin(t * 4 + unit.id) * 0.25;
    ctx.fillStyle = unit.side === 'player' ? `rgba(255,150,60,${glow})` : `rgba(190,90,255,${glow})`;
    ctx.beginPath(); ctx.arc(16.5, -26, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(16.5, -26, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === 'rider') {
    const horse = unit.side === 'player' ? '#8a5a33' : '#4a3a3a';
    ctx.strokeStyle = horse; ctx.lineWidth = 4.4;                    // legs
    for (const [lx, ph] of [[-13, 0], [-7, 1], [9, 1], [15, 0]]) {
      const swing = Math.sin(t * 3 + ph * 3.1 + unit.id) * 2;
      ctx.beginPath(); ctx.moveTo(lx, 8); ctx.lineTo(lx + swing, 23); ctx.stroke();
    }
    ctx.fillStyle = horse;                                           // barrel + neck + head
    ctx.beginPath(); ctx.ellipse(0, 2, 19, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(11, -4); ctx.lineTo(21, -16); ctx.lineTo(27, -12); ctx.lineTo(18, 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(19, -17); ctx.lineTo(22, -23); ctx.lineTo(24, -16); ctx.closePath(); ctx.fill(); // ear
    ctx.fillStyle = '#1c1410'; ctx.beginPath(); ctx.arc(23, -13, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.side === 'player' ? '#5d3a1e' : '#241a1a'; ctx.lineWidth = 4; // tail + mane
    ctx.beginPath(); ctx.moveTo(-18, -3); ctx.quadraticCurveTo(-25, 4, -22, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -8); ctx.quadraticCurveTo(17, -16, 20, -19); ctx.stroke();
    ctx.fillStyle = c.main; ctx.fillRect(-9, -8, 17, 9);             // caparison
    ctx.fillStyle = c.trim; ctx.fillRect(-9, -1, 17, 2.4);
    body(7, -24, -6, c.dark);                                        // rider torso
    head(-29); horns();
    ctx.fillStyle = '#cfd8e3'; ctx.beginPath(); ctx.arc(0, -30, 7.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 3;                  // lance
    ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(28, -24); ctx.stroke();
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.moveTo(28, -27); ctx.lineTo(34, -24); ctx.lineTo(28, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.main;                                          // pennant
    ctx.beginPath(); ctx.moveTo(20, -21); ctx.lineTo(11, -18); ctx.lineTo(20, -15); ctx.closePath(); ctx.fill();
  } else { // cleric
    body(11, -13, 23, unit.side === 'player' ? '#e8e2d2' : '#3d3348'); // white robe
    ctx.fillStyle = c.main; ctx.fillRect(-3, -13, 6, 30);            // stole
    ctx.fillStyle = c.trim; ctx.fillRect(-8, 2, 16, 3);
    head(-19); horns();
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2.2;                // halo
    ctx.beginPath(); ctx.ellipse(0, -30, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#9a6a35'; ctx.lineWidth = 3;                  // mace staff
    ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(14, -16); ctx.stroke();
    ctx.fillStyle = '#ffd75e';                                       // dawn cross
    ctx.fillRect(11.5, -27, 5, 13); ctx.fillRect(8, -23.5, 12, 4.4);
    ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(14, -21, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Class badge chip, bottom-left of the tile, always upright.
  ctx.save();
  ctx.translate(cx - size * 0.36, cy + size * 0.3);
  ctx.fillStyle = unit.side === 'player' ? '#174a80' : '#6e1d1d';
  ctx.strokeStyle = '#f4ead2'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(CLASSES[unit.cls].badge, 0, 0.5);
  ctx.restore();
}

export function drawHpBar(ctx, unit, cx, topY, w = 46) {
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.78)';
  ctx.fillRect(cx - w / 2 - 1, topY - 1, w + 2, 9);
  ctx.fillStyle = frac > 0.5 ? '#5fd35f' : frac > 0.25 ? '#ffb84d' : '#ff5a4d';
  ctx.fillRect(cx - w / 2, topY, w * frac, 7);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, topY + 4);
  ctx.restore();
}
