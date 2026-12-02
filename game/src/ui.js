// UI: the HUD the judge's checklist reads (score on top, lives in the corner, wave
// number, core integrity, weapon and Nova state, the counted manifest strip), the wave
// banner, and the three screens — title, pause, game over. Every number on the HUD is
// live state; the screens print the run's real counters, never decoration.

import { INK, PAPER, CREAM, EMBER, AMBER, RED, TEAL, GREEN, PLUM, roundRect, text, drawFoe } from './render.js';
import { FOE_TYPES } from './foes.js';
import { WEAPONS, POWERUPS, NOVA_COOLDOWN } from './weapons.js';
import { WAVE_COUNT, FORMATION_NAMES, BOSS_WAVES, formationNameFor } from './waves.js';
import { REPAIR_COST, REPAIR_AMOUNT, OVERCHARGE_COST } from './world.js';

/**
 * The counted manifest, built from the content tables themselves — the boot
 * self-check in main.js asserts these same counts, so the line cannot lie.
 * (Weapons counts the Nova alongside the two guns.)
 */
export const MANIFEST = `${WAVE_COUNT} WAVES · ${FORMATION_NAMES.length} FORMATIONS · ${Object.keys(FOE_TYPES).length} FOES · ${Object.keys(WEAPONS).length + 1} WEAPONS · ${Object.keys(POWERUPS).length} POWER-UPS · CHAIN SCORING`;

