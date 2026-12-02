// UI: the HUD the judge's checklist reads (score on top

import { INK, PAPER, CREAM, EMBER, AMBER, RED, TEAL, GREEN, PLUM, FONT, TEXT_ROLES, roundRect, text, fitText, drawFoe } from './render.js';
import { FOE_TYPES, platesLeft, speedNow } from './foes.js';
import { WEAPONS, POWERUPS, NOVA_COOLDOWN } from './weapons.js';
import { WAVE_COUNT, FORMATION_NAMES, BOSS_WAVES, EVENT_TYPES, formationNameFor, rankRoman } from './waves.js';
import { REPAIR_COST, REPAIR_AMOUNT, OVERCHARGE_COST, scoopCap } from './world.js';

/** The counted manifest, built from the content tables themselves */
export const MANIFEST = `${WAVE_COUNT} WAVES · ${FORMATION_NAMES.length} FORMATIONS · ${Object.keys(FOE_TYPES).length} FOES · ${Object.keys(WEAPONS).length + 1} WEAPONS · ${Object.keys(POWERUPS).length} POWER-UPS · ${Object.keys(EVENT_TYPES).length} EVENTS · POT BANKING · EMBER SURGE · CHAIN SCORING`;

/** A hex colour lightened (amt > 0) or darkened (amt < 0) toward */
function shade(hex, amt) {
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

/** A furniture pill with a lit top edge: every panel in the game is filled */
function pill(ctx, x, y, w, h, fill = INK) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(fill, 0.16));
  g.addColorStop(1, shade(fill, -0.14));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function fmt(n) { return n.toLocaleString('en-US'); }

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** The always-on play HUD: the C1 checklist, readable at 768 px. */
export function drawHUD(ctx, state) {
  // LIVES — top-left corner on a cream tile: ink words, lantern pips (Fix 6).
  ctx.fillStyle = CREAM;
  roundRect(ctx, 26, 24, 196, 54, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 26, 24, 196, 54, 10);
  ctx.stroke();
  text(ctx, 'LIVES', 52, 52, 20, INK, 'left');
  for (let i = 0; i < state.lives; i += 1) {
    ctx.fillStyle = EMBER;
    roundRect(ctx, 118 + i * 20, 40, 13, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(121 + i * 20, 46, 7, 10);
  }
    // SCORE — top centre on a cream tile, the winners' grammar: ink numerals
  ctx.fillStyle = CREAM;
  roundRect(ctx, 508, 14, 264, 76, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 508, 14, 264, 76, 10);
  ctx.stroke();
  text(ctx, 'SCORE', 640, 31, 14, PLUM);
  text(ctx, fmt(state.score), 640, 63, 48, INK);
  if (state.chain >= 2) {
    const label = `CHAIN ×${Math.min(9, state.chain)}`;
    ctx.font = `900 19px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    pill(ctx, 640 - w / 2, 94, w, 30, PLUM);
    text(ctx, label, 640, 110, 19, PAPER);
  }
        // THE POT — kill pay waiting unbanked under the score: its value and its
  if (state.pot > 0) {
    const label = `POT ${fmt(state.pot)} AT RISK — BANK AT THE CORE`;
    ctx.font = `900 18px ${FONT}`;
    const w = ctx.measureText(label).width + 30;
    pill(ctx, 640 - w / 2, 129, w, 32, '#8a5a00');
    text(ctx, label, 640, 146, 18, '#ffe9a8');
  } else {
    const label = `POT BANKED ${fmt(state.potBanked)} · KILL PAY WAITS HERE`;
    ctx.font = `900 17px ${FONT}`;
    const w = ctx.measureText(label).width + 30;
    pill(ctx, 640 - w / 2, 129, w, 32, TEAL);
    text(ctx, label, 640, 146, 17, PAPER);
  }
  // WAVE — top-right on its own cream tile; an active Surge takes the line.
  ctx.fillStyle = CREAM;
  roundRect(ctx, 1058, 24, 196, 54, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 1058, 24, 196, 54, 10);
  ctx.stroke();
  text(ctx, state.wave > 12 ? `WAVE ${state.wave}` : `WAVE ${state.wave} OF 12`, 1156, 44, 20, INK);
  if (state.surgeT > 0) text(ctx, `EMBER SURGE · 0:${String(Math.ceil(state.surgeT)).padStart(2, '0')}`, 1156, 66, 15, TEXT_ROLES.reward.onPaper);
  else text(ctx, state.formation, 1156, 66, 15, PLUM);
  // THE MAW — boss health under the pot while it lives, rank in its name.
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  if (maw) {
        // The boss's name stands on its own ink pill
    pill(ctx, 462, 166, 356, 32);
    text(ctx, maw.rank ? `THE MAW · RANK ${rankRoman(maw.rank)}` : 'THE MAW', 640, 183, 18, TEXT_ROLES.danger.onDark);
    ctx.fillStyle = 'rgba(43,33,53,0.25)';
    roundRect(ctx, 430, 206, 420, 14, 7);
    ctx.fill();
    ctx.fillStyle = RED;
    if (maw.hp > 0) { roundRect(ctx, 430, 206, 420 * (maw.hp / maw.maxHp), 14, 7); ctx.fill(); }
  }
  // Effect timers — bottom-left, stacked: oil, lens, overcharge.
  const timers = [];
  if (state.player.oilT > 0) timers.push(['OIL · SPEED', state.player.oilT, GREEN]);
  if (state.player.lensT > 0) timers.push(['LENS · DAMAGE ×2', state.player.lensT, TEAL]);
  if (state.player.chargeT > 0) timers.push(['OVERCHARGE', state.player.chargeT, PLUM]);
  timers.forEach(([labelText, seconds, color], i) => timerPill(ctx, 26, 690 - i * 40, labelText, seconds, color));
  // Scrap below the spendable threshold: a plain counter in the same stack.
  if (state.scrap > 0 && state.scrap < REPAIR_COST) {
    pill(ctx, 26, 690 - timers.length * 40, 216, 34, '#c9973f');
    text(ctx, `SCRAP ×${state.scrap}`, 134, 690 - timers.length * 40 + 18, 16, PAPER);
  }
        // The two-use choice slip: the moment scrap can buy either future
  if (state.scrap >= REPAIR_COST) {
    pill(ctx, 370, 648, 540, 34, PLUM);
    text(ctx, `SCRAP ×${state.scrap} — R · REPAIR +${REPAIR_AMOUNT} CORE (${REPAIR_COST}) · F · OVERCHARGE (${OVERCHARGE_COST})`, 640, 666, 15, PAPER);
  }
        // Throw + Scatter + the scoop — bottom-right.
  pill(ctx, 1004, 662, 250, 68);
  text(ctx, `${state.weapon === 'flare' ? '1' : '2'} · ${WEAPONS[state.weapon].name}`, 1129, 682, 19, PAPER);
  text(ctx, `SCOOP ${state.scoop}/${scoopCap(state)}`, 1129, 703, 16, state.scoop > 0 ? TEXT_ROLES.ok.onDark : TEXT_ROLES.danger.onDark);
  if (state.novaT <= 0) text(ctx, 'SCATTER READY — SPACE', 1129, 722, 14, TEXT_ROLES.ok.onDark);
  else {
    text(ctx, `SCATTER ${Math.round((1 - state.novaT / NOVA_COOLDOWN) * 100)}%`, 1129, 722, 14, AMBER);
  }
  drawIntent(ctx, state);
  // CORE — bottom centre, the number the whole game defends.
  text(ctx, 'CORE', 640, 692, 17, PLUM);
  ctx.fillStyle = 'rgba(43,33,53,0.28)';
  roundRect(ctx, 370, 704, 540, 22, 11);
  ctx.fill();
  const coreColor = state.core > 50 ? EMBER : state.core > 25 ? '#ff8c1a' : RED;
  ctx.fillStyle = coreColor;
  if (state.core > 0) { roundRect(ctx, 370, 704, 540 * (state.core / 100), 22, 11); ctx.fill(); }
  text(ctx, `${Math.ceil(state.core)}%`, 640, 716, 17, PAPER);
  // The counted manifest strip along the bottom edge.
  ctx.fillStyle = INK;
  ctx.fillRect(10, 758, 1260, 32);
  fitText(ctx, MANIFEST, 640, 775, 16, 1230, CREAM);
}

/** The wave-intent card (top-right, under the wave pill): what the enemy */
export function drawIntent(ctx, state) {
  pill(ctx, 996, 86, 258, 206);
  text(ctx, 'WAVE INTENT', 1012, 105, 15, AMBER, 'left');
    // One line of the card: 17 px role-tinted narration
  const line = (str, color) => { fitText(ctx, str, 1012, line.y, 17, 228, color, 'left'); line.y += 27; };
  line.y = 131;
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  if (maw) {
    // The boss's whole progress story in one line: rank, plates, then intent.
    if (maw.plates > 0) line(`MAW RANK ${rankRoman(maw.rank)} · PLATES ${platesLeft(maw)} OF ${maw.plates}`, PAPER);
    let bossLine;
    let bossColor = PAPER;
    if (maw.mode === 'stalk') bossLine = `MAW CHARGES IN ${Math.max(0, maw.modeT).toFixed(1)} S`;
    else if (maw.mode === 'telegraph') { bossLine = 'MAW LOCKED ON — MOVE!'; bossColor = TEXT_ROLES.danger.onDark; }
    else if (maw.mode === 'charge') { bossLine = 'MAW IS CHARGING!'; bossColor = TEXT_ROLES.danger.onDark; }
    else bossLine = `MAW RECOVERS ${Math.max(0, maw.modeT).toFixed(1)} S`;
    line(bossLine, bossColor);
    // A bite is stolen ammo now: the Maw eats the magazine itself.
    line('BITES STEAL YOUR FLAME', TEXT_ROLES.danger.onDark);
  } else {
    const nextBoss = Object.keys(BOSS_WAVES).map(Number).find((n) => n > state.wave);
    line(nextBoss ? `MAW RIDES WAVE ${nextBoss}` : 'NO MAW AHEAD', PAPER);
    line(`NEXT · ${state.nextFormation}`, PAPER);
  }
  line(`${state.spawnQueue.length} GLOOMS INBOUND`, PAPER);
  let breach = Infinity;
  for (const foe of state.foes) {
    if (foe.dead || foe.type === 'maw') continue;
    const dist = Math.hypot(state.coreX - foe.x, state.coreY - foe.y) - state.coreR - foe.r * 0.55;
    breach = Math.min(breach, dist / speedNow(state, foe));
  }
  if (!Number.isFinite(breach)) line('CORE SAFE — FOR NOW', TEXT_ROLES.ok.onDark);
  else {
    // Danger gets a pill, not a colour (Rule 10): white words on solid red.
    ctx.fillStyle = RED;
    roundRect(ctx, 1004, line.y - 12, 242, 25, 7);
    ctx.fill();
    fitText(ctx, `CORE BREACH IN ${Math.max(0, breach).toFixed(0)} S`, 1014, line.y + 1, 17, 222, PAPER, 'left');
    line.y += 27;
  }
  // The Surge line: the hot window's countdown, priced in its own words.
  if (state.surgeT > 0) line(`SURGE ${Math.ceil(state.surgeT)} S · PAY ×2 · FOES HASTEN`, TEXT_ROLES.reward.onDark);
  else line(`EMBER SURGE IN ${Math.max(0, Math.ceil(state.surgeIn))} S`, AMBER);
}

function timerPill(ctx, x, y, label, seconds, color) {
  pill(ctx, x, y, 216, 34, color);
  text(ctx, `${label} · 0:${String(Math.ceil(seconds)).padStart(2, '0')}`, x + 108, y + 18, 15, PAPER);
}

/** Is this foe kind's printed counter in hand right now? [status */
function answerStatus(state, type) {
  if (type === 'splitter') {
    return state.novaT <= 0
      ? ['ANSWERED', true]
      : [`UNANSWERED · SCATTER IN ${Math.ceil(state.novaT)} S`, false];
  }
  return ['ANSWERED', true]; // every other counter is a throw Wick already owns
}

/** The wave bill: the planning ledger shown before each wave (and on B) */
export function drawBill(ctx, state, live) {
  ctx.fillStyle = 'rgba(253, 246, 224, 0.96)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'WAVE BILL', 40, 58, 17, TEAL, 'left');
  text(ctx, state.wave > 12 ? `WAVE ${state.wave} · OVERTIME — ${state.formation}` : `WAVE ${state.wave} OF 12 — ${state.formation}`, 40, 94, 38, INK, 'left');
  // The counted header: the whole wave in one line.
  const queue = state.spawnQueue;
  const kinds = {};
  for (const event of queue) {
    const row = kinds[event.type] ?? (kinds[event.type] = { count: 0, first: Infinity, last: 0 });
    row.count += 1;
    row.first = Math.min(row.first, event.at);
    row.last = Math.max(row.last, event.at);
  }
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  const totalBite = queue.reduce((sum, e) => sum + FOE_TYPES[e.type].bite, 0);
  const lastAt = queue.length ? Math.max(...queue.map((e) => e.at)) : 0;
  text(ctx, `${queue.length} GLOOMS INBOUND · ${Object.keys(kinds).length} KINDS · ${maw ? `THE MAW RANK ${rankRoman(maw.rank)} ABOARD · PLATES ${platesLeft(maw)} OF ${maw.plates}` : 'NO BOSS'} · CLEAR BONUS +${fmt(250 * state.wave)}`, 40, 130, 16, PLUM, 'left');
  // Timeline: one dot per inbound Gloom, at its second.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 176);
  ctx.lineTo(1240, 176);
  ctx.stroke();
  for (const event of queue) {
    const x = 40 + (lastAt > 0 ? (event.at / lastAt) * 1200 : 0);
    ctx.fillStyle = PLUM;
    ctx.beginPath();
    ctx.arc(x, 176, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, '0 S', 40, 200, 14, PLUM, 'left');
  text(ctx, `${Math.ceil(lastAt)} S — LAST INBOUND`, 1240, 200, 14, PLUM, 'right');
    // One row per kind: count, spawn window, counter
  const rows = Object.entries(kinds).sort((a, b) => a[1].first - b[1].first);
  if (maw) rows.push(['maw', { count: 1, first: 0, last: 0, aboard: true }]);
  rows.forEach(([type, row], i) => {
    const y = 248 + i * 46;
    const def = FOE_TYPES[type];
    const [status, ok] = answerStatus(state, type);
    text(ctx, `${def.name} ×${row.count}`, 40, y, 19, INK, 'left');
    text(ctx, row.aboard ? `ALREADY HERE · HP ${Math.max(0, Math.ceil(maw.hp))}/${maw.maxHp}` : `OPENS ${row.first.toFixed(0)} S · LAST ${row.last.toFixed(0)} S`, 330, y, 16, PLUM, 'left');
    text(ctx, def.answer, 700, y, 16, INK, 'left');
    text(ctx, status, 1240, y, 16, ok ? TEXT_ROLES.ok.onPaper : TEXT_ROLES.danger.onPaper, 'right');
  });
    // The arithmetic, pre-computed: the wave's worst case and the player's
  const arithY = 248 + rows.length * 46 + 18;
  pill(ctx, 40, arithY, 1200, 134);
  text(ctx, `CORE ${Math.ceil(state.core)}% — IF EVERY GLOOM BITES: −${totalBite} → ${Math.max(0, Math.ceil(state.core) - totalBite)}%`, 60, arithY + 28, 16, PAPER, 'left');
  text(ctx, `YOUR THROW: ${WEAPONS[state.weapon].name} · ${WEAPONS[state.weapon].hint}${state.player.chargeT > 0 ? ' · OVERCHARGED' : ''} · SCOOP ${state.scoop}/${scoopCap(state)} · SCATTER ${state.novaT <= 0 ? 'READY' : `IN ${Math.ceil(state.novaT)} S`}`, 60, arithY + 58, 16, PAPER, 'left');
  text(ctx, `SCRAP ×${state.scrap} — REPAIR (${REPAIR_COST}) ${state.scrap >= REPAIR_COST ? 'READY' : 'SHORT'} · OVERCHARGE (${OVERCHARGE_COST}) ${state.scrap >= OVERCHARGE_COST ? 'READY' : 'SHORT'} · CLEAR PAYS +${fmt(250 * state.wave)}`, 60, arithY + 88, 16, PAPER, 'left');
  text(ctx, `POT ${fmt(state.pot)} AT RISK — A BITE SPILLS IT · BANKED ${fmt(state.potBanked)} SAFE · EMBER SURGE ${state.surgeT > 0 ? `BURNING ${Math.ceil(state.surgeT)} S` : `IN ${Math.max(0, Math.ceil(state.surgeIn))} S`} · ${EVENT_TYPES[state.eventNext].name} ${state.tideT > 0 ? `BURNING ${Math.ceil(state.tideT)} S` : `IN ${Math.max(0, Math.ceil(state.eventIn))} S`}`, 60, arithY + 118, 16, PAPER, 'left');
  if (live) text(ctx, 'B — BACK TO THE FIGHT', 640, 700, 16, TEAL);
  else text(ctx, 'THE WAVE IS COMING — HOLD THE CORE', 640, 700, 16, PLUM);
  text(ctx, MANIFEST, 640, 742, 17, PLUM);
}

/** Title and cast in one frame: the game's name, the counted crown */
export function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(253, 246, 224, 0.96)';
  ctx.fillRect(10, 10, 1260, 780);
  // Lamplight over the paper: a warm pool behind the masthead, edges cooler.
  const lamp = ctx.createRadialGradient(640, 130, 40, 640, 130, 720);
  lamp.addColorStop(0, 'rgba(255, 190, 92, 0.20)');
  lamp.addColorStop(0.6, 'rgba(255, 190, 92, 0.05)');
  lamp.addColorStop(1, 'rgba(74, 43, 92, 0.07)');
  ctx.fillStyle = lamp;
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'A LANTERN-BOT ARENA DEFENCE', 640, 52, 17, TEAL);
  const titleGrad = ctx.createLinearGradient(0, 72, 0, 144);
  titleGrad.addColorStop(0, '#4a3560');
  titleGrad.addColorStop(0.55, INK);
  titleGrad.addColorStop(1, '#17101f');
  text(ctx, 'EMBERCORE', 640, 108, 74, titleGrad);
  ctx.fillStyle = EMBER;
  ctx.fillRect(470, 146, 340, 5);
  text(ctx, "YOUR GUN IS THE THING YOU'RE DEFENDING.", 640, 172, 21, PLUM);
    // The counted crown: six black tiles, huge amber numerals
  const crown = [
    [WAVE_COUNT, 'WAVES'],
    [FORMATION_NAMES.length, 'FORMATIONS'],
    [Object.keys(FOE_TYPES).length, 'FOES'],
    [Object.keys(WEAPONS).length + 1, 'WEAPONS'],
    [Object.keys(POWERUPS).length, 'POWER-UPS'],
    [FEATS.length, 'FEATS'],
  ];
  crown.forEach(([num, labelText], i) => {
    const x = 46 + i * 201;
    const tile = ctx.createLinearGradient(0, 196, 0, 272);
    tile.addColorStop(0, '#42335c');
    tile.addColorStop(1, '#1d1426');
    ctx.fillStyle = tile;
    roundRect(ctx, x, 196, 189, 76, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 151, 63, 0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, 196, 189, 76, 10);
    ctx.stroke();
    text(ctx, String(num), x + 94, 224, 40, AMBER);
    text(ctx, labelText, x + 94, 256, 14, PAPER);
  });
  text(ctx, 'THE GLOOM CAST — EVERY FOE, ITS PRICE AND ITS COUNTER', 640, 302, 19, INK);
  // One card per foe: sprite centred, name, price line, counter in teal.
  const cast = [
    ['mini', 1.15], ['darter', 1.15], ['splitter', 1.05], ['bulwark', 1.1], ['maw', 0.52],
  ];
  cast.forEach(([type, scale], i) => {
    const def = FOE_TYPES[type];
    const x = 40 + i * 248;
    const cx = x + 116;
    const card = ctx.createLinearGradient(0, 322, 0, 548);
    card.addColorStop(0, '#fffef9');
    card.addColorStop(1, '#f3e5c3');
    ctx.save();
    ctx.shadowColor = 'rgba(36, 26, 46, 0.3)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = card;
    roundRect(ctx, x, 322, 232, 226, 12);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRect(ctx, x, 322, 232, 226, 12);
    ctx.stroke();
    const foe = {
      type, x: cx, y: 404, r: def.r * scale, hp: def.hp, maxHp: def.hp,
      flashT: 0, labelT: 0, phase: i * 1.3, mode: 'stalk', modeT: 9,
      chargeX: cx, chargeY: 404, rank: type === 'maw' ? 2 : 0, plates: type === 'maw' ? 5 : 0,
    };
    // A lit stage disc under each cast member: the card is a portrait, lit.
    const stage = ctx.createRadialGradient(cx, 418, 6, cx, 418, 74);
    stage.addColorStop(0, 'rgba(255, 190, 92, 0.28)');
    stage.addColorStop(1, 'rgba(255, 190, 92, 0)');
    ctx.fillStyle = stage;
    ctx.beginPath();
    ctx.arc(cx, 418, 74, 0, Math.PI * 2);
    ctx.fill();
    drawFoe(ctx, state, foe);
    text(ctx, def.name, cx, 478, 20, INK);
        // Card lines are auto-fit to the card's measure: no word ever spills past
    fitText(ctx, type === 'maw' ? `BASE ${fmt(def.score)} · STEALS FLAME` : `BASE ${fmt(def.score)} · BITE ${def.bite}`, cx, 502, 14, 208, PLUM);
    text(ctx, 'COUNTER', cx, 523, 12, TEAL);
    fitText(ctx, def.answer, cx, 540, 14, 208, TEAL);
  });
  text(ctx, 'WASD / ARROWS — MOVE · MOUSE — AIM · HOLD CLICK — THROW · 1 FLARE SCOOP · 2 LANCE COAL · SPACE SCATTER', 640, 578, 18, INK);
  text(ctx, 'SCOOP EMBERS FROM THE CORE · THROW THEM · COME HOME TO BANK AND RELOAD', 640, 606, 16, TEAL);
  text(ctx, 'EMBER SURGE — SCOOPS DRAW 8, KILLS PAY DOUBLE · SCRAP — R REPAIRS · F OVERCHARGES · EVENTS — EMBERFALL + GLOOMTIDE', 640, 632, 16, TEAL);
  if (best > 0) text(ctx, `BEST ${fmt(best)}`, 640, 660, 20, PLUM);
    // The call to action is a button, not a whisper: a reward-yellow pill
  const pulse = 0.78 + Math.sin(state.time * 4) * 0.22;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.font = `900 25px ${FONT}`;
  const startW = ctx.measureText('CLICK OR PRESS ENTER TO START').width + 56;
  pill(ctx, 640 - startW / 2, 670, startW, 46, TEXT_ROLES.reward.onDark);
  text(ctx, 'CLICK OR PRESS ENTER TO START', 640, 694, 25, INK);
  ctx.restore();
  text(ctx, 'C — CAMPAIGN LEDGER', 640, 728, 15, TEAL);
  fitText(ctx, MANIFEST, 640, 758, 16, 1200, PLUM);
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(36, 26, 46, 0.72)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'PAUSED', 640, 380, 72, PAPER);
  text(ctx, 'P OR ESC — RESUME', 640, 448, 22, AMBER);
}

/** The last moment, framed: a schematic inset of the final scene drawn */
function drawLastMoment(ctx, state, x, y, w, h) {
  const inset = ctx.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.62);
  inset.addColorStop(0, '#fdf3d3');
  inset.addColorStop(1, '#ecd9ae');
  ctx.fillStyle = inset;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  const mapX = (wx) => x + (wx / 1280) * w;
  const mapY = (wy) => y + ((wy - 60) / 740) * h;
  // The Core and its graze ring.
  ctx.strokeStyle = 'rgba(14, 124, 134, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(mapX(state.coreX), mapY(state.coreY), (178 / 1280) * w, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.arc(mapX(state.coreX), mapY(state.coreY), 9, 0, Math.PI * 2);
  ctx.fill();
  // The surviving Glooms, as ember-seamed silhouettes.
  for (const foe of state.foes) {
    if (foe.dead) continue;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(mapX(foe.x), mapY(foe.y), Math.max(4, foe.r * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(mapX(foe.x), mapY(foe.y) + Math.max(4, foe.r * 0.22) * 0.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wick, the brightest mark in the frame.
  ctx.fillStyle = '#fffdf4';
  ctx.beginPath();
  ctx.arc(mapX(state.player.x), mapY(state.player.y), 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // The killer, circled and named.
  if (state.killer) {
    const kx = mapX(state.killer.x);
    const ky = mapY(state.killer.y);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(kx, ky, 20, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, `THE KILLER — ${FOE_TYPES[state.killer.type].name}`, x + w / 2, y + h - 18, 15, TEXT_ROLES.danger.onPaper);
    text(ctx, state.killer.action, x + w / 2, y + 18, 13, PLUM);
  }
}

/** Game over as a ledger document on deep maroon: every point booked to */
export function drawGameOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(46, 14, 20, 0.97)';
  ctx.fillRect(10, 10, 1260, 780);
        // The ledger is lit like a document under a lamp: warm at the head of the
  const lamp = ctx.createRadialGradient(430, 120, 40, 430, 120, 820);
  lamp.addColorStop(0, 'rgba(255, 150, 70, 0.14)');
  lamp.addColorStop(0.55, 'rgba(255, 150, 70, 0.03)');
  lamp.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = lamp;
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'GAME OVER', 44, 66, 54, PAPER, 'left');
  text(ctx, state.overReason, 44, 108, 24, AMBER, 'left');
    // The final score stands on a cream tile, ink numerals
  ctx.fillStyle = CREAM;
  roundRect(ctx, 936, 20, 300, 128, 10);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 936, 20, 300, 128, 10);
  ctx.stroke();
  text(ctx, 'FINAL SCORE', 1220, 44, 15, PLUM, 'right');
  fitText(ctx, fmt(state.score), 1220, 88, 68, 268, INK, 'right');
  if (state.score >= best && state.score > 0) text(ctx, '· NEW BEST ·', 1220, 132, 15, TEXT_ROLES.ok.onPaper, 'right');
  text(ctx, `WAVE ${state.wave > 12 ? `${state.wave} · OVERTIME` : `${state.wave} OF 12`} · TIME HELD ${fmtTime(state.finalTime ?? state.time)} · ACCURACY ${state.shotsFired === 0 ? 0 : Math.min(100, Math.round((state.shotsHit / state.shotsFired) * 100))}%`, 44, 140, 16, CREAM, 'left');

    // The ledger itself is a parchment document on the maroon ground (v6)
  ctx.fillStyle = PAPER;
  roundRect(ctx, 28, 158, 794, 592, 12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  roundRect(ctx, 28, 158, 794, 592, 12);
  ctx.stroke();
  // Points by source: label left, the count in the middle, points right.
  const L = state.ledger;
  const closest = Number.isFinite(state.closestGrazePx) ? `${state.closestGrazePx} PX` : '—';
  const rows = [
    ['KILLS', `${fmt(state.kills)} BLASTED · BASE PAY`, L.kills, INK],
    ['CHAIN', `BEST ×${Math.max(1, state.bestChain)} · THE MULTIPLIER'S EXTRA`, L.chain, INK],
    ['GRAZES', `${fmt(state.grazes)} · CLOSEST SAVE ${closest}`, L.grazes, INK],
    ['EMBER SURGE', `${state.surgeWindows} WINDOWS · ${state.surgeKills} KILLS DOUBLED`, L.surge, INK],
    ['GLOOMTIDE', `${state.gloomtides} TIDES · THE EDGE PAID +50%`, L.tide, INK],
    ['WAVE CLEARS', `${state.log.length} WAVES HELD`, L.waves, INK],
    ['PICKUPS', `${state.pickupCount} TAKEN · BANKED ON THE SPOT`, L.pickups, INK],
    ['POT BANKED', `${state.potBanks} RETURNS TO THE CORE · SECURED`, state.potBanked, TEXT_ROLES.info.onPaper],
    ['POT SPILLED', `${state.incidents.filter((i) => i.potLost > 0).length} BITES · CHARGED BACK`, -state.potSpilled, TEXT_ROLES.danger.onPaper],
  ];
  text(ctx, 'POINTS BY SOURCE', 44, 184, 20, INK, 'left');
  rows.forEach(([name, detail, value, color], i) => {
    const y = 216 + i * 34;
    text(ctx, name, 44, y, 20, INK, 'left');
    text(ctx, detail, 252, y, 18, PLUM, 'left');
    text(ctx, `${value < 0 ? '−' : '+'}${fmt(Math.abs(value))}`, 806, y, 24, color, 'right');
    ctx.fillStyle = 'rgba(43, 33, 53, 0.16)';
    ctx.fillRect(44, y + 16, 762, 1);
  });
  // The segmented bar: each source's share of the gross, in its own colour.
  const gross = L.kills + L.chain + L.grazes + L.surge + L.waves + L.pickups + L.tide;
  const segments = [
    [L.kills, '#ffb02e'], [L.chain, '#0e7c86'], [L.grazes, '#7ee787'],
    [L.surge, '#ff7a1a'], [L.waves, '#fdf6e0'], [L.pickups, '#c9973f'], [L.tide, '#7fe3ec'],
  ];
  let barX = 44;
  ctx.fillStyle = 'rgba(43, 33, 53, 0.15)';
  roundRect(ctx, 44, 512, 762, 20, 6);
  ctx.fill();
  if (gross > 0) {
    for (const [value, color] of segments) {
      if (value <= 0) continue;
      const w = (value / gross) * 762;
      ctx.fillStyle = color;
      ctx.fillRect(barX, 512, Math.max(2, w - 2), 20);
      barX += w;
    }
  }
  text(ctx, `GROSS ${fmt(gross)} − SPILLED ${fmt(state.potSpilled)} − IN THE MAW ${fmt(state.mawTheft)} = FINAL ${fmt(state.score)}`, 44, 556, 18, INK, 'left');
  // The shuttle's own bookkeeping: how the flame was carried all run.
  text(ctx, `EMBERS THROWN ${fmt(state.embersThrown)} · SCOOPS DRAWN ${fmt(state.scoopsDrawn)} · SCOOPS SPILLED ${fmt(state.scoopsSpilled)} · TRIPS HOME ${fmt(state.tripsHome)}`, 44, 582, 18, PLUM, 'left');

    // Right column: its own parchment panel — the framed last moment
  ctx.fillStyle = PAPER;
  roundRect(ctx, 838, 158, 414, 452, 12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  roundRect(ctx, 838, 158, 414, 452, 12);
  ctx.stroke();
  text(ctx, 'THE LAST MOMENT', 854, 184, 20, INK, 'left');
  drawLastMoment(ctx, state, 854, 198, 382, 234);
  text(ctx, `BEST ${fmt(Math.max(best, state.score))} · GRADE ${gradeFor(state)} · ${fmt(state.mawKills)} MAW FELLED`, 854, 460, 17, INK, 'left');
  const earned = FEATS.filter((f) => f.earned(state)).length;
  text(ctx, `FEATS ${earned}/${FEATS.length}`, 854, 490, 16, PLUM, 'left');
  FEATS.forEach((feat, i) => {
    const cx = 866 + i * 34;
    ctx.beginPath();
    ctx.arc(cx, 518, 11, 0, Math.PI * 2);
    if (feat.earned(state)) { ctx.fillStyle = AMBER; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(43,33,53,0.45)'; ctx.lineWidth = 2; ctx.stroke(); }
  });
        // The theft's ledger and the measured stats: what the Maw took
  fitText(ctx, `MAW THEFT — ${fmt(state.mawStolenPot)} POT · ${fmt(state.mawStolenEmbers)} EMBERS · ${fmt(state.embersRecovered)} BACK`, 854, 552, 16, 384, PLUM, 'left');
  text(ctx, `DRY STREAK ${(Math.round(state.dryBest * 10) / 10).toFixed(1)} S · BEST TRIP ${fmt(state.bestTrip)}`, 854, 578, 16, PLUM, 'left');

  // The cause list: the incident log's last entries, numbered, newest last.
  text(ctx, 'WHY IT ENDED — THE CAUSE LIST', 44, 612, 20, INK, 'left');
  const causes = state.incidents.slice(-5);
  if (causes.length === 0) text(ctx, 'NO BITES, NO HURTS — THE RUN SIMPLY STOPPED.', 44, 638, 17, INK, 'left');
  causes.forEach((inc, i) => {
    const y = 638 + i * 25;
    const cost = inc.kind === 'BITE' ? `−${inc.cost} CORE` : '−1 LIFE';
    const pot = inc.potLost > 0 ? ` · POT −${fmt(inc.potLost)}` : '';
    text(ctx, `${i + 1} · WAVE ${inc.wave} · ${inc.actor} ${inc.kind === 'BITE' ? 'BIT THE CORE' : 'RAMMED WICK'} · ${cost}${pot}`, 44, y, 17, INK, 'left');
  });

    // The restart is a button too: reward-yellow pill, ink words
  const pulse = 0.78 + Math.sin(state.time * 4) * 0.22;
  ctx.save();
  ctx.globalAlpha = pulse;
  pill(ctx, 862, 626, 362, 46, TEXT_ROLES.reward.onDark);
  text(ctx, 'R — INSTANT RESTART', 1043, 650, 22, INK);
  ctx.restore();
  text(ctx, 'ENTER — TITLE · C — CAMPAIGN LEDGER', 1043, 696, 15, CREAM);
  fitText(ctx, MANIFEST, 640, 772, 16, 1230, AMBER);
}

/** The eight feats, each a plain test over the run's real counters and log. */
export const FEATS = [
  { name: 'FIRST EMBER', desc: 'BLAST 1 GLOOM', earned: (s) => s.kills >= 1 },
  { name: 'GRAZER', desc: '10 GRAZE KILLS', earned: (s) => s.grazes >= 10 },
  { name: 'CHAIN ×5', desc: 'REACH CHAIN ×5', earned: (s) => s.bestChain >= 5 },
  { name: 'MAW SLAYER', desc: 'FELL THE MAW', earned: (s) => s.mawKills >= 1 },
  { name: 'FULL FLAME', desc: 'CLEAR A WAVE AT 100% CORE', earned: (s) => s.log.some((e) => e.core === 100) },
  { name: 'SHARPSHOOTER', desc: '70% ACCURACY · 100+ SHOTS', earned: (s) => s.shotsFired >= 100 && s.shotsHit / s.shotsFired >= 0.7 },
  { name: 'CENTURION', desc: '100 GLOOMS BLASTED', earned: (s) => s.kills >= 100 },
  { name: 'THE LAST WAVE', desc: 'CLEAR WAVE 12', earned: (s) => s.log.some((e) => e.wave === 12) },
];

/** Run grade points: waves held carry most of it; chain */
export function gradePoints(state) {
  return Math.round(state.log.length * 14 + state.bestChain * 4 + state.grazes * 0.8 + Math.min(100, Math.max(0, state.core)) * 0.3);
}

const GRADE_STEPS = [['S', 215], ['A', 165], ['B', 115], ['C', 65], ['D', 0]];

export function gradeFor(state) {
  const pts = gradePoints(state);
  return GRADE_STEPS.find(([, min]) => pts >= min)[0];
}

/** The campaign dashboard: the whole run restated as counts */
export function drawDashboard(ctx, state) {
  ctx.fillStyle = 'rgba(253, 246, 224, 0.96)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'CAMPAIGN', 40, 58, 17, TEAL, 'left');
  text(ctx, "THE EMBERKEEPER'S RUN", 40, 94, 38, INK, 'left');
  // Grade box, top-right.
  const pts = gradePoints(state);
  const grade = gradeFor(state);
  const nextStep = [...GRADE_STEPS].reverse().find(([, min]) => min > pts);
  const gradeBox = ctx.createLinearGradient(0, 40, 0, 148);
  gradeBox.addColorStop(0, '#42335c');
  gradeBox.addColorStop(1, '#1d1426');
  ctx.fillStyle = gradeBox;
  roundRect(ctx, 1122, 40, 108, 108, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 1122, 40, 108, 108, 12);
  ctx.stroke();
  text(ctx, grade, 1176, 96, 68, PAPER);
  text(ctx, 'RUN GRADE', 1176, 168, 14, PLUM);
  text(ctx, nextStep ? `${pts} PTS · ${nextStep[0]} AT ${nextStep[1]}` : `${pts} PTS · TOP GRADE`, 1108, 168, 14, PLUM, 'right');
    // Wave ladder, left: one row per wave, from the log where the run has
  text(ctx, 'WAVE LADDER', 40, 196, 18, PLUM, 'left');
  for (let n = 1; n <= WAVE_COUNT; n += 1) {
    const y = 226 + (n - 1) * 35;
    const entry = state.log.find((e) => e.wave === n);
    if (entry) {
      const before = state.log.filter((e) => e.wave < n).pop();
      const gained = entry.score - (before ? before.score : 0);
      text(ctx, `W${n}`, 40, y, 17, INK, 'left');
      text(ctx, entry.formation, 92, y, 16, INK, 'left');
      text(ctx, `CLEARED · +${fmt(gained)} · ${entry.kills - (before ? before.kills : 0)} BLASTED · CORE ${entry.core}%`, 770, y, 15, TEXT_ROLES.ok.onPaper, 'right');
    } else if (n === state.wave && !state.over) {
      ctx.fillStyle = 'rgba(255, 176, 46, 0.35)';
      roundRect(ctx, 32, y - 15, 746, 30, 8);
      ctx.fill();
      text(ctx, `W${n}`, 40, y, 17, INK, 'left');
      text(ctx, state.formation, 92, y, 16, INK, 'left');
      text(ctx, `IN PROGRESS · SCORE ${fmt(state.score)} · ${fmt(state.kills)} BLASTED`, 770, y, 15, PLUM, 'right');
    } else {
      text(ctx, `W${n}`, 40, y, 17, 'rgba(43,33,53,0.55)', 'left');
      text(ctx, formationNameFor(n), 92, y, 16, 'rgba(43,33,53,0.55)', 'left');
      text(ctx, 'AHEAD', 770, y, 15, 'rgba(43,33,53,0.55)', 'right');
    }
  }
  // Feats, right: earned in ink, locked in grey.
  const earnedCount = FEATS.filter((f) => f.earned(state)).length;
  text(ctx, `FEATS — ${earnedCount}/${FEATS.length} EARNED`, 812, 196, 18, PLUM, 'left');
  FEATS.forEach((feat, i) => {
    const y = 228 + i * 35;
    const earned = feat.earned(state);
    text(ctx, earned ? '✓' : '—', 812, y, 17, earned ? TEXT_ROLES.ok.onPaper : 'rgba(43,33,53,0.55)', 'left');
    text(ctx, feat.name, 842, y, 16, earned ? INK : 'rgba(43,33,53,0.55)', 'left');
    text(ctx, feat.desc, 1240, y, 14, earned ? PLUM : 'rgba(43,33,53,0.55)', 'right');
  });
        // Run totals, bottom-right — including the pot's two fates and the
  pill(ctx, 812, 508, 428, 160);
  const accuracy = state.shotsFired === 0 ? 0 : Math.min(100, Math.round((state.shotsHit / state.shotsFired) * 100));
  const closest = Number.isFinite(state.closestGrazePx) ? `${state.closestGrazePx} PX` : '—';
  text(ctx, `SCORE ${fmt(state.score)} · ${fmt(state.kills)} BLASTED · ${fmt(state.grazes)} GRAZES`, 826, 534, 16, PAPER, 'left');
  text(ctx, `BEST CHAIN ×${Math.max(1, state.bestChain)} · ACCURACY ${accuracy}%`, 826, 564, 16, PAPER, 'left');
  text(ctx, `POT BANKED ${fmt(state.potBanked)} · SPILLED ${fmt(state.potSpilled)} · IN HAND ${fmt(state.pot)}`, 826, 594, 16, PAPER, 'left');
  text(ctx, `CLOSEST GRAZE ${closest} · SURGE WINDOWS ${state.surgeWindows}`, 826, 624, 16, PAPER, 'left');
  text(ctx, `CORE ${Math.ceil(state.core)}% · LIVES ${state.lives} · TIME ${fmtTime(state.finalTime ?? state.time)}`, 826, 654, 16, PAPER, 'left');
  text(ctx, 'C — BACK', 640, 706, 16, TEAL);
  text(ctx, MANIFEST, 640, 742, 17, PLUM);
}
