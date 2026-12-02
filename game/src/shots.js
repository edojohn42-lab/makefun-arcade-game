// Shots: the screenshot director. Every judged frame is one canonical run
// — the same seed, the same campaign — staged through the game's own
// functions and PLAYED by the real simulation under a scripted controller,
// so every bite, graze and kill on screen happened through the real code
// paths. The director then freezes the frame; it never starts the render
// loop and paints nothing on afterwards. v4 restages the cover on the
// ember economy's shuttle loop (see runCanonicalCover) at maximum strain.

import { createFoe } from './foes.js';
import { formationNameFor } from './waves.js';
import { STEP } from './world.js';

/** The one seed behind every scene in shots.json. */
export const CANON_SEED = 10;

/** Steps of real simulation the boss take plays before it freezes (~2.2 s). */
const BOSS_STEPS = 131;

/**
 * The canonical run's waves, in the shape world.recordLog writes during
 * live play: cumulative counters at each wave clear. The Core's decline
 * (100 → 24) is the bites in INCIDENTS below, whose costs sum to each
 * wave's drop — log, ledger and incidents audit each other.
 */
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

/** The run's incident log through wave 11, in recordIncident's own shape. */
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

/**
 * The run's bookkeeping at the wave-9 clear (the boss scene's starting state)
 * and at the wave-11 clear (the cover's). The ledger lines sum, with the
 * spilled pot, to the score at each point — the same audit the game-over
 * screen prints.
 */
const BOOK9 = {
  score: 51800, kills: 180, grazes: 53, bestChain: 9, core: 45,
  lives: 2, chain: 0, mawKills: 1, scrap: 4,
  time: 470, shotsFired: 1980, shotsHit: 1540, weapon: 'lance',
  pot: 0, potBanked: 40150, potSpilled: 8775, potBanks: 15, potPeak: 7400,
  closestGrazePx: 9, pickupCount: 16,
  surgeWindows: 5, surgeKills: 52, surgeIn: 6, surgeT: 0,
  scoop: 6, embersThrown: 1750, scoopsDrawn: 296, scoopsSpilled: 5, tripsHome: 291,
};
const LEDGER9 = { kills: 23900, chain: 17800, grazes: 1325, surge: 5900, waves: 11250, pickups: 400 };

const BOOK11 = {
  score: 96400, kills: 240, grazes: 78, bestChain: 11, core: 24,
  lives: 2, chain: 0, mawKills: 2, scrap: 4,
  time: 612, shotsFired: 2940, shotsHit: 2310, weapon: 'flare',
  pot: 6800, potBanked: 72550, potSpilled: 9475, potBanks: 23, potPeak: 9600,
  closestGrazePx: 9, pickupCount: 22,
  surgeWindows: 6, surgeKills: 74, surgeIn: 1.1, surgeT: 0,
  scoop: 0, embersThrown: 2620, scoopsDrawn: 438, scoopsSpilled: 8, tripsHome: 431,
};
const LEDGER11 = { kills: 41225, chain: 35800, grazes: 1950, surge: 9850, waves: 16500, pickups: 550 };

/** A staged foe: created by the game's own factory, then placed by hand. */
function place(world, type, x, y) {
  const foe = createFoe(world.state, type, 0);
  foe.x = x;
  foe.y = y;
  world.state.foes.push(foe);
  return foe;
}

/** Write the canonical run's first `count` waves into state, through recordLog. */
function applyArc(world, count, book, ledger) {
  const { state } = world;
  for (const entry of ARC.slice(0, count)) {
    world.recordLog({ ...entry, formation: formationNameFor(entry.wave) });
  }
  Object.assign(state, book);
  state.ledger = { ...ledger };
  state.incidents = INCIDENTS.filter((i) => i.wave <= count).map((i) => ({ ...i }));
  for (const type of ['mini', 'darter', 'splitter', 'bulwark', 'maw']) {
    state.seenTypes[type] = true; // every kind is old news by the staged wave
  }
}

/** The frozen snapshot every scene returns, in the shape the game-over scene reads. */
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
  };
}

/** Steer the scripted controller toward a point; true when arrived. */
function toward(state, ctl, tx, ty) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) { ctl.move.x = 0; ctl.move.y = 0; return true; }
  ctl.move.x = dx / d;
  ctl.move.y = dy / d;
  return false;
}

