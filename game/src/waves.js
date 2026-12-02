// Waves: the twelve scripted waves and the six named formations they are built from.
// A wave is a spawn schedule — a list of { at, type, angle } events, `at` in seconds from
// the wave's start, `angle` the point on the arena rim the foe walks in from. Formations
// are angle patterns: the same foes feel like different attacks purely from where and
// when they arrive. Wave 13 onward is OVERTIME: formations cycle with rising counts.

export const FORMATION_NAMES = ['CROSSFIRE', 'PINWHEEL', 'PINCER', 'SPIRAL', 'SPLIT RAIN', 'MAW ESCORT'];

/** The scripted campaign: formation index into FORMATION_NAMES, per wave 1..12. */
const WAVE_FORMATIONS = [0, 1, 2, 3, 4, 4, 1, 0, 2, 5, 4, 3];

/** How many scripted waves the campaign promises (overtime runs past it). */
export const WAVE_COUNT = WAVE_FORMATIONS.length;

/** The formation index wave `n` fights under — scripted, then the overtime cycle. */
export function formationIndexFor(n) {
  return n <= WAVE_COUNT ? WAVE_FORMATIONS[n - 1] : (n * 7) % FORMATION_NAMES.length;
}

/** The formation name wave `n` fights under. Pure lookup: spends no randomness. */
export function formationNameFor(n) {
  return FORMATION_NAMES[formationIndexFor(n)];
}

/** Waves that bring the boss, and the Maw's hit points in each. */
export const BOSS_WAVES = { 5: 40, 10: 70 };

/**
 * The Maw's rematch ladder: every return raises its rank and adds breakable
 * armour plates. Rank and plates are derived from the boss wave itself, so
 * the intent card, the renderer and the self-check all read one truth.
 */
export function bossProfileFor(n) {
  const scriptedHp = BOSS_WAVES[n];
  const overtimeHp = n > 12 && n % 5 === 0 ? 70 + (n - 10) * 4 : 0;
  const hp = scriptedHp ?? overtimeHp;
  if (!hp) return null;
  const encounter = n === 5 ? 1 : n === 10 ? 2 : 2 + (n - 10) / 5;
  return {
    hp,
    rank: encounter,
    plates: Math.min(7, 3 + (encounter - 1) * 2),
  };
}

/** Roman rank for the Maw's intent card and cast card (I, II, III, IV). */
export function rankRoman(rank) {
  return ['I', 'II', 'III', 'IV', 'V', 'VI'][rank - 1] ?? String(rank);
}

/** Foe mix per wave as [type, count] pairs (boss waves list only the escort trickle). */
const WAVE_MIXES = [
  [['mini', 8], ['darter', 3]],
  [['mini', 8], ['darter', 6]],
  [['darter', 8], ['splitter', 3], ['mini', 4]],
  [['splitter', 5], ['mini', 8], ['darter', 4]],
  [['mini', 10], ['darter', 4]],
  [['splitter', 7], ['bulwark', 2], ['mini', 5]],
  [['darter', 9], ['splitter', 4], ['bulwark', 2], ['mini', 5]],
  [['bulwark', 4], ['darter', 10], ['mini', 6]],
  [['splitter', 6], ['bulwark', 4], ['darter', 8]],
  [['darter', 8], ['mini', 8], ['splitter', 3]],
  [['splitter', 8], ['bulwark', 5], ['darter', 8], ['mini', 6]],
  [['darter', 12], ['splitter', 7], ['bulwark', 5], ['mini', 8]],
];

/** Seconds between the first and last spawn of a wave, before overtime tightening. */
function spreadFor(wave) {
  return Math.max(9, 20 - wave * 0.7);
}

/** The rim angle (radians, 0 = east, clockwise) a formation gives its `index`-th foe. */
function formationAngle(formation, index, total, rng) {
  const jitter = (rng() - 0.5) * 0.14;
  switch (formation) {
    case 0: // CROSSFIRE: pulses from the four cardinal gates in turn
      return Math.floor(index / 3) * (Math.PI / 2) + jitter;
    case 1: // PINWHEEL: the gate rotates steadily, four arms
      return index * 0.62 + jitter;
    case 2: // PINCER: two clusters on opposite sides, sweeping toward each other
      return (index % 2 === 0 ? -0.7 : Math.PI - 0.7) + Math.floor(index / 2) * 0.09 + jitter;
    case 3: // SPIRAL: one gate winding slowly all the way around
      return index * ((Math.PI * 2) / Math.max(8, total)) * 1.6 + jitter;
    case 4: // SPLIT RAIN: a row along the top rim
      return -Math.PI / 2 + (index / Math.max(1, total - 1) - 0.5) * 1.9 + jitter;
    default: // MAW ESCORT: everything trails in behind the boss's gate
      return -Math.PI / 2 + (rng() - 0.5) * 1.1;
  }
}

/**
 * Build wave `n` (1-based): { formation, bossHp, bossRank, bossPlates, events }.
 * The boss itself is not an event — the world raises it when bossHp > 0.
 */
export function buildWave(n, rng) {
  const scripted = n <= 12;
  const formation = formationIndexFor(n);
  const boss = bossProfileFor(n);
  const bossHp = boss ? boss.hp : 0;
  const mix = scripted
    ? WAVE_MIXES[n - 1]
    : [['darter', 10], ['splitter', 6], ['bulwark', 4], ['mini', 8]];
  const scale = scripted ? 1 : 1 + (n - 12) * 0.12;
  // Interleave the mix round-robin so a wave opens mixed instead of emptying one
  // type at a time: one of each listed type in turn until every queue is drained.
  const queues = mix.map(([type, count]) => ({ type, left: Math.round(count * scale) }));
  const flat = [];
  let remaining = queues.reduce((sum, q) => sum + q.left, 0);
  while (remaining > 0) {
    for (const q of queues) {
      if (q.left > 0) { flat.push(q.type); q.left -= 1; remaining -= 1; }
    }
  }
  const events = [];
  const spread = spreadFor(Math.min(n, 16));
  for (let i = 0; i < flat.length; i += 1) {
    events.push({
      at: (i / Math.max(1, flat.length - 1)) * spread + rng() * 0.4,
      type: flat[i],
      angle: formationAngle(formation, i, flat.length, rng),
    });
  }
  events.sort((a, b) => a.at - b.at);
  return {
    formation: FORMATION_NAMES[formation],
    bossHp,
    bossRank: boss ? boss.rank : 0,
    bossPlates: boss ? boss.plates : 0,
    events,
  };
}