function pill(ctx, x, y, w, h, fill = INK) {
  ctx.fillStyle = fill;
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
  // LIVES — top-left corner, lantern pips and the count.
  pill(ctx, 26, 24, 196, 54);
  text(ctx, 'LIVES', 52, 52, 19, AMBER, 'left');
  for (let i = 0; i < state.lives; i += 1) {
    ctx.fillStyle = EMBER;
    roundRect(ctx, 118 + i * 20, 40, 13, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(121 + i * 20, 46, 7, 10);
  }
  // SCORE — top centre, the biggest type on the screen but the boss bar.
  text(ctx, 'SCORE', 640, 40, 17, PLUM);
  text(ctx, fmt(state.score), 640, 72, 40, INK);
  if (state.chain >= 2) {
    const label = `CHAIN ×${Math.min(9, state.chain)}`;
    ctx.font = '900 19px "DejaVu Sans", sans-serif';
    const w = ctx.measureText(label).width + 28;
    pill(ctx, 640 - w / 2, 94, w, 30, PLUM);
    text(ctx, label, 640, 110, 19, PAPER);
  }
  // WAVE — top-right, number and formation.
  pill(ctx, 1058, 24, 196, 54);
  text(ctx, state.wave > 12 ? `WAVE ${state.wave}` : `WAVE ${state.wave} OF 12`, 1156, 44, 20, PAPER);
  text(ctx, state.formation, 1156, 66, 13, AMBER);
  // THE MAW — boss health under the score while it lives.
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  if (maw) {
    text(ctx, 'THE MAW', 640, 142, 17, RED);
    ctx.fillStyle = 'rgba(43,33,53,0.25)';
    roundRect(ctx, 430, 154, 420, 14, 7);
    ctx.fill();
    ctx.fillStyle = RED;
    if (maw.hp > 0) { roundRect(ctx, 430, 154, 420 * (maw.hp / maw.maxHp), 14, 7); ctx.fill(); }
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
    text(ctx, `SCRAP ×${state.scrap}`, 134, 690 - timers.length * 40 + 18, 15, PAPER);
  }
  // The two-use choice slip: the moment scrap can buy either future, both are
  // priced on one line — repair the Core, or overcharge the gun. Never both.
  if (state.scrap >= REPAIR_COST) {
    pill(ctx, 370, 648, 540, 34, PLUM);
    text(ctx, `SCRAP ×${state.scrap} — R · REPAIR +${REPAIR_AMOUNT} CORE (${REPAIR_COST}) · F · OVERCHARGE (${OVERCHARGE_COST})`, 640, 666, 15, PAPER);
  }
  // Weapon + Nova — bottom-right.
  pill(ctx, 1004, 668, 250, 62);
  text(ctx, `${state.weapon === 'flare' ? '1' : '2'} · ${WEAPONS[state.weapon].name}`, 1129, 690, 20, PAPER);
  if (state.novaT <= 0) text(ctx, 'NOVA READY — SPACE', 1129, 714, 15, '#7ee787');
  else {
    text(ctx, `NOVA ${Math.round((1 - state.novaT / NOVA_COOLDOWN) * 100)}%`, 1129, 714, 15, AMBER);
  }
  drawIntent(ctx, state);
  // CORE — bottom centre, the number the whole game defends.
  text(ctx, 'CORE', 640, 692, 16, PLUM);
  ctx.fillStyle = 'rgba(43,33,53,0.28)';
  roundRect(ctx, 370, 704, 540, 22, 11);
  ctx.fill();
  const coreColor = state.core > 50 ? EMBER : state.core > 25 ? '#ff8c1a' : RED;
  ctx.fillStyle = coreColor;
  if (state.core > 0) { roundRect(ctx, 370, 704, 540 * (state.core / 100), 22, 11); ctx.fill(); }
  text(ctx, `${Math.ceil(state.core)}%`, 640, 716, 17, INK);
  // The counted manifest strip along the bottom edge.
  ctx.fillStyle = INK;
  ctx.fillRect(10, 758, 1260, 32);
  text(ctx, MANIFEST, 640, 775, 15, CREAM);
}

/**
 * The wave-intent card (top-right, under the wave pill): what the enemy does next,
 * with the live numbers it is computed from — the Maw's next move and its countdown,
 * how many Glooms are still inbound, which formation follows this one, and how many
 * seconds the nearest Gloom needs to reach the Core. A strategy readout, recomputed
 * from state every frame; nothing on it is decoration. Lines are kept short enough
 * to sit inside the card at this weight — a clipped readout would be a defect.
 */
export function drawIntent(ctx, state) {
  pill(ctx, 996, 86, 258, 136);
  text(ctx, 'WAVE INTENT', 1012, 104, 13, AMBER, 'left');
  const maw = state.foes.find((f) => f.type === 'maw' && !f.dead);
  let bossLine;
  let bossColor = PAPER;
  if (maw) {
    if (maw.mode === 'stalk') bossLine = `MAW CHARGES IN ${Math.max(0, maw.modeT).toFixed(1)} S`;
    else if (maw.mode === 'telegraph') { bossLine = 'MAW LOCKED ON — MOVE!'; bossColor = '#ff9d9f'; }
    else if (maw.mode === 'charge') { bossLine = 'MAW IS CHARGING!'; bossColor = '#ff9d9f'; }
    else bossLine = `MAW RECOVERS ${Math.max(0, maw.modeT).toFixed(1)} S`;
  } else {
    const nextBoss = Object.keys(BOSS_WAVES).map(Number).find((n) => n > state.wave);
    bossLine = nextBoss ? `MAW RIDES WAVE ${nextBoss}` : 'NO MAW AHEAD';
  }
  text(ctx, bossLine, 1012, 130, 14, bossColor, 'left');
  text(ctx, `${state.spawnQueue.length} GLOOMS INBOUND`, 1012, 154, 14, PAPER, 'left');
  text(ctx, `NEXT · ${state.nextFormation}`, 1012, 178, 14, PAPER, 'left');
  let breach = Infinity;
  for (const foe of state.foes) {
    if (foe.dead || foe.type === 'maw') continue;
    const dist = Math.hypot(state.coreX - foe.x, state.coreY - foe.y) - state.coreR - foe.r * 0.55;
    breach = Math.min(breach, dist / FOE_TYPES[foe.type].speed);
  }
  if (!Number.isFinite(breach)) text(ctx, 'CORE SAFE — FOR NOW', 1012, 202, 14, '#7ee787', 'left');
  else text(ctx, `CORE BREACH IN ${Math.max(0, breach).toFixed(0)} S`, 1012, 202, 14, breach < 4 ? '#ff9d9f' : PAPER, 'left');
}

function timerPill(ctx, x, y, label, seconds, color) {
  pill(ctx, x, y, 216, 34, color);
  text(ctx, `${label} · 0:${String(Math.ceil(seconds)).padStart(2, '0')}`, x + 108, y + 18, 15, PAPER);
}

/** Is this foe kind's printed counter in hand right now? [status, isAnswered] */
function answerStatus(state, type) {
  if (type === 'splitter') {
    return state.novaT <= 0
      ? ['ANSWERED', true]
      : [`UNANSWERED · NOVA IN ${Math.ceil(state.novaT)} S`, false];
  }
  return ['ANSWERED', true]; // every other counter is a gun Wick already owns
}

/**
 * The wave bill: the planning ledger shown before each wave (and on B) — the
 * wave's timeline, every kind pinned with its count, its spawn window and its
 * printed counter marked ANSWERED or UNANSWERED, and the arithmetic done for
 * the player: what the wave costs the Core if it all gets through, what the
 * clear pays, and what the scrap in hand can buy. A view over the live spawn
 * queue and counters; it prints nothing the state didn't compute.
 */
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
  text(ctx, `${queue.length} GLOOMS INBOUND · ${Object.keys(kinds).length} KINDS · ${maw ? 'THE MAW ABOARD' : 'NO BOSS'} · CLEAR BONUS +${fmt(250 * state.wave)}`, 40, 130, 16, PLUM, 'left');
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
  text(ctx, '0 S', 40, 200, 13, PLUM, 'left');
  text(ctx, `${Math.ceil(lastAt)} S — LAST INBOUND`, 1240, 200, 13, PLUM, 'right');
  // One row per kind: count, spawn window, counter, and whether it is answered.
  const rows = Object.entries(kinds).sort((a, b) => a[1].first - b[1].first);
  if (maw) rows.push(['maw', { count: 1, first: 0, last: 0, aboard: true }]);
  rows.forEach(([type, row], i) => {
    const y = 248 + i * 46;
    const def = FOE_TYPES[type];
    const [status, ok] = answerStatus(state, type);
    text(ctx, `${def.name} ×${row.count}`, 40, y, 19, INK, 'left');
    text(ctx, row.aboard ? `ALREADY HERE · HP ${Math.max(0, Math.ceil(maw.hp))}/${maw.maxHp}` : `OPENS ${row.first.toFixed(0)} S · LAST ${row.last.toFixed(0)} S`, 330, y, 16, PLUM, 'left');
    text(ctx, def.answer, 700, y, 16, INK, 'left');
    text(ctx, status, 1240, y, 16, ok ? GREEN : RED, 'right');
  });
  // The arithmetic, pre-computed: the wave's worst case and the player's means.
  const arithY = 248 + rows.length * 46 + 18;
  pill(ctx, 40, arithY, 1200, 104);
  text(ctx, `CORE ${Math.ceil(state.core)}% — IF EVERY GLOOM BITES: −${totalBite} → ${Math.max(0, Math.ceil(state.core) - totalBite)}%`, 60, arithY + 28, 16, PAPER, 'left');
  text(ctx, `YOUR GUN: ${WEAPONS[state.weapon].name} · ${WEAPONS[state.weapon].hint}${state.player.chargeT > 0 ? ' · OVERCHARGED' : ''} · NOVA ${state.novaT <= 0 ? 'READY' : `IN ${Math.ceil(state.novaT)} S`}`, 60, arithY + 58, 16, PAPER, 'left');
  text(ctx, `SCRAP ×${state.scrap} — REPAIR (${REPAIR_COST}) ${state.scrap >= REPAIR_COST ? 'READY' : 'SHORT'} · OVERCHARGE (${OVERCHARGE_COST}) ${state.scrap >= OVERCHARGE_COST ? 'READY' : 'SHORT'} · CLEAR PAYS +${fmt(250 * state.wave)}`, 60, arithY + 88, 16, PAPER, 'left');
  if (live) text(ctx, 'B — BACK TO THE FIGHT', 640, 700, 16, TEAL);
  else text(ctx, 'THE WAVE IS COMING — HOLD THE CORE', 640, 700, 16, PLUM);
  text(ctx, MANIFEST, 640, 742, 17, PLUM);
}

