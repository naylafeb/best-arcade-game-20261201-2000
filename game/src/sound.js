// All sound is synthesised with WebAudio: no audio files, no network.
// A tiny oscillator helper builds every effect, and a quiet bass pulse keeps
// time while the game runs. Audio starts only after the first user gesture.

function tone(context, destination, { type, from, to, seconds, gain, when = 0 }) {
  const oscillator = context.createOscillator();
  const amp = context.createGain();
  const start = context.currentTime + when;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  if (to !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(amp);
  amp.connect(destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

export function createSound() {
  let context = null;
  let master = null;
  let musicTimer = null;
  let muted = false;
  let beat = 0;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any user gesture so the browser lets audio start. */
  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  function play(effect) {
    if (!ensure() || muted || context.state !== 'running') return;
    effect(context, master);
  }

  function startMusic() {
    if (!ensure() || musicTimer !== null) return;
    // A slow bass pulse: root, root, fifth, root — one note every 0.42 s.
    const roots = [110, 110, 164.81, 98];
    musicTimer = window.setInterval(() => {
      if (muted || context.state !== 'running') return;
      const root = roots[beat % roots.length];
      beat += 1;
      tone(context, master, { type: 'triangle', from: root, to: root * 0.5, seconds: 0.38, gain: 0.06 });
    }, 420);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock,
    startMusic,
    stopMusic,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() {
      play((ctx, out) => tone(ctx, out, { type: 'square', from: 880, to: 440, seconds: 0.07, gain: 0.05 }));
    },
    pop() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'sine', from: 520, to: 180, seconds: 0.16, gain: 0.12 });
        tone(ctx, out, { type: 'triangle', from: 1040, to: 260, seconds: 0.1, gain: 0.05 });
      });
    },
    /** The pickup chime climbs a semitone with the combo, so a hot streak sounds hot. */
    pickup(combo) {
      play((ctx, out) => {
        const base = 660 * 2 ** ((Math.min(combo, 8) - 1) / 12);
        tone(ctx, out, { type: 'sine', from: base, seconds: 0.12, gain: 0.1 });
        tone(ctx, out, { type: 'sine', from: base * 1.5, seconds: 0.14, gain: 0.07, when: 0.05 });
      });
    },
    hit() {
      play((ctx, out) => {
        tone(ctx, out, { type: 'sawtooth', from: 220, to: 55, seconds: 0.35, gain: 0.16 });
        tone(ctx, out, { type: 'square', from: 90, to: 40, seconds: 0.3, gain: 0.1 });
      });
    },
    wave() {
      play((ctx, out) => {
        [523.25, 659.25, 783.99].forEach((note, index) => {
          tone(ctx, out, { type: 'triangle', from: note, seconds: 0.18, gain: 0.09, when: index * 0.09 });
        });
      });
    },
    gameOver() {
      play((ctx, out) => {
        [392, 311.13, 233.08, 155.56].forEach((note, index) => {
          tone(ctx, out, { type: 'triangle', from: note, seconds: 0.32, gain: 0.1, when: index * 0.16 });
        });
      });
    },
  };
}
