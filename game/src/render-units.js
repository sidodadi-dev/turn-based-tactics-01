// render-units.js — every class and creature has its own silhouette drawn
// from shapes: cloaks, shields, bows, anchors, bells, jelly domes, hound
// bodies. HP bars, status icons, selection rings and floating combat text.

import { TILE, tilePx } from './render-board.js';
import { STATUSES } from './data-units.js';

function shadow(ctx, cx, cy, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.36, 0, 0, 7); ctx.fill();
}

// Warden silhouettes, keyed by class id. (cx, cy) is the tile centre,
// s scales for bosses/structures.
const WARDEN_ART = {
  keeper(ctx, cx, cy, c) { // hooded cloak + raised lantern
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx - 13, cy + 16); ctx.lineTo(cx + 13, cy + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 12, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 8, cy - 6); ctx.lineTo(cx + 17, cy - 14); ctx.stroke();
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(cx + 18, cy - 11, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff8e1'; ctx.beginPath(); ctx.arc(cx + 18, cy - 11, 3, 0, 7); ctx.fill();
  },
  spear(ctx, cx, cy, c) { // tall spear + round shield
    ctx.fillStyle = c; ctx.fillRect(cx - 8, cy - 8, 16, 24);
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 14, 6.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 12, cy + 16); ctx.lineTo(cx + 12, cy - 24); ctx.stroke();
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.moveTo(cx + 12, cy - 30); ctx.lineTo(cx + 8, cy - 20); ctx.lineTo(cx + 16, cy - 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.arc(cx - 12, cy + 2, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.arc(cx - 12, cy + 2, 5, 0, 7); ctx.fill();
  },
  archer(ctx, cx, cy, c) { // slim body + great bow arc
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx - 4, cy - 18); ctx.lineTo(cx - 11, cy + 16); ctx.lineTo(cx + 7, cy + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx - 3, cy - 14, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + 10, cy - 2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + 15.5, cy - 18); ctx.lineTo(cx + 15.5, cy + 14); ctx.stroke();
  },
  reef(ctx, cx, cy, c) { // massive blocky warden, coral maul
    ctx.fillStyle = c; ctx.fillRect(cx - 15, cy - 12, 30, 28);
    ctx.fillStyle = '#37474f'; ctx.fillRect(cx - 15, cy + 6, 30, 5);
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 16, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a65'; ctx.fillRect(cx + 13, cy - 26, 10, 14);
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 15, cy - 12); ctx.lineTo(cx + 12, cy + 8); ctx.stroke();
  },
  storm(ctx, cx, cy, c) { // pointed hat, crackling rod
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx - 12, cy + 16); ctx.lineTo(cx + 12, cy + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a2c6d'; ctx.beginPath(); ctx.moveTo(cx, cy - 32); ctx.lineTo(cx - 11, cy - 14); ctx.lineTo(cx + 11, cy - 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 11, 5.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b87333'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 14, cy + 14); ctx.lineTo(cx + 17, cy - 18); ctx.stroke();
    ctx.fillStyle = '#e1bee7'; ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center'; ctx.fillText('ϟ', cx + 18, cy - 20);
  },
  fisher(ctx, cx, cy, c) { // wide hat + net hoop
    ctx.fillStyle = c; ctx.fillRect(cx - 8, cy - 6, 16, 22);
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 11, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.ellipse(cx, cy - 16, 14, 4.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(240,240,220,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx + 15, cy - 4, 10, 0, 7); ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(cx + 15 + i * 6, cy - 13); ctx.lineTo(cx + 15 + i * 6, cy + 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 6, cy - 4 + i * 6); ctx.lineTo(cx + 24, cy - 4 + i * 6); ctx.stroke();
    }
  },
  medic(ctx, cx, cy, c) { // white-green robe, beacon mirror
    ctx.fillStyle = '#f5f5f0'; ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx - 12, cy + 16); ctx.lineTo(cx + 12, cy + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c; ctx.fillRect(cx - 2.5, cy - 6, 5, 14); ctx.fillRect(cx - 7, cy - 1.5, 14, 5);
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 13, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(cx + 16, cy - 12, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + 16, cy - 12, 7.5, 0, 7); ctx.stroke();
  },
  scout(ctx, cx, cy, c, time) { // gull with flapping wings
    const flap = Math.sin(time / 160) * 7;
    ctx.fillStyle = '#eceff1';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 13, 8, -0.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx - 22, cy - 12 - flap); ctx.lineTo(cx - 6, cy + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 22, cy - 12 - flap); ctx.lineTo(cx + 6, cy + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 11, cy - 6, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb300'; ctx.beginPath(); ctx.moveTo(cx + 16, cy - 7); ctx.lineTo(cx + 24, cy - 4); ctx.lineTo(cx + 16, cy - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(cx + 12, cy - 7, 1.8, 0, 7); ctx.fill();
  },
  knight(ctx, cx, cy, c) { // plate + anchor on the back
    ctx.fillStyle = c; ctx.fillRect(cx - 12, cy - 10, 24, 26);
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(cx - 12, cy - 10, 24, 6);
    ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.arc(cx, cy - 15, 7.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#263238'; ctx.fillRect(cx - 5, cy - 16, 10, 3);
    ctx.strokeStyle = '#455a64'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 16, cy - 22); ctx.lineTo(cx + 16, cy + 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 16, cy + 6, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 9, cy - 16); ctx.lineTo(cx + 23, cy - 16); ctx.stroke();
  },
  witch(ctx, cx, cy, c) { // seaweed hair, shell staff
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx - 12, cy + 16); ctx.lineTo(cx + 12, cy + 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2e7d6b'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 6, cy - 18); ctx.quadraticCurveTo(cx + i * 10, cy - 4, cx + i * 7, cy + 8); ctx.stroke(); }
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(cx, cy - 12, 6, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3e0'; ctx.beginPath(); ctx.arc(cx + 16, cy - 14, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 16, cy - 8); ctx.lineTo(cx + 14, cy + 14); ctx.stroke();
  },
};

