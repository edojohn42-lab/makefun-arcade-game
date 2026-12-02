// Weapons: Wick's two throws and the Scatter, and the three power-ups
// foes drop. Wick owns no gun — every projectile is an ember drawn from
// the Core, and `cost` is what a throw takes from the scoop: Flare sprays
// 3 pellets (1 ember); the Lance Coal pierces its line (2 embers); the
// Scatter throws the whole scoop radially. Lens doubles damage numbers.

export const WEAPONS = {
  flare: { name: 'FLARE SCOOP', hint: 'SPRAY THE SWARM · 1 EMBER', rate: 0.14, speed: 740, life: 0.55, cost: 1 },
  lance: { name: 'LANCE COAL', hint: 'PIERCES A LINE · 2 EMBERS', rate: 0.38, speed: 990, life: 0.8, cost: 2 },
};

export const NOVA_RADIUS = 195;
export const NOVA_DAMAGE = 3;
export const NOVA_COOLDOWN = 6;

export const POWERUPS = {
  oil:   { name: 'OIL',   tag: 'WICK RUNS FASTER · 12 S', seconds: 12 },
  lens:  { name: 'LENS',  tag: 'DOUBLE DAMAGE · 12 S',    seconds: 12 },
  heart: { name: 'HEART', tag: '+1 LIFE',                 seconds: 0 },
};

/** Damage a hit lands right now: Lens doubles it while its timer runs. */
export function damageNow(state, base) {
  return state.player.lensT > 0 ? base * 2 : base;
}

/**
 * Throw toward the aim point; the caller passes its cooldown through
 * state.fireT. The gate lives here too: a throw the scoop cannot pay
 * for never leaves Wick's hand.
 */
export function fireWeapon(state, aim) {
  const p = state.player;
  const gun = WEAPONS[state.weapon];
  if (state.scoop < gun.cost) return gun.rate;
  state.scoop -= gun.cost;
  state.embersThrown += gun.cost;
  // Overcharge (bought with scrap): the throw cycles faster, hits +1.
  const charged = p.chargeT > 0;
  const dx = aim.x - p.x;
  const dy = aim.y - p.y;
  const base = Math.atan2(dy, dx);
  p.face = base;
  if (state.weapon === 'flare') {
    const wobble = Math.sin(state.time * 41) * 0.02;
    for (const off of [-0.15, 0, 0.15]) {
      const a = base + off + wobble;
      state.bullets.push({
        x: p.x + Math.cos(base) * 30, y: p.y + Math.sin(base) * 30,
        vx: Math.cos(a) * gun.speed, vy: Math.sin(a) * gun.speed,
        dmg: charged ? 2 : 1, pierce: 0, life: gun.life, kind: 'flare', hitSet: null,
      });
    }
    state.shotsFired += 3;
  } else {
    state.bullets.push({
      x: p.x + Math.cos(base) * 30, y: p.y + Math.sin(base) * 30,
      vx: Math.cos(base) * gun.speed, vy: Math.sin(base) * gun.speed,
      dmg: charged ? 3 : 2, pierce: 99, life: gun.life, kind: 'lance', hitSet: new Set(),
    });
    state.shotsFired += 1;
  }
  return gun.rate * (charged ? 0.55 : 1);
}

/**
 * Scatter: throw the ENTIRE remaining scoop radially. Empty-handed it
 * does nothing and says so; the blast is whatever Wick was carrying.
 */
export function fireScatter(state, fx) {
  if (state.novaT > 0) return false;
  const p = state.player;
  if (state.scoop <= 0) {
    fx.say('denied', p.x, p.y - 44, { text: 'EMPTY — GO HOME' });
    return false;
  }
  const n = state.scoop;
  state.scoop = 0;
  state.embersThrown += n;
  state.novaT = NOVA_COOLDOWN;
  state.novaFxT = 0.35;
  state.stopT = Math.max(state.stopT, 0.09); // hit-stop: the blast lands in the body
  for (const foe of [...state.foes]) {
    if (Math.hypot(foe.x - p.x, foe.y - p.y) < NOVA_RADIUS + foe.r * 0.5) {
      fx.hitFoe(foe, { dmg: damageNow(state, NOVA_DAMAGE), kind: 'nova' });
    }
  }
  fx.say('scatter', p.x, p.y - 44, { n });
  fx.cue('nova');
  return true;
}

/**
 * Advance bullets: move, expire, and report each foe struck through fx.hitFoe (the
 * world owns death and scoring). A bullet dies on its first hit unless it pierces.
 */
export function updateBullets(state, dt, fx) {
  const kept = [];
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < 16 || b.x > 1264 || b.y < 76 || b.y > 756) continue;
    let dead = false;
    for (const foe of [...state.foes]) {
      if (b.hitSet && b.hitSet.has(foe)) continue;
      if (Math.hypot(foe.x - b.x, foe.y - b.y) < foe.r + (b.kind === 'lance' ? 9 : 6)) {
        if (b.hitSet) b.hitSet.add(foe);
        state.shotsHit += 1;
        fx.hitFoe(foe, b);
        if (b.pierce <= 0) { dead = true; break; }
        b.pierce -= 1;
      }
    }
    if (!dead) kept.push(b);
  }
  state.bullets = kept;
}

/** Drop a power-up at (x, y): kind is rolled by the world, motion is a short drift. */
export function spawnDrop(state, kind, x, y, angle) {
  state.drops.push({
    kind, x, y,
    vx: Math.cos(angle) * 40, vy: Math.sin(angle) * 40,
    life: 9, labelT: 2.6,
  });
}

/** Advance drops: drift, settle, expire; report a pickup when Wick reaches one. */
export function updateDrops(state, dt, fx) {
  const p = state.player;
  const kept = [];
  for (const d of state.drops) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.92;
    d.vy *= 0.92;
    d.life -= dt;
    d.labelT = Math.max(0, d.labelT - dt);
    if (d.life <= 0) continue;
    if (Math.hypot(p.x - d.x, p.y - d.y) < p.r + 26) {
      fx.pickup(d);
      continue;
    }
    kept.push(d);
  }
  state.drops = kept;
}
