// game-controller.js — the conductor. Owns game state, screens, input,
// turn flow, animation timing, objectives, progression and the deterministic
// screenshot/demo setups. Rules live in combat-rules.js, thinking in
// enemy-ai.js, drawing in render-*.js and ui-panels.js.

import {
  CLASSES, CLASS_BY_ID, ABILITIES, ALL_FOES, WEAPONS, TRAITS, DIFFICULTIES,
} from './data-units.js';
import { CHAPTERS, WARDEN_NAMES } from './data-campaign.js';
import {
  makeBoard, movementRange, pathTo, abilityTiles, threatTiles, raiseTide,
  terrainAt, dist, key, inBounds,
} from './board-pathfinding.js';
import {
  forecast, resolveStrike, applyStatus, cleanse, tickStatuses, decayStatuses,
  gainXp, seedRng, rng,
} from './combat-rules.js';
import { planFoeTurn, planWardenTurn, bossTollDue, spawnPhaseCrossed } from './enemy-ai.js';
import { drawBoard, TILE, BOARD_X, BOARD_Y } from './render-board.js';
import { drawUnit, Effects } from './render-units.js';
import {
  drawTitle, drawCampaign, drawCodex, drawTopBar, drawTurnOrder,
  drawSidePanel, drawLogBar, drawEnd, W, H,
} from './ui-panels.js';
import { initAudio, sfx } from './audio-synth.js';

const SAVE_KEY = 'tidewardens-save-v1';
let uidCounter = 1;

export const state = {
  screen: 'title', codexReturn: 'title',
  difficulty: DIFFICULTIES[1], difficultyIndex: 1,
  unlocked: 1, focusChapter: 1,
  roster: [], chapter: CHAPTERS[0], board: null, units: [], structures: [],
  round: 1, phase: 'player', selected: null, chosenAbility: null,
  moveTiles: [], attackTiles: [], hover: null, hoverPath: null,
  forecast: null, forecastTarget: null, showThreat: true, threat: new Set(),
  log: [], undoStack: null, busy: false, result: null, resultText: '',
  gateTile: null, effects: new Effects(), buttons: [], mouse: { x: 0, y: 0 },
};

const delay = ms => new Promise(r => setTimeout(r, ms));
const log = msg => { state.log.push(msg); if (state.log.length > 60) state.log.shift(); };
const living = side => state.units.filter(u => u.side === side && u.hp > 0);
const unitAt = (x, y) => state.units.find(u => u.hp > 0 && u.x === x && u.y === y)
  || state.structures.find(u => u.hp > 0 && u.x === x && u.y === y);

// ------------------------------------------------------------ roster & save
function freshRoster() {
  const deployed = ['keeper', 'spear', 'archer', 'reef', 'medic', 'knight'];
  return CLASSES.filter(c => !c.recruit).map((c, i) => ({
    cls: c.id, name: WARDEN_NAMES[c.id], level: 1, xp: 0,
    weapon: i % 2, trait: (i * 3) % TRAITS.length, deployed: deployed.includes(c.id),
  }));
}
function ensureWitch() {
  if (!state.roster.some(r => r.cls === 'witch')) {
    state.roster.push({ cls: 'witch', name: WARDEN_NAMES.witch, level: 2, xp: 0, weapon: 0, trait: 6, deployed: false });
    log('🌊 Mother Silt, the Tide Witch, joins the wardens!');
  }
}
function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      unlocked: state.unlocked, difficultyIndex: state.difficultyIndex, roster: state.roster,
    }));
  } catch (e) { /* private mode: play on without saving */ }
}
function loadGame() {
  state.roster = freshRoster();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.roster && data.roster.length >= 6) state.roster = data.roster;
    state.unlocked = Math.min(6, Math.max(1, data.unlocked || 1));
    state.difficultyIndex = data.difficultyIndex ?? 1;
    state.difficulty = DIFFICULTIES[state.difficultyIndex];
    if (state.unlocked >= 3) ensureWitch();
  } catch (e) { /* corrupted save: fresh roster already set */ }
}

// ------------------------------------------------------------ unit factory
function makeWarden(entry, x, y) {
  const cls = CLASS_BY_ID[entry.cls];
  const weapon = WEAPONS[entry.cls][entry.weapon];
  const trait = TRAITS[entry.trait];
  const lvl = entry.level - 1;
  const maxhp = cls.hp + lvl * 3 + (trait.hp || 0);
  return {
    uid: uidCounter++, side: 'player', cls: cls.id, className: cls.name,
    name: entry.name, glyph: cls.glyph, color: cls.color, x, y,
    hp: maxhp, maxhp, move: cls.move + (trait.move || 0),
    atk: cls.atk + lvl, def: cls.def + Math.floor(lvl / 2) + (trait.def || 0),
    spd: cls.spd, evade: cls.evade, fly: !!cls.fly, swim: false,
    abilities: cls.abilities.slice(), cooldowns: {}, statuses: {}, shieldPool: 0,
    weapon, trait, level: entry.level, xp: entry.xp, acted: false, moved: false,
    range: ABILITIES[cls.abilities[0]].range, rosterEntry: entry, note: cls.role,
  };
}
function makeFoe(type, x, y) {
  const def = ALL_FOES[type];
  const maxhp = Math.round(def.hp * state.difficulty.foeHp);
  return {
    uid: uidCounter++, side: 'foe', type, cls: type, className: def.name,
    name: def.name, glyph: def.glyph, color: def.color, x, y,
    hp: maxhp, maxhp, move: def.move, atk: def.atk + state.difficulty.foeAtk,
    def: def.def, spd: def.spd, evade: def.evade, fly: !!def.fly, swim: !!def.swim,
    behaviour: def.behaviour, boss: !!def.boss, status: def.status, shove: !!def.shove,
    range: def.range, abilities: null, cooldowns: {}, statuses: {}, shieldPool: 0,
    weapon: null, trait: null, level: 1, xp: 0, acted: false, note: def.note,
  };
}
function makeStructure(kind, x, y) {
  const isBeacon = kind === 'beacon';
  return {
    uid: uidCounter++, side: 'player', cls: kind, className: isBeacon ? 'The Beacon' : 'Lantern Cart',
    name: isBeacon ? 'The Beacon' : 'Lantern Cart', glyph: isBeacon ? '✹' : '🛒',
    color: '#ffd54f', x, y, hp: isBeacon ? 58 : 28, maxhp: isBeacon ? 58 : 28,
    move: isBeacon ? 0 : 4, atk: 0, def: isBeacon ? 4 : 1, spd: 1, evade: 0,
    isBeacon, isCart: !isBeacon, abilities: [], cooldowns: {}, statuses: {},
    shieldPool: 0, weapon: null, trait: null, level: 1, xp: 0,
    acted: isBeacon, range: [0, 0], note: isBeacon ? 'Keep it lit.' : 'Reach the far shore (right edge).',
  };
}

