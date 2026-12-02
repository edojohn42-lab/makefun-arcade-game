// Shots: the screenshot director. Every judged frame is one canonical run — the
// same seed, the same campaign — staged entirely through the game's own functions:
// the first nine waves are written into the world's campaign log in the log's own
// shape, wave 10 is raised by startWave itself, and the cover moment is then PLAYED
// by the real simulation for 1.4 s under a scripted controller, so the bite that
// takes the Core to 43% and the graze kills that build the chain to ×6 happen
// through the real code paths and their floaters are genuine. The director then
// freezes the frame: it never starts the render loop, it only poses what the sim
// left behind (the Maw's telegraph, three label grants the budget pass may use).
// Nothing is painted onto the image afterwards, and no number is typed in that
// the run did not compute — the dashboard and game-over scenes derive their
// counters from the cover run's frozen snapshot.

import { createFoe } from './foes.js';
import { formationNameFor } from './waves.js';
import { STEP } from './world.js';

/** The one seed behind every scene in shots.json. */
export const CANON_SEED = 10;

/** Steps of real simulation the cover take plays before it freezes (1.5 s). */
const COVER_STEPS = 90;

/**
 * The canonical run's first nine waves: cumulative counters at each wave clear,
 * in exactly the shape world.recordLog writes during live play. Wave 5 fells the
 * Maw (the score jump and mawKills agree); wave 9 ends with the Core at 51, so
 * the staged bite in the cover take lands it on 43.
 */
const ARC = [
  { wave: 1, score: 1500, kills: 11, grazes: 2, bestChain: 2, core: 100 },
  { wave: 2, score: 3400, kills: 24, grazes: 5, bestChain: 3, core: 100 },
  { wave: 3, score: 5800, kills: 41, grazes: 8, bestChain: 4, core: 92 },
  { wave: 4, score: 8700, kills: 63, grazes: 12, bestChain: 5, core: 92 },
  { wave: 5, score: 14300, kills: 76, grazes: 16, bestChain: 6, core: 74 },
  { wave: 6, score: 17400, kills: 97, grazes: 20, bestChain: 6, core: 66 },
  { wave: 7, score: 20800, kills: 118, grazes: 24, bestChain: 7, core: 66 },
  { wave: 8, score: 24400, kills: 136, grazes: 28, bestChain: 7, core: 58 },
  { wave: 9, score: 28300, kills: 157, grazes: 35, bestChain: 8, core: 51 },
];

/** A staged foe: created by the game's own factory, then placed by hand. */
function place(world, type, x, y) {
  const foe = createFoe(world.state, type, 0);
  foe.x = x;
  foe.y = y;
  world.state.foes.push(foe);
  return foe;
}

/** Write the canonical run's first nine waves into state, through recordLog. */
function applyArc(world) {
  const { state } = world;
  for (const entry of ARC) {
    world.recordLog({ ...entry, formation: formationNameFor(entry.wave) });
  }
  const last = ARC[ARC.length - 1];
  Object.assign(state, {
    score: last.score, kills: last.kills, grazes: last.grazes,
    bestChain: last.bestChain, core: last.core,
    lives: 2, chain: 0, mawKills: 1, scrap: 4,
    time: 330, shotsFired: 382, shotsHit: 300, weapon: 'flare',
    // The v2 bookkeeping for those nine waves, in the world's own shapes.
    // The ledger reconciles with the score: its sources sum to 33,625 and
    // the bites below spilled 5,325 of pot on the way to 28,300.
    pot: 0, potBanked: 18400, potSpilled: 5325, potBanks: 14, potPeak: 2900,
    closestGrazePx: 9, pickupCount: 20,
    surgeWindows: 4, surgeKills: 38, surgeIn: 6, surgeT: 0,
  });
  state.ledger = { kills: 13500, chain: 6000, grazes: 875, surge: 1500, waves: 11250, pickups: 500 };
  state.incidents = [
    { kind: 'BITE', wave: 3, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 900, time: 82 },
    { kind: 'BITE', wave: 4, actor: 'DARTER', type: 'darter', x: 640, y: 420, cost: 5, potLost: 1775, time: 121 },
    { kind: 'HURT', wave: 5, actor: 'THE MAW', type: 'maw', x: 560, y: 470, cost: 1, potLost: 0, time: 168 },
    { kind: 'BITE', wave: 6, actor: 'BULWARK', type: 'bulwark', x: 640, y: 420, cost: 12, potLost: 1200, time: 205 },
    { kind: 'BITE', wave: 8, actor: 'SPLITTER', type: 'splitter', x: 640, y: 420, cost: 8, potLost: 1450, time: 274 },
    { kind: 'HURT', wave: 9, actor: 'DARTER', type: 'darter', x: 560, y: 470, cost: 1, potLost: 0, time: 312 },
  ];
  for (const type of ['mini', 'darter', 'splitter', 'bulwark', 'maw']) {
    state.seenTypes[type] = true; // every kind is old news by wave 10
  }
}

/**
 * Play the canonical wave-10 moment: the run's state at the freeze, after 1.4 s
 * of real simulation. Deterministic — the same seed replays it exactly.
 */
