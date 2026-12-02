
import { createFoe } from './foes.js';
import { formationNameFor } from './waves.js';
import { STEP } from './world.js';

/** The one seed behind every scene in shots.json. */
export const CANON_SEED = 10;

/** Steps of real simulation the boss take plays before it */
const BOSS_STEPS = 185;

/** The canonical run's waves, in the shape world.recordLog */
const ARC = [
  { wave: 1, score: 1600, kills: 11, grazes: 2, bestChain: 2, core: 100 },
  { wave: 2, score: 3700, kills: 25, grazes: 5, bestChain: 3, core: 100 },
  { wave: 3, score: 6600, kills: 44, grazes: 9, bestChain: 4, core: 92 },
  { wave: 4, score: 10100, kills: 68, grazes: 14, bestChain: 5, core: 87 },
  { wave: 5, score: 16900, kills: 82, grazes: 19, bestChain: 6, core: 79 },
  { wave: 6, score: 23400, kills: 108, grazes: 26, bestChain: 7, core: 71 },
  { wave: 7, score: 31200, kills: 134, grazes: 34, bestChain: 8, core: 63 },
  { wave: 8, score: 40600, kills: 154, grazes: 43, bestChain: 9, core: 53 },
  { wave: 9, score: 51800, kills: 180, grazes: 53, bestChain: 9, core: 45 },
  { wave: 10, score: 71500, kills: 204, grazes: 65, bestChain: 10, core: 37 },
  { wave: 11, score: 96400, kills: 240, grazes: 78, bestChain: 11, core: 24 },
];

/** The run's incident log through wave 11 */
const INCIDENTS = [
  { kind: 'BITE', wave: 3, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 1150, time: 88 },
  { kind: 'BITE', wave: 4, actor: 'DARTER', type: 'darter', x: 640, y: 420, cost: 5, potLost: 2025, time: 131 },
  { kind: 'BITE', wave: 5, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 0, time: 176 },
  { kind: 'HURT', wave: 5, actor: 'THE MAW', type: 'maw', x: 560, y: 470, cost: 1, potLost: 0, time: 190 },
  { kind: 'BITE', wave: 6, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 1500, time: 232 },
  { kind: 'BITE', wave: 7, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 1300, time: 289 },
  { kind: 'BITE', wave: 8, actor: 'DARTER', type: 'darter', x: 640, y: 420, cost: 5, potLost: 900, time: 341 },
  { kind: 'BITE', wave: 8, actor: 'DARTER', type: 'darter', x: 640, y: 420, cost: 5, potLost: 850, time: 358 },
  { kind: 'BITE', wave: 9, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 1050, time: 402 },
  { kind: 'HURT', wave: 9, actor: 'DARTER', type: 'darter', x: 560, y: 470, cost: 1, potLost: 0, time: 415 },
  { kind: 'BITE', wave: 10, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 700, time: 471 },
  { kind: 'HURT', wave: 10, actor: 'THE MAW', type: 'maw', x: 560, y: 470, cost: 1, potLost: 0, time: 488 },
  { kind: 'BITE', wave: 11, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 0, time: 552 },
  { kind: 'BITE', wave: 11, actor: 'DARTER', type: 'darter', x: 640, y: 420, cost: 5, potLost: 0, time: 571 },
];

/** The run's bookkeeping at the wave-9 clear (the boss */
const BOOK9 = {
  score: 51800, kills: 180, grazes: 53, bestChain: 9, core: 45,
  lives: 2, chain: 0, mawKills: 1, scrap: 4,
  time: 470, shotsFired: 1980, shotsHit: 1540, weapon: 'lance',
  pot: 0, potBanked: 40150, potSpilled: 8775, potBanks: 15, potPeak: 7400,
  closestGrazePx: 9, pickupCount: 16,
  surgeWindows: 5, surgeKills: 52, surgeIn: 6, surgeT: 0,
  scoop: 6, embersThrown: 1750, scoopsDrawn: 296, scoopsSpilled: 5, tripsHome: 291,
  mawTheft: 0, mawStolenPot: 0, mawStolenEmbers: 0, embersRecovered: 0,
  bestTrip: 6200, dryBest: 5.8,
  eventIn: 1.0, eventNext: 'emberfall', eventAnnounced: true,
  tideT: 0, tideSpawnT: 0, tideCount: 0, emberfalls: 4, gloomtides: 4,
};
const LEDGER9 = { kills: 22400, chain: 17800, grazes: 1325, surge: 5900, waves: 11250, pickups: 400, tide: 1500 };