// ------------------------------------------------------------ battle setup
export function startChapter(id) {
  const chapter = CHAPTERS[id - 1];
  state.chapter = chapter;
  state.board = makeBoard(chapter);
  state.units = []; state.structures = [];
  state.round = 1; state.phase = 'player'; state.result = null; state.resultText = '';
  state.selected = null; state.chosenAbility = null; state.undoStack = null;
  state.log = []; state.effects = new Effects();
  state.gateTile = chapter.gate ? { x: chapter.gate[0], y: chapter.gate[1] } : null;
  if (id >= 3) ensureWitch();
  const deployed = state.roster.filter(r => r.deployed).slice(0, 6);
  while (deployed.length < 6) {
    const next = state.roster.find(r => !deployed.includes(r));
    if (!next) break;
    deployed.push(next);
  }
  deployed.forEach((entry, i) => {
    const [x, y] = chapter.players[i];
    state.units.push(makeWarden(entry, x, y));
  });
  if (chapter.beacon) state.structures.push(makeStructure('beacon', chapter.beacon[0], chapter.beacon[1]));
  if (chapter.cart) {
    const cart = makeStructure('cart', chapter.cart[0], chapter.cart[1]);
    state.units.push(cart); state.structures.push(cart);
  }
  for (const [type, x, y] of chapter.foes) state.units.push(makeFoe(type, x, y));
  state.screen = 'battle';
  log(`⚓ Chapter ${chapter.id}: ${chapter.name}. ${chapter.goal}`);
  log('Click a warden, move on blue, then choose an ability. Hover foes for the forecast.');
  refreshThreat();
  selectUnit(living('player').find(u => u.abilities && u.abilities.length) || null);
}

function refreshThreat() {
  state.threat = threatTiles(state.board, living('foe'), state.units.concat(state.structures));
}

function selectUnit(unit) {
  state.selected = unit;
  state.moveTiles = []; state.attackTiles = []; state.hoverPath = null;
  state.forecast = null; state.forecastTarget = null;
  if (!unit) { state.chosenAbility = null; return; }
  if (unit.side === 'player' && !unit.acted && state.phase === 'player' && !state.result) {
    if (!unit.moved || unit.postLeapMove) {
      const range = movementRange(state.board, unit, state.units.concat(state.structures));
      unit._range = range;
      state.moveTiles = [...range.stops.keys()]
        .map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; })
        .filter(t => !(t.x === unit.x && t.y === unit.y));
    }
    if (unit.abilities && unit.abilities.length) {
      if (!state.chosenAbility || !unit.abilities.includes(state.chosenAbility)
        || (unit.cooldowns[state.chosenAbility] || 0) > 0) {
        state.chosenAbility = unit.abilities.find(id => !(unit.cooldowns[id] > 0)) || unit.abilities[0];
      }
      state.attackTiles = abilityTiles(state.board, unit, ABILITIES[state.chosenAbility]);
    }
  }
  updateForecast();
}

function updateForecast() {
  state.forecast = null; state.forecastTarget = null;
  const sel = state.selected;
  if (!sel || sel.side !== 'player' || !state.chosenAbility || !state.hover) return;
  const target = unitAt(state.hover.x, state.hover.y);
  if (!target) return;
  const ab = ABILITIES[state.chosenAbility];
  const inRange = state.attackTiles.some(t => t.x === state.hover.x && t.y === state.hover.y);
  if (!inRange) return;
  const wantsAlly = ab.kind === 'heal' || ab.kind === 'ward';
  if (wantsAlly && target.side === 'player') {
    state.forecastTarget = target;
    state.forecast = {
      ability: ab, dmg: ab.power + (sel.weapon.heal || 0), hit: 100, crit: 0,
      counter: null, lethal: false,
      reasons: [ab.kind === 'heal' ? 'Healing never misses' : 'A ward never misses'],
    };
  } else if (!wantsAlly && target.side === 'foe') {
    state.forecastTarget = target;
    state.forecast = forecast(state.board, sel, target, state.chosenAbility);
  }
}

