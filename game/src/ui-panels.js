// ui-panels.js — everything around the board: title screen, campaign map,
// codex, turn-order bar, unit panel, ability buttons, the damage forecast
// with its miss reasons, battle log, and victory/defeat screens.
// Each draw returns the clickable buttons it painted, for the controller.

import { ABILITIES, CLASSES, CREATURES, BOSSES, TERRAIN, STATUSES, TRAITS, WEAPONS } from './data-units.js';
import { CHAPTERS, TUTORIAL } from './data-campaign.js';

export const W = 1280, H = 720;
const INK = '#f3ead8', DIM = '#b9c4c9', GOLD = '#e8c476', PANEL = 'rgba(16,32,44,0.92)';

export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,106,0.65)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(title, x + 14, y + 22);
  }
}

export function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const disabled = !!opts.disabled;
  ctx.fillStyle = disabled ? 'rgba(70,80,88,0.55)' : opts.active ? '#8a6a2f' : opts.danger ? '#7a2e2e' : '#23465e';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = disabled ? 'rgba(160,170,180,0.4)' : GOLD; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.stroke();
  ctx.fillStyle = disabled ? '#9aa5ab' : INK;
  ctx.font = `bold ${opts.font || 15}px Georgia`; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  if (!disabled) buttons.push({ id, x, y, w, h });
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines = 4) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH); lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return lines;
}

// ------------------------------------------------------------ battle chrome
export function drawTopBar(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 60);
  grad.addColorStop(0, '#0d2233'); grad.addColorStop(1, '#14334a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, 58);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(W, 58); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = 'bold 25px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('✹ TIDEWARDENS', 18, 38);
  ctx.fillStyle = INK; ctx.font = 'bold 17px Georgia';
  ctx.fillText(`Chapter ${state.chapter.id}: ${state.chapter.name}`, 330, 26);
  ctx.fillStyle = DIM; ctx.font = '14px Georgia';
  ctx.fillText(state.chapter.goal, 330, 47);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.phase === 'player' ? '#69f0ae' : '#ff8a80';
  ctx.font = 'bold 19px Georgia';
  ctx.fillText(state.phase === 'player' ? 'YOUR TURN' : 'THE FOG MOVES', 1262, 27);
  ctx.fillStyle = DIM; ctx.font = '14px Georgia';
  const tideTxt = state.chapter.tide ? `🌊 Tide rises in ${3 - ((state.round - 1) % 3)} round(s) · level ${state.board.tideLevel}` : '🌫 Fog tide — no dawn yet';
  ctx.fillText(`Round ${state.round} · ${state.difficulty.name} · ${tideTxt}`, 1262, 48);
  ctx.textAlign = 'left';
}

// Turn order: every living unit by speed, wardens gold-ringed, fog pale,
// already-acted dimmed, current selection crowned.
export function drawTurnOrder(ctx, state, time) {
  panel(ctx, 18, 64, 754, 46, null);
  ctx.fillStyle = GOLD; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('TURN', 28, 83); ctx.fillText('ORDER', 28, 99);
  const order = state.units.filter(u => u.hp > 0).slice().sort((a, b) => b.spd - a.spd);
  order.slice(0, 18).forEach((u, i) => {
    const cx = 108 + i * 37, cy = 87;
    ctx.save();
    if (u.acted) ctx.globalAlpha = 0.35;
    ctx.fillStyle = u.side === 'player' ? '#2c4a2e' : '#2e3d4a';
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.fill();
    ctx.strokeStyle = state.selected === u ? '#ffffff' : u.side === 'player' ? GOLD : '#a9c6de';
    ctx.lineWidth = state.selected === u ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke();
    ctx.fillStyle = u.color; ctx.font = '16px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(u.glyph, cx, cy + 6);
    ctx.fillStyle = DIM; ctx.font = '9px Georgia';
    ctx.fillText(u.spd, cx, cy + 26);
    ctx.restore();
  });
  ctx.textAlign = 'left';
}

