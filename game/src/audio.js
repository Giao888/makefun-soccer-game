// All sound is synthesized in code with WebAudio: a kick thump, a pass tick,
// a referee whistle and a crowd swell. No audio files, no network. Every call
// is guarded so a headless run (or a browser that refuses audio) just stays
// silent instead of throwing.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdSrc = null;
  let unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      unlocked = true;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // Call from a real user gesture (start, first click) so the context resumes.
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freqStart, freqEnd, seconds, type, volume, when = 0) {
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch { /* silent */ }
  }

  function noise(seconds, volume, filterFreq) {
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.max(1, Math.floor(c.sampleRate * seconds));
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = c.createGain();
      gain.gain.value = volume;
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
    } catch { /* silent */ }
  }

  return {
    unlock,
    get ready() { return unlocked; },

    kick(power = 0.6) {
      tone(150, 42, 0.16, 'sine', 0.25 + 0.45 * power);
      noise(0.05, 0.12, 900);
    },
    pass() {
      tone(320, 180, 0.07, 'triangle', 0.12);
    },
    tackle() {
      noise(0.12, 0.14, 500);
    },
    whistle(kind) {
      // kind: 'kickoff' (one blast), 'goal' (two short), 'fulltime' (three).
      const blasts = kind === 'fulltime' ? 3 : kind === 'goal' ? 2 : 1;
      for (let i = 0; i < blasts; i += 1) {
        const at = i * (kind === 'fulltime' ? 0.35 : 0.22);
        tone(2350, 2250, 0.22, 'square', 0.07, at);
        tone(2470, 2380, 0.22, 'square', 0.05, at);
      }
    },
    cheer(level = 1) {
      noise(1.6, 0.1 + 0.22 * level, 1100);
      tone(520, 780, 0.5, 'sine', 0.05);
    },
    // A low crowd bed that swells with excitement; started once, then the
    // level is nudged by the match instead of restarting the noise.
    startCrowd() {
      const c = ensure();
      if (!c || crowdSrc) return;
      try {
        const len = c.sampleRate * 2;
        const buffer = c.createBuffer(1, len, c.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
        crowdSrc = c.createBufferSource();
        crowdSrc.buffer = buffer;
        crowdSrc.loop = true;
        const filter = c.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        crowdGain = c.createGain();
        crowdGain.gain.value = 0.015;
        crowdSrc.connect(filter).connect(crowdGain).connect(c.destination);
        crowdSrc.start();
      } catch { /* silent */ }
    },
    setCrowd(level) {
      if (crowdGain && ctx) {
        try {
          crowdGain.gain.setTargetAtTime(0.012 + 0.05 * level, ctx.currentTime, 0.4);
        } catch { /* silent */ }
      }
    },
  };
}