// ------------------------------------------------------------ objectives
function checkEnd() {
  if (state.result) return true;
  const ch = state.chapter;
  const wardens = living('player').filter(u => !u.isCart);
  const foes = living('foe');
  const beacon = state.structures.find(s => s.isBeacon);
  const cart = state.structures.find(s => s.isCart);
  let result = null, text = '';
  if (beacon && beacon.hp <= 0) { result = 'defeat'; text = 'The beacon gutters out. In the dark, the fleet turns away — and the fog keeps the crossing.'; }
  else if (cart && cart.hp <= 0) { result = 'defeat'; text = 'The lantern cart splinters. The last unlit lantern rolls into the black water.'; }
  else if (!wardens.length) { result = 'defeat'; text = 'Every lantern falls. The fog closes over the archipelago, patient as the tide.'; }
  else if (ch.objective === 'rout' && !foes.length) { result = 'victory'; text = 'The last husk dissolves. Maren relights the first lantern, and the shore breathes again.'; }
  else if (ch.objective === 'boss' && !foes.some(f => f.type === 'ninth')) { result = 'victory'; text = 'The Ninth Bell cracks, tolls once — softly, like an apology — and is silent. Nine lanterns burn again.'; }
  else if (ch.objective === 'seize' && wardens.some(u => u.x === state.gateTile.x && u.y === state.gateTile.y && u.acted)) {
    result = 'victory'; text = 'The tide-gate groans open. Mother Silt steps from the mist, smiling: "Took you long enough, wardens."';
  } else if (ch.objective === 'escort' && cart && cart.x >= state.board.w - 1) {
    result = 'victory'; text = 'The cart rattles onto the far shore. Behind you, the fog stops at the lantern-light, thwarted.';
  } else if (ch.objective === 'defend' && state.round > ch.rounds) {
    result = 'victory'; text = 'Six rounds of dark, and the beacon still burns. Sails appear in the channel — the fleet is through.';
  } else if (ch.objective === 'survive' && state.round > ch.rounds) {
    result = 'victory'; text = 'Dawn. The fog thins, sulking, and the wardens count their lanterns. All still lit.';
  }
  if (!result) return false;
  state.result = result; state.resultText = text;
  // progression write-back
  for (const u of state.units) {
    if (u.rosterEntry) {
      u.rosterEntry.level = u.level;
      u.rosterEntry.xp = u.xp;
    }
  }
  if (result === 'victory') {
    state.unlocked = Math.max(state.unlocked, Math.min(6, ch.id + 1));
    if (ch.id >= 2) ensureWitch();
    sfx.victory();
  } else sfx.defeat();
  saveGame();
  log(result === 'victory' ? '✹ VICTORY — ' + text : '🌫 DEFEAT — ' + text);
  return true;
}

// ------------------------------------------------------------ animation
async function animateMove(unit, path) {
  for (const step of path) {
    unit.x = step.x; unit.y = step.y;
    sfx.move();
    await delay(95);
  }
}
async function animateEvents(events, attacker) {
  for (const ev of events) {
    const t = ev.target;
    if (ev.type === 'hit' || ev.type === 'crit') {
      state.effects.burst(t.x, t.y, ev.type === 'crit' ? '#ffd54f' : '#ff8a65', ev.type === 'crit' ? 22 : 14);
      state.effects.floatText(t.x, t.y, `-${ev.dmg}${ev.type === 'crit' ? ' CRIT!' : ''}`, ev.type === 'crit' ? '#ffd54f' : '#ffffff', ev.type === 'crit');
      if (ev.type === 'crit') { state.effects.shake = 5; sfx.crit(); } else sfx.hit();
    } else if (ev.type === 'miss') {
      state.effects.floatText(t.x, t.y, ev.note || 'MISS', '#b0bec5');
      sfx.miss();
    } else if (ev.type === 'heal') {
      state.effects.burst(t.x, t.y, '#69f0ae', 12, 1.6);
      state.effects.floatText(t.x, t.y, `+${-ev.dmg}`, '#69f0ae');
      sfx.heal();
    } else if (ev.type === 'tick') {
      state.effects.floatText(t.x, t.y, `-${ev.dmg} ${ev.status}`, '#ffcc80');
    } else if (ev.type === 'status') {
      state.effects.floatText(t.x, t.y, ev.status.toUpperCase(), '#ffcc80');
      sfx.status();
    } else if (ev.type === 'death') {
      state.effects.burst(t.x, t.y, t.side === 'foe' ? '#cfd8dc' : '#ffb84d', 26, 3.2);
      state.effects.floatText(t.x, t.y, t.side === 'foe' ? 'DISSOLVED' : 'FALLEN', '#ffffff', true);
      sfx.death();
    }
    await delay(210);
  }
}

// Shove/pull resolution: push away from (or drag toward) the attacker.
// Shoving a non-flier into deep water drowns it for heavy damage instead.
function shoveTarget(attacker, target, ability) {
  if (target.boss) { log(`${target.name} cannot be moved.`); return; }
  if (target.statuses.shield && target.side === 'player') { log(`${target.name} holds fast and is not shoved.`); return; }
  const steps = ability.pull === true ? 1 : ability.pull ? ability.pull : ability.push || 1;
  const dirx = Math.sign(target.x - attacker.x), diry = Math.sign(target.y - attacker.y);
  const sx = ability.pull ? -dirx : dirx, sy = ability.pull ? -diry : diry;
  for (let i = 0; i < steps; i++) {
    const nx = target.x + sx, ny = target.y + sy;
    if (!inBounds(state.board, nx, ny) || unitAt(nx, ny)) break;
    const tile = terrainAt(state.board, nx, ny);
    if (!tile.pass && !target.fly && !(tile.water && target.swim)) {
      if (tile.water) {
        target.hp -= 6;
        state.effects.floatText(target.x, target.y, 'DROWNING -6', '#82b1ff', true);
        log(`${target.name} is shoved toward deep water and thrashes for 6!`);
        if (target.hp <= 0) log(`${target.name} sinks beneath the fog.`);
      } else log(`${target.name} slams into ${tile.name}.`);
      break;
    }
    target.x = nx; target.y = ny;
  }
}