export function drawSidePanel(ctx, state, time) {
  const buttons = [];
  const x = 792, w = 470;
  panel(ctx, x, 64, w, 576, null);
  const sel = state.selected;
  let y = 64;
  if (sel) {
    ctx.fillStyle = sel.color; ctx.font = '30px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(sel.glyph, x + 16, y + 42);
    ctx.fillStyle = INK; ctx.font = 'bold 21px Georgia';
    ctx.fillText(`${sel.name}`, x + 56, y + 32);
    ctx.fillStyle = DIM; ctx.font = '14px Georgia';
    const sub = sel.side === 'player'
      ? `${sel.className} · Lv ${sel.level} · XP ${sel.xp}/${30 + (sel.level - 1) * 20} · ${sel.weapon.name} · ${sel.trait.name}`
      : `${sel.className}${sel.boss ? ' · BOSS' : ''} · ${sel.note || ''}`;
    wrap(ctx, sub, x + 56, y + 52, w - 70, 16, 2);
    y += 86;
    // stat chips
    const chips = [
      `HP ${Math.max(0, sel.hp)}/${sel.maxhp}`, `ATK ${sel.atk}`, `DEF ${sel.def}`,
      `MOVE ${sel.move}`, `SPD ${sel.spd}`, `EVADE ${sel.evade}%`,
    ];
    if (sel.shieldPool) chips.push(`⛨ ${sel.shieldPool}`);
    chips.forEach((chip, i) => {
      const cx = x + 14 + (i % 4) * 112, cy = y + Math.floor(i / 4) * 30;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.roundRect(cx, cy, 104, 24, 6); ctx.fill();
      ctx.fillStyle = INK; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
      ctx.fillText(chip, cx + 52, cy + 16);
    });
    y += Math.ceil(chips.length / 4) * 30 + 8;
    const statusIds = Object.keys(sel.statuses);
    if (statusIds.length) {
      ctx.fillStyle = '#ffcc80'; ctx.font = '13px Georgia'; ctx.textAlign = 'left';
      ctx.fillText(statusIds.map(id => `${STATUSES[id].icon} ${STATUSES[id].name} (${sel.statuses[id]})`).join('   '), x + 16, y + 4);
      y += 20;
    }
    if (sel.side === 'player' && sel.abilities) {
      ctx.fillStyle = GOLD; ctx.font = 'bold 14px Georgia'; ctx.textAlign = 'left';
      ctx.fillText(sel.acted ? 'ABILITIES — already acted' : 'ABILITIES — pick one, then a target', x + 16, y + 14);
      y += 22;
      sel.abilities.forEach((id, i) => {
        const ab = ABILITIES[id];
        const cd = sel.cooldowns[id] || 0;
        const by = y + i * 52;
        button(ctx, buttons, 'ability:' + id, x + 14, by, w - 28, 46,
          `${ab.icon} ${ab.name}  ·  rng ${ab.range[0]}–${ab.range[1]}${ab.power ? '  ·  pow ' + ab.power : ''}${cd ? '  ·  cooldown ' + cd : ''}`,
          { active: state.chosenAbility === id, disabled: sel.acted || cd > 0 || state.phase !== 'player', font: 15 });
        ctx.fillStyle = DIM; ctx.font = 'italic 12px Georgia'; ctx.textAlign = 'left';
        // note sits inside lower edge via second line overlay
        ctx.fillText(ab.note, x + 26, by + 40);
      });
      y += sel.abilities.length * 52 + 6;
    }
  } else {
    ctx.fillStyle = INK; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'left';
    ctx.fillText('Select a warden', x + 16, y + 36);
    ctx.fillStyle = DIM; ctx.font = '14px Georgia';
    wrap(ctx, 'Blue frames: where they can move. Red frames: what the chosen ability can reach. Hover a foe for the full damage forecast — including why a shot might miss.', x + 16, y + 60, w - 32, 18, 4);
    y += 140;
  }

  // ---- damage forecast
  if (state.forecast && state.forecastTarget) {
    const f = state.forecast, t = state.forecastTarget;
    panel(ctx, x + 12, y, w - 24, 150, null);
    ctx.fillStyle = f.lethal ? '#ff8a80' : GOLD;
    ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(`⚔ FORECAST — ${f.ability.name} vs ${t.name}${f.lethal ? '  ·  LETHAL' : ''}`, x + 26, y + 24);
    ctx.fillStyle = INK; ctx.font = 'bold 20px Georgia';
    ctx.fillText(`${f.dmg} dmg`, x + 26, y + 54);
    ctx.fillStyle = f.hit >= 75 ? '#69f0ae' : f.hit >= 50 ? '#ffd54f' : '#ff8a80';
    ctx.fillText(`${f.hit}% hit`, x + 150, y + 54);
    ctx.fillStyle = '#e1bee7';
    ctx.fillText(`${f.crit}% crit`, x + 280, y + 54);
    ctx.fillStyle = DIM; ctx.font = '13px Georgia';
    if (f.counter) ctx.fillText(`Counter: ${f.counter.dmg} dmg at ${f.counter.hit}%`, x + 26, y + 76);
    else ctx.fillText('No counter-attack (out of their range)', x + 26, y + 76);
    ctx.fillStyle = '#ffcc80'; ctx.font = '12.5px Georgia';
    wrap(ctx, 'Why it may miss: ' + f.reasons.join(' · '), x + 26, y + 96, w - 52, 16, 3);
    y += 158;
  }

  // ---- action buttons pinned to panel bottom
  const by = 640 - 52;
  button(ctx, buttons, 'undo', x + 14, by, 104, 40, '↩ Undo (U)', { disabled: !state.undoStack || state.phase !== 'player' });
  button(ctx, buttons, 'threat', x + 126, by, 124, 40, state.showThreat ? 'Threat: ON' : 'Threat: off', { active: state.showThreat });
  button(ctx, buttons, 'codex', x + 258, by, 92, 40, '📖 Codex');
  button(ctx, buttons, 'endturn', x + 358, by, 98, 40, 'End Turn ⏭', { danger: false, disabled: state.phase !== 'player' });
  return buttons;
}