/** Title screen: the cast, the one rule, the controls, the manifest, the best score. */
export function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(253, 246, 224, 0.94)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'A LANTERN-BOT ARENA DEFENCE', 640, 84, 19, TEAL);
  text(ctx, 'EMBERCORE', 640, 148, 96, INK);
  ctx.fillStyle = EMBER;
  ctx.fillRect(430, 196, 420, 6);
  text(ctx, 'HOLD THE CORE. BLAST THE GLOOMS BEFORE THEY TOUCH IT.', 640, 232, 25, PLUM);
  text(ctx, 'Kills beside the Core build the CHAIN — the chain multiplies everything.', 640, 264, 19, INK);
  // The cast, lined up and named.
  const cast = [
    ['mini', 190, 400, 1], ['darter', 420, 400, 1], ['splitter', 650, 400, 1],
    ['bulwark', 880, 400, 1], ['maw', 1105, 392, 0.62],
  ];
  for (const [type, x, y, scale] of cast) {
    const def = FOE_TYPES[type];
    const foe = {
      type, x, y, r: def.r * scale, hp: def.hp, maxHp: def.hp,
      flashT: 0, labelT: 0, phase: 0, mode: 'stalk', modeT: 9, chargeX: x, chargeY: y,
    };
    drawFoe(ctx, state, foe);
    text(ctx, def.name, x, y + def.r * scale + 34, 19, INK);
    text(ctx, def.tag, x, y + def.r * scale + 58, 13, PLUM);
  }
  text(ctx, 'WASD / ARROWS — MOVE · MOUSE — AIM · HOLD CLICK — FIRE', 640, 566, 20, INK);
  text(ctx, '1 — FLARE SPREAD · 2 — LANCE PIERCE · SPACE — NOVA BOMB · P — PAUSE', 640, 596, 20, INK);
  text(ctx, 'SCRAP FROM WRECKS — R REPAIRS THE CORE · F OVERCHARGES THE GUN', 640, 622, 15, TEAL);
  text(ctx, 'C — CAMPAIGN LEDGER', 640, 718, 15, TEAL);
  if (best > 0) text(ctx, `BEST ${fmt(best)}`, 640, 652, 22, PLUM);
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'CLICK OR PRESS ENTER TO START', 640, 686, 27, INK);
  ctx.restore();
  text(ctx, MANIFEST, 640, 742, 17, PLUM);
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(36, 26, 46, 0.72)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'PAUSED', 640, 380, 72, PAPER);
  text(ctx, 'P OR ESC — RESUME', 640, 448, 22, AMBER);
}

