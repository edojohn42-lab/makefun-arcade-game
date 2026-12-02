// Foes: the five Glooms — what each one is (the table), how it walks in from the rim

/** The five Glooms. `answer` is the counter each foe carries on its label and on the wave bill */
export const FOE_TYPES = {
  mini:     { name: 'MINI',     tag: 'SLOW · FRAGILE',        r: 17,  hp: 1,  speed: 62,  bite: 3,  score: 50,  answer: 'ANY THROW ANSWERS' },
  darter:   { name: 'DARTER',   tag: 'FAST · WEAVES',         r: 24,  hp: 1,  speed: 132, bite: 5,  score: 100, answer: 'FLARE FAN CATCHES IT' },
  splitter: { name: 'SPLITTER', tag: 'SPLITS INTO 2 MINIS',   r: 42,  hp: 3,  speed: 46,  bite: 8,  score: 150, answer: 'SCATTER CLEARS THE BROOD' },
  bulwark:  { name: 'BULWARK',  tag: 'ARMOURED · 6 PIPS',     r: 38,  hp: 6,  speed: 34,  bite: 12, score: 300, answer: 'LANCE PIERCES THE PLATE' },
  maw:      { name: 'THE MAW',  tag: 'IT CHARGES WHEN THE RING FILLS', r: 105, hp: 40, speed: 24, bite: 0, score: 5000, answer: 'LANCE PIERCES ITS HIDE' },
};

/** Rim spawn point for an angle: an ellipse around the Core, kept inside the arena. */
export function rimPoint(state, angle) {
  const x = state.coreX + Math.cos(angle) * 600;
  const y = state.coreY + Math.sin(angle) * 350;
  return {
    x: Math.min(1246, Math.max(34, x)),
    y: Math.min(742, Math.max(96, y)),
  };
}

/** A fresh foe of `type` walking in from rim `angle`. `hp` overrides the table (the Maw). */
export function createFoe(state, type, angle, hp) {
  const def = FOE_TYPES[type];
  const at = rimPoint(state, angle);
  return {
    type,
    x: at.x,
    y: at.y,
    r: def.r,
    hp: hp ?? def.hp,
    maxHp: hp ?? def.hp,
    phase: angle * 7 % (Math.PI * 2), // wobble offset, from the spawn angle: deterministic
    labelT: 0,
    flashT: 0,
        // Tide flag (a Gloomtide Gloom pays +50%) and the Maw's stolen cargo: embers and pot it is carrying
    tide: false,
    stolen: 0,
    stolenPot: 0,
        // Maw-only behaviour state. Rank and plates are set by the world from waves.js's rematch ladder when
    mode: 'stalk',
    modeT: 0,
    chargeX: 0,
    chargeY: 0,
    callT: 3.5,
    rank: 0,
    plates: 0,
  };
}

/** Armour plates still whole on a Maw: one plate per equal share of its hide. */
export function platesLeft(foe) {
  if (foe.type !== 'maw' || !foe.plates) return 0;
  return Math.max(0, Math.ceil((Math.max(0, foe.hp) / foe.maxHp) * foe.plates));
}

/** Speed right now: Ember Surge hastens every Gloom, the Maw least of all. */
export function speedNow(state, foe) {
  const base = FOE_TYPES[foe.type].speed;
  if (!state.surgeT || state.surgeT <= 0) return base;
  return base * (foe.type === 'maw' ? 1.15 : 1.3);
}

function stepToward(state, foe, dt, tx, ty, speed) {
  const dx = tx - foe.x;
  const dy = ty - foe.y;
  const dist = Math.hypot(dx, dy) || 1;
  foe.x += (dx / dist) * speed * dt;
  foe.y += (dy / dist) * speed * dt;
  return dist;
}

/** Advance one foe. `fx` is the world's effect surface: biteCore(foe), hurtPlayer(why), spawnMini(x */
export function updateFoe(state, foe, dt, fx) {
  const def = FOE_TYPES[foe.type];
  foe.flashT = Math.max(0, foe.flashT - dt);
  foe.labelT = Math.max(0, foe.labelT - dt);
  const distCore = Math.hypot(state.coreX - foe.x, state.coreY - foe.y);

  if (foe.type === 'maw') return updateMaw(state, foe, dt, fx, distCore);

  let tx = state.coreX;
  let ty = state.coreY;
  if (foe.type === 'darter') {
    // Weave: aim at a point swung side to side across the line to the Core.
    foe.phase += dt * 5.2;
    const px = -(state.coreY - foe.y);
    const py = state.coreX - foe.x;
    const len = Math.hypot(px, py) || 1;
    const swing = Math.sin(foe.phase) * 90;
    tx += (px / len) * swing;
    ty += (py / len) * swing;
  }
  stepToward(state, foe, dt, tx, ty, speedNow(state, foe));
  if (distCore < state.coreR + foe.r * 0.55) {
    fx.biteCore(foe);
    return false;
  }
  return true;
}

/** The Maw: stalk to its ring, hold it, call Minis, and charge Wick on a telegraph. */
function updateMaw(state, foe, dt, fx, distCore) {
  const p = state.player;
  foe.modeT -= dt;
  foe.callT -= dt;
  if (foe.callT <= 0 && foe.mode === 'stalk') {
    foe.callT = 5;
    fx.spawnMini(foe.x - foe.r * 0.7, foe.y + foe.r * 0.4);
    fx.spawnMini(foe.x + foe.r * 0.7, foe.y + foe.r * 0.4);
    fx.cue('mawcall');
  }
  switch (foe.mode) {
    case 'stalk': {
      // Close to a 265 px ring around the Core, then drift slowly along it.
      if (distCore > 265) stepToward(state, foe, dt, state.coreX, state.coreY, speedNow(state, foe));
      else {
        foe.phase += dt * 0.25;
        stepToward(state, foe, dt, state.coreX + Math.cos(foe.phase) * 265, state.coreY + Math.sin(foe.phase) * 265, 18);
      }
      if (foe.modeT <= 0) {
        foe.mode = 'telegraph';
        foe.modeT = 0.9;
        foe.chargeX = p.x;
        foe.chargeY = p.y;
        fx.cue('telegraph');
      }
      break;
    }
    case 'telegraph': {
      // The aim locks onto where Wick stands as the ring fills — moving breaks the line.
      foe.chargeX = p.x;
      foe.chargeY = p.y;
      if (foe.modeT <= 0) { foe.mode = 'charge'; foe.modeT = 0.55; fx.cue('charge'); }
      break;
    }
    case 'charge': {
      const before = Math.hypot(p.x - foe.x, p.y - foe.y);
      stepToward(state, foe, dt, foe.chargeX, foe.chargeY, 640);
      const after = Math.hypot(p.x - foe.x, p.y - foe.y);
      if (before > foe.r * 0.8 && after <= foe.r * 0.8 + p.r) fx.hurtPlayer('THE MAW RAN YOU DOWN', foe.type);
      foe.x = Math.min(1210, Math.max(70, foe.x));
      foe.y = Math.min(716, Math.max(120, foe.y));
            // A charge Wick dodges from the cradle can carry the Maw into the Core itself
      if (Math.hypot(state.coreX - foe.x, state.coreY - foe.y) < state.coreR + foe.r * 0.55) {
        fx.biteCore(foe);
        foe.mode = 'recover';
        foe.modeT = 1.6;
      } else if (foe.modeT <= 0) { foe.mode = 'recover'; foe.modeT = 0.9; }
      break;
    }
    default: { // recover
      if (foe.modeT <= 0) { foe.mode = 'stalk'; foe.modeT = 5.5; }
    }
  }
  return true;
}