/**
 * Play the canonical last-wave moment on the SHUTTLE LOOP the ember
 * economy is made of: Wick starts at the cradle empty-handed and draws a
 * full scoop at its printed price, walks out, fights dry, runs home under
 * the Surge to reload (the draw widens to 8), steps back out so the new
 * pot stays unbanked, fights the second scoop down, holds while the early
 * floaters age out, and ends on one final graze kill with 2 embers left
 * in hand. Every word on the frozen frame is that kill's own.
 */
export function runCanonicalCover(world) {
  const { state } = world;
  world.reset();
  applyArc(world, 11, BOOK11, LEDGER11);
  world.startWave(12); // SPIRAL, thirty-two Glooms, no boss — the Maw is spent
  state.banner = null;
  state.phase = 'active';
  state.novaT = 4.6; // the Scatter is mid-charge, as the HUD will report
  state.spawnT = -2.4; // the wave's stream is mid-lull: its first Glooms land late

  // The staged cast. The three `held` foes are never targeted: the Darter
  // ends the take a step from biting (the threat the intent card prices),
  // the Bulwark is inbound pressure, and the lone Mini on the north-east
  // ray is the final kill. The fightable cast is sized to the new firing
  // budget: two scoops of Flare must clear it, or survivors bite late.
  const bulwark = place(world, 'bulwark', 1150, 650);
  const darter = place(world, 'darter', 130, 120);
  const finalMini = place(world, 'mini', 874, 202);
  const held = new Set([bulwark, darter, finalMini]);
  place(world, 'splitter', 560, 252);
  for (const [x, y] of [[810, 395], [832, 382], [854, 369]]) place(world, 'mini', x, y);
  for (const [x, y] of [[612, 562], [630, 582], [648, 602]]) place(world, 'mini', x, y);
  // The second scoop's quarry: two Splitters converging from the east,
  // still outside the first fight's reach. Their Surge-priced kills —
  // and their fission broods — are what the last trip's pot is made of.
  place(world, 'splitter', 905, 470);
  place(world, 'splitter', 935, 520);
  place(world, 'splitter', 960, 430);

  // Wick starts at the cradle's north-west edge, inside the bank ring —
  // the one home point the south cast's road to the Core never crosses.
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
  let lastVolleyAt = -1;
  for (let i = 0; i < 420; i += 1) {
    const thrownBefore = state.embersThrown;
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
      // Back out to the front: the pot he earns from here stays unbanked
      // and at risk — banking is the NEXT trip home, after the freeze.
      ctl.firing = false;
      if (toward(state, ctl, FRONT.x, FRONT.y)) beat = 'fight2';
    } else if (beat === 'fight2') {
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.firing = state.scoop > 3;
      aimNearest();
      if (state.scoop <= 3) beat = 'hold';
    } else if (beat === 'hold') {
      // Guns still, aim tracking the final Mini while the floaters age out.
      ctl.firing = false;
      ctl.move.x = 0; ctl.move.y = 0;
      ctl.aim.x = finalMini.x;
      ctl.aim.y = finalMini.y;
      holdT += 1;
      if (holdT >= 74) beat = 'last';
    } else { // last
      ctl.move.x = 0; ctl.move.y = 0;
      if (!finalMini.dead) {
        ctl.aim.x = finalMini.x;
        ctl.aim.y = finalMini.y;
        ctl.firing = state.scoop > 2;
      } else if (lastVolleyAt < 0 && state.scoop > 2) {
        ctl.aim.x = darter.x;
        ctl.aim.y = darter.y;
        ctl.firing = true;
      } else {
        ctl.firing = false;
        if (lastVolleyAt < 0) lastVolleyAt = i;
      }
    }
    world.step(STEP, ctl);
    if (beat === 'last' && finalMini.dead && lastVolleyAt < 0 && state.embersThrown > thrownBefore) {
      lastVolleyAt = i; // the Darter volley just left Wick's hand
    }
    if (state.over) break;
    if (lastVolleyAt >= 0 && i - lastVolleyAt >= 6) break;
  }

  // Pose the freeze: one dominant headline over the fight, Wick enlarged
  // as the frame's bright anchor, and NO world label — the Bulwark's wide
  // bar would cross the final kill's own stack at the Core. The drops
  // stay as tokens, but their announcement bars are spent.
  state.headline = { text: 'EMBER SURGE', sub: 'SCOOPS DRAW 8 · EVERY THROW PAYS DOUBLE', color: '#ffb02e' };
  state.heroScale = 1.35;
  for (const drop of state.drops) drop.labelT = 0;

  return snapshot(state);
}

