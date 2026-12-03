// Procedural Web Audio: every sound is synthesised from oscillators and filtered noise, so the
// game ships no audio files. The context starts on the first user gesture; the mute choice is
// remembered, and busy sounds (coins, whistles) are rate limited so a big fleet stays pleasant.

const MUTE_KEY = 'harborline.muted';

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function createAudio() {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let muted = readMuted();
  const lastPlayed = new Map();

  function unlock() {
    if (!context) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      context = new Ctx();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
  }

  function envelope(start, length, peak) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(master);
    return gain;
  }

  function tone(freq, length, opts = {}) {
    const start = context.currentTime + (opts.delay ?? 0);
    const osc = context.createOscillator();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(opts.slide, start + length);
    osc.connect(envelope(start, length, opts.volume ?? 0.2));
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  function noise(length, cutoff, opts = {}) {
    const start = context.currentTime + (opts.delay ?? 0);
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = opts.filter ?? 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(envelope(start, length, opts.volume ?? 0.2));
    source.start(start);
    source.stop(start + length + 0.05);
  }

  const SOUNDS = {
    click: () => tone(660, 0.07, { type: 'square', volume: 0.07 }),
    error: () => {
      tone(180, 0.18, { type: 'sawtooth', volume: 0.12 });
      tone(140, 0.2, { type: 'sawtooth', volume: 0.1, delay: 0.1 });
    },
    build: () => {
      noise(0.14, 900, { volume: 0.35 });
      tone(240, 0.12, { slide: 120, volume: 0.2 });
      tone(520, 0.08, { delay: 0.08, type: 'square', volume: 0.06 });
    },
    bulldoze: () => noise(0.35, 420, { volume: 0.4 }),
    coin: () => {
      tone(988, 0.08, { type: 'square', volume: 0.07 });
      tone(1319, 0.2, { type: 'square', volume: 0.07, delay: 0.06 });
    },
    whistle: () => {
      for (const f of [622, 740]) tone(f, 0.55, { type: 'sine', volume: 0.09, slide: f * 1.02 });
      noise(0.5, 2400, { filter: 'bandpass', volume: 0.05 });
    },
    horn: () => {
      tone(147, 0.6, { type: 'sawtooth', volume: 0.09 });
      tone(185, 0.6, { type: 'sawtooth', volume: 0.06 });
    },
    truck: () => tone(392, 0.12, { type: 'square', volume: 0.05 }),
    fanfare: () => [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.3, { delay: k * 0.11, volume: 0.18 })),
    research: () => [440, 554, 659, 880, 1109].forEach((f, k) => tone(f, 0.25, { delay: k * 0.07, type: 'sine', volume: 0.16 })),
    alert: () => {
      tone(880, 0.12, { type: 'square', volume: 0.08 });
      tone(660, 0.18, { type: 'square', volume: 0.08, delay: 0.14 });
    },
    month: () => [392, 523].forEach((f, k) => tone(f, 0.2, { delay: k * 0.1, type: 'sine', volume: 0.12 })),
  };
  const GAP = { coin: 0.18, whistle: 2.5, horn: 3, truck: 1.5, alert: 1, build: 0.05 };

  return {
    unlock,
    play(name) {
      if (!context || muted || !SOUNDS[name]) return;
      const now = context.currentTime;
      if (now - (lastPlayed.get(name) ?? -9) < (GAP[name] ?? 0.04)) return;
      lastPlayed.set(name, now);
      SOUNDS[name]();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: the choice then lasts this visit only.
      }
      return muted;
    },
    isMuted: () => muted,
  };
}
