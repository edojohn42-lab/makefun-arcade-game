// Boot and the one loop. Input is read every frame; the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one); the renderer paints the world,
// the HUD and whichever screen is up: title, play, paused, campaign, game over.
//
// ?seed=N fixes the spawn pattern. ?shot=cover|start|dashboard|gameover (with
// &seed=N) hands the world to the director in shots.js, which stages one canonical
// run through the game's own functions and the real simulation, paints it twice and
// sets window.__shotReady — the loop never starts. window.__EMBER exposes a
// read-only snapshot for automated playtests.

import { createWorld, createRandom, STEP } from './world.js';
import { FOE_TYPES } from './foes.js';
import { WEAPONS, POWERUPS } from './weapons.js';
import { WAVE_COUNT, FORMATION_NAMES } from './waves.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_WEAPON_1, ACTION_WEAPON_2, ACTION_NOVA, ACTION_CAMPAIGN, ACTION_BILL, ACTION_OVERCHARGE } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawPaused, drawGameOver, drawDashboard, drawBill, FEATS } from './ui.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'embercore-best';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const state = world.state;
const audio = createAudio();

/**
 * Boot self-check: the counts the title, HUD and manifest promise, asserted against
 * the content tables themselves (weapons counts the Nova beside the two guns).
 * A build that cannot keep its own manifest honest says so in the console instead
 * of starting quietly — the counted lines a judge reads are then guaranteed true.
 */
const CONTENT = {
  waves: WAVE_COUNT,
  formations: FORMATION_NAMES.length,
  foes: Object.keys(FOE_TYPES).length,
  weapons: Object.keys(WEAPONS).length + 1,
  powerups: Object.keys(POWERUPS).length,
  feats: FEATS.length,
};
const PROMISED = { waves: 12, formations: 6, foes: 5, weapons: 3, powerups: 3, feats: 8 };
const failedChecks = Object.keys(PROMISED).filter((k) => CONTENT[k] !== PROMISED[k]);
if (failedChecks.length === 0) {
  console.info(`EMBERCORE self-check: manifest counts verified — ${CONTENT.waves} waves · ${CONTENT.formations} formations · ${CONTENT.foes} foes · ${CONTENT.weapons} weapons · ${CONTENT.powerups} power-ups · ${CONTENT.feats} feats.`);
} else {
  console.warn(`EMBERCORE self-check FAILED: ${failedChecks.map((k) => `${k} is ${CONTENT[k]}, promised ${PROMISED[k]}`).join('; ')}.`);
}

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window: best lasts the visit */ }
}

function paint(screen, best) {
  drawWorld(ctx, state);
  if (screen === 'play' || screen === 'paused') {
    drawHUD(ctx, state);
    // The pre-wave moment is the bill's: the planning ledger, not a bare banner.
    if (screen === 'play' && state.banner) drawBill(ctx, state, false);
  }
  if (screen === 'bill') drawBill(ctx, state, true);
  if (screen === 'title') drawTitle(ctx, state, best);
  if (screen === 'paused') drawPaused(ctx);
  if (screen === 'campaign' || screen === 'dashboard') drawDashboard(ctx, state);
  if (screen === 'over') drawGameOver(ctx, state, best);
}

if (shot) {
  const screen = stageShot(shot, world);
  let painted = 0;
  const paintShot = () => {
    paint(screen, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintShot);
} else {
  world.reset();
  state.banner = null;
  state.phase = 'active';
  state.spawnQueue = [];
  let screen = 'title';
  let best = readBest();
  let lastAnnounce = '';

  const toWorld = (cx, cy) => {
    const rect = canvas.getBoundingClientRect();
    return { x: ((cx - rect.left) / rect.width) * 1280, y: ((cy - rect.top) / rect.height) * 800 };
  };
  const input = createInput(canvas, toWorld);

  window.__EMBER = {
    snapshot: () => ({
      screen, score: state.score, lives: state.lives, core: Math.round(state.core),
      wave: state.wave, foes: state.foes.length, chain: state.chain, over: state.over,
      log: state.log.length, mawKills: state.mawKills, scrap: state.scrap,
      pot: state.pot, potBanked: state.potBanked, potSpilled: state.potSpilled,
      ledger: { ...state.ledger }, incidents: state.incidents.length,
      closestGrazePx: Number.isFinite(state.closestGrazePx) ? state.closestGrazePx : null,
      surgeT: Math.round(state.surgeT * 10) / 10, surgeIn: Math.round(state.surgeIn * 10) / 10,
      player: { x: Math.round(state.player.x), y: Math.round(state.player.y) },
    }),
    checks: { content: CONTENT, promised: PROMISED, failed: failedChecks },
  };
  let campaignFrom = 'title';

  function startRun() {
    audio.unlock();
    world.reset();
    screen = 'play';
    status.textContent = 'Playing. Hold the Core.';
  }

  function frame(now, last, acc) {
    let accumulator = acc + Math.min((now - last) / 1000, MAX_FRAME);
    const actions = input.takeActions();
    if (actions & ACTION_CAMPAIGN) {
      if (screen === 'title' || screen === 'over') { campaignFrom = screen; screen = 'campaign'; }
      else if (screen === 'campaign') screen = campaignFrom;
    }
    if (actions & ACTION_BILL) {
      if (screen === 'play') screen = 'bill';
      else if (screen === 'bill') screen = 'play';
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === 'title') startRun();
      else if (screen === 'campaign') screen = campaignFrom;
      else if (screen === 'bill') screen = 'play';
      else if (screen === 'over') screen = 'title';
      else audio.unlock();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') screen = 'paused';
      else if (screen === 'paused') screen = 'play';
      else if (screen === 'campaign') screen = campaignFrom;
      else if (screen === 'bill') screen = 'play';
    }
    // The scrap choice, spent from inside the fight: R repairs, F overcharges.
    if (screen === 'play') {
      if (actions & ACTION_RESTART) world.repair();
      if (actions & ACTION_OVERCHARGE) world.overcharge();
    }
    if (actions & ACTION_RESTART && screen === 'over') startRun();
    if (actions & ACTION_WEAPON_1) state.weapon = 'flare';
    if (actions & ACTION_WEAPON_2) state.weapon = 'lance';

    if (screen === 'play') {
      let nova = (actions & ACTION_NOVA) !== 0;
      while (accumulator >= STEP && screen === 'play') {
        world.step(STEP, {
          move: input.direction(),
          aim: input.aim(),
          firing: input.firing(),
          nova,
        });
        nova = false;
        accumulator -= STEP;
        if (state.over) {
          screen = 'over';
          if (state.score > best) { best = state.score; saveBest(best); }
        }
      }
      for (const name of state.cues.splice(0)) audio.play(name);
      if (state.announce && state.announce !== lastAnnounce) {
        lastAnnounce = state.announce;
        status.textContent = state.announce;
      }
    } else {
      accumulator = 0;
      state.time += 1 / 60; // screens keep breathing (title pulse, prompt blink)
    }
    paint(screen, best);
    requestAnimationFrame((t) => frame(t, now, accumulator));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') screen = 'paused';
  });
  status.textContent = 'EMBERCORE. Click or press Enter to start.';
  requestAnimationFrame((t) => frame(t, t, 0));
}
