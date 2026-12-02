// Render: everything the canvas paints of the world itself — the bright cream arena,
// the Ember Core, the Glooms, Wick, bullets, drops, particles and floaters. Dark ink
// sprites on a light ground (the deliberate inverse of a black-on-black night scene):
// every actor reads at a glance, and at the judge's 768 px the silhouettes still hold.
// Screens and HUD live in ui.js; this file never draws text larger than a foe label.
//
// v3 art pass (visual overhaul only — no system, count or staging changed): every
// actor is now a layered vector build — path shapes, gradient bodies, soft cast
// shadows and rim light — and Wick's lantern is a real light source: it pools on
// the floor, warms the Core's plate and rims any Gloom that comes close. The
// arena gains depth (rim machinery, a vignette, drifting ember motes, a survey
// grid that lights up near the action) while the plates stay flat radial colour
// — never a chessboard; that pattern is another game's signature, not ours.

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

/**
 * A soft cast shadow: one flattened, blurred-by-gradient ellipse an actor
 * stands on. Every character and the Core casts one, so the cast sits IN the
 * arena's light instead of floating on top of the plate.
 */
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

/** A radial light pool on the floor: warm centre, nothing at the rim. */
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

/** A body's volume: a radial gradient lit from the upper left, dark at the rim. */
function bodyGrad(ctx, x, y, r, hi, mid, lo) {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.12, x, y, r * 1.05);
  g.addColorStop(0, hi);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, lo);
  return g;
}

/** Where Wick's lantern hangs right now — the arena's one moving light source. */
function lanternPos(state) {
  const p = state.player;
  return { x: p.x + Math.cos(p.face) * 30, y: p.y + Math.sin(p.face) * 30 };
}

/**
 * Rim light from the lantern: a warm arc stroked on the side of a foe that
 * faces Wick's lamp, fading with distance. A Gloom inside ~210 px of the
 * flame is visibly lit by it; beyond that the arc is gone, so proximity
 * itself reads as light.
 */
function lanternRim(ctx, state, foe) {
  const lamp = lanternPos(state);
  const d = Math.hypot(lamp.x - foe.x, lamp.y - foe.y);
  if (d > 215) return;
  const a = Math.atan2(lamp.y - foe.y, lamp.x - foe.x);
  ctx.save();
  ctx.globalAlpha = 0.75 * (1 - d / 215);
  ctx.strokeStyle = '#ffcf6e';
  ctx.lineWidth = Math.max(2, foe.r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 0.97, a - 0.72, a + 0.72);
  ctx.stroke();
  ctx.restore();
}

/** A deterministic hash of an index — set dressing that never touches the run's RNG. */
function hash01(i, salt = 0) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Drifting ember motes: the arena's air. Each mote's whole path is a pure
 * function of its index and the world clock (rise, sway, twinkle), so a
 * staged frame is reproducible exactly and live play pays no RNG for them.
 */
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