export function drawLogBar(ctx, state) {
  panel(ctx, 18, 650, 1244, 58, null);
  ctx.fillStyle = GOLD; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('BATTLE LOG', 32, 670);
  ctx.fillStyle = DIM; ctx.font = '13.5px Georgia';
  const lines = state.log.slice(-3);
  lines.forEach((line, i) => ctx.fillText(line.slice(0, 168), 130, 666 + i * 17));
  ctx.fillStyle = 'rgba(185,196,201,0.75)'; ctx.font = '12px Georgia'; ctx.textAlign = 'right';
  ctx.fillText('Click warden → blue tile moves → ability → target · U undo · Space end turn · Esc cancel', 1248, 702);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------ title screen
export function drawTitle(ctx, state, time) {
  const buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1c2c'); grad.addColorStop(0.55, '#123650'); grad.addColorStop(1, '#1d4e5e');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // fog banks + lighthouse beams
  for (let i = 0; i < 7; i++) {
    const fy = 420 + i * 42 + Math.sin(time / 1600 + i) * 8;
    ctx.fillStyle = `rgba(200,220,235,${0.05 + i * 0.02})`;
    ctx.beginPath(); ctx.ellipse(640 + Math.sin(time / 2400 + i * 2) * 120, fy, 760, 34, 0, 0, 7); ctx.fill();
  }
  for (const lx of [180, 1100]) {
    const sway = Math.sin(time / 1800 + lx) * 0.35;
    const beam = ctx.createLinearGradient(lx, 210, lx + Math.sin(sway) * 620, 520);
    beam.addColorStop(0, 'rgba(255,220,140,0.5)'); beam.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, 205);
    ctx.lineTo(lx + Math.sin(sway) * 620 - 90, 540);
    ctx.lineTo(lx + Math.sin(sway) * 620 + 90, 540);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.moveTo(lx - 26, 470); ctx.lineTo(lx - 13, 220); ctx.lineTo(lx + 13, 220); ctx.lineTo(lx + 26, 470); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eceff1'; ctx.fillRect(lx - 20, 300, 40, 34); ctx.fillRect(lx - 16, 380, 32, 30);
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(lx, 208, 13 + Math.sin(time / 300) * 2, 0, 7); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = 'bold 84px Georgia';
  ctx.fillText('TIDEWARDENS', 640, 150);
  ctx.fillStyle = INK; ctx.font = 'italic 24px Georgia';
  ctx.fillText('Lanterns Against the Living Fog', 640, 190);
  ctx.font = '17px Georgia'; ctx.fillStyle = DIM;
  ctx.fillText('10 warden classes · 30 combining abilities · 12 fog creatures + 3 bosses · 6 chapters · 10 terrains · a tide that rewrites the map', 640, 228);

  panel(ctx, 340, 252, 600, 196, null);
  ctx.fillStyle = GOLD; ctx.font = 'bold 16px Georgia';
  ctx.fillText('HOW TO PLAY', 640, 280);
  ctx.fillStyle = INK; ctx.font = '14.5px Georgia'; ctx.textAlign = 'left';
  TUTORIAL.forEach((line, i) => wrap(ctx, '• ' + line, 368, 306 + i * 23, 545, 17, 1));
  ctx.textAlign = 'center';

  button(ctx, buttons, 'campaign', 490, 472, 300, 54, '⚓  BEGIN THE CROSSING', { font: 19 });
  button(ctx, buttons, 'codex', 490, 538, 145, 44, '📖 Codex');
  button(ctx, buttons, 'difficulty', 645, 538, 145, 44, `Difficulty: ${state.difficulty.name.split(' ')[0]}`);
  ctx.fillStyle = DIM; ctx.font = '13px Georgia';
  ctx.fillText(`Difficulty: ${state.difficulty.name} — ${state.difficulty.note}`, 640, 608);
  ctx.fillText('Keyboard + mouse · offline · every sound synthesized · progress saved in your browser', 640, 688);
  return buttons;
}

// ------------------------------------------------------------ campaign map
export function drawCampaign(ctx, state, time) {
  const buttons = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0d2438'); grad.addColorStop(1, '#17506b');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GOLD; ctx.font = 'bold 40px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('THE CROSSING — CAMPAIGN', 640, 58);
  ctx.fillStyle = DIM; ctx.font = '16px Georgia';
  ctx.fillText('Six chapters, six objectives. Wardens keep XP and levels; a recruit joins at the Tide-Gate.', 640, 86);

  // island chain
  const pts = CHAPTERS.map((c, i) => ({ x: 150 + i * 196, y: 240 + Math.sin(i * 1.4) * 70 }));
  ctx.strokeStyle = 'rgba(232,196,118,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  ctx.setLineDash([]);
  CHAPTERS.forEach((c, i) => {
    const p = pts[i];
    const unlocked = c.id <= state.unlocked;
    const done = c.id < state.unlocked;
    ctx.fillStyle = '#d9c08a';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 74, 30, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8fae5c';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 62, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = unlocked ? '#ffd54f' : '#607d8b';
    ctx.beginPath(); ctx.arc(p.x, p.y - 14, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y - 14, 17, 0, 7); ctx.stroke();
    ctx.fillStyle = '#10222e'; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(done ? '✓' : c.id, p.x, p.y - 7);
    ctx.fillStyle = INK; ctx.font = 'bold 16px Georgia';
    ctx.fillText(c.name, p.x, p.y + 62);
    ctx.fillStyle = DIM; ctx.font = '13px Georgia';
    ctx.fillText(c.objective.toUpperCase(), p.x, p.y + 80);
    if (unlocked) buttons.push({ id: 'chapter:' + c.id, x: p.x - 78, y: p.y - 40, w: 156, h: 128 });
  });

  const focus = CHAPTERS[state.focusChapter - 1] || CHAPTERS[0];
  panel(ctx, 90, 430, 1100, 118, null);
  ctx.fillStyle = GOLD; ctx.font = 'bold 20px Georgia'; ctx.textAlign = 'left';
  ctx.fillText(`Chapter ${focus.id}: ${focus.name} — ${focus.objective}`, 116, 462);
  ctx.fillStyle = INK; ctx.font = '15.5px Georgia';
  wrap(ctx, focus.story, 116, 488, 1040, 20, 2);
  ctx.fillStyle = '#ffcc80';
  ctx.fillText('Objective: ' + focus.goal, 116, 530);

  // roster strip: click cycles weapon, right-click / shift cycles trait
  ctx.fillStyle = GOLD; ctx.font = 'bold 15px Georgia';
  ctx.fillText('ROSTER — click: weapon · Shift+click: trait · click card bottom: deploy/bench (240 loadouts)', 90, 580);
  const step = 1100 / state.roster.length;
  state.roster.forEach((r, i) => {
    const x = 90 + i * step, y = 592, cw = step - 8, cx = x + cw / 2;
    const cls = CLASSES.find(c => c.id === r.cls);
    panel(ctx, x, y, cw, 104, null);
    if (r.deployed) {
      ctx.strokeStyle = '#69f0ae'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(x + 1, y + 1, cw - 2, 102, 10); ctx.stroke();
    }
    ctx.fillStyle = cls.color; ctx.font = '24px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(cls.glyph, cx, y + 32);
    ctx.fillStyle = INK; ctx.font = 'bold 12.5px Georgia';
    ctx.fillText(r.name, cx, y + 50);
    ctx.fillStyle = DIM; ctx.font = '10.5px Georgia';
    ctx.fillText(`Lv ${r.level} · ${cls.name}`, cx, y + 65);
    ctx.fillText(WEAPONS[r.cls][r.weapon].name, cx, y + 79);
    ctx.fillText(TRAITS[r.trait].name, cx, y + 90);
    ctx.fillStyle = r.deployed ? '#69f0ae' : '#78909c'; ctx.font = 'bold 9.5px Georgia';
    ctx.fillText(r.deployed ? '⚓ DEPLOYED' : 'bench', cx, y + 101);
    buttons.push({ id: 'roster:' + i, x, y, w: cw, h: 104 });
  });
  button(ctx, buttons, 'title', 1140, 24, 110, 40, '← Title');
  button(ctx, buttons, 'codex', 1018, 24, 110, 40, '📖 Codex');
  return buttons;
}

// ------------------------------------------------------------ codex
export function drawCodex(ctx, state, time) {
  const buttons = [];
  ctx.fillStyle = '#0d2233'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GOLD; ctx.font = 'bold 34px Georgia'; ctx.textAlign = 'center';
  const nAbilities = Object.keys(ABILITIES).length;
  ctx.fillText(`WARDEN CODEX — ${CLASSES.length} classes · ${nAbilities} abilities · ${Object.keys(CREATURES).length} creatures + ${Object.keys(BOSSES).length} bosses · ${Object.keys(TERRAIN).length} terrains`, 640, 46);
  ctx.fillStyle = DIM; ctx.font = '15px Georgia';
  ctx.fillText(`${CLASSES.length} classes × 2 weapons × ${TRAITS.length} traits = ${CLASSES.length * 2 * TRAITS.length} loadout combinations, every one playable`, 640, 70);

  // classes column
  panel(ctx, 24, 86, 610, 560, 'WARDEN CLASSES & ABILITIES');
  CLASSES.forEach((c, i) => {
    const y = 128 + i * 51;
    ctx.fillStyle = c.color; ctx.font = '22px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(c.glyph, 40, y);
    ctx.fillStyle = INK; ctx.font = 'bold 15px Georgia';
    ctx.fillText(`${c.name}${c.recruit ? ' (recruit ch.' + c.recruit + ')' : ''}  HP${c.hp} MOV${c.move} ATK${c.atk} DEF${c.def}`, 72, y - 4);
    ctx.fillStyle = DIM; ctx.font = '12.5px Georgia';
    ctx.fillText(c.abilities.map(id => `${ABILITIES[id].icon} ${ABILITIES[id].name}`).join('   ·   '), 72, y + 14);
  });
  // creatures + terrain column
  panel(ctx, 650, 86, 606, 330, 'THE LIVING FOG');
  Object.values({ ...CREATURES, ...BOSSES }).forEach((c, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 668 + col * 300, y = 128 + row * 36;
    ctx.fillStyle = c.color; ctx.font = '18px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(c.glyph, x, y);
    ctx.fillStyle = c.boss ? '#ffd54f' : INK; ctx.font = 'bold 13.5px Georgia';
    ctx.fillText(`${c.name}${c.boss ? ' ★BOSS' : ''}`, x + 30, y - 2);
    ctx.fillStyle = DIM; ctx.font = '11.5px Georgia';
    ctx.fillText(`HP${c.hp} ATK${c.atk} · ${c.behaviour}`, x + 30, y + 13);
  });
  panel(ctx, 650, 428, 606, 218, 'TERRAIN & STATUS');
  Object.values(TERRAIN).forEach((t, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 668 + col * 300, y = 462 + row * 30;
    ctx.fillStyle = INK; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'left';
    ctx.fillText(t.name, x, y);
    ctx.fillStyle = DIM; ctx.font = '11px Georgia';
    wrap(ctx, t.note, x + 108, y, 186, 13, 2);
  });
  ctx.fillStyle = '#ffcc80'; ctx.font = '13px Georgia';
  ctx.fillText(Object.values(STATUSES).map(s => `${s.icon} ${s.name}`).join('   '), 668, 632);
  button(ctx, buttons, 'back', 1140, 656, 116, 44, '← Back');
  return buttons;
}

// ------------------------------------------------------------ end screens
export function drawEnd(ctx, state, time) {
  const buttons = [];
  ctx.fillStyle = 'rgba(6,16,24,0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 130, 600, 490, null);
  const win = state.result === 'victory';
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#ffd54f' : '#ff8a80';
  ctx.font = 'bold 58px Georgia';
  ctx.fillText(win ? '✹ VICTORY' : '🌫 THE FOG PREVAILS', 640, 240);
  ctx.fillStyle = INK; ctx.font = '18px Georgia';
  wrap(ctx, state.resultText || '', 400, 282, 480, 24, 3);
  ctx.fillStyle = DIM; ctx.font = '15px Georgia';
  const alive = state.units.filter(u => u.side === 'player' && u.hp > 0).length;
  const slain = state.units.filter(u => u.side === 'foe' && u.hp <= 0).length;
  ctx.fillText(`Rounds: ${state.round} · Wardens standing: ${alive} · Fog creatures dissolved: ${slain}`, 640, 372);
  state.units.filter(u => u.side === 'player').forEach((u, i) => {
    ctx.fillStyle = u.hp > 0 ? INK : '#78909c';
    ctx.font = '14.5px Georgia';
    ctx.fillText(`${u.glyph} ${u.name} — Lv ${u.level} · HP ${Math.max(0, u.hp)}/${u.maxhp}${u.hp <= 0 ? ' (fallen)' : ''}`, 640, 404 + i * 21);
  });
  if (win && state.chapter.id < 6) button(ctx, buttons, 'nextchapter', 490, 512, 300, 48, 'Next Chapter →', { font: 18 });
  else if (win) button(ctx, buttons, 'campaign', 490, 512, 300, 48, '⚓ The Crossing is Lit!', { font: 18 });
  else button(ctx, buttons, 'retry', 490, 512, 300, 48, '↻ Retry Chapter', { font: 18 });
  button(ctx, buttons, 'campaign', 545, 512 + 56, 190, 40, 'Campaign Map');
  return buttons;
}