// ------------------------------------------------------------ player action
async function executeAbility(unit, abilityId, tx, ty) {
  const ab = ABILITIES[abilityId];
  state.busy = true;
  unit.cooldowns[abilityId] = ab.cd + 1; // ticks down at turn start
  if (unit.trait && unit.trait.cd && ab.cd > 0) unit.cooldowns[abilityId] = Math.max(1, ab.cd);
  const targets = [];
  if (ab.aoe === 'self') {
    targets.push(...living('foe').filter(f => dist(unit, f) === 1));
  } else if (ab.aoe === 1) {
    const wantsAlly = ab.kind === 'heal' || ab.kind === 'ward';
    for (const u of state.units) {
      if (u.hp <= 0) continue;
      if (Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1
        && (wantsAlly ? u.side === 'player' : u.side === 'foe')) targets.push(u);
    }
  } else {
    const t = unitAt(tx, ty);
    if (t) targets.push(t);
  }
  if (ab.chain) {
    const first = targets[0];
    if (first) {
      const near = living('foe').filter(f => f !== first && dist(first, f) <= 2)
        .sort((a, b) => dist(first, a) - dist(first, b)).slice(0, ab.chain);
      targets.push(...near);
      if (near.length) log(`⚡ Lightning arcs to ${near.map(f => f.name).join(' and ')}!`);
    }
  }
  let kills = 0;
  for (const target of targets) {
    if (target.hp <= 0) continue;
    if (ab.kind === 'heal') {
      const amount = ab.power + (unit.weapon.heal || 0);
      const healed = Math.min(target.maxhp - target.hp, amount);
      target.hp += healed;
      log(`${unit.name} ${ab.name} → ${target.name} +${healed} HP.`);
      await animateEvents([{ type: 'heal', target, dmg: -healed }], unit);
      if (ab.status) { applyStatus(target, ab.status, state.log); }
    } else if (ab.kind === 'ward') {
      if (ab.cleanse) { cleanse(target); target.bonusMove = 2; log(`${unit.name} wakes ${target.name} with smelling salts: cleansed, +2 move.`); }
      if (ab.status === 'shield') {
        target.shieldPool = Math.max(target.shieldPool, ab.power);
        target.statuses.shield = 2;
        log(`${unit.name} wards ${target.name}: shield ${ab.power}.`);
      }
      if (abilityId === 'bulwark') target.bulwark = true;
      if (abilityId === 'dawnward') delete target.statuses.stun;
      state.effects.burst(target.x, target.y, '#ffe082', 12, 1.6);
      sfx.heal();
      await delay(200);
    } else if (ab.kind === 'hex') {
      const f = forecast(state.board, unit, target, abilityId);
      if (ab.power > 0) {
        const res = resolveStrike(state.board, unit, target, abilityId, state.log);
        await animateEvents(res.events, unit);
      } else if (Math.floor(rng() * 100) < f.hit) {
        applyStatus(target, ab.status, state.log);
        log(`${unit.name} ${ab.name} → ${target.name}: ${ab.status}.`);
        await animateEvents([{ type: 'status', target, status: ab.status }], unit);
      } else {
        log(`${unit.name}'s ${ab.name} misses ${target.name} (${f.hit}% — ${f.reasons.filter(r => r.includes('−')).join('; ')}).`);
        await animateEvents([{ type: 'miss', target, note: 'MISS' }], unit);
      }
    } else {
      const res = resolveStrike(state.board, unit, target, abilityId, state.log);
      await animateEvents(res.events, unit);
      if (res.hit && target.hp > 0 && (ab.push || ab.pull)) shoveTarget(unit, target, ab);
      if (target.hp <= 0) kills++;
      // counter-attack
      if (target.hp > 0 && res.forecast.counter && unit.hp > 0 && !ab.aoe) {
        await delay(160);
        const back = resolveStrike(state.board, target, unit, null, state.log);
        log(`↩ ${target.name} counter-attacks!`);
        await animateEvents(back.events, target);
      }
    }
  }
  const xpGain = 8 + kills * 14 + (ab.kind === 'heal' || ab.kind === 'ward' ? 6 : 0);
  if (gainXp(unit, xpGain, state.log)) sfx.levelup();
  if (ab.kind === 'leap') {
    unit.postLeapMove = true;
    unit.acted = true;
    log(`${unit.name} may move again after the leap (click a blue tile, or press W).`);
  } else {
    unit.acted = true;
  }
  state.undoStack = null;
  state.busy = false;
  refreshThreat();
  if (checkEnd()) return;
  const next = living('player').find(u => !u.acted && u.abilities && u.abilities.length)
    || (unit.postLeapMove ? unit : null);
  selectUnit(next || unit);
}

async function moveSelectedTo(unit, tx, ty) {
  const range = unit._range || movementRange(state.board, unit, state.units.concat(state.structures));
  const path = pathTo(range, unit, tx, ty);
  state.undoStack = { unit, x: unit.x, y: unit.y };
  state.busy = true;
  await animateMove(unit, path);
  state.busy = false;
  if (unit.postLeapMove) {
    unit.postLeapMove = false;
    log(`${unit.name} lands and catches their breath.`);
    const next = living('player').find(u => !u.acted && u.abilities && u.abilities.length);
    selectUnit(next || unit);
  } else {
    unit.moved = true;
    log(`${unit.name} moves to ${terrainAt(state.board, tx, ty).name}. Pick an ability, or press W to wait.`);
    selectUnit(unit);
  }
  checkEnd();
}

