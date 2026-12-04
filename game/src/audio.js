// Sound only, through WebAudio: no audio files, nothing over the network.
// A scan ping, a discovery chime, a hull thud and a soft docking blip.
// The context is created on the first user gesture, so it never blocks load.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = AudioContext ? new AudioContext() : null;
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() {
      ensure();
    },
    scanStart() {
      tone(880, 0.18, 'sine', 0.05, 1320);
    },
    scanDone() {
      tone(660, 0.12, 'sine', 0.06);
      setTimeout(() => tone(990, 0.22, 'sine', 0.06), 110);
    },
    hit() {
      tone(140, 0.25, 'square', 0.07, 70);
    },
    dock() {
      tone(520, 0.1, 'sine', 0.04);
    },
  };
}