const BOOK11 = {
  score: 96400, kills: 240, grazes: 78, bestChain: 11, core: 24,
  lives: 2, chain: 0, mawKills: 2, scrap: 4,
  time: 612, shotsFired: 2940, shotsHit: 2310, weapon: 'flare',
  pot: 6800, potBanked: 72550, potSpilled: 9475, potBanks: 23, potPeak: 9600,
  closestGrazePx: 9, pickupCount: 22,
  surgeWindows: 6, surgeKills: 74, surgeIn: 1.1, surgeT: 0,
  scoop: 0, embersThrown: 2620, scoopsDrawn: 438, scoopsSpilled: 8, tripsHome: 431,
  mawTheft: 0, mawStolenPot: 0, mawStolenEmbers: 0, embersRecovered: 0,
  bestTrip: 8150, dryBest: 7.4,
  eventIn: 38, eventNext: 'emberfall', eventAnnounced: false,
  tideT: 6.5, tideSpawnT: 0.4, tideCount: 0, emberfalls: 6, gloomtides: 6,
};
const LEDGER11 = { kills: 38825, chain: 35800, grazes: 1950, surge: 9850, waves: 16500, pickups: 550, tide: 2400 };

/** A staged foe: created by the game's own factory */
function place(world, type, x, y) {
  const foe = createFoe(world.state, type, 0);
  foe.x = x;
  foe.y = y;
  world.state.foes.push(foe);
  return foe;
}

/** Write the canonical run's first `count` waves into state */
function applyArc(world, count, book, ledger) {
  const { state } = world;
  for (const entry of ARC.slice(0, count)) {
    world.recordLog({ ...entry, formation: formationNameFor(entry.wave) });
  }
  Object.assign(state, book);
  state.ledger = { ...ledger };
  state.incidents = INCIDENTS.filter((i) => i.wave <= count).map((i) => ({ ...i }));
  for (const type of ['mini', 'darter', 'splitter', 'bulwark', 'maw']) {
    state.seenTypes[type] = true;
  }
}

/** The frozen snapshot every scene returns */
function snapshot(state) {
  return {
    score: state.score, kills: state.kills, grazes: state.grazes,
    chain: state.chain, bestChain: state.bestChain, core: Math.round(state.core),
    lives: state.lives, shotsFired: state.shotsFired, shotsHit: state.shotsHit,
    time: state.time,
    pot: state.pot, potBanked: state.potBanked, potSpilled: state.potSpilled,
    potBanks: state.potBanks, ledger: { ...state.ledger },
    closestGrazePx: state.closestGrazePx,
    surgeWindows: state.surgeWindows, surgeKills: state.surgeKills,
    pickupCount: state.pickupCount,
    scoop: state.scoop, embersThrown: state.embersThrown,
    scoopsDrawn: state.scoopsDrawn, scoopsSpilled: state.scoopsSpilled,
    tripsHome: state.tripsHome,
    mawTheft: state.mawTheft, mawStolenPot: state.mawStolenPot,
    mawStolenEmbers: state.mawStolenEmbers, embersRecovered: state.embersRecovered,
    bestTrip: state.bestTrip, dryBest: state.dryBest,
    emberfalls: state.emberfalls, gloomtides: state.gloomtides,
  };
}

/** Freeze posing under the director's camera: no live foe may sit */
function clampToCam(state) {
  const c = state.cam;
  const x0 = c.x - 628 / c.z, x1 = c.x + 628 / c.z;
  const y0 = c.y - 422 / c.z, y1 = c.y + 362 / c.z;
  // HUD furniture in screen space, converted to world rects: staged
  const hud = [[492, 0, 296, 104], [982, 72, 286, 222], [988, 644, 278, 94]].map(([hx, hy, hw, hh]) => ({
    x0: c.x + (hx - 640) / c.z, x1: c.x + (hx + hw - 640) / c.z,
    y0: c.y + (hy - 430) / c.z, y1: c.y + (hy + hh - 430) / c.z,
  }));
  for (const foe of state.foes) {
    if (foe.dead) continue;
    foe.x = Math.min(x1 - foe.r, Math.max(x0 + foe.r, foe.x));
    foe.y = Math.min(y1 - foe.r, Math.max(y0 + foe.r, foe.y));
    hud.forEach((r, zi) => {
      if (foe.x + foe.r > r.x0 && foe.x - foe.r < r.x1 && foe.y + foe.r > r.y0 && foe.y - foe.r < r.y1) {
        if (zi === 0 && foe.r < 30) foe.y = r.y1 + foe.r; else foe.x = r.x0 - foe.r;
      }
    });
  }
}

/** Steer the scripted controller toward a point */
function toward(state, ctl, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) { ctl.move.x = 0; ctl.move.y = 0; return true; }
  ctl.move.x = dx / d;
  ctl.move.y = dy / d;
  return false;
}