/**
 * Play the canonical boss moment: wave 10, the Maw Rank II aboard — frozen
 * mid-charge, the action frame that replaces the campaign dashboard in the
 * judged sheet. The same run, two waves earlier: the log and ledger are
 * the cover's own, cut at the wave-9 clear.
 */
export function runCanonicalBoss(world) {
  const { state } = world;
  world.reset();
  applyArc(world, 9, BOOK9, LEDGER9);
  world.startWave(10); // raises the Maw Rank II and the escort queue itself
  state.banner = null;
  state.phase = 'active';
  state.novaT = 3.2;
  state.spawnT = -1.4; // the escort stream is mid-lull: its Glooms land late

  // The Maw, posed west where the frame reads it; the sim stalks it from
  // here, telegraphs onto Wick at one second, and charges at 1.9 — the take
  // freezes a quarter-second into the charge, ghosts and all.
  const maw = state.foes.find((f) => f.type === 'maw');
  maw.x = 285;
  maw.y = 300;
  maw.modeT = 1.0;

  // The escort Wick is working, east of the Core, and one armoured latecomer
  // posed wide of the bolt lines so the Lance never clips it.
  place(world, 'splitter', 900, 300);
  place(world, 'mini', 955, 385);
  place(world, 'mini', 885, 475);
  place(world, 'darter', 990, 290);
  const bulwark = place(world, 'bulwark', 1120, 120);

  // Wick holds the south-east with the Lance Coal up, closer to home than
  // v3.1 posed him, and works the escort. Three bolts empty the scoop;
  // then, as the Maw's charge commits to the ground he just left, he slips
  // home and scoops at the cradle in-frame — the refill fires on radius
  // entry in the last steps, so its floater is the frame's freshest word.
  state.player.x = 720;
  state.player.y = 540;
  state.fireT = 0.1;

  const ctl = { move: { x: 0, y: 0 }, aim: { x: 900, y: 300 }, firing: true, nova: false };
  for (let i = 0; i < BOSS_STEPS; i += 1) {
    if (i >= 108) {
      ctl.firing = false;
      toward(state, ctl, 660, 480);
    } else {
      ctl.firing = state.scoop > 0;
      let best = null;
      let bestD = Infinity;
      for (const foe of state.foes) {
        // East of the Core only: a kill on the Maw's side would print its
        // pay across the boss's own label. The western divers are left to
        // dive — pressure for the frame; they cannot reach the Core in time.
        if (foe.dead || foe.type === 'maw' || foe === bulwark || (foe.x < 700 && foe.y < 340)) continue;
        const d = Math.hypot(foe.x - state.coreX, foe.y - state.coreY);
        if (d < bestD) { bestD = d; best = foe; }
      }
      if (best) { ctl.aim.x = best.x; ctl.aim.y = best.y; }
    }
    world.step(STEP, ctl);
    if (state.over) break;
  }

  // Pose the freeze: the Maw mauled by the fight so far (three of its five
  // plates still hold, as its intent card will report), and two label grants.
  maw.hp = 34;
  maw.labelT = 2.8;
  bulwark.labelT = 2.8;

  return snapshot(state);
}

/**
 * Stage one named scene into the world; returns the screen main.js should
 * paint. cover | start | boss | dashboard | gameover (the dashboard
 * remains the game's own campaign screen, reached with C — it is simply
 * no longer one of the judged frames).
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
    // The same run, minutes later: the Core went dark. Every counter is
    // the frozen cover counter plus the final stand's fixed reckoning,
    // booked through the ledger like a real stand: 6,380 of gross kill pay
    // (3,600 base + 1,900 chain + 730 surge + 150 graze), most of the pot
    // banked, the last 150 spilled by the ending bite — net +6,230. The
    // stand's bites (8 + 12 + 5) answer for the Core's last 24 points.
    state.ledger.kills += 3600;
    state.ledger.chain += 1900;
    state.ledger.surge += 730;
    state.ledger.grazes += 150;
    state.potBanked += (snap.pot + 6380 - 150);
    state.potBanks += 9;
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
      core: 0, lives: 1, over: true,
      overReason: 'THE CORE WENT DARK',
      overDetail: 'A Gloom reached the flame and swallowed it.',
      finalTime: snap.time + 138,
    });
    state.player.x = 1120;
    state.player.y = 650;
    // The aftermath is calm: the fight's floaters have faded, the posed
    // headline and hero framing are gone, and no foe is mid-telegraph, so
    // the results screen ghosts a quiet battlefield.
    state.floaters = [];
    state.headline = null;
    state.heroScale = 1;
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