function waitUnit(unit) {
  unit.acted = true;
  unit.postLeapMove = false;
  state.undoStack = null;
  log(`${unit.name} waits, lantern raised.`);
  if (checkEnd()) return;
  const next = living('player').find(u => !u.acted && u.abilities && u.abilities.length);
  selectUnit(next || unit);
  if (!next) log('All wardens have acted — End Turn (Space) when ready.');
}

// ------------------------------------------------------------ enemy phase
async function enemyPhase() {
  state.phase = 'foe';
  state.selected = null; state.moveTiles = []; state.attackTiles = [];
  state.forecast = null; state.forecastTarget = null;
  log('🌫 The fog moves…');
  await delay(420);
  // status ticks for foes
  await animateEvents(tickStatuses(state.units, 'foe', state.log), null);
  if (checkEnd()) return;

  for (const foe of living('foe').slice()) {
    if (foe.hp <= 0 || state.result) continue;
    if (foe.statuses.stun) {
      log(`✦ ${foe.name} is stunned and loses its turn.`);
      state.effects.floatText(foe.x, foe.y, 'STUNNED', '#ffcc80');
      await delay(300);
      continue;
    }
    selectUnit(foe);
    // boss toll: area stun around the boss
    if (bossTollDue(foe, state.round)) {
      sfx.bell();
      state.effects.shake = 6;
      state.effects.burst(foe.x, foe.y, '#ffd54f', 30, 4);
      log(`🔔 ${foe.name} TOLLS! Wardens within 2 tiles are stunned.`);
      for (const w of living('player')) {
        if (dist(foe, w) <= 2 && !w.isCart) applyStatus(w, 'stun', state.log);
      }
      await delay(650);
    }
    if (foe.type === 'choir') {
      const hurt = living('foe').filter(f => f !== foe && f.hp < f.maxhp)
        .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
      if (hurt) {
        hurt.hp = Math.min(hurt.maxhp, hurt.hp + 8);
        log(`♫ The Sunken Choir sings ${hurt.name} back together (+8 HP).`);
        await animateEvents([{ type: 'heal', target: hurt, dmg: -8 }], foe);
      }
    }
    const plan = planFoeTurn(state.board, foe, state.units, state.structures.filter(s => !state.units.includes(s)));
    if (plan.path && plan.path.length) await animateMove(foe, plan.path);
    if (plan.target && plan.target.hp > 0) {
      const d = dist(foe, plan.target);
      const [lo, hi] = foe.range || [1, 1];
      if (d >= lo && d <= hi) {
        const res = resolveStrike(state.board, foe, plan.target, null, state.log);
        await animateEvents(res.events, foe);
        if (res.hit && plan.target.hp > 0 && foe.status) {
          applyStatus(plan.target, foe.status, state.log);
          await animateEvents([{ type: 'status', target: plan.target, status: foe.status }], foe);
        }
        if (res.hit && plan.target.hp > 0 && foe.shove) shoveTarget(foe, plan.target, { push: 1 });
        if (foe.behaviour === 'pack') {
          const mates = living('foe').filter(f => f !== foe && dist(f, plan.target) === 1).length;
          if (mates && res.hit && plan.target.hp > 0) {
            plan.target.hp -= 2;
            log(`🐺 Pack bite: +2 damage from the flanking hound.`);
            state.effects.floatText(plan.target.x, plan.target.y, '-2 pack', '#ffcc80');
          }
        }
      }
    }
    foe.acted = true;
    if (checkEnd()) return;
    await delay(140);
  }
  decayStatuses(state.units, 'foe');

  // reinforcements + tide + new round
  state.round++;
  const ch = state.chapter;
  for (const wave of ch.reinforcements || []) {
    if (wave.round === state.round) {
      for (const [type, x, y] of wave.foes) {
        if (!unitAt(x, y)) {
          const foe = makeFoe(type, x, y);
          state.units.push(foe);
          state.effects.burst(x, y, '#cfd8dc', 18, 2.4);
          log(`🌫 ${foe.name} condenses out of the fog!`);
        }
      }
      sfx.bell();
    }
  }
  if (ch.tide && (state.round - 1) % 3 === 0 && state.round > 1) {
    const changed = raiseTide(state.board);
    if (changed.length) {
      sfx.tide();
      log(`🌊 THE TIDE RISES — ${changed.length} shallows become deep water. Bridges are lifelines now.`);
      for (const c of changed) state.effects.burst(c.x, c.y, '#82b1ff', 6, 1.6);
      for (const u of state.units) {
        if (u.hp > 0 && terrainAt(state.board, u.x, u.y).name === 'Deep Water' && !u.fly && !u.swim) {
          u.hp -= 5;
          log(`${u.name} is caught by the rising tide (-5 HP)!`);
          state.effects.floatText(u.x, u.y, 'TIDE -5', '#82b1ff');
        }
      }
    }
  }
  // player turn begins
  state.phase = 'player';
  await animateEvents(tickStatuses(state.units, 'player', state.log), null);
  for (const u of state.units) {
    u.acted = u.isBeacon ? true : false;
    u.moved = false; u.postLeapMove = false;
    for (const id of Object.keys(u.cooldowns)) if (u.cooldowns[id] > 0) u.cooldowns[id]--;
  }
  decayStatuses(state.units, 'player');
  // mother-of-fog spawn phases
  for (const foe of living('foe')) {
    const phase = spawnPhaseCrossed(foe);
    if (phase) {
      for (const [dx, dy] of [[1, 0], [-1, 0]]) {
        const nx = foe.x + dx, ny = foe.y + dy;
        if (inBounds(state.board, nx, ny) && !unitAt(nx, ny) && terrainAt(state.board, nx, ny).pass) {
          state.units.push(makeFoe('husk', nx, ny));
          log('♛ The Mother of Fog births a husk from her own mist!');
        }
      }
    }
  }
  refreshThreat();
  log(`— Round ${state.round}: your turn. —`);
  if (checkEnd()) return;
  selectUnit(living('player').find(u => !u.acted && u.abilities && u.abilities.length) || null);
}

