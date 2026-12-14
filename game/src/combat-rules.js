// combat-rules.js — the forecast and the resolution. The forecast is the
// heart of the feel: before committing, the player sees damage, hit chance,
// crit, the counter-attack, and every reason a shot might miss, in words.

import { ABILITIES, STATUSES } from './data-units.js';
import { terrainAt, dist } from './board-pathfinding.js';

let rngState = 123456789;
export function seedRng(n) { rngState = (n >>> 0) || 1; }
export function rng() {
  rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5;
  return ((rngState >>> 0) % 100000) / 100000;
}
export const rollPct = () => Math.floor(rng() * 100);

export function applyStatus(unit, id, log) {
  const def = STATUSES[id];
  if (!def) return;
  if (id === 'shield') {
    unit.shieldPool = Math.max(unit.shieldPool || 0, 4);
  }
  unit.statuses[id] = Math.max(unit.statuses[id] || 0, def.turns);
  if (log) log.push(`${unit.name} is ${def.name.toLowerCase()} ${def.icon}`);
}

export function cleanse(unit) {
  unit.statuses = {};
  unit.shieldPool = 0;
}

// forecast(board, attacker, defender, abilityId) -> everything the panel
// shows, plus `reasons`: human sentences for each modifier, so a miss is
// never a mystery.
export function forecast(board, attacker, defender, abilityId) {
  const ab = ABILITIES[abilityId] || { name: 'Strike', power: 5, kind: 'strike', range: attacker.range || [1, 1] };
  const reasons = [];
  let hit = 85 + (attacker.weapon ? attacker.weapon.hit || 0 : 0)
    + (attacker.trait && attacker.trait.hit ? attacker.trait.hit : 0);
  reasons.push('Base 85%');
  const defTile = terrainAt(board, defender.x, defender.y);
  const atkTile = terrainAt(board, attacker.x, attacker.y);
  const ignoresCover = abilityId === 'spark' || abilityId === 'chain';
  if (defTile.cover && !ignoresCover) { hit -= defTile.cover; reasons.push(`${defTile.name} cover −${defTile.cover}%`); }
  if (ignoresCover && defTile.cover) reasons.push('Lightning ignores pine cover');
  if (atkTile.high && ab.range[1] >= 2) { hit += 10; reasons.push('High ground +10%'); }
  if (defender.statuses.marked) { hit += 20; reasons.push('Marked ◎ +20%'); }
  if (defender.statuses.slow) { hit += 10; reasons.push('Slowed target +10%'); }
  const fogPenalty = attacker.side === 'player' && !(attacker.trait && attacker.trait.fogwise) ? 5 : 0;
  if (fogPenalty) { hit -= fogPenalty; reasons.push('Living fog −5%'); }
  if (defTile.light && attacker.side === 'foe') { hit -= 15; reasons.push('Lantern light blinds fog −15%'); }
  hit -= defender.evade || 0;
  if (defender.evade) reasons.push(`${defender.name} evasion −${defender.evade}%`);
  hit = Math.max(5, Math.min(100, hit));

  let dmg = ab.power + attacker.atk + (attacker.weapon ? attacker.weapon.atk || 0 : 0);
  if (abilityId === 'thrust' && terrainAt(board, attacker.x, attacker.y).water) { dmg += 2; reasons.push('Shallows thrust +2'); }
  if (defender.statuses.marked) dmg += 2;
  if (defTile.light && defender.side === 'foe') { dmg += 2; reasons.push('Lantern light +2 dmg'); }
  if (attacker.trait && attacker.trait.lightDmg && atkTile.light) dmg += attacker.trait.lightDmg;
  if (attacker.trait && attacker.trait.bossDmg && defender.boss) { dmg += attacker.trait.bossDmg; reasons.push('Giant-Slayer +4 vs boss'); }
  if (defender.statuses.oiled && ab.status === 'burn') { dmg *= 2; reasons.push('Oiled target: burning ×2'); }
  dmg = Math.max(1, dmg - (defender.def || 0) - (defTile.def || 0) - (defender.bulwark ? 2 : 0));

  const crit = 5 + (attacker.trait && attacker.trait.crit ? attacker.trait.crit : 0)
    + (defender.statuses.marked ? 10 : 0);

  // Counter-attack: defender strikes back if attacker is inside its range.
  let counter = null;
  const d = dist(attacker, defender);
  const dr = defender.range || [1, 1];
  if (defender.hp > 0 && !defender.statuses.stun && d >= dr[0] && d <= dr[1] && ab.kind !== 'heal' && ab.kind !== 'ward') {
    const cDmg = Math.max(1, 4 + defender.atk - (attacker.def || 0)
      + (defender.trait && defender.trait.counter ? defender.trait.counter : 0));
    counter = { dmg: cDmg, hit: Math.max(5, Math.min(100, 80 - (attacker.evade || 0))) };
  }
  return { ability: ab, hit, dmg, crit, counter, reasons, lethal: dmg >= defender.hp + (defender.shieldPool || 0) };
}

