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
  const CHARS = [
    { id: 'hero', name: 'بتاع العيش', desc: 'نزل يجيب العيش ورجع متأخر', price: 0,
      galabeya: '#3E6FA8', galabeyaDark: '#31588A', skin: '#C98A5B', hair: '#2A211C',
      trouser: '#8FA0B4', accent: '#E8C15A', prop: 'bread' },
    { id: 'corn', name: 'بتاع الذرة', desc: 'سايب عربية الذرة ومجري', price: 40,
      galabeya: '#DCE6EC', galabeyaDark: '#C1D1DA', skin: '#B9793F', hair: '#241C16',
      trouser: '#4C5A63', accent: '#D9A32B', prop: 'corn' },
    { id: 'tuktuk', name: 'سواق التوك توك', desc: 'التوك توك اتسحب، فجرى', price: 120,
      galabeya: '#E8D9A8', galabeyaDark: '#D0BC83', skin: '#A9693A', hair: '#1F1812',
      trouser: '#2F4B4A', accent: '#2F6E68', prop: 'cap' },
    { id: 'kid', name: 'الطفل بتاع الدرس', desc: 'الدرس بدأ وهو لسه في الشارع', price: 250,
      galabeya: '#CFE3F2', galabeyaDark: '#B2CDE1', skin: '#D09468', hair: '#33261C',
      trouser: '#3B4A5A', accent: '#E4633F', prop: 'schoolbag' }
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

    sfxJump() {
      this.resume();
      this.tone({ type: 'square', f0: 240, f1: 520, dur: 0.11, gain: 0.13, cutoff: 2200 });
      this.noise({ dur: 0.07, freq: 900, freq1: 300, filter: 'bandpass', gain: 0.07 });
    },
    sfxLand() {
      this.noise({ dur: 0.09, freq: 420, freq1: 120, filter: 'lowpass', gain: 0.22, decay: 2.2 });
      this.tone({ type: 'sine', f0: 130, f1: 62, dur: 0.10, gain: 0.20, cutoff: 400 });
    },
    sfxSlide() {
      this.noise({ dur: 0.34, freq: 1900, freq1: 320, filter: 'bandpass', gain: 0.13, q: 0.7 });
    },
    sfxCoin(step) {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const p = 1 + (step || 0) * 0.045;   /* a little rise per coin in a run */
      this.tone({ type: 'triangle', f0: 1180 * p, dur: 0.06, gain: 0.15, at: t });
      this.tone({ type: 'triangle', f0: 1760 * p, dur: 0.08, gain: 0.11, at: t + 0.045 });
      this.duckMusic(0.10, 0.08);
    },
    sfxSandwich() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      for (let i = 0; i < 3; i++) {
        this.noise({ dur: 0.05, freq: 820 + i * 260, filter: 'bandpass', gain: 0.18, at: t + i * 0.07, q: 2.4 });
      }
      this.tone({ type: 'sine', f0: 480, f1: 720, dur: 0.2, gain: 0.13, at: t + 0.18 });
      this.duckMusic(0.22, 0.2);
    },
    sfxHit() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'square', f0: 170, f1: 52, dur: 0.24, gain: 0.24, cutoff: 900, at: t });
      this.noise({ dur: 0.19, freq: 800, freq1: 90, filter: 'lowpass', gain: 0.26, at: t, decay: 2 });
      this.duckMusic(0.35, 0.22);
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
      const k = clamp((speed - T.startSpeed) / (T.topSpeed - T.startSpeed), 0, 1);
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

  /* ============================================================ canvas + view */
  const canvas = document.getElementById('game');
  let g = canvas.getContext('2d', { alpha: false });
  let W = 390, H = 844, DPR = 1, GROUND = 675;
  let dprCap = 1.85, perfAcc = 0, perfN = 0;
  let skyGrad = null, sunGrad = null, laneGrad = null, dangerGrad = null;
  let skyCache = null;   /* the sky never changes: paint it once */
  const BG = { far: null, mid: null, near: null };

  const Cam = {
    x: 0, y: 0, zoom: 1,
    shake: 0, shakeX: 0, shakeY: 0,
    bump: 0,          /* landing dip */
    targetZoom: 1,
    reset() { this.x = 0; this.y = 0; this.zoom = 1; this.shake = 0; this.bump = 0; this.targetZoom = 1; },
    kick(power) { this.shake = Math.max(this.shake, power); },
    update(dt, playerY, speed) {
      /* follow a fraction of the jump so the world breathes with him */
      const followY = -playerY * 0.16;
      this.y = lerp(this.y, followY, 1 - Math.pow(0.001, dt));
      this.bump = approach(this.bump, 0, dt * 60);
      const speedK = clamp((speed - T.startSpeed) / (T.topSpeed - T.startSpeed), 0, 1);
      this.targetZoom = 1 + speedK * 0.035;
      this.zoom = lerp(this.zoom, this.targetZoom, 1 - Math.pow(0.02, dt));
      if (this.shake > 0.05) {
        this.shake = Math.max(0, this.shake - dt * 42);
        this.shakeX = rnd(-this.shake, this.shake);
        this.shakeY = rnd(-this.shake, this.shake);
      } else { this.shakeX = 0; this.shakeY = 0; this.shake = 0; }
    },
    /* apply the camera to the context */
    push() {
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(this.zoom, this.zoom);
      g.translate(-W / 2, -H / 2);
      g.translate(this.shakeX, this.shakeY + this.bump);
    },
    pop() { g.restore(); }
  };

  /* the background is soft art, so it is painted at half resolution and
     stretched back up: a quarter of the fill cost, none of the detail lost */
  const BG_S = 0.5;

  function makeLayer(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * BG_S)); c.height = Math.max(1, Math.round(h * BG_S));
    return c;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    W = Math.max(280, Math.round(rect.width || window.innerWidth));
    H = Math.max(420, Math.round(rect.height || window.innerHeight));
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    GROUND = Math.round(H * T.groundAt);

    skyGrad = g.createLinearGradient(0, 0, 0, GROUND);
    skyGrad.addColorStop(0, '#FFD292');
    skyGrad.addColorStop(0.42, '#FFBB72');
    skyGrad.addColorStop(0.78, '#F49A57');
    skyGrad.addColorStop(1, '#E2813F');

    const sx = W * 0.74, sy = H * 0.14;
    sunGrad = g.createRadialGradient(sx, sy, 4, sx, sy, 132);
    sunGrad.addColorStop(0, 'rgba(255,248,214,0.95)');
    sunGrad.addColorStop(0.34, 'rgba(255,228,150,0.34)');
    sunGrad.addColorStop(1, 'rgba(255,206,120,0)');

    laneGrad = g.createLinearGradient(0, GROUND - 160, 0, GROUND + 34);
    laneGrad.addColorStop(0, 'rgba(44,24,12,0)');
    laneGrad.addColorStop(0.5, 'rgba(44,24,12,0.12)');
    laneGrad.addColorStop(1, 'rgba(44,24,12,0.20)');

    dangerGrad = g.createRadialGradient(W / 2, H / 2, H * 0.26, W / 2, H / 2, H * 0.62);
    dangerGrad.addColorStop(0, 'rgba(0,0,0,0)');
    dangerGrad.addColorStop(1, 'rgba(150,30,20,1)');

    buildLayers();
    buildSkyCache();
  }

  function buildSkyCache() {
    const pad = 40;
    const c = makeLayer(W + pad * 2, GROUND + pad * 2);
    const x = c.getContext('2d');
    /* draw in logical units: the canvas is half-res, the coordinates are not */
    x.scale(BG_S, BG_S);
    const grad = x.createLinearGradient(0, 0, 0, GROUND);
    grad.addColorStop(0, '#FFD292');
    grad.addColorStop(0.42, '#FFBB72');
    grad.addColorStop(0.78, '#F49A57');
    grad.addColorStop(1, '#E2813F');
    x.fillStyle = grad;
    x.fillRect(0, 0, W + pad * 2, GROUND + pad * 2);
    const sx = W * 0.74 + pad, sy = H * 0.14 + pad;
    const sg = x.createRadialGradient(sx, sy, 4, sx, sy, 132);
    sg.addColorStop(0, 'rgba(255,248,214,0.95)');
    sg.addColorStop(0.34, 'rgba(255,228,150,0.34)');
    sg.addColorStop(1, 'rgba(255,206,120,0)');
    x.fillStyle = sg;
    x.beginPath(); x.arc(sx, sy, 132, 0, 7); x.fill();
    x.fillStyle = '#FFF4CC';
    x.beginPath(); x.arc(sx, sy, 28, 0, 7); x.fill();
    skyCache = { c, pad };
  }

  /* ============================================================== background
     Three tileable strips, drawn once and blitted. Same art language as v1,
     plus clouds and birds so the sky is not dead.
     ======================================================================== */
  function buildLayers() {
    const farH = Math.round(H * 0.36);
    const midH = Math.round(H * 0.42);
    const nearH = Math.round(H * 0.22);

    /* the far skyline is gone on purpose: fewer things moving beats a
       richer frame that stutters on a weak phone */
    BG.far = null;

    /* ---- mid: apartment blocks ---- */
    {
      const TW = 700, c = makeLayer(TW, midH), x = c.getContext('2d');
      x.scale(BG_S, BG_S);
      const R = mulberry32(29);
      const walls = ['#CE8459', '#BE7050', '#D69467', '#B2664A', '#C98A63', '#C4764F', '#A9603F', '#D79C6B'];
      const shut = ['#2F6E68', '#3E7F8C', '#8C5A3B', '#456B78'];
      let px = 0;
      while (px < TW) {
        const w = 78 + R() * 62;
        const h = midH * (0.60 + R() * 0.38);
        const y0 = midH - h;
        x.fillStyle = walls[(R() * walls.length) | 0];
        x.fillRect(px, y0, w, h);
        x.fillStyle = 'rgba(90,52,36,0.30)';
        x.fillRect(px, y0, w, 5);
        if (R() < 0.5) {
          const dx = px + 12 + R() * (w - 30);
          x.fillStyle = '#9AA6A2';
          x.beginPath(); x.ellipse(dx, y0 - 8, 9, 7, -0.5, 0, 7); x.fill();
          x.fillStyle = '#6E7A76'; x.fillRect(dx - 1, y0 - 5, 2, 7);
        }
        const cols = Math.max(2, Math.floor(w / 26));
        const rows = Math.max(2, Math.floor(h / 34));
        const cw = w / cols, ch = h / rows;
        for (let r = 0; r < rows; r++) {
          for (let cc = 0; cc < cols; cc++) {
            const wx = px + cc * cw + cw * 0.22;
            const wy = y0 + 10 + r * ch;
            const ww = cw * 0.52, wh = ch * 0.52;
            if (wy + wh > midH - 6) continue;
            const open = R();
            x.fillStyle = open < 0.28 ? '#3B2B22' : '#5E4A3C';
            x.fillRect(wx, wy, ww, wh);
            x.fillStyle = shut[(R() * shut.length) | 0];
            x.fillRect(wx - 1.6, wy, 1.8, wh);
            x.fillRect(wx + ww - 0.2, wy, 1.8, wh);
            if (open > 0.72) { x.fillStyle = 'rgba(255,214,150,0.55)'; x.fillRect(wx + 1, wy + 1, ww - 2, wh - 2); }
          }
        }
        if (R() < 0.55) {
          const by = y0 + h * (0.35 + R() * 0.4);
          x.fillStyle = 'rgba(80,46,32,0.35)';
          x.fillRect(px + 4, by, w - 8, 4);
          const clothes = ['#E4633F', '#F2E3C8', '#4F86C6', '#E9C46A', '#8FBF6A'];
          let cx = px + 8;
          while (cx < px + w - 12) {
            const cwid = 7 + R() * 7, chh = 10 + R() * 12;
            x.fillStyle = clothes[(R() * clothes.length) | 0];
            x.globalAlpha = 0.9; x.fillRect(cx, by + 4, cwid, chh); x.globalAlpha = 1;
            cx += cwid + 4 + R() * 6;
          }
        }
        if (R() < 0.4) {
          const ax = px + w * 0.6, ay = y0 + h * 0.15;
          x.fillStyle = '#D9D2C4'; x.fillRect(ax, ay, 15, 11);
          x.fillStyle = '#9AA09C'; x.fillRect(ax + 2, ay + 2, 11, 7);
        }
        /* a balcony slab with a railing, on some of them */
        if (R() < 0.38) {
          const by = y0 + h * (0.30 + R() * 0.42);
          x.fillStyle = 'rgba(88,52,36,0.55)';
          x.fillRect(px + 3, by, w - 6, 3);
          x.fillStyle = 'rgba(70,44,32,0.40)';
          for (let bx = px + 6; bx < px + w - 6; bx += 5) x.fillRect(bx, by - 7, 1.6, 7);
          x.fillRect(px + 3, by - 8, w - 6, 1.6);
        }
        /* a water tank on the roof, now and then */
        if (R() < 0.30) {
          const tx = px + w * (0.2 + R() * 0.5), ty = y0 - 12;
          x.fillStyle = '#8E9A9E'; x.fillRect(tx, ty, 13, 12);
          x.fillStyle = '#6E7A7E'; x.fillRect(tx, ty, 13, 3);
          x.fillStyle = '#7A8688'; x.fillRect(tx + 5, ty + 12, 3, 4);
        }
        px += w + 5 + R() * 12;
      }
      BG.mid = { c, TW, h: midH };
    }

    /* ---- near: shopfronts ---- */
    {
      const TW = 640, c = makeLayer(TW, nearH), x = c.getContext('2d');
      x.scale(BG_S, BG_S);
      const R = mulberry32(53);
      let px = 0;
      while (px < TW) {
        const w = 96 + R() * 70;
        const h = nearH * (0.58 + R() * 0.3);
        const y0 = nearH - h;
        x.fillStyle = ['#8E5238', '#7C4530', '#9A5C3E', '#6E3E2C'][(R() * 4) | 0];
        x.fillRect(px, y0, w, h);
        x.fillStyle = '#33241C';
        x.fillRect(px + w * 0.12, y0 + h * 0.42, w * 0.5, h * 0.58);
        x.fillStyle = 'rgba(255,214,150,0.35)';
        x.fillRect(px + w * 0.16, y0 + h * 0.48, w * 0.42, h * 0.34);
        const ay = y0 + h * 0.30;
        const stripes = Math.max(3, Math.floor(w / 16));
        for (let i = 0; i < stripes; i++) {
          x.fillStyle = i % 2 ? '#EFE3CC' : (R() < 0.5 ? '#C0503A' : '#2F6E68');
          x.fillRect(px + (i * w) / stripes, ay, w / stripes + 0.6, 13);
        }
        x.fillStyle = 'rgba(60,30,20,0.35)';
        x.fillRect(px, ay + 13, w, 3);
        x.strokeStyle = 'rgba(255,240,210,0.55)';
        x.lineWidth = 2; x.lineCap = 'round';
        const sx2 = px + w * 0.62;
        for (let i = 0; i < 3; i++) {
          x.beginPath();
          x.moveTo(sx2, y0 + 12 + i * 6);
          x.lineTo(sx2 + 12 + (i % 2) * 5, y0 + 12 + i * 6);
          x.stroke();
        }
        px += w + 6 + R() * 14;
      }
      for (let k = 0; k < 3; k++) {
        const tx = 40 + R() * (TW - 80);
        x.fillStyle = '#6B4A32';
        x.fillRect(tx, nearH * 0.28, 7, nearH * 0.72);
        x.strokeStyle = '#3E7A4A'; x.lineWidth = 5; x.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.42;
          x.beginPath();
          x.moveTo(tx + 3, nearH * 0.30);
          x.quadraticCurveTo(
            tx + 3 + Math.cos(a) * 20, nearH * 0.30 + Math.sin(a) * 20,
            tx + 3 + Math.cos(a) * 34, nearH * 0.30 + Math.sin(a) * 30 + 6
          );
          x.stroke();
        }
      }
      BG.near = { c, TW, h: nearH };
    }
  }

  function blitLayer(layer, scroll, parallax, baseY, alpha) {
    if (!layer) return;
    const TW = layer.TW;
    let ox = -((scroll * parallax) % TW);
    if (ox > 0) ox -= TW;
    if (alpha != null) g.globalAlpha = alpha;
    for (let x = ox; x < W; x += TW) {
      g.drawImage(layer.c, Math.round(x), Math.round(baseY - layer.h), TW, layer.h);
    }
    if (alpha != null) g.globalAlpha = 1;
  }

  /* clouds drift on their own, birds cross now and then */
  const Sky = {
    clouds: [], birds: [],
    init() {
      this.clouds = [];
      for (let i = 0; i < 4; i++) {
        this.clouds.push({ x: rnd(0, W), y: rnd(H * 0.06, H * 0.26), s: rnd(0.6, 1.2), v: rnd(3, 8) });
      }
      this.birds = [];
    },
    update(dt, speed) {
      for (const c of this.clouds) {
        c.x -= (c.v + speed * 0.012) * dt;
        if (c.x < -90) { c.x = W + rnd(20, 120); c.y = rnd(H * 0.06, H * 0.26); }
      }
      if (Math.random() < 0.06) this.birds.push({ x: W + 20, y: rnd(H * 0.08, H * 0.3), v: rnd(28, 46), ph: rnd(0, 6) });
      for (let i = this.birds.length - 1; i >= 0; i--) {
        const b = this.birds[i];
        b.x -= (b.v + speed * 0.05) * dt;
        b.ph += dt * 9;
        if (b.x < -30) this.birds.splice(i, 1);
      }
    },
    draw() {
      for (const c of this.clouds) {
        g.fillStyle = 'rgba(255,244,222,0.42)';
        const s = c.s;
        g.beginPath();
        g.ellipse(c.x, c.y, 34 * s, 13 * s, 0, 0, 7);
        g.ellipse(c.x + 22 * s, c.y + 3 * s, 24 * s, 10 * s, 0, 0, 7);
        g.ellipse(c.x - 20 * s, c.y + 4 * s, 20 * s, 9 * s, 0, 0, 7);
        g.fill();
      }
      g.strokeStyle = 'rgba(70,44,30,0.42)';
      g.lineWidth = 2;
      for (const b of this.birds) {
        const w = Math.sin(b.ph) * 4;
        g.beginPath();
        g.moveTo(b.x - 6, b.y + w);
        g.quadraticCurveTo(b.x - 2, b.y - 3, b.x, b.y);
        g.quadraticCurveTo(b.x + 2, b.y - 3, b.x + 6, b.y + w);
        g.stroke();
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

  /* ============================================================== obstacles */
  const OBS = {
    tuktuk:  { w: 62, top: 44, low: 0, need: 'jump' },
    cart:    { w: 56, top: 36, low: 0, need: 'jump' },
    vendor:  { w: 42, top: 46, low: 0, need: 'jump' },
    pothole: { w: 58, top: 8,  low: 0, need: 'jump' },
    laundry: { w: 88, top: 96, low: 42, need: 'slide' },
    awning:  { w: 80, top: 94, low: 40, need: 'slide' }
  };

  function drawTuctuk(w, h, t) {
    const bw = w * 0.94, left = -bw / 2, right = bw / 2;
    const roofY = -h + 4, floorY = -12;
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(0, 2, bw * 0.48, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#241C16';
    g.beginPath(); g.arc(left + 15, -8, 8, 0, 7); g.fill();
    g.beginPath(); g.arc(right - 17, -8, 8, 0, 7); g.fill();
    g.fillStyle = '#6E6259';
    g.beginPath(); g.arc(left + 15, -8, 2.8, 0, 7); g.fill();
    g.beginPath(); g.arc(right - 17, -8, 2.8, 0, 7); g.fill();
    g.fillStyle = '#3F9E52';
    g.beginPath();
    g.moveTo(left + 2, floorY);
    g.lineTo(right - 6, floorY);
    g.quadraticCurveTo(right + 2, floorY - 2, right + 1, floorY - 14);
    g.lineTo(right - 5, roofY + 10);
    g.lineTo(left + 4, roofY + 10);
    g.quadraticCurveTo(left - 1, floorY - 20, left + 2, floorY);
    g.closePath(); g.fill();
    g.fillStyle = '#C0503A';
    g.beginPath();
    g.moveTo(left - 1, roofY + 12);
    g.lineTo(right - 2, roofY + 12);
    g.lineTo(right - 8, roofY);
    g.lineTo(left + 7, roofY);
    g.closePath(); g.fill();
    g.fillStyle = '#2A3A2E';
    g.beginPath();
    g.moveTo(left + 8, roofY + 15);
    g.lineTo(right - 8, roofY + 15);
    g.lineTo(right - 10, floorY - 4);
    g.lineTo(left + 9, floorY - 4);
    g.closePath(); g.fill();
    g.fillStyle = '#B9793F';
    g.beginPath(); g.arc(right - 20, roofY + 22, 5.2, 0, 7); g.fill();
    g.fillStyle = '#F2E3C8';
    g.beginPath(); g.arc(right - 20, roofY + 23, 5.4, Math.PI * 1.02, Math.PI * 2.05); g.fill();
    g.fillStyle = '#E4EAF0';
    g.beginPath();
    g.moveTo(right - 29, floorY - 5);
    g.lineTo(right - 11, floorY - 5);
    g.lineTo(right - 13, roofY + 27);
    g.lineTo(right - 27, roofY + 27);
    g.closePath(); g.fill();
    g.fillStyle = '#F2E3C8';
    g.fillRect(left + 2, floorY - 9, bw - 8, 3.4);
    g.fillStyle = '#E9C46A';
    g.beginPath(); g.arc(left + 13, floorY - 18, 3.2, 0, 7); g.fill();
    g.strokeStyle = '#4A4038'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(right - 4, roofY + 16); g.lineTo(right + 6, roofY + 12); g.stroke();
    const p = (t * 2) % 1;
    g.fillStyle = 'rgba(210,200,190,' + (0.30 * (1 - p)).toFixed(3) + ')';
    g.beginPath(); g.arc(left - 4 - p * 12, floorY - 6 - p * 5, 3 + p * 4, 0, 7); g.fill();
  }

  function drawCart(w, h) {
    const bw = w * 0.9, bx = -bw / 2;
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(0, 2, bw * 0.5, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#3A2A20';
    g.beginPath(); g.arc(bx + bw * 0.22, -7, 7, 0, 7); g.fill();
    g.beginPath(); g.arc(bx + bw * 0.78, -7, 7, 0, 7); g.fill();
    g.fillStyle = '#B08A5E';
    g.beginPath(); g.arc(bx + bw * 0.22, -7, 2.6, 0, 7); g.fill();
    g.beginPath(); g.arc(bx + bw * 0.78, -7, 2.6, 0, 7); g.fill();
    g.fillStyle = '#9A6B3E';
    g.fillRect(bx, -30, bw, 16);
    g.fillStyle = '#7E5530';
    for (let i = 1; i < 4; i++) g.fillRect(bx + (i * bw) / 4, -30, 2, 16);
    g.fillStyle = '#5A5F63';
    g.beginPath(); g.ellipse(0, -32, bw * 0.30, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#3E4245';
    g.fillRect(-bw * 0.30, -40, bw * 0.60, 9);
    g.fillStyle = '#D9A32B';
    g.beginPath(); g.ellipse(0, -40, bw * 0.30, 4, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.32)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(-4, -46); g.quadraticCurveTo(-8, -54, -2, -60); g.stroke();
  }

  function drawVendor(w, h, t) {
    const bob = Math.sin(t * 3) * 1.2;
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(0, 2, w * 0.35, 5, 0, 0, 7); g.fill();
    g.fillStyle = '#8A6344';
    g.fillRect(-12, -30, 3, 30);
    g.fillRect(9, -30, 3, 30);
    g.fillStyle = '#B08A5E';
    g.beginPath(); g.ellipse(0, -32, 20, 6, 0, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#E9C46A';
      g.beginPath(); g.ellipse(-10 + i * 10, -35, 4, 7, 0.2, 0, 7); g.fill();
    }
    g.fillStyle = '#DDE3EA';
    g.beginPath();
    g.moveTo(2, -26 + bob);
    g.quadraticCurveTo(20, -20 + bob, 22, -2);
    g.lineTo(6, -2);
    g.closePath(); g.fill();
    g.fillStyle = '#B9793F';
    g.beginPath(); g.arc(8, -34 + bob, 8, 0, 7); g.fill();
    g.fillStyle = '#F7F2E4';
    g.beginPath(); g.arc(8, -36 + bob, 8.2, Math.PI * 1.02, Math.PI * 2.04); g.fill();
    g.fillStyle = '#241A14';
    g.beginPath(); g.arc(11, -33 + bob, 1.3, 0, 7); g.fill();
    g.strokeStyle = '#B9793F'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(18, -22 + bob);
    g.lineTo(26, -30 + bob + Math.sin(t * 8) * 3);
    g.stroke();
  }

  function drawPothole(w) {
    g.fillStyle = 'rgba(30,24,20,0.92)';
    g.beginPath(); g.ellipse(0, 2, w * 0.5, 8, 0, 0, 7); g.fill();
    g.fillStyle = '#2A2320';
    g.beginPath(); g.ellipse(0, 1, w * 0.44, 6.4, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(150,130,110,0.55)';
    g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(0, 1, w * 0.48, 7.4, 0, Math.PI * 0.1, Math.PI * 0.95); g.stroke();
    g.fillStyle = 'rgba(120,170,180,0.35)';
    g.beginPath(); g.ellipse(-4, 3, w * 0.22, 2.6, 0, 0, 7); g.fill();
  }

  function drawLaundry(w, t) {
    const top = -96, low = -44;
    g.fillStyle = '#7E5530';
    g.fillRect(-w / 2 - 4, top, 5, -top);
    g.fillRect(w / 2 - 1, top, 5, -top);
    g.strokeStyle = '#5B4A3D'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-w / 2 - 2, top + 3);
    g.quadraticCurveTo(0, top + 10, w / 2 + 2, top + 3);
    g.stroke();
    const cols = ['#E4633F', '#F2E3C8', '#4F86C6', '#E9C46A', '#8FBF6A', '#B96BA6'];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + 8 + (i * (w - 16)) / n;
      const cw = (w - 16) / n - 4;
      const sway = Math.sin(t * 2 + i) * 2;
      const chh = low - top - 12 + (i % 2) * 6;
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.moveTo(cx + sway, top + 8);
      g.lineTo(cx + cw + sway, top + 8);
      g.lineTo(cx + cw + sway - 1, top + 8 + chh);
      g.quadraticCurveTo(cx + cw / 2 + sway, top + 8 + chh + 4, cx + sway + 1, top + 8 + chh);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,240,200,0.10)';
    g.fillRect(-w / 2, low, w, -low);
  }

  function drawAwning(w, t) {
    const top = -94, low = -40;
    g.fillStyle = '#6E4B33';
    g.fillRect(-w / 2 + 3, low, 4, -low);
    g.fillRect(w / 2 - 7, low, 4, -low);
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? '#EFE3CC' : '#C0503A';
      g.fillRect(-w / 2 + (i * w) / stripes, top, w / stripes + 0.5, 14);
    }
    g.fillStyle = '#A63A2B';
    for (let i = 0; i < stripes; i++) {
      g.beginPath();
      g.arc(-w / 2 + (i * w) / stripes + w / stripes / 2, top + 14, w / stripes / 2, 0, Math.PI);
      g.fill();
    }
    for (let i = 0; i < 3; i++) {
      const gx = -w / 2 + 14 + i * (w - 24) / 3;
      g.fillStyle = ['#E9C46A', '#8FBF6A', '#E4633F'][i % 3];
      g.beginPath();
      g.ellipse(gx, low - 8 + Math.sin(t * 3 + i) * 1.5, 5, 8, 0, 0, 7);
      g.fill();
    }
  }

  function drawObstacle(o) {
    const d = OBS[o.type];
    g.save();
    g.translate(o.x, GROUND);
    g.scale(K, K);
    switch (o.type) {
      case 'tuktuk': drawTuctuk(d.w, d.top, o.t); break;
      case 'cart': drawCart(d.w, d.top); break;
      case 'vendor': drawVendor(d.w, d.top, o.t); break;
      case 'pothole': drawPothole(d.w); break;
      case 'laundry': drawLaundry(d.w, o.t); break;
      case 'awning': drawAwning(d.w, o.t); break;
    }
    g.restore();
  }

  /* ================================================================ pickups */
  function drawCoin(x, y, t, phase) {
    const w = 13 * Math.abs(Math.cos(t * 3.4 + phase)) + 4;
    g.save();
    g.translate(x, y);
    g.scale(K, K);
    g.fillStyle = 'rgba(245,197,66,0.16)';
    g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill();
    g.fillStyle = '#C98A14';
    g.beginPath(); g.ellipse(0, 0, w / 2 + 1.2, 7.4, 0, 0, 7); g.fill();
    g.fillStyle = '#F5C542';
    g.beginPath(); g.ellipse(0, -0.6, w / 2, 6.6, 0, 0, 7); g.fill();
    if (w > 8) {
      g.strokeStyle = '#FFE9A3'; g.lineWidth = 1.3;
      g.beginPath(); g.ellipse(0, -0.6, w / 2 - 2.4, 4.2, 0, 0, 7); g.stroke();
    }
    g.restore();
  }

  function drawSandwich(x, y, t) {
    g.save();
    g.translate(x, y + Math.sin(t * 2.2) * 3);
    g.scale(K, K);
    g.rotate(Math.sin(t * 1.6) * 0.10);
    g.fillStyle = 'rgba(143,191,106,0.22)';
    g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    g.fillStyle = '#E9C46A';
    g.beginPath();
    g.moveTo(-13, 4);
    g.quadraticCurveTo(-13, -10, 0, -11);
    g.quadraticCurveTo(13, -10, 13, 4);
    g.quadraticCurveTo(0, 9, -13, 4);
    g.closePath(); g.fill();
    g.fillStyle = '#6B8E23';
    g.beginPath(); g.ellipse(-4, -1, 5.4, 4.2, 0.2, 0, 7); g.fill();
    g.fillStyle = '#8FBF6A';
    g.beginPath(); g.ellipse(4, -2, 4.6, 3.6, -0.2, 0, 7); g.fill();
    g.fillStyle = '#C0392B';
    g.beginPath(); g.arc(0, 2, 2, 0, 7); g.fill();
    g.strokeStyle = '#F2E3C8'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-9, 1); g.quadraticCurveTo(-3, 4, 3, 1); g.quadraticCurveTo(8, -1, 11, 2);
    g.stroke();
    g.restore();
  }

  /* ================================================================ particles */
  function puff(x, y, n, color, spread, life, up) {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rnd(-4, 4), y: y + rnd(-3, 3),
        vx: rnd(-spread, spread) - 20, vy: rnd(-spread * (up == null ? 1.4 : up), -4),
        r: rnd(2.2, 5.0), life: life || rnd(0.26, 0.5), age: 0,
        color: color || 'rgba(232,216,180,1)', grav: 240
      });
    }
  }
  function ring(x, y, color, count, speed) {
    for (let i = 0; i < (count || 8); i++) {
      const a = (i / (count || 8)) * 6.283 + rnd(-0.2, 0.2);
      G.parts.push({
        x, y, vx: Math.cos(a) * (speed || 90), vy: Math.sin(a) * (speed || 90) * 0.4 - 12,
        r: rnd(2, 4), life: 0.34, age: 0, color: color || 'rgba(240,222,190,1)', grav: 120
      });
    }
  }
  function sparkle(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), sp = rnd(50, 170);
      G.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, r: rnd(1.4, 3), life: rnd(0.24, 0.46), age: 0, color: 'rgba(255,220,120,1)', grav: 60 });
    }
  }
  function floatText(x, y, text, color, size) {
    G.floats.push({ x, y, text, color: color || '#FFE9A3', size: size || 17, life: 0.85, age: 0 });
  }

  function updateParticles(dt) {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.age += dt;
      if (p.age >= p.life) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.grav == null ? 240 : p.grav) * dt;
      p.vx *= 0.965;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i];
      f.age += dt;
      if (f.age >= f.life) { G.floats.splice(i, 1); continue; }
      f.y -= 40 * dt;
    }
  }

  function drawParticles() {
    for (const p of G.parts) {
      const k = 1 - p.age / p.life;
      g.globalAlpha = k * 0.85;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.r * (0.5 + k * 0.8), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawFloats() {
    for (const f of G.floats) {
      const k = 1 - f.age / f.life;
      g.globalAlpha = clamp(k * 1.7, 0, 1);
      g.font = '700 ' + f.size + 'px "Noto Naskh Arabic","Noto Sans Arabic",Tahoma,sans-serif';
      g.direction = /^[+\-0-9]/.test(f.text) ? 'ltr' : 'rtl';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(40,26,16,0.35)';
      g.fillText(f.text, f.x + 1.2, f.y + 1.6);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
    g.textAlign = 'start';
    g.direction = 'ltr';
  }

  /* ==================================================================== state */
  const G = {
    mode: 'start',        /* start | intro | run | catch | over | chars */
    time: 0, speed: 0, dist: 0, meters: 0, coins: 0, gap: 1,
    scroll: 0, flash: 0, hitStop: 0, slowMo: 1,
    obstacles: [], pickups: [], parts: [], floats: [],
    spawnTimer: 0, sandwichTimer: 0, lastOverhead: false, lastType: '', obsSeq: 0,
    catchT: 0, paused: false, trickCd: 0, seen: {}, hint: '', hintT: 0, newBest: false,
    introT: 0, shoutT: 3, runCoins: 0,
    player: {
      y: 0, vy: 0, grounded: true, coyote: 0, state: 'run', stateT: 0,
      sliding: 0, slideCd: 0, phase: 0, sx: 1, sy: 1, stumbleT: 0, invuln: 0,
      airT: 0, crouchT: 0, pendingSlide: false, tricks: 0, spin: 0, spinT: 0, duck: 0
    },
    chasers: [
      { kind: 0, mood: 'run', moodT: 0 },
      { kind: 2, mood: 'run', moodT: 0 },
      { kind: 1, mood: 'run', moodT: 0 }
    ]
  };

  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------- hints */
  let hintEl = null, hintGestureEl = null, hintTextEl = null;
  function showHint(text, secs, kind) {
    if (!hintEl) { hintEl = $('hint'); hintGestureEl = $('hint-gesture'); hintTextEl = $('hint-text'); }
    if (!hintEl) return;
    G.hint = text; G.hintT = secs || 2.0;
    if (hintGestureEl) {
      if (kind === 'tap' || kind === 'double') {
        hintGestureEl.className = 'gesture ' + kind;
        hintGestureEl.innerHTML = kind === 'double' ? '<i></i><i></i>' : '<i></i>';
      } else { hintGestureEl.className = 'gesture'; hintGestureEl.innerHTML = ''; }
    }
    if (hintTextEl) hintTextEl.textContent = text;
    hintEl.classList.add('show');
  }
  function tickHint(dt) {
    if (G.hintT > 0) {
      G.hintT -= dt;
      if (G.hintT <= 0 && hintEl) hintEl.classList.remove('show');
    }
  }

  /* =============================================================== run control */
  function startRun() {
    G.mode = 'intro';
    G.introT = 0;
    G.time = 0; G.dist = 0; G.meters = 0; G.coins = 0; G.gap = 1;
    G.obstacles.length = 0; G.pickups.length = 0; G.parts.length = 0; G.floats.length = 0;
    G.speed = 0; G.spawnTimer = 1.15; G.sandwichTimer = rnd(T.sandwichEvery[0], T.sandwichEvery[1]);
    G.lastOverhead = false; G.lastType = ''; G.catchT = 0; G.flash = 0;
    G.hitStop = 0; G.slowMo = 1; G.paused = false; G.seen = {}; G.newBest = false;
    G.shoutT = 2.2; G.runCoins = 0; G.prevBestMeters = Save.data.bestMeters || 0;
    const p = G.player;
    p.y = 0; p.vy = 0; p.grounded = true; p.coyote = 0; p.state = 'crouch'; p.stateT = 0;
    p.sliding = 0; p.slideCd = 0; p.phase = 0; p.sx = 1.08; p.sy = 0.86;
    p.stumbleT = 0; p.invuln = 0; p.airT = 0; p.crouchT = 0.18; p.pendingSlide = false; p.duck = 0;
    p.tricks = 0; p.spin = 0; p.spinT = 0;
    for (const c of G.chasers) { c.mood = 'run'; c.moodT = 0; }
    Cam.reset();
    Input.pending = null;
    hideAllScreens();
    $('hud').classList.remove('hidden');
    updateHud(true);
    Sound.resume();
    Sound.startAmbience();
    Sound.startMusic();
  }

  function beginRun() {
    G.mode = 'run';
    G.speed = T.startSpeed * 0.55;
    showHint('دوس تنط', 1.5, 'tap');
  }

  function caught() {
    if (G.mode !== 'run' && G.mode !== 'intro') return;
    G.mode = 'catch';
    G.catchT = 0;
    G.slowMo = T.slowMoOnCatch;
    Cam.kick(12);
    Cam.targetZoom = 1.10;
    G.flash = 0.5;
    Sound.stopMusic();
    Sound.sfxCaught();
    buzz([40, 60, 90]);
    G.player.sliding = 0;
    G.player.state = 'stumble';
  }

  function endRun() {
    G.mode = 'over';
    const d = Save.data;
    d.coins += G.coins;
    d.runs = (d.runs || 0) + 1;
    const meters = Math.round(G.meters);
    if (G.coins > (d.best || 0)) { d.best = G.coins; G.newBest = true; }
    if (meters > (d.bestMeters || 0)) d.bestMeters = meters;
    Save.save();
    showGameOver();
  }

  /* ============================================================== the director */
  function difficulty() { return clamp(G.time / 55, 0, 1); }

  /* spacing is measured in street pixels, not seconds, so the rhythm of taps
     stays human while the world speeds up underneath it */
  function spawnSpacing() {
    const px = lerp(310, 262, difficulty());
    return (px * rnd(0.96, 1.10)) / Math.max(120, G.speed);
  }

  function pickType() {
    const p = difficulty();
    const bag = ['pothole', 'pothole', 'cart', 'cart', 'tuktuk', 'tuktuk', 'vendor'];
    if (!G.lastOverhead) { bag.push('laundry', 'laundry'); if (p > 0.2) bag.push('awning', 'awning'); }
    let t = pick(bag), guard = 0;
    while (t === G.lastType && guard++ < 4) t = pick(bag);
    return t;
  }

  function spawnObstacle() {
    const type = pickType();
    const d = OBS[type];
    const x = W + (d.w * K) / 2 + 18;
    G.obstacles.push({ id: ++G.obsSeq, type, x, w: d.w, top: d.top, low: d.low, t: 0, hit: false });
    G.lastType = type;
    G.lastOverhead = d.low > 0;

    if (!G.seen[type]) {
      G.seen[type] = 1;
      if (d.need === 'slide') { /* he ducks on his own: nothing to teach */ }
      else if (type === 'pothole') showHint('نط على الحفرة', 1.8, 'tap');
      else showHint('دوس تنط', 1.4, 'tap');
    }

    if (Math.random() < 0.75) {
      if (d.need === 'jump') {
        const n = rndi(3, 5);
        const arcH = d.top * K + 54;
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1);
          G.pickups.push({
            type: 'coin', x: x + (k - 0.5) * (d.w * K + 60),
            y: GROUND - (arcH * Math.sin(Math.PI * (0.16 + k * 0.68)) + 22),
            t: 0, ph: rnd(0, 6.28), got: false
          });
        }
      } else if (Math.random() < 0.55) {
        const n = rndi(3, 4);
        for (let i = 0; i < n; i++) {
          G.pickups.push({ type: 'coin', x: x + 62 + i * 34, y: GROUND - 30, t: 0, ph: rnd(0, 6.28), got: false });
        }
      }
    }
  }

  function spawnSandwich() {
    G.pickups.push({ type: 'sandwich', x: W + 44, y: GROUND - rnd(34, 70), t: 0, ph: rnd(0, 6.28), got: false });
  }

  /* ================================================================ the player */
  function setPlayerState(s, dur) {
    const p = G.player;
    p.state = s;
    p.stateT = dur || 0;
  }

  function startJump() {
    const p = G.player;
    if (!p.grounded && p.coyote <= 0) return;
    p.grounded = false;
    p.coyote = 0;
    p.vy = T.jumpV;
    p.airT = 0;
    p.sliding = 0;
    p.slideCd = 0;
    setPlayerState('rise');
    p.sx = 0.92; p.sy = 1.12;
    Sound.sfxJump();
    buzz(8);
    puff(T.runnerX - 6, GROUND - 2, 4, 'rgba(236,220,186,1)', 50);
  }

  function startSlide(forced) {
    const p = G.player;
    if (p.sliding > 0 || p.slideCd > 0) return;
    if (!p.grounded && p.coyote <= 0) {
      if (forced || p.airT < 0.17) { p.vy = -1500; p.pendingSlide = true; Sound.sfxSlide(); }
      else { doTrick(); }
      return;
    }
    p.sliding = T.slideTime;
    p.slideCd = T.slideTime + T.slideCooldown;
    p.crouchT = 0;
    setPlayerState('slide');
    p.sx = 1.08; p.sy = 0.94;
    Sound.sfxSlide();
    buzz(6);
    puff(T.runnerX - 16, GROUND - 3, 5, 'rgba(236,220,186,1)', 62, 0.4);
  }

  function doTrick() {
    const p = G.player;
    if (p.grounded || G.trickCd > 0) return;
    p.spinT = 0.42;
    p.tricks++;
    G.trickCd = 0.6;
    Sound.sfxWhoosh();
    puff(T.runnerX, GROUND - p.y - 20, 4, 'rgba(255,236,200,1)', 70, 0.35);
  }

  function land(hard) {
    const p = G.player;
    p.y = 0; p.vy = 0; p.grounded = true; p.airT = 0;
    setPlayerState('land', 0.11);
    p.sx = 1.16; p.sy = 0.82;
    Cam.bump = hard ? 4.2 : 2.6;
    Cam.kick(hard ? 2.6 : 1.4);
    ring(T.runnerX - 2, GROUND - 2, 'rgba(240,224,192,1)', 7, 70);
    Sound.sfxLand();
    if (p.pendingSlide) { p.pendingSlide = false; p.slideCd = 0; startSlide(true); }
  }

  /* one fixed simulation step */
  function stepPlayer(dt) {
    const p = G.player;

    /* ---- intent: one press, one meaning ---- */
    if (p.slideCd > 0) p.slideCd -= dt;
    const intent = Input.peek();
    if (intent) {
      if (intent.kind === 'slide' && p.sliding <= 0 && p.slideCd <= 0) {
        Input.take();
        p.crouchT = 0;              /* a slide cancels a pending leap */
        startSlide(false);
      } else if (intent.kind === 'jump' && (p.grounded || p.coyote > 0)) {
        Input.take();
        if (p.sliding > 0) p.sliding = 0;
        p.crouchT = T.anticipate;
        setPlayerState('crouch');
        p.sx = 1.10; p.sy = 0.84;
      }
    }

    if (p.crouchT > 0) {
      p.crouchT -= dt;
      if (p.crouchT <= 0) startJump();
    }

    /* ---- vertical ---- */
    if (!p.grounded) {
      const rising = p.vy > 0;
      let gNow = rising ? T.gUp : T.gDown;
      if (rising && Input.jumpHeld) gNow *= (1 - T.holdGain);
      p.vy -= gNow * dt;
      p.y += p.vy * dt;
      p.airT += dt;
      if (p.y <= 0) land(p.vy < -520);
      else if (rising && p.vy <= 0) setPlayerState('fall');
    } else {
      p.coyote = T.coyote;
    }

    /* ---- the street ducks him ----
       laundry and awnings are passed by ducking, and he does it himself:
       the only input in the game stays a tap to jump */
    p.duck = 0;
    for (let i = 0; i < G.obstacles.length; i++) {
      const o = G.obstacles[i];
      if (o.low > 0 && !o.hit) {
        const half = (o.w * K * 0.44) / 2 + 20;
        if (o.x + half > T.runnerX - 24 && o.x - half < T.runnerX + 22) { p.duck = 1; break; }
      }
    }

    /* ---- slide timer ---- */
    if (p.sliding > 0) {
      p.sliding -= dt;
      if (p.sliding <= 0) { p.sliding = 0; setPlayerState('run'); }
      if (Math.random() < 0.5) puff(T.runnerX - 14, GROUND - 2, 1, 'rgba(236,220,186,0.9)', 18, 0.26);
    }

    /* ---- state timers ---- */
    if (p.stateT > 0) {
      p.stateT -= dt;
      if (p.stateT <= 0 && (p.state === 'land' || p.state === 'stumble')) setPlayerState('run');
    }
    if (p.stumbleT > 0) p.stumbleT -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (G.trickCd > 0) G.trickCd -= dt;
    if (p.spinT > 0) {
      p.spinT -= dt;
      p.spin = (1 - p.spinT / 0.42) * Math.PI * 2;
      if (p.spinT <= 0) p.spin = 0;
    }

    /* ---- squash and stretch settles back ---- */
    const targetSx = p.sliding > 0 ? 1.06 : 1, targetSy = p.sliding > 0 ? 0.94 : 1;
    const k = 1 - Math.pow(0.0005, dt);
    p.sx = lerp(p.sx, targetSx, k);
    p.sy = lerp(p.sy, targetSy, k);

    /* ---- run cycle tied to effort, not distance ---- */
    if (p.grounded && p.sliding <= 0) {
      p.phase += dt * (G.speed / 26);
    }
  }

  function onHit(o) {
    const p = G.player;
    if (p.invuln > 0) return;
    p.invuln = 0.9;
    p.stumbleT = T.stumbleTime;
    G.gap -= T.gapOnHit;
    G.hitStop = T.hitStop;
    G.flash = 0.42;
    Cam.kick(9);
    setPlayerState('stumble', 0.42);
    Sound.sfxHit();
    Sound.sfxStumbleVoice();
    buzz(28);
    ring(o.x, GROUND - 24, 'rgba(255,236,200,1)', 10, 120);
    floatText(T.runnerX + 8, GROUND - 92, 'آه!', '#FF9B7A', 20);
    /* the nearest chaser lunges at the sight of it */
    G.chasers[0].mood = 'lunge';
    G.chasers[0].moodT = 0.85;
    /* kept for tuning: what was he doing when it hit */
    G.hitLog = G.hitLog || [];
    G.hitLog.push({ type: o.type, y: Math.round(p.y), st: p.state, g: p.grounded, vy: Math.round(p.vy), sl: p.sliding > 0, t: +G.time.toFixed(2) });
    if (G.hitLog.length > 24) G.hitLog.shift();
    if (G.gap <= 0) caught();
  }

  /* ================================================================ the chase */
  function chaserLayout() {
    const back = clamp(1 - G.gap, 0, 1);
    return [
      { i: 0, x: 6 + back * 88, lift: 0, s: 0.88 + back * 0.04, dim: 1 },
      { i: 1, x: -34 + back * 84, lift: 21, s: 0.72 + back * 0.03, dim: 0.98 },
      { i: 2, x: -70 + back * 84, lift: 42, s: 0.76 + back * 0.03, dim: 0.95 }
    ];
  }

  function tickChasers(dt) {
    for (const c of G.chasers) {
      if (c.moodT > 0) {
        c.moodT -= dt;
        if (c.moodT <= 0) c.mood = 'run';
      }
    }
    /* somebody shouts now and then, so they are not furniture */
    G.shoutT -= dt;
    if (G.shoutT <= 0 && G.mode === 'run') {
      G.shoutT = rnd(3.4, 7.0);
      const c = pick(G.chasers);
      if (c.mood === 'run') { c.mood = 'shout'; c.moodT = 1.0; }
    }
  }

  function drawChasers() {
    const list = chaserLayout();
    const phase = G.dist * 0.055;
    for (let n = list.length - 1; n >= 0; n--) {
      const L = list[n];
      const c = G.chasers[L.i];
      let x = L.x;
      if (c.mood === 'lunge') x += 9;
      if (c.mood === 'eat') x -= 16;
      if (x < -95) continue;
      const feet = GROUND - L.lift;
      g.fillStyle = 'rgba(50,30,18,0.16)';
      g.beginPath();
      g.ellipse(x, feet + 2, 20 * L.s * K, 4.6 * L.s * K, 0, 0, 7);
      g.fill();
      drawChaser(c.kind, x, feet, L.s * K, phase + n * 1.1, G.time, L.dim, c.mood);
    }
  }

  /* ================================================================== update */
  function updateRun(dt) {
    const p = G.player;
    G.time += dt;

    const slow = p.stumbleT > 0 ? T.stumbleSlow : 1;
    const base = lerp(T.startSpeed, T.topSpeed, clamp(G.time / T.rampSeconds, 0, 1));
    G.speed = base * slow;
    G.dist += G.speed * dt;
    G.meters = G.dist / 34;
    G.scroll += G.speed * dt;
    Sound.setSpeed(base);

    G.gap -= (T.gapA + T.gapB * G.time) * dt;

    stepPlayer(dt);
    tickChasers(dt);

    if (p.grounded && Math.random() < 0.22) {
      puff(T.runnerX - 12, GROUND - 1, 1, 'rgba(236,220,186,0.8)', 16, 0.26);
    }

    /* spawns: the street stays clear until he is up to speed, so the very
       first jump is never a coin toss */
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) { spawnObstacle(); G.spawnTimer = spawnSpacing(); }
    G.sandwichTimer -= dt;
    if (G.sandwichTimer <= 0) { spawnSandwich(); G.sandwichTimer = rnd(T.sandwichEvery[0], T.sandwichEvery[1]); }

    /* obstacles */
    const px = T.runnerX;
    const pBot = GROUND - p.y;
    const ducking = p.sliding > 0 || p.duck > 0;
    const pTop = pBot - (ducking ? 26 : 56) * K;
    const pL = px - (ducking ? 16 : 14);
    const pR = px + (ducking ? 16 : 14);

    for (let i = G.obstacles.length - 1; i >= 0; i--) {
      const o = G.obstacles[i];
      o.x -= G.speed * dt;
      o.t += dt;
      if (o.x < -o.w * K) { G.obstacles.splice(i, 1); continue; }
      if (o.hit) continue;
      const ow = o.w * K * (o.low > 0 ? 0.44 : 0.46);
      const oL = o.x - ow / 2, oR = o.x + ow / 2;
      const oTop = GROUND - o.top * K * 0.86;
      const oBot = o.low > 0 ? GROUND - o.low * K : GROUND;
      if (pR > oL && pL < oR && pBot > oTop && pTop < oBot) { o.hit = true; onHit(o); }
    }

    /* pickups */
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const k = G.pickups[i];
      k.x -= G.speed * dt;
      k.t += dt;
      if (k.x < -40) { G.pickups.splice(i, 1); continue; }
      if (k.got) continue;
      if (Math.abs(k.x - px) < 30 && k.y > pTop - 22 && k.y < pBot + 18) {
        k.got = true;
        if (k.type === 'coin') {
          G.coins += T.coinValue;
          G.runCoins++;
          sparkle(k.x, k.y, 5);
          floatText(k.x, k.y - 12, '+1', '#FFE9A3', 16);
          Sound.sfxCoin(Math.min(G.runCoins, 12));
        } else {
          G.gap = Math.min(1, G.gap + T.gapOnSandwich);
          sparkle(k.x, k.y, 12);
          floatText(k.x, k.y - 16, 'نفسك رجع', '#B6E8A0', 17);
          Sound.sfxSandwich();
          buzz(14);
          G.flash = 0.22;
          /* the joke the sandwich was always supposed to make: they stop to eat */
          G.chasers[1].mood = 'eat';
          G.chasers[1].moodT = 1.7;
        }
        G.pickups.splice(i, 1);
      }
    }

    if (G.gap <= 0) caught();
    Cam.update(dt, p.y, G.speed);
    updateHud(false);
  }

  function updateIntro(dt) {
    G.introT += dt;
    /* the first frame is already moving: no frozen picture to sit through */
    G.speed = lerp(T.startSpeed * 0.55, T.startSpeed, clamp(G.introT / 0.6, 0, 1));
    G.dist += G.speed * dt;
    G.scroll += G.speed * dt;
    const p = G.player;
    if (p.crouchT > 0) { p.crouchT -= dt; if (p.crouchT <= 0) { p.crouchT = 0; p.sx = 1; p.sy = 1; setPlayerState('run'); } }
    p.phase += dt * (Math.max(G.speed, 60) / 26);
    p.sx = lerp(p.sx, 1, 1 - Math.pow(0.0005, dt));
    p.sy = lerp(p.sy, 1, 1 - Math.pow(0.0005, dt));
    tickChasers(dt);
    Cam.update(dt, 0, G.speed);
    if (G.introT > 1.05) beginRun();
  }

  function updateCatch(dt) {
    G.catchT += dt;
    const p = G.player;
    if (G.catchT > 0.30 && p.state !== 'grab') { setPlayerState('grab', 99); p.sx = 1; p.sy = 1; }
    if (G.catchT > 1.20) endRun();
    Cam.update(dt, 0, G.speed);
    updateHud(false);
  }

  /* ================================================================== render */
  function drawGround() {
    g.fillStyle = '#C9A87C';
    g.fillRect(0, GROUND - 24, W, 20);
    g.fillStyle = '#B69368';
    const tile = 46;
    let off = -(G.scroll % tile);
    for (let x = off; x < W; x += tile) g.fillRect(x, GROUND - 24, 1.5, 20);
    g.fillStyle = '#A98B62';
    g.fillRect(0, GROUND - 4, W, 5);
    g.fillStyle = '#4A4038';
    g.fillRect(0, GROUND + 1, W, H - GROUND);
    const seam = 150;
    off = -(G.scroll % seam);
    for (let x = off; x < W + seam; x += seam) {
      g.fillStyle = 'rgba(30,25,21,0.35)';
      g.fillRect(x, GROUND + 1, 2, H - GROUND);
    }
    const crack = 97;
    off = -(G.scroll % crack);
    for (let x = off; x < W + crack; x += crack) {
      g.strokeStyle = 'rgba(28,23,20,0.45)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, GROUND + 8);
      g.lineTo(x + 9, GROUND + 20);
      g.lineTo(x + 4, GROUND + 32);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,205,150,0.10)';
    g.fillRect(0, GROUND + 1, W, 16);
    g.fillStyle = 'rgba(28,20,14,0.30)';
    g.fillRect(0, H - 70, W, 70);
  }

  function playerPose() {
    const p = G.player;
    if (p.state === 'grab') return 'grab';
    if (p.sliding > 0 || p.duck > 0) return 'slide';
    if (p.crouchT > 0) return 'crouch';
    if (p.state === 'stumble') return 'stumble';
    if (p.state === 'land') return 'land';
    if (!p.grounded) return p.vy > 40 ? 'rise' : 'fall';
    return 'run';
  }

  function drawPlayer() {
    const p = G.player;
    const feetY = GROUND - p.y;
    const pose = playerPose();
    const k = clamp(1 - p.y / 200, 0.32, 1);
    g.fillStyle = 'rgba(50,30,18,' + (0.26 * k).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(T.runnerX, GROUND + 3, 20 * k * K, 5.4 * k * K, 0, 0, 7);
    g.fill();

    let alpha = 1;
    if (p.invuln > 0) alpha = (Math.floor(p.invuln * 14) % 2) ? 0.45 : 1;

    g.save();
    if (p.spinT > 0) {
      g.translate(T.runnerX, feetY - 34 * K);
      g.rotate(p.spin);
      g.translate(-T.runnerX, -(feetY - 34 * K));
    }
    drawRunner(T.runnerX, feetY, K, currentChar(), {
      pose, phase: p.phase, sx: p.sx, sy: p.sy, t: G.time
    });
    g.restore();
  }

  function drawSpeedLines() {
    const k = clamp((G.speed - 300) / 132, 0, 1);
    if (k <= 0.02) return;
    g.strokeStyle = 'rgba(255,244,220,' + (0.12 * k).toFixed(3) + ')';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = GROUND - 40 - ((i * 97 + (G.scroll * 0.7) % 97) % 150);
      const x = ((i * 137 + G.scroll * 1.6) % (W + 200)) - 100;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 40 + 30 * k, y);
      g.stroke();
    }
  }

  function render() {
    Cam.push();

    if (skyCache) g.drawImage(skyCache.c, -skyCache.pad, -skyCache.pad, W + skyCache.pad * 2, GROUND + skyCache.pad * 2);
    else { g.fillStyle = skyGrad; g.fillRect(-40, -40, W + 80, GROUND + 60); }

    Sky.draw();

    blitLayer(BG.mid, G.scroll, 0.30, GROUND - 12);
    blitLayer(BG.near, G.scroll, 0.58, GROUND - 6);

    g.fillStyle = laneGrad;
    g.fillRect(0, GROUND - 160, W, 194);

    drawGround();

    for (const o of G.obstacles) drawObstacle(o);
    for (const k of G.pickups) {
      if (k.type === 'coin') drawCoin(k.x, k.y, k.t, k.ph);
      else drawSandwich(k.x, k.y, k.t);
    }

    drawSpeedLines();
    drawChasers();
    drawPlayer();

    if (G.mode === 'catch') {
      const k = clamp(G.catchT / 0.5, 0, 1);
      const L = chaserLayout()[0];
      const gx = lerp(L.x, T.runnerX - 24, easeOut(k));
      drawChaser(0, gx, GROUND - L.lift, L.s * K * 1.02, G.dist * 0.02, G.time, 1, 'lunge');
    }

    drawParticles();
    drawFloats();

    if (G.flash > 0) {
      g.fillStyle = 'rgba(255,120,80,' + (G.flash * 0.45).toFixed(3) + ')';
      g.fillRect(-40, -40, W + 80, H + 80);
    }

    Cam.pop();

    const danger = clamp((0.34 - G.gap) / 0.34, 0, 1);
    if (danger > 0.01 && (G.mode === 'run' || G.mode === 'catch')) {
      g.globalAlpha = 0.42 * danger * (0.75 + 0.25 * Math.sin(G.time * 9));
      g.fillStyle = dangerGrad;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
  }

  /* ==================================================================== input */
  function bindInput() {
    const app = $('app');
    const zoneY = () => H * 0.70;
    const onDown = (e) => {
      /* the intro plays in full once, for the first run of his life. After
         that a tap gets him into the game, because on run twenty he will
         resent every one of those seconds. */
      if (G.mode === 'intro') {
        if ((Save.data.runs || 0) > 0) beginRun();
        return;
      }
      if (G.mode !== 'run') return;
      if (G.paused) { G.paused = false; showHint('', 0); return; }
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if (e.cancelable) e.preventDefault();
      Input.press(performance.now() / 1000, t.clientY > zoneY() ? 'low' : 'high');
    };
    const onUp = (e) => {
      if (e.cancelable) e.preventDefault();
      Input.release();
    };
    /* pause: small, in the top gap between the two pills, and it swallows its
       own tap so it can never cost him a jump */
    const pauseBtn = $('btn-pause');
    if (pauseBtn) {
      const onPause = (e) => {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        if (G.mode !== 'run') return;
        if (G.paused) { G.paused = false; showHint('', 0); }
        else { G.paused = true; showHint('واقف — دوس تكمل', 99); }
      };
      pauseBtn.addEventListener('touchstart', onPause, { passive: false });
      pauseBtn.addEventListener('mousedown', onPause);
    }
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      app.addEventListener('touchstart', onDown, { passive: false });
      app.addEventListener('touchend', onUp, { passive: false });
      app.addEventListener('touchcancel', onUp, { passive: false });
    } else {
      app.addEventListener('mousedown', onDown);
      app.addEventListener('mouseup', onUp);
    }
    app.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  /* ====================================================================== HUD */
  const hudCache = { coins: -1, meters: -1, gap: -1, cls: '' };
  let breathEl = null;

  function updateHud(force) {
    if (!breathEl) breathEl = $('breath-fill');
    if (G.coins !== hudCache.coins) { hudCache.coins = G.coins; $('hud-coins').textContent = G.coins; }
    const m = Math.floor(G.meters);
    if (m !== hudCache.meters) { hudCache.meters = m; $('hud-meters').textContent = m; }
    const gap = clamp(G.gap, 0, 1);
    if (force || Math.abs(gap - hudCache.gap) > 0.004) {
      hudCache.gap = gap;
      if (breathEl) breathEl.style.transform = 'scaleX(' + gap.toFixed(3) + ')';
      const cls = gap < 0.22 ? 'danger' : gap < 0.48 ? 'warn' : '';
      if (cls !== hudCache.cls) {
        hudCache.cls = cls;
        if (breathEl) breathEl.className = 'breath-fill' + (cls ? ' ' + cls : '');
      }
    }
  }

  /* =================================================================== screens */
  const SCREENS = ['screen-start', 'screen-over', 'screen-chars', 'screen-unlock'];
  function hideAllScreens() { for (const id of SCREENS) $(id).classList.add('hidden'); }
  function showScreen(id) { hideAllScreens(); $(id).classList.remove('hidden'); }

  /* the art shows the uncle, so the line is always his */
  const CATCH_LINES = [
    'هات العيش يا واد!',
    'العم حمدي مسكك من قفاك',
    'الأذان أذّن وإنت لسه في الشارع',
    'جريت كده ليه يا ابني؟',
    'الشارع كله شافك'
  ];

  function affordableChar() {
    const d = Save.data;
    for (const c of CHARS) if (d.unlocked.indexOf(c.id) < 0 && d.coins >= c.price) return c;
    return null;
  }

  function showStart() {
    G.mode = 'start';
    G.gap = 1; G.speed = 0;
    G.obstacles.length = 0; G.pickups.length = 0;
    $('hud').classList.add('hidden');
    showScreen('screen-start');
    const d = Save.data;
    $('start-best').innerHTML = d.best > 0
      ? 'أحسن جيم: <b>' + d.best + '</b> جنيه · <b>' + (d.bestMeters || 0) + '</b> متر'
      : 'لسه مفيش جيم متسجل';
    $('btn-sound').textContent = d.sound ? '🔊' : '🔇';
    updateWallet();
  }

  function showGameOver() {
    $('hud').classList.add('hidden');
    showScreen('screen-over');
    const d = Save.data;
    const meters = Math.round(G.meters);
    const prevBest = G.prevBestMeters || 0;
    $('over-coins').textContent = G.coins;
    $('over-meters').textContent = meters;
    $('over-time').textContent = G.time.toFixed(0);
    $('over-line').textContent = pick(CATCH_LINES);
    /* what he nearly did, said plainly, because that is what makes him tap again */
    const delta = $('over-delta');
    if (prevBest <= 0) {
      delta.className = 'over-delta good';
      delta.textContent = 'أول جيم ليك — بقى عندك رقم تعده';
    } else if (G.meters > prevBest) {
      delta.className = 'over-delta good';
      delta.textContent = 'كسرت رقمك القديم بـ ' + Math.round(G.meters - prevBest) + ' متر';
    } else {
      const gapM = Math.round(prevBest - G.meters);
      delta.className = 'over-delta';
      delta.textContent = gapM <= 15
        ? 'ناقصك ' + gapM + ' متر بس عن أحسن جيم'
        : 'ناقصك ' + gapM + ' متر عن أحسن جيم';
    }
    if (prevBest <= 0) {
      /* first run: a comparison with nothing is noise, so say what is next instead */
      const nextCh = CHARS.filter((c) => d.unlocked.indexOf(c.id) < 0).sort((a, b) => a.price - b.price)[0];
      const left = nextCh ? nextCh.price - (d.coins || 0) : -1;
      const bestEl = $('over-best');
      if (nextCh && left > 0) {
        bestEl.style.display = '';
        bestEl.innerHTML = 'فاضل <b>' + left + '</b> جنيه وتفتح ' + nextCh.name;
      } else {
        /* nothing to compare and nothing to aim at: the line earns its space or goes */
        bestEl.style.display = 'none';
      }
    } else {
      const bestEl2 = $('over-best');
      bestEl2.style.display = '';
      bestEl2.innerHTML = 'أحسن جيم: <b>' + (d.bestMeters || 0) + '</b> متر · <b>' + d.best + '</b> جنيه';
    }
    const art = $('over-art');
    if (art) { const cw = Math.round(W * Math.min(DPR, 2)); art.width = cw; art.height = Math.round(cw * (200 / 300)); drawCatchArt(art); }
    /* a name belongs here, the first time he saves a score, and nowhere else */
    const nameRow = $('name-row');
    if (nameRow) {
      if (!Save.data.name && (Save.data.runs || 0) >= 1) nameRow.classList.remove('hidden');
      else nameRow.classList.add('hidden');
    }
    const nudge = $('over-nudge');
    const c = affordableChar();
    if (c) { nudge.classList.remove('hidden'); nudge.textContent = 'بقى معاك فلوس تفتح ' + c.name; }
    else nudge.classList.add('hidden');
    updateWallet();
  }

  function updateWallet() { const w = $('wallet-coins'); if (w) w.textContent = Save.data.coins; }

  /* the moment he gets caught, drawn for the card */
  function drawCatchArt(cv) {
    const c2 = cv.getContext('2d');
    const k = cv.width / 300;      /* the art is authored in a 300x200 space */
    c2.setTransform(k, 0, 0, k, 0, 0);
    const prev = g;
    g = c2;
    const w = 300, h = 200;
    /* warm wall behind */
    const bg = c2.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#E79A57');
    bg.addColorStop(1, '#C9743C');
    c2.fillStyle = bg;
    c2.fillRect(0, 0, w, h);
    /* a shop awning stripe for place */
    for (let i = 0; i < 7; i++) {
      c2.fillStyle = i % 2 ? 'rgba(239,227,204,0.75)' : 'rgba(192,80,58,0.75)';
      c2.fillRect((i * w) / 7, 0, w / 7 + 0.5, 20);
    }
    c2.fillStyle = 'rgba(60,30,20,0.22)';
    c2.fillRect(0, 20, w, 3);
    /* street */
    c2.fillStyle = '#4A4038';
    c2.fillRect(0, h - 28, w, 28);
    c2.fillStyle = '#C9A87C';
    c2.fillRect(0, h - 34, w, 7);
    const feet = h - 28;
    /* uncle right behind him, hand on his shoulder */
    drawChaser(0, w * 0.38, feet - 2, 2.05, 0.6, 1.4, 1, 'lunge');
    /* him, caught */
    drawRunner(w * 0.63, feet, 2.25, currentChar(), { pose: 'grab', phase: 0, sx: 1, sy: 1, t: 1.2 });
    /* a little puff of dust */
    c2.fillStyle = 'rgba(240,224,192,0.55)';
    for (let i = 0; i < 5; i++) {
      c2.beginPath();
      c2.arc(w * 0.5 + (i - 2) * 14, feet - 2 - (i % 2) * 5, 4 + (i % 3), 0, 7);
      c2.fill();
    }
    g = prev;
  }

  function drawCharArt(cv, ch, size) {
    const c2 = cv.getContext('2d');
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, cv.width, cv.height);
    const prev = g;
    g = c2;
    const s = size / 96;
    c2.setTransform(s, 0, 0, s, 0, 0);
    c2.fillStyle = 'rgba(255,240,210,0.10)';
    c2.beginPath(); c2.ellipse(48, 84, 26, 6, 0, 0, 7); c2.fill();
    drawRunner(48, 82, 1.05, ch, { pose: 'idle', phase: 0.6, sx: 1, sy: 1, t: 0 });
    g = prev;
  }

  function buildCharCards() {
    const box = $('cards');
    box.innerHTML = '';
    const d = Save.data;
    for (const ch of CHARS) {
      const unlocked = d.unlocked.indexOf(ch.id) >= 0;
      const selected = d.selected === ch.id;
      const canBuy = unlocked || d.coins >= ch.price;
      const card = document.createElement('div');
      card.className = 'card' + (selected ? ' selected' : '') + (!unlocked ? ' locked' : '') + (canBuy && !unlocked ? ' ready' : '');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      const cv = document.createElement('canvas');
      cv.className = 'card-art'; cv.width = 96; cv.height = 96;
      card.appendChild(cv);
      const name = document.createElement('div');
      name.className = 'card-name'; name.textContent = (ch.id === 'hero' && Save.data.name) ? Save.data.name : ch.name;
      card.appendChild(name);
      const desc = document.createElement('div');
      desc.className = 'card-desc'; desc.textContent = ch.desc;
      card.appendChild(desc);
      if (unlocked) {
        if (selected) {
          const b = document.createElement('div');
          b.className = 'card-badge'; b.textContent = 'مختار';
          card.appendChild(b);
        }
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

  function onCardClick(ch, unlocked) {
    const d = Save.data;
    if (unlocked) { d.selected = ch.id; Save.save(); Sound.sfxTap(); buildCharCards(); return; }
    if (d.coins >= ch.price) {
      d.coins -= ch.price;
      d.unlocked.push(ch.id);
      d.selected = ch.id;
      Save.save();
      Sound.sfxUnlock();
      buzz([18, 40, 18, 40, 60]);
      showUnlock(ch);
    } else {
      Sound.sfxTap();
      const w = $('wallet-coins');
      if (w) { w.textContent = (ch.price - d.coins) + ' جنيه كمان'; setTimeout(() => { w.textContent = Save.data.coins; }, 1400); }
    }
  }

  function showUnlock(ch) {
    showScreen('screen-unlock');
    $('unlock-name').textContent = ch.name;
    $('unlock-desc').textContent = ch.desc;
    const cv = $('unlock-art');
    cv.width = 240; cv.height = 240;
    drawCharArt(cv, ch, 240);
    updateWallet();
  }

  function wireName() {
    const ok = $('btn-name-ok'), inp = $('name-input'), row = $('name-row');
    if (!ok || !inp) return;
    const commit = () => {
      const v = (inp.value || '').trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!v) { inp.focus(); return; }
      Save.data.name = v; Save.save();
      if (row) row.classList.add('hidden');
      if (G.mode === 'chars') buildCharCards();
      inp.blur();
    };
    ok.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); commit(); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    inp.addEventListener('touchstart', (e) => e.stopPropagation());
    inp.addEventListener('mousedown', (e) => e.stopPropagation());
  }

  function showChars() {
    G.mode = 'chars';
    $('hud').classList.add('hidden');
    showScreen('screen-chars');
    updateWallet();
    buildCharCards();
  }

  /* ===================================================================== loop */
  let lastTs = 0, acc = 0;

  function stepSim(dt) {
    Input.tick(dt);
    if (G.mode === 'intro') updateIntro(dt);
    else if (G.mode === 'run') updateRun(dt);
    else if (G.mode === 'catch') updateCatch(dt);
    else if (G.mode === 'start' || G.mode === 'over' || G.mode === 'chars') {
      G.scroll += (G.mode === 'start' ? 44 : 10) * dt;
      G.dist += 44 * dt;
      G.player.phase += dt * 1.6;
      Cam.update(dt, 0, G.speed);
    }
    updateParticles(dt);
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    let raw = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!isFinite(raw) || raw < 0) raw = 0.016;
    raw = Math.min(raw, 0.1);

    /* hit stop: the world holds its breath for a few frames on impact */
    let simScale = 1;
    if (G.hitStop > 0) { G.hitStop -= raw; simScale = 0; }
    else if (G.mode === 'catch') simScale = G.slowMo;

    acc += raw * simScale;
    let steps = 0;
    if (G.paused) { acc = 0; }
    else {
      while (acc >= T.step && steps < 10) { stepSim(T.step); acc -= T.step; steps++; }
      if (steps >= 10) acc = 0;
    }

    /* real-time housekeeping */
    if (G.flash > 0) G.flash = Math.max(0, G.flash - raw * 2.2);
    tickHint(raw);
    if (G.mode === 'run' || G.mode === 'intro') { Sky.update(raw, G.speed); Sound.ambTick(raw); }
    else Sky.update(raw, 40);

    render();

    /* auto quality: only while running */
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

  /* =================================================================== wiring */
  function wireButtons() {
    $('btn-play').addEventListener('click', () => { Sound.resume(); Sound.sfxTap(); startRun(); });
    $('btn-again').addEventListener('click', () => { Sound.resume(); Sound.sfxTap(); startRun(); });
    $('btn-home').addEventListener('click', () => { Sound.sfxTap(); showStart(); });
    $('btn-chars').addEventListener('click', () => { Sound.sfxTap(); showChars(); });
    $('btn-chars2').addEventListener('click', () => { Sound.sfxTap(); showChars(); });
    $('btn-chars-back').addEventListener('click', () => {
      Sound.sfxTap();
      if (G.mode === 'over') showGameOver(); else showStart();
    });
    $('btn-unlock-ok').addEventListener('click', () => { Sound.sfxTap(); showChars(); });
    $('btn-sound').addEventListener('click', () => {
      const on = !Save.data.sound;
      Sound.setOn(on);
      $('btn-sound').textContent = on ? '🔊' : '🔇';
      if (on) Sound.sfxTap();
    });
  }

  function boot() {
    Save.load();
    Sound.on = Save.data.sound !== false;
    resize();
    Sky.init();
    bindInput();
    wireName();
    wireButtons();
    showStart();
    window.addEventListener('resize', () => resize());
    window.addEventListener('orientationchange', () => setTimeout(resize, 220));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (G.mode === 'run') { G.paused = true; showHint('دوس تكمل', 3.0); }
        Sound.stopMusic();
      } else if (G.mode === 'run' && !G.paused) Sound.startMusic();
    });
    requestAnimationFrame(frame);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* offline shell unavailable */ });
      });
    }
  }

  /* --------------------------------------------------------- read-only debug */
  window.__RUN = {
    version: '2.2.1',   /* keep in step with sw.js VERSION */
    state() {
      const p = G.player;
      return {
        mode: G.mode, t: +G.time.toFixed(2), speed: +G.speed.toFixed(1),
        gap: +G.gap.toFixed(3), coins: G.coins, meters: +G.meters.toFixed(1),
        scroll: Math.round(G.scroll), introT: +G.introT.toFixed(2),
        paused: G.paused,
        player: {
          x: T.runnerX, feetY: +(GROUND - p.y).toFixed(1), y: +p.y.toFixed(1),
          grounded: p.grounded, sliding: p.sliding > 0, state: p.state,
          crouching: p.crouchT > 0, duck: p.duck > 0, invuln: p.invuln > 0, sx: +p.sx.toFixed(2), sy: +p.sy.toFixed(2)
        },
        ground: GROUND, w: W, h: H,
        obstacles: G.obstacles.map((o) => ({ id: o.id, type: o.type, x: +o.x.toFixed(1), w: o.w, top: o.top, low: o.low, hit: o.hit })),
        pickups: G.pickups.map((k) => ({ type: k.type, x: +k.x.toFixed(1), y: +k.y.toFixed(1) })),
        chasers: G.chasers.map((c) => ({ kind: c.kind, mood: c.mood })),
        hitLog: (G.hitLog || []).slice(-12),
        audio: { on: Sound.on, playing: Sound.playing, bpm: +Sound.bpm.toFixed(1), state: Sound.ctx ? Sound.ctx.state : 'none' },
        save: { coins: Save.data.coins, unlocked: Save.data.unlocked.slice(), selected: Save.data.selected, best: Save.data.best }
      };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
