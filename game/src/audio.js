// Synthesised sound: no audio files. A sawtooth engine whose pitch follows
// speed, filtered noise for tyre scrub, and short beeps for the countdown.
// Everything is guarded: headless renders and muted browsers just skip it.

export function createAudio() {
  const api = { ctx: null, engine: null, engineGain: null, noise: null, noiseGain: null, muted: false };
  api.init = () => {
    if (api.ctx || api.muted) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { api.muted = true; return; }
      const ctx = new Ctx();
      api.ctx = ctx;
      api.engine = ctx.createOscillator();
      api.engine.type = 'sawtooth';
      api.engine.frequency.value = 60;
      api.engineGain = ctx.createGain();
      api.engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      api.engine.connect(filter).connect(api.engineGain).connect(ctx.destination);
      api.engine.start();
      const len = ctx.sampleRate * 0.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      api.noise = ctx.createBufferSource();
      api.noise.buffer = buf;
      api.noise.loop = true;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.value = 700;
      api.noiseGain = ctx.createGain();
      api.noiseGain.gain.value = 0;
      api.noise.connect(nFilter).connect(api.noiseGain).connect(ctx.destination);
      api.noise.start();
    } catch {
      api.muted = true;
    }
  };
  api.engineNote = (speed, drifting) => {
    if (!api.ctx || api.muted) return;
    const t = api.ctx.currentTime;
    api.engine.frequency.setTargetAtTime(55 + speed * 0.55, t, 0.08);
    api.engineGain.gain.setTargetAtTime(0.045 + Math.min(0.05, speed / 8000), t, 0.1);
    api.noiseGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.05);
  };
  api.beep = (freq, dur = 0.14) => {
    if (!api.ctx || api.muted) return;
    try {
      const osc = api.ctx.createOscillator();
      const gain = api.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, api.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, api.ctx.currentTime + dur);
      osc.connect(gain).connect(api.ctx.destination);
      osc.start();
      osc.stop(api.ctx.currentTime + dur);
    } catch { /* sound is optional */ }
  };
  api.quiet = () => {
    if (!api.ctx || api.muted) return;
    const t = api.ctx.currentTime;
    api.engineGain.gain.setTargetAtTime(0, t, 0.05);
    api.noiseGain.gain.setTargetAtTime(0, t, 0.05);
  };
  return api;
}
