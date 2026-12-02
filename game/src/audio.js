// Audio: every sound is synthesised with WebAudio — no files, no network. Effects are
// short oscillator/noise envelopes keyed by the cue names the world emits; the music is
// a two-voice loop (a plucked bass line and a sparse bell arp) scheduled a step ahead.
// The context is created lazily on the first user gesture, as browsers require, and
// every entry point is safe to call before that: silence until then, never an error.

const CUES = {
  shoot:     { type: 'square', from: 880, to: 320, seconds: 0.07, gain: 0.05 },
  hit:       { type: 'triangle', from: 300, to: 180, seconds: 0.05, gain: 0.07 },
  kill:      { type: 'sawtooth', from: 520, to: 60, seconds: 0.16, gain: 0.1 },
  corehit:   { type: 'sawtooth', from: 140, to: 55, seconds: 0.3, gain: 0.16 },
  hurt:      { type: 'square', from: 220, to: 70, seconds: 0.25, gain: 0.14 },
  nova:      { type: 'sawtooth', from: 90, to: 900, seconds: 0.32, gain: 0.15 },
  pickup:    { type: 'sine', from: 660, to: 990, seconds: 0.12, gain: 0.1 },
  wave:      { type: 'triangle', from: 392, to: 784, seconds: 0.22, gain: 0.1 },
  clear:     { type: 'sine', from: 523, to: 1046, seconds: 0.3, gain: 0.1 },
  telegraph: { type: 'square', from: 1180, to: 1180, seconds: 0.09, gain: 0.06 },
  charge:    { type: 'sawtooth', from: 180, to: 720, seconds: 0.28, gain: 0.12 },
  mawcall:   { type: 'sawtooth', from: 98, to: 65, seconds: 0.35, gain: 0.12 },
  bosskill:  { type: 'sawtooth', from: 700, to: 40, seconds: 0.7, gain: 0.18 },
  gameover:  { type: 'triangle', from: 392, to: 98, seconds: 0.9, gain: 0.14 },
};

/** The bass line (A minor, one bar of eighths) and the bell arp above it. */
const BASS = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 73.4, 0, 82.4, 0];
const ARP = [440, 523, 659, 523, 440, 523, 659, 784];

export function createAudio() {
  let ctx = null;
  let musicTimer = null;
  let step = 0;
  const lastPlayed = {};

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone({ type, from, to, seconds, gain }, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function play(name) {
    const cue = CUES[name];
    if (!cue || !ctx) return;
    // Throttle the chatty cues so a held trigger is a hum, not a stack of beeps.
    const now = performance.now();
    if (name === 'shoot' && now - (lastPlayed.shoot ?? 0) < 70) return;
    if (name === 'hit' && now - (lastPlayed.hit ?? 0) < 50) return;
    lastPlayed[name] = now;
    tone(cue);
  }

  function musicTick() {
    if (!ctx) return;
    const i = step % 16;
    const bass = BASS[i];
    if (bass) tone({ type: 'triangle', from: bass, to: bass, seconds: 0.16, gain: 0.055 });
    if (i % 2 === 0) {
      const bell = ARP[(step >> 1) % ARP.length];
      tone({ type: 'sine', from: bell, to: bell, seconds: 0.2, gain: 0.02 });
    }
    step += 1;
  }

  return {
    /** Call on any user gesture: unlocks audio and starts the music loop. */
    unlock() {
      if (!ensure()) return;
      if (!musicTimer) musicTimer = window.setInterval(musicTick, 150);
    },
    play,
  };
}
