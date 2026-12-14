// render-board.js — draws the archipelago: ten terrain types with their own
// procedural detail, movement/attack overlays that frame tiles instead of
// hiding them, threat shading, and the rising tide.

export const TILE = 58;
export const BOARD_X = 18;
export const BOARD_Y = 118;
export const tilePx = (x, y) => ({ px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE });

// Deterministic per-tile pseudo-random, so the shore looks hand-scattered
// but never changes between frames.
function hash(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

const BASE = {
  '.': '#d9c08a', 'g': '#8fae5c', 'f': '#5d7f4a', 'r': '#9a8f7d', '#': '#6b6f78',
  '~': '#5fa8c9', 'w': '#2e6b9e', '=': '#a67c52', 'm': '#5b4a3a', 'L': '#e8d9a0',
};

export function drawTile(ctx, ch, x, y, time) {
  const { px, py } = tilePx(x, y);
  ctx.fillStyle = BASE[ch] || '#888';
  ctx.fillRect(px, py, TILE, TILE);
  // checkerboard breathing so the grid reads at a glance
  if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(px, py, TILE, TILE); }
  else { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(px, py, TILE, TILE); }

  if (ch === '.') {
    ctx.fillStyle = 'rgba(160,130,80,0.7)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 6 + hash(x, y, i) * 46, py + 6 + hash(x, y, i + 9) * 46, 3, 2);
  } else if (ch === 'g') {
    ctx.strokeStyle = '#6d8f45'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const gx = px + 8 + hash(x, y, i) * 42, gy = py + 14 + hash(x, y, i + 20) * 36;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 7, gy - 8); ctx.stroke();
    }
  } else if (ch === 'f') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + i * 15 + hash(x, y, i) * 6, ty = py + 40 - (i % 2) * 10;
      ctx.fillStyle = '#4a3520'; ctx.fillRect(tx - 2, ty, 4, 8);
      ctx.fillStyle = i % 2 ? '#2f5d33' : '#3a7040';
      ctx.beginPath(); ctx.moveTo(tx, ty - 30); ctx.lineTo(tx - 12, ty + 2); ctx.lineTo(tx + 12, ty + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.moveTo(tx, ty - 30); ctx.lineTo(tx - 6, ty - 8); ctx.lineTo(tx + 2, ty - 8); ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'r') {
    ctx.fillStyle = '#7d7261';
    ctx.beginPath(); ctx.moveTo(px + 6, py + 50); ctx.lineTo(px + 20, py + 14); ctx.lineTo(px + 38, py + 10); ctx.lineTo(px + 52, py + 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5a98f';
    ctx.beginPath(); ctx.moveTo(px + 20, py + 14); ctx.lineTo(px + 38, py + 10); ctx.lineTo(px + 44, py + 30); ctx.lineTo(px + 26, py + 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('▲', px + 29, py + 24);
  } else if (ch === '#') {
    ctx.fillStyle = '#565b64'; ctx.fillRect(px + 2, py + 8, TILE - 4, TILE - 12);
    ctx.fillStyle = '#7c828e'; ctx.fillRect(px + 2, py + 8, TILE - 4, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.moveTo(px + 2, py + 24 + r * 12); ctx.lineTo(px + TILE - 2, py + 24 + r * 12); ctx.stroke(); }
    for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.moveTo(px + 16 + c * 14, py + 16); ctx.lineTo(px + 16 + c * 14, py + TILE - 4); ctx.stroke(); }
  } else if (ch === '~' || ch === 'w') {
    const deep = ch === 'w';
    ctx.strokeStyle = deep ? 'rgba(190,230,255,0.55)' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 16 + Math.sin(time / 700 + x + i) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 12;
        const yy = wy + Math.sin(time / 500 + s * 1.4 + x * 2 + y) * 2.5;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    if (deep) { ctx.fillStyle = 'rgba(10,40,80,0.25)'; ctx.fillRect(px, py + TILE - 12, TILE, 12); }
  } else if (ch === '=') {
    ctx.fillStyle = '#8a6844'; ctx.fillRect(px, py + 10, TILE, TILE - 20);
    ctx.fillStyle = '#b98d5f';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 14, py + 12, 11, TILE - 24);
    ctx.fillStyle = '#5d4630';
    ctx.fillRect(px, py + 8, TILE, 4); ctx.fillRect(px, py + TILE - 12, TILE, 4);
  } else if (ch === 'm') {
    ctx.fillStyle = 'rgba(30,20,12,0.5)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 12 + hash(x, y, i) * 34, py + 12 + hash(x, y, i + 5) * 34, 9, 5, hash(x, y, i) * 3, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#c9b896'; ctx.font = '11px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('mud', px + 29, py + 52);
  } else if (ch === 'L') {
    const glow = ctx.createRadialGradient(px + 29, py + 29, 4, px + 29, py + 29, 34);
    glow.addColorStop(0, 'rgba(255,214,110,0.85)');
    glow.addColorStop(1, 'rgba(255,214,110,0.05)');
    ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#6b4f2a'; ctx.fillRect(px + 26, py + 18, 5, 26);
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(px + 28, py + 15, 7 + Math.sin(time / 300 + x) * 1.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(px + 28, py + 15, 3.5, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,30,40,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// Overlays FRAME the tile (thick inner border + corner ticks + light wash)
// so terrain and units stay readable underneath — the range never hides
// the board.
export function drawOverlay(ctx, tiles, color, wash) {
  for (const { x, y } of tiles) {
    const { px, py } = tilePx(x, y);
    ctx.fillStyle = wash;
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = color;
    const c = 9;
    ctx.fillRect(px + 2, py + 2, c, 3); ctx.fillRect(px + 2, py + 2, 3, c);
    ctx.fillRect(px + TILE - 2 - c, py + 2, c, 3); ctx.fillRect(px + TILE - 5, py + 2, 3, c);
    ctx.fillRect(px + 2, py + TILE - 5, c, 3); ctx.fillRect(px + 2, py + TILE - 2 - c, 3, c);
    ctx.fillRect(px + TILE - 2 - c, py + TILE - 5, c, 3); ctx.fillRect(px + TILE - 5, py + TILE - 2 - c, 3, c);
  }
}

export function drawPath(ctx, path) {
  if (!path || !path.length) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  path.forEach((p, i) => {
    const { px, py } = tilePx(p.x, p.y);
    if (i === 0) ctx.moveTo(px + TILE / 2, py + TILE / 2);
    else ctx.lineTo(px + TILE / 2, py + TILE / 2);
  });
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawBoard(ctx, state, time) {
  const { board } = state;
  // sea backdrop + frame
  ctx.fillStyle = '#17384f';
  ctx.fillRect(BOARD_X - 8, BOARD_Y - 8, board.w * TILE + 16, board.h * TILE + 16);
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2;
  ctx.strokeRect(BOARD_X - 8, BOARD_Y - 8, board.w * TILE + 16, board.h * TILE + 16);
  for (let y = 0; y < board.h; y++)
    for (let x = 0; x < board.w; x++)
      drawTile(ctx, board.tiles[y][x], x, y, time);

  if (state.showThreat && state.threat) {
    ctx.fillStyle = 'rgba(255,60,60,0.13)';
    for (const k of state.threat) {
      const [x, y] = k.split(',').map(Number);
      const { px, py } = tilePx(x, y);
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    }
  }
  if (state.moveTiles && state.moveTiles.length)
    drawOverlay(ctx, state.moveTiles, '#3fa9f5', 'rgba(63,169,245,0.16)');
  if (state.attackTiles && state.attackTiles.length)
    drawOverlay(ctx, state.attackTiles, '#ff5252', 'rgba(255,82,82,0.13)');
  if (state.hoverPath) drawPath(ctx, state.hoverPath);
  if (state.hover) {
    const { px, py } = tilePx(state.hover.x, state.hover.y);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }
  if (state.gateTile) {
    const { px, py } = tilePx(state.gateTile.x, state.gateTile.y);
    const pulse = 0.6 + Math.sin(time / 250) * 0.4;
    ctx.strokeStyle = `rgba(255,213,79,${pulse})`; ctx.lineWidth = 4;
    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('SEIZE', px + TILE / 2, py + 16);
  }
}
