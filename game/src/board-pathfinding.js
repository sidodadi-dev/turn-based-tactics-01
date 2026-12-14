// board-pathfinding.js — grid geometry: terrain lookup, Dijkstra movement
// ranges with terrain costs, path reconstruction, and line/range helpers.

import { TERRAIN } from './data-units.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (board, x, y) => x >= 0 && y >= 0 && x < board.w && y < board.h;

export function makeBoard(chapter) {
  const rows = chapter.map;
  return { w: rows[0].length, h: rows.length, tiles: rows.map(r => r.split('')), tideLevel: 0 };
}

export function terrainAt(board, x, y) {
  if (!inBounds(board, x, y)) return TERRAIN['#'];
  return TERRAIN[board.tiles[y][x]] || TERRAIN['.'];
}
export function tileChar(board, x, y) {
  return inBounds(board, x, y) ? board.tiles[y][x] : '#';
}

// The tide: every rise turns shallows ('~') into deep water ('w') from the
// lowest rows upward, one row-band per rise, so bridges matter more each time.
export function raiseTide(board) {
  board.tideLevel++;
  const changed = [];
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      if (board.tiles[y][x] === '~' && ((x * 7 + y * 13) % 3) < board.tideLevel) {
        board.tiles[y][x] = 'w';
        changed.push({ x, y });
      }
    }
  }
  return changed;
}

function enterCost(board, unit, x, y) {
  const t = terrainAt(board, x, y);
  if (unit.fly) return 1;
  if (!t.pass) {
    if (t.water && unit.swim) return 1;
    return Infinity;
  }
  if (unit.trait && unit.trait.surefoot && (t.name === 'Black Mud' || t.name === 'Shallows')) return 1;
  return t.move;
}

// Dijkstra over the grid. Occupied tiles: allies can be passed through,
// enemies block; nobody may stop on an occupied tile.
export function movementRange(board, unit, units) {
  const budget = Math.max(0, unit.move + (unit.bonusMove || 0) - (unit.statuses.slow ? 2 : 0));
  const occupied = new Map(units.filter(u => u.hp > 0).map(u => [key(u.x, u.y), u]));
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, c: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(board, nx, ny)) continue;
      const occ = occupied.get(key(nx, ny));
      if (occ && occ.side !== unit.side && occ !== unit) continue;
      const step = enterCost(board, unit, nx, ny);
      if (!isFinite(step)) continue;
      const nc = cur.c + step;
      if (nc > budget) continue;
      if (nc < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  const stops = new Map();
  for (const [k, c] of cost) {
    const occ = occupied.get(k);
    if (!occ || occ === unit) stops.set(k, c);
  }
  return { stops, prev, budget };
}

export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  const start = key(unit.x, unit.y);
  let guard = 0;
  while (k && k !== start && guard++ < 60) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}

// Tiles an ability can reach from (x, y), honouring high-ground range bonus.
export function abilityTiles(board, unit, ability, fromX = unit.x, fromY = unit.y) {
  let [lo, hi] = ability.range;
  if (hi >= 2 && terrainAt(board, fromX, fromY).high) hi += 1;
  if (unit.weapon && unit.weapon.range && hi >= 2) hi += unit.weapon.range;
  const tiles = [];
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Threat map: every tile any living foe could strike next turn (move+range).
export function threatTiles(board, foes, units) {
  const threat = new Set();
  for (const foe of foes) {
    if (foe.hp <= 0 || foe.statuses.stun) continue;
    const range = movementRange(board, foe, units);
    const [lo, hi] = foe.range || [1, 1];
    for (const k of range.stops.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (let dy = -hi; dy <= hi; dy++) {
        for (let dx = -hi; dx <= hi; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d >= lo && d <= hi && inBounds(board, x + dx, y + dy)) threat.add(key(x + dx, y + dy));
        }
      }
    }
  }
  return threat;
}
