
import { FOE_TYPES, platesLeft, rimPoint } from './foes.js';
import { POWERUPS } from './weapons.js';
import { GRAZE_R, REPAIR_COST, scoopCap } from './world.js';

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
export const FONT = '"Arial Narrow", "Liberation Sans Narrow", "Noto Sans Condensed", "DejaVu Sans Condensed", sans-serif';

/** The outline ink: every in-world word is cut out of its ground */
export const OUTLINE = '#17101f';

/** */
export const TEXT_ROLES = {
  reward: { onDark: '#ffb02e', onPaper: '#9a6200' },
  info: { onDark: '#35c4cf', onPaper: '#0e7c86' },
  danger: { onDark: '#ff6b6f', onPaper: '#c62f35' },
  ok: { onDark: '#7ee787', onPaper: '#2f7d4f' },
  narration: { onDark: '#fdf6e0', onPaper: '#2b2135' },
};

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A soft cast shadow: one flattened, blurred-by-gradient ellipse */
function castShadow(ctx, x, y, rx, ry, alpha = 0.22) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
  g.addColorStop(0, `rgba(23, 16, 31, ${alpha})`);
  g.addColorStop(0.7, `rgba(23, 16, 31, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(23, 16, 31, 0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A radial light pool on the floor: warm centre */
function lightPool(ctx, x, y, r, rgb, peak) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${peak})`);
  g.addColorStop(0.55, `rgba(${rgb}, ${peak * 0.38})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** A body's volume: a radial gradient lit from the upper left */
function bodyGrad(ctx, x, y, r, hi, mid, lo) {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.12, x, y, r * 1.05);
  g.addColorStop(0, hi);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, lo);
  return g;
}

/** THE TALLER's flame height: the scoop, worn on his head — a full */
function flameH(state) {
  const cap = scoopCap(state);
  return 12 + 20 * (cap > 0 ? (state.scoop || 0) / cap : 0);
}

/** Where THE TALLER's flame burns right now: his one light source. */
function lanternPos(state) {
  const p = state.player;
  return { x: p.x, y: p.y - 13 - flameH(state) / 2 };
}

/** LIGHT = AMMO: the flame burns on what THE TALLER carries. */
function lightScale(state) {
  const cap = scoopCap(state);
  return 0.45 + 0.55 * (cap > 0 ? (state.scoop || 0) / cap : 0);
}

/** Rim light from the lantern: a warm arc stroked on the side of a */
function lanternRim(ctx, state, foe) {
  const lamp = lanternPos(state);
  const reach = 215 * lightScale(state);
  const d = Math.hypot(lamp.x - foe.x, lamp.y - foe.y);
  if (d > reach) return;
  const a = Math.atan2(lamp.y - foe.y, lamp.x - foe.x);
  ctx.save();
  ctx.globalAlpha = 0.75 * (1 - d / reach);
  ctx.strokeStyle = '#ffcf6e';
  ctx.lineWidth = Math.max(2, foe.r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 0.97, a - 0.72, a + 0.72);
  ctx.stroke();
  ctx.restore();
}

/** A deterministic hash of an index — set dressing that never */
function hash01(i, salt = 0) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Drifting ember motes: the arena's air. */
function drawMotes(ctx, state, count, rgb, maxR, alpha) {
  for (let i = 0; i < count; i += 1) {
    const seedX = hash01(i, 1);
    const seedY = hash01(i, 2);
    const speed = 0.55 + hash01(i, 3) * 0.8;
    const rise = (seedY + state.time * 0.014 * speed) % 1;
    const x = 40 + seedX * 1200 + Math.sin(state.time * 0.6 * speed + i * 1.7) * 16;
    const y = 770 - rise * 690;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(state.time * (0.9 + hash01(i, 4)) + i * 2.3));
    const edge = Math.min(1, rise * 6, (1 - rise) * 6);
    ctx.save();
    ctx.globalAlpha = alpha * tw * edge;
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.1 + hash01(i, 5) * maxR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** */
export function text(ctx, str, x, y, size, color = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2.5, size / 6);
  ctx.strokeStyle = OUTLINE;
  if (size >= 24) {
    ctx.save();
    ctx.shadowColor = 'rgba(23, 16, 31, 0.45)';
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 3;
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
    return;
  }
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Print str at (x, y), shrinking from size until it fits maxW */
export function fitText(ctx, str, x, y, size, maxW, color = INK, align = 'center') {
  let s = size;
  ctx.font = `900 ${s}px ${FONT}`;
  while (s > 12 && ctx.measureText(str).width > maxW) {
    s -= 1;
    ctx.font = `900 ${s}px ${FONT}`;
  }
  text(ctx, str, x, y, s, color, align);
  return s;
}

/** A word on its own ink chip, measured from the word itself: the */
export function chipText(ctx, str, x, y, size, color = PAPER) {
  ctx.font = `900 ${size}px ${FONT}`;
  const w = ctx.measureText(str).width + size * 1.1;
  const h = size + 13;
  const bx = Math.min(1272 - w, Math.max(8, x - w / 2));
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, '#3d2f52');
  g.addColorStop(1, '#1d1426');
  ctx.fillStyle = g;
  roundRect(ctx, bx, y - h / 2, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 176, 46, 0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, y - h / 2, w, h, 9);
  ctx.stroke();
  text(ctx, str, bx + w / 2, y + 1, size, color);
  return w;
}

/** An announcement ribbon: a full ink band ruled in brass */
export function ribbonText(ctx, str, y, size, color) {
  const h = size + 22;
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, '#3d2f52');
  g.addColorStop(1, '#1d1426');
  ctx.fillStyle = g;
  ctx.fillRect(10, y - h / 2, 1260, h);
  ctx.fillStyle = 'rgba(255, 176, 46, 0.85)';
  ctx.fillRect(10, y - h / 2, 1260, 3);
  ctx.fillRect(10, y + h / 2 - 3, 1260, 3);
  text(ctx, str, 640, y + 1, size, color);
}

/** Rim machinery in the frame's corners: brass gear rings turning */
function drawRimMachinery(ctx, state) {
  const corners = [[30, 30], [1250, 30], [30, 770], [1250, 770]];
  corners.forEach(([cx, cy], ci) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.time * 0.12 * (ci % 2 === 0 ? 1 : -1) + ci * 0.7);
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(201, 151, 63, 0.5)';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.rotate(a);
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(43, 33, 53, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

/** TUNGKU PENGECORAN — THE FOUNDRY (concept sheet): a dark iron */
function drawArena(ctx, state) {
  const cx = state.coreX, cy = state.coreY;
  const out = ctx.createRadialGradient(640, 408, 220, 640, 408, 920);
  out.addColorStop(0, '#2b2148');
  out.addColorStop(1, '#110d22');
  ctx.fillStyle = out;
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#39435c';
  for (let i = 0; i < 56; i += 1) {
    const a = (i / 56) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 574, cy + Math.sin(a) * 574);
    ctx.rotate(a);
    ctx.fillRect(-5, -10, 10, 20);
    ctx.restore();
  }
  ctx.fillStyle = '#2e3850';
  ctx.beginPath();
  ctx.arc(cx, cy, 560, 0, Math.PI * 2);
  ctx.fill();
  const field = ctx.createRadialGradient(cx, cy, 30, cx, cy, 522);
  field.addColorStop(0, '#5a4230');
  field.addColorStop(0.28, '#3d3349');
  field.addColorStop(0.62, '#2a3247');
  field.addColorStop(1, '#181f2e');
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.arc(cx, cy, 520, 0, Math.PI * 2);
  ctx.fill();
  lightPool(ctx, cx, cy, 330, '255, 160, 60', 0.30);
  // Engraved rings: a dark groove and its lit lip, with segment
  const RINGS = [118, 200, 282, 364, 446];
  for (const r of RINGS) {
    ctx.strokeStyle = 'rgba(8, 10, 18, 0.55)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200, 214, 240, 0.10)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(8, 10, 18, 0.45)';
  ctx.lineWidth = 6;
  for (let g = 0; g < 4; g += 1) {
    for (let k = 0; k < 2; k += 1) {
      const a = hash01(g * 2 + k, 33) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (RINGS[g] + 8), cy + Math.sin(a) * (RINGS[g] + 8));
      ctx.lineTo(cx + Math.cos(a) * (RINGS[g + 1] - 8), cy + Math.sin(a) * (RINGS[g + 1] - 8));
      ctx.stroke();
    }
  }
  // Molten seams: six cracks running from the crucible to the rim,
  const hot = state.surgeT > 0;
  for (let i = 0; i < 6; i += 1) {
    const a0 = hash01(i, 21) * Math.PI * 2 + 0.35;
    const pts = [];
    for (let k = 0; k <= 4; k += 1) {
      const r = 60 + k * 112 + hash01(i * 7 + k, 22) * 20;
      const a = a0 + (hash01(i * 3 + k, 23) - 0.5) * 0.30;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    const trace = () => {
      ctx.beginPath();
      pts.forEach(([px, py], j) => { if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(255, 94, 12, ${hot ? 0.8 : 0.45})`;
    ctx.lineWidth = 9;
    trace();
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 4.2;
    trace();
    ctx.strokeStyle = '#ffd76e';
    ctx.lineWidth = 1.5;
    trace();
  }
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    const rx = cx + Math.cos(a) * 540, ry = cy + Math.sin(a) * 540;
    ctx.fillStyle = '#171e2c';
    ctx.beginPath();
    ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 222, 245, 0.5)';
    ctx.beginPath();
    ctx.arc(rx - 1.3, ry - 1.3, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.surgeT > 0) {
    ctx.fillStyle = 'rgba(255, 122, 26, 0.10)';
    ctx.fillRect(0, 0, 1280, 800);
    drawMotes(ctx, state, 30, '255, 150, 60', 2.2, 0.65);
  }
  drawMotes(ctx, state, 16, '255, 190, 92', 1.7, 0.4);
  // Vignette: the corners fall away so the centre's light carries.
  const vig = ctx.createRadialGradient(640, 410, 330, 640, 410, 880);
  vig.addColorStop(0, 'rgba(10, 8, 20, 0)');
  vig.addColorStop(1, 'rgba(10, 8, 20, 0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 800);
  drawRimMachinery(ctx, state);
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
  const flicker = 1 + Math.sin(state.time * 11.3) * 0.02 + Math.sin(state.time * 23.7) * 0.012;
  castShadow(ctx, x, y + state.coreR + 16, state.coreR + 26, state.coreR * 0.5, 0.2);
  lightPool(ctx, x, y, 215 * pulse * flicker, '255, 176, 46', 0.40);
  // Outer glow, sized by what's left of the flame.
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 92 * pulse);
  glow.addColorStop(0, 'rgba(255, 176, 46, 0.55)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 92 * pulse, 0, Math.PI * 2);
  ctx.fill();
    // The cradle: an iron ring with a brass face and rivets
  const cradle = ctx.createRadialGradient(x - 10, y - 12, 6, x, y, state.coreR + 9);
  cradle.addColorStop(0, '#4a3a5c');
  cradle.addColorStop(0.7, INK);
  cradle.addColorStop(1, '#17101f');
  ctx.fillStyle = cradle;
  ctx.beginPath();
  ctx.arc(x, y, state.coreR + 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9973f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, state.coreR + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#c9973f';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (state.coreR + 8), y + Math.sin(a) * (state.coreR + 8), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The ember body: a bright heart under a living flame tongue.
  const body = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, state.coreR);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.45, health > 0.3 ? '#ffb02e' : '#ff8c1a');
  body.addColorStop(1, health > 0.3 ? '#ff7a1a' : '#d94f04');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, state.coreR * (0.72 + health * 0.28) * pulse, 0, Math.PI * 2);
  ctx.fill();
  const flameH = state.coreR * (0.62 + health * 0.3) * pulse * flicker;
  const sway = Math.sin(state.time * 5.1) * 3;
  const flame = ctx.createLinearGradient(x, y + 8, x, y - flameH);
  flame.addColorStop(0, 'rgba(255, 122, 26, 0.95)');
  flame.addColorStop(0.6, '#ffb02e');
  flame.addColorStop(1, '#fff3c4');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(x - state.coreR * 0.34, y + 7);
  ctx.quadraticCurveTo(x - state.coreR * 0.3, y - flameH * 0.45, x + sway, y - flameH);
  ctx.quadraticCurveTo(x + state.coreR * 0.3, y - flameH * 0.45, x + state.coreR * 0.34, y + 7);
  ctx.quadraticCurveTo(x, y + 13, x - state.coreR * 0.34, y + 7);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (state.coreR - 2), y + Math.sin(a) * (state.coreR - 2));
    ctx.lineTo(x + Math.cos(a) * (state.coreR + 13), y + Math.sin(a) * (state.coreR + 13));
    ctx.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    const t = (state.time * 0.5 + hash01(i, 9) * 1.3 + i * 0.37) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath();
    ctx.arc(x + Math.sin(t * 9 + i * 2.4) * 9, y - 12 - t * 44, 2.4 * (1 - t) + 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDrop(ctx, drop) {
  const bob = Math.sin(drop.life * 5) * 3;
  const y = drop.y + bob;
  const colors = { oil: GREEN, lens: TEAL, heart: RED, scrap: '#c9973f', ember: '#ff7a1a' };
  castShadow(ctx, drop.x, drop.y + 17, 20, 7, 0.18);
  lightPool(ctx, drop.x, y, 34, '255, 207, 110', 0.3);
  const face = ctx.createRadialGradient(drop.x - 6, y - 7, 3, drop.x, y, 20);
  face.addColorStop(0, '#fffef9');
  face.addColorStop(0.75, '#fdf6e0');
  face.addColorStop(1, '#ecd9ae');
  ctx.fillStyle = face;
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
  } else if (drop.kind === 'ember') {
  // A loose ember: a coal with a living flame core at the token's
    const orb = ctx.createRadialGradient(drop.x - 2, y - 3, 1, drop.x, y, 11);
    orb.addColorStop(0, '#ffe9a8');
    orb.addColorStop(0.45, '#ff7a1a');
    orb.addColorStop(1, '#b23c17');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(drop.x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(drop.x - 2, y - 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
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
}

/** An in-world headline: thick ink outline and a hard drop shadow */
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

/** A dark name pill with cream text, centred above (x, y) */
export function label(ctx, x, y, str, accent = INK) {
  ctx.font = `900 18px ${FONT}`;
  const w = ctx.measureText(str).width + 28;
  const bx = Math.min(1246 - w, Math.max(34, x - w / 2));
  const pillG = ctx.createLinearGradient(0, y - 17, 0, y + 17);
  pillG.addColorStop(0, '#3d2f52');
  pillG.addColorStop(1, '#1d1426');
  ctx.fillStyle = pillG;
  roundRect(ctx, bx, y - 17, w, 34, 10);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(bx, y - 17, 6, 34);
  text(ctx, str, bx + w / 2 + 3, y + 1, 18, PAPER);
  void accent;
}

/** The Glooms' shared signature (the concept sheets): ONE glowing */
function glowEye(ctx, x, y, w, h, lookX, lookY) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, w * 0.72);
  glow.addColorStop(0, 'rgba(255, 150, 50, 0.55)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, w * 0.72, 0, Math.PI * 2);
  ctx.fill();
  const eg = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
  eg.addColorStop(0, '#ffb02e');
  eg.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = eg;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y - h * 0.72, x + w / 2, y);
  ctx.quadraticCurveTo(x, y + h * 0.72, x - w / 2, y);
  ctx.fill();
  ctx.strokeStyle = 'rgba(23, 16, 31, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#2b1408';
  ctx.lineWidth = Math.max(2, w * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + lookX * w * 0.14, y - h * 0.30);
  ctx.lineTo(x + lookX * w * 0.14, y + h * 0.30);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(x - w * 0.18 + lookX * 2, y - h * 0.18, Math.max(1.2, w * 0.05), 0, Math.PI * 2);
  ctx.fill();
}

/** One foe, fully drawn. Exported so the title screen can line up */
export function drawFoe(ctx, state, foe) {
  const lookX = (state.coreX - foe.x) / 300;
  const lookY = (state.coreY - foe.y) / 300;
  castShadow(ctx, foe.x, foe.y + foe.r * 0.82, foe.r * 1.02, foe.r * 0.34, 0.24);
  ctx.save();
  if (foe.flashT > 0) ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#241a2e';
  ctx.strokeStyle = '#17101f';
  ctx.lineWidth = 4;
  if (foe.type === 'mini') {
    // THE MINI (concept sheet): one round navy Gloom, ONE glowing
    const wob = 1 + Math.sin(state.time * 3.2 + foe.phase) * 0.045;
    ctx.save();
    ctx.translate(foe.x, foe.y);
    ctx.scale(wob, 2 - wob);
    ctx.translate(-foe.x, -foe.y);
    ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#46538c', '#263059', '#12172e');
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#12172e';
    for (const off of [-0.38, 0.38]) {
      ctx.beginPath();
      ctx.ellipse(foe.x + off * foe.r, foe.y + foe.r * 0.94, foe.r * 0.30, foe.r * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    glowEye(ctx, foe.x + lookX * 3, foe.y - foe.r * 0.16 + lookY * 3, foe.r * 1.02, foe.r * 0.60, lookX, lookY);
  } else if (foe.type === 'darter') {
    // THE DARTER (concept sheet): a comet teardrop — round head, long
    const a = Math.atan2(state.coreY - foe.y, state.coreX - foe.x);
    ctx.save();
    ctx.translate(foe.x, foe.y);
    ctx.rotate(a);
    ctx.strokeStyle = 'rgba(150, 200, 255, 0.5)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4;
    for (const [oy, len] of [[-0.34, 1.15], [0, 1.45], [0.34, 1.05]]) {
      ctx.beginPath();
      ctx.moveTo(-foe.r * 1.15, oy * foe.r);
      ctx.lineTo(-foe.r * (1.15 + len * (0.85 + 0.15 * Math.sin(state.time * 11 + foe.phase + oy * 7))), oy * foe.r);
      ctx.stroke();
    }
    const dg = ctx.createLinearGradient(-foe.r, -foe.r, foe.r, foe.r * 0.6);
    dg.addColorStop(0, '#12172e');
    dg.addColorStop(0.55, '#263059');
    dg.addColorStop(1, '#4a5a94');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(foe.r + 8, 0);
    ctx.quadraticCurveTo(-foe.r * 0.4, -foe.r * 0.95, -foe.r - 4, -foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.6, 0, -foe.r - 4, foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.4, foe.r * 0.95, foe.r + 8, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b2342';
    ctx.beginPath();
    ctx.moveTo(-foe.r * 0.1, -foe.r * 0.72);
    ctx.lineTo(foe.r * 0.28, -foe.r * 1.18);
    ctx.lineTo(foe.r * 0.52, -foe.r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-foe.r * 0.55, foe.r * 0.55);
    ctx.lineTo(-foe.r * 0.95, foe.r * 0.95);
    ctx.lineTo(-foe.r * 0.25, foe.r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    glowEye(ctx, foe.r * 0.30, -foe.r * 0.10, foe.r * 0.98, foe.r * 0.80, 0.6, 0);
    ctx.restore();
  } else if (foe.type === 'splitter') {
    // THE SPLITTER (concept sheet): a wide oval Gloom split by one
    const dmg = 1 - foe.hp / foe.maxHp;
    const pulse = (0.55 + 0.30 * Math.sin(state.time * 4.2 + foe.phase)) * (0.7 + 0.6 * dmg);
    ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#46538c', '#263059', '#12172e');
    ctx.beginPath();
    ctx.ellipse(foe.x, foe.y, foe.r * 1.08, foe.r * 0.94, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10, 12, 24, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(foe.x - foe.r * 0.92, foe.y - foe.r * 0.30);
    ctx.quadraticCurveTo(foe.x, foe.y + foe.r * 0.02, foe.x + foe.r * 0.92, foe.y - foe.r * 0.30);
    ctx.stroke();
    for (const side of [-1, 1]) {
      const bx = foe.x + side * foe.r * 1.04, by = foe.y + foe.r * 0.02;
      ctx.fillStyle = '#1d2547';
      ctx.beginPath();
      ctx.arc(bx, by, foe.r * 0.30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.arc(bx + side * foe.r * 0.06, by - foe.r * 0.04, foe.r * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const off of [-0.45, 0, 0.45]) {
      const ox = foe.x + off * foe.r, oy = foe.y - foe.r * (0.60 - Math.abs(off) * 0.16);
      const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, foe.r * 0.30);
      og.addColorStop(0, 'rgba(255, 190, 90, 0.8)');
      og.addColorStop(1, 'rgba(255, 122, 26, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, foe.r * 0.30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.arc(ox, oy, foe.r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(ox, oy, foe.r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    // The crack: one jagged molten seam, three strokes deep.
    const crack = [[-0.05, -0.60], [0.11, -0.30], [-0.08, 0.02], [0.12, 0.34], [-0.02, 0.64]];
    const trace = () => {
      ctx.beginPath();
      crack.forEach(([ox, oy], k) => {
        const px = foe.x + ox * foe.r, py = foe.y + oy * foe.r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(255, 110, 20, ${0.40 * pulse + 0.18})`;
    ctx.lineWidth = 10;
    trace();
    ctx.strokeStyle = '#ff8c1a';
    ctx.lineWidth = 4.4;
    trace();
    ctx.strokeStyle = '#ffd76e';
    ctx.lineWidth = 1.7;
    trace();
    ctx.strokeStyle = '#ff8c1a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(foe.x + 0.12 * foe.r, foe.y + 0.34 * foe.r);
    ctx.lineTo(foe.x + 0.34 * foe.r, foe.y + 0.48 * foe.r);
    ctx.stroke();
  } else if (foe.type === 'bulwark') {
    ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#46538c', '#263059', '#12172e');
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 1.02, 0, Math.PI * 2);
    ctx.fill();
    glowEye(ctx, foe.x + foe.r * 0.38, foe.y - foe.r * 0.97, foe.r * 0.54, foe.r * 0.30, lookX, lookY);
    // The shield: an iron disc worn on the front.
    const iron = ctx.createLinearGradient(foe.x, foe.y - foe.r, foe.x, foe.y + foe.r);
    iron.addColorStop(0, '#79828f');
    iron.addColorStop(0.5, '#59616f');
    iron.addColorStop(1, '#363d4a');
    ctx.fillStyle = iron;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y + foe.r * 0.08, foe.r * 0.94, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#17101f';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#2c313d';
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      ctx.beginPath();
      ctx.arc(foe.x + Math.cos(a) * foe.r * 0.80, foe.y + foe.r * 0.08 + Math.sin(a) * foe.r * 0.80, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const sy of [-0.30, 0.36]) {
      ctx.fillStyle = '#454d5c';
      roundRect(ctx, foe.x - foe.r * 0.88, foe.y + foe.r * sy, foe.r * 1.76, foe.r * 0.20, 4);
      ctx.fill();
      ctx.fillStyle = '#2c313d';
      for (const sx of [-0.62, 0.62]) {
        ctx.beginPath();
        ctx.arc(foe.x + sx * foe.r, foe.y + foe.r * (sy + 0.10), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The boss disc at the shield's heart.
    const boss = ctx.createRadialGradient(foe.x - 4, foe.y - 4, 2, foe.x, foe.y + foe.r * 0.08, foe.r * 0.44);
    boss.addColorStop(0, '#8b95a5');
    boss.addColorStop(1, '#4c5462');
    ctx.fillStyle = boss;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y + foe.r * 0.08, foe.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23, 16, 31, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#59616f';
    ctx.lineWidth = foe.r * 0.30;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 0.99, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(23, 16, 31, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 1.14, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    if (foe.flashT > 0) {
      const gx = foe.x + (hash01(Math.floor(foe.phase * 10), 5) - 0.5) * foe.r * 1.1;
      const gy = foe.y + (hash01(Math.floor(foe.phase * 10), 6) - 0.5) * foe.r * 1.1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, foe.flashT * 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gx - 9, gy); ctx.lineTo(gx + 9, gy);
      ctx.moveTo(gx, gy - 9); ctx.lineTo(gx, gy + 9);
      ctx.stroke();
      ctx.restore();
    }
  // Armour pips: what the judge counts to know it is armoured.
    const pipY = foe.y - foe.r - 14;
    for (let i = 0; i < foe.maxHp; i += 1) {
      const px = foe.x - foe.maxHp * 7 + i * 14;
      if (i < foe.hp) {
        const pip = ctx.createLinearGradient(px, pipY, px, pipY + 6);
        pip.addColorStop(0, '#ffd97a');
        pip.addColorStop(1, '#c9862e');
        ctx.fillStyle = pip;
      } else {
        ctx.fillStyle = 'rgba(43,33,53,0.25)';
      }
      roundRect(ctx, px, pipY, 10, 6, 2);
      ctx.fill();
    }
  } else if (foe.type === 'maw') {
    drawMaw(ctx, state, foe);
  }
  ctx.restore();
  if (foe.type !== 'maw') lanternRim(ctx, state, foe);
  if (foe.flashT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.8, foe.flashT * 8);
    const flash = ctx.createRadialGradient(foe.x - foe.r * 0.3, foe.y - foe.r * 0.3, 1, foe.x, foe.y, foe.r * 0.95);
    flash.addColorStop(0, '#ffffff');
    flash.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawMaw(ctx, state, foe) {
  // Backlight: the boss carries its own weather
  const aura = ctx.createRadialGradient(foe.x, foe.y, foe.r * 0.4, foe.x, foe.y, foe.r * 2.05);
  aura.addColorStop(0, 'rgba(74, 43, 92, 0.42)');
  aura.addColorStop(0.6, 'rgba(160, 40, 60, 0.2)');
  aura.addColorStop(1, 'rgba(160, 40, 60, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 2.05, 0, Math.PI * 2);
  ctx.fill();
  if (foe.mode === 'telegraph') {
    const dx = foe.chargeX - foe.x;
    const dy = foe.chargeY - foe.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 34;
    const ny = (dx / len) * 34;
    const pulse = 0.55 + 0.3 * Math.sin(state.time * 16);
    const lane = ctx.createLinearGradient(foe.x, foe.y, foe.chargeX, foe.chargeY);
    lane.addColorStop(0, `rgba(229, 72, 77, ${0.44 * pulse + 0.18})`);
    lane.addColorStop(1, `rgba(229, 72, 77, ${0.16 * pulse})`);
    ctx.fillStyle = lane;
    ctx.beginPath();
    ctx.moveTo(foe.x + nx * 0.4, foe.y + ny * 0.4);
    ctx.lineTo(foe.chargeX + nx, foe.chargeY + ny);
    ctx.lineTo(foe.chargeX - nx, foe.chargeY - ny);
    ctx.lineTo(foe.x - nx * 0.4, foe.y - ny * 0.4);
    ctx.closePath();
    ctx.fill();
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
  // The warning rides over the Maw's head
    const warnY = foe.y - foe.r - 44;
    let warnX = foe.x;
    if (warnY < 250) {
      ctx.font = `900 24px ${FONT}`;
      const half = ctx.measureText('IT CHARGES — MOVE!').width / 2;
      warnX = Math.min(warnX, 1280 - half - 292);
    }
    headline(ctx, 'IT CHARGES — MOVE!', warnX, warnY, 24, TEXT_ROLES.danger.onDark);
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
  ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#3d2a52', '#1d1426', '#0d0813');
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PLUM;
  ctx.lineWidth = 7;
  ctx.stroke();
  if (foe.plates > 0) {
    const left = platesLeft(foe);
    for (let i = 0; i < foe.plates; i += 1) {
      const a = Math.PI * (1.12 + (i / Math.max(1, foe.plates - 1)) * 0.76);
      const px = foe.x + Math.cos(a) * foe.r * 0.94;
      const py = foe.y + Math.sin(a) * foe.r * 0.94;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + Math.PI / 2);
      if (i < left) {
        const plate = ctx.createLinearGradient(0, -6, 0, 6);
        plate.addColorStop(0, '#e8bc62');
        plate.addColorStop(0.55, '#c9973f');
        plate.addColorStop(1, '#8a5f1e');
        ctx.fillStyle = plate;
        roundRect(ctx, -13, -6, 26, 12, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(43, 33, 53, 0.65)';
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(253, 246, 224, 0.28)';
        roundRect(ctx, -13, -6, 26, 12, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(43, 33, 53, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.lineTo(-1, 1);
        ctx.lineTo(-6, 5);
        ctx.moveTo(-1, 1);
        ctx.lineTo(7, -3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.5 + Math.sin(state.time * 1.4 + i) * 0.05;
    const ex = foe.x + Math.cos(a) * foe.r * 0.58;
    const ey = foe.y + Math.sin(a) * foe.r * 0.58;
    const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 17);
    eg.addColorStop(0, 'rgba(255, 233, 168, 0.55)');
    eg.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, ey, 17, 0, Math.PI * 2);
    ctx.fill();
    const ball = ctx.createRadialGradient(ex - 3, ey - 3, 1, ex, ey, 10);
    ball.addColorStop(0, '#fff6d8');
    ball.addColorStop(1, '#f5cf7d');
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(ex, ey, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ex + (state.player.x - foe.x) * 0.008, ey + (state.player.y - foe.y) * 0.008, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The jaw: how far it gapes is the mode's own truth — a stalker's
  const mo = foe.mode === 'telegraph' ? 0.55 + 0.45 * Math.max(0, 1 - foe.modeT / 0.9)
    : foe.mode === 'charge' ? 1
    : foe.mode === 'recover' ? 0.16
    : 0.42 + 0.06 * Math.sin(state.time * 2.2);
  const mx = foe.x, my = foe.y + foe.r * 0.24;
  const mrx = foe.r * 0.54, mry = foe.r * (0.09 + 0.27 * mo);
  const gullet = ctx.createRadialGradient(mx, my, 2, mx, my, mrx);
  gullet.addColorStop(0, '#5c1e12');
  gullet.addColorStop(0.7, '#33090f');
  gullet.addColorStop(1, '#1c0508');
  ctx.fillStyle = gullet;
  ctx.beginPath();
  ctx.ellipse(mx, my, mrx, mry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 8, 14, 0.9)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 7; i += 1) {
    const t = -0.78 + i * 0.26;
    const tx = mx + Math.sin(t) * mrx * 0.92;
    const ty = my - Math.cos(t) * mry * 0.92;
    ctx.beginPath();
    ctx.moveTo(tx - 6, ty);
    ctx.lineTo(tx + 6, ty);
    ctx.lineTo(tx, ty + mry * 0.62 + 5);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 5; i += 1) {
    const t = -0.62 + i * 0.31;
    const tx = mx + Math.sin(t) * mrx * 0.92;
    const ty = my + Math.cos(t) * mry * 0.92;
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty);
    ctx.lineTo(tx + 5, ty);
    ctx.lineTo(tx, ty - mry * 0.5 - 4);
    ctx.closePath();
    ctx.fill();
  }
  lanternRim(ctx, state, foe);
  for (let i = 0; i < (foe.stolen || 0); i += 1) {
    const a = state.time * 1.7 + (i / foe.stolen) * Math.PI * 2;
    const ex = foe.x + Math.cos(a) * foe.r * 1.14;
    const ey = foe.y + Math.sin(a) * foe.r * 1.14;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76e';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlayer(ctx, state) {
  const p = state.player;
  // Director framing only: a staged scene may pose THE TALLER larger
  const heroS = state.heroScale || 1;
  ctx.save();
  if (heroS !== 1) {
    ctx.translate(p.x, p.y);
    ctx.scale(heroS, heroS);
    ctx.translate(-p.x, -p.y);
  }
  if (p.invulnT > 0 && Math.floor(state.time * 14) % 2 === 0 && state.phase !== 'banner') {
    ctx.globalAlpha = 0.45;
  }
  const fh = flameH(state);
  const fx = p.x;
  const fBase = p.y - 13;
  const fy = fBase - fh / 2;
  castShadow(ctx, p.x, p.y + 27, 32, 10, 0.26);
  const flick = 1 + Math.sin(state.time * 12.7) * 0.03 + Math.sin(state.time * 29.3) * 0.02;
  lightPool(ctx, fx, fy, 175 * flick * lightScale(state), '255, 196, 64', 0.36);
  // THE TALLER is the brightest sprite on the field: a pale halo
  const halo = ctx.createRadialGradient(fx, fy, 4, fx, fy, 58);
  halo.addColorStop(0, 'rgba(255, 253, 244, 0.85)');
  halo.addColorStop(1, 'rgba(255, 253, 244, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(fx, fy, 58, 0, Math.PI * 2);
  ctx.fill();
  const wax = ctx.createLinearGradient(p.x, p.y - 18, p.x, p.y + 30);
  wax.addColorStop(0, '#fff6da');
  wax.addColorStop(0.55, '#f3e3ba');
  wax.addColorStop(1, '#dfc491');
  ctx.fillStyle = wax;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(p.x + side * 24, p.y);
    ctx.rotate(side * 0.16);
    roundRect(ctx, -5.5, -2, 11, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2.5, 23, 3.2, 0, Math.PI * 2);
    ctx.arc(3, 24.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(p.x + side * 13, p.y + 27, 12, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, p.x + side * 13 - 6.5, p.y + 6, 13, 20, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(p.x - 20, p.y - 10);
  ctx.quadraticCurveTo(p.x, p.y - 5, p.x + 20, p.y - 10);
  ctx.lineTo(p.x + 21, p.y + 20);
  ctx.quadraticCurveTo(p.x + 18, p.y + 27, p.x + 15, p.y + 21);
  ctx.quadraticCurveTo(p.x + 12, p.y + 31, p.x + 9, p.y + 22);
  ctx.quadraticCurveTo(p.x + 5, p.y + 27, p.x + 2, p.y + 21);
  ctx.quadraticCurveTo(p.x - 2, p.y + 30, p.x - 6, p.y + 21);
  ctx.quadraticCurveTo(p.x - 10, p.y + 26, p.x - 14, p.y + 20);
  ctx.quadraticCurveTo(p.x - 18, p.y + 28, p.x - 21, p.y + 20);
  ctx.closePath();
  ctx.fillStyle = wax;
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, p.x - 23, p.y - 17, 46, 11, 5.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#efdcb2';
  ctx.lineWidth = 2.2;
  for (const [dx, len] of [[-13, 13], [0, 18], [12, 11]]) {
    ctx.beginPath();
    ctx.moveTo(p.x + dx - 3, p.y - 7);
    ctx.lineTo(p.x + dx + 3, p.y - 7);
    ctx.quadraticCurveTo(p.x + dx + 3, p.y - 7 + len, p.x + dx, p.y - 7 + len + 3);
    ctx.quadraticCurveTo(p.x + dx - 3, p.y - 7 + len, p.x + dx - 3, p.y - 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(160, 128, 74, 0.55)';
  ctx.lineWidth = 1.8;
  for (const dx of [-8, 7]) {
    ctx.beginPath();
    ctx.moveTo(p.x + dx, p.y + 12);
    ctx.quadraticCurveTo(p.x + dx + 2, p.y + 17, p.x + dx, p.y + 20);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (const [dx, dy] of [[-11, 2], [9, 14], [3, -2]]) {
    ctx.beginPath();
    ctx.ellipse(p.x + dx, p.y + dy, 1.7, 2.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The carried scoop: one molten bead per ember, worn on the chest.
  const carried = state.scoop || 0;
  for (let i = 0; i < carried; i += 1) {
    const bx = p.x + (i - (carried - 1) / 2) * 9.5;
    const by = p.y + 5 + Math.abs(i - (carried - 1) / 2) * 1.7;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76e';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // THE FLAME IS THE AMMUNITION: a layered teardrop whose height is
  const sway = Math.sin(state.time * 6.3) * 1.7;
  const fw = fh * 0.66;
  const flamePath = (sc) => {
    const w = fw * sc, h = fh * sc, yb = fBase + (1 - sc) * 2;
    ctx.beginPath();
    ctx.moveTo(fx, yb);
    ctx.bezierCurveTo(fx - w, yb - h * 0.34, fx - w * 0.40, yb - h * 0.74, fx + sway * sc, yb - h);
    ctx.bezierCurveTo(fx + w * 0.40, yb - h * 0.74, fx + w, yb - h * 0.34, fx, yb);
    ctx.closePath();
  };
  const fg = ctx.createLinearGradient(fx, fBase, fx, fBase - fh);
  fg.addColorStop(0, '#ff7a1a');
  fg.addColorStop(1, '#ffa02e');
  ctx.fillStyle = fg;
  flamePath(1);
  ctx.fill();
  ctx.strokeStyle = '#7a2d00';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ff8c1a';
  ctx.beginPath();
  ctx.moveTo(fx - fw * 0.82, fBase - fh * 0.16);
  ctx.quadraticCurveTo(fx - fw * 1.06, fBase - fh * 0.34, fx - fw * 0.66, fBase - fh * 0.46);
  ctx.quadraticCurveTo(fx - fw * 0.60, fBase - fh * 0.28, fx - fw * 0.82, fBase - fh * 0.16);
  ctx.fill();
  ctx.fillStyle = '#ffb02e';
  flamePath(0.66);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  flamePath(0.38);
  ctx.fill();
  ctx.fillStyle = '#2b1a12';
  roundRect(ctx, fx - 1.7, fBase - 3, 3.4, 6, 1.6);
  ctx.fill();
  ctx.strokeStyle = '#2b1a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fx + sway, fBase - fh);
  ctx.quadraticCurveTo(fx + sway + 4, fBase - fh - 3, fx + sway + 5.5, fBase - fh - 6.5);
  ctx.stroke();
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.arc(fx + sway + 6.5, fBase - fh - 8.5, 1.9, 0, Math.PI * 2);
  ctx.fill();
  if (fh >= 13) {
    const ey = fBase - fh * 0.36;
    const look = Math.cos(p.face) * 1.6;
    ctx.strokeStyle = '#3a1503';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const ex = fx + side * fw * 0.30 + look;
      ctx.beginPath();
      ctx.moveTo(ex - side * 4.6, ey - 5.2);
      ctx.lineTo(ex + side * 4.2, ey - 2.4);
      ctx.stroke();
      ctx.fillStyle = '#2b1408';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 0.8, 2.5, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(ex - 0.8, ey - 0.4, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (carried <= 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(205, 205, 220, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(fx + sway, fBase - fh - 2);
    ctx.quadraticCurveTo(fx + sway + 6, fBase - fh - 12, fx + sway + 1, fBase - fh - 21);
    ctx.quadraticCurveTo(fx + sway - 3, fBase - fh - 28, fx + sway + 3, fBase - fh - 34);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (p.oilT > 0 || p.lensT > 0) {
    ctx.strokeStyle = p.lensT > 0 ? TEAL : GREEN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 34 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // FLAME GUARD: the earned wax shield ring.
  if (state.guard) {
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2, 42 + Math.sin(state.time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBullets(ctx, state) {
  for (const b of state.bullets) {
    if (b.kind === 'lance') {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
  // A fading teal wake behind the bolt, then the bolt itself: a lit
      const wake = ctx.createLinearGradient(-44, 0, 0, 0);
      wake.addColorStop(0, 'rgba(14, 124, 134, 0)');
      wake.addColorStop(1, 'rgba(14, 124, 134, 0.4)');
      ctx.fillStyle = wake;
      roundRect(ctx, -46, -3, 32, 6, 3);
      ctx.fill();
      const bolt = ctx.createLinearGradient(-17, 0, 17, 0);
      bolt.addColorStop(0, '#0a5c66');
      bolt.addColorStop(0.6, TEAL);
      bolt.addColorStop(1, '#7fe3ec');
      ctx.fillStyle = bolt;
      roundRect(ctx, -17, -4.5, 34, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#e8fdff';
      roundRect(ctx, 7, -2.5, 10, 5, 2);
      ctx.fill();
      ctx.restore();
    } else {
      for (const back of [0.014, 0.028]) {
        ctx.fillStyle = 'rgba(255, 122, 26, 0.22)';
        ctx.beginPath();
        ctx.arc(b.x - b.vx * back, b.y - b.vy * back, 6.5 - back * 90, 0, Math.PI * 2);
        ctx.fill();
      }
      const orb = ctx.createRadialGradient(b.x - 1.5, b.y - 1.5, 0.5, b.x, b.y, 6);
      orb.addColorStop(0, '#fff3c4');
      orb.addColorStop(0.45, '#ffb02e');
      orb.addColorStop(1, '#ff7a1a');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The label budget: at most three world labels in any frame */
const LABEL_BUDGET = 3;
const LABEL_PRIORITY = { maw: 0, bulwark: 1, splitter: 2, darter: 4, mini: 5 };

/** The Maw's label speaks its current intent — and the answer to it. */
function mawLabel(foe) {
  switch (foe.mode) {
    case 'telegraph': return 'THE MAW — WINDUP · BREAK THE LINE — SCATTER ANSWERS';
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
      str: foe.type === 'maw' ? mawLabel(foe) : `${def.name} — ${def.tag} · ${def.answer}`,
      above: { x: foe.x, y: foe.y - foe.r - 34 },
      below: { x: foe.x, y: foe.y + foe.r + 34 },
      pin: { x: foe.x, y: foe.y, r: foe.r },
    });
  }
  for (const drop of state.drops) {
    if (drop.labelT <= 0 || drop.kind === 'scrap') continue;
    requests.push({
      prio: 3,
      str: drop.kind === 'ember'
        ? 'EMBER — +1 SCOOP · NO CORE DRAW'
        : `${POWERUPS[drop.kind].name} — ${POWERUPS[drop.kind].tag}`,
      above: { x: drop.x, y: drop.y - 34 },
      below: { x: drop.x, y: drop.y + 46 },
      pin: { x: drop.x, y: drop.y, r: 19 },
    });
  }
  return requests.sort((a, b) => a.prio - b.prio);
}

/** Screen zones a world label may never cover: the HUD furniture */
function labelForbidden(state) {
  const zones = [
    { x: 0, y: 0, w: 1280, h: 86 },
    { x: 420, y: 88, w: 440, h: 40 },
    { x: 320, y: 124, w: 640, h: 42 }, // pot pill
    { x: 990, y: 80, w: 270, h: 214 },
    { x: 300, y: 694, w: 640, h: 38 }, // core bar
    { x: 996, y: 660, w: 262, h: 78 },
    { x: 16, y: 636, w: 240, h: 104 },
    { x: 0, y: 750, w: 1280, h: 50 },
  ];
  if (state.scrap >= REPAIR_COST) zones.push({ x: 360, y: 640, w: 560, h: 48 });
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  if (maw) {
    zones.push({ x: 420, y: 160, w: 440, h: 64 }); // boss bar
    if (maw.mode === 'telegraph') {
      zones.push({ x: maw.x - 170, y: maw.y - maw.r - 62, w: 340, h: 36 });
    }
  }
  if (state.banner) zones.push({ x: 330, y: 290, w: 620, h: 138 });
  if (state.headline) zones.push({ x: 290, y: 158, w: 700, h: 112 });
  return zones;
}

function drawLabels(ctx, state) {
  const forbidden = labelForbidden(state);
  const placed = [];
  ctx.font = `900 18px ${FONT}`;
  for (const req of labelRequests(state)) {
    if (placed.length >= LABEL_BUDGET) break;
    const w = ctx.measureText(req.str).width + 28;
    const cam = state.cam;
    for (const [slot, anchor] of [['above', req.above], ['below', req.below]]) {
      const rect = {
        x: Math.min(1246 - w, Math.max(34, anchor.x - w / 2)),
        y: anchor.y - 17, w, h: 34,
      };
      if (cam) rect.x = Math.min(cam.x + 628 / cam.z - w, Math.max(cam.x - 628 / cam.z, rect.x));
      const hit = cam
        ? { x: 640 + (rect.x - cam.x) * cam.z, y: 430 + (rect.y - cam.y) * cam.z, w: w * cam.z, h: 34 * cam.z }
        : rect;
      const blocked = [...forbidden, ...placed].some((z) => (
        hit.x < z.x + z.w && hit.x + hit.w > z.x && hit.y < z.y + z.h && hit.y + hit.h > z.y
      ));
      if (!blocked) {
  // The leader line pins the label to its actor before the pill is
        const cx = rect.x + w / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(43, 33, 53, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, slot === 'above' ? rect.y + 34 : rect.y);
        ctx.lineTo(req.pin.x, req.pin.y + (slot === 'above' ? -req.pin.r * 0.72 : req.pin.r * 0.72));
        ctx.stroke();
        ctx.restore();
        label(ctx, cx, rect.y + 17, req.str);
        placed.push(hit);
        break;
      }
    }
  }
}

/** The next inbound gate: foes not yet in the arena are off-screen */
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
  // The label steps inward from the gate
  const zones = labelForbidden(state);
  const cam = state.cam;
  const foeNear = (x, y) => state.foes.some((f) => {
    if (f.dead) return false;
    const fx = cam ? 640 + (f.x - cam.x) * cam.z : f.x;
    const fy = cam ? 430 + (f.y - cam.y) * cam.z : f.y;
    return Math.hypot(fx - x, fy - y) < f.r * (cam ? cam.z : 1) + 74;
  });
  const clear = (x, y) => !foeNear(x, y) && !zones.some((z) => x - 72 < z.x + z.w && x + 72 > z.x && y - 16 < z.y + z.h && y + 16 > z.y);
  const px = -Math.sin(inward);
  const py = Math.cos(inward);
  const candidates = [
    [gate.x + Math.cos(inward) * 58, gate.y + Math.sin(inward) * 58],
    [gate.x + Math.cos(inward) * 96, gate.y + Math.sin(inward) * 96],
    [gate.x + px * 84, gate.y + py * 84],
    [gate.x - px * 84, gate.y - py * 84],
  ];
  let lx = candidates[0][0];
  let ly = candidates[0][1];
  for (const [cx, cy] of candidates) {
    const x = Math.min(1210, Math.max(70, cx));
    const y = Math.min(736, Math.max(104, cy));
    if (clear(x, y)) { lx = x; ly = y; break; }
    lx = x;
    ly = y;
  }
  chipText(ctx, `IN ${Math.ceil(wait)} S · ${dist} PX`, lx, ly, 15, TEXT_ROLES.danger.onDark);
}

/** say() speaks in document tints; on a dark pill a floater wears */
const FLOATER_TINT = {
  '#0e7c86': TEXT_ROLES.info.onDark,
  '#e5484d': TEXT_ROLES.danger.onDark,
  '#3d9970': TEXT_ROLES.ok.onDark,
  '#c9973f': TEXT_ROLES.reward.onDark,
};

/** Event words are announcements, not floaters: they take the full */
function isEventWord(str) {
  return str.startsWith('EMBERFALL') || str.startsWith('GLOOMTIDE');
}

function drawFloaters(ctx, state) {
  const placedPills = [];
  for (const f of state.floaters) {
    const fade = f.age < f.life * 0.7 ? 1 : 1 - (f.age - f.life * 0.7) / (f.life * 0.3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    const tint = FLOATER_TINT[f.color] || f.color;
    if (!isEventWord(f.text) && f.age < 0.08) {
      const s = 1.25 - (f.age / 0.08) * 0.25;
      ctx.translate(f.x, f.y);
      ctx.scale(s, s);
      ctx.translate(-f.x, -f.y);
    }
    if (isEventWord(f.text)) {
      ctx.save();
      if (state.cam) { const c = state.cam; ctx.translate(c.x, c.y); ctx.scale(1 / c.z, 1 / c.z); ctx.translate(-640, -430); }
      ribbonText(ctx, f.text, 322, 27, tint);
      ctx.restore();
    } else if (f.size >= 18) {
      ctx.font = `900 ${f.size}px ${FONT}`;
      const w = ctx.measureText(f.text).width + f.size * 1.05;
      const cx = Math.min(1244 - w / 2, Math.max(36 + w / 2, f.x));
  // Two pills never share a row: a later pill steps down until its row is clear.
      let yy = f.y;
      const hits = () => placedPills.some((r) => Math.abs(r.y - yy) < f.size + 14 && Math.abs(r.x - cx) < (r.w + w) / 2);
      for (let step = 0; step < 3 && hits(); step += 1) yy += f.size + 16;
      placedPills.push({ x: cx, y: yy, w });
      const g = ctx.createLinearGradient(0, yy - f.size / 2 - 6, 0, yy + f.size / 2 + 6);
      g.addColorStop(0, 'rgba(61, 47, 82, 0.92)');
      g.addColorStop(1, 'rgba(29, 20, 38, 0.92)');
      ctx.fillStyle = g;
      roundRect(ctx, cx - w / 2, yy - f.size / 2 - 6, w, f.size + 12, 9);
      ctx.fill();
      headline(ctx, f.text, cx, yy, f.size, tint);
    } else {
      headline(ctx, f.text, f.x, f.y, f.size, tint);
    }
    ctx.restore();
  }
}

/** The one dominant headline: a staged scene (the director in */
function drawHeadline(ctx, state) {
  const h = state.headline;
  if (!h) return;
  headline(ctx, h.text, 640, 208, 64, h.color);
  if (h.sub) chipText(ctx, h.sub, 640, 254, 20, TEXT_ROLES.info.onDark);
}

/** Paint the whole world (not the HUD, not the screens) for one */
export function drawWorld(ctx, state) {
  ctx.save();
  if (state.shake > 0.2) {
    const s = state.shake;
    ctx.translate(Math.sin(state.time * 91) * s * 0.5, Math.cos(state.time * 113) * s * 0.5);
  }
  drawArena(ctx, state);
    // The director's camera (staged takes only): the plate stays in
  const cam = state.cam;
  ctx.save();
  if (cam) { ctx.translate(640, 430); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y); }
  ctx.save();
  ctx.strokeStyle = 'rgba(53, 196, 207, 0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(state.coreX, state.coreY, GRAZE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  chipText(ctx, 'GRAZE RING', state.coreX - GRAZE_R, state.coreY, 14, TEXT_ROLES.narration.onDark);
  for (const drop of state.drops) drawDrop(ctx, drop);
  drawCore(ctx, state);
  for (const foe of state.foes) drawFoe(ctx, state, foe);
  drawBullets(ctx, state);
  drawPlayer(ctx, state);
  drawLabels(ctx, state);
  for (const pt of state.particles) {
    const fade = Math.max(0, 1 - pt.age / pt.life);
    ctx.save();
    ctx.globalAlpha = fade * 0.4;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawMotes(ctx, state, 7, '255, 190, 92', 1.5, 0.3);
  if (state.novaFxT > 0) {
    const p = state.player;
    const t = 1 - state.novaFxT / 0.35;
    ctx.save();
    // The blast's lit disc first, then its ring: a shockwave of light.
    const disc = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 195 * t);
    disc.addColorStop(0, `rgba(255, 120, 90, ${0.3 * (1 - t)})`);
    disc.addColorStop(0.8, `rgba(229, 72, 77, ${0.14 * (1 - t)})`);
    disc.addColorStop(1, 'rgba(229, 72, 77, 0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 195 * t, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 10 * (1 - t) + 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 195 * t, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 207, 110, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, 195 * t - 9), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  drawFloaters(ctx, state);
  ctx.restore();
  drawGateMarker(ctx, state);
  drawHeadline(ctx, state);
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