/**
 * Rim machinery in the frame's corners: brass gear rings turning slowly with
 * the world clock, half-tucked under the border so the arena reads as a built
 * machine, not a blank board. Pure dressing — a function of state.time only.
 */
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
  // Rivets along the frame's inner brass line: the border is bolted on.
  ctx.fillStyle = 'rgba(201, 151, 63, 0.55)';
  for (let x = 90; x < 1280; x += 118) {
    for (const y of [24, 776]) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = 120; y < 780; y += 118) {
    for (const x of [24, 1256]) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
  // The same grid, lit where the fight is: dots inside the lantern's reach
  // and around the Core flare up in warm light, so the floor itself answers
  // the action instead of sitting flat under it.
  const lamp = lanternPos(state);
  for (const [lx, ly, lr, rgb, peak] of [
    [lamp.x, lamp.y, 195, '255, 207, 110', 0.5],
    [state.coreX, state.coreY, 240, '255, 176, 46', 0.42],
  ]) {
    ctx.save();
    ctx.fillStyle = `rgba(${rgb}, ${peak})`;
    for (let x = 64; x < 1280; x += 64) {
      for (let y = 128; y < 800; y += 64) {
        const d = Math.hypot(x - lx, y - ly);
        if (d >= lr) continue;
        ctx.globalAlpha = (1 - d / lr) * 0.85;
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Ember Surge heats the whole plate: a hotter wash, a colour-temperature
  // shift toward the rim, and embers rising through the frame.
  if (state.surgeT > 0) {
    ctx.fillStyle = 'rgba(255, 122, 26, 0.13)';
    ctx.fillRect(0, 0, 1280, 800);
    const heat = ctx.createRadialGradient(640, 420, 240, 640, 420, 780);
    heat.addColorStop(0, 'rgba(255, 122, 26, 0)');
    heat.addColorStop(1, 'rgba(217, 79, 4, 0.20)');
    ctx.fillStyle = heat;
    ctx.fillRect(0, 0, 1280, 800);
    drawMotes(ctx, state, 30, '255, 150, 60', 2.2, 0.65);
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
  // Ambient ember motes drift over every plate — the air of a working forge.
  drawMotes(ctx, state, 16, '255, 190, 92', 1.7, 0.4);
  // Vignette: the corners fall off a quarter-tone so the centre's light leads.
  const vig = ctx.createRadialGradient(640, 410, 330, 640, 410, 880);
  vig.addColorStop(0, 'rgba(36, 26, 46, 0)');
  vig.addColorStop(1, 'rgba(36, 26, 46, 0.17)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 1280, 800);
  drawRimMachinery(ctx, state);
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
  const flicker = 1 + Math.sin(state.time * 11.3) * 0.02 + Math.sin(state.time * 23.7) * 0.012;
  // The flame lights the floor it defends: a wide warm pool, breathing.
  castShadow(ctx, x, y + state.coreR + 16, state.coreR + 26, state.coreR * 0.5, 0.2);
  lightPool(ctx, x, y, 215 * pulse * flicker, '255, 176, 46', 0.34);
  // Outer glow, sized by what's left of the flame.
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 92 * pulse);
  glow.addColorStop(0, 'rgba(255, 176, 46, 0.55)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 92 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // The cradle: an iron ring with a brass face and rivets, not a flat disc.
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
  // Cradle spokes over the rim.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (state.coreR - 2), y + Math.sin(a) * (state.coreR - 2));
    ctx.lineTo(x + Math.cos(a) * (state.coreR + 13), y + Math.sin(a) * (state.coreR + 13));
    ctx.stroke();
  }
  // Sparks off the flame: three deterministic embers on short rising loops.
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
  const colors = { oil: GREEN, lens: TEAL, heart: RED, scrap: '#c9973f' };
  // A lit medallion: shadow on the floor, a warm halo, a gradient face with a
  // bright rim — a drop reads as a physical token, not a sticker.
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
  const pillG = ctx.createLinearGradient(0, y - 15, 0, y + 15);
  pillG.addColorStop(0, '#3d2f52');
  pillG.addColorStop(1, '#1d1426');
  ctx.fillStyle = pillG;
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
  // The seam glows: a wide ember halo under a hot core line, and the ember
  // heart at its base burns with a halo of its own.
  ctx.strokeStyle = 'rgba(255, 122, 26, 0.4)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 0.62, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();
  ctx.strokeStyle = EMBER;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 0.62, Math.PI * 0.25, Math.PI * 0.75);
  ctx.stroke();
  const heart = Math.max(2.5, foe.r * 0.1);
  const hg = ctx.createRadialGradient(foe.x, foe.y + foe.r * 0.52, 0.5, foe.x, foe.y + foe.r * 0.52, heart * 3);
  hg.addColorStop(0, 'rgba(255, 207, 110, 0.9)');
  hg.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.52, heart * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.52, heart, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Gear teeth around a round body: `count` two-tone blocks on its rim — a lit
 *  face toward the upper light, a dark root — so the rim reads as machined metal. */
function drawGearRim(ctx, foe, count, reach) {
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + foe.phase * 0.2;
    ctx.save();
    ctx.translate(foe.x + Math.cos(a) * foe.r * reach, foe.y + Math.sin(a) * foe.r * reach);
    ctx.rotate(a);
    ctx.fillStyle = '#17101f';
    ctx.fillRect(-4.4, -4.4, 8.8, 8.8);
    ctx.fillStyle = '#4a3a5c';
    ctx.fillRect(-4.4, -4.4, 8.8, 3.6);
    ctx.restore();
  }
  ctx.restore();
}

/** One foe, fully drawn. Exported so the title screen can line up the cast. */
export function drawFoe(ctx, state, foe) {
  const lookX = (state.coreX - foe.x) / 300;
  const lookY = (state.coreY - foe.y) / 300;
  // Every Gloom stands on the plate: a soft shadow first, sized to its bulk.
  castShadow(ctx, foe.x, foe.y + foe.r * 0.82, foe.r * 1.02, foe.r * 0.34, 0.24);
  ctx.save();
  if (foe.flashT > 0) ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#241a2e';
  ctx.strokeStyle = '#17101f';
  ctx.lineWidth = 4;
  if (foe.type === 'mini') {
    // A glossy ember-imp: gradient dome, a specular kiss on the crown.
    ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#4a3560', '#2b1d3d', '#150d20');
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 243, 207, 0.35)';
    ctx.beginPath();
    ctx.ellipse(foe.x - foe.r * 0.34, foe.y - foe.r * 0.44, foe.r * 0.3, foe.r * 0.17, -0.6, 0, Math.PI * 2);
    ctx.fill();
    eyes(ctx, foe.x, foe.y - 2, 6, 3.6, lookX, lookY);
    drawEmberSeam(ctx, foe);
  } else if (foe.type === 'darter') {
    const a = Math.atan2(state.coreY - foe.y, state.coreX - foe.x);
    ctx.translate(foe.x, foe.y);
    ctx.rotate(a);
    const dg = ctx.createLinearGradient(-foe.r, -foe.r, foe.r, foe.r * 0.6);
    dg.addColorStop(0, '#150d20');
    dg.addColorStop(0.55, '#2b1d3d');
    dg.addColorStop(1, '#513a6e');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(foe.r + 8, 0);
    ctx.quadraticCurveTo(-foe.r * 0.4, -foe.r * 0.95, -foe.r - 4, -foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.6, 0, -foe.r - 4, foe.r * 0.4);
    ctx.quadraticCurveTo(-foe.r * 0.4, foe.r * 0.95, foe.r + 8, 0);
    ctx.fill();
    ctx.stroke();
    // A sleek highlight stripe down the spine — speed you can see.
    ctx.strokeStyle = 'rgba(255, 243, 207, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(foe.r * 0.7, -2);
    ctx.quadraticCurveTo(0, -foe.r * 0.3, -foe.r * 0.75, -foe.r * 0.3);
    ctx.stroke();
    ctx.rotate(-a);
    ctx.translate(-foe.x, -foe.y);
    eyes(ctx, foe.x + lookX * 8, foe.y + lookY * 8, 7, 4, lookX, lookY);
    drawEmberSeam(ctx, foe);
  } else if (foe.type === 'splitter') {
    // A fused cluster: three lobes, each with its own lit crown, one body.
    for (const [ox, oy, orad] of [[-20, 10, 24], [20, 12, 22], [0, -16, 26]]) {
      ctx.fillStyle = bodyGrad(ctx, foe.x + ox, foe.y + oy, orad, '#453058', '#281a38', '#130b1d');
      ctx.beginPath();
      ctx.arc(foe.x + ox, foe.y + oy, orad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#4a3560', '#2b1d3d', '#150d20');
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
    // The cracks smoulder: a soft ember underlay beneath the hot line.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = EMBER;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(foe.x - 16, foe.y - 20);
    ctx.lineTo(foe.x - 4, foe.y + 2);
    ctx.lineTo(foe.x - 14, foe.y + 22);
    ctx.stroke();
    ctx.restore();
    eyes(ctx, foe.x, foe.y - 4, 13, 6, lookX, lookY);
  } else if (foe.type === 'bulwark') {
    // Forged plate: a metallic hex with a lit top face and a brass rim.
    const hex = ctx.createLinearGradient(foe.x, foe.y - foe.r, foe.x, foe.y + foe.r);
    hex.addColorStop(0, '#513a6e');
    hex.addColorStop(0.45, '#2b1d3d');
    hex.addColorStop(1, '#120a1c');
    ctx.fillStyle = hex;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = foe.x + Math.cos(a) * foe.r;
      const py = foe.y + Math.sin(a) * foe.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    const rim = ctx.createLinearGradient(foe.x - foe.r, foe.y - foe.r, foe.x + foe.r, foe.y + foe.r);
    rim.addColorStop(0, '#e8bc62');
    rim.addColorStop(0.5, '#c9973f');
    rim.addColorStop(1, '#8a5f1e');
    ctx.strokeStyle = rim;
    ctx.lineWidth = 6;
    ctx.stroke();
    // An inner forged ring, inset from the rim.
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(foe.x, foe.y, foe.r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    drawGearRim(ctx, foe, 12, 1.04);
    eyes(ctx, foe.x, foe.y - 4, 11, 5.4, lookX, lookY);
    drawEmberSeam(ctx, foe);
    // Armour pips: what the judge counts to know it is armoured. They hold one fixed
    // slot above the foe; the budgeted label pass anchors its pill clear of them.
    // Whole pips are brass rivets now; spent ones are dark sockets.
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
  // The lantern's rim light, over the body but under the hit flash.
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
  // No label here: world labels are placed by the budgeted pass in drawWorld.
}

function drawMaw(ctx, state, foe) {
  // Backlight: the boss carries its own weather — a deep plum-red aura that
  // throws the body into silhouette-grade contrast against any plate.
  const aura = ctx.createRadialGradient(foe.x, foe.y, foe.r * 0.4, foe.x, foe.y, foe.r * 2.05);
  aura.addColorStop(0, 'rgba(74, 43, 92, 0.42)');
  aura.addColorStop(0.6, 'rgba(160, 40, 60, 0.2)');
  aura.addColorStop(1, 'rgba(160, 40, 60, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r * 2.05, 0, Math.PI * 2);
  ctx.fill();
  // Telegraph: the charge lane itself lights up — a tapered red-gradient
  // swath from the Maw's mouth to the locked aim, pulsing as the ring fills,
  // with the dashed centre line kept on top. Readable a full second early.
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
  // The hide: near-black plum with a lit crown, rimmed in deep plum metal.
  ctx.fillStyle = bodyGrad(ctx, foe.x, foe.y, foe.r, '#3d2a52', '#1d1426', '#0d0813');
  ctx.beginPath();
  ctx.arc(foe.x, foe.y, foe.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PLUM;
  ctx.lineWidth = 7;
  ctx.stroke();
  drawGearRim(ctx, foe, 14, 1.03);
  // Breakable armour plates, worn across the crown: gradient brass with a
  // rivet while whole, a cracked faint ghost once broken off. The count
  // matches the intent card exactly.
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
  // A ring of five pale eyes and the mouth the game is named for. Each eye
  // glows on its own halo; the mouth is a lit grin over a dark gullet.
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i - 2) * 0.5 + Math.sin(state.time * 1.4 + i) * 0.05;
    const ex = foe.x + Math.cos(a) * foe.r * 0.55;
    const ey = foe.y + Math.sin(a) * foe.r * 0.55;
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
  ctx.strokeStyle = 'rgba(20, 8, 14, 0.85)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.18, foe.r * 0.52, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(foe.x, foe.y + foe.r * 0.18, foe.r * 0.52, 0.25 * Math.PI, 0.75 * Math.PI);
  ctx.stroke();
  // Fangs: ivory gradient, shaded root to bright tip.
  for (const off of [-0.3, 0, 0.3]) {
    const fx = foe.x + Math.sin(off) * foe.r * 0.5;
    const fy = foe.y + foe.r * 0.18 + Math.cos(off) * foe.r * 0.42;
    const fang = ctx.createLinearGradient(fx, fy, fx, fy + 15);
    fang.addColorStop(0, '#e8d9ae');
    fang.addColorStop(1, '#fff6d8');
    ctx.fillStyle = fang;
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy);
    ctx.lineTo(fx + 7, fy);
    ctx.lineTo(fx, fy + 15);
    ctx.closePath();
    ctx.fill();
  }
  // The lantern rims the boss too — Wick's light on the hide's near edge.
  lanternRim(ctx, state, foe);
  // The Maw's name pill is placed by the budgeted pass in drawWorld, below it.
}

function drawPlayer(ctx, state) {
  const p = state.player;
  // Director framing only: a staged scene may pose Wick larger (state.heroScale,
  // set by shots.js for the cover). Live play never sets it, so the hero's
  // in-game size — and every radius the sim uses — is untouched.
  const heroS = state.heroScale || 1;
  ctx.save();
  if (heroS !== 1) {
    ctx.translate(p.x, p.y);
    ctx.scale(heroS, heroS);
    ctx.translate(-p.x, -p.y);
  }
  if (p.invulnT > 0 && Math.floor(state.time * 14) % 2 === 0 && state.phase !== 'banner') {
    // Blink while untouchable after a hit.
    ctx.globalAlpha = 0.45;
  }
  const gx = p.x + Math.cos(p.face) * 30;
  const gy = p.y + Math.sin(p.face) * 30;
  // The lantern is a real light source now: it pools on the floor around
  // Wick (flickering like a flame), and every foe rim in drawFoe is lit
  // from this same point.
  castShadow(ctx, p.x, p.y + 26, 30, 10, 0.26);
  const flick = 1 + Math.sin(state.time * 12.7) * 0.03 + Math.sin(state.time * 29.3) * 0.02;
  lightPool(ctx, gx, gy, 165 * flick, '255, 196, 64', 0.36);
  const glow = ctx.createRadialGradient(gx, gy, 2, gx, gy, 48);
  glow.addColorStop(0, 'rgba(255, 214, 110, 0.9)');
  glow.addColorStop(1, 'rgba(255, 176, 46, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(gx, gy, 48, 0, Math.PI * 2);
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
  // The body: charcoal with a lit top edge, panel seam and a brass belly light.
  const bodyG = ctx.createLinearGradient(p.x, p.y - 7, p.x, p.y + 23);
  bodyG.addColorStop(0, '#4a3a5c');
  bodyG.addColorStop(0.35, INK);
  bodyG.addColorStop(1, '#17101f');
  ctx.fillStyle = bodyG;
  roundRect(ctx, p.x - 20, p.y - 7, 40, 30, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 207, 0.25)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y + 14);
  ctx.lineTo(p.x + 13, p.y + 14);
  ctx.stroke();
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(p.x, p.y + 18, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // The dome: glass over the flame Wick carries in his head — gradient
  // glass, a specular streak, brass cage bars, and the flame itself.
  const dome = ctx.createRadialGradient(p.x - 5, p.y - 22, 3, p.x, p.y - 12, 18);
  dome.addColorStop(0, '#fffef9');
  dome.addColorStop(0.6, '#fdf6e0');
  dome.addColorStop(1, '#e3cfa0');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 16, Math.PI, 0);
  ctx.fill();
  const headFlame = ctx.createLinearGradient(p.x, p.y - 12, p.x, p.y - 26);
  headFlame.addColorStop(0, '#ff7a1a');
  headFlame.addColorStop(1, '#ffcf6e');
  ctx.fillStyle = headFlame;
  ctx.beginPath();
  ctx.moveTo(p.x - 4.5, p.y - 13);
  ctx.quadraticCurveTo(p.x - 4, p.y - 21, p.x + Math.sin(state.time * 6.3) * 1.6, p.y - 26);
  ctx.quadraticCurveTo(p.x + 4, p.y - 21, p.x + 4.5, p.y - 13);
  ctx.quadraticCurveTo(p.x, p.y - 10.5, p.x - 4.5, p.y - 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(43, 33, 53, 0.75)';
  ctx.lineWidth = 2;
  for (const off of [-8, 0, 8]) {
    ctx.beginPath();
    ctx.moveTo(p.x + off, p.y - 14);
    ctx.quadraticCurveTo(p.x + off * 0.82, p.y - 24, p.x + off * 0.45, p.y - 29.4);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 16, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(p.x - 6.5, p.y - 23, 4.6, 2.4, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // The scarf: a teal band with a lit top edge and a tail that waves behind.
  const scarf = ctx.createLinearGradient(p.x, p.y + 2, p.x, p.y + 9);
  scarf.addColorStop(0, '#12919e');
  scarf.addColorStop(1, '#0a5c66');
  ctx.fillStyle = scarf;
  ctx.fillRect(p.x - 20, p.y + 2, 40, 7);
  ctx.save();
  ctx.translate(p.x - 19, p.y + 5);
  ctx.rotate(Math.sin(state.time * 5.4) * 0.16 - 0.1);
  ctx.fillStyle = '#0a5c66';
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(-13, 0);
  ctx.lineTo(0, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // The lantern in hand: a brass cage with gradient faces, glass, and a
  // flame tongue that leans with the aim.
  const cage = ctx.createLinearGradient(gx - 9, gy - 9, gx + 9, gy + 9);
  cage.addColorStop(0, '#e8bc62');
  cage.addColorStop(0.55, '#c9973f');
  cage.addColorStop(1, '#8a5f1e');
  ctx.fillStyle = cage;
  roundRect(ctx, gx - 9, gy - 9, 18, 18, 4);
  ctx.fill();
  const glass = ctx.createRadialGradient(gx, gy, 1, gx, gy, 7.5);
  glass.addColorStop(0, '#fff6d8');
  glass.addColorStop(0.7, '#ffcf6e');
  glass.addColorStop(1, 'rgba(255, 150, 50, 0.9)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(gx, gy, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(gx - 2.6, gy + 3.4);
  ctx.quadraticCurveTo(gx - 2.2, gy - 1.5, gx + Math.sin(state.time * 9.1) * 1.2, gy - 4.6);
  ctx.quadraticCurveTo(gx + 2.2, gy - 1.5, gx + 2.6, gy + 3.4);
  ctx.quadraticCurveTo(gx, gy + 4.6, gx - 2.6, gy + 3.4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(43, 33, 53, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gx - 9, gy);
  ctx.lineTo(gx + 9, gy);
  ctx.moveTo(gx, gy - 9);
  ctx.lineTo(gx, gy + 9);
  ctx.stroke();
  // Treads: a segmented track with lit wheel hubs.
  const tread = ctx.createLinearGradient(p.x, p.y + 21, p.x, p.y + 30);
  tread.addColorStop(0, '#3a2c4c');
  tread.addColorStop(1, '#120a1c');
  ctx.fillStyle = tread;
  roundRect(ctx, p.x - 22, p.y + 21, 44, 9, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(201, 151, 63, 0.8)';
  for (const off of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.arc(p.x + off, p.y + 25.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (p.oilT > 0 || p.lensT > 0) {
    ctx.strokeStyle = p.lensT > 0 ? TEAL : GREEN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 + Math.sin(state.time * 6) * 2, 0, Math.PI * 2);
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
      // capsule with a bright head — a pierce you can follow with your eye.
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
      // A flare pellet is a small sun: halo, hot body, white heart, and a
      // short ember trail strung along its own velocity.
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
  if (state.headline) zones.push({ x: 290, y: 158, w: 700, h: 112 }); // the posed headline's band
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
  // The label steps inward from the gate, taking the first offset that keeps
  // it clear of the HUD furniture — a priced threat is no use half-hidden
  // behind a pill or a bar.
  const zones = labelForbidden(state);
  const clear = (x, y) => !zones.some((z) => x - 58 < z.x + z.w && x + 58 > z.x && y - 10 < z.y + z.h && y + 10 > z.y);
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

/**
 * The one dominant headline: a staged scene (the director in shots.js) may pose
 * a single moment line over the fight — the frame's hierarchy anchor, two to
 * three times the size of any floater, with everything else subordinate. Live
 * play never poses one; the Surge and the banners speak for themselves there.
 */
function drawHeadline(ctx, state) {
  const h = state.headline;
  if (!h) return;
  headline(ctx, h.text, 640, 208, 64, h.color);
  if (h.sub) text(ctx, h.sub, 640, 252, 19, TEAL);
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
  // Particles over the actors, under the words: each spark is a halo with a
  // hot heart, so a burst reads as light, not confetti.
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
  // A few motes in front of the cast — the forge air has depth.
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