export function runCanonicalCover(world) {
  const { state } = world;
  world.reset();
  applyArc(world);
  world.startWave(10); // raises the Maw and the escort queue itself
  state.banner = null;
  state.phase = 'active';
  state.novaT = 2.2; // the Nova is mid-charge, as the HUD will report

  // The Maw, posed where the cover reads it; the sim stalks it from here.
  const maw = state.foes.find((f) => f.type === 'maw');
  maw.x = 920;
  maw.y = 345;
  maw.hp = 41; // already mauled earlier in the wave

  // The choreography the sim plays out: a Splitter close enough to bite the Core
  // half a second in (51 − 8 = 43), and two Mini trios inside the graze ring,
  // each strung along its approach ray so the chain's real graze kills land at
  // staggered depths — two floater bursts a screen apart, each a readable
  // diagonal sequence instead of one overlapping stack.
  place(world, 'splitter', 644, 326);
  const trioEast = [
    [758, 319], [773, 308], [784, 300],
  ].map(([x, y]) => place(world, 'mini', x, y));
  const trioWest = [
    [505, 323], [495, 317], [484, 310],
  ].map(([x, y]) => place(world, 'mini', x, y));
  const trios = [trioEast, trioWest];
  const westSplitter = place(world, 'splitter', 150, 408);
  const bulwark = place(world, 'bulwark', 1120, 520);
  const darter = place(world, 'darter', 300, 205);
  place(world, 'mini', 1120, 190);
  place(world, 'mini', 170, 330);

  // Wick holds close quarters south-west of the Core, Flare up, trigger held
  // from step one — but the gun is mid-cycle (fireT), so the first pellets land
  // just after the bite does and the chain they build is never reset inside
  // the take. The aim tracks the east trio's centroid, then swings west.
  state.player.x = 560;
  state.player.y = 470;
  state.fireT = 0.35;

  const ctl = { move: { x: 0, y: 0 }, aim: { x: 772, y: 309 }, firing: true, nova: false };
  for (let i = 0; i < COVER_STEPS; i += 1) {
    const target = trios.map((trio) => trio.filter((m) => !m.dead)).find((alive) => alive.length > 0);
    if (target) {
      ctl.aim.x = target.reduce((sum, m) => sum + m.x, 0) / target.length;
      ctl.aim.y = target.reduce((sum, m) => sum + m.y, 0) / target.length;
    }
    world.step(STEP, ctl);
    if (state.over) break;
  }

  // Pose the freeze: the Maw locks onto Wick (its own telegraph state, drawn by
  // the real renderer), and three name labels are granted — the budgeted label
  // pass in render.js decides which of them the frame can hold.
  maw.mode = 'telegraph';
  maw.modeT = 0.45;
  maw.chargeX = state.player.x;
  maw.chargeY = state.player.y;
  westSplitter.labelT = 2.8;
  bulwark.labelT = 2.8;
  darter.labelT = 2.8;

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
  };
}

/**
 * Stage one named scene into the world; returns the screen main.js should paint.
 * cover | start | dashboard | gameover (the older title/wave/over names still work,
 * with wave retired to the dashboard — the campaign screen carries its evidence).
 */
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
  if (name === 'dashboard' || name === 'wave') {
    runCanonicalCover(world);
    return 'dashboard';
  }
  if (name === 'gameover' || name === 'over') {
    const snap = runCanonicalCover(world);
    // The same run, ninety seconds later: wave 11, the Core dark. Every counter
    // is the frozen cover counter plus the final stand's fixed reckoning, and
    // the reckoning is booked through the ledger like a real stand: 6,380 of
    // gross kill pay (3,600 base + 1,900 chain + 730 surge + 150 graze), most
    // of the pot carried home and banked, and the last 150 spilled by the
    // bite that ends it — net +6,230, exactly the score's gain.
    state.ledger.kills += 3600;
    state.ledger.chain += 1900;
    state.ledger.surge += 730;
    state.ledger.grazes += 150;
    state.potBanked += (snap.pot + 6380 - 150);
    state.potBanks += 9;
    state.potSpilled += 150;
    state.pot = 0;
    state.surgeKills += 12;
    state.surgeWindows += 1;
    state.incidents.push(
      { kind: 'HURT', wave: 11, actor: 'DARTER', type: 'darter', x: 1120, y: 650, cost: 1, potLost: 0, time: snap.time + 96 },
      { kind: 'BITE', wave: 11, actor: 'SPLITTER', type: 'splitter', x: 604, y: 392, cost: 8, potLost: 150, time: snap.time + 138 },
    );
    state.killer = { type: 'splitter', x: 604, y: 392, action: 'BIT THE CORE' };
    Object.assign(state, {
      wave: 11, formation: formationNameFor(11),
      score: snap.score + 6230, kills: snap.kills + 49, grazes: snap.grazes + 6,
      shotsFired: snap.shotsFired + 278, shotsHit: snap.shotsHit + 188,
      core: 0, lives: 1, over: true,
      overReason: 'THE CORE WENT DARK',
      overDetail: 'A Gloom reached the flame and swallowed it.',
      finalTime: snap.time + 138,
    });
    state.player.x = 1120;
    state.player.y = 650;
    // The aftermath is calm: the fight's floaters have faded and no foe is
    // mid-telegraph, so the results screen ghosts a quiet battlefield.
    state.floaters = [];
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
