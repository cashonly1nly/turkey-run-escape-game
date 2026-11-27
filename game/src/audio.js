// Tiny synthesized sound effects: no audio files, no network, just the Web Audio API.
// The context is created lazily on the first user gesture (browsers require that),
// and every effect is a short oscillator blip so nothing can get stuck playing.
import { MUTE_KEY } from './config.js';

export function createAudio() {
  let context = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  /** A single note: frequency slides from `from` to `to` over `seconds`. */
  function blip(from, to, seconds, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: muting then lasts this visit only.
      }
      return muted;
    },
    unlock() {
      ensure();
    },
    jump() {
      blip(320, 640, 0.14, 'sine', 0.12);
    },
    flap() {
      blip(420, 760, 0.12, 'triangle', 0.1);
    },
    pickup() {
      blip(880, 1320, 0.09, 'sine', 0.1);
    },
    feather() {
      blip(660, 660, 0.1, 'sine', 0.12);
      blip(990, 1320, 0.16, 'sine', 0.1);
    },
    hit() {
      blip(220, 60, 0.25, 'sawtooth', 0.16);
    },
    over() {
      blip(392, 392, 0.18, 'triangle', 0.12);
      blip(311, 311, 0.18, 'triangle', 0.12);
      blip(233, 180, 0.35, 'triangle', 0.12);
    },
    click() {
      blip(600, 600, 0.05, 'square', 0.06);
    },
  };
}
