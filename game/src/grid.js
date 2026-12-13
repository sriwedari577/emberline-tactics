// Grid mathematics: terrain lookup, Dijkstra movement range with terrain costs, attack rings.
import { BOARD, TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (map, x, y) => TERRAIN[map.rows[y][x]];
export const glyphAt = (map, x, y) => map.rows[y][x];

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile the unit can reach within its movement points, with the cheapest path to each.
// Occupied tiles block passage entirely, so a shield wall really does hold a bridge.
export function movementRange(map, units, unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(map, nx, ny).moveCost;
      if (!Number.isFinite(step)) continue;
      const blocker = unitAt(units, nx, ny);
      if (blocker && blocker !== unit) continue;
      const cost = cur.cost + step;
      if (cost > unit.mov) continue;
      if (cost < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), cost);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  const tiles = [];
  for (const [k, cost] of dist) {
    const [x, y] = k.split(',').map(Number);
    const path = [];
    let cursor = k;
    while (cursor) { const [px, py] = cursor.split(',').map(Number); path.unshift({ x: px, y: py }); cursor = prev.get(cursor); }
    tiles.push({ x, y, cost, path });
  }
  return tiles;
}

// Tiles a weapon can strike from a position: a Manhattan ring between min and max range.
export function attackRing(x, y, range) {
  const tiles = [];
  for (let ty = 0; ty < BOARD.rows; ty++)
    for (let tx = 0; tx < BOARD.cols; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= range[0] && d <= range[1]) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

export function targetsInRange(units, unit, range = unit.range, from = unit) {
  return units.filter((u) => u.hp > 0 && u.side !== unit.side &&
    manhattan(from, u) >= range[0] && manhattan(from, u) <= range[1]);
}

export function alliesInRange(units, unit, range, from = unit) {
  return units.filter((u) => u.hp > 0 && u.side === unit.side && u !== unit &&
    manhattan(from, u) >= range[0] && manhattan(from, u) <= range[1]);
}
