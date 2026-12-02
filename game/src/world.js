// World: EMBERCORE's state and rules. One state object holds the whole
// run and step() advances it in fixed 1/60 s steps. Scoring lives here:
// base × CHAIN, doubled in an EMBER SURGE; a kill near the Core is a
// measured GRAZE. Kill pay accrues in the POT — at risk until Wick carries
// it home to bank; a bite spills it. Wick's ammunition is the EMBER
// ECONOMY (the SCOOP constants): he throws embers drawn from the Core he
// defends. Every point is booked into the ledger, every bite or hurt into
// the incident log, so the game-over screen is an audit.

import { buildWave, formationNameFor } from './waves.js';
import { createFoe, updateFoe, platesLeft, FOE_TYPES } from './foes.js';
import { fireWeapon, fireScatter, updateBullets, updateDrops, spawnDrop, damageNow } from './weapons.js';

export const STEP = 1 / 60;

/** The arena's heart: every foe walks here, every graze is measured from here. */
export const CORE_X = 640;
export const CORE_Y = 408;
export const CORE_R = 36;

/** A kill inside this radius of the Core counts as a graze. */
export const GRAZE_R = 178;

/**
 * The pot: kill pay waits unbanked until Wick stands at the Core. The
 * radius is the cradle plus a body's width — home is a real trip into
 * the danger ring, and (v4) the same trip reloads the scoop.
 */
export const BANK_R = 84;

/**
 * THE EMBER ECONOMY: Wick carries no gun and no ammunition of his own. He
 * scoops embers from the Core — the flame he defends is his magazine —
 * and throws them. A full draw costs the Core SCOOP_DRAW_COST integrity:
 * the defence budget and the ammo budget are one number. In a Surge a
 * scoop draws wider. Wave clears rekindle the Core.
 */
export const SCOOP_CAP = 6;
export const SCOOP_SURGE_CAP = 8;
export const SCOOP_DRAW_COST = 2;
export const REKINDLE = 6;

/** How many embers a scoop holds right now (the Surge flares it wider). */
export function scoopCap(state) {
  return state.surgeT > 0 ? SCOOP_SURGE_CAP : SCOOP_CAP;
}

/**
 * EMBER SURGE — the world's own hot window, on a timer no one buys: the
 * Glooms hasten and every kill pays double while it burns. First window at
 * 18 s, then one every 28 s, eight seconds each.
 */
export const SURGE_FIRST_AT = 18;
export const SURGE_EVERY = 28;
export const SURGE_SECONDS = 8;
export const SURGE_PAY = 2;

/** Wick's vitals. */
const PLAYER_R = 20;
const PLAYER_SPEED = 268;
const MAX_LIVES = 5;

/**
 * Scrap: the two-use resource every wreck can drop. It repairs the Core
 * or overcharges the throw — never both (see ui.js's scrap slip).
 */
export const REPAIR_COST = 3;
export const REPAIR_AMOUNT = 12;
export const OVERCHARGE_COST = 4;
export const OVERCHARGE_SECONDS = 10;