// Fog-creature silhouettes: translucent bodies, pale eyes — the fog made flesh.
function fogBody(ctx, cx, cy, r, color, time, seed) {
  const wob = Math.sin(time / 400 + seed) * 2;
  const grad = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, r + 8);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(200,215,225,0.05)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + wob * 0.4, r, r * 1.12, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,235,245,0.5)';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(cx + i * r * 0.55, cy + r * 0.95 + Math.sin(time / 300 + i + seed) * 2.5, r * 0.34, r * 0.3, 0, 0, 7);
    ctx.fill();
  }
}
function paleEyes(ctx, cx, cy, gap, color = '#eaf6ff') {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx - gap, cy, 2.6, 0, 7); ctx.arc(cx + gap, cy, 2.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#10222e';
  ctx.beginPath(); ctx.arc(cx - gap, cy, 1.2, 0, 7); ctx.arc(cx + gap, cy, 1.2, 0, 7); ctx.fill();
}

const FOE_ART = {
  husk(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 14, c, t, s); paleEyes(ctx, cx, cy - 8, 5); ctx.strokeStyle = 'rgba(60,70,80,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 14, cy + 2); ctx.lineTo(cx - 20, cy + 12); ctx.moveTo(cx + 14, cy + 2); ctx.lineTo(cx + 20, cy + 12); ctx.stroke(); },
  hound(ctx, cx, cy, c, t, s) {
    fogBody(ctx, cx, cy + 4, 13, c, t, s);
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx + 13, cy - 6, 8, 6, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 8, cy - 12); ctx.lineTo(cx + 11, cy - 20); ctx.lineTo(cx + 14, cy - 11); ctx.closePath(); ctx.fill();
    paleEyes(ctx, cx + 14, cy - 7, 3, '#ffd54f');
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 12, cy); ctx.quadraticCurveTo(cx - 22, cy - 8, cx - 20, cy - 16); ctx.stroke();
  },
  bell(ctx, cx, cy, c, t) {
    const sway = Math.sin(t / 500) * 0.08;
    ctx.save(); ctx.translate(cx, cy - 16); ctx.rotate(sway);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(13, 2, 14, 20); ctx.lineTo(-14, 20); ctx.quadraticCurveTo(-13, 2, 0, -4); ctx.fill();
    ctx.fillStyle = 'rgba(90,70,20,0.55)'; ctx.fillRect(-14, 16, 28, 4);
    ctx.fillStyle = '#5d4a1f'; ctx.beginPath(); ctx.arc(0, 24, 4, 0, 7); ctx.fill();
    paleEyes(ctx, 0, 8, 5, '#fff8e1');
    ctx.restore();
  },
  kelp(ctx, cx, cy, c, t, s) {
    ctx.strokeStyle = c; ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * 6, cy + 16);
      ctx.quadraticCurveTo(cx + i * 9 + Math.sin(t / 350 + i + s) * 4, cy, cx + i * 5, cy - 16 - Math.abs(i) * -3);
      ctx.stroke();
    }
    paleEyes(ctx, cx, cy - 6, 5, '#c8ffb0');
  },
  eel(ctx, cx, cy, c, t, s) {
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const ex = cx - 18 + i * 7.5, ey = cy + Math.sin(t / 220 + i * 1.2 + s) * 7;
      if (i === 0) ctx.moveTo(ex, ey); else ctx.lineTo(ex, ey);
    }
    ctx.stroke(); ctx.lineCap = 'butt';
    paleEyes(ctx, cx + 17, cy - 3, 3, '#b2ff59');
  },
  wraith(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy - 2, 13, c, t, s); paleEyes(ctx, cx, cy - 10, 5, '#aee2ff'); ctx.strokeStyle = 'rgba(200,230,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy - 2, 7, 0.2, Math.PI - 0.2); ctx.stroke(); },
  buoy(ctx, cx, cy, c) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 15, cy + 14); ctx.lineTo(cx - 15, cy + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5f5f5'; ctx.fillRect(cx - 9, cy - 2, 18, 7);
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(cx, cy - 24, 4.5, 0, 7); ctx.fill();
    paleEyes(ctx, cx, cy + 9, 5, '#ffe0b2');
  },
  archer(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 12, c, t, s); paleEyes(ctx, cx, cy - 8, 4.5, '#ffcc80'); ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx + 12, cy - 2, 15, -1.2, 1.2); ctx.stroke(); },
  brute(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 19, c, t, s); paleEyes(ctx, cx, cy - 10, 7, '#ff8a65'); ctx.fillStyle = 'rgba(40,60,60,0.7)'; ctx.fillRect(cx - 22, cy - 2, 9, 18); ctx.fillRect(cx + 13, cy - 2, 9, 18); },
  jelly(ctx, cx, cy, c, t, s) {
    const bob = Math.sin(t / 380 + s) * 3;
    ctx.fillStyle = 'rgba(168,230,255,0.75)';
    ctx.beginPath(); ctx.arc(cx, cy - 6 + bob, 14, Math.PI, 0); ctx.quadraticCurveTo(cx + 14, cy + 4 + bob, cx, cy + 2 + bob); ctx.quadraticCurveTo(cx - 14, cy + 4 + bob, cx - 14, cy - 6 + bob); ctx.fill();
    ctx.strokeStyle = 'rgba(168,230,255,0.85)'; ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 6, cy + 3 + bob); ctx.quadraticCurveTo(cx + i * 8, cy + 12 + bob, cx + i * 5, cy + 19 + bob); ctx.stroke(); }
    paleEyes(ctx, cx, cy - 8 + bob, 5, '#e1f5fe');
  },
  mimic(ctx, cx, cy, c) {
    ctx.fillStyle = '#8a6844'; ctx.fillRect(cx - 16, cy - 12, 32, 26);
    ctx.fillStyle = '#6d5136'; ctx.fillRect(cx - 16, cy - 12, 32, 7);
    ctx.strokeStyle = '#4e3822'; ctx.lineWidth = 2; ctx.strokeRect(cx - 16, cy - 12, 32, 26);
    ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(cx - 12 + i * 6, cy - 5); ctx.lineTo(cx - 9 + i * 6, cy + 1); ctx.lineTo(cx - 6 + i * 6, cy - 5); ctx.closePath(); ctx.fill(); }
    paleEyes(ctx, cx, cy + 8, 6, '#ffecb3');
  },
  revenant(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 13, c, t, s); paleEyes(ctx, cx, cy - 8, 5, '#e1bee7'); ctx.fillStyle = '#ede7f6'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center'; ctx.fillText('ϟ', cx + 15, cy - 12); },
  mother(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 22, 'rgba(240,248,255,0.95)', t, s); paleEyes(ctx, cx, cy - 12, 8, '#ffffff'); ctx.fillStyle = '#cfd8dc'; ctx.font = '20px Georgia'; ctx.textAlign = 'center'; ctx.fillText('♛', cx, cy - 26); },
  choir(ctx, cx, cy, c, t, s) { fogBody(ctx, cx, cy, 19, c, t, s); paleEyes(ctx, cx, cy - 10, 7, '#fff8e1'); ctx.fillStyle = '#fff8e1'; ctx.font = 'bold 16px Georgia'; ctx.textAlign = 'center'; ctx.fillText('♫ ♪', cx, cy - 24); },
  ninth(ctx, cx, cy, c, t) { ctx.save(); ctx.translate(cx, cy); ctx.scale(1.45, 1.45); ctx.translate(-cx, -cy); FOE_ART.bell(ctx, cx, cy, c, t); ctx.restore(); },
};

