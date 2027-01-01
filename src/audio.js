// Prism Drift — fully procedural music & sound effects (Web Audio, no assets).

const STORAGE_KEY = 'prismdrift.sound.v1';

const CHORDS = [
  { pad: [110.0, 164.81, 277.18, 415.3], sub: 55.0, arp: [440.0, 554.37, 659.25, 830.61, 739.99, 554.37, 659.25] },
  { pad: [92.5, 138.59, 220.0, 329.63], sub: 46.25, arp: [369.99, 440.0, 554.37, 739.99, 659.25, 554.37, 440.0] },
  { pad: [73.42, 110.0, 185.0, 277.18], sub: 36.71, arp: [293.66, 369.99, 440.0, 587.33, 739.99, 587.33, 440.0] },
  { pad: [82.41, 123.47, 207.65, 293.66], sub: 41.2, arp: [329.63, 415.3, 493.88, 659.25, 739.99, 659.25, 493.88] },
];
const ARP_OFFSETS = [0.02, 0.68, 1.32, 2.06, 2.78, 3.5, 4.1];
const CHORD_DUR = 5.2;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.musicDelay = null;
    this.noiseBuffer = null;
    this.musicStarted = false;
    this.musicTimer = null;
    this.nextChordTime = 0;
    this.chordIndex = 0;
    this.enabled = true;
    try {
      this.enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch { /* storage can be unavailable */ }
  }

  async unlock() {
    try {
      if (!this.ctx) this._build();
      if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume();
      if (this.enabled && this.ctx) this.startMusic();
    } catch (error) {
      console.warn('[audio] unavailable', error);
    }
  }

  _build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.enabled ? 0.8 : 0.0001;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 22;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.24;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    this.master = master;

    const music = ctx.createGain();
    music.gain.value = 0.62;
    music.connect(master);
    this.musicBus = music;

    const sfx = ctx.createGain();
    sfx.gain.value = 0.9;
    sfx.connect(master);
    this.sfxBus = sfx;

    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.46;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(music);
    this.musicDelay = delay;

    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    try {
      localStorage.setItem(STORAGE_KEY, this.enabled ? 'on' : 'off');
    } catch { /* ignore */ }
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.enabled ? 0.8 : 0.0001, t, 0.05);
    }
    if (this.enabled) this.unlock();
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  // ── low-level voices ──────────────────────────────────────────
  _voice(dest, freq, delay, dur, opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !dest) return;
    const {
      type = 'sine', gain = 0.08, attack = 0.008, release = 0.18,
      slideTo = 0, detune = 0, pan = 0, delaySend = 0,
    } = opts;
    const when = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    osc.detune.value = detune;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), when + dur);
    const env = ctx.createGain();
    const safeAttack = Math.min(attack, dur * 0.7);
    const peak = Math.max(0.0002, gain);
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(peak, when + safeAttack);
    const releaseStart = Math.max(when + safeAttack, when + dur - release);
    env.gain.setValueAtTime(peak, releaseStart);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(env);
    let tail = env;
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      tail.connect(panner);
      tail = panner;
    }
    tail.connect(dest);
    if (delaySend > 0 && this.musicDelay) {
      const send = ctx.createGain();
      send.gain.value = delaySend;
      tail.connect(send);
      send.connect(this.musicDelay);
    }
    osc.start(when);
    osc.stop(when + dur + 0.06);
  }

  _noise(delay, dur, opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer || !this.sfxBus) return;
    const {
      gain = 0.08, attack = 0.01, release = 0.2, type = 'bandpass',
      freq = 900, freqEnd = 0, q = 0.9, dest = this.sfxBus,
    } = opts;
    const when = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, when);
    filter.Q.value = q;
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), when + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(gain, when + Math.min(attack, dur * 0.5));
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(when);
    src.stop(when + dur + 0.05);
  }

  // ── music ─────────────────────────────────────────────────────
  startMusic() {
    if (this.musicStarted || !this.ctx) return;
    this.musicStarted = true;
    this.nextChordTime = this.ctx.currentTime + 0.15;
    this.chordIndex = 0;
    this.musicTimer = setInterval(() => this._tickMusic(), 200);
    this._tickMusic();
  }

  _tickMusic() {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.nextChordTime < now - 1.5) this.nextChordTime = now + 0.05;
    let guard = 0;
    while (this.nextChordTime < now + 0.9 && guard++ < 4) {
      this._scheduleChord(this.chordIndex, this.nextChordTime);
      this.nextChordTime += CHORD_DUR;
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
    }
  }

  _scheduleChord(index, when) {
    const ctx = this.ctx;
    if (!ctx) return;
    const chord = CHORDS[index];
    const offset = Math.max(0, when - ctx.currentTime);

    // Warm, breathing pad through a gentle low-pass.
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(700, when);
    padFilter.frequency.linearRampToValueAtTime(1500, when + CHORD_DUR * 0.55);
    padFilter.frequency.linearRampToValueAtTime(650, when + CHORD_DUR);
    padFilter.Q.value = 0.5;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.55;
    padFilter.connect(padGain);
    padGain.connect(this.musicBus);

    chord.pad.forEach((freq, i) => {
      this._voice(padFilter, freq, offset, CHORD_DUR + 0.6, {
        type: i % 2 === 0 ? 'triangle' : 'sine', gain: 0.034, attack: 1.3, release: 2.1,
        detune: i % 2 === 0 ? -4 : 5, pan: (i - 1.5) * 0.22, delaySend: 0.12,
      });
    });
    this._voice(this.musicBus, chord.sub, offset, CHORD_DUR + 0.4, {
      type: 'sine', gain: 0.05, attack: 1.1, release: 1.8, delaySend: 0.05,
    });

    // A drifting constellation of soft bells.
    chord.arp.forEach((freq, i) => {
      const delay = offset + ARP_OFFSETS[i];
      const pan = ((i % 2 === 0 ? -1 : 1) * (0.28 + (i % 3) * 0.06));
      this._voice(this.musicBus, freq, delay, 1.65, {
        type: 'sine', gain: 0.032, attack: 0.018, release: 1.35, pan, delaySend: 0.55,
      });
      this._voice(this.musicBus, freq * 2, delay, 0.9, {
        type: 'triangle', gain: 0.007, attack: 0.01, release: 0.75, pan, delaySend: 0.4,
      });
    });
  }

  // ── sound effects ─────────────────────────────────────────────
  uiClick() {
    if (!this.ctx || !this.enabled) return;
    this._voice(this.sfxBus, 620, 0, 0.09, { type: 'sine', gain: 0.06, attack: 0.004, release: 0.07, slideTo: 840 });
  }

  jump() {
    if (!this.ctx || !this.enabled) return;
    this._voice(this.sfxBus, 250, 0, 0.2, { type: 'sine', gain: 0.1, attack: 0.006, release: 0.16, slideTo: 620 });
    this._voice(this.sfxBus, 500, 0.01, 0.14, { type: 'triangle', gain: 0.025, attack: 0.005, release: 0.12, slideTo: 1040 });
    this._noise(0, 0.12, { gain: 0.018, type: 'highpass', freq: 1800, q: 0.5 });
  }

  doubleJump() {
    if (!this.ctx || !this.enabled) return;
    this._voice(this.sfxBus, 430, 0, 0.16, { type: 'sine', gain: 0.085, attack: 0.005, release: 0.13, slideTo: 880 });
    this._voice(this.sfxBus, 660, 0.06, 0.22, { type: 'triangle', gain: 0.06, attack: 0.005, release: 0.18, slideTo: 1420 });
    this._voice(this.sfxBus, 1320, 0.07, 0.35, { type: 'sine', gain: 0.026, attack: 0.01, release: 0.28, slideTo: 1760 });
    this._noise(0.01, 0.2, { gain: 0.03, type: 'bandpass', freq: 2600, freqEnd: 5200, q: 1.1 });
  }

  land(impact = 1) {
    if (!this.ctx || !this.enabled) return;
    const strength = Math.min(1, 0.45 + impact * 0.06);
    this._voice(this.sfxBus, 140, 0, 0.13, { type: 'sine', gain: 0.11 * strength, attack: 0.005, release: 0.1, slideTo: 56 });
    this._noise(0, 0.1, { gain: 0.045 * strength, type: 'lowpass', freq: 420, freqEnd: 160, q: 0.6 });
  }

  dash() {
    if (!this.ctx || !this.enabled) return;
    this._noise(0, 0.28, { gain: 0.14, type: 'bandpass', freq: 2200, freqEnd: 360, q: 1.3, attack: 0.015, release: 0.24 });
    this._voice(this.sfxBus, 230, 0, 0.2, { type: 'sawtooth', gain: 0.035, attack: 0.008, release: 0.16, slideTo: 85 });
    this._voice(this.sfxBus, 880, 0.02, 0.12, { type: 'sine', gain: 0.04, attack: 0.006, release: 0.1, slideTo: 440 });
  }

  collect(n) {
    if (!this.ctx || !this.enabled) return;
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const semitone = steps[Math.max(0, Math.min(steps.length - 1, n - 1))];
    const freq = 523.25 * Math.pow(2, semitone / 12);
    this._voice(this.sfxBus, freq, 0, 0.7, { type: 'sine', gain: 0.12, attack: 0.006, release: 0.58, delaySend: 0.4 });
    this._voice(this.sfxBus, freq * 2, 0.008, 0.42, { type: 'triangle', gain: 0.032, attack: 0.006, release: 0.34, delaySend: 0.35 });
    this._voice(this.sfxBus, freq * 1.5, 0.075, 0.5, { type: 'sine', gain: 0.045, attack: 0.008, release: 0.4, delaySend: 0.35 });
    this._noise(0.02, 0.26, { gain: 0.024, type: 'highpass', freq: 5200, q: 0.7, release: 0.22 });
  }

  hit() {
    if (!this.ctx || !this.enabled) return;
    this._voice(this.sfxBus, 250, 0, 0.38, { type: 'sawtooth', gain: 0.1, attack: 0.004, release: 0.3, slideTo: 68 });
    this._voice(this.sfxBus, 140, 0.01, 0.32, { type: 'triangle', gain: 0.13, attack: 0.004, release: 0.26, slideTo: 46 });
    this._noise(0, 0.26, { gain: 0.13, type: 'lowpass', freq: 1300, freqEnd: 260, q: 0.8 });
  }

  gateOpen() {
    if (!this.ctx || !this.enabled) return;
    const notes = [220.0, 329.63, 440.0, 554.37, 659.25, 880.0];
    notes.forEach((freq, i) => {
      this._voice(this.sfxBus, freq, 0.05 + i * 0.085, 3.6, {
        type: i % 2 === 0 ? 'triangle' : 'sine', gain: 0.055, attack: 0.7, release: 2.2, delaySend: 0.45, pan: (i - 2.5) * 0.14,
      });
    });
    this._voice(this.sfxBus, 110, 0.05, 3.4, { type: 'sine', gain: 0.075, attack: 0.8, release: 2.0 });
    this._noise(0.05, 1.7, { gain: 0.036, type: 'bandpass', freq: 900, freqEnd: 4800, q: 0.8, attack: 0.7, release: 1.2 });
  }

  win() {
    if (!this.ctx || !this.enabled) return;
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51, 1567.98, 2093.0];
    const times = [0, 0.11, 0.22, 0.34, 0.5, 0.62, 0.76, 0.92];
    melody.forEach((freq, i) => {
      this._voice(this.sfxBus, freq, times[i], 1.35, { type: 'sine', gain: 0.095, attack: 0.008, release: 1.15, delaySend: 0.45, pan: (i % 2 ? 0.2 : -0.2) });
      this._voice(this.sfxBus, freq * 2, times[i] + 0.006, 0.6, { type: 'triangle', gain: 0.02, attack: 0.006, release: 0.5, delaySend: 0.35 });
    });
    [130.81, 196.0, 261.63, 329.63, 392.0].forEach((freq, i) => {
      this._voice(this.sfxBus, freq, 0.05 + i * 0.03, 3.6, { type: 'triangle', gain: 0.04, attack: 0.4, release: 2.2, delaySend: 0.25 });
    });
  }

  lose() {
    if (!this.ctx || !this.enabled) return;
    const notes = [329.63, 293.66, 246.94, 220.0, 164.81];
    notes.forEach((freq, i) => {
      this._voice(this.sfxBus, freq, i * 0.17, 0.95, { type: 'triangle', gain: 0.075, attack: 0.02, release: 0.75, slideTo: freq * 0.94, delaySend: 0.35 });
      this._voice(this.sfxBus, freq * 0.5, i * 0.17, 0.95, { type: 'sine', gain: 0.06, attack: 0.02, release: 0.75 });
    });
    this._noise(0, 0.7, { gain: 0.06, type: 'lowpass', freq: 700, freqEnd: 140, q: 0.7, attack: 0.04, release: 0.6 });
  }
}
