// Input: the keyboard and mouse state the world reads each step. Keys are tracked as a
// set of held codes; one-shot actions (confirm, pause, restart, weapon switch, Nova) are
// queued as a bitmask the main loop drains once per frame, so a press is never lost
// between frames and never fires twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_WEAPON_1 = 8;
export const ACTION_WEAPON_2 = 16;
export const ACTION_NOVA = 32;
export const ACTION_CAMPAIGN = 64;
export const ACTION_BILL = 128;
export const ACTION_OVERCHARGE = 256;

/** Keys that steer Wick, by code: WASD and the arrow keys. */
const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** One-shot keys, by code, mapped to the action bit each one raises. */
const ACTION_KEYS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_NOVA,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  Digit1: ACTION_WEAPON_1,
  Digit2: ACTION_WEAPON_2,
  KeyC: ACTION_CAMPAIGN,
  KeyB: ACTION_BILL,
  KeyF: ACTION_OVERCHARGE,
};

/**
 * Attach listeners to the canvas and window; return the reader the loop polls.
 * `toWorld` converts a client (CSS pixel) point into the game's 1280×800 coordinates.
 */
export function createInput(canvas, toWorld) {
  const held = new Set();
  let actions = 0;
  let mouseClient = null;
  let firing = false;

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || ACTION_KEYS[event.code]) event.preventDefault();
    if (!event.repeat && ACTION_KEYS[event.code]) actions |= ACTION_KEYS[event.code];
    if (event.code === 'Space' && !event.repeat) actions |= ACTION_CONFIRM; // Space also starts/restarts from menus
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => { held.clear(); firing = false; });

  canvas.addEventListener('mousemove', (event) => { mouseClient = { x: event.clientX, y: event.clientY }; });
  canvas.addEventListener('mousedown', (event) => {
    mouseClient = { x: event.clientX, y: event.clientY };
    if (event.button === 0) { firing = true; actions |= ACTION_CONFIRM; }
    if (event.button === 2) actions |= ACTION_NOVA;
  });
  window.addEventListener('mouseup', (event) => { if (event.button === 0) firing = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The held movement direction, normalised: {x, y} each in -1..1. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    /** Wick's aim point in world coordinates (centre of the arena until the mouse moves). */
    aim() {
      if (mouseClient === null) return { x: 640, y: 300 };
      return toWorld(mouseClient.x, mouseClient.y);
    },
    /** True while the left mouse button is held — the flare gun's trigger. */
    firing() { return firing; },
    /** The queued one-shot actions since the last call; clears the queue. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