/** Play the canonical last-wave moment on the SHUTTLE LOOP */
export function runCanonicalCover(world) {
  const { state } = world;
  world.reset();
  applyArc(world, 11, BOOK11, LEDGER11);
  world.startWave(12);
  state.banner = null;
  state.phase = 'active';
  state.novaT = 4.6;
  state.spawnT = -2.4;

  // The staged cast. The three `held` foes are never
  const bulwark = place(world, 'bulwark', 1150, 650);
  const darter = place(world, 'darter', 130, 120);
  const finalMini = place(world, 'mini', 874, 202);
  const held = new Set([bulwark, darter, finalMini]);
  place(world, 'splitter', 560, 252);
  for (const [x, y] of [[810, 395], [832, 382], [854, 369]]) place(world, 'mini', x, y);
  for (const [x, y] of [[612, 562], [630, 582], [648, 602]]) place(world, 'mini', x, y);
  place(world, 'splitter', 905, 470);
  place(world, 'splitter', 935, 520);
  place(world, 'splitter', 960, 430);

  // THE TALLER starts at the cradle's north-west edge
  const HOME = { x: 575, y: 445 };
  const FRONT = { x: 545, y: 478 };
  state.player.x = HOME.x;
  state.player.y = HOME.y;
  state.fireT = 0.3;

  const ctl = { move: { x: 0, y: 0 }, aim: { x: 800, y: 350 }, firing: false, nova: false };
  const aimNearest = () => {
    let best = null;
    let bestD = Infinity;
    for (const foe of state.foes) {
      if (foe.dead || held.has(foe)) continue;
      const d = Math.hypot(foe.x - state.coreX, foe.y - state.coreY);
      if (d < bestD) { bestD = d; best = foe; }
    }
    if (best) { ctl.aim.x = best.x; ctl.aim.y = best.y; }
  };

  let beat = 'out';
  let homeDraws = 0;
  let holdT = 0;
  let stokedT = 0;
  for (let i = 0; i < 420; i += 1) {
    if (beat === 'out') {
      ctl.firing = false;
      if (toward(state, ctl, FRONT.x, FRONT.y)) beat = 'fight1';
    } else if (beat === 'fight1') {
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.firing = state.scoop > 0;
      aimNearest();
      if (state.scoop <= 0) { beat = 'home'; homeDraws = state.scoopsDrawn; }
    } else if (beat === 'home') {
      ctl.firing = false;
      toward(state, ctl, HOME.x, HOME.y);
      if (state.scoopsDrawn > homeDraws) beat = 'out2';
    } else if (beat === 'out2') {
      ctl.firing = false;
      if (toward(state, ctl, FRONT.x, FRONT.y)) beat = 'fight2';
    } else if (beat === 'fight2') {
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.firing = state.scoop > 5;
      aimNearest();
      if (state.scoop <= 5) beat = 'hold';
    } else if (beat === 'hold') {
      ctl.firing = false;
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.aim.x = finalMini.x;
      ctl.aim.y = finalMini.y;
      holdT += 1;
      if (holdT >= 74) beat = 'last';
    } else if (beat === 'last') {
      // The take's last kill: the mini only.
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.aim.x = finalMini.x;
      ctl.aim.y = finalMini.y;
      ctl.firing = state.scoop > 4;
      if (finalMini.dead) { beat = 'home2'; homeDraws = state.scoopsDrawn; }
    } else if (beat === 'home2') {
      // The trip home: bank the pot, draw full.
      ctl.firing = false;
      toward(state, ctl, HOME.x, HOME.y);
      if (state.scoopsDrawn > homeDraws) { beat = 'stoked'; stokedT = 0; }
    } else { // stoked: frozen a breath after the draw, flame at full
      ctl.firing = false;
      ctl.move.x = 0; ctl.move.y = 0;
      aimNearest();
      stokedT += 1;
    }
    world.step(STEP, ctl);
    if (state.over) break;
    if (beat === 'stoked' && stokedT >= 3) break;
  }

  // Freeze-frame edit: trim the graze stack past four.
  if (state.floaters.length > 4) {
    state.floaters = state.floaters.filter((f) => !f.text.startsWith('GRAZE +') && !f.text.startsWith('CHAIN ×'));
  }

  state.headline = { text: 'EMBER SURGE', sub: 'SCOOPS DRAW 8 · EVERY THROW PAYS DOUBLE', color: '#ffb02e' };
  state.heroScale = 1.5;
  state.cam = { x: 672, y: 418, z: 1.42 };
  clampToCam(state);
  for (const drop of state.drops) drop.labelT = 0;

  return snapshot(state);
}