async function endPlayerTurn() {
  if (state.phase !== 'player' || state.busy || state.result) return;
  state.busy = true;
  await enemyPhase();
  state.busy = false;
}

// ------------------------------------------------------------ input
function handleButton(id, ev) {
  initAudio();
  if (id === 'campaign' || id === 'campaign2') { state.screen = 'campaign'; sfx.select(); }
  else if (id === 'title') state.screen = 'title';
  else if (id === 'codex') { state.codexReturn = state.screen; state.screen = 'codex'; }
  else if (id === 'back') state.screen = state.codexReturn || 'title';
  else if (id === 'difficulty') {
    state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
    state.difficulty = DIFFICULTIES[state.difficultyIndex];
    saveGame(); sfx.select();
  } else if (id.startsWith('chapter:')) {
    const cid = Number(id.split(':')[1]);
    if (state.focusChapter === cid) { seedRng(Date.now() % 1000000000); startChapter(cid); }
    else { state.focusChapter = cid; sfx.select(); }
  } else if (id.startsWith('roster:')) {
    const i = Number(id.split(':')[1]);
    const entry = state.roster[i];
    const btn = state.buttons.find(b => b.id === id);
    const localY = ev ? ev.y - btn.y : 0;
    if (ev && ev.shiftKey) {
      entry.trait = (entry.trait + 1) % TRAITS.length;
      log(`${entry.name} trait → ${TRAITS[entry.trait].name} (${TRAITS[entry.trait].note})`);
    } else if (localY > 78) {
      const deployedCount = state.roster.filter(r => r.deployed).length;
      if (entry.deployed && deployedCount <= 6) log('Six wardens must sail. Deploy someone else first.');
      else if (!entry.deployed && deployedCount >= 6) log('Six already deployed — bench one first (click their card bottom).');
      else entry.deployed = !entry.deployed;
    } else {
      entry.weapon = (entry.weapon + 1) % WEAPONS[entry.cls].length;
    }
    saveGame(); sfx.select();
  } else if (id.startsWith('ability:')) {
    state.chosenAbility = id.split(':')[1];
    if (state.selected) {
      state.attackTiles = abilityTiles(state.board, state.selected, ABILITIES[state.chosenAbility]);
      updateForecast();
    }
    sfx.select();
  } else if (id === 'undo') {
    const u = state.undoStack;
    if (u && state.phase === 'player' && !state.busy) {
      u.unit.x = u.x; u.unit.y = u.y; u.unit.moved = false;
      state.undoStack = null;
      log(`↩ ${u.unit.name} steps back. Move undone.`);
      selectUnit(u.unit);
    }
  } else if (id === 'threat') { state.showThreat = !state.showThreat; }
  else if (id === 'endturn') endPlayerTurn();
  else if (id === 'nextchapter') { seedRng(Date.now() % 1000000000); startChapter(state.chapter.id + 1); }
  else if (id === 'retry') { seedRng(Date.now() % 1000000000); startChapter(state.chapter.id); }
}

async function handleTileClick(tx, ty) {
  if (state.screen !== 'battle' || state.busy || state.result || state.phase !== 'player') return;
  initAudio();
  const sel = state.selected;
  const clicked = unitAt(tx, ty);
  // ability target?
  if (sel && sel.side === 'player' && !sel.acted && state.chosenAbility
    && state.attackTiles.some(t => t.x === tx && t.y === ty) && clicked) {
    const ab = ABILITIES[state.chosenAbility];
    const wantsAlly = ab.kind === 'heal' || ab.kind === 'ward';
    if ((wantsAlly && clicked.side === 'player') || (!wantsAlly && clicked.side === 'foe')) {
      await executeAbility(sel, state.chosenAbility, tx, ty);
      return;
    }
  }
  // move?
  if (sel && sel.side === 'player' && !sel.acted || (sel && sel.postLeapMove)) {
    if (state.moveTiles.some(t => t.x === tx && t.y === ty) && !clicked) {
      await moveSelectedTo(sel, tx, ty);
      return;
    }
  }
  if (clicked === sel && sel.side === 'player' && !sel.acted) { waitUnit(sel); return; }
  if (clicked) { selectUnit(clicked); sfx.select(); return; }
  // empty tile: show terrain info in the log
  const t = terrainAt(state.board, tx, ty);
  log(`${t.name}: ${t.note}`);
}

function canvasPos(canvas, ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (W / rect.width),
    y: (ev.clientY - rect.top) * (H / rect.height),
    shiftKey: ev.shiftKey,
  };
}

// ------------------------------------------------------------ rendering
function render(ctx, time, dt) {
  state.effects.update(dt);
  ctx.save();
  if (state.effects.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.effects.shake, (Math.random() - 0.5) * state.effects.shake);
  }
  if (state.screen === 'title') state.buttons = drawTitle(ctx, state, time);
  else if (state.screen === 'campaign') state.buttons = drawCampaign(ctx, state, time);
  else if (state.screen === 'codex') state.buttons = drawCodex(ctx, state, time);
  else if (state.screen === 'battle') {
    ctx.fillStyle = '#0d2233'; ctx.fillRect(0, 0, W, H);
    drawTopBar(ctx, state);
    drawTurnOrder(ctx, state, time);
    drawBoard(ctx, state, time);
    const sorted = state.units.slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) {
      if (u.hp <= 0) continue;
      drawUnit(ctx, u, time, {
        selected: state.selected === u,
        targeted: state.forecastTarget === u,
      });
    }
    state.effects.draw(ctx);
    state.buttons = drawSidePanel(ctx, state, time);
    drawLogBar(ctx, state);
    if (state.result) state.buttons = state.buttons.concat(drawEnd(ctx, state, time));
  }
  ctx.restore();
}

