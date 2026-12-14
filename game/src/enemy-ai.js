// enemy-ai.js — how the fog thinks. Every creature behaviour from the data
// tables is a real rule here: pack hounds flank, snipers keep their range,
// bells stun the strongest warden, brutes shove toward water, lurkers wait
// in cover, bosses toll. The AI scores every (destination, target) pair with
// the same forecast the player sees, then picks the best — no cheating dice.

import { movementRange, pathTo, dist, terrainAt, key } from './board-pathfinding.js';
import { forecast } from './combat-rules.js';

function targetValue(foe, target, board) {
  let v = 0;
  if (target.isBeacon) v += 60;                    // the objective first
  if (target.isCart) v += 55;
  if (target.cls === 'medic') v += 18;             // kill the healer
  if (target.cls === 'keeper') v += 10;            // then the lantern
  v += (1 - target.hp / target.maxhp) * 30;       // finish the wounded
  if (terrainAt(board, target.x, target.y).light) v -= 12; // fog fears light
  return v;
}

// planFoeTurn -> { path, dest, target|null, abilityId, score }
// The controller animates the path, then resolves the strike (if any).
export function planFoeTurn(board, foe, units, structures) {
  const range = movementRange(board, foe, units);
  const targets = units.filter(u => u.side === 'player' && u.hp > 0)
    .concat(structures.filter(s => s.hp > 0));
  const [lo, hi] = foe.range || [1, 1];
  let best = null;

  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...foe, x, y };
    for (const target of targets) {
      const d = dist(ghost, target);
      if (d < lo || d > hi) continue;
      const f = forecast(board, ghost, target, null);
      let score = f.dmg * (f.hit / 100) * 4 + targetValue(foe, target, board);
      if (f.lethal) score += 80;
      if (foe.behaviour === 'pack') {
        const mates = units.filter(u => u.side === 'foe' && u !== foe && u.hp > 0 && dist(u, target) === 1).length;
        score += mates * 22;                        // flank with the pack
      }
      if (foe.behaviour === 'sniper') score += d * 3; // prefer the long shot
      if (foe.status && !target.statuses[foe.status]) score += 16;
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 2;
      const tile = terrainAt(board, x, y);
      score += tile.cover * 0.3 + tile.def * 4 - (tile.light ? 14 : 0);
      if (!best || score > best.score) best = { dest: { x, y }, target, score, abilityId: null };
    }
  }
  if (best) {
    best.path = pathTo(range, foe, best.dest.x, best.dest.y);
    return best;
  }

  // No strike available: move toward the most valuable reachable target.
  // Snipers stop at range, lurkers only leave cover for a sure thing,
  // support creatures trail the pack.
  const sorted = targets.slice().sort((a, b) =>
    (targetValue(foe, b, board) - dist(foe, b) * 2) - (targetValue(foe, a, board) - dist(foe, a) * 2));
  const goal = sorted[0];
  if (!goal) return { path: [], dest: { x: foe.x, y: foe.y }, target: null, score: 0 };
  let bestTile = { x: foe.x, y: foe.y }, bestScore = -Infinity;
  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - goal.x) + Math.abs(y - goal.y);
    let score = -d * 10;
    if (foe.behaviour === 'sniper') score -= Math.abs(d - hi) * 6;
    if (foe.behaviour === 'lurker') score += terrainAt(board, x, y).cover * 0.8;
    if (foe.behaviour === 'support') score -= Math.abs(d - 3) * 4;
    if (terrainAt(board, x, y).light) score -= 18;
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  return { path: pathTo(range, foe, bestTile.x, bestTile.y), dest: bestTile, target: null, score: bestScore };
}

// Bosses and bells: an area toll every few rounds, telegraphed in the log.
export function bossTollDue(foe, round) {
  if (!foe.boss) return false;
  if (foe.type === 'choir') return round % 3 === 0;
  if (foe.type === 'ninth') return foe.hp < foe.maxhp * 0.5 ? round % 2 === 0 : round % 3 === 0;
  if (foe.type === 'mother') return round % 4 === 0;
  return false;
}

export function spawnPhaseCrossed(foe) {
  if (foe.type !== 'mother') return 0;
  const frac = foe.hp / foe.maxhp;
  if (frac <= 0.33 && !foe.spawned2) { foe.spawned2 = true; return 2; }
  if (frac <= 0.66 && !foe.spawned1) { foe.spawned1 = true; return 1; }
  return 0;
}

// Player-side auto-plan, used by the headless playtest (and the attract
// demo): same scoring idea, mirrored, so a simulated chapter is honest.
export function planWardenTurn(board, unit, units, abilityIds) {
  const range = movementRange(board, unit, units);
  const foes = units.filter(u => u.side === 'foe' && u.hp > 0);
  let best = null;
  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...unit, x, y };
    for (const abilityId of abilityIds) {
      if ((unit.cooldowns[abilityId] || 0) > 0) continue;
      for (const foe of foes) {
        const { ABILITIES } = planWardenTurn._abilities;
        const ab = ABILITIES[abilityId];
        if (!ab || ab.kind === 'heal' || ab.kind === 'ward') continue;
        const d = dist(ghost, foe);
        if (d < ab.range[0] || d > ab.range[1] + (terrainAt(board, x, y).high && ab.range[1] >= 2 ? 1 : 0)) continue;
        const f = forecast(board, ghost, foe, abilityId);
        let score = f.dmg * (f.hit / 100) * 4 + (f.lethal ? 80 : 0) + (foe.boss ? 25 : 0);
        if (f.counter) score -= f.counter.dmg * 1.2;
        score += terrainAt(board, x, y).cover * 0.3;
        if (!best || score > best.score) best = { dest: { x, y }, target: foe, abilityId, score };
      }
    }
  }
  if (best) { best.path = pathTo(range, unit, best.dest.x, best.dest.y); return best; }
  const goal = foes.sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  if (!goal) return { path: [], dest: { x: unit.x, y: unit.y }, target: null, score: 0 };
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const score = -(Math.abs(x - goal.x) + Math.abs(y - goal.y)) * 10 + terrainAt(board, x, y).cover * 0.4;
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  return { path: pathTo(range, unit, bestTile.x, bestTile.y), dest: bestTile, target: null, score: bestScore };
}
import { ABILITIES as _AB } from './data-units.js';
planWardenTurn._abilities = { ABILITIES: _AB };
export { key };