export function drawUnit(ctx, unit, time, opts = {}) {
  const { px, py } = tilePx(unit.x, unit.y);
  const cx = px + TILE / 2 + (opts.dx || 0);
  const cy = py + TILE / 2 + (opts.dy || 0);
  const dead = unit.hp <= 0;
  ctx.save();
  if (dead) ctx.globalAlpha = 0.25;
  if (unit.acted && unit.side === 'player' && !opts.noDim) ctx.globalAlpha = 0.55;
  shadow(ctx, cx, cy + 18, unit.boss ? 22 : 15);
  // side ring: gold for wardens, pale fog-blue for creatures
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(255,200,80,0.95)' : 'rgba(170,210,240,0.9)';
  ctx.lineWidth = unit.boss ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 18, unit.boss ? 23 : 17, unit.boss ? 8 : 6, 0, 0, 7); ctx.stroke();
  if (unit.side === 'player') {
    const art = WARDEN_ART[unit.cls] || WARDEN_ART.keeper;
    art(ctx, cx, cy, unit.color, time);
  } else if (unit.isBeacon || unit.isCart) {
    drawStructure(ctx, unit, cx, cy, time);
  } else {
    const art = FOE_ART[unit.type] || FOE_ART.husk;
    art(ctx, cx, cy, unit.color, time, unit.uid * 1.7);
  }
  ctx.restore();

  if (opts.selected) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 18, 21, 8, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    const bob = Math.sin(time / 200) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 7, py - 2 + bob); ctx.lineTo(cx + 7, py - 2 + bob); ctx.lineTo(cx, py + 7 + bob); ctx.closePath(); ctx.fill();
  }
  if (opts.targeted) {
    ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 3;
    const r = 24 + Math.sin(time / 150) * 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r - 5, cy); ctx.lineTo(cx - r + 6, cy);
    ctx.moveTo(cx + r - 6, cy); ctx.lineTo(cx + r + 5, cy);
    ctx.moveTo(cx, cy - r - 5); ctx.lineTo(cx, cy - r + 6);
    ctx.moveTo(cx, cy + r - 6); ctx.lineTo(cx, cy + r + 5);
    ctx.stroke();
  }
  if (!dead) drawHpBar(ctx, unit, px, py);
  drawStatusIcons(ctx, unit, px, py);
}