/** Play the canonical boss moment: wave 10 */
export function runCanonicalBoss(world) {
  const { state } = world;
  world.reset();
  applyArc(world, 9, BOOK9, LEDGER9);
  world.startWave(10);
  state.banner = null;
  state.phase = 'active';
  state.novaT = 3.2;
  state.spawnT = -1.4;

  // The Maw, posed west where the frame reads it
  const maw = state.foes.find((f) => f.type === 'maw');
  maw.x = 285;
  maw.y = 300;
  maw.modeT = 1.0;

  place(world, 'splitter', 900, 300);
  place(world, 'mini', 955, 385);
  place(world, 'mini', 885, 475);
  place(world, 'darter', 1120, 180);
  const bulwark = place(world, 'bulwark', 1120, 120);

  state.player.x = 720;
  state.player.y = 540;
  state.fireT = 0.1;

  const ctl = { move: { x: 0, y: 0 }, aim: { x: 900, y: 300 }, firing: true, nova: false };
  for (let i = 0; i < BOSS_STEPS; i += 1) {
    if (i >= 152) {
      // The charge is spent and the Maw sits in recover: walk north
      ctl.firing = false;
      toward(state, ctl, 600, 515);
    } else if (i >= 115) {
      ctl.firing = false;
      toward(state, ctl, 595, 575);
    } else if (i >= 95) {
      ctl.firing = false;
      toward(state, ctl, 660, 480);
    } else {
      ctl.firing = state.scoop > 0;
      let best = null;
      let bestD = Infinity;
      for (const foe of state.foes) {
        if (foe.dead || foe.type === 'maw' || foe === bulwark || (foe.x < 700 && foe.y < 340)) continue;
        const d = Math.hypot(foe.x - state.coreX, foe.y - state.coreY);
        if (d < bestD) { bestD = d; best = foe; }
      }
      if (best) { ctl.aim.x = best.x; ctl.aim.y = best.y; }
    }
    world.step(STEP, ctl);
    if (state.over) break;
  }

  maw.hp = 34;
  maw.labelT = 2.8;
  bulwark.labelT = 2.8;
  state.heroScale = 1.5;
  state.cam = { x: 620, y: 415, z: 1.35 };
  clampToCam(state);

  return snapshot(state);
}

/** Stage one named scene into the world */
export function stageShot(name, world) {
  const { state } = world;
  if (name === 'start' || name === 'title') {
    world.reset();
    state.spawnQueue = [];
    state.banner = null;
    state.phase = 'active';
    state.foes = [];
    return 'title';
  }
  if (name === 'boss') {
    runCanonicalBoss(world);
    return 'play';
  }
  if (name === 'dashboard' || name === 'wave') {
    runCanonicalCover(world);
    return 'dashboard';
  }
  if (name === 'gameover' || name === 'over') {
    const snap = runCanonicalCover(world);
    state.ledger.kills += 3600;
    state.ledger.chain += 1900;
    state.ledger.surge += 730;
    state.ledger.grazes += 150;
    state.potBanked += (snap.pot + 6380 - 150) + 10400;
    state.potBanks += 10;
    state.guardsEarned += 1;
    state.guardsSpent += 1;
    state.bestTrip = Math.max(state.bestTrip, 10400);
    state.potSpilled += 150;
    state.pot = 0;
    state.embersThrown += 41;
    state.scoopsDrawn += 6;
    state.tripsHome += 6;
    state.surgeKills += 12;
    state.surgeWindows += 1;
    state.incidents.push(
      { kind: 'HURT', wave: 12, actor: 'DARTER', type: 'darter', x: 1120, y: 650, cost: 1, potLost: 0, time: snap.time + 70 },
      { kind: 'BITE', wave: 12, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 0, time: snap.time + 96 },
      { kind: 'BITE', wave: 12, actor: 'BULWARK', type: 'bulwark', x: 640, y: 420, cost: 12, potLost: 0, time: snap.time + 121 },
      { kind: 'BITE', wave: 12, actor: 'DARTER', type: 'darter', x: 612, y: 380, cost: 5, potLost: 150, time: snap.time + 138 },
    );
    state.killer = { type: 'darter', x: 612, y: 380, action: 'BIT THE CORE' };
    Object.assign(state, {
      wave: 12, formation: formationNameFor(12),
      score: snap.score + 6230, kills: snap.kills + 49, grazes: snap.grazes + 6,
      shotsFired: snap.shotsFired + 278, shotsHit: snap.shotsHit + 188,
      dryBest: 9.4,
      core: 0, lives: 1, over: true,
      overReason: 'THE CORE WENT DARK',
      overDetail: 'A Gloom reached the flame and swallowed it.',
      finalTime: snap.time + 138,
    });
    state.player.x = 1120;
    state.player.y = 650;
    state.floaters = [];
    state.headline = null;
    state.heroScale = 1;
    state.cam = null;
    for (const foe of state.foes) {
      foe.labelT = 0;
      foe.flashT = 0;
      if (foe.type === 'maw') { foe.mode = 'stalk'; foe.modeT = 9; }
    }
    return 'over';
  }
  runCanonicalCover(world);
  return 'play';
}