// ------------------------------------------------------------ demo / shots
// Deterministic real-game states for screenshots and the attract demo.
// These run the actual setup + rules; only the dice seed and unit placement
// are pinned, exactly like a saved game.
function setupShot(name) {
  seedRng(20261214);
  state.difficulty = DIFFICULTIES[1]; state.difficultyIndex = 1;
  if (name === 'title') { state.screen = 'title'; return; }
  if (name === 'campaign') {
    state.unlocked = 4; state.focusChapter = 4; ensureWitch();
    state.roster.forEach((r, i) => { r.level = 1 + (i % 3); });
    state.screen = 'campaign'; return;
  }
  if (name === 'codex') { state.codexReturn = 'title'; state.screen = 'codex'; return; }
  if (name === 'cover' || name === 'battle') {
    startChapter(name === 'cover' ? 1 : 6);
    state.round = name === 'cover' ? 3 : 4;
    const byCls = cls => state.units.find(u => u.cls === cls);
    const byType = t => state.units.find(u => u.type === t);
    if (name === 'cover') {
      // mid-battle: archer on high rock, marked husk in volley range,
      // keeper + medic statuses visible, forecast panel open
      const archer = byCls('archer'); archer.x = 9; archer.y = 1; // high rock
      const keeper = byCls('keeper'); keeper.x = 6; keeper.y = 4; keeper.statuses.shield = 2; keeper.shieldPool = 6;
      const spear = byCls('spear'); spear.x = 7; spear.y = 5;
      const reef = byCls('reef'); reef.x = 7; reef.y = 3; reef.hp = 27;
      const medic = byCls('medic'); medic.x = 5; medic.y = 5;
      const knight = byCls('knight'); knight.x = 6; knight.y = 6; knight.acted = true;
      const husk = byType('husk'); husk.x = 10; husk.y = 4; husk.hp = 11; husk.statuses.marked = 2; husk.statuses.burn = 1;
      const hound = state.units.filter(u => u.type === 'hound')[0]; hound.x = 9; hound.y = 6; hound.statuses.slow = 2;
      const foeArcher = byType('archer'); foeArcher.x = 12; foeArcher.y = 2;
      state.log = [
        '✹ Maren Flare Bolt → Fog Husk: marked ◎. Allies hit it far more easily.',
        '♨ Kindle splashes burning oil — the husk is burning 🔥.',
        '🌊 The tide rises next round. Bridges are lifelines now.',
      ];
      selectUnit(archer);
      state.chosenAbility = 'volley';
      state.attackTiles = abilityTiles(state.board, archer, ABILITIES.volley);
      state.hover = { x: husk.x, y: husk.y };
      updateForecast();
      state.effects.burst(husk.x, husk.y, '#ffb84d', 16, 2.2);
      state.effects.floatText(husk.x, husk.y, 'MARKED ◎', '#ffd54f');
    } else {
      const keeper = byCls('keeper'); keeper.x = 7; keeper.y = 4; keeper.hp = 17;
      const knight = byCls('knight'); knight.x = 8; knight.y = 5; knight.statuses.shield = 2; knight.shieldPool = 5;
      const medic = byCls('medic'); medic.x = 6; medic.y = 5; medic.statuses.regen = 2;
      const spear = byCls('spear'); spear.x = 8; spear.y = 3; spear.statuses.poison = 2;
      const ninth = byType('ninth'); ninth.hp = 47; ninth.statuses.marked = 1;
      const brute = state.units.filter(u => u.type === 'brute')[0]; brute.x = 9; brute.y = 4; brute.hp = 19; brute.statuses.burn = 2; brute.statuses.oiled = 1;
      state.log = [
        '🔔 The Ninth Bell tolls — wardens nearby are stunned ✦!',
        '🛢 Pell oils the brute. Kindle will now deal double.',
        '⚓ Ser Anchor holds the bridge. The choir is healing its congregation.',
      ];
      selectUnit(keeper);
      state.chosenAbility = 'kindle';
      state.attackTiles = abilityTiles(state.board, keeper, ABILITIES.kindle);
      state.hover = { x: brute.x, y: brute.y };
      updateForecast();
      state.effects.burst(brute.x, brute.y, '#ff7043', 20, 2.6);
      state.effects.floatText(brute.x, brute.y, 'OILED 🛢', '#ffcc80');
    }
    refreshThreat();
    return;
  }
  if (name === 'victory') {
    startChapter(6);
    state.round = 9;
    for (const f of living('foe')) f.hp = 0;
    const ninth = state.units.find(u => u.type === 'ninth');
    if (ninth) ninth.hp = 0;
    state.units.forEach(u => { if (u.side === 'player') { u.level += 2; u.hp = Math.max(9, u.hp - 6); } });
    checkEnd();
  }
}

