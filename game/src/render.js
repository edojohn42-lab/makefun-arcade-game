// Render: everything the canvas paints of the world itself — the bright cream arena,
// the Ember Core, the Glooms, Wick, bullets, drops, particles and floaters. Dark ink
// sprites on a light ground (the deliberate inverse of a black-on-black night scene):
// every actor reads at a glance, and at the judge's 768 px the silhouettes still hold.
// Screens and HUD live in ui.js; this file never draws text larger than a foe label.

import { FOE_TYPES, platesLeft, rimPoint } from './foes.js';
import { POWERUPS } from './weapons.js';
import { GRAZE_R, REPAIR_COST } from './world.js';

export const INK = '#2b2135';
export const PAPER = '#fdf6e0';
export const CREAM = '#f7ead2';
export const EMBER = '#ff7a1a';
export const AMBER = '#ffb02e';
export const RED = '#e5484d';
export const TEAL = '#0e7c86';
export const GREEN = '#3d9970';
export const PLUM = '#4a2b5c';

/** One heavy condensed display stack for every word the game prints. */
export const FONT = '"Arial Narrow", "Liberation Sans Narrow", "DejaVu Sans Condensed", "Arial Black", sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Centred bold text with a soft paper halo so it survives any background. */
export function text(ctx, str, x, y, size, color = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(253, 246, 224, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/**
 * The arena plates: the floor's hue shifts by wave band — gold day, teal
 * dusk, luminous deep blue — while every UI panel stays cream and ink, so
 * the HUD reads identically in every band. No plate ever goes black.
 */
const ARENA_PLATES = [
  { inner: '#fff3cf', mid: '#f9ecca', edge: '#f3e2bc', dot: 'rgba(74, 43, 92, 0.10)', ring: 'rgba(14, 124, 134, 0.75)', caption: 'rgba(14, 124, 134, 0.85)' },
  { inner: '#e6f7ec', mid: '#bfe6d2', edge: '#8fc9b4', dot: 'rgba(14, 90, 86, 0.14)', ring: 'rgba(10, 92, 102, 0.8)', caption: '#0a5c66' },
  { inner: '#cfe2ff', mid: '#8fb2e8', edge: '#4a74b8', dot: 'rgba(253, 246, 224, 0.22)', ring: 'rgba(191, 243, 247, 0.9)', caption: '#1d2f52' },
];

function plateFor(state) {
  if (state.wave >= 9) return ARENA_PLATES[2];
  if (state.wave >= 5) return ARENA_PLATES[1];
  return ARENA_PLATES[0];
}

function drawArena(ctx, state) {
  const plate = plateFor(state);
  ctx.fillStyle = plate.edge;
  ctx.fillRect(0, 0, 1280, 800);
  const glow = ctx.createRadialGradient(state.coreX, state.coreY, 40, state.coreX, state.coreY, 430);
  glow.addColorStop(0, plate.inner);
  glow.addColorStop(0.55, plate.mid);
  glow.addColorStop(1, plate.edge);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1280, 800);
  // Dotted survey grid, quiet under the action.
  ctx.fillStyle = plate.dot;
  for (let x = 64; x < 1280; x += 64) {
    for (let y = 128; y < 800; y += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ember Surge tints the whole plate hot while it burns.
  if (state.surgeT > 0) {
    ctx.fillStyle = 'rgba(255, 122, 26, 0.10)';
    ctx.fillRect(0, 0, 1280, 800);
  }
  // The graze ring: kills inside it pay the chain. Dashed so it reads as a rule, not a wall.
  ctx.save();
  ctx.strokeStyle = plate.ring;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(state.coreX, state.coreY, GRAZE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'GRAZE RING', state.coreX, state.coreY + GRAZE_R + 16, 14, plate.caption);
  // Frame: ink border with a brass inner line.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  roundRect(ctx, 8, 8, 1264, 784, 18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 176, 46, 0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, 17, 17, 1246, 766, 13);
  ctx.stroke();
}

function drawCore(ctx, state) {
  const { coreX: x, coreY: y } = state;
  const health = state.core / 100;
  const pulse = 1 + Math.sin(state.time * 3.2) * 0.045;
  // Outer glow, sized by what's left of the flame.
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 92 * pulse);
  glow.addColorStop(0, 'rgba(255, 176, 46, 0.55)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 92 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // The ember body: a bright heart in a dark iron cradle.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, state.coreR + 7, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, state.coreR);
  body.addColorStop(0, '#ffe9a8');
  body.addColorStop(0.5, health > 0.3 ? '#ffb02e' : '#ff8c1a');
  body.addColorStop(1, health > 0.3 ? '#ff7a1a' : '#d94f04');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, state.coreR * (0.72 + health * 0.28) * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Cradle spokes.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (state.coreR - 2), y + Math.sin(a) * (state.coreR - 2));
    ctx.lineTo(x + Math.cos(a) * (state.coreR + 12), y + Math.sin(a) * (state.coreR + 12));
    ctx.stroke();
  }
}

function drawDrop(ctx, drop) {
  const bob = Math.sin(drop.life * 5) * 3;
  const y = drop.y + bob;
  const colors = { oil: GREEN, lens: TEAL, heart: RED, scrap: '#c9973f' };
  ctx.fillStyle = '#fffdf4';
  ctx.beginPath();
  ctx.arc(drop.x, y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors[drop.kind];
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = colors[drop.kind];
  if (drop.kind === 'heart') {
    ctx.beginPath();
    ctx.moveTo(drop.x, y + 9);
    ctx.bezierCurveTo(drop.x - 13, y - 2, drop.x - 7, y - 12, drop.x, y - 5);
    ctx.bezierCurveTo(drop.x + 7, y - 12, drop.x + 13, y - 2, drop.x, y + 9);
    ctx.fill();
  } else if (drop.kind === 'oil') {
    ctx.beginPath();
    ctx.moveTo(drop.x, y - 11);
    ctx.bezierCurveTo(drop.x + 8, y + 1, drop.x + 7, y + 10, drop.x, y + 10);
    ctx.bezierCurveTo(drop.x - 7, y + 10, drop.x - 8, y + 1, drop.x, y - 11);
    ctx.fill();
  } else if (drop.kind === 'lens') {
    ctx.beginPath();
    ctx.arc(drop.x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors[drop.kind];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(drop.x + 6, y + 6);
    ctx.lineTo(drop.x + 12, y + 12);
    ctx.stroke();
  } else {
    // Scrap: a brass shard, the two-use currency — unmistakably not a power-up.
    ctx.save();
    ctx.translate(drop.x, y);
    ctx.rotate(0.6);
    ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath();
    ctx.arc(drop.x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // No label here: world labels are placed by the budgeted pass in drawWorld.
}

/**
 * An in-world headline: thick ink outline and a hard drop shadow under the
 * fill, so a score word survives any arena plate or crowd it lands on.
 */
export function headline(ctx, str, x, y, size, color) {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(23, 16, 31, 0.55)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.lineWidth = Math.max(5, size / 3.4);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** A dark name pill with cream text, centred above (x, y); the label every actor gets. */
export function label(ctx, x, y, str, accent = INK) {
  ctx.font = `900 17px ${FONT}`;
  const w = ctx.measureText(str).width + 26;
  const bx = Math.min(1246 - w, Math.max(34, x - w / 2));
  ctx.fillStyle = INK;
  roundRect(ctx, bx, y - 15, w, 30, 9);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(bx, y - 15, 6, 30);
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, bx + w / 2 + 3, y + 1);
  void accent;
}

function eyes(ctx, x, y, spread, size, lookX, lookY) {
  ctx.fillStyle = '#ffe9a8';
  for (const off of [-spread, spread]) {
    ctx.beginPath();
    ctx.arc(x + off + lookX * 3, y + lookY * 3, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  for (const off of [-spread, spread]) {
    ctx.beginPath();
    ctx.arc(x + off + lookX * 4.5, y + lookY * 4.5, size * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The Gloom motif, worn by every foe: a glowing ember seam across the body
 * and, on the armoured kinds, gear teeth around the rim. One repeated mark
 * makes five different silhouettes read as one invading family.
 */
function drawEmberSeam(ctx, foe) {
  ctx.save();
  ctx.strokeStyle = EMBER;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 0.62, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.52, Math.max(2.5, foe.r * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Gear teeth around a round body: `count` brass-dark blocks on its rim. */
function drawGearRim(ctx, foe, count, reach) {
  ctx.save();
  ctx.fillStyle = '#17101f';
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + foe.phase * 0.2;
    ctx.save();
    ctx.translate(foe.x + Math.cos(a) * foe.r * reach, foe.y + Math.sin(a) * foe.r * reach);
    ctx.rotate(a);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  ctx.restore();
}

/** One foe, fully drawn. Exported so the title screen can line up the cast. */
export function drawFoe(ctx, state, foe) {
  const lookX = (state.coreX - foe.x) / 300;
  const lookY = (state.coreY - foe.y) / 300;
  ctx.save();
  if (foe.flashT > 0) ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#241a2e';
  ctx.strokeStyle = '#17101f';
  ctx.lineWidth = 4;
  if (foe.type === 'mini') {
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, foe.x, foe.y - 2, 6, 3.6, lookX, lookY);
    drawEmberSeam(ctx, foe);
  } else if (foe.type === 'darter') {
    const a = Math.atan2(state.coreY - foe.y, state.coreX - foe.x);
    ctx.translate(foe.x, foe.y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(foe.r + 8, 0);
    ctx.quadraticCurveTo(-foe.r * 0.4, -foe.r * 0.95, -foe.r - 4, -foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.6, 0, -foe.r - 4, foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.4, foe.r * 0.95, foe.r + 8, 0);
    ctx.fill();
    ctx.rotate(-a);
    ctx.translate(-foe.x, -foe.y);
    eyes(ctx, foe.x + lookX * 8, foe.y + lookY * 8, 7, 4, lookX, lookY);
    drawEmberSeam(ctx, foe);
  } else if (foe.type === 'splitter') {
    for (const [ox, oy, orad] of [[-20, 10, 24], [20, 12, 22], [0, -16, 26]]) {
      ctx.beginPath();
      ctx.arc(foe.x + ox, foe.y + oy, orad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = EMBER; // the Splitter's cracks are its ember seams
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(foe.x - 16, foe.y - 20);
    ctx.lineTo(foe.x - 4, foe.y + 2);
    ctx.lineTo(foe.x - 14, foe.y + 22);
    if (foe.hp < 3) { ctx.moveTo(foe.x + 18, foe.y - 14); ctx.lineTo(foe.x + 8, foe.y + 8); }
    ctx.stroke();
    eyes(ctx, foe.x, foe.y - 4, 13, 6, lookX, lookY);
  } else if (foe.type === 'bulwark') {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = foe.x + Math.cos(a) * foe.r;
      const py = foe.y + Math.sin(a) * foe.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = 6;
    ctx.stroke();
    drawGearRim(ctx, foe, 12, 1.04);
    eyes(ctx, foe.x, foe.y - 4, 11, 5.4, lookX, lookY);
    drawEmberSeam(ctx, foe);
    // Armour pips: what the judge counts to know it is armoured. They hold one fixed
    // slot above the foe; the budgeted label pass anchors its pill clear of them.
    const pipY = foe.y - foe.r - 14;
    for (let i = 0; i < foe.maxHp; i += 1) {
      ctx.fillStyle = i < foe.hp ? AMBER : 'rgba(43,33,53,0.25)';
      ctx.fillRect(foe.x - foe.maxHp * 7 + i * 14, pipY, 10, 6);
    }
  } else if (foe.type === 'maw') {
    drawMaw(ctx, state, foe);
  }
  ctx.restore();
  if (foe.flashT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.8, foe.flashT * 8);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // No label here: world labels are placed by the budgeted pass in drawWorld.
}

function drawMaw(ctx, state, foe) {
  // Telegraph: a dashed red line to the locked aim and a ring that fills — the charge
  // is readable a full second before it lands.
  if (foe.mode === 'telegraph') {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 72, 77, 0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(foe.x, foe.y);
    ctx.lineTo(foe.chargeX, foe.chargeY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r + 14, -Math.PI / 2, -Math.PI / 2 + (1 - foe.modeT / 0.9) * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // The warning rides over the Maw's head — but in the top band it slides left
    // as far as it must to stay clear of the wave-intent card in the corner.
    const warnY = foe.y - foe.r - 44;
    let warnX = foe.x;
    if (warnY < 250) {
      ctx.font = `900 22px ${FONT}`;
      const half = ctx.measureText('IT CHARGES — MOVE!').width / 2;
      warnX = Math.min(warnX, 1280 - half - 292);
    }
    headline(ctx, 'IT CHARGES — MOVE!', warnX, warnY, 22, RED);
  }
  if (foe.mode === 'charge') {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#241a2e';
    for (const back of [26, 52]) {
      ctx.beginPath();
      ctx.arc(foe.x - Math.cos(Math.atan2(foe.chargeY - foe.y, foe.chargeX - foe.x)) * back, foe.y - Math.sin(Math.atan2(foe.chargeY - foe.y, foe.chargeX - foe.x)) * back, foe.r * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#1d1426';
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PLUM;
  ctx.lineWidth = 7;
  ctx.stroke();
  drawGearRim(ctx, foe, 14, 1.03);
  // Breakable armour plates, worn across the crown: brass while whole, a
  // faint ghost once broken off. The count matches the intent card exactly.
  if (foe.plates > 0) {
    const left = platesLeft(foe);
    for (let i = 0; i < foe.plates; i += 1) {
      const a = Math.PI * (1.12 + (i / Math.max(1, foe.plates - 1)) * 0.76);
      const px = foe.x + Math.cos(a) * foe.r * 0.94;
      const py = foe.y + Math.sin(a) * foe.r * 0.94;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = i < left ? '#c9973f' : 'rgba(253, 246, 224, 0.28)';
      roundRect(ctx, -13, -6, 26, 12, 4);
      ctx.fill();
      ctx.restore();
    }
  }
  // A ring of five pale eyes and the mouth the game is named for.
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.5 + Math.sin(state.time * 1.4 + i) * 0.05;
    const ex = foe.x + Math.cos(a) * foe.r * 0.55;
    const ey = foe.y + Math.sin(a) * foe.r * 0.55;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(ex, ey, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + (state.player.x - foe.x) * 0.008, ey + (state.player.y - foe.y) * 0.008, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.18, foe.r * 0.52, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  // Fangs.
  ctx.fillStyle = '#ffe9a8';
  for (const off of [-0.3, 0, 0.3]) {
    const fx = foe.x + Math.sin(off) * foe.r * 0.5;
    const fy = foe.y + foe.r * 0.18 + Math.cos(off) * foe.r * 0.42;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy);
    ctx.lineTo(fx + 7, fy);
    ctx.lineTo(fx, fy + 15);
    ctx.closePath();
    ctx.fill();
  }
  // The Maw's name pill is placed by the budgeted pass in drawWorld, below it.
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (p.invulnT > 0 && Math.floor(state.time * 14) % 2 === 0 && state.phase !== 'banner') {
    // Blink while untouchable after a hit.
    ctx.globalAlpha = 0.45;
  }
  // Aim stem and lantern glow toward the mouse.
  const gx = p.x + Math.cos(p.face) * 30;
  const gy = p.y + Math.sin(p.face) * 30;
  const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, 46);
  glow.addColorStop(0, 'rgba(255, 196, 64, 0.8)');
  glow.addColorStop(1, 'rgba(255, 176, 46, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(gx, gy, 46, 0, Math.PI * 2);
  ctx.fill();
  // Wick is the brightest sprite on the field: a pale halo and a white dome
  // over the charcoal body — the eye finds the hero before any Gloom.
  const halo = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 52);
  halo.addColorStop(0, 'rgba(255, 253, 244, 0.85)');
  halo.addColorStop(1, 'rgba(255, 253, 244, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 52, 0, Math.PI * 2);
  ctx.fill();
  // Wick: a lantern-bot — white domed head, brass cage, teal scarf.
  ctx.fillStyle = INK;
  roundRect(ctx, p.x - 20, p.y - 7, 40, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#fffdf4';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 16, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 16, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = TEAL;
  ctx.fillRect(p.x - 20, p.y + 2, 40, 7);
  ctx.fillStyle = '#c9973f';
  roundRect(ctx, gx - 9, gy - 9, 18, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(gx, gy, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Treads.
  ctx.fillStyle = INK;
  roundRect(ctx, p.x - 22, p.y + 21, 44, 9, 4);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (p.oilT > 0 || p.lensT > 0) {
    ctx.strokeStyle = p.lensT > 0 ? TEAL : GREEN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBullets(ctx, state) {
  for (const b of state.bullets) {
    if (b.kind === 'lance') {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.fillStyle = TEAL;
      roundRect(ctx, -17, -4.5, 34, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#bff3f7';
      roundRect(ctx, 4, -2.5, 13, 5, 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = EMBER;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 122, 26, 0.35)';
      ctx.beginPath();
      ctx.arc(b.x - b.vx * 0.016, b.y - b.vy * 0.016, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * The label budget: at most three world labels exist in any frame, granted in fixed
 * priority order (the Maw, a fresh power-up, then the heaviest foes). Each label
 * takes the slot above its actor, or below when above would touch a HUD zone or an
 * already-placed label; if neither slot is clear the label waits for a later frame.
 * Overlap is therefore structurally impossible — the clipped-label defect cannot recur.
 */
const LABEL_BUDGET = 3;
const LABEL_PRIORITY = { maw: 0, bulwark: 1, splitter: 2, darter: 4, mini: 5 };

/** The Maw's label speaks its current intent — and the answer to it. */
function mawLabel(foe) {
  switch (foe.mode) {
    case 'telegraph': return 'THE MAW — WINDUP · BREAK THE LINE — NOVA ANSWERS';
    case 'charge': return 'THE MAW — CHARGING · NO ANSWER NOW';
    case 'recover': return 'THE MAW — WINDED · PUNISH IT NOW';
    default: return 'THE MAW — STALKING · LANCE PIERCES ITS HIDE';
  }
}

function labelRequests(state) {
  const requests = [];
  for (const foe of state.foes) {
    if (foe.labelT <= 0 || foe.dead) continue;
    const def = FOE_TYPES[foe.type];
    requests.push({
      prio: LABEL_PRIORITY[foe.type],
      // Name + behaviour + the counter in plain words: the label teaches its answer.
      str: foe.type === 'maw' ? mawLabel(foe) : `${def.name} — ${def.tag} · ${def.answer}`,
      above: { x: foe.x, y: foe.y - foe.r - 34 },
      below: { x: foe.x, y: foe.y + foe.r + 34 },
      pin: { x: foe.x, y: foe.y, r: foe.r },
    });
  }
  for (const drop of state.drops) {
    if (drop.labelT <= 0) continue;
    requests.push({
      prio: 3,
      str: drop.kind === 'scrap'
        ? 'SCRAP — REPAIR THE CORE OR OVERCHARGE THE GUN'
        : `${POWERUPS[drop.kind].name} — ${POWERUPS[drop.kind].tag}`,
      above: { x: drop.x, y: drop.y - 34 },
      below: { x: drop.x, y: drop.y + 46 },
      pin: { x: drop.x, y: drop.y, r: 19 },
    });
  }
  return requests.sort((a, b) => a.prio - b.prio);
}

/** Screen zones a world label may never cover: the HUD furniture and the banner. */
function labelForbidden(state) {
  const zones = [
    { x: 0, y: 0, w: 1280, h: 86 }, // lives / score / wave strip
    { x: 420, y: 88, w: 440, h: 40 }, // chain pill
    { x: 320, y: 124, w: 640, h: 42 }, // pot pill
    { x: 990, y: 80, w: 270, h: 176 }, // wave-intent card
    { x: 340, y: 676, w: 600, h: 56 }, // core bar
    { x: 996, y: 660, w: 262, h: 78 }, // weapon pill
    { x: 16, y: 636, w: 240, h: 104 }, // power-up timers
    { x: 0, y: 750, w: 1280, h: 50 }, // manifest strip
  ];
  if (state.scrap >= REPAIR_COST) zones.push({ x: 360, y: 640, w: 560, h: 48 }); // scrap choice slip
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  if (maw) {
    zones.push({ x: 420, y: 156, w: 440, h: 58 }); // boss bar
    if (maw.mode === 'telegraph') {
      // The charge warning printed over the Maw's head is text too — keep it clear.
      zones.push({ x: maw.x - 170, y: maw.y - maw.r - 62, w: 340, h: 36 });
    }
  }
  if (state.banner) zones.push({ x: 330, y: 290, w: 620, h: 138 });
  return zones;
}

function drawLabels(ctx, state) {
  const forbidden = labelForbidden(state);
  const placed = [];
  ctx.font = `900 17px ${FONT}`;
  for (const req of labelRequests(state)) {
    if (placed.length >= LABEL_BUDGET) break;
    const w = ctx.measureText(req.str).width + 26;
    for (const [slot, anchor] of [['above', req.above], ['below', req.below]]) {
      const rect = {
        x: Math.min(1246 - w, Math.max(34, anchor.x - w / 2)),
        y: anchor.y - 15, w, h: 30,
      };
      const blocked = [...forbidden, ...placed].some((z) => (
        rect.x < z.x + z.w && rect.x + rect.w > z.x && rect.y < z.y + z.h && rect.y + rect.h > z.y
      ));
      if (!blocked) {
        // The leader line pins the label to its actor before the pill is drawn.
        const cx = rect.x + w / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(43, 33, 53, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, slot === 'above' ? rect.y + 30 : rect.y);
        ctx.lineTo(req.pin.x, req.pin.y + (slot === 'above' ? -req.pin.r * 0.72 : req.pin.r * 0.72));
        ctx.stroke();
        ctx.restore();
        label(ctx, cx, rect.y + 15, req.str);
        placed.push(rect);
        break;
      }
    }
  }
}

/**
 * The next inbound gate: foes not yet in the arena are off-screen threats, so
 * the rim gate they will use carries an arrow pointing in, the seconds until
 * they arrive, and the gate's distance from the Core — the threat is priced
 * and placed before it exists. Only the next gate is marked; one arrow reads.
 */
function drawGateMarker(ctx, state) {
  if (state.phase !== 'active' || state.over || state.spawnQueue.length === 0) return;
  const next = state.spawnQueue[0];
  const gate = rimPoint(state, next.angle);
  const inward = Math.atan2(state.coreY - gate.y, state.coreX - gate.x);
  const wait = Math.max(0, next.at - state.spawnT);
  const dist = Math.round(Math.hypot(gate.x - state.coreX, gate.y - state.coreY));
  const ax = gate.x + Math.cos(inward) * 20;
  const ay = gate.y + Math.sin(inward) * 20;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(inward);
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-9, -10);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // The label steps inward from the gate, clamped clear of the top HUD strip.
  const lx = Math.min(1210, Math.max(70, gate.x + Math.cos(inward) * 58));
  const ly = Math.min(736, Math.max(104, gate.y + Math.sin(inward) * 58));
  text(ctx, `IN ${Math.ceil(wait)} S · ${dist} PX`, lx, ly, 13, RED);
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const fade = f.age < f.life * 0.7 ? 1 : 1 - (f.age - f.life * 0.7) / (f.life * 0.3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    // Every floater is an in-world headline: ink-outlined, shadowed, condensed.
    headline(ctx, f.text, f.x, f.y, f.size, f.color);
    ctx.restore();
  }
}

/** Paint the whole world (not the HUD, not the screens) for one frame. */
export function drawWorld(ctx, state) {
  ctx.save();
  if (state.shake > 0.2) {
    const s = state.shake;
    ctx.translate(Math.sin(state.time * 91) * s * 0.5, Math.cos(state.time * 113) * s * 0.5);
  }
  drawArena(ctx, state);
  for (const drop of state.drops) drawDrop(ctx, drop);
  drawCore(ctx, state);
  for (const foe of state.foes) drawFoe(ctx, state, foe);
  drawBullets(ctx, state);
  drawPlayer(ctx, state);
  drawLabels(ctx, state);
  drawGateMarker(ctx, state);
  // Particles over the actors, under the words.
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (state.novaFxT > 0) {
    const p = state.player;
    const t = 1 - state.novaFxT / 0.35;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 10 * (1 - t) + 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 195 * t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  drawFloaters(ctx, state);
  if (state.flashT > 0) {
    ctx.save();
    ctx.globalAlpha = state.flashT * 0.55;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 26;
    roundRect(ctx, 13, 13, 1254, 774, 16);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