function drawStructure(ctx, unit, cx, cy, time) {
  if (unit.isBeacon) {
    ctx.fillStyle = '#78909c'; ctx.beginPath(); ctx.moveTo(cx - 12, cy + 18); ctx.lineTo(cx - 7, cy - 18); ctx.lineTo(cx + 7, cy - 18); ctx.lineTo(cx + 12, cy + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#546e7a'; ctx.fillRect(cx - 9, cy - 26, 18, 10);
    const glow = ctx.createRadialGradient(cx, cy - 21, 2, cx, cy - 21, 26);
    glow.addColorStop(0, 'rgba(255,224,130,0.95)'); glow.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy - 21, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(cx, cy - 21, 6 + Math.sin(time / 280) * 1.4, 0, 7); ctx.fill();
  } else { // lantern cart
    ctx.fillStyle = '#8a6844'; ctx.fillRect(cx - 17, cy - 4, 34, 14);
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - 11, cy + 14, 7, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 11, cy + 14, 7, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(cx, cy - 14, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(cx, cy - 14, 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6b4f2a'; ctx.lineWidth = 2.5; ctx.strokeRect(cx - 8, cy - 23, 16, 18);
  }
}

export function drawHpBar(ctx, unit, px, py) {
  const w = TILE - 10, x = px + 5, y = py + TILE - 8;
  ctx.fillStyle = 'rgba(10,18,24,0.75)';
  ctx.fillRect(x - 1, y - 1, w + 2, 7);
  const frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.fillStyle = unit.side === 'player' ? (frac > 0.35 ? '#69f0ae' : '#ffab40') : '#ff8a80';
  ctx.fillRect(x, y, w * frac, 5);
  if (unit.shieldPool > 0) {
    ctx.fillStyle = '#82b1ff';
    ctx.fillRect(x, y - 4, Math.min(w, unit.shieldPool * 4), 3);
  }
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`${Math.max(0, unit.hp)}`, px + TILE / 2, y - 4);
}

export function drawStatusIcons(ctx, unit, px, py) {
  const ids = Object.keys(unit.statuses || {});
  ctx.font = '13px Georgia'; ctx.textAlign = 'left';
  ids.slice(0, 4).forEach((id, i) => {
    const def = STATUSES[id];
    if (!def) return;
    ctx.fillStyle = 'rgba(10,18,24,0.65)';
    ctx.beginPath(); ctx.arc(px + 10 + i * 15, py + 10, 8, 0, 7); ctx.fill();
    ctx.fillText(def.icon, px + 4 + i * 15, py + 15);
  });
  if (unit.boss) {
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('BOSS', px + TILE / 2, py + 12);
  }
}

// Particles and floating text: hit sparks, heal motes, fog puffs, MISS labels.
export class Effects {
  constructor() { this.particles = []; this.floaters = []; this.shake = 0; }
  burst(x, y, color, n = 14, speed = 2.6) {
    const { px, py } = tilePx(x, y);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * speed;
      this.particles.push({ x: px + TILE / 2, y: py + TILE / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 1, color, r: 2 + Math.random() * 3 });
    }
  }
  floatText(x, y, text, color = '#ffffff', big = false) {
    const { px, py } = tilePx(x, y);
    this.floaters.push({ x: px + TILE / 2, y: py + 6, text, color, life: 1, big });
  }
  update(dt) {
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.life -= dt / 650; }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const f of this.floaters) { f.y -= dt / 22; f.life -= dt / 1400; }
    this.floaters = this.floaters.filter(f => f.life > 0);
    this.shake = Math.max(0, this.shake - dt / 60);
  }
  draw(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
      ctx.font = f.big ? 'bold 24px Georgia' : 'bold 16px Georgia';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,16,22,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