/** Deterministic RNG (mulberry32): the same seed always grows the same run. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    // Run counters — the game-over table reads these verbatim.
    score: 0, lives: 3, core: 100, chain: 0, bestChain: 0,
    kills: 0, grazes: 0, shotsFired: 0, shotsHit: 0, mawKills: 0,
    scrap: 0, stopT: 0,
    // The pot and its bookkeeping: unbanked kill pay, what Wick has secured,
    // what bites have spilled, and the closest graze's measured margin.
    pot: 0, potBanked: 0, potSpilled: 0, potBanks: 0, potPeak: 0,
    closestGrazePx: Infinity, pickupCount: 0,
    // The ember economy: embers in Wick's hands right now, and the run's
    // shuttle bookkeeping — thrown, drawn, spilled, and trips home. Wick
    // starts with a full scoop, fresh from the cradle.
    scoop: SCOOP_CAP, atHome: false,
    embersThrown: 0, scoopsDrawn: 0, scoopsSpilled: 0, tripsHome: 0,
    // The score ledger: every point booked to the source that produced it.
    // Final score = kills + chain + grazes + surge + waves + pickups − spilled.
    ledger: { kills: 0, chain: 0, grazes: 0, surge: 0, waves: 0, pickups: 0 },
    // Ember Surge state: countdown to the next window, seconds left in this one.
    surgeIn: SURGE_FIRST_AT, surgeT: 0, surgeWindows: 0, surgeKills: 0,
    // The incident log: every Core bite and every hurt, in order, with the
    // wave, the actor and what it cost. The game-over cause list reads this.
    incidents: [],
    killer: null,
    // The campaign ledger: one entry per cleared wave, written at the clear.
    // The campaign screen is a view over this log, never a separate record.
    log: [],
    wave: 0, phase: 'banner', phaseT: 0, spawnT: 0,
    formation: '', nextFormation: '', bossHp: 0,
    coreX: CORE_X, coreY: CORE_Y, coreR: CORE_R,
    player: { x: CORE_X, y: 580, r: PLAYER_R, face: -Math.PI / 2, invulnT: 0, oilT: 0, lensT: 0, chargeT: 0 },
    aimX: CORE_X, aimY: 300,
    weapon: 'flare', fireT: 0, novaT: 0, novaFxT: 0,
    foes: [], bullets: [], drops: [], floaters: [], particles: [],
    spawnQueue: [],
    banner: null,
    shake: 0, flashT: 0,
    over: false, overReason: '', overDetail: '',
    lastHurt: '',
    seenTypes: {},
    cues: [],
    announce: '',
  };

  function cue(name) { state.cues.push(name); }

  function addFloater(x, y, text, color, size = 22) {
    // Spread the stack: a floater whose line would cross a fresh
    // neighbour's steps down one line per conflict — a staircase of
    // words, never a tangled pile. Widths are estimated from the string.
    const half = (text.length * size * 0.34) / 2;
    let yy = y;
    for (let step = 0; step < 9; step += 1) {
      const clash = state.floaters.some((f) => {
        if (f.age >= 1.05 || Math.abs(f.y - yy) >= 46) return false;
        const fHalf = (f.text.length * f.size * 0.34) / 2;
        return Math.abs(f.x - x) < half + fHalf + 12;
      });
      if (!clash) break;
      yy += 30;
    }
    state.floaters.push({ x, y: yy, text, color, size, age: 0, life: 1.15 });
    if (state.floaters.length > 40) state.floaters.shift();
  }

  /**
   * The one event→words mapper: every piece of feedback — score, damage,
   * pickups, itemised costs, denials — is worded here in a single
   * vocabulary, so nothing ever happens silently.
   */
  function say(kind, x, y, data = {}) {
    // Colour discipline, one role per colour: amber speaks score, teal speaks
    // counters and information, red speaks danger, green speaks repair.
    const words = {
      kill: () => [`+${data.points.toLocaleString('en-US')}`, '#ffb02e', data.big ? 40 : 24],
      formula: () => [data.text, '#0e7c86', 18],
      graze: () => [data.text, '#0e7c86', 19],
      chain: () => [`CHAIN ×${data.mult}`, '#0e7c86', 19],
      chainLost: () => ['CHAIN LOST', '#e5484d', 24],
      bite: () => [`-${data.bite} CORE`, '#e5484d', 23],
      hit: () => [data.dmg >= 4 ? `-${data.dmg} · CLEAN HIT` : `-${data.dmg}`, '#2b2135', 15],
      hurt: () => [data.text, '#e5484d', 20],
      life: () => ['+1 LIFE', '#e5484d', 24],
      oil: () => ['OIL · SPEED UP', '#3d9970', 22],
      lens: () => ['LENS · DAMAGE ×2', '#0e7c86', 22],
      scrap: () => ['+1 SCRAP', '#c9973f', 20],
      repair: () => [`-${REPAIR_COST} SCRAP · CORE +${REPAIR_AMOUNT}`, '#3d9970', 20],
      overcharge: () => [`-${OVERCHARGE_COST} SCRAP · THROW OVERCHARGED`, '#0e7c86', 20],
      denied: () => [data.text, '#e5484d', 17],
      scatter: () => [`SCATTER — ${data.n} EMBERS`, '#e5484d', 30],
      scoop: () => [`SCOOPED ${data.drawn} · CORE −${data.cost}`, '#0e7c86', 20],
      scoopspill: () => [`SCOOP SPILLED — ${data.n} EMBERS LOST`, '#e5484d', 20],
      rekindle: () => [`THE CORE REKINDLES +${data.amount}`, '#3d9970', 20],
      waveclear: () => [`WAVE ${data.wave} CLEAR · +${data.bonus.toLocaleString('en-US')}`, '#ffb02e', 26],
      bosskill: () => ['THE MAW IS DOWN', '#ffb02e', 34],
      banked: () => [`POT BANKED +${data.amount.toLocaleString('en-US')}`, '#0e7c86', 24],
      potspill: () => [`POT SPILLED −${data.amount.toLocaleString('en-US')}`, '#e5484d', 24],
      surge: () => ['EMBER SURGE — KILLS PAY DOUBLE', '#ffb02e', 30],
      plate: () => [`PLATE BROKE · ${data.left} OF ${data.of} LEFT`, '#0e7c86', 21],
    }[kind];
    if (words) {
      const [text, color, size] = words();
      addFloater(x, y, text, color, size);
    }
  }

  function burst(x, y, color, count, speed = 190) {
    for (let i = 0; i < count; i += 1) {
      const a = rng() * Math.PI * 2;
      const v = (0.3 + rng() * 0.7) * speed;
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.45 + rng() * 0.3, color, size: 3 + rng() * 4 });
    }
  }

  /** Book one bite or hurt into the incident log the game-over screen audits. */
  function recordIncident(kind, foe, cost, potLost) {
    state.incidents.push({
      kind,
      wave: state.wave,
      actor: FOE_TYPES[foe.type].name,
      type: foe.type,
      x: foe.x,
      y: foe.y,
      cost,
      potLost: potLost || 0,
      time: state.time,
    });
  }

  function gameOver(reason, detail) {
    if (state.over) return;
    state.over = true;
    state.finalTime = state.time;
    state.overReason = reason;
    state.overDetail = detail;
    state.announce = `Game over. ${reason}. Final score ${state.score}.`;
    cue('gameover');
  }

  function biteCore(foe) {
    const bite = FOE_TYPES[foe.type].bite;
    state.core = Math.max(0, state.core - bite);
    // The bite spills the whole unbanked pot: greed's price, charged at once.
    const spilled = state.pot;
    if (spilled > 0) {
      state.score = Math.max(0, state.score - spilled);
      state.pot = 0;
      state.potSpilled += spilled;
      say('potspill', CORE_X, CORE_Y - 104, { amount: spilled });
    }
    if (state.chain > 0) say('chainLost', CORE_X, CORE_Y - 64);
    state.chain = 0;
    say('bite', CORE_X + 52, CORE_Y + 10, { bite });
    recordIncident('BITE', foe, bite, spilled);
    state.killer = { type: foe.type, x: foe.x, y: foe.y, action: 'BIT THE CORE' };
    state.shake = Math.max(state.shake, 7);
    state.flashT = 0.25;
    state.stopT = Math.max(state.stopT, 0.05); // hit-stop: a bite lands in the body
    cue('corehit');
    if (state.core <= 0) gameOver('THE CORE WENT DARK', 'A Gloom reached the flame and swallowed it.');
  }

  function hurtPlayer(why, actorType) {
    const p = state.player;
    if (p.invulnT > 0 || state.over) return;
    state.lives -= 1;
    p.invulnT = 2;
    state.lastHurt = why;
    if (actorType && FOE_TYPES[actorType]) {
      const actor = { type: actorType, x: p.x, y: p.y };
      recordIncident('HURT', actor, 1, 0);
      state.killer = { type: actorType, x: p.x, y: p.y, action: 'RAMMED WICK' };
    }
    state.announce = `${why}. ${state.lives} ${state.lives === 1 ? 'life' : 'lives'} left.`;
    // A hit while carrying spills the scoop: loose sparks, a ledger
    // line, and the trip home becomes a reload run too.
    if (state.scoop > 0) {
      say('scoopspill', p.x, p.y - 66, { n: state.scoop });
      burst(p.x, p.y, '#ffb02e', Math.min(18, 6 + state.scoop), 240);
      state.scoopsSpilled += 1;
      state.scoop = 0;
    }
    say('hurt', p.x, p.y - 40, { text: why });
    burst(p.x, p.y, '#e5484d', 14, 230);
    state.shake = Math.max(state.shake, 9);
    state.stopT = Math.max(state.stopT, 0.06); // hit-stop
    cue('hurt');
    if (state.lives <= 0) gameOver('WICK WAS OVERWHELMED', why.charAt(0).toUpperCase() + why.slice(1).toLowerCase() + '.');
  }

  function killFoe(foe) {
    foe.dead = true;
    state.kills += 1;
    const def = FOE_TYPES[foe.type];
    const distCore = Math.hypot(foe.x - CORE_X, foe.y - CORE_Y);
    const graze = distCore < GRAZE_R;
    // The graze is measured, not binary: pixels the foe had left before its
    // bite would have landed. The run remembers its closest save.
    const marginPx = Math.max(0, Math.round(distCore - CORE_R - foe.r * 0.55));
    let grazePay = 0;
    if (graze) {
      state.grazes += 1;
      state.chain += 1;
      state.bestChain = Math.max(state.bestChain, state.chain);
      state.closestGrazePx = Math.min(state.closestGrazePx, marginPx);
      grazePay = 25;
    }
    const mult = Math.min(9, Math.max(1, state.chain));
    const inSurge = state.surgeT > 0;
    if (inSurge) state.surgeKills += 1;
    // Book the pay by source, then print the arithmetic on the big floaters:
    // base, the chain's extra, the Surge's extra, and the graze's flat 25.
    const basePay = def.score;
    const chainPay = def.score * (mult - 1);
    const surgePay = inSurge ? def.score * mult * (SURGE_PAY - 1) : 0;
    const points = basePay + chainPay + surgePay + grazePay;
    state.ledger.kills += basePay;
    state.ledger.chain += chainPay;
    state.ledger.surge += surgePay;
    state.ledger.grazes += grazePay;
    state.score += points;
    state.pot += points;
    state.potPeak = Math.max(state.potPeak, state.pot);
    say('kill', foe.x, foe.y - foe.r - 6, { points, big: foe.type === 'maw' });
    // The arithmetic prints on the kills that carry it: the boss, the
    // armoured, anything a Surge doubled, and any single pay of 500+.
    if (foe.type === 'maw' || foe.type === 'bulwark' || inSurge || points >= 500) {
      const formula = `${basePay} × CHAIN ${mult}${inSurge ? ` × SURGE ${SURGE_PAY}` : ''}${graze ? ' + GRAZE 25' : ''} = ${points.toLocaleString('en-US')}`;
      say('formula', foe.x, foe.y - foe.r - 30, { text: formula });
    }
    if (graze) say('graze', foe.x, foe.y + 16, { text: `GRAZE +25 · ${marginPx} PX` });
    // The chain announces its milestones, not every link.
    if (graze && (mult === 3 || mult === 6 || mult === 9)) say('chain', foe.x, foe.y + 38, { mult });
    burst(foe.x, foe.y, foe.type === 'maw' ? '#ff7a1a' : '#3a2b4d', foe.type === 'maw' ? 46 : 10, foe.type === 'maw' ? 320 : 200);
    if (foe.type === 'splitter') {
      for (const off of [-26, 26]) {
        const mini = createFoe(state, 'mini', 0);
        mini.x = foe.x + off;
        mini.y = foe.y + (off > 0 ? 12 : -12);
        state.foes.push(mini);
      }
    }
    if (foe.type === 'maw') {
      state.mawKills += 1;
      state.shake = 14;
      state.stopT = Math.max(state.stopT, 0.12); // hit-stop: the boss dying is heavy
      say('bosskill', CORE_X, 210);
      cue('bosskill');
    } else {
      if (foe.type === 'bulwark') state.stopT = Math.max(state.stopT, 0.05); // hit-stop
      cue('kill');
    }
    // Drops: the Maw sheds three scrap; other wrecks drop a power-up roughly one
    // kill in nine (Hearts only while a life is missing), else scrap one in three.
    if (foe.type === 'maw') {
      for (const off of [-32, 0, 32]) {
        spawnDrop(state, 'scrap', foe.x + off, foe.y + (off === 0 ? 16 : -10), rng() * Math.PI * 2);
      }
    } else if (rng() < 0.11) {
      const roll = rng();
      const kind = state.lives < MAX_LIVES && roll < 0.16 ? 'heart' : roll < 0.58 ? 'oil' : 'lens';
      spawnDrop(state, kind, foe.x, foe.y, rng() * Math.PI * 2);
    } else if (rng() < 0.3) {
      spawnDrop(state, 'scrap', foe.x, foe.y, rng() * Math.PI * 2);
    }
  }

  function hitFoe(foe, bullet) {
    if (foe.dead) return;
    const dealt = bullet.kind === 'nova' ? bullet.dmg : damageNow(state, bullet.dmg);
    const platesBefore = platesLeft(foe);
    foe.hp -= dealt;
    foe.flashT = 0.09;
    const platesNow = platesLeft(foe);
    if (foe.hp > 0 && platesNow < platesBefore) {
      // A plate coming off the Maw is a scored event in its own words.
      say('plate', foe.x, foe.y - foe.r - 34, { left: platesNow, of: foe.plates });
      burst(foe.x, foe.y - foe.r * 0.4, '#c9973f', 12, 240);
    }
    if (foe.hp <= 0) killFoe(foe);
    else {
      // Tough foes report every hit in words — damage is never silent.
      if (foe.maxHp >= 3) say('hit', foe.x, foe.y - foe.r - 6, { dmg: dealt });
      cue('hit');
    }
  }

  function pickup(drop) {
    const p = state.player;
    if (drop.kind === 'scrap') {
      state.scrap += 1;
      say('scrap', p.x, p.y - 40);
      cue('pickup');
      return;
    }
    if (drop.kind === 'heart') {
      state.lives = Math.min(MAX_LIVES, state.lives + 1);
      say('life', p.x, p.y - 40);
    } else if (drop.kind === 'oil') {
      p.oilT = 12;
      say('oil', p.x, p.y - 40);
    } else {
      p.lensT = 12;
      say('lens', p.x, p.y - 40);
    }
    // Pickup pay is banked on the spot — it never waits in the pot.
    state.score += 25;
    state.ledger.pickups += 25;
    state.pickupCount += 1;
    cue('pickup');
  }

  /** Spend scrap on the Core: the repair half of the two-use choice. */
  function repair() {
    if (state.over) return false;
    if (state.core >= 100) { say('denied', CORE_X, CORE_Y - 64, { text: 'CORE ALREADY FULL' }); return false; }
    if (state.scrap < REPAIR_COST) {
      say('denied', state.player.x, state.player.y - 44, { text: `NEED ${REPAIR_COST - state.scrap} MORE SCRAP` });
      return false;
    }
    state.scrap -= REPAIR_COST;
    state.core = Math.min(100, state.core + REPAIR_AMOUNT);
    say('repair', CORE_X, CORE_Y - 64);
    cue('pickup');
    return true;
  }

  /** Spend scrap on the throw: the overcharge half of the two-use choice. */
  function overcharge() {
    if (state.over) return false;
    if (state.player.chargeT > 0) { say('denied', state.player.x, state.player.y - 44, { text: 'THROW ALREADY OVERCHARGED' }); return false; }
    if (state.scrap < OVERCHARGE_COST) {
      say('denied', state.player.x, state.player.y - 44, { text: `NEED ${OVERCHARGE_COST - state.scrap} MORE SCRAP` });
      return false;
    }
    state.scrap -= OVERCHARGE_COST;
    state.player.chargeT = OVERCHARGE_SECONDS;
    say('overcharge', state.player.x, state.player.y - 44);
    cue('charge');
    return true;
  }

  const fx = {
    biteCore,
    hurtPlayer,
    hitFoe,
    pickup,
    addFloater,
    say,
    cue,
    spawnMini(x, y) {
      if (state.foes.length > 44) return;
      const mini = createFoe(state, 'mini', 0);
      mini.x = x;
      mini.y = y;
      state.foes.push(mini);
    },
  };

  /** Append one cleared wave to the campaign ledger, in the ledger's one shape. */
  function recordLog(entry) {
    state.log.push({
      wave: entry.wave, formation: entry.formation, score: entry.score,
      kills: entry.kills, grazes: entry.grazes, bestChain: entry.bestChain,
      core: entry.core,
    });
  }

  /**
   * Bank the pot: when Wick stands at the Core, every unbanked point is
   * secured. Banking moves no score — the points were already counted; it
   * moves their risk. A bite can only spill what is still waiting here.
   */
  function bankPot() {
    if (state.pot <= 0) return;
    const p = state.player;
    if (Math.hypot(p.x - CORE_X, p.y - CORE_Y) > BANK_R) return;
    const amount = state.pot;
    state.pot = 0;
    state.potBanked += amount;
    state.potBanks += 1;
    say('banked', CORE_X, CORE_Y - 84, { amount });
    cue('pickup');
  }

  /**
   * Draw a fresh scoop at the cradle: refill to capacity, charge the Core
   * pro-rated to what was drawn — floored so a draw can gutter the flame
   * to 1 but never kill it (bites do that). The price prints at the Core.
   */
  function scoopRefill() {
    const cap = scoopCap(state);
    if (state.scoop >= cap) return;
    const p = state.player;
    if (Math.hypot(p.x - CORE_X, p.y - CORE_Y) > BANK_R) return;
    const drawn = cap - state.scoop;
    const priced = Math.max(1, Math.round((SCOOP_DRAW_COST * drawn) / cap));
    const paid = Math.min(priced, Math.max(0, Math.floor(state.core) - 1));
    state.core -= paid;
    state.scoop = cap;
    state.scoopsDrawn += 1;
    say('scoop', CORE_X, CORE_Y - 124, { drawn, cost: paid });
    cue('pickup');
  }

  /** Advance the Ember Surge clock: windows open on the world's schedule. */
  function tickSurge(dt) {
    if (state.surgeT > 0) {
      state.surgeT = Math.max(0, state.surgeT - dt);
      if (state.surgeT <= 0) state.surgeIn = SURGE_EVERY;
      return;
    }
    state.surgeIn -= dt;
    if (state.surgeIn <= 0) {
      state.surgeT = SURGE_SECONDS;
      state.surgeIn = SURGE_EVERY;
      state.surgeWindows += 1;
      say('surge', CORE_X, 196, {});
      cue('charge');
    }
  }

  function startWave(n) {
    state.wave = n;
    const built = buildWave(n, rng);
    state.formation = built.formation;
    state.nextFormation = formationNameFor(n + 1);
    state.bossHp = built.bossHp;
    state.spawnQueue = built.events;
    state.spawnT = 0;
    state.phase = 'banner';
    state.phaseT = 2.2;
    state.banner = {
      title: n > 12 ? `WAVE ${n} · OVERTIME` : `WAVE ${n} OF 12`,
      sub: built.bossHp > 0 ? `${built.formation} — THE MAW RIDES WITH IT` : built.formation,
    };
    if (built.bossHp > 0) {
      const maw = createFoe(state, 'maw', -Math.PI / 2, built.bossHp);
      maw.modeT = 4.5;
      maw.labelT = 3.2;
      maw.rank = built.bossRank;
      maw.plates = built.bossPlates;
      state.seenTypes.maw = true;
      state.foes.push(maw);
    }
    state.announce = `${state.banner.title}. ${state.banner.sub}.`;
    cue('wave');
  }

  function reset() {
    Object.assign(state, {
      time: 0, score: 0, lives: 3, core: 100, chain: 0, bestChain: 0,
      kills: 0, grazes: 0, shotsFired: 0, shotsHit: 0, mawKills: 0,
      scrap: 0, stopT: 0,
      pot: 0, potBanked: 0, potSpilled: 0, potBanks: 0, potPeak: 0,
      closestGrazePx: Infinity, pickupCount: 0,
      scoop: SCOOP_CAP, atHome: false,
      embersThrown: 0, scoopsDrawn: 0, scoopsSpilled: 0, tripsHome: 0,
      surgeIn: SURGE_FIRST_AT, surgeT: 0, surgeWindows: 0, surgeKills: 0,
      killer: null,
      fireT: 0, novaT: 0, novaFxT: 0, shake: 0, flashT: 0,
      over: false, overReason: '', overDetail: '', lastHurt: '',
      weapon: 'flare', banner: null,
    });
    state.ledger = { kills: 0, chain: 0, grazes: 0, surge: 0, waves: 0, pickups: 0 };
    state.incidents = [];
    state.log = [];
    state.player = { x: CORE_X, y: 580, r: PLAYER_R, face: -Math.PI / 2, invulnT: 0, oilT: 0, lensT: 0, chargeT: 0 };
    state.foes = [];
    state.bullets = [];
    state.drops = [];
    state.floaters = [];
    state.particles = [];
    state.cues = [];
    state.seenTypes = {};
    startWave(1);
  }

  /** Advance the run one fixed step. `ctl`: { move, aim, firing, nova } from input. */
  function step(dt, ctl) {
    if (state.over) return;
    // Hit-stop: a heavy event (a bite, a Nova, the Maw dying) holds the whole
    // world for a few hundredths of a second. The step is spent, not simulated.
    if (state.stopT > 0) { state.stopT = Math.max(0, state.stopT - dt); return; }
    state.time += dt;
    const p = state.player;
    p.invulnT = Math.max(0, p.invulnT - dt);
    p.oilT = Math.max(0, p.oilT - dt);
    p.lensT = Math.max(0, p.lensT - dt);
    p.chargeT = Math.max(0, p.chargeT - dt);
    state.novaT = Math.max(0, state.novaT - dt);
    state.novaFxT = Math.max(0, state.novaFxT - dt);
    state.flashT = Math.max(0, state.flashT - dt);
    state.shake = Math.max(0, state.shake - dt * 26);
    state.aimX = ctl.aim.x;
    state.aimY = ctl.aim.y;
    p.face = Math.atan2(ctl.aim.y - p.y, ctl.aim.x - p.x);

    // Wick moves.
    const speed = PLAYER_SPEED * (p.oilT > 0 ? 1.35 : 1);
    p.x = Math.min(1240, Math.max(40, p.x + ctl.move.x * speed * dt));
    p.y = Math.min(748, Math.max(104, p.y + ctl.move.y * speed * dt));

    // Standing at the Core banks the pot; ENTERING it draws the next
    // scoop — the trip home is both verbs at once, and arrivals count
    // once. The draw is an arrival event, not a tap: camping at the
    // cradle with a spent scoop still means stepping out and back in.
    const home = Math.hypot(p.x - CORE_X, p.y - CORE_Y) <= BANK_R;
    const arrived = home && !state.atHome;
    if (arrived) state.tripsHome += 1;
    state.atHome = home;
    bankPot();
    if (arrived) scoopRefill();
    tickSurge(dt);

    // Throws. THE FIRE GATE hangs on one condition — the scoop: with
    // embers in hand a click throws, empty-handed nothing fires (the
    // Scatter still prints EMPTY — GO HOME). Capacity Infinity = the
    // gate never closes = v3.1 again (the amputation organ, SEED.md).
    state.fireT = Math.max(0, state.fireT - dt);
    if (ctl.firing && state.fireT <= 0 && state.scoop > 0) {
      state.fireT = fireWeapon(state, ctl.aim);
      cue('shoot');
    }
    if (ctl.nova) fireScatter(state, fx);
    updateBullets(state, dt, fx);
    updateDrops(state, dt, fx);

    // Wave director.
    if (state.phase === 'banner') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) { state.phase = 'active'; state.banner = null; }
    } else if (state.phase === 'active') {
      state.spawnT += dt;
      while (state.spawnQueue.length > 0 && state.spawnQueue[0].at <= state.spawnT) {
        const event = state.spawnQueue.shift();
        const foe = createFoe(state, event.type, event.angle);
        if (!state.seenTypes[event.type]) {
          foe.labelT = 2.8;
          state.seenTypes[event.type] = true;
        }
        state.foes.push(foe);
      }
      if (state.spawnQueue.length === 0 && state.foes.length === 0) {
        const bonus = 250 * state.wave;
        // The clear bonus is banked on the spot — it never waits in the pot.
        state.score += bonus;
        state.ledger.waves += bonus;
        say('waveclear', CORE_X, CORE_Y - 70, { wave: state.wave, bonus });
        // The economy's pressure valve: a held wave feeds the flame back.
        const fed = Math.min(REKINDLE, 100 - state.core);
        if (fed > 0) {
          state.core += fed;
          say('rekindle', CORE_X, CORE_Y - 124, { amount: Math.round(fed) });
        }
        recordLog({
          wave: state.wave, formation: state.formation, score: state.score,
          kills: state.kills, grazes: state.grazes, bestChain: state.bestChain,
          core: Math.round(state.core),
        });
        state.phase = 'clear';
        state.phaseT = 2.4;
        cue('clear');
      }
    } else if (state.phase === 'clear') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) startWave(state.wave + 1);
    }

    // Foes move and act; Wick's body is a wall they crash into.
    for (const foe of [...state.foes]) {
      if (foe.dead) continue;
      if (!updateFoe(state, foe, dt, fx)) foe.dead = true;
      if (foe.dead || foe.type === 'maw') continue;
      if (Math.hypot(foe.x - p.x, foe.y - p.y) < foe.r + p.r - 4) {
        foe.dead = true;
        burst(foe.x, foe.y, '#3a2b4d', 10, 200);
        hurtPlayer(`A ${FOE_TYPES[foe.type].name} RAMMED YOU`, foe.type);
      }
    }
    // Light separation so converging foes read as a crowd, not a stack.
    const alive = state.foes.filter((f) => !f.dead);
    for (let i = 0; i < alive.length; i += 1) {
      for (let j = i + 1; j < alive.length; j += 1) {
        const a = alive[i];
        const b = alive[j];
        if (a.type === 'maw' || b.type === 'maw') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = (a.r + b.r) * 0.82;
        if (dist > 0.01 && dist < min) {
          const push = ((min - dist) / dist) * 0.5;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
    }
    state.foes = alive;

    // Floaters and particles age out.
    for (const f of state.floaters) { f.age += dt; f.y -= 34 * dt; }
    state.floaters = state.floaters.filter((f) => f.age < f.life);
    for (const pt of state.particles) {
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.9;
      pt.vy *= 0.9;
    }
    state.particles = state.particles.filter((pt) => pt.age < pt.life);
  }

  return { state, reset, step, startWave, addFloater, recordLog, repair, overcharge };
}
