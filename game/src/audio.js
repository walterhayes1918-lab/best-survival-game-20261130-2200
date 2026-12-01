// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise shaped into game sounds.

/** Create the sound engine. It stays silent until the first user gesture. */
export function createAudio() {
  const engine = {
    ctx: null,
    master: null,
    muted: false,
    windNodes: null,

    /** Build the AudioContext on first interaction (browsers require it). */
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        this.master.connect(this.ctx.destination);
        this.startWind();
        return true;
      } catch (err) {
        return false;
      }
    },

    setMuted(muted) {
      this.muted = muted;
      if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    },

    /** A quiet looping wind bed, made from filtered noise. */
    startWind() {
      const ctx = this.ctx;
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      source.connect(filter).connect(gain).connect(this.master);
      source.start();
      this.windNodes = { source, filter, gain };
    },

    /** The wind rises at night and calms by day. */
    setNightWind(night) {
      if (!this.windNodes) return;
      const target = night ? 0.11 : 0.04;
      this.windNodes.gain.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 1.5);
    },

    /** A short tone with a pitch slide and a volume envelope. */
    tone(freqStart, freqEnd, duration, type, volume, delay = 0) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain).connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    },

    /** A burst of filtered noise: chops, thuds, growls. */
    noise(duration, filterFreq, volume, delay = 0, type = 'bandpass') {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + delay;
      const length = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      source.connect(filter).connect(gain).connect(this.master);
      source.start(t0);
    },

    /** Play one named game sound. */
    play(name) {
      if (!this.ctx || this.muted) return;
      switch (name) {
        case 'chop-wood':
          this.noise(0.09, 900, 0.5);
          this.tone(160, 70, 0.1, 'triangle', 0.35);
          break;
        case 'chop-stone':
          this.noise(0.06, 2400, 0.4, 0, 'highpass');
          this.tone(420, 240, 0.06, 'square', 0.12);
          break;
        case 'gather-berries':
          this.tone(720, 1080, 0.09, 'sine', 0.25);
          this.tone(1080, 1440, 0.09, 'sine', 0.2, 0.07);
          break;
        case 'hit-wolf':
          this.noise(0.12, 500, 0.55);
          this.tone(220, 90, 0.14, 'sawtooth', 0.25);
          break;
        case 'wolf-die':
          this.tone(300, 60, 0.5, 'sawtooth', 0.22);
          break;
        case 'wolf-growl':
          this.tone(95, 70, 0.7, 'sawtooth', 0.16);
          this.noise(0.6, 240, 0.2, 0, 'lowpass');
          break;
        case 'hurt':
          this.tone(300, 120, 0.25, 'square', 0.22);
          break;
        case 'eat':
          this.tone(500, 700, 0.08, 'sine', 0.3);
          this.tone(650, 900, 0.08, 'sine', 0.25, 0.09);
          break;
        case 'build':
          this.noise(0.14, 300, 0.5, 0, 'lowpass');
          this.tone(120, 60, 0.16, 'triangle', 0.4);
          break;
        case 'wall-hit':
          this.noise(0.08, 700, 0.35);
          break;
        case 'pickup':
          this.tone(880, 1320, 0.1, 'sine', 0.22);
          break;
        case 'dawn':
          this.tone(523, 523, 0.18, 'sine', 0.25);
          this.tone(659, 659, 0.18, 'sine', 0.25, 0.15);
          this.tone(784, 784, 0.3, 'sine', 0.25, 0.3);
          break;
        case 'nightfall':
          this.tone(392, 392, 0.2, 'sine', 0.2);
          this.tone(311, 311, 0.35, 'sine', 0.2, 0.18);
          break;
        case 'victory':
          [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.35, 'sine', 0.28, i * 0.16));
          break;
        case 'gameover':
          [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.94, 0.4, 'triangle', 0.25, i * 0.22));
          break;
        default:
          break;
      }
    },
  };
  return engine;
}