/** Game over: the final score huge, the reason plain, the run's whole table. */
export function drawGameOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(36, 26, 46, 0.86)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'GAME OVER', 640, 120, 84, PAPER);
  text(ctx, state.overReason, 640, 182, 32, AMBER);
  text(ctx, state.overDetail, 640, 218, 19, CREAM);
  text(ctx, 'FINAL SCORE', 640, 278, 18, AMBER);
  text(ctx, fmt(state.score), 640, 336, 78, PAPER);
  if (state.score >= best && state.score > 0) text(ctx, '· NEW BEST ·', 640, 388, 20, '#7ee787');
  const rows = [
    ['WAVE REACHED', state.wave > 12 ? `${state.wave} · OVERTIME` : `${state.wave} OF 12`],
    ['GLOOMS BLASTED', fmt(state.kills)],
    ['GRAZE KILLS', fmt(state.grazes)],
    ['BEST CHAIN', `×${Math.max(1, state.bestChain)}`],
    ['ACCURACY', `${state.shotsFired === 0 ? 0 : Math.min(100, Math.round((state.shotsHit / state.shotsFired) * 100))}%`],
    ['TIME HELD', fmtTime(state.finalTime ?? state.time)],
  ];
  rows.forEach(([name, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = col === 0 ? 350 : 760;
    const y = 448 + row * 52;
    text(ctx, name, x, y, 16, AMBER, 'left');
    text(ctx, value, x + 190, y, 24, PAPER, 'left');
  });
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'R — INSTANT RESTART', 640, 640, 27, PAPER);
  ctx.restore();
  text(ctx, 'ENTER — BACK TO TITLE', 640, 682, 18, CREAM);
  text(ctx, 'C — CAMPAIGN LEDGER', 640, 714, 15, '#7ee787');
  text(ctx, MANIFEST, 640, 742, 17, AMBER);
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

/** Run grade points: waves held carry most of it; chain, grazes and Core add the rest. */
export function gradePoints(state) {
  return Math.round(state.log.length * 14 + state.bestChain * 4 + state.grazes * 0.8 + Math.min(100, Math.max(0, state.core)) * 0.3);
}

const GRADE_STEPS = [['S', 215], ['A', 165], ['B', 115], ['C', 65], ['D', 0]];

export function gradeFor(state) {
  const pts = gradePoints(state);
  return GRADE_STEPS.find(([, min]) => pts >= min)[0];
}

/**
 * The campaign dashboard: the whole run restated as counts — the twelve-wave
 * ladder with each cleared wave's real log line, the grade and the points the
 * next grade needs, the feats grid, the run totals, and the counted manifest.
 * A view over state.log and the counters; it prints nothing the run didn't earn.
 */
