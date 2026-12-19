/* ============================================================================
   اجري يا وحش — v2, rebuilt around feel.

   What is different from v1, and why:
   - fixed 120Hz simulation, so the jump arc is the same on every phone
   - input buffer + coyote time: a late tap is the normal case, not the miss
   - a 75ms crouch before takeoff. It gives the jump weight AND makes the
     double tap unambiguous, because the second tap arrives during the crouch
     and converts it into a slide instead of a hop.
   - asymmetric gravity: fast fall, so the arc lands instead of floats
   - squash and stretch, a landing dip, a camera that follows and shakes
   - chasers with their own behaviour: they lunge when you stumble, stop to
     eat when you take a sandwich, and shout at you
   - generated music with four layers that build with speed, plus a street bed
   ========================================================================= */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ utils */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndi = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const easeOut = (t) => 1 - (1 - t) * (1 - t);
  const easeIn = (t) => t * t;
  const approach = (v, target, delta) => (v < target ? Math.min(v + delta, target) : Math.max(v - delta, target));
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* none */ } };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ----------------------------------------------------------------- tuning */
  const T = {
    step: 1 / 120,

    /* jump: rise 0.29s, fall 0.25s, apex 140. Asymmetric so it lands. */
    gUp: 3100,
    gDown: 4300,
    jumpV: 1000,
    jumpCut: 0.55,          /* velocity kept when the finger lifts early */
    holdGain: 0.13,         /* extra rise while held */
    anticipate: 0.05,       /* crouch before leaving the ground */
    jumpBuffer: 0.145,      /* a tap this early still fires on landing */
    coyote: 0.085,          /* jump still works this long after leaving ground */
    slideTime: 0.52,
    slideCooldown: 0.10,

    /* pace: slow enough at the start to feel the street pick up */
    startSpeed: 240,
    topSpeed: 455,
    rampSeconds: 28,
    stumbleSlow: 0.55,
    stumbleTime: 0.42,

    /* the chase */
    gapA: 0.0105,
    gapB: 0.000125,
    gapOnHit: 0.060,
    gapOnSandwich: 0.120,
    hitStop: 0.055,
    slowMoOnCatch: 0.30,

    /* world */
    spawnFrom: 1.30,
    spawnTo: 0.86,
    sandwichEvery: [10.0, 15.0],
    runnerX: 128,
    groundAt: 0.800,
    coinValue: 1
  };

  const K = 1.40;   /* art scale */

  /* ------------------------------------------------------------- characters */
  /* a roster, not a palette: different height, build, headwear and prop,
     so each one is a different silhouette on the road */
  const CHARS = [
    { id: 'hero', name: 'بتاع العيش', desc: 'نزل يجيب العيش ورجع متأخر', price: 0,
      build: { h: 1.00, w: 1.00 }, head: 'hair', garment: 'galabeya', prop: 'bread',
      top: '#3E6FA8', topDark: '#2F5686', bottom: '#8FA0B4', skin: '#C98A5B', hair: '#2A211C',
      shoe: '#2A211C', accent: '#E8C15A',
      galabeya: '#3E6FA8', galabeyaDark: '#31588A', trouser: '#8FA0B4' },
    { id: 'tuktuk', name: 'سواق التوك توك', desc: 'التوك توك اتسحب، فجرى', price: 40,
      build: { h: 0.96, w: 1.14 }, head: 'cap', garment: 'suit', prop: 'none',
      top: '#2F6E68', topDark: '#245551', bottom: '#C9B36A', skin: '#A9693A', hair: '#1F1812',
      shoe: '#26201A', accent: '#C7462F',
      galabeya: '#2F6E68', galabeyaDark: '#245551', trouser: '#C9B36A' },
    { id: 'corn', name: 'بتاع الذرة', desc: 'سايب عربية الذرة ومجري', price: 120,
      build: { h: 1.06, w: 0.92 }, head: 'taqiyah', garment: 'galabeya', prop: 'tray',
      top: '#E4E0D2', topDark: '#C7C2B0', bottom: '#6C7A82', skin: '#B9793F', hair: '#241C16',
      shoe: '#33291F', accent: '#D9A32B',
      galabeya: '#E4E0D2', galabeyaDark: '#C7C2B0', trouser: '#6C7A82' },
    { id: 'kid', name: 'الطفل بتاع الدرس', desc: 'الدرس بدأ وهو لسه في الشارع', price: 250,
      build: { h: 0.84, w: 0.90 }, head: 'hair', garment: 'shirt', prop: 'schoolbag',
      top: '#DCE6EC', topDark: '#BCCBD6', bottom: '#3B4A5A', skin: '#D09468', hair: '#33261C',
      shoe: '#2C2620', accent: '#E4633F',
      galabeya: '#DCE6EC', galabeyaDark: '#BCCBD6', trouser: '#3B4A5A' },
    { id: 'om', name: 'أم العيال', desc: 'جاية من الفرن قبل ما يبرد', price: 400,
      build: { h: 0.99, w: 1.02 }, head: 'hijab', garment: 'galabeya', prop: 'none',
      top: '#5B3A6B', topDark: '#452A53', bottom: '#4A3358', skin: '#C08055', hair: '#20160F',
      shoe: '#2A211C', accent: '#7A4E8C',
      galabeya: '#5B3A6B', galabeyaDark: '#452A53', trouser: '#4A3358' }
  ];

  /* ---------------------------------------------------------------- storage */
  const SAVE_KEY = 'run-ya-wahsh-v2';
  const Save = {
    data: { coins: 0, unlocked: ['hero'], selected: 'hero', best: 0, bestMeters: 0, sound: true, runs: 0, seenSlide: false, name: '' },
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          if (d && typeof d === 'object') {
            this.data = Object.assign(this.data, d);
            if (!Array.isArray(this.data.unlocked) || this.data.unlocked.indexOf('hero') < 0) this.data.unlocked = ['hero'];
            if (this.data.unlocked.indexOf(this.data.selected) < 0) this.data.selected = 'hero';
          }
        }
      } catch (e) { /* private mode: play with defaults */ }
      return this.data;
    },
    save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ } }
  };
  const charById = (id) => CHARS.find((c) => c.id === id) || CHARS[0];
  const currentChar = () => charById(Save.data.selected);

  /* ==================================================================== input
     Everything the fingers do lands here first. The game never reads raw
     events: it reads intent, with a buffer and a coyote window, so a tap that
     is a little early or a little late still counts.
     ======================================================================== */
  const Input = {
    pending: null,          /* exactly one intent at a time: {kind, age} */
    jumpHeld: false,
    lastTapAt: -1,
    presses: 0,

    /* zone: 'high' | 'low'. A low tap is a slide on purpose, never a jump.
       Two taps inside 260ms are one slide, and the first of them does not
       leave the ground, because the crouch has not finished yet. */
    press(now) {
      /* one tap, one meaning: the game has exactly one input */
      this.lastTapAt = now;
      this.presses++;
      this.jumpHeld = true;
      this.pending = { kind: 'jump', age: 0 };
    },
    release() { this.jumpHeld = false; },
    tick(dt) {
      if (this.pending) {
        this.pending.age += dt;
        if (this.pending.age > T.jumpBuffer) this.pending = null;
      }
    },
    peek() { return this.pending; },
    take() { const p = this.pending; this.pending = null; return p; }
  };

  /* ==================================================================== audio
     Four generated layers that build with speed, a street bed under them, and
     the music ducks under the sound effects.
     ======================================================================== */
  const Sound = {
    ctx: null, master: null, music: null, sfx: null, amb: null, duck: null,
    on: true, playing: false, step: 0, nextTime: 0, timer: null, bpm: 104, layer: 0,
    ambNodes: null,

    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.on ? 0.95 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 4;
      comp.attack.value = 0.004; comp.release.value = 0.2;
      this.master.connect(comp);
      comp.connect(ctx.destination);

      this.duck = ctx.createGain();
      this.duck.gain.value = 1;
      this.duck.connect(this.master);

      this.music = ctx.createGain(); this.music.gain.value = 0.30; this.music.connect(this.duck);
      this.sfx = ctx.createGain(); this.sfx.gain.value = 0.85; this.sfx.connect(this.master);
      this.amb = ctx.createGain(); this.amb.gain.value = 0.16; this.amb.connect(this.master);
      return ctx;
    },

    resume() { const c = this.init(); if (c && c.state === 'suspended') c.resume(); },

    setOn(v) {
      this.on = !!v; Save.data.sound = this.on; Save.save();
      if (this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.on ? 0.95 : 0, t, 0.02);
      }
      if (!this.on) this.stopAmbience();
    },

    /* ---------------------------------------------------------- primitives */
    tone(o) {
      const ctx = this.ctx; if (!ctx) return;
      const t0 = o.at || ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      osc.type = o.type || 'triangle';
      osc.frequency.setValueAtTime(o.f0, t0);
      if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + (o.glide || o.dur));
      f.type = o.filter || 'lowpass';
      f.frequency.setValueAtTime(o.cutoff || 2800, t0);
      f.Q.value = o.q || 0.8;
      const peak = o.gain == null ? 0.3 : o.gain;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(f); f.connect(g); g.connect(o.bus || this.sfx);
      osc.start(t0); osc.stop(t0 + o.dur + 0.03);
      return osc;
    },

    noise(o) {
      const ctx = this.ctx; if (!ctx) return;
      const t0 = o.at || ctx.currentTime;
      const dur = o.dur || 0.08;
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.decay || 1.4);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = o.filter || 'bandpass';
      f.frequency.setValueAtTime(o.freq || 3200, t0);
      if (o.freq1) f.frequency.exponentialRampToValueAtTime(o.freq1, t0 + dur);
      f.Q.value = o.q || 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(o.gain == null ? 0.25 : o.gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(o.bus || this.sfx);
      src.start(t0); src.stop(t0 + dur);
    },

    /* --------------------------------------------------------------- effects */
    duckMusic(amount, time) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      this.duck.gain.cancelScheduledValues(t);
      this.duck.gain.setTargetAtTime(1 - amount, t, 0.01);
      this.duck.gain.setTargetAtTime(1, t + (time || 0.14), 0.06);
    },

    /* a footfall on asphalt: a scuff of grit and a soft body, never a click */
    sfxStep(i, speed) {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const v = Math.min(1, Math.max(0.6, (speed || 420) / 640));
      const alt = i ? 1 : 0.92;
      this.noise({ dur: 0.055, freq: 1250 * alt, freq1: 520, filter: 'bandpass', gain: 0.052 * v, q: 0.9, at: t, decay: 2.4 });
      this.tone({ type: 'sine', f0: 98 * alt, f1: 62, dur: 0.06, gain: 0.042 * v, cutoff: 300, at: t });
    },
    sfxJump() {
      this.resume();
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.noise({ dur: 0.17, freq: 700, freq1: 2400, filter: 'bandpass', gain: 0.070, q: 0.7, at: t, decay: 1.1 });
      this.tone({ type: 'sine', f0: 205, f1: 330, dur: 0.13, gain: 0.055, cutoff: 1300, at: t });
    },
    sfxLand() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'sine', f0: 120, f1: 46, dur: 0.17, gain: 0.21, cutoff: 300, at: t });
      this.noise({ dur: 0.13, freq: 620, freq1: 150, filter: 'lowpass', gain: 0.14, decay: 2.0, at: t });
      this.noise({ dur: 0.05, freq: 2100, freq1: 900, filter: 'bandpass', gain: 0.05, at: t });
    },
    sfxSlide() {
      this.noise({ dur: 0.34, freq: 1900, freq1: 320, filter: 'bandpass', gain: 0.13, q: 0.7 });
    },
    sfxCoin(step) {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const p = 1 + Math.min(step || 0, 10) * 0.032;   /* a little rise per coin */
      this.tone({ type: 'triangle', f0: 880 * p, dur: 0.075, gain: 0.125, cutoff: 4200, at: t });
      this.tone({ type: 'sine', f0: 1320 * p, dur: 0.11, gain: 0.085, cutoff: 5200, at: t + 0.035 });
      this.duckMusic(0.08, 0.07);
    },
    sfxSandwich() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      for (let i = 0; i < 3; i++) {
        this.noise({ dur: 0.05, freq: 820 + i * 260, filter: 'bandpass', gain: 0.18, at: t + i * 0.07, q: 2.4 });
      }
      this.tone({ type: 'sine', f0: 480, f1: 720, dur: 0.2, gain: 0.13, at: t + 0.18 });
      this.duckMusic(0.22, 0.2);
    },
    /* a body meeting metal: low weight first, grit after, no buzz */
    sfxCrash() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'sine', f0: 150, f1: 42, dur: 0.23, gain: 0.26, cutoff: 420, at: t });
      this.noise({ dur: 0.17, freq: 900, freq1: 120, filter: 'lowpass', gain: 0.22, decay: 1.8, at: t });
      this.noise({ dur: 0.09, freq: 3200, freq1: 1400, filter: 'bandpass', gain: 0.06, at: t + 0.01 });
      this.duckMusic(0.40, 0.20);
    },
    sfxHit() { this.sfxCrash(); },
    /* the reward for a clean stretch: two soft notes, higher each time */
    sfxClean(streak) {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const k = Math.min(Math.max(streak || 1, 1), 4) - 1;
      this.tone({ type: 'triangle', f0: notes[k], dur: 0.10, gain: 0.070, cutoff: 3600, at: t });
      this.tone({ type: 'triangle', f0: notes[(k + 1) % 4], dur: 0.15, gain: 0.050, cutoff: 4200, at: t + 0.075 });
    },
    sfxCaught() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const notes = [415, 392, 330, 262, 196];
      for (let i = 0; i < notes.length; i++) {
        this.tone({ type: 'sawtooth', f0: notes[i], f1: notes[i] * 0.96, dur: 0.26, gain: 0.15, cutoff: 1300, at: t + i * 0.115 });
      }
      this.noise({ dur: 0.6, freq: 340, freq1: 80, filter: 'lowpass', gain: 0.2, at: t + 0.12, decay: 1.2 });
    },
    sfxUnlock() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const notes = [523, 659, 784, 1046, 1318];
      for (let i = 0; i < notes.length; i++) {
        this.tone({ type: 'triangle', f0: notes[i], dur: 0.22, gain: 0.14, at: t + i * 0.075 });
      }
    },
    sfxTap() { this.resume(); this.tone({ type: 'sine', f0: 620, dur: 0.045, gain: 0.08 }); },
    sfxWhoosh() { this.noise({ dur: 0.22, freq: 1400, freq1: 500, filter: 'bandpass', gain: 0.10, q: 0.6 }); },
    sfxStumbleVoice() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'sawtooth', f0: 300, f1: 190, dur: 0.16, gain: 0.10, cutoff: 1100, at: t });
    },

    /* ---------------------------------------------------------- street bed */
    startAmbience() {
      const ctx = this.init(); if (!ctx || this.ambNodes) return;
      /* filtered noise = traffic hiss */
      const n = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 640; f.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = 0.5;
      src.connect(f); f.connect(g); g.connect(this.amb);
      src.start();
      this.ambNodes = { src, g, horn: 0 };
    },
    stopAmbience() {
      if (!this.ambNodes) return;
      try { this.ambNodes.src.stop(); } catch (e) { /* already stopped */ }
      this.ambNodes = null;
    },
    ambTick(dt) {
      if (!this.ambNodes || !this.ctx) return;
      this.ambNodes.horn -= dt;
      if (this.ambNodes.horn <= 0) {
        this.ambNodes.horn = rnd(3.2, 7.5);
        const t = this.ctx.currentTime;
        /* a distant car horn, two short blasts */
        const base = rnd(300, 420);
        this.tone({ type: 'square', f0: base, dur: 0.13, gain: 0.035, cutoff: 1200, at: t, bus: this.amb });
        this.tone({ type: 'square', f0: base * 1.02, dur: 0.10, gain: 0.03, cutoff: 1200, at: t + 0.18, bus: this.amb });
      }
    },

    /* ------------------------------------------------------------- music */
    startMusic() {
      this.resume();
      if (!this.ctx || this.playing) return;
      this.playing = true;
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.05;
      const tick = () => {
        if (!this.playing) return;
        while (this.nextTime < this.ctx.currentTime + 0.12) {
          this.scheduleStep(this.step, this.nextTime);
          this.nextTime += 60 / this.bpm / 4;
          this.step = (this.step + 1) % 32;
        }
        this.timer = setTimeout(tick, 25);
      };
      tick();
    },
    stopMusic() {
      this.playing = false;
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    },
    setSpeed(speed) {
      const S0 = (typeof T3 !== 'undefined') ? T3 : T;
      const k = clamp((speed - S0.startSpeed) / (S0.topSpeed - S0.startSpeed), 0, 1);
      this.bpm = 100 + k * 48;
      this.layer = k;
    },
    /* maqam hijaz on D, 8 degrees */
    scheduleStep(step, at) {
      const bus = this.music;
      const root = 146.83;
      const semis = [0, 1, 4, 5, 7, 8, 10, 12];
      const f = (deg) => {
        if (deg < 0) return 0;
        const oct = Math.floor(deg / 8), idx = deg % 8;
        return root * Math.pow(2, (semis[idx] + oct * 12) / 12);
      };
      const m = step % 8;

      /* bass doum */
      if (m === 0 || m === 6) {
        this.tone({ type: 'sine', f0: root / 2, f1: root / 2 * 0.93, dur: 0.22, gain: 0.24, at, bus, cutoff: 640 });
      }
      /* darbuka */
      if (m === 0 || m === 4) {
        this.tone({ type: 'sine', f0: 165, f1: 68, dur: 0.12, gain: 0.19, at, bus, cutoff: 520 });
      }
      if (m === 2 || m === 3 || m === 6 || m === 7) {
        this.noise({ dur: 0.035, freq: 3200, filter: 'bandpass', gain: 0.055, at, bus, q: 1.7 });
      }
      /* melody */
      const MEL = [0, 3, 7, 3, 0, -1, 5, 3, 7, 8, 7, 5, 3, 3, -1, 0,
                   10, 8, 7, 8, 7, 5, 3, 0, 3, 5, 7, 8, 7, 5, 3, -1];
      const deg = MEL[step];
      if (deg >= 0 && (step % 2 === 0 || m === 5)) {
        this.tone({ type: 'triangle', f0: f(deg) * 2, dur: 0.14, gain: 0.11, cutoff: 3000, at, bus });
      }
      /* tension layer: 16th hats and an answering line, only when the run is hot */
      if (this.layer > 0.25) {
        const g = (this.layer - 0.25) / 0.75;
        if (step % 2 === 1) this.noise({ dur: 0.022, freq: 6200, filter: 'highpass', gain: 0.028 * g, at, bus, q: 0.8 });
        if (step % 8 === 3 || step % 8 === 7) {
          this.tone({ type: 'triangle', f0: f(deg >= 0 ? deg : 3) * 3, dur: 0.09, gain: 0.055 * g, cutoff: 4200, at, bus });
        }
      }
      /* a fill every other bar */
      if (step === 28) {
        for (let i = 0; i < 4; i++) {
          this.noise({ dur: 0.03, freq: 2400 + i * 500, filter: 'bandpass', gain: 0.05, at: at + i * 0.035, bus, q: 1.4 });
        }
      }
    }
  };

  /* ================================================================== the rig
     One skeleton, drawn in unit space (62px tall, feet at 0,0) and scaled by
     the caller. Squash and stretch happen at the feet, which is where weight
     comes from.
     ======================================================================== */
  function seg(x1, y1, x2, y2, x3, y3, w, color) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineTo(x3, y3);
    g.stroke();
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    if (k < 0) { r = r * (1 + k); gg = gg * (1 + k); b = b * (1 + k); }
    else { r = r + (255 - r) * k; gg = gg + (255 - gg) * k; b = b + (255 - b) * k; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(gg) + ',' + Math.round(b) + ')';
  }

  const POSE = {
    run:    { hipY: -26, shY: -45, lean: -0.07, head: -55 },
    crouch: { hipY: -20, shY: -38, lean: 0.18, head: -47 },
    rise:   { hipY: -26, shY: -45, lean: -0.14, head: -55 },
    fall:   { hipY: -26, shY: -45, lean: 0.10, head: -55 },
    land:   { hipY: -20, shY: -38, lean: 0.22, head: -46 },
    slide:  { hipY: -17, shY: -30, lean: 0.55, head: -36 },
    stumble:{ hipY: -24, shY: -42, lean: 0.34, head: -51 },
    idle:   { hipY: -26, shY: -45, lean: 0.0, head: -55 },
    grab:   { hipY: -26, shY: -45, lean: -0.20, head: -56 }
  };

  /* foot targets in unit space, relative to the hip */
  function legTargets(pose, phase, i) {
    const p = phase + i * Math.PI;
    const s = Math.sin(p), c = Math.cos(p);
    switch (pose) {
      case 'run':
        return { fx: s * 11, fy: -Math.max(0, s) * 10, knee: 0 };
      case 'crouch':
        return { fx: (i === 0 ? 7 : -7), fy: 0, knee: 1.0 };
      case 'land':
        return { fx: (i === 0 ? 9 : -9), fy: 0, knee: 1.15 };
      case 'rise':
        return i === 0 ? { fx: 7, fy: -12, knee: 0.9 } : { fx: -8, fy: -3, knee: 0.2 };
      case 'fall':
        return i === 0 ? { fx: 9, fy: -4, knee: 0.35 } : { fx: -7, fy: -9, knee: 0.6 };
      case 'slide':
        return i === 0 ? { fx: 22, fy: -1, knee: -0.2 } : { fx: 15, fy: 1, knee: 0.5 };
      case 'stumble':
        return i === 0 ? { fx: 12 + c * 3, fy: 0, knee: 0.7 } : { fx: -10, fy: -2, knee: 0.3 };
      case 'grab':
        return i === 0 ? { fx: 6, fy: -6, knee: 0.6 } : { fx: -5, fy: -8, knee: 0.5 };
      default:
        return { fx: (i === 0 ? 4 : -4), fy: 0, knee: 0.15 };
    }
  }

  function armTargets(pose, phase, i, t) {
    const p = phase + i * Math.PI + Math.PI;
    switch (pose) {
      case 'run': {
        const s = Math.sin(p);
        return { hx: s * 15.5, hy: 13 - Math.abs(Math.cos(p)) * 2, bend: 0.35 };
      }
      case 'crouch':
        return { hx: (i === 0 ? 11 : 6), hy: 12, bend: 0.9 };
      case 'rise':
        return { hx: (i === 0 ? 12 : 7), hy: -8 - i * 3, bend: 0.4 };
      case 'fall':
        return { hx: (i === 0 ? 14 : 10), hy: -6 + Math.sin(t * 22) * 2, bend: 0.3 };
      case 'land':
        return { hx: (i === 0 ? 14 : -8), hy: 10, bend: 0.7 };
      case 'slide':
        return { hx: (i === 0 ? 6 : -12), hy: 6, bend: 0.8 };
      case 'stumble':
        return { hx: (i === 0 ? 13 : 11), hy: -10 + Math.sin(t * 26 + i) * 5, bend: 0.2 };
      case 'grab':
        return { hx: (i === 0 ? 10 : 6), hy: -14, bend: 0.3 };
      default:
        return { hx: (i === 0 ? 6 : -3), hy: 16, bend: 0.4 };
    }
  }

  /* st: {pose, phase, sx, sy, t} */
  function drawRunner(x, feetY, scale, ch, st) {
    const pose = st.pose || 'run';
    const P = POSE[pose] || POSE.run;
    const sx = st.sx == null ? 1 : st.sx;
    const sy = st.sy == null ? 1 : st.sy;
    const phase = st.phase || 0;
    const t = st.t || 0;

    g.save();
    g.translate(x, feetY);
    g.scale(scale * sx, scale * sy);

    const hipY = P.hipY, shY = P.shY, headY = P.head;
    const bodyW = 9.6;

    /* --- legs --- */
    for (let i = 0; i < 2; i++) {
      const L = legTargets(pose, phase, i);
      const footX = L.fx, footY = L.fy;
      const kneeX = footX * 0.42 + 2 + L.knee * 4;
      const kneeY = (hipY + footY) * 0.5 - 2 + L.knee * 2;
      const trouser = i === 0 ? ch.trouser : shade(ch.trouser, -0.16);
      /* thigh, then calf, tapering down */
      seg(0, hipY, kneeX, kneeY, kneeX, kneeY, 7.0, trouser);
      seg(kneeX, kneeY, footX, footY, footX, footY, 5.4, trouser);
      /* a knee that catches the light */
      g.fillStyle = shade(ch.trouser, 0.14);
      g.beginPath(); g.arc(kneeX, kneeY, 3.0, 0, 7); g.fill();
      /* the shoe, flat on the ground and pointed forward */
      g.save();
      g.translate(footX + 1.6, footY);
      g.rotate(footY < -1 ? -0.25 : 0.02);
      g.fillStyle = '#3A2A20';
      g.beginPath();
      if (g.roundRect) g.roundRect(-3.6, -2.4, 10.4, 4.6, 2.2); else g.rect(-3.6, -2.4, 10.4, 4.6);
      g.fill();
      g.fillStyle = '#241A14';
      g.fillRect(-3.2, 1.4, 9.6, 1.3);
      g.restore();
    }

    /* --- arms: whichever hand is behind the hip is drawn behind the body --- */
    const armA = armTargets(pose, phase, 0, t);
    const armB = armTargets(pose, phase, 1, t);
    const arms = [
      { a: armA, shx: bodyW * 0.5, shadeK: 0, w: 4.4, hand: { x: armA.hx, y: shY + armA.hy } },
      { a: armB, shx: -bodyW * 0.55, shadeK: -0.16, w: 4.0, hand: { x: armB.hx, y: shY + armB.hy } }
    ];
    const behind = arms.filter((A) => A.hand.x < 1.5);
    const front = arms.filter((A) => A.hand.x >= 1.5);
    let farHand = null;
    for (const A of behind) {
      const shy = shY + 3;
      const elbowX = lerp(A.shx, A.hand.x, 0.62) + 0.4;
      const elbowY = lerp(shy, A.hand.y, 0.5) + A.a.bend * 2;
      seg(A.shx, shy, elbowX, elbowY, A.hand.x, A.hand.y, A.w, shade(ch.skin, A.shadeK));
      if (!farHand) farHand = A.hand;
    }

    /* --- body --- */
    g.save();
    g.rotate(P.lean);
    g.fillStyle = ch.galabeya;
    g.beginPath();
    g.moveTo(-bodyW * 0.82, shY);
    g.quadraticCurveTo(-bodyW * 1.05, hipY + 4, -bodyW * 1.25, hipY + 9);
    g.lineTo(bodyW * 1.25, hipY + 9);
    g.quadraticCurveTo(bodyW * 1.05, hipY + 4, bodyW * 0.82, shY);
    g.closePath();
    g.fill();
    g.fillStyle = ch.galabeyaDark;
    g.beginPath();
    g.moveTo(bodyW * 0.35, shY + 2);
    g.lineTo(bodyW * 0.95, hipY + 8);
    g.lineTo(bodyW * 0.55, hipY + 8);
    g.closePath();
    g.fill();
    g.strokeStyle = ch.accent;
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-bodyW * 0.6, shY + 1);
    g.lineTo(0, shY + 5);
    g.lineTo(bodyW * 0.6, shY + 1);
    g.stroke();
    g.restore();

    /* --- the arm in front of the body --- */
    for (const A of front) {
      const shy = shY + 3;
      const elbowX = lerp(A.shx, A.hand.x, 0.62) + 0.6;
      const elbowY = lerp(shy, A.hand.y, 0.5) + A.a.bend * 2;
      seg(A.shx, shy, elbowX, elbowY, A.hand.x, A.hand.y, A.w, shade(ch.skin, A.shadeK));
      g.fillStyle = shade(ch.skin, A.shadeK);
      g.beginPath(); g.arc(A.hand.x, A.hand.y, 2.2, 0, 7); g.fill();
    }

    /* --- head --- */
    const tilt = pose === 'slide' ? -0.25 : pose === 'stumble' ? 0.3 : pose === 'land' ? 0.18 : 0;
    const HR = 8.0;
    g.save();
    g.translate(1.5, headY);
    g.rotate(tilt + P.lean * 0.6);
    /* neck */
    g.strokeStyle = shade(ch.skin, -0.12);
    g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(0, HR - 1); g.lineTo(0, HR + 3); g.stroke();
    /* head */
    g.fillStyle = ch.skin;
    g.beginPath(); g.arc(0, 0, HR, 0, 7); g.fill();
    /* hair: a cap that sits on top, leaving the face open */
    g.fillStyle = ch.hair;
    g.beginPath();
    g.arc(0, -0.6, HR + 0.4, Math.PI * 1.12, Math.PI * 1.94);
    g.quadraticCurveTo(HR * 0.2, -HR * 0.55, -HR * 0.9, -HR * 0.62);
    g.fill();
    /* ear */
    g.fillStyle = shade(ch.skin, -0.10);
    g.beginPath(); g.arc(-HR * 0.92, 0.8, 2.0, 0, 7); g.fill();
    /* eye + brow */
    g.fillStyle = '#241A14';
    g.beginPath(); g.arc(HR * 0.52, -0.6, 1.25, 0, 7); g.fill();
    g.strokeStyle = '#241A14';
    g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(HR * 0.28, -3.6); g.lineTo(HR * 0.78, -3.0); g.stroke();
    /* mouth */
    if (pose !== 'idle') {
      g.fillStyle = '#8C3A2E';
      g.beginPath();
      g.ellipse(HR * 0.45, 3.6, 1.7, pose === 'stumble' ? 2.2 : 1.3, 0, 0, 7);
      g.fill();
    } else {
      g.strokeStyle = '#8C3A2E';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(HR * 0.4, 2.6, 2.2, 0.2, 2.4); g.stroke();
    }
    g.restore();

    /* --- props --- */
    if (ch.prop === 'bread' && farHand) {
      /* a knot in the fingers, then the bag swinging under it */
      const swing = Math.sin(phase + 0.8) * 0.22;
      const bx = farHand.x, by = farHand.y + 1;
      g.save();
      g.translate(bx, by);
      g.rotate(swing);
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 3.2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.moveTo(-5.2, 3.0);
      g.quadraticCurveTo(-6.6, 12.5, 0, 13.4);
      g.quadraticCurveTo(6.6, 12.5, 5.2, 3.0);
      g.closePath(); g.fill();
      /* the loaf inside */
      g.fillStyle = '#E3C183';
      g.beginPath();
      g.ellipse(0, 8.6, 4.4, 5.0, 0.1, 0, 7);
      g.fill();
      g.strokeStyle = '#C9A05F'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-1.8, 4.6); g.lineTo(0.4, 12.2); g.stroke();
      g.restore();
    } else if (ch.prop === 'corn') {
      g.fillStyle = '#E9C46A';
      g.beginPath(); g.ellipse(-12, shY + 14, 5.2, 8.4, 0.3, 0, 7); g.fill();
    } else if (ch.prop === 'cap') {
      g.fillStyle = ch.accent;
      g.beginPath(); g.arc(1.5, headY - 3, 9, Math.PI, 0); g.fill();
      g.fillRect(1.5, headY - 4.2, 12.5, 2.6);
    } else if (ch.prop === 'schoolbag') {
      g.fillStyle = ch.accent;
      g.fillRect(-13, shY + 2, 9, 12);
    }

    g.restore();
  }

  /* ================================================================ chasers
     mood: run | lunge | eat | shout
     ======================================================================== */
  function drawChaser(kind, x, feetY, scale, phase, t, alpha, mood) {
    g.save();
    g.translate(x, feetY);
    g.scale(scale, scale);   /* the whole chaser is drawn in unit space */
    if (alpha != null) g.globalAlpha = alpha;
    const m = mood || 'run';

    if (kind === 2) {
      /* ---------------- donkey + rider ---------------- */
      const bob = Math.sin(t * 11) * 2.4;
      const rear = m === 'lunge' ? -0.16 : 0;
      g.rotate(rear);
      g.strokeStyle = '#6E4B33'; g.lineWidth = 4.4; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const ph = phase + i * 1.7;
        const lx = (i < 2 ? -14 : 12) + Math.sin(ph) * 6;
        const ly = -Math.max(0, Math.sin(ph)) * 5;
        g.beginPath();
        g.moveTo((i < 2 ? -12 : 10), -24 + bob);
        g.lineTo(lx, ly);
        g.stroke();
      }
      g.fillStyle = '#8A6344';
      g.beginPath(); g.ellipse(0, -30 + bob, 22, 12, 0, 0, 7); g.fill();
      g.beginPath();
      g.moveTo(16, -34 + bob); g.lineTo(26, -52 + bob);
      g.lineTo(34, -50 + bob); g.lineTo(24, -30 + bob);
      g.closePath(); g.fill();
      g.beginPath(); g.ellipse(31, -52 + bob, 7, 4.4, 0.5, 0, 7); g.fill();
      g.strokeStyle = '#6E4B33'; g.lineWidth = 2.6;
      const ear = m === 'lunge' ? 4 : Math.sin(t * 9) * 2;
      g.beginPath(); g.moveTo(29, -56 + bob); g.lineTo(30 - ear, -64 + bob); g.stroke();
      g.beginPath(); g.moveTo(33, -55 + bob); g.lineTo(35 + ear, -63 + bob); g.stroke();
      g.strokeStyle = '#5E3F2B'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-21, -32 + bob); g.quadraticCurveTo(-28, -24 + bob, -25, -16 + bob); g.stroke();
      /* rider */
      g.save();
      g.translate(-2, -40 + bob);
      g.fillStyle = '#8FB3AA';
      g.beginPath(); g.ellipse(0, -8, 9, 11, 0, 0, 7); g.fill();
      g.fillStyle = '#B9793F';
      g.beginPath(); g.arc(2, -22, 7, 0, 7); g.fill();
      g.fillStyle = '#241C16';
      g.beginPath(); g.arc(2, -23.4, 7.2, Math.PI * 1.02, Math.PI * 2.1); g.fill();
      g.fillStyle = '#241C16';
      g.beginPath(); g.arc(5.4, -22, 1.2, 0, 7); g.fill();
      if (m === 'shout' || m === 'lunge') {
        g.fillStyle = '#7A2A22';
        g.beginPath(); g.ellipse(5, -17.5, 2.4, 2.2, 0, 0, 7); g.fill();
      }
      g.strokeStyle = '#B9793F'; g.lineWidth = 3.4;
      const reach = m === 'lunge' ? 6 : 0;
      g.beginPath(); g.moveTo(4, -10); g.lineTo(16 + reach, -18); g.stroke();
      g.strokeStyle = '#8A6344'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(16 + reach, -18); g.lineTo(22 + reach, -30); g.stroke();
      g.restore();
      g.restore();
      return;
    }

    /* ---------------- human chasers ---------------- */
    const fat = kind === 0;
    const bodyH = fat ? 30 : 26;
    const hipY = -25, shY = hipY - bodyH, headY = shY - 8.6;
    const lean = m === 'lunge' ? 0.22 : m === 'eat' ? 0.12 : 0.06;
    const bw = fat ? 13 : 9;

    for (let i = 0; i < 2; i++) {
      const ph = phase + i * Math.PI;
      const footX = Math.sin(ph) * 12;
      const footY = -Math.max(0, Math.sin(ph)) * 12;
      seg(0, hipY, footX * 0.45 + 2, (hipY + footY) * 0.5, footX, footY, 5, fat ? '#5B6470' : '#2F4B6E');
      g.fillStyle = '#3A2A20';
      g.beginPath(); g.ellipse(footX + 2, footY + 1.2, 4.2, 2.2, 0, 0, 7); g.fill();
    }

    g.save();
    g.rotate(lean);
    g.fillStyle = fat ? '#F4EFE2' : '#BCD4E9';
    g.beginPath();
    g.moveTo(-bw * 0.8, shY);
    g.quadraticCurveTo(-bw * 1.15, hipY + 4, -bw * 1.2, hipY + 9);
    g.lineTo(bw * 1.2, hipY + 9);
    g.quadraticCurveTo(bw * 1.15, hipY + 4, bw * 0.8, shY);
    g.closePath(); g.fill();
    if (fat) {
      g.fillStyle = 'rgba(120,130,145,0.28)';
      g.beginPath(); g.ellipse(2, hipY - 6, bw * 0.55, bodyH * 0.42, 0, 0, 7); g.fill();
    }
    g.restore();

    /* arms by mood */
    const wave = Math.sin(t * 9);
    if (m === 'eat') {
      /* both hands at the mouth, chewing */
      const ch2 = Math.sin(t * 13) * 1.2;
      seg(bw * 0.5, shY + 4, 8, shY + 2, 5, headY + 6 + ch2, 4, fat ? '#B9793F' : '#C68B57');
      seg(-bw * 0.5, shY + 4, -6, shY + 4, -3, headY + 7 - ch2, 4, fat ? '#B9793F' : '#C68B57');
      g.fillStyle = '#E9C46A';
      g.beginPath(); g.ellipse(2, headY + 9, 4.5, 3.5, 0, 0, 7); g.fill();
    } else if (m === 'lunge') {
      /* one arm thrown out toward the player */
      seg(bw * 0.6, shY + 4, 15, shY + 2, 24, shY - 2, 4.6, fat ? '#B9793F' : '#C68B57');
      seg(-bw * 0.5, shY + 4, -10, shY + 10, -14, shY + 6, 4.2, fat ? '#B9793F' : '#C68B57');
    } else if (kind === 0) {
      seg(bw * 0.6, shY + 4, 12, shY - 6, 16, shY - 18 - wave * 4, 4.6, '#B9793F');
      seg(-bw * 0.5, shY + 4, -9, shY + 12, -13, shY + 18, 4.4, '#B9793F');
    } else {
      const hx = 10, hy = shY - 22 + wave * 3;
      seg(bw * 0.5, shY + 4, 9, shY - 8, hx, hy, 4, '#C68B57');
      g.save();
      g.translate(hx + 4, hy - 5);
      g.rotate(-0.5 + wave * 0.35);
      g.fillStyle = '#8C3A2E';
      g.beginPath();
      if (g.roundRect) g.roundRect(-9, -3.4, 18, 7, 3); else g.rect(-9, -3.4, 18, 7);
      g.fill();
      g.fillStyle = '#6B2A20';
      g.fillRect(-7, -1.4, 14, 1.6);
      g.restore();
      seg(-bw * 0.5, shY + 4, -10, shY + 10, -16, shY + 14, 4, '#C68B57');
    }

    /* head */
    g.fillStyle = fat ? '#B9793F' : '#C68B57';
    g.beginPath(); g.arc(1.5, headY, 8.6, 0, 7); g.fill();
    g.fillStyle = fat ? '#9AA3AB' : '#241C16';
    g.beginPath(); g.arc(1.5, headY - 1.2, 8.8, Math.PI * 1.03, Math.PI * 2.05); g.fill();
    if (fat) {
      g.fillStyle = '#F7F2E4';
      g.beginPath(); g.arc(1.5, headY - 2, 8.4, Math.PI * 1.02, Math.PI * 2.05); g.fill();
    }
    g.fillStyle = '#241A14';
    g.beginPath(); g.arc(5.6, headY + 0.4, 1.5, 0, 7); g.fill();
    g.strokeStyle = '#241A14'; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(2.6, headY - 4.6); g.lineTo(8, headY - 2.2); g.stroke();
    g.fillStyle = '#7A2A22';
    const mouthH = m === 'shout' || m === 'lunge' ? 2.8 : 2;
    g.beginPath(); g.ellipse(6, headY + 5, 2.6, mouthH, 0, 0, 7); g.fill();
    if (fat) {
      g.fillStyle = '#4A3A30';
      g.beginPath(); g.ellipse(6, headY + 3.2, 3.4, 1.3, 0, 0, 7); g.fill();
    }
    g.restore();
  }

  /* ==========================================================================
     v3 — the road, seen from behind him.

     The camera sits behind and above the runner, the road runs away from it in
     three lanes, and the only decisions are which lane and jump or slide.
     Everything is projected by hand: one focal length, one camera height.
     ======================================================================== */

  const canvas = document.getElementById('game');
  let g = canvas.getContext('2d', { alpha: false });
  let W = 390, H = 844, DPR = 1;
  let dprCap = 1.85, perfAcc = 0, perfN = 0;

  /* ---- the road, in world units ------------------------------------------ */
  const LANE_W = 124;
  const LANES = [-LANE_W, 0, LANE_W];
  /* a wide road is free: shoulders either side of the outer lanes so the
     runner never stands over the kerb when he is this close to the camera */
  const ROAD_HALF = LANE_W * 1.5 + 48;
  const FOCAL = 560;
  const CAM_H = 300;
  const CAM_BACK = 520;
  const FAR_Z = 4600;
  let HORIZON = 300;

  const proj = (wx, wy, wz) => {
    const dz = wz + CAM_BACK;
    if (dz < 24) return null;
    const s = FOCAL / dz;
    return { x: W / 2 + wx * s, y: HORIZON + (CAM_H - wy) * s, s };
  };

  /* ---- sky and the street behind it -------------------------------------- */
  let skyGrad = null, roadGrad = null, sideGrad = null, skyCache = null;
  const BG = { strip: null, TW: 760, h: 0 };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }

  function buildSky() {
    const pad = 30;
    const c = makeCanvas((W + pad * 2) * 0.5, (HORIZON + pad * 2) * 0.5);
    const x = c.getContext('2d');
    x.scale(0.5, 0.5);
    const gr = x.createLinearGradient(0, 0, 0, HORIZON + pad * 2);
    gr.addColorStop(0, '#FFD292');
    gr.addColorStop(0.45, '#FFBB72');
    gr.addColorStop(1, '#F09A5A');
    x.fillStyle = gr;
    x.fillRect(0, 0, W + pad * 2, HORIZON + pad * 2);
    const sx = W * 0.70 + pad, sy = HORIZON * 0.30 + pad;
    const sg = x.createRadialGradient(sx, sy, 4, sx, sy, 150);
    sg.addColorStop(0, 'rgba(255,248,214,0.95)');
    sg.addColorStop(0.35, 'rgba(255,228,150,0.30)');
    sg.addColorStop(1, 'rgba(255,206,120,0)');
    x.fillStyle = sg;
    x.beginPath(); x.arc(sx, sy, 150, 0, 7); x.fill();
    x.fillStyle = '#FFF4CC';
    x.beginPath(); x.arc(sx, sy, 26, 0, 7); x.fill();

    /* high cloud, baked once: soft warm streaks that give the sky depth */
    const CL = [[0.16, 0.30, 1.15], [0.46, 0.17, 0.85], [0.78, 0.40, 1.0], [0.32, 0.46, 0.7], [0.90, 0.16, 0.6]];
    for (const [fx, fy, fs] of CL) {
      const cx0 = (W + pad * 2) * fx, cy0 = (HORIZON + pad * 2) * fy;
      for (let i = -2; i <= 2; i++) {
        const rr = 30 * fs * (1 - Math.abs(i) * 0.20);
        x.globalAlpha = 0.30 - Math.abs(i) * 0.04;
        x.fillStyle = '#FFF0D6';
        x.beginPath();
        x.ellipse(cx0 + i * 34 * fs, cy0 + Math.abs(i) * 5 * fs, rr * 1.7, rr * 0.58, 0, 0, 7);
        x.fill();
      }
    }
    x.globalAlpha = 1;
    skyCache = { c, pad };
  }

  /* the buildings either side of the road: one tileable strip, baked once */
  function buildStrip() {
    const TW = BG.TW;
    const h = Math.round(HORIZON * 0.50);
    BG.h = h;
    const c = makeCanvas(TW, h);
    const x = c.getContext('2d');
    const R = mulberry32(77);
    const walls = ['#CE8459', '#BE7050', '#D69467', '#B2664A', '#C98A63', '#C4764F', '#A9603F', '#D79C6B'];
    const shut = ['#2F6E68', '#3E7F8C', '#8C5A3B', '#456B78'];
    let px = 0;
    while (px < TW) {
      const w = 74 + R() * 64;
      const bh = h * (0.52 + R() * 0.42);
      const y0 = h - bh;
      x.fillStyle = walls[(R() * walls.length) | 0];
      x.fillRect(px, y0, w, bh);
      x.fillStyle = 'rgba(90,52,36,0.28)';
      x.fillRect(px, y0, w, 4);
      const cols = Math.max(2, Math.floor(w / 24));
      const rows = Math.max(2, Math.floor(bh / 30));
      const cw = w / cols, ch = bh / rows;
      for (let r = 0; r < rows; r++) {
        for (let cc = 0; cc < cols; cc++) {
          const wx = px + cc * cw + cw * 0.24, wy = y0 + 8 + r * ch;
          const ww = cw * 0.5, wh = ch * 0.5;
          if (wy + wh > h - 4) continue;
          const open = R();
          x.fillStyle = open < 0.3 ? '#3B2B22' : '#5E4A3C';
          x.fillRect(wx, wy, ww, wh);
          x.fillStyle = shut[(R() * shut.length) | 0];
          x.fillRect(wx - 1.4, wy, 1.6, wh);
          x.fillRect(wx + ww - 0.2, wy, 1.6, wh);
          if (open > 0.74) { x.fillStyle = 'rgba(255,214,150,0.5)'; x.fillRect(wx + 1, wy + 1, ww - 2, wh - 2); }
        }
      }
      if (R() < 0.5) {
        const by = y0 + bh * (0.3 + R() * 0.4);
        x.fillStyle = 'rgba(80,46,32,0.35)';
        x.fillRect(px + 4, by, w - 8, 3);
        const clothes = ['#E4633F', '#F2E3C8', '#4F86C6', '#E9C46A', '#8FBF6A'];
        let cx = px + 8;
        while (cx < px + w - 12) {
          const cwid = 6 + R() * 6, chh = 9 + R() * 10;
          x.fillStyle = clothes[(R() * clothes.length) | 0];
          x.globalAlpha = 0.9; x.fillRect(cx, by + 3, cwid, chh); x.globalAlpha = 1;
          cx += cwid + 4 + R() * 6;
        }
      }
      if (R() < 0.35) {
        const tx = px + w * (0.2 + R() * 0.5), ty = y0 - 11;
        x.fillStyle = '#8E9A9E'; x.fillRect(tx, ty, 12, 11);
        x.fillStyle = '#6E7A7E'; x.fillRect(tx, ty, 12, 3);
      }
      px += w + 4 + R() * 10;
    }
    /* haze, strongest at the base: this is the layer behind, not in front */
    const hz = x.createLinearGradient(0, 0, 0, h);
    hz.addColorStop(0, 'rgba(255,176,118,0.10)');
    hz.addColorStop(0.55, 'rgba(255,176,118,0.24)');
    hz.addColorStop(1, 'rgba(255,176,118,0.46)');
    x.fillStyle = hz;
    x.fillRect(0, 0, TW, h);
    BG.strip = c;
  }

  /* the far skyline: domes and minarets, all silhouette and haze */
  function buildFar() {
    const TW = 900, h = Math.round(HORIZON * 0.38);
    const c = makeCanvas(TW, h);
    const x = c.getContext('2d');
    const R = mulberry32(9);
    x.fillStyle = 'rgba(214,138,96,0.55)';
    let px = 0;
    while (px < TW) {
      const w = 40 + R() * 90;
      const bh = h * (0.34 + R() * 0.52);
      x.fillStyle = 'rgba(206,128,90,' + (0.30 + R() * 0.22).toFixed(2) + ')';
      x.fillRect(px, h - bh, w, bh);
      const r = R();
      if (r < 0.30) {
        /* a dome */
        x.beginPath(); x.arc(px + w * 0.5, h - bh, w * 0.34, Math.PI, 0); x.fill();
        x.fillRect(px + w * 0.46, h - bh - w * 0.52, w * 0.08, w * 0.22);
      } else if (r < 0.55) {
        /* a minaret */
        const mx = px + w * (0.2 + R() * 0.6);
        x.fillRect(mx - 3, h - bh - h * 0.42, 6, h * 0.42);
        x.beginPath(); x.arc(mx, h - bh - h * 0.42, 5, Math.PI, 0); x.fill();
        x.fillRect(mx - 1, h - bh - h * 0.52, 2, h * 0.10);
      }
      px += w + 3 + R() * 22;
    }
    BG.far = c;
    BG.farW = TW;
    BG.farH = h;
  }

  /* the buildings that actually stand beside the road, as boxes in the world */
  const BLOCKS = [];
  const BLOCK_SPAN = 11 * 470;
  function buildBlocks() {
    BLOCKS.length = 0;
    const R = mulberry32(21);
    const cols = ['#C98A63', '#BE7050', '#D69467', '#B2664A', '#CE9A72'];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 11; i++) {
        BLOCKS.push({
          side,
          x0: ROAD_HALF + 40 + R() * 52,
          w: 76 + R() * 58,
          d: 80 + R() * 80,
          h: 330 + R() * 300,
          z0: i * 470 + R() * 110,
          col: cols[(R() * cols.length) | 0],
          win: R() < 0.75,
          awning: R() < 0.45
        });
      }
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    W = Math.max(280, Math.round(rect.width || window.innerWidth));
    H = Math.max(420, Math.round(rect.height || window.innerHeight));
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    HORIZON = Math.round(H * 0.355);
    buildSky();
    buildStrip();
    buildFar();
    buildBlocks();
    roadGrad = g.createLinearGradient(0, HORIZON, 0, H);
    roadGrad.addColorStop(0, '#7A6653');
    roadGrad.addColorStop(0.18, '#61513F');
    roadGrad.addColorStop(0.55, '#54473C');
    roadGrad.addColorStop(1, '#453B33');
    sideGrad = g.createLinearGradient(0, HORIZON, 0, H);
    sideGrad.addColorStop(0, '#B08A63');
    sideGrad.addColorStop(0.10, '#96724E');
    sideGrad.addColorStop(0.45, '#7E5F42');
    sideGrad.addColorStop(1, '#5E4832');
  }

  /* ---- the street -------------------------------------------------------- */
  function faceQuad(ax, az, bx, bz, y0, y1, fill) {
    const p1 = proj(ax, y0, az), p2 = proj(bx, y0, bz), p3 = proj(bx, y1, bz), p4 = proj(ax, y1, az);
    if (!p1 || !p2 || !p3 || !p4) return null;
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.lineTo(p4.x, p4.y);
    g.closePath(); g.fill();
    return [p1, p2, p3, p4];
  }

  /* a point inside a projected quad: u along the bottom, v up the side */
  function quadPoint(q, u, v) {
    const bx = q[0].x + (q[1].x - q[0].x) * u;
    const by = q[0].y + (q[1].y - q[0].y) * u;
    const tx = q[3].x + (q[2].x - q[3].x) * u;
    const ty = q[3].y + (q[2].y - q[3].y) * u;
    return { x: bx + (tx - bx) * v, y: by + (ty - by) * v };
  }

  function drawSideBlocks(dist) {
    const SPAN = BLOCK_SPAN;
    for (let i = 0; i < BLOCKS.length; i++) {
      const b = BLOCKS[i];
      let z = ((b.z0 - dist) % SPAN + SPAN) % SPAN;
      if (z > FAR_Z * 0.72) continue;               /* too far to matter */
      const zi = z + b.d;
      if (zi < -CAM_BACK + 90) continue;
      const xin = b.side * b.x0;
      const xout = b.side * (b.x0 + b.w);
      /* the face towards the road, in shade */
      const sideFace = faceQuad(xin, z, xin, zi, 0, b.h, shadeOf(b.col, 0.78));
      /* the face towards the camera */
      const front = faceQuad(xin, z, xout, z, 0, b.h, b.col);
      /* a parapet line, and the roof if we are looking down on it */
      if (sideFace) {
        const a = quadPoint(sideFace, 0, 0.985), c2 = quadPoint(sideFace, 1, 0.985);
        g.strokeStyle = 'rgba(60,34,22,0.45)'; g.lineWidth = Math.max(1, 2 * proj(xin, 0, z).s);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c2.x, c2.y); g.stroke();
        if (b.win) {
          const rows = Math.max(2, Math.min(6, Math.round(b.h / 62)));
          const colsN = Math.max(2, Math.min(5, Math.round(b.d / 42)));
          for (let r = 0; r < rows; r++) {
            for (let cN = 0; cN < colsN; cN++) {
              const u0 = 0.10 + (cN / colsN) * 0.84, v0 = 0.14 + (r / rows) * 0.80;
              const q0 = quadPoint(sideFace, u0, v0);
              const q1 = quadPoint(sideFace, u0 + 0.11, v0 + 0.055);
              const wq = Math.max(0.8, q1.x - q0.x), hq = Math.max(0.8, q0.y - q1.y);
              g.fillStyle = 'rgba(38,26,20,0.72)';
              g.fillRect(q0.x, q1.y, wq, hq);
            }
          }
        }
      }
      if (front) {
        const rows = Math.max(2, Math.min(6, Math.round(b.h / 62)));
        const colsN = Math.max(2, Math.min(5, Math.round(b.w / 42)));
        for (let r = 0; r < rows; r++) {
          for (let cN = 0; cN < colsN; cN++) {
            const u0 = 0.08 + (cN / colsN) * 0.84, v0 = 0.14 + (r / rows) * 0.80;
            const q0 = quadPoint(front, u0, v0);
            const q1 = quadPoint(front, u0 + 0.12, v0 + 0.055);
            const wq = Math.max(0.8, q1.x - q0.x), hq = Math.max(0.8, q0.y - q1.y);
            g.fillStyle = 'rgba(30,20,15,0.62)';
            g.fillRect(q0.x, q1.y, wq, hq);
          }
        }
        /* the ground floor: a plinth in shade, then the lit shop windows */
        const pl0 = quadPoint(front, 0, 0), pl1 = quadPoint(front, 1, 0), pl2 = quadPoint(front, 1, 0.115);
        const plx = Math.min(pl0.x, pl1.x), plw = Math.abs(pl1.x - pl0.x);
        const plh = Math.abs(pl1.y - pl2.y);
        if (plw > 6) {
          g.fillStyle = 'rgba(46,28,20,0.34)';
          g.fillRect(plx, pl1.y - plh, plw, plh);
          /* the sign band over the shops */
          const sg0 = quadPoint(front, 0.02, 0.118), sg1 = quadPoint(front, 0.98, 0.150);
          g.fillStyle = 'rgba(58,36,24,0.42)';
          g.fillRect(Math.min(sg0.x, sg1.x), Math.min(sg0.y, sg1.y), Math.abs(sg1.x - sg0.x), Math.max(1, Math.abs(sg0.y - sg1.y)));
          for (let s2 = 0; s2 < 3; s2++) {
            const u0 = 0.09 + s2 * 0.31;
            const q0 = quadPoint(front, u0, 0.028), q1 = quadPoint(front, u0 + 0.22, 0.098);
            const sw2 = Math.max(1, q1.x - q0.x), sh2 = Math.max(1, q0.y - q1.y);
            g.fillStyle = s2 === 1 ? 'rgba(60,40,28,0.55)' : (s2 % 2 ? 'rgba(255,212,138,0.52)' : 'rgba(255,232,176,0.40)');
            g.fillRect(q0.x, q1.y, sw2, sh2);
            if (s2 !== 1 && sh2 > 4) {
              /* a warm pool of light spilling onto the pavement */
              g.fillStyle = 'rgba(255,214,150,0.16)';
              g.fillRect(q0.x, q0.y, sw2, Math.max(1, sh2 * 0.55));
            }
          }
        }
        if (b.awning) {
          const aw0 = quadPoint(front, 0.06, 0.10), aw1 = quadPoint(front, 0.94, 0.10);
          g.strokeStyle = 'rgba(140,70,44,0.55)';
          g.lineWidth = Math.max(1.2, 5 * proj(xin, 0, z).s);
          g.beginPath(); g.moveTo(aw0.x, aw0.y); g.lineTo(aw1.x, aw1.y); g.stroke();
        }
      }
    }
  }

  /* ---- the shoulder: dirt patches and the shadow the kerb throws ---------- */
  const PATCHES = [];
  (function seedPatches() {
    const R = mulberry32(303);
    for (let z = -400; z < FAR_Z + 400; z += 110) {
      for (const side of [-1, 1]) {
        if (R() < 0.42) continue;
        PATCHES.push({ z: z + R() * 90, side: side, x: ROAD_HALF + 46 + R() * 250,
          w: 34 + R() * 110, h: 0.06 + R() * 0.09, tone: R() });
      }
    }
  })();

  function drawGroundDetail(dist) {
    const nz = -CAM_BACK + 60, fz = FAR_Z;
    /* the kerb sits above the dirt and throws a soft shade onto it */
    roadQuad(-ROAD_HALF - 74, -ROAD_HALF - 16, nz, fz, 'rgba(74,46,28,0.22)');
    roadQuad(ROAD_HALF + 16, ROAD_HALF + 74, nz, fz, 'rgba(74,46,28,0.22)');
    const span = FAR_Z + 800;
    const off = ((dist % span) + span) % span;
    for (let i = 0; i < PATCHES.length; i++) {
      const p = PATCHES[i];
      let z = p.z - off;
      if (z < -400) z += span;
      if (z < nz || z > fz) continue;
      const q = proj(p.side * p.x, 0, z);
      if (!q) continue;
      const w2 = p.w * q.s, h2 = Math.max(1.2, w2 * (0.13 + p.h));
      if (w2 < 2) continue;
      g.fillStyle = p.tone > 0.5 ? 'rgba(112,80,54,0.22)' : 'rgba(206,170,122,0.20)';
      g.beginPath(); g.ellipse(q.x, q.y, w2, h2, 0, 0, 7); g.fill();
    }
  }

  function drawBackdrop(camX, dist) {
    if (skyCache) g.drawImage(skyCache.c, -skyCache.pad, -skyCache.pad, W + skyCache.pad * 2, HORIZON + skyCache.pad * 2);
    /* the far skyline, sliding slowest of all */
    if (BG.far) {
      let ox = -((dist * 0.018 + camX * 0.10) % BG.farW);
      if (ox > 0) ox -= BG.farW;
      for (let x = ox; x < W; x += BG.farW) g.drawImage(BG.far, Math.round(x), HORIZON - BG.farH + 2);
    }
    const TW = BG.TW;
    let ox = -((dist * 0.06 + camX * 0.22) % TW);
    if (ox > 0) ox -= TW;
    for (let x = ox; x < W; x += TW) g.drawImage(BG.strip, Math.round(x), HORIZON - BG.h);
  }

  /* the ground beside the road, then the buildings standing on it */
  function drawGround() {
    g.fillStyle = sideGrad || '#8A6A4A';
    g.fillRect(0, HORIZON, W, H - HORIZON);
    const hz = g.createLinearGradient(0, HORIZON - 40, 0, HORIZON + 26);
    hz.addColorStop(0, 'rgba(255,186,126,0)');
    hz.addColorStop(0.62, 'rgba(255,186,126,0.42)');
    hz.addColorStop(1, 'rgba(255,186,126,0.30)');
    g.fillStyle = hz;
    g.fillRect(0, HORIZON - 40, W, 68);
  }

  function roadQuad(x0, x1, z0, z1, fill) {
    const a = proj(x0, 0, z0), b = proj(x1, 0, z0), c = proj(x1, 0, z1), d = proj(x0, 0, z1);
    if (!a || !b || !c || !d) return;
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
    g.closePath(); g.fill();
  }

  function drawRoad(camX) {
    /* road surface */
    const nz = -CAM_BACK + 70, fz = FAR_Z;
    const nA = proj(-ROAD_HALF, 0, nz), nB = proj(ROAD_HALF, 0, nz);
    const fA = proj(-ROAD_HALF, 0, fz), fB = proj(ROAD_HALF, 0, fz);
    if (nA && nB && fA && fB) {
      g.fillStyle = roadGrad;
      g.beginPath();
      g.moveTo(nA.x, nA.y); g.lineTo(nB.x, nB.y); g.lineTo(fB.x, fB.y); g.lineTo(fA.x, fA.y);
      g.closePath(); g.fill();
    }
    /* kerbs */
    const kerb = 16;
    roadQuad(-ROAD_HALF - kerb, -ROAD_HALF, nz, fz, '#C9A87C');
    roadQuad(ROAD_HALF, ROAD_HALF + kerb, nz, fz, '#C9A87C');
    /* lane dashes */
    const seg = 190, dash = 110;
    for (let z = fz; z > nz; z -= seg) {
      const z2 = z - dash;
      if (z2 < nz) continue;
      for (const lx of [-LANE_W / 2, LANE_W / 2]) {
        roadQuad(lx - 3.5, lx + 3.5, z2, z, 'rgba(238,226,198,0.75)');
      }
    }
    /* the road edge lines */
    for (const ex of [-ROAD_HALF + 6, ROAD_HALF - 6]) {
      roadQuad(ex - 2.5, ex + 2.5, nz, fz, 'rgba(238,226,198,0.55)');
    }
  }

  /* ---- things on the road ------------------------------------------------ */
  const TRAFFIC = {
    tuktuk: { w: 62, d: 96, h: 66, kind: 'low' },
    car:    { w: 76, d: 120, h: 62, kind: 'low' },
    cart:   { w: 58, d: 70, h: 54, kind: 'low' },
    barrier:{ w: 92, d: 26, h: 46, kind: 'high' },
    bus:    { w: 96, d: 200, h: 96, kind: 'low' },
    handcart:{ w: 54, d: 64, h: 40, kind: 'low' }
  };

  function drawTraffic(o) {
    const p = proj(o.x, 0, o.z);
    if (!p) return;
    const s = p.s, k = TRAFFIC[o.type];
    const w = k.w * s, h = k.h * s;
    const x = p.x, y = p.y;
    if (w < 2) return;
    g.save();
    g.translate(x, y);
    /* it sits on the tarmac: a soft contact shadow first */
    const shw = w * 0.62, shh = Math.max(1.6, h * 0.11);
    const sh = g.createRadialGradient(0, 0, 0, 0, 0, shw);
    sh.addColorStop(0, 'rgba(26,17,12,0.42)');
    sh.addColorStop(0.7, 'rgba(26,17,12,0.20)');
    sh.addColorStop(1, 'rgba(26,17,12,0)');
    g.fillStyle = sh;
    g.beginPath(); g.ellipse(0, 1, shw, shh, 0, 0, 7); g.fill();
    if (o.type === 'tuktuk') {
      g.fillStyle = '#3E7A4A';
      g.beginPath();
      g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h * 0.62);
      g.quadraticCurveTo(-w * 0.36, -h, 0, -h);
      g.quadraticCurveTo(w * 0.36, -h, w / 2, -h * 0.62);
      g.lineTo(w / 2, 0); g.closePath(); g.fill();
      g.fillStyle = '#2C5A36';
      g.fillRect(-w / 2, -h * 0.30, w, h * 0.16);
      g.fillStyle = '#8C3A2E';
      g.fillRect(-w / 2 + 1, -h * 0.14, w - 2, h * 0.14);
      g.fillStyle = '#2A211C';
      g.fillRect(-w * 0.42, -h * 0.20, w * 0.12, h * 0.12);
      g.fillRect(w * 0.30, -h * 0.20, w * 0.12, h * 0.12);
    } else if (o.type === 'car') {
      g.fillStyle = '#B84A3C';
      g.beginPath();
      g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h * 0.55);
      g.lineTo(-w * 0.30, -h * 0.55); g.lineTo(-w * 0.20, -h);
      g.lineTo(w * 0.20, -h); g.lineTo(w * 0.30, -h * 0.55);
      g.lineTo(w / 2, -h * 0.55); g.lineTo(w / 2, 0);
      g.closePath(); g.fill();
      g.fillStyle = '#3B2B22';
      g.fillRect(-w * 0.18, -h * 0.92, w * 0.36, h * 0.26);
      g.fillStyle = '#E4B23C';
      g.fillRect(-w * 0.46, -h * 0.34, w * 0.10, h * 0.09);
      g.fillRect(w * 0.36, -h * 0.34, w * 0.10, h * 0.09);
      g.fillStyle = '#2A211C';
      g.fillRect(-w * 0.52, -h * 0.12, w * 0.12, h * 0.12);
      g.fillRect(w * 0.40, -h * 0.12, w * 0.12, h * 0.12);
    } else if (o.type === 'cart') {
      g.fillStyle = '#8A6344';
      g.fillRect(-w / 2, -h, w, h);
      g.fillStyle = '#6E4B33';
      g.fillRect(-w / 2, -h, w, h * 0.12);
      g.fillStyle = '#E4633F';
      g.beginPath(); g.arc(-w * 0.22, -h * 0.72, w * 0.10, 0, 7); g.fill();
      g.fillStyle = '#8FBF6A';
      g.beginPath(); g.arc(w * 0.18, -h * 0.72, w * 0.10, 0, 7); g.fill();
      g.fillStyle = '#2A211C';
      g.fillRect(-w * 0.44, -h * 0.10, w * 0.14, h * 0.10);
      g.fillRect(w * 0.30, -h * 0.10, w * 0.14, h * 0.10);
    } else if (o.type === 'bus') {
      /* a minibus: tall, wide, and the only answer is another lane */
      g.fillStyle = '#D9C7A8';
      g.beginPath();
      g.moveTo(-w / 2, 0); g.lineTo(-w / 2, -h * 0.86);
      g.lineTo(w / 2, -h * 0.86); g.lineTo(w / 2, 0);
      g.closePath(); g.fill();
      g.fillStyle = '#2F6E68';
      g.fillRect(-w / 2, -h * 0.30, w, h * 0.10);
      g.fillStyle = '#3B2B22';
      g.fillRect(-w * 0.34, -h * 0.80, w * 0.68, h * 0.28);
      g.fillStyle = '#8C3A2E';
      g.fillRect(-w * 0.46, -h * 0.14, w * 0.14, h * 0.10);
      g.fillRect(w * 0.32, -h * 0.14, w * 0.14, h * 0.10);
      g.fillStyle = '#2A211C';
      g.fillRect(-w * 0.52, -h * 0.08, w * 0.14, h * 0.08);
      g.fillRect(w * 0.38, -h * 0.08, w * 0.14, h * 0.08);
    } else if (o.type === 'handcart') {
      /* a cart pushed by a boy: low, so it can be jumped */
      g.fillStyle = '#8A6344';
      g.fillRect(-w / 2, -h, w, h * 0.52);
      g.fillStyle = '#6E4B33';
      g.fillRect(-w / 2, -h, w, h * 0.10);
      g.fillStyle = '#E9C46A';
      for (let i = 0; i < 3; i++) g.fillRect(-w * 0.36 + i * w * 0.28, -h * 0.92, w * 0.20, h * 0.26);
      g.fillStyle = '#2A211C';
      g.fillRect(-w * 0.46, -h * 0.14, w * 0.16, h * 0.14);
      g.fillRect(w * 0.30, -h * 0.14, w * 0.16, h * 0.14);
    } else {
      /* barrier: a striped plank on legs, high enough to slide under */
      g.fillStyle = '#5A4B3E';
      g.fillRect(-w / 2, -h * 0.14, w, h * 0.14);
      g.fillStyle = '#2A211C';
      g.fillRect(-w / 2 + 2, -h * 0.14, w * 0.06, h * 0.14);
      g.fillRect(w / 2 - 2 - w * 0.06, -h * 0.14, w * 0.06, h * 0.14);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#EFE3CC' : '#C0503A';
        g.fillRect(-w / 2 + (i * w) / 6, -h, w / 6 + 0.5, h * 0.30);
      }
    }
    /* the same sun as the buildings: right flank catches it, left flank falls dark */
    const boxy = o.type === 'cart' || o.type === 'bus' || o.type === 'handcart' || o.type === 'barrier';
    if (boxy) {
      g.fillStyle = 'rgba(26,16,10,0.30)';
      g.fillRect(-w / 2, -h, w * 0.26, h);
      g.fillStyle = 'rgba(255,238,198,0.16)';
      g.fillRect(w * 0.34, -h, w * 0.16, h);
      g.fillStyle = 'rgba(255,238,198,0.22)';
      g.fillRect(-w / 2, -h, w, Math.max(1, h * 0.045));
    }
    /* everything goes darker where it meets the road */
    const cg = g.createLinearGradient(0, -h * 0.30, 0, 0);
    cg.addColorStop(0, 'rgba(22,14,9,0)');
    cg.addColorStop(1, 'rgba(22,14,9,0.34)');
    g.fillStyle = cg;
    g.fillRect(-w / 2, -h * 0.30, w, h * 0.30);
    g.restore();
  }

  function drawCoin(o) {
    const p = proj(o.x, o.y, o.z);
    if (!p) return;
    const r = 15 * p.s;
    if (r < 1) return;
    const sq = 0.55 + 0.45 * Math.abs(Math.sin(o.t * 5 + o.z * 0.01));
    g.fillStyle = '#E4B23C';
    g.beginPath(); g.ellipse(p.x, p.y - r * 1.1, r * sq, r, 0, 0, 7); g.fill();
    g.fillStyle = '#FFDE96';
    g.beginPath(); g.ellipse(p.x - r * 0.15, p.y - r * 1.2, r * sq * 0.55, r * 0.55, 0, 0, 7); g.fill();
  }

  function drawSandwich(o) {
    const p = proj(o.x, o.y, o.z);
    if (!p) return;
    const r = 17 * p.s;
    if (r < 1) return;
    g.fillStyle = '#E9C46A';
    g.beginPath(); g.ellipse(p.x, p.y - r, r * 1.15, r * 0.72, 0, 0, 7); g.fill();
    g.fillStyle = '#8FBF6A';
    g.fillRect(p.x - r, p.y - r * 1.15, r * 2, r * 0.22);
    g.fillStyle = '#B4542F';
    g.fillRect(p.x - r * 0.8, p.y - r * 0.86, r * 1.6, r * 0.2);
  }

  /* ---- the sides of the road: palms and lamps on a fixed beat -------------- */
  const PROPS = [];
  (function seedProps() {
    const R = mulberry32(101);
    for (let z = -200; z < FAR_Z; z += 300) {
      PROPS.push({ z, side: -1, kind: R() < 0.62 ? 'palm' : 'lamp', h: 0.8 + R() * 0.5, seed: R() });
      PROPS.push({ z: z + 150, side: 1, kind: R() < 0.62 ? 'palm' : 'lamp', h: 0.8 + R() * 0.5, seed: R() });
    }
  })();

  function drawProps(dist) {
    const span = FAR_Z + 300;
    const base = -(dist % 300);
    for (let i = 0; i < PROPS.length; i++) {
      const pr = PROPS[i];
      let z = pr.z + base;
      if (z < -300) z += span;
      if (z > FAR_Z) continue;
      const wx = pr.side * (ROAD_HALF + 16);
      const p = proj(wx, 0, z);
      if (!p || p.s < 0.02) continue;
      const s = p.s * pr.h;
      g.save();
      g.translate(p.x, p.y);
      if (pr.kind === 'palm') {
        const th = 150 * s, tw = 7 * s;
        g.fillStyle = '#6B4A32';
        g.fillRect(-tw / 2, -th, tw, th);
        g.strokeStyle = '#3E7A4A';
        g.lineWidth = 6 * s;
        g.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.42;
          g.beginPath();
          g.moveTo(0, -th);
          g.quadraticCurveTo(Math.cos(a) * 22 * s, -th + Math.sin(a) * 22 * s, Math.cos(a) * 40 * s, -th + Math.sin(a) * 34 * s + 10 * s);
          g.stroke();
        }
      } else {
        const th = 168 * s;
        g.fillStyle = '#5E5148';
        g.fillRect(-2.5 * s, -th, 5 * s, th);
        g.fillStyle = '#FFE3A8';
        g.beginPath(); g.arc(0, -th, 9 * s, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,227,168,0.18)';
        g.beginPath(); g.arc(0, -th, 18 * s, 0, 7); g.fill();
      }
      g.restore();
    }
  }

  /* ---- him, from behind -------------------------------------------------- */
  /* ------------------------------------------------------------------------
     the runner, seen from behind.
     Two-bone legs with a knee that folds, elbows that bend, a garment that
     swings with the stride, and the low sun rimming his right side. All code.
     ---------------------------------------------------------------------- */
  const RIG = { hip: 0.445, knee: 0.235, ankle: 0.032, shoulder: 0.715, head: 0.852 };

  function shadeOf(c, k) {
    if (typeof c !== 'string' || c.charAt(0) !== '#' || c.length < 7) return c;
    const n = parseInt(c.slice(1, 7), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
    const gg = Math.min(255, Math.round(((n >> 8) & 255) * k));
    const b = Math.min(255, Math.round((n & 255) * k));
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }

  function limb(x1, y1, x2, y2, wid, col) {
    g.strokeStyle = col; g.lineWidth = wid; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }

  function drawRunnerBack(x, feetY, s, ch, st) {
    const B = ch.build || {};
    const h = 58 * s * (B.h || 1);
    const w = 26 * s * (B.w || 1);
    const pose = st.pose || 'run';
    const ph = st.phase || 0;
    const air = pose === 'jump';
    const slide = pose === 'slide';
    const idle = pose === 'idle';
    const top = ch.top || ch.galabeya || '#3E6FA8';
    const topDark = ch.topDark || ch.galabeyaDark || shadeOf(top, 0.82);
    const bottom = ch.bottom || ch.trouser || '#8FA0B4';
    const skin = ch.skin || '#C98A5B';
    const hair = ch.hair || '#2A211C';
    const shoe = ch.shoe || '#2A211C';
    const RIM = 'rgba(255,188,118,0.42)';
    const shade = 'rgba(28,14,9,0.16)';

    g.save();
    g.translate(x, feetY);
    if (st.tilt) g.rotate(st.tilt);
    /* weight: he squashes when the feet land and stretches off the ground */
    if (st.squash) g.scale(1 + st.squash * 0.11, 1 - st.squash * 0.15);

    /* the pool of shade he stands in, soft at the edges */
    const sw = (slide ? w * 2.0 : w * 1.05);
    const sg = g.createRadialGradient(0, 0, 1, 0, 0, sw);
    sg.addColorStop(0, 'rgba(22,12,7,0.40)');
    sg.addColorStop(0.55, 'rgba(22,12,7,0.20)');
    sg.addColorStop(1, 'rgba(22,12,7,0)');
    g.fillStyle = sg;
    g.beginPath(); g.ellipse(0, 1.5 * s, sw, sw * 0.40, 0, 0, 7); g.fill();

    /* ------------------------------------------------------------- sliding */
    if (slide) {
      const sy = h * 0.30;
      g.fillStyle = 'rgba(240,224,192,0.30)';
      for (let i = 0; i < 3; i++) {
        g.beginPath(); g.ellipse(-w * (0.34 + i * 0.36), -sy * 0.26, w * (0.36 - i * 0.08), sy * (0.30 - i * 0.05), 0, 0, 7); g.fill();
      }
      /* the leg he rides on, out in front and to his right */
      g.fillStyle = bottom;
      g.beginPath();
      g.moveTo(w * 0.06, -sy * 0.95); g.lineTo(w * 0.30, -sy * 0.72);
      g.lineTo(w * 0.94, -sy * 0.20); g.lineTo(w * 0.88, -sy * 0.02);
      g.lineTo(w * 0.20, -sy * 0.44); g.closePath(); g.fill();
      g.fillStyle = shadeOf(bottom, 0.86);
      g.beginPath();
      g.moveTo(-w * 0.24, -sy * 0.92); g.lineTo(w * 0.02, -sy * 0.78);
      g.lineTo(-w * 0.04, -sy * 0.18); g.lineTo(-w * 0.30, -sy * 0.30); g.closePath(); g.fill();
      g.fillStyle = shoe;
      g.beginPath(); g.ellipse(w * 0.92, -sy * 0.12, w * 0.17, sy * 0.16, -0.15, 0, 7); g.fill();
      g.beginPath(); g.ellipse(-w * 0.20, -sy * 0.20, w * 0.14, sy * 0.14, 0, 0, 7); g.fill();
      /* the garment riding up over the hips */
      const gg = g.createLinearGradient(-w * 0.5, -sy * 1.6, w * 0.6, -sy * 0.6);
      gg.addColorStop(0, topDark); gg.addColorStop(0.55, top); gg.addColorStop(1, shadeOf(top, 1.08));
      g.fillStyle = gg;
      g.beginPath();
      g.moveTo(-w * 0.46, -sy * 1.58); g.lineTo(w * 0.42, -sy * 1.64);
      g.lineTo(w * 0.60, -sy * 0.70); g.lineTo(-w * 0.58, -sy * 0.60); g.closePath(); g.fill();
      g.fillStyle = topDark;
      g.fillRect(-w * 0.58, -sy * 0.86, w * 1.18, sy * 0.15);
      /* one arm back for balance, one braced on the road */
      limb(-w * 0.34, -sy * 1.48, -w * 0.80, -sy * 0.90, w * 0.20, shadeOf(skin, 0.86));
      limb(w * 0.34, -sy * 1.44, w * 0.68, -sy * 0.58, w * 0.20, skin);
      /* the bag of bread, still in his hand */
      if (ch.prop === 'bread') {
        g.fillStyle = 'rgba(247,242,228,0.95)';
        g.beginPath(); g.ellipse(-w * 0.82, -sy * 0.84, w * 0.17, w * 0.21, -0.3, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,214,150,0.5)'; g.lineWidth = 1.6 * s;
        g.beginPath(); g.ellipse(-w * 0.82, -sy * 0.84, w * 0.17, w * 0.21, -0.3, 0, 7); g.stroke();
      }
      /* head up, looking where he is going */
      g.fillStyle = skin;
      g.beginPath(); g.arc(0, -sy * 1.92, h * 0.13, 0, 7); g.fill();
      headwearBack(ch, hair, topDark, 0, -sy * 1.95, h * 0.135, s);
      g.restore();
      return;
    }

    /* --------------------------------------------------------------- legs */
    const bob = (air || idle) ? 0 : Math.abs(Math.sin(ph)) * h * 0.020;
    g.translate(0, -bob);
    const hipY = -h * RIG.hip;
    const shY = -h * RIG.shoulder;
    const legCol = ch.garment === 'shirt' ? skin : bottom;

    for (let i = 0; i < 2; i++) {
      const dir = i ? 1 : -1;
      const a = ph + (i ? Math.PI : 0);
      const sw2 = air ? (i ? 0.55 : -0.45) : idle ? 0 : Math.sin(a) * 0.85;
      const lift = air ? (i ? 0.95 : 0.20) : idle ? 0 : Math.max(0, Math.cos(a));
      const hipX = dir * w * 0.19;
      const kneeX = hipX + sw2 * w * 0.15;
      const kneeYY = -h * RIG.knee + h * 0.070 * lift;
      const ankX = kneeX + sw2 * w * 0.11 - dir * w * 0.03;
      const ankYY = -h * RIG.ankle + h * 0.185 * lift;
      const lw = w * (0.235 - 0.040 * lift);
      const col = i ? legCol : shadeOf(legCol, 0.84);
      limb(hipX, hipY, kneeX, kneeYY, lw, col);
      limb(kneeX, kneeYY, ankX, ankYY, lw * 0.86, col);
      /* the shoe, sole towards the camera when the foot is up */
      g.fillStyle = i ? shoe : shadeOf(shoe, 0.78);
      g.beginPath();
      g.ellipse(ankX, ankYY + h * 0.004, lw * 0.70, lw * 0.30 * (1 + lift * 1.1), 0, 0, 7);
      g.fill();
      if (lift > 0.35) {
        g.fillStyle = 'rgba(240,232,214,0.55)';
        g.beginPath(); g.ellipse(ankX, ankYY + h * 0.008, lw * 0.34, lw * 0.20 * lift, 0, 0, 7); g.fill();
      }
    }

    /* ------------------------------------------------------------- garment */
    const sw0 = w * 0.355 * (1 + 0.05 * Math.cos(ph));
    const shl = -sw0, shr = sw0;
    const hemX = Math.sin(ph) * w * 0.055;
    const hemY = -h * (ch.garment === 'shirt' ? 0.31 : ch.garment === 'suit' ? 0.40 : 0.335);
    const hemW = w * (ch.garment === 'galabeya' ? 0.50 : 0.44);

    const grd = g.createLinearGradient(shl, shY, shr, hemY);
    grd.addColorStop(0, shadeOf(top, 0.80));
    grd.addColorStop(0.42, top);
    grd.addColorStop(1, shadeOf(top, 1.06));
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(shl, shY);
    g.quadraticCurveTo(0, shY - h * 0.028, shr, shY);
    g.lineTo(hemW + hemX, hemY);
    g.quadraticCurveTo(hemX, hemY + h * 0.022, -hemW + hemX, hemY);
    g.closePath(); g.fill();

    /* folds down the back, and the darker side away from the sun */
    g.fillStyle = 'rgba(20,10,6,0.13)';
    g.beginPath();
    g.moveTo(shl, shY);
    g.quadraticCurveTo(shl * 1.05, shY + (hemY - shY) * 0.5, -hemW + hemX, hemY);
    g.lineTo(-hemW + hemX, hemY + h * 0.02);
    g.lineTo(shl * 0.2, shY + h * 0.02);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,10,6,0.16)'; g.lineWidth = 1.4 * s;
    for (let i = -1; i <= 1; i += 2) {
      g.beginPath();
      g.moveTo(i * w * 0.10, shY + h * 0.06);
      g.quadraticCurveTo(i * w * 0.16 + hemX * 0.5, (shY + hemY) * 0.5, i * w * 0.20 + hemX, hemY - h * 0.02);
      g.stroke();
    }
    /* waist band / hem band */
    g.fillStyle = topDark;
    g.fillRect(-hemW + hemX, hemY - h * 0.012, hemW * 2, h * 0.030);

    /* ---------------------------------------------------------------- arms */
    const handPos = [null, null];
    for (let i = 0; i < 2; i++) {
      const dir = i ? 1 : -1;
      const a = ph + (i ? 0 : Math.PI);
      const sw3 = air ? dir * 0.75 : idle ? dir * 0.06 : Math.sin(a) * 0.80;
      const shx = dir * w * 0.34, shy = shY + h * 0.022;
      const elx = shx + dir * w * 0.07 + sw3 * w * 0.09;
      const ely = shy + h * 0.145;
      const hnx = elx + sw3 * w * 0.17;
      const hny = ely + h * 0.125 - Math.abs(sw3) * h * 0.03;
      const aw = w * 0.155;
      const col = i ? skin : shadeOf(skin, 0.84);
      limb(shx, shy, elx, ely, aw, col);
      limb(elx, ely, hnx, hny, aw * 0.90, col);
      g.fillStyle = col;
      g.beginPath(); g.arc(hnx, hny, aw * 0.50, 0, 7); g.fill();
      handPos[i] = { x: hnx, y: hny };
    }

    /* ---------------------------------------------------------------- props */
    if (ch.prop === 'bread' && handPos[0]) {
      const bx = handPos[0].x - w * 0.06, by = handPos[0].y + w * 0.10;
      g.fillStyle = 'rgba(238,228,206,0.96)';
      g.beginPath();
      g.moveTo(bx - w * 0.13, by - w * 0.12);
      g.quadraticCurveTo(bx - w * 0.19, by + w * 0.16, bx, by + w * 0.20);
      g.quadraticCurveTo(bx + w * 0.19, by + w * 0.16, bx + w * 0.13, by - w * 0.12);
      g.closePath(); g.fill();
      /* the bread showing through the plastic */
      g.fillStyle = 'rgba(214,168,96,0.55)';
      g.beginPath(); g.ellipse(bx, by + w * 0.02, w * 0.085, w * 0.105, 0.1, 0, 7); g.fill();
      /* the knot */
      g.fillStyle = 'rgba(246,240,226,0.98)';
      g.beginPath(); g.ellipse(bx + w * 0.01, by - w * 0.15, w * 0.055, w * 0.035, -0.3, 0, 7); g.fill();
    }
    if (ch.prop === 'schoolbag') {
      const by = shY + h * 0.20;
      g.fillStyle = '#2F5D8A';
      roundRect(-w * 0.32, by, w * 0.64, h * 0.27, w * 0.10); g.fill();
      g.strokeStyle = 'rgba(20,10,6,0.25)'; g.lineWidth = 1.4 * s;
      roundRect(-w * 0.32, by, w * 0.64, h * 0.27, w * 0.10); g.stroke();
      g.fillStyle = 'rgba(20,10,6,0.18)';
      roundRect(-w * 0.30, by + h * 0.17, w * 0.60, h * 0.09, w * 0.06); g.fill();
      g.strokeStyle = '#24476B'; g.lineWidth = w * 0.07;
      g.beginPath(); g.moveTo(-w * 0.26, by + h * 0.02); g.lineTo(-w * 0.18, shY + h * 0.02); g.stroke();
      g.beginPath(); g.moveTo(w * 0.26, by + h * 0.02); g.lineTo(w * 0.18, shY + h * 0.02); g.stroke();
    }

    /* ----------------------------------------------------------------- head */
    const hcy = -h * RIG.head;
    const hcx = Math.sin(ph) * w * 0.018;
    g.fillStyle = shadeOf(skin, 0.92);
    g.fillRect(-w * 0.095, -h * 0.775, w * 0.19, h * 0.055);
    g.fillStyle = skin;
    g.beginPath(); g.arc(hcx, hcy, h * 0.083, 0, 7); g.fill();
    g.fillStyle = 'rgba(20,10,6,0.12)';
    g.beginPath(); g.arc(hcx - h * 0.02, hcy + h * 0.01, h * 0.083, Math.PI * 0.15, Math.PI * 0.85); g.fill();
    headwearBack(ch, hair, topDark, hcx, hcy, h * 0.085, s);

    /* the corn tray, balanced on his head: the shape you see coming */
    if (ch.prop === 'tray') {
      const r0 = h * 0.085;
      const ty = hcy - r0 * 1.16;
      g.fillStyle = '#B98B4B';
      g.beginPath(); g.ellipse(hcx, ty + w * 0.05, w * 0.60, w * 0.15, 0, 0, 7); g.fill();
      g.fillStyle = '#D9A64E';
      g.beginPath(); g.ellipse(hcx, ty, w * 0.60, w * 0.15, 0, 0, 7); g.fill();
      for (let i = -1; i <= 1; i++) {
        g.fillStyle = i ? '#E8C15A' : '#F0D27A';
        g.beginPath(); g.arc(hcx + i * w * 0.27, ty - w * 0.035, w * 0.095, 0, 7); g.fill();
      }
    }

    /* the sun catches his right edge (not through a cap or a hijab) */
    g.strokeStyle = RIM; g.lineWidth = 1.6 * s; g.lineCap = 'round';
    if (!ch.head || ch.head === 'hair' || ch.head === 'bald') {
      g.beginPath(); g.arc(hcx, hcy, h * 0.083, -Math.PI * 0.42, Math.PI * 0.10); g.stroke();
    }
    g.beginPath(); g.moveTo(shr * 0.98, shY + h * 0.03); g.lineTo(hemW * 0.92 + hemX, hemY - h * 0.02); g.stroke();

    g.restore();
  }

  function roundRect(x, y, w2, h2, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w2 - r, y); g.quadraticCurveTo(x + w2, y, x + w2, y + r);
    g.lineTo(x + w2, y + h2 - r); g.quadraticCurveTo(x + w2, y + h2, x + w2 - r, y + h2);
    g.lineTo(x + r, y + h2); g.quadraticCurveTo(x, y + h2, x, y + h2 - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  /* what is on his head, seen from behind: the silhouette is the character */
  function headwearBack(ch, hair, cloth, hcx, hcy, r, s) {
    const kind = ch.head || 'hair';
    if (kind === 'hair') {
      /* from behind you mostly see hair, with the nape showing under it */
      g.fillStyle = hair;
      g.beginPath(); g.ellipse(hcx, hcy - r * 0.05, r * 1.02, r * 1.00, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,196,120,0.14)';
      g.beginPath(); g.ellipse(hcx + r * 0.32, hcy - r * 0.40, r * 0.40, r * 0.32, 0.35, 0, 7); g.fill();
      g.fillStyle = 'rgba(20,10,6,0.16)';
      g.beginPath(); g.ellipse(hcx - r * 0.30, hcy + r * 0.34, r * 0.52, r * 0.34, -0.2, 0, 7); g.fill();
    } else if (kind === 'cap') {
      g.fillStyle = ch.accent || '#C7462F';
      g.beginPath(); g.ellipse(hcx, hcy - r * 0.12, r * 1.06, r * 0.96, 0, Math.PI, 0); g.fill();
      g.fillRect(hcx - r * 1.06, hcy - r * 0.16, r * 2.12, r * 0.30);
      g.fillStyle = 'rgba(20,10,6,0.22)';
      g.fillRect(hcx - r * 1.06, hcy + r * 0.02, r * 2.12, r * 0.12);
      /* the button on top */
      g.fillStyle = shadeOf(ch.accent || '#C7462F', 0.78);
      g.beginPath(); g.arc(hcx, hcy - r * 0.98, r * 0.16, 0, 7); g.fill();
    } else if (kind === 'towel') {
      g.fillStyle = ch.accent || '#E8DCC0';
      roundRect(hcx - r * 1.05, hcy - r * 1.10, r * 2.10, r * 0.72, r * 0.30); g.fill();
      g.fillStyle = 'rgba(20,10,6,0.14)';
      roundRect(hcx - r * 1.05, hcy - r * 0.66, r * 2.10, r * 0.22, r * 0.10); g.fill();
      /* the knot at the back */
      g.fillStyle = shadeOf(ch.accent || '#E8DCC0', 0.86);
      g.beginPath(); g.ellipse(hcx + r * 0.55, hcy - r * 0.78, r * 0.30, r * 0.22, 0.5, 0, 7); g.fill();
    } else if (kind === 'hijab') {
      g.fillStyle = cloth;
      g.beginPath();
      g.ellipse(hcx, hcy - r * 0.05, r * 1.20, r * 1.16, 0, Math.PI * 0.98, Math.PI * 2.02);
      g.lineTo(hcx + r * 1.28, hcy + r * 1.5);
      g.quadraticCurveTo(hcx, hcy + r * 1.9, hcx - r * 1.28, hcy + r * 1.5);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(20,10,6,0.14)';
      g.beginPath(); g.ellipse(hcx - r * 0.45, hcy + r * 0.55, r * 0.55, r * 0.85, -0.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,196,120,0.12)';
      g.beginPath(); g.ellipse(hcx + r * 0.55, hcy - r * 0.45, r * 0.42, r * 0.55, 0.3, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,196,140,0.34)'; g.lineWidth = 1.5 * s;
      g.beginPath(); g.ellipse(hcx, hcy - r * 0.05, r * 1.20, r * 1.16, 0, -Math.PI * 0.34, Math.PI * 0.02); g.stroke();
      /* the drape folds over the shoulder */
      g.strokeStyle = 'rgba(20,10,6,0.16)'; g.lineWidth = 1.2 * s;
      g.beginPath(); g.moveTo(hcx + r * 0.95, hcy + r * 0.85); g.quadraticCurveTo(hcx + r * 0.6, hcy + r * 1.4, hcx + r * 0.2, hcy + r * 1.62); g.stroke();
    } else if (kind === 'taqiyah') {
      g.fillStyle = '#F3EEE2';
      g.beginPath(); g.ellipse(hcx, hcy - r * 0.28, r * 0.95, r * 0.62, 0, Math.PI, 0); g.fill();
      g.strokeStyle = 'rgba(20,10,6,0.14)'; g.lineWidth = 1.2 * s;
      g.beginPath(); g.ellipse(hcx, hcy - r * 0.28, r * 0.95, r * 0.62, 0, Math.PI, 0); g.stroke();
      g.fillStyle = hair;
      g.beginPath(); g.ellipse(hcx, hcy + r * 0.05, r * 0.99, r * 0.40, 0, 0, Math.PI); g.fill();
    } else {
      /* bald, with the sun on it */
      g.fillStyle = 'rgba(255,200,140,0.18)';
      g.beginPath(); g.arc(hcx + r * 0.2, hcy - r * 0.4, r * 0.5, 0, 7); g.fill();
    }
  }

  /* ==========================================================================
     the run itself: three lanes, one camera, and the things coming at him
     ======================================================================== */

  const G = {
    mode: 'start',
    time: 0, dist: 0, meters: 0, coins: 0, gap: 1, speed: 0,
    introT: 0, catchT: 0, hitStop: 0, slowMo: 1, flash: 0,
    paused: false, prevBestMeters: 0, newBest: false, runCoins: 0,
    camX: 0, camShake: 0, camLean: 0, camBob: 0, prevX: null,
    player: {
      lane: 0, x: 0, y: 0, vy: 0, grounded: true, coyote: 0,
      slideT: 0, slideCd: 0, pose: 'run', phase: 0, tilt: 0, hurtT: 0, lastStep: 0
    },
    ents: [], spawnZ: 0, spawnGap: 900, sandwichZ: 0,
    dust: [], floats: [], hint: '', hintT: 0
  };

  const T3 = {
    startSpeed: 300, topSpeed: 700, rampSeconds: 90,
    jumpV: 620, gUp: 1750, gDown: 2400, slideTime: 0.55,
    laneLerp: 12,
    gapA: 0.0115, gapB: 0.00016, gapMax: 0.030,
    gapOnHit: 0.085, gapOnSandwich: 0.10, gapOnClean: 0.028,
    hitStop: 0.05, slowMoOnCatch: 0.32
  };

  const DEV = /(\?|&)dev=1/.test(location.search);
  let GOD = false;
  const SPAWNLOG = [];

  const laneX = (i) => LANES[clamp(i, -1, 1) + 1];
  const metersOf = (d) => d / 26;

  /* ---- input: four actions, no gestures ---------------------------------- */
  const In = {
    queue: [],
    push(a) { this.queue.push(a); if (this.queue.length > 3) this.queue.shift(); },
    take() { return this.queue.shift() || null; },
    clear() { this.queue.length = 0; }
  };

  function startRun() {
    G.mode = 'intro';
    G.introT = 0;
    G.time = 0; G.dist = 0; G.meters = 0; G.coins = 0; G.gap = 1;
    G.speed = T3.startSpeed * 0.5;
    G.ents = []; G.dust = []; G.floats = []; G.clean = 0; G.cleanCd = 0;
    G.nextSpawn = 700; G.spawnGap = 820; G.nextSandwich = 2400;
    lastFree = [-1, 0, 1]; lastDouble = false; rowsSinceDouble = 9;
    G.catchT = 0; G.flash = 0; G.hitStop = 0; G.slowMo = 1;
    G.paused = false; G.newBest = false; G.runCoins = 0;
    G.prevBestMeters = Save.data.bestMeters || 0;
    G.bestTarget = Save.data.bestMeters || 0;
    G.taughtRun = {};
    G.beatBest = false;
    G.camX = 0; G.camShake = 0; G.camLean = 0; G.camBob = 0; G.prevX = null;
    const p = G.player;
    p.lane = 0; p.x = 0; p.y = 0; p.vy = 0; p.grounded = true; p.coyote = 0;
    p.slideT = 0; p.slideCd = 0; p.pose = 'run'; p.phase = 0; p.tilt = 0; p.hurtT = 0; p.lastStep = 0; p.squash = 0;
    In.clear();
    Save.data.runs = (Save.data.runs || 0) + 1;
    Save.save();
  }

  function beginRun() {
    G.mode = 'run';
    G.speed = T3.startSpeed;
    if (Sound.setSpeed) Sound.setSpeed(G.speed);
    Sound.startMusic();
  }

  function caught() {
    if (G.mode !== 'run') return;
    G.mode = 'catch';
    G.catchT = 0;
    G.slowMo = T3.slowMoOnCatch;
    G.flash = 0.45;
    G.camShake = 9;
    Sound.sfxHit && Sound.sfxHit();
    buzz(24);
  }

  function endRun() {
    G.mode = 'over';
    G.slowMo = 1;
    const m = Math.round(G.meters);
    Save.data.coins = (Save.data.coins || 0) + G.coins;
    if (m > (Save.data.bestMeters || 0)) { Save.data.bestMeters = m; G.newBest = true; }
    if (G.coins > (Save.data.best || 0)) Save.data.best = G.coins;
    Save.save();
  }

  /* ---- spawning ---------------------------------------------------------- */
  /* ---- the row planner ---------------------------------------------------
     Difficulty is a reaction window in seconds, not a distance: the rows keep
     roughly the same spacing in metres while the road speeds up, so the street
     looks the same and arrives sooner. Every row leaves at least one lane you
     can reach with one move, and a two-lane row is never followed by another
     one that would need two. */
  let lastFree = [-1, 0, 1];
  let lastDouble = false;
  let rowsSinceDouble = 9;

  function reactionWindow(t) {
    if (t < 12) return 2.35 - 0.030 * t;                 /* 2.35 -> 1.99 */
    if (t < 40) return 1.99 - 0.0165 * (t - 12);         /* -> 1.53 */
    if (t < 90) return 1.53 - 0.0102 * (t - 40);         /* -> 1.02 */
    return Math.max(0.92, 1.02 - 0.0014 * (t - 90));     /* floor 0.92 */
  }

  const TRAFFIC_KINDS = ['tuktuk', 'car', 'cart', 'bus', 'handcart'];
  const OBSTACLE = { tuktuk: 1, car: 1, cart: 1, bus: 1, handcart: 1, pothole: 1, barrier: 1 };

  function coinLine(lane, n, y, z0) {
    for (let i = 0; i < n; i++) {
      G.ents.push({ type: 'coin', x: laneX(lane), y: y, z: (z0 || FAR_Z) + i * 120, t: 0, got: false });
    }
  }

  function spawnRow() {
    const t = G.time;
    const win = reactionWindow(t);
    const lanesAll = [-1, 0, 1];
    /* nothing but single rows for the first twenty seconds: he has to learn
       one thing before the road asks for two */
    const pDouble = t < 20 ? 0 : t < 40 ? 0.12 : t < 90 ? 0.24 : 0.34;
    const pCombo = t < 120 ? 0 : 0.10;
    const canDouble = rowsSinceDouble >= 2;
    const roll = Math.random();
    let pattern;
    let free;

    if (roll < pCombo && canDouble && !lastDouble) {
      /* slide under one, then jump the next, in a lane you had to pick */
      pattern = 'combo';
      const a = pick(lanesAll);
      const b = pick(lanesAll.filter((l) => l !== a));
      free = lanesAll.filter((l) => l !== a && l !== b);
      G.ents.push({ type: 'barrier', x: laneX(a), z: FAR_Z, t: 0, hit: false });
      G.ents.push({ type: 'pothole', x: laneX(b), z: FAR_Z - 520, t: 0, hit: false });
      coinLine(free[0], 3, 34, FAR_Z - 300);
    } else if (roll < pCombo + pDouble && canDouble && !lastDouble) {
      /* two lanes shut, one way through */
      pattern = 'double';
      const sh = lanesAll.slice().sort(() => Math.random() - 0.5);
      const blocked = sh.slice(0, 2);
      free = lanesAll.filter((l) => blocked.indexOf(l) < 0);
      /* never leave the only way through in the lane he is already using
         if the road is fast: the row has to ask for something */
      for (const l of blocked) {
        const kind = pick(TRAFFIC_KINDS);
        G.ents.push({ type: kind, x: laneX(l), z: FAR_Z, t: 0, hit: false });
      }
      coinLine(free[0], 5, 34, FAR_Z - 120);
    } else {
      pattern = 'single';
      const kindRoll = Math.random();
      const pBarrier = t < 40 ? 0.22 : 0.34;
      let lane = pick(lanesAll);
      /* keep a way through that is one move away */
      if (lastDouble) {
        const keep = lastFree[0];
        const alt = lanesAll.filter((l) => l !== keep);
        lane = pick(alt);
      }
      if (kindRoll < pBarrier) {
        G.ents.push({ type: 'barrier', x: laneX(lane), z: FAR_Z, t: 0, hit: false });
        const safe = lanesAll.filter((l) => l !== lane);
        coinLine(pick(safe), 4, 34);
      } else if (kindRoll < pBarrier + 0.36) {
        G.ents.push({ type: 'pothole', x: laneX(lane), z: FAR_Z, t: 0, hit: false });
        coinLine(lane, 3, 46, FAR_Z - 60);
      } else {
        const kind = pick(TRAFFIC_KINDS);
        G.ents.push({ type: kind, x: laneX(lane), z: FAR_Z, t: 0, hit: false });
        const safe = lanesAll.filter((l) => l !== lane);
        coinLine(pick(safe), 4, 34);
      }
      free = lanesAll.filter((l) => l !== lane);
    }

    lastFree = free;
    lastDouble = pattern === 'double';
    rowsSinceDouble = pattern === 'double' ? 0 : rowsSinceDouble + 1;
    G.spawnGap = Math.round(G.speed * win);
    if (DEV) SPAWNLOG.push({ t: +G.time.toFixed(2), d: Math.round(G.dist), sp: Math.round(G.speed),
      kind: pattern, lane: free.join(''), gap: G.spawnGap, win: +win.toFixed(2) });
  }

  function spawnSandwich() {
    const lane = rndi(-1, 1);
    G.ents.push({ type: 'sandwich', x: laneX(lane), y: 40, z: FAR_Z + 400, t: 0, got: false });
  }

  /* ---- the player -------------------------------------------------------- */
  function moveLane(dir) {
    const p = G.player;
    if (p.slideT > 0) return;
    const target = clamp(p.lane + dir, -1, 1);
    if (target === p.lane) { p.tilt = dir * 0.10; return; }
    p.lane = target;
    p.tilt = dir * 0.16;
    Sound.sfxWhoosh && Sound.sfxWhoosh();
    puff(0, 0, 3, 'rgba(236,220,186,0.9)');
    buzz(6);
  }

  function doJump() {
    const p = G.player;
    if (!p.grounded && p.coyote <= 0) return;
    if (p.slideT > 0) { p.slideT = 0; }
    p.grounded = false; p.coyote = 0;
    p.vy = T3.jumpV;
    p.pose = 'jump';
    p.squash = -0.55;
    Sound.sfxJump && Sound.sfxJump();
    buzz(8);
    puff(0, 0, 4, 'rgba(236,220,186,1)');
  }

  function doSlide() {
    const p = G.player;
    if (!p.grounded) { p.vy = Math.min(p.vy, -T3.jumpV * 0.6); }
    if (p.slideCd > 0 || p.slideT > 0) return;
    p.slideT = T3.slideTime;
    p.slideCd = T3.slideTime + 0.12;
    p.pose = 'slide';
    Sound.sfxSlide && Sound.sfxSlide();
    buzz(6);
  }

  function onHit(o) {
    if (GOD) { o.hit = true; return; }
    o.hit = true;
    G.clean = 0;
    G.gap -= T3.gapOnHit;
    G.hitStop = T3.hitStop;
    G.camShake = 7;
    G.flash = 0.32;
    const p = G.player;
    p.hurtT = 0.42;
    buzz(26);
    Sound.sfxHit && Sound.sfxHit();
    floatText('آه!', '#FF9B7A');
    if (G.gap <= 0) caught();
  }

  /* ---- particles --------------------------------------------------------- */
  function puff(dx, dy, n, color) {
    const p = G.player;
    for (let i = 0; i < n; i++) {
      G.dust.push({ x: p.x + dx + rnd(-16, 16), y: dy + rnd(0, 4), vx: rnd(-30, 30), vy: rnd(-8, 2), life: 0.4, max: 0.4, color: color || 'rgba(236,220,186,0.9)', r: rnd(2, 5) });
    }
  }
  function floatText(text, color) {
    G.floats.push({ text, color: color || '#FFE9A3', t: 0, life: 0.9, x: G.player.x, y: -60 });
  }

  /* ---- update ------------------------------------------------------------ */
  function stepPlayer(dt) {
    const p = G.player;
    /* lane */
    const tx = laneX(p.lane);
    p.x = lerp(p.x, tx, 1 - Math.pow(0.0001, dt));
    p.tilt = lerp(p.tilt, 0, 1 - Math.pow(0.001, dt));
    /* jump */
    if (!p.grounded) {
      const gr = p.vy > 0 ? T3.gUp : T3.gDown;
      p.vy -= gr * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        const impact = clamp(-p.vy / 900, 0.25, 1);
        p.y = 0; p.vy = 0; p.grounded = true;
        p.pose = p.slideT > 0 ? 'slide' : 'run';
        p.squash = 0.55 + 0.55 * impact;
        puff(0, 0, 5, 'rgba(240,224,192,1)');
        G.camShake = Math.max(G.camShake, 2.5);
      }
    }
    if (p.coyote > 0) p.coyote -= dt;
    /* slide */
    if (p.slideCd > 0) p.slideCd -= dt;
    if (p.slideT > 0) {
      p.slideT -= dt;
      if (p.slideT <= 0) { p.slideT = 0; if (p.grounded) p.pose = 'run'; }
    }
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.grounded && p.slideT <= 0 && p.pose !== 'run') p.pose = 'run';
    /* the squash settles back into the stride */
    if (p.squash) { p.squash = lerp(p.squash, 0, 1 - Math.pow(0.0002, dt)); if (Math.abs(p.squash) < 0.02) p.squash = 0; }
    /* run cycle */
    const pace = Math.max(G.speed, 120) / 34;
    p.phase += dt * pace;
    /* a footfall on every half turn of the stride */
    if (p.pose === 'run' && p.grounded) {
      const idx = Math.floor(p.phase / Math.PI);
      if (idx !== p.lastStep) { p.lastStep = idx; Sound.sfxStep && Sound.sfxStep(idx & 1, G.speed); }
    }
    /* camera follows the lane a little */
    G.camX = lerp(G.camX, p.x * 0.45, 1 - Math.pow(0.002, dt));
    /* a chase camera is held by a hand: it leans into a lane change and bobs with the stride */
    const vx = G.prevX === null ? 0 : (p.x - G.prevX) / Math.max(dt, 1 / 240);
    G.prevX = p.x;
    G.camLean = lerp(G.camLean, clamp(vx * 0.016, -4.2, 4.2), 1 - Math.pow(0.006, dt));
    const bobT = p.pose === 'run' && p.grounded ? Math.sin(p.phase * 2) : 0;
    G.camBob = lerp(G.camBob, bobT * (0.7 + Math.min(G.speed, 900) / 900), 1 - Math.pow(0.02, dt));
  }

  function updateEnts(dt) {
    const p = G.player;
    const px = p.x;
    for (let i = G.ents.length - 1; i >= 0; i--) {
      const o = G.ents[i];
      o.z -= G.speed * dt;
      o.t += dt;
      if (!o.passed && o.z < -85 && !o.hit && OBSTACLE[o.type]) {
        o.passed = true;
        G.gap = Math.min(1, G.gap + T3.gapOnClean);
        G.clean = (G.clean || 0) + 1;
        /* a chime every five clean rows, never a chime per row */
        if (G.clean % 5 === 0) { Sound.sfxClean && Sound.sfxClean(G.clean / 5); floatText('نضيف!', '#BFE89A'); }
      }
      if (o.z < -520) { G.ents.splice(i, 1); continue; }

      if (o.type === 'coin' || o.type === 'sandwich') {
        if (o.got) continue;
        if (Math.abs(o.z) < 60 && Math.abs(o.x - px) < 58 && Math.abs(o.y - (p.y + 30)) < 62) {
          o.got = true;
          if (o.type === 'coin') {
            G.coins += 1; G.runCoins++;
            floatText('+1', '#FFE9A3');
            Sound.sfxCoin && Sound.sfxCoin(Math.min(G.runCoins, 12));
          } else {
            G.gap = Math.min(1, G.gap + T3.gapOnSandwich);
            floatText('نفسك رجع', '#B6E8A0');
            Sound.sfxSandwich && Sound.sfxSandwich();
          }
          G.ents.splice(i, 1);
        }
        continue;
      }

      if (o.hit) continue;
      if (Math.abs(o.z) > 70) continue;
      if (Math.abs(o.x - px) > 56) continue;
      const k = TRAFFIC[o.type];
      if (o.type === 'pothole') {
        if (p.y < 26) onHit(o);
      } else if (o.type === 'barrier') {
        if (p.slideT <= 0) onHit(o);
      } else {
        /* traffic: only a lane change saves him, unless he is well over it */
        if (p.y < k.h * 0.9) onHit(o);
      }
    }
  }

  function updateRun(dt) {
    G.time += dt;
    const k = clamp(G.time / T3.rampSeconds, 0, 1);
    G.speed = lerp(T3.startSpeed, T3.topSpeed, k);
    /* the street picks up and so does the music: tempo and the tension layer ride the speed */
    if (Sound.setSpeed) Sound.setSpeed(G.speed);
    G.dist += G.speed * dt;
    G.meters = metersOf(G.dist);
    if (!GOD) G.gap -= Math.min(T3.gapMax, T3.gapA + T3.gapB * G.time) * dt;
    if (G.cleanCd > 0) G.cleanCd -= dt;
    if (G.gap <= 0) { G.gap = 0; caught(); return; }

    /* the moment he goes past his own record, on the road, not just on the card */
    if (!G.beatBest && G.bestTarget > 0 && G.meters >= G.bestTarget) {
      G.beatBest = true;
      floatText('رقم قياسي!', '#FFE6A8');
      Sound.sfxUnlock && Sound.sfxUnlock();
      G.flash = 0.10;
    }

    /* the first runs teach the three gestures on the road, once each, ever */
    if (Save.data.taught == null) Save.data.taught = 0;
    if (!G.taughtRun) G.taughtRun = {};
    if (G.hintT <= 0.05) {
      const HINT_AT = [[0.7, 'اسحب يمين أو شمال تغيّر الحارة', '↔', 1],
                       [4.2, 'اسحب لفوق تنط الحفرة', '↑', 2],
                       [7.8, 'اسحب لتحت تتزحلق تحت العلامة', '↓', 4]];
      for (let i = 0; i < HINT_AT.length; i++) {
        const h = HINT_AT[i];
        if (G.taughtRun[i] || (Save.data.taught & h[3])) continue;
        if (G.time < h[0]) break;
        G.taughtRun[i] = 1;
        Save.data.taught |= h[3]; Save.save();
        showHint(h[1], 2.6, h[2]);
        break;
      }
    }

    stepPlayer(dt);
    updateEnts(dt);

    /* rows are scheduled by distance travelled, so the road never runs dry */
    if (G.dist >= G.nextSpawn) { spawnRow(); G.nextSpawn = G.dist + G.spawnGap; }
    if (G.dist >= G.nextSandwich) { spawnSandwich(); G.nextSandwich = G.dist + rnd(5600, 9000); }
  }

  function updateIntro(dt) {
    G.introT += dt;
    G.speed = lerp(T3.startSpeed * 0.5, T3.startSpeed, clamp(G.introT / 0.6, 0, 1));
    G.dist += G.speed * dt;
    G.player.phase += dt * (G.speed / 34);
    if (G.introT > 0.85) beginRun();
  }

  function updateCatch(dt) {
    G.catchT += dt;
    G.player.phase += dt * 3;
    if (G.catchT > 0.85) endRun();
  }

  function stepSim(dt) {
    if (G.mode === 'intro') updateIntro(dt);
    else if (G.mode === 'run') updateRun(dt);
    else if (G.mode === 'catch') updateCatch(dt);

    for (let i = G.dust.length - 1; i >= 0; i--) {
      const d = G.dust[i];
      d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.life <= 0) G.dust.splice(i, 1);
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i];
      f.t += dt; f.y -= 26 * dt;
      if (f.t > f.life) G.floats.splice(i, 1);
    }
    if (G.camShake > 0) G.camShake = Math.max(0, G.camShake - dt * 34);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.4);
  }

  /* ---- render ------------------------------------------------------------ */
  function render() {
    const shake = G.camShake > 0.1 ? rnd(-G.camShake, G.camShake) : 0;
    g.save();
    if (shake) g.translate(shake * 0.5, shake * 0.35);
    if (G.camLean || G.camBob) {
      g.translate(W / 2 - G.camLean, H * 0.60 + G.camBob);
      g.rotate(-G.camLean * 0.0016);
      g.translate(-W / 2, -H * 0.60);
    }

    const PT = DEV ? (window.__PT || (window.__PT = {})) : null;
    let _t0 = PT ? performance.now() : 0;
    const mark = (n) => { if (!PT) return; const t = performance.now(); const e = PT[n] || (PT[n] = [0, 0]); e[0] += t - _t0; e[1]++; _t0 = t; };
    drawBackdrop(G.camX, G.dist); mark('backdrop');
    drawGround(); drawGroundDetail(G.dist); mark('ground');
    drawSideBlocks(G.dist); mark('blocks');
    drawRoad(G.camX); mark('road');
    drawProps(G.dist); mark('props');

    /* speed you can see: streaks in the two side bands, stronger the faster he goes */
    const sp01 = clamp((G.speed - T3.startSpeed) / (T3.topSpeed - T3.startSpeed), 0, 1);
    if (sp01 > 0.12) {
      g.strokeStyle = 'rgba(255,238,206,1)';
      g.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const side = i & 1;
        const band = side ? W * (0.80 + ((i * 37) % 18) / 100) : W * (0.02 + ((i * 53) % 18) / 100);
        const cyc = (G.dist * (0.0016 + (i % 4) * 0.0004) + i * 0.137) % 1;
        const y = HORIZON + 40 + cyc * (H - HORIZON - 40);
        const len = (34 + 96 * sp01) * (0.7 + ((i * 29) % 10) / 14);
        g.globalAlpha = 0.20 * sp01 * (0.55 + ((i * 17) % 10) / 14);
        g.lineWidth = 1.8 + 1.8 * sp01;
        g.beginPath();
        g.moveTo(band, y);
        g.lineTo(band + (side ? len : -len) * 0.35, y + len);
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    /* everything on the road, far to near */
    const sorted = G.ents.slice().sort((a, b) => b.z - a.z);
    for (const o of sorted) {
      if (o.z < -110 || o.z > FAR_Z) continue;   /* past him: out of the frame */
      if (o.type === 'coin') drawCoin(o);
      else if (o.type === 'sandwich') drawSandwich(o);
      else if (o.type === 'pothole') {
        const p = proj(o.x, 0, o.z);
        if (p) {
          const w = 58 * p.s, h = 18 * p.s;
          g.fillStyle = 'rgba(24,18,14,0.85)';
          g.beginPath(); g.ellipse(p.x, p.y - h * 0.2, w, h, 0, 0, 7); g.fill();
          g.fillStyle = 'rgba(90,72,54,0.9)';
          g.beginPath(); g.ellipse(p.x, p.y - h * 0.45, w * 0.9, h * 0.7, 0, 0, 7); g.fill();
        }
      } else drawTraffic(o);
    }

    /* him (not on the card screen: the card draws its own) */
    const pp = proj(G.player.x, G.player.y, 0);
    /* only while he is actually running: behind a menu he reads as a ghost */
    if (pp && (G.mode === 'run' || G.mode === 'intro' || G.mode === 'catch')) {
      const hurt = G.player.hurtT > 0 ? (Math.sin(G.player.hurtT * 60) > 0 ? 0.6 : 1) : 1;
      g.globalAlpha = hurt;
      drawRunnerBack(pp.x, pp.y, pp.s * 1.34, currentChar(), {
        pose: G.player.pose, phase: G.player.phase, tilt: G.player.tilt, squash: G.player.squash
      });
      g.globalAlpha = 1;
    }

    /* he is on your heels: the uncle leans into the frame when the meter runs low,
       which keeps him behind the camera and still makes him the threat */
    const danger = clamp((0.45 - G.gap) / 0.45, 0, 1);
    if (danger > 0.01 && pp) {
      /* he comes up the middle, leaning to the far side of the lane
         so he never sits exactly on top of him */
      const cx = W / 2 + (G.player.lane === 0 ? (G.player.x >= 0 ? -34 : 34) : (G.player.lane > 0 ? -52 : 52));
      /* his feet stay on the screen: a head and shoulders cut by the edge reads as a bug */
      const feetY = H - 10;
      g.save();
      g.globalAlpha = 0.45 + 0.55 * danger;
      drawChaser(0, cx, feetY, 0.98 + danger * 0.34, G.player.phase * 0.85, G.time, 1, danger > 0.62 ? 'lunge' : 'run');
      g.restore();
      const gr = g.createLinearGradient(0, H - 150, 0, H);
      gr.addColorStop(0, 'rgba(40,16,10,0)');
      gr.addColorStop(1, 'rgba(40,16,10,' + (0.38 * danger).toFixed(2) + ')');
      g.fillStyle = gr;
      g.fillRect(0, H - 150, W, 150);
    }

    mark('ents');
    /* dust and floaters, in screen space near the player */
    if (pp) {
      for (const d of G.dust) {
        const a = clamp(d.life / d.max, 0, 1);
        g.fillStyle = d.color;
        g.globalAlpha = a * 0.8;
        g.beginPath(); g.arc(pp.x + d.x * 0.9, pp.y + d.y, d.r * pp.s, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      for (const f of G.floats) {
        const a = clamp(1 - f.t / f.life, 0, 1);
        g.globalAlpha = a;
        g.fillStyle = f.color;
        g.font = '700 ' + Math.round(17 * pp.s) + 'px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(f.text, pp.x + f.x * 0.8, pp.y + f.y * pp.s);
      }
      g.globalAlpha = 1;
      g.textAlign = 'left';
    }

    g.restore();

    /* hit flash */
    if (G.flash > 0.01) {
      g.fillStyle = 'rgba(190,40,28,' + (G.flash * 0.55).toFixed(3) + ')';
      g.fillRect(0, 0, W, H);
    }
  }

  /* ==========================================================================
     the screen around it: buttons, HUD, screens, the card
     ======================================================================== */

  const $ = (id) => document.getElementById(id);
  function showScreen(id) {
    ['screen-start', 'screen-over', 'screen-chars', 'screen-unlock'].forEach((s) => {
      const el = $(s); if (el) el.classList.add('hidden');
    });
    if (id) { const el = $(id); if (el) el.classList.remove('hidden'); }
  }
  function hideHud() {
    const h = $('hud'); if (h) h.classList.add('hidden');
  }
  function showHud() {
    const h = $('hud'); if (h) h.classList.remove('hidden');
  }

  function updateWallet() { const w = $('wallet-coins'); if (w) w.textContent = Save.data.coins; }

  function updateHud() {
    const m = $('hud-meters'); if (m) m.textContent = Math.round(G.meters);
    const c = $('hud-coins'); if (c) c.textContent = G.coins;
    const b = $('breath-fill'); if (b) b.style.width = (clamp(G.gap, 0, 1) * 100).toFixed(1) + '%';
  }

  function showHint(text, secs, glyph) {
    const el = $('hint'), t = $('hint-text'), gs = $('hint-gesture');
    if (!el) return;
    if (gs) { gs.className = glyph ? 'gesture arrow' : 'gesture'; gs.innerHTML = ''; if (glyph) gs.textContent = glyph; }
    if (t) t.textContent = text;
    if (text) el.classList.add('show'); else el.classList.remove('show');
    G.hint = text; G.hintT = secs || 2;
  }
  function tickHint(dt) {
    if (G.hintT > 0) G.hintT -= dt;
    /* one owner for the timer: whoever crosses zero hides it, and if it is
       already past zero the pill still comes down */
    if (G.hintT <= 0) { const el = $('hint'); if (el && el.classList.contains('show')) el.classList.remove('show'); }
  }

  /* ---- character cards (kept from v2) ------------------------------------ */
  function drawCharArt(cv, ch, size) {
    const c2 = cv.getContext('2d');
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, cv.width, cv.height);
    const prev = g;
    g = c2;
    const s = size / 96;
    c2.setTransform(s, 0, 0, s, 0, 0);
    /* a warm spotlight behind him, so a dark galabeya still reads on a small card */
    const halo = c2.createRadialGradient(48, 54, 4, 48, 56, 46);
    halo.addColorStop(0, 'rgba(255,246,226,0.42)');
    halo.addColorStop(0.62, 'rgba(255,238,206,0.20)');
    halo.addColorStop(1, 'rgba(255,238,206,0)');
    c2.fillStyle = halo;
    c2.fillRect(0, 0, 96, 96);
    c2.fillStyle = 'rgba(255,240,210,0.10)';
    c2.beginPath(); c2.ellipse(48, 84, 26, 6, 0, 0, 7); c2.fill();
    drawRunnerBack(48, 92, 1.26, ch, { pose: 'idle', phase: 0, tilt: 0 });
    g = prev;
  }

  function drawCatchArt(cv) {
    const c2 = cv.getContext('2d');
    const k = cv.width / 300;
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, cv.width, cv.height);
    c2.setTransform(k, 0, 0, k, 0, 0);
    const prev = g;
    g = c2;
    const w = 300, h = 200;
    /* no road of its own: the frozen game frame behind the card is the road */
    /* contact shadows first, so both stand on the frame's road */
    c2.fillStyle = 'rgba(30,20,12,0.34)';
    c2.beginPath(); c2.ellipse(w * 0.34, h - 24, 44, 9, 0, 0, 7); c2.fill();
    c2.beginPath(); c2.ellipse(w * 0.60, h - 27, 52, 10, 0, 0, 7); c2.fill();
    drawChaser(0, w * 0.34, h - 26, 2.0, 0.6, 1.4, 1, 'lunge');
    drawRunnerBack(w * 0.60, h - 30, 2.5, currentChar(), { pose: 'run', phase: 1.2, tilt: 0.05 });
    c2.fillStyle = 'rgba(240,224,192,0.45)';
    for (let i = 0; i < 5; i++) {
      c2.beginPath();
      c2.arc(w * 0.46 + (i - 2) * 16, h - 14 - (i % 2) * 4, 4 + (i % 3), 0, 7);
      c2.fill();
    }
    g = prev;
  }

  function onCardClick(ch, unlocked) {
    const d = Save.data;
    if (unlocked) { d.selected = ch.id; Save.save(); Sound.sfxTap(); buildCharCards(); return; }
    if (d.coins >= ch.price) {
      d.coins -= ch.price;
      d.unlocked.push(ch.id);
      d.selected = ch.id;
      Save.save();
      Sound.sfxUnlock && Sound.sfxUnlock();
      buzz([18, 40, 18, 40, 60]);
      showUnlock(ch);
    } else {
      Sound.sfxTap();
      const w = $('wallet-coins');
      if (w) { w.textContent = (ch.price - d.coins) + ' جنيه كمان'; setTimeout(() => { w.textContent = Save.data.coins; }, 1400); }
    }
  }

  /* ---- the roster on the start screen: pick him before you run ----------- */
  function buildRoster() {
    const host = $('roster');
    if (!host) return;
    host.innerHTML = '';
    const d = Save.data;
    for (const ch of CHARS) {
      const unlocked = d.unlocked.indexOf(ch.id) >= 0;
      const b = document.createElement('button');
      b.className = 'roster-item' + (d.selected === ch.id ? ' on' : '') + (unlocked ? '' : ' locked');
      b.setAttribute('aria-label', ch.name);
      const cv = document.createElement('canvas');
      cv.width = 100; cv.height = 100;
      b.appendChild(cv);
      const nm = document.createElement('span');
      nm.textContent = unlocked ? ch.name : ('🔒 ' + ch.price);
      b.appendChild(nm);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        if (unlocked) {
          if (d.selected !== ch.id) { d.selected = ch.id; Save.save(); Sound.sfxTap(); }
          buildRoster();
        } else showChars();
      });
      host.appendChild(b);
      requestAnimationFrame(() => drawCharArt(cv, ch, 100));
    }
  }

  function buildCharCards() {
    const box = $('cards');
    if (!box) return;
    box.innerHTML = '';
    const d = Save.data;
    for (const ch of CHARS) {
      const unlocked = d.unlocked.indexOf(ch.id) >= 0;
      const selected = d.selected === ch.id;
      const canBuy = unlocked || d.coins >= ch.price;
      const card = document.createElement('div');
      card.className = 'card' + (selected ? ' selected' : '') + (!unlocked ? ' locked' : '') + (canBuy && !unlocked ? ' ready' : '');
      const cv = document.createElement('canvas');
      cv.className = 'card-art'; cv.width = 96; cv.height = 96;
      card.appendChild(cv);
      const name = document.createElement('div');
      name.className = 'card-name';
      name.textContent = (ch.id === 'hero' && Save.data.name) ? Save.data.name : ch.name;
      card.appendChild(name);
      const desc = document.createElement('div');
      desc.className = 'card-desc'; desc.textContent = ch.desc;
      card.appendChild(desc);
      if (unlocked) {
        if (selected) { const b = document.createElement('div'); b.className = 'card-badge'; b.textContent = 'مختار'; card.appendChild(b); }
      } else {
        const price = document.createElement('div');
        price.className = 'card-price';
        price.innerHTML = '<span class="coin-ico"></span>' + ch.price;
        card.appendChild(price);
        const prog = document.createElement('div');
        prog.className = 'card-prog';
        prog.innerHTML = '<i style="width:' + (clamp(d.coins / ch.price, 0, 1) * 100).toFixed(1) + '%"></i>';
        card.appendChild(prog);
      }
      card.addEventListener('click', () => onCardClick(ch, unlocked));
      box.appendChild(card);
      requestAnimationFrame(() => drawCharArt(cv, ch, 96));
    }
  }

  function showUnlock(ch) {
    showScreen('screen-unlock');
    $('unlock-name').textContent = ch.name;
    $('unlock-desc').textContent = ch.desc;
    const cv = $('unlock-art');
    if (cv) { cv.width = 240; cv.height = 240; drawCharArt(cv, ch, 240); }
    updateWallet();
  }

  function affordableChar() {
    const d = Save.data;
    for (const c of CHARS) if (d.unlocked.indexOf(c.id) < 0 && d.coins >= c.price) return c;
    return null;
  }

  /* ---- the card at the end ---------------------------------------------- */
  const CATCH_LINES = [
    'الشارع كله شافك',
    'الأذان أذّن وإنت لسه في الشارع',
    'العم حمدي مسكك من قفاك',
    'العيش برد وهو لسه في إيدك'
  ];

  function showStart() {
    G.mode = 'start';
    hideHud();
    showScreen('screen-start');
    const b = $('start-best');
    if (b) b.innerHTML = Save.data.bestMeters > 0
      ? 'أحسن جيم: <b>' + Save.data.bestMeters + '</b> متر · <b>' + (Save.data.best || 0) + '</b> جنيه'
      : 'لسه مفيش جيم متسجل';
    buildRoster();
  }

  function showChars() {
    G.mode = 'chars';
    hideHud();
    showScreen('screen-chars');
    updateWallet();
    buildCharCards();
  }

  function showGameOver() {
    hideHud();
    showScreen('screen-over');
    const d = Save.data;
    const meters = Math.round(G.meters);
    const prevBest = G.prevBestMeters || 0;
    $('over-coins').textContent = G.coins;
    $('over-meters').textContent = meters;
    $('over-time').textContent = G.time.toFixed(0);
    $('over-line').textContent = pick(CATCH_LINES);
    const delta = $('over-delta');
    if (prevBest <= 0) {
      delta.className = 'over-delta good';
      delta.textContent = 'أول جيم ليك — بقى عندك رقم تعده';
    } else if (meters > prevBest) {
      delta.className = 'over-delta good';
      delta.textContent = 'كسرت رقمك القديم بـ ' + Math.round(meters - prevBest) + ' متر';
    } else {
      delta.className = 'over-delta';
      delta.textContent = 'ناقصك ' + Math.round(prevBest - meters) + ' متر عن أحسن جيم';
    }
    const bestEl = $('over-best');
    if (prevBest <= 0) {
      const nextCh = CHARS.filter((c) => d.unlocked.indexOf(c.id) < 0).sort((a, b) => a.price - b.price)[0];
      const left = nextCh ? nextCh.price - (d.coins || 0) : -1;
      if (nextCh && left > 0) {
        bestEl.style.display = '';
        bestEl.innerHTML = 'فاضل <b>' + left + '</b> جنيه وتفتح ' + nextCh.name;
      } else { bestEl.style.display = 'none'; }
    } else {
      bestEl.style.display = '';
      bestEl.innerHTML = 'أحسن جيم: <b>' + (d.bestMeters || 0) + '</b> متر · <b>' + (d.best || 0) + '</b> جنيه';
    }
    const art = $('over-art');
    if (art) {
      const cw = Math.round(W * Math.min(DPR, 2));
      art.width = cw; art.height = Math.round(cw * (200 / 300));
      drawCatchArt(art);
    }
    const nudge = $('over-nudge');
    const c = affordableChar();
    if (c) { nudge.classList.remove('hidden'); nudge.textContent = 'بقى معاك فلوس تفتح ' + c.name; }
    else nudge.classList.add('hidden');
    const nameRow = $('name-row');
    if (nameRow) {
      if (!Save.data.name && (Save.data.runs || 0) >= 1) nameRow.classList.remove('hidden');
      else nameRow.classList.add('hidden');
    }
    updateWallet();
  }

  /* ---- the only control: swipes ------------------------------------------ */
  /* travel in px that fires an action: 16 during the drag so a real swipe
     answers at once, 10 on release so a short flick still counts */
  const SW = { MOVE: 16, END: 10 };
  function bindSwipe() {
    const app = $('app');
    const st = { on: false, fired: false, x: 0, y: 0, id: null };
    const live = () => G.mode === 'run' && !G.paused;
    /* a gesture that starts on a button or a screen is theirs, not the street's */
    const taken = (t) => !!(t && t.closest && t.closest('button, input, .screen, #btn-pause'));

    const fire = (dx, dy) => {
      if (!live()) return;
      st.fired = true;                       /* one action per gesture, ever */
      if (Math.abs(dx) >= Math.abs(dy)) moveLane(dx > 0 ? 1 : -1);
      else if (dy < 0) doJump();
      else doSlide();
    };
    const start = (x, y, target, id) => {
      st.on = false;
      if (taken(target) || !live()) return;
      st.on = true; st.fired = false; st.x = x; st.y = y; st.id = id;
    };
    const move = (x, y) => {
      if (!st.on || st.fired) return;
      const dx = x - st.x, dy = y - st.y;
      if (Math.abs(dx) < SW.MOVE && Math.abs(dy) < SW.MOVE) return;
      fire(dx, dy);
    };
    const end = (x, y) => {
      if (!st.on) return;
      if (!st.fired) {
        const dx = x - st.x, dy = y - st.y;
        if (Math.abs(dx) >= SW.END || Math.abs(dy) >= SW.END) fire(dx, dy);
      }
      st.on = false; st.fired = false;
    };

    app.addEventListener('touchstart', (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      const onButton = taken(e.target);
      start(t.clientX, t.clientY, e.target, t.identifier);
      /* never cancel a tap that landed on a button: the whole UI runs on the
         click that the browser synthesises from a touch, and cancelling the
         touch start kills it. Phones go dead, a mouse never notices. */
      if (!onButton) e.preventDefault();
    }, { passive: false });
    app.addEventListener('touchmove', (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      if (!st.on) return;               /* not tracking a swipe: leave the page be */
      e.preventDefault();
      if (st.id !== null && t.identifier !== st.id) return;
      move(t.clientX, t.clientY);
    }, { passive: false });
    const tEnd = (e) => {
      const t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      if (st.id !== null && t.identifier !== st.id) return;
      end(t.clientX, t.clientY);
    };
    app.addEventListener('touchend', tEnd, { passive: false });
    app.addEventListener('touchcancel', tEnd, { passive: false });
    /* mouse, for a desktop browser */
    app.addEventListener('mousedown', (e) => start(e.clientX, e.clientY, e.target, 'm'));
    app.addEventListener('mousemove', (e) => { if (st.on) move(e.clientX, e.clientY); });
    window.addEventListener('mouseup', (e) => { if (st.on) end(e.clientX, e.clientY); });

    const pauseBtn = $('btn-pause');
    if (pauseBtn) {
      const onPause = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (G.mode !== 'run') return;
        if (G.paused) { G.paused = false; showHint('', 0); }
        else { G.paused = true; showHint('واقف — دوس في أي حتة تكمل', 99); }
      };
      pauseBtn.addEventListener('touchstart', onPause, { passive: false });
      pauseBtn.addEventListener('mousedown', onPause);
    }
    /* tapping the street while paused resumes, and never jumps him */
    const onStreet = (e) => {
      if (G.paused) { e.preventDefault(); G.paused = false; showHint('', 0); }
    };
    app.addEventListener('touchstart', onStreet, { passive: false });
    app.addEventListener('mousedown', onStreet);
  }

  function bindScreens() {
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { e.preventDefault(); fn(); }); };
    on('btn-play', () => { Sound.resume && Sound.resume(); startRun(); hideHud(); showHud(); showScreen(null); });
    on('btn-chars', showChars);
    on('btn-chars-back', showStart);
    on('btn-chars2', showChars);
    on('btn-home', showStart);
    on('btn-again', () => { startRun(); hideHud(); showHud(); showScreen(null); });
    on('btn-unlock-ok', showChars);
    on('btn-sound', () => {
      Save.data.sound = !Save.data.sound; Save.save();
      if (Save.data.sound) { Sound.setOn && Sound.setOn(true); Sound.startMusic(); }
      else { Sound.setOn && Sound.setOn(false); }
      const b = $('btn-sound'); if (b) b.textContent = Save.data.sound ? '🔊' : '🔇';
    });
    const b = $('btn-sound'); if (b) b.textContent = Save.data.sound ? '🔊' : '🔇';
    const ok = $('btn-name-ok'), inp = $('name-input');
    if (ok && inp) {
      const commit = () => {
        const v = (inp.value || '').trim().replace(/\s+/g, ' ').slice(0, 14);
        if (!v) { inp.focus(); return; }
        Save.data.name = v; Save.save();
        const row = $('name-row'); if (row) row.classList.add('hidden');
        inp.blur();
      };
      ok.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); commit(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    }
  }

  /* ---- the loop ---------------------------------------------------------- */
  let lastTs = 0, acc = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    let raw = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!isFinite(raw) || raw < 0) raw = 0.016;
    raw = Math.min(raw, 0.1);

    let simScale = 1;
    if (G.hitStop > 0) { G.hitStop -= raw; simScale = 0; }
    else if (G.mode === 'catch') simScale = G.slowMo;

    acc += raw * simScale;
    if (G.paused) acc = 0;
    else {
      let steps = 0;
      while (acc >= T.step && steps < 10) { stepSim(T.step); acc -= T.step; steps++; }
      if (steps >= 10) acc = 0;
    }

    tickHint(raw);
    if (G.mode === 'run' || G.mode === 'intro') Sound.ambTick && Sound.ambTick(raw);
    updateHud();
    render();

    if (G.mode === 'over' && !G.shownOver) { G.shownOver = true; showGameOver(); }
    if (G.mode !== 'over') G.shownOver = false;

    if (G.mode === 'run' && raw < 0.25) {
      perfAcc += raw; perfN++;
      if (perfN >= 50) {
        const avg = perfAcc / perfN;
        perfAcc = 0; perfN = 0;
        if (avg > 0.0195 && dprCap > 1.06) { dprCap = Math.max(1.0, dprCap - 0.25); resize(); }
        else if (avg < 0.0145 && dprCap < Math.min(window.devicePixelRatio || 1, 1.85) - 0.01) {
          dprCap = Math.min(1.85, dprCap + 0.15); resize();
        }
      }
    }
    requestAnimationFrame(frame);
  }

  function init() {
    Save.load();
    /* a small phone starts below full resolution and the adapter climbs back
       up if it can afford it, instead of starting sharp and stuttering */
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    if (cores <= 4 || mem <= 3) dprCap = 1.45;
    resize();
    bindSwipe();
    bindScreens();
    window.addEventListener('resize', () => { resize(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (G.mode === 'run') { G.paused = true; showHint('دوس تكمل', 3.0); } }
      else if (G.mode === 'run' && !G.paused) Sound.startMusic();
    });
    showStart();
    requestAnimationFrame(frame);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
      });
    }
    window.__RUN = {
      version: '3.5.0',
      /* debug: draw any character at any size, for looking closely */
      art: (id, size) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = size || 240;
        drawCharArt(cv, charById(id), cv.width);
        return cv.toDataURL();
      },
      dev: (() => {
        const D = /(\?|&)dev=1/.test(location.search);
        return D ? { god: (v) => { GOD = !!v; return GOD; }, log: () => SPAWNLOG, clear: () => { SPAWNLOG.length = 0; },
          snd: () => ({ bpm: +Sound.bpm.toFixed(1), layer: +Sound.layer.toFixed(2), playing: Sound.playing }),
          best: (v) => { Save.data.bestMeters = v; G.bestTarget = v; G.beatBest = false; return v; },
          dpr: () => +dprCap.toFixed(2) } : undefined;
      })(),
      state: () => ({
        mode: G.mode, t: +G.time.toFixed(2), meters: +G.meters.toFixed(1), coins: G.coins,
        gap: +G.gap.toFixed(3), speed: Math.round(G.speed), paused: G.paused,
        player: { lane: G.player.lane, x: Math.round(G.player.x), y: +G.player.y.toFixed(1), pose: G.player.pose, phase: +G.player.phase.toFixed(2), slideT: +G.player.slideT.toFixed(2) },
        ents: G.ents.filter((o) => o.z > -200 && o.z < 3000).map((o) => ({ type: o.type, x: Math.round(o.x), z: Math.round(o.z), y: o.y || 0 })).slice(0, 40)
      })
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