// Resolve one strike. Returns an event list the controller animates:
// {type:'hit'|'miss'|'crit', dmg, target, note} and applies hp/status/shove
// bookkeeping through callbacks supplied by the controller.
export function resolveStrike(board, attacker, defender, abilityId, log) {
  const f = forecast(board, attacker, defender, abilityId);
  const events = [];
  const roll = rollPct();
  if (roll >= f.hit) {
    const why = f.reasons.filter(r => r.includes('−')).join('; ') || 'the fog itself';
    events.push({ type: 'miss', target: defender, note: `MISS — ${why}` });
    log.push(`${attacker.name}'s ${f.ability.name} misses ${defender.name} (${roll} vs ${f.hit}%: ${why}).`);
    return { events, forecast: f, hit: false };
  }
  const isCrit = rollPct() < f.crit;
  let dmg = isCrit ? Math.round(f.dmg * 1.5) : f.dmg;
  let soaked = 0;
  if (defender.shieldPool > 0) {
    soaked = Math.min(defender.shieldPool, dmg);
    defender.shieldPool -= soaked;
    dmg -= soaked;
    if (defender.shieldPool <= 0) delete defender.statuses.shield;
  }
  defender.hp -= dmg;
  events.push({ type: isCrit ? 'crit' : 'hit', target: defender, dmg, soaked });
  log.push(`${attacker.name} ${f.ability.name} → ${defender.name} for ${dmg}${isCrit ? ' CRIT' : ''}${soaked ? ` (${soaked} soaked by shield)` : ''}.`);
  if (defender.hp > 0 && f.ability.status && f.ability.kind !== 'ward') {
    applyStatus(defender, f.ability.status, log);
    events.push({ type: 'status', target: defender, status: f.ability.status });
  }
  if (defender.hp <= 0) {
    events.push({ type: 'death', target: defender });
    log.push(`${defender.name} ${defender.side === 'foe' ? 'dissolves into fog' : 'falls'}!`);
  }
  return { events, forecast: f, hit: true, dmg };
}

// Start-of-turn status ticks for one side. Returns events for animation.
export function tickStatuses(units, side, log) {
  const events = [];
  for (const u of units) {
    if (u.side !== side || u.hp <= 0) continue;
    for (const id of Object.keys(u.statuses)) {
      const def = STATUSES[id];
      if (def && def.tick) {
        let amount = def.tick;
        if (id === 'burn' && u.statuses.oiled) amount *= 2;
        u.hp = Math.min(u.maxhp, u.hp - amount);
        events.push({ type: amount > 0 ? 'tick' : 'heal', target: u, dmg: amount, status: id });
        log.push(amount > 0 ? `${u.name} suffers ${amount} from ${def.name}.` : `${u.name} mends ${-amount}.`);
        if (u.hp <= 0) { events.push({ type: 'death', target: u }); log.push(`${u.name} succumbs to ${def.name}.`); }
      }
    }
    if (u.trait && u.trait.regen && u.hp > 0) u.hp = Math.min(u.maxhp, u.hp + u.trait.regen);
  }
  return events;
}

export function decayStatuses(units, side) {
  for (const u of units) {
    if (u.side !== side) continue;
    for (const id of Object.keys(u.statuses)) {
      u.statuses[id]--;
      if (u.statuses[id] <= 0) delete u.statuses[id];
    }
    u.bulwark = false;
  }
}

export function gainXp(unit, amount, log) {
  if (unit.side !== 'player') return null;
  unit.xp = (unit.xp || 0) + amount;
  const need = 30 + (unit.level - 1) * 20;
  if (unit.xp >= need) {
    unit.xp -= need;
    unit.level++;
    unit.maxhp += 3; unit.hp = Math.min(unit.maxhp, unit.hp + 6);
    unit.atk += 1;
    if (unit.level % 2 === 0) unit.def += 1;
    log.push(`★ ${unit.name} reaches level ${unit.level}! +3 HP, +1 ATK.`);
    return unit.level;
  }
  return null;
}