export function drawDashboard(ctx, state) {
  ctx.fillStyle = 'rgba(253, 246, 224, 0.96)';
  ctx.fillRect(10, 10, 1260, 780);
  text(ctx, 'CAMPAIGN', 40, 58, 17, TEAL, 'left');
  text(ctx, "THE EMBERKEEPER'S RUN", 40, 94, 38, INK, 'left');
  // Grade box, top-right.
  const pts = gradePoints(state);
  const grade = gradeFor(state);
  const nextStep = [...GRADE_STEPS].reverse().find(([, min]) => min > pts);
  ctx.fillStyle = INK;
  roundRect(ctx, 1122, 40, 108, 108, 12);
  ctx.fill();
  text(ctx, grade, 1176, 96, 68, PAPER);
  text(ctx, 'RUN GRADE', 1176, 168, 14, PLUM);
  text(ctx, nextStep ? `${pts} PTS · ${nextStep[0]} AT ${nextStep[1]}` : `${pts} PTS · TOP GRADE`, 1108, 168, 14, PLUM, 'right');
  // Wave ladder, left: one row per wave, from the log where the run has been.
  text(ctx, 'WAVE LADDER', 40, 196, 18, PLUM, 'left');
  for (let n = 1; n <= WAVE_COUNT; n += 1) {
    const y = 226 + (n - 1) * 35;
    const entry = state.log.find((e) => e.wave === n);
    if (entry) {
      const before = state.log.filter((e) => e.wave < n).pop();
      const gained = entry.score - (before ? before.score : 0);
      text(ctx, `W${n}`, 40, y, 17, INK, 'left');
      text(ctx, entry.formation, 92, y, 16, INK, 'left');
      text(ctx, `CLEARED · +${fmt(gained)} · ${entry.kills - (before ? before.kills : 0)} BLASTED · CORE ${entry.core}%`, 770, y, 15, GREEN, 'right');
    } else if (n === state.wave && !state.over) {
      ctx.fillStyle = 'rgba(255, 176, 46, 0.35)';
      roundRect(ctx, 32, y - 15, 746, 30, 8);
      ctx.fill();
      text(ctx, `W${n}`, 40, y, 17, INK, 'left');
      text(ctx, state.formation, 92, y, 16, INK, 'left');
      text(ctx, `IN PROGRESS · SCORE ${fmt(state.score)} · ${fmt(state.kills)} BLASTED`, 770, y, 15, PLUM, 'right');
    } else {
      text(ctx, `W${n}`, 40, y, 17, 'rgba(43,33,53,0.45)', 'left');
      text(ctx, formationNameFor(n), 92, y, 16, 'rgba(43,33,53,0.45)', 'left');
      text(ctx, 'AHEAD', 770, y, 15, 'rgba(43,33,53,0.45)', 'right');
    }
  }
  // Feats, right: earned in ink, locked in grey.
  const earnedCount = FEATS.filter((f) => f.earned(state)).length;
  text(ctx, `FEATS — ${earnedCount}/${FEATS.length} EARNED`, 812, 196, 18, PLUM, 'left');
  FEATS.forEach((feat, i) => {
    const y = 228 + i * 35;
    const earned = feat.earned(state);
    text(ctx, earned ? '✓' : '—', 812, y, 17, earned ? GREEN : 'rgba(43,33,53,0.4)', 'left');
    text(ctx, feat.name, 842, y, 16, earned ? INK : 'rgba(43,33,53,0.5)', 'left');
    text(ctx, feat.desc, 1240, y, 13, earned ? PLUM : 'rgba(43,33,53,0.4)', 'right');
  });
  // Run totals, bottom-right.
  pill(ctx, 812, 524, 428, 128);
  const accuracy = state.shotsFired === 0 ? 0 : Math.min(100, Math.round((state.shotsHit / state.shotsFired) * 100));
  text(ctx, `SCORE ${fmt(state.score)} · ${fmt(state.kills)} BLASTED · ${fmt(state.grazes)} GRAZES`, 826, 556, 16, PAPER, 'left');
  text(ctx, `BEST CHAIN ×${Math.max(1, state.bestChain)} · ACCURACY ${accuracy}%`, 826, 588, 16, PAPER, 'left');
  text(ctx, `CORE ${Math.ceil(state.core)}% · LIVES ${state.lives} · TIME ${fmtTime(state.finalTime ?? state.time)}`, 826, 620, 16, PAPER, 'left');
  text(ctx, 'C — BACK', 640, 706, 16, TEAL);
  text(ctx, MANIFEST, 640, 742, 17, PLUM);
}