// Headless honest playtest: both sides use their real planners + forecast
// dice, no animation. Returns the outcome of a full chapter.
export function simulateChapter(id, maxRounds = 40) {
  seedRng(987654321);
  startChapter(id);
  let guard = 0;
  while (!state.result && state.round <= maxRounds && guard++ < 400) {
    // player phase (synchronous)
    tickStatuses(state.units, 'player', state.log);
    for (const unit of living('player').slice()) {
      if (state.result || unit.hp <= 0 || !unit.abilities || !unit.abilities.length) continue;
      if (unit.statuses.stun) { unit.acted = true; continue; }
      const plan = planWardenTurn(state.board, unit, state.units, unit.abilities);
      unit.x = plan.dest.x; unit.y = plan.dest.y;
      if (plan.target && plan.abilityId) {
        const ab = ABILITIES[plan.abilityId];
        unit.cooldowns[plan.abilityId] = ab.cd + 1;
        const res = resolveStrike(state.board, unit, plan.target, plan.abilityId, state.log);
        if (res.hit && plan.target.hp > 0 && (ab.push || ab.pull)) shoveTarget(unit, plan.target, ab);
        if (plan.target.hp > 0 && res.forecast.counter) resolveStrike(state.board, plan.target, unit, null, state.log);
        gainXp(unit, plan.target.hp <= 0 ? 22 : 8, state.log);
      }
      unit.acted = true;
      if (checkEnd()) break;
    }
    if (state.result) break;
    decayStatuses(state.units, 'player');
    // foe phase (synchronous mirror of enemyPhase, minus animation)
    tickStatuses(state.units, 'foe', state.log);
    for (const foe of living('foe').slice()) {
      if (state.result || foe.hp <= 0) continue;
      if (foe.statuses.stun) continue;
      if (bossTollDue(foe, state.round)) {
        for (const w of living('player')) if (dist(foe, w) <= 2 && !w.isCart) applyStatus(w, 'stun', state.log);
      }
      const plan = planFoeTurn(state.board, foe, state.units, state.structures.filter(s => !state.units.includes(s)));
      foe.x = plan.dest.x; foe.y = plan.dest.y;
      if (plan.target && plan.target.hp > 0) {
        const d = dist(foe, plan.target);
        const [lo, hi] = foe.range || [1, 1];
        if (d >= lo && d <= hi) {
          const res = resolveStrike(state.board, foe, plan.target, null, state.log);
          if (res.hit && plan.target.hp > 0 && foe.status) applyStatus(plan.target, foe.status, state.log);
          if (res.hit && plan.target.hp > 0 && foe.shove) shoveTarget(foe, plan.target, { push: 1 });
        }
      }
      if (checkEnd()) break;
    }
    if (state.result) break;
    decayStatuses(state.units, 'foe');
    state.round++;
    for (const wave of state.chapter.reinforcements || []) {
      if (wave.round === state.round) {
        for (const [type, x, y] of wave.foes) if (!unitAt(x, y)) state.units.push(makeFoe(type, x, y));
      }
    }
    if (state.chapter.tide && (state.round - 1) % 3 === 0 && state.round > 1) raiseTide(state.board);
    for (const u of state.units) {
      u.acted = !!u.isBeacon; u.moved = false;
      for (const cid of Object.keys(u.cooldowns)) if (u.cooldowns[cid] > 0) u.cooldowns[cid]--;
    }
    refreshThreat();
    checkEnd();
  }
  return {
    chapter: id, result: state.result || 'unfinished', rounds: state.round,
    wardensAlive: living('player').filter(u => !u.isCart).length,
    foesAlive: living('foe').length, logTail: state.log.slice(-5),
  };
}

// ------------------------------------------------------------ boot
export function boot(canvas) {
  loadGame();
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) setupShot(shot);
  else if (params.get('demo')) setupShot('cover');

  canvas.addEventListener('mousemove', ev => {
    const pos = canvasPos(canvas, ev);
    state.mouse = pos;
    if (state.screen === 'battle' && state.board) {
      const tx = Math.floor((pos.x - BOARD_X) / TILE);
      const ty = Math.floor((pos.y - BOARD_Y) / TILE);
      if (inBounds(state.board, tx, ty)) {
        state.hover = { x: tx, y: ty };
        const sel = state.selected;
        if (sel && sel._range && state.moveTiles.some(t => t.x === tx && t.y === ty)) {
          state.hoverPath = [{ x: sel.x, y: sel.y }, ...pathTo(sel._range, sel, tx, ty)];
        } else state.hoverPath = null;
        updateForecast();
      } else { state.hover = null; state.hoverPath = null; }
    }
  });
  canvas.addEventListener('click', ev => {
    const pos = canvasPos(canvas, ev);
    const btn = state.buttons.slice().reverse()
      .find(b => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
    if (btn) { handleButton(btn.id, pos); return; }
    if (state.screen === 'battle') {
      const tx = Math.floor((pos.x - BOARD_X) / TILE);
      const ty = Math.floor((pos.y - BOARD_Y) / TILE);
      if (inBounds(state.board, tx, ty)) handleTileClick(tx, ty);
    }
  });
  window.addEventListener('keydown', ev => {
    if (state.screen !== 'battle') return;
    if (ev.code === 'Space') { ev.preventDefault(); endPlayerTurn(); }
    else if (ev.key === 'u' || ev.key === 'U') handleButton('undo');
    else if (ev.key === 'w' || ev.key === 'W') {
      const sel = state.selected;
      if (sel && sel.side === 'player' && !sel.acted) waitUnit(sel);
      else if (sel && sel.postLeapMove) waitUnit(sel);
    } else if (ev.key === 'Escape') {
      state.chosenAbility = null; state.attackTiles = []; state.forecast = null;
    } else if (['1', '2', '3'].includes(ev.key) && state.selected && state.selected.abilities) {
      const id = state.selected.abilities[Number(ev.key) - 1];
      if (id) handleButton('ability:' + id);
    }
  });

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(50, now - last);
    last = now;
    render(ctx, now, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // exposed for the headless playtest harness
  window.TIDEWARDENS = { state, startChapter, simulateChapter, setupShot, handleTileClick, handleButton };
}
