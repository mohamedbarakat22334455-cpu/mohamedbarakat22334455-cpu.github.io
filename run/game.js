/* ============================================================================
   اجري يا وحش — one-tap endless runner on an Egyptian street.
   Everything here is drawn procedurally on a 2D canvas and every sound is
   synthesized with WebAudio. No external assets, no network calls.
   ========================================================================= */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ utils */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rndi = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* -------------------------------------------------------------- tuning ---
     All the feel lives here. Jump: v0 = -900, g = 3000 -> apex 135px,
     airtime 0.60s. At 300px/s that is 180px of street per jump.
     Chase: gap 1.0 -> 0. Decay ramps up with time so a clean run is caught
     near the minute mark, and sandwiches are the only way to buy more.
  ------------------------------------------------------------------------- */
  const T = {
    gravity: 2800,
    jumpV: -950,
    slideTime: 0.58,
    slideCancelV: -700,
    startSpeed: 252,
    topSpeed: 430,
    speedRamp: 2.35,        // px/s gained per second of run
    gapDecayA: 0.0078,      // gap units per second at t=0
    gapDecayB: 0.000263,    // extra per second^2 (the squeeze tightens)
    gapOnHit: 0.10,
    gapOnSandwich: 0.15,
    hitSlow: 0.52,
    hitSlowTime: 0.55,
    hitInvuln: 0.85,
    spawnGapFrom: 1.34,
    spawnGapTo: 0.92,
    sandwichEvery: [12.0, 18.0],
    coinValue: 1,
    trickCoins: 0,
    runnerX: 130,
    groundAt: 0.800,        // feet line as a fraction of canvas height
    maxDt: 1 / 30
  };

  /* Art scale: characters and props drawn 1.25x so they read on a phone. */
  const K = 1.40;

  /* ------------------------------------------------------------- characters */
  const CHARS = [
    {
      id: 'hero', name: 'محمد', desc: 'نزل يجيب العيش ورجع متأخر', price: 0,
      galabeya: '#F7F2E4', galabeyaDark: '#E3DAC4', skin: '#C98A5B', hair: '#2A211C',
      trouser: '#6E7C8C', accent: '#B93B2E', prop: 'bread'
    },
    {
      id: 'corn', name: 'بتاع الذرة', desc: 'سايب عربية الذرة ومجري', price: 40,
      galabeya: '#DCE6EC', galabeyaDark: '#C3D2DA', skin: '#B9793F', hair: '#241C16',
      trouser: '#4C5A63', accent: '#D9A32B', prop: 'corn'
    },
    {
      id: 'tuktuk', name: 'سواق التوك توك', desc: 'التوك توك اتسحب، فجرى', price: 120,
      galabeya: '#E8D9A8', galabeyaDark: '#D2BE85', skin: '#A9693A', hair: '#1F1812',
      trouser: '#2F4B4A', accent: '#2F6E68', prop: 'cap'
    },
    {
      id: 'kid', name: 'الطفل بتاع الدرس', desc: 'الدرس بدأ وهو لسه في الشارع', price: 250,
      galabeya: '#CFE3F2', galabeyaDark: '#B4CFE2', skin: '#D09468', hair: '#33261C',
      trouser: '#3B4A5A', accent: '#E4633F', prop: 'schoolbag'
    }
  ];

  /* ---------------------------------------------------------------- storage */
  const SAVE_KEY = 'run-ya-wahsh-v1';
  const Save = {
    data: { coins: 0, unlocked: ['hero'], selected: 'hero', best: 0, bestMeters: 0, sound: true, runs: 0 },
    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          if (d && typeof d === 'object') {
            this.data = Object.assign(this.data, d);
            if (!Array.isArray(this.data.unlocked) || !this.data.unlocked.includes('hero')) {
              this.data.unlocked = ['hero'];
            }
            if (!this.data.unlocked.includes(this.data.selected)) this.data.selected = 'hero';
          }
        }
      } catch (e) { /* storage blocked: play with defaults */ }
      return this.data;
    },
    save() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
    }
  };

  function charById(id) {
    for (let i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return CHARS[i];
    return CHARS[0];
  }
  function currentChar() { return charById(Save.data.selected); }

  /* =========================================================== audio engine
     Generated only: an oud-ish bass, a hijaz melody line, and a maqsoum
     darbuka from noise bursts. Tempo follows the run speed.
     ======================================================================== */
  const Sound = {
    ctx: null, master: null, musicBus: null, sfxBus: null,
    on: true, playing: false, step: 0, nextTime: 0, timer: null,
    bpm: 104,

    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.on ? 0.9 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.18;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.34;
      this.musicBus.connect(this.master);
      this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.62;
      this.sfxBus.connect(this.master);
      return ctx;
    },

    resume() {
      const ctx = this.init();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },

    setOn(v) {
      this.on = !!v;
      Save.data.sound = this.on;
      Save.save();
      if (this.master) {
        const t = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(t);
        this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, t, 0.03);
      }
    },

    /* one shaped oscillator note */
    tone(opt) {
      const ctx = this.ctx; if (!ctx) return;
      const t0 = opt.at || ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      o.type = opt.type || 'triangle';
      o.frequency.setValueAtTime(opt.f0, t0);
      if (opt.f1 && opt.f1 !== opt.f0) {
        o.frequency.exponentialRampToValueAtTime(Math.max(30, opt.f1), t0 + (opt.glide || opt.dur));
      }
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opt.cutoff || 2600, t0);
      f.Q.value = opt.q || 0.7;
      const peak = opt.gain == null ? 0.3 : opt.gain;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + (opt.attack || 0.006));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opt.dur);
      o.connect(f); f.connect(g); g.connect(opt.bus || this.sfxBus);
      o.start(t0); o.stop(t0 + opt.dur + 0.02);
    },

    /* noise burst: hats, claps, chomps */
    noise(opt) {
      const ctx = this.ctx; if (!ctx) return;
      const t0 = opt.at || ctx.currentTime;
      const dur = opt.dur || 0.08;
      const n = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = opt.filter || 'bandpass';
      f.frequency.setValueAtTime(opt.freq || 3200, t0);
      if (opt.freq1) f.frequency.exponentialRampToValueAtTime(opt.freq1, t0 + dur);
      f.Q.value = opt.q || 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(opt.gain == null ? 0.25 : opt.gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(opt.bus || this.sfxBus);
      src.start(t0); src.stop(t0 + dur);
    },

    /* ---- sfx ---- */
    sfxJump() {
      this.resume();
      this.tone({ type: 'square', f0: 300, f1: 700, dur: 0.14, gain: 0.16, cutoff: 2400 });
    },
    sfxLand() {
      this.noise({ dur: 0.07, freq: 480, freq1: 180, filter: 'lowpass', gain: 0.20 });
    },
    sfxSlide() {
      this.noise({ dur: 0.28, freq: 1400, freq1: 400, filter: 'bandpass', gain: 0.14, q: 0.8 });
    },
    sfxCoin() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'triangle', f0: 1320, dur: 0.075, gain: 0.16, at: t });
      this.tone({ type: 'triangle', f0: 1980, dur: 0.09, gain: 0.13, at: t + 0.055 });
    },
    sfxSandwich() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      for (let i = 0; i < 3; i++) {
        this.noise({ dur: 0.055, freq: 900 + i * 240, filter: 'bandpass', gain: 0.20, at: t + i * 0.075, q: 2.2 });
      }
      this.tone({ type: 'sine', f0: 520, f1: 760, dur: 0.18, gain: 0.12, at: t + 0.2 });
    },
    sfxHit() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      this.tone({ type: 'square', f0: 180, f1: 60, dur: 0.22, gain: 0.24, cutoff: 900, at: t });
      this.noise({ dur: 0.16, freq: 700, freq1: 120, filter: 'lowpass', gain: 0.24, at: t });
    },
    sfxCaught() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const notes = [392, 349, 311, 262];
      for (let i = 0; i < notes.length; i++) {
        this.tone({ type: 'sawtooth', f0: notes[i], f1: notes[i] * 0.97, dur: 0.22, gain: 0.16, cutoff: 1500, at: t + i * 0.13 });
      }
      this.noise({ dur: 0.5, freq: 300, freq1: 90, filter: 'lowpass', gain: 0.2, at: t + 0.1 });
    },
    sfxUnlock() {
      const t = this.ctx ? this.ctx.currentTime : 0;
      const notes = [523, 659, 784, 1046];
      for (let i = 0; i < notes.length; i++) {
        this.tone({ type: 'triangle', f0: notes[i], dur: 0.20, gain: 0.15, at: t + i * 0.085 });
      }
    },
    sfxTap() {
      this.resume();
      this.tone({ type: 'sine', f0: 660, dur: 0.05, gain: 0.09 });
    },

    /* ---- music ---- */
    /* maqam hijaz on D: D Eb F# G A Bb C D */
    melody: [
      0, 3, 7, 3, 0, -1, 5, 3,
      7, 8, 7, 5, 3, 3, -1, 0,
      10, 8, 7, 8, 7, 5, 3, 0,
      3, 5, 7, 8, 7, 5, 3, -1
    ],
    startMusic() {
      this.resume();
      if (!this.ctx || this.playing) return;
      this.playing = true;
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.06;
      const tick = () => {
        if (!this.playing) return;
        const ctx = this.ctx;
        while (this.nextTime < ctx.currentTime + 0.14) {
          this.scheduleStep(this.step, this.nextTime);
          const spb = 60 / this.bpm / 4; // 16th notes
          this.nextTime += spb;
          this.step = (this.step + 1) % 32;
        }
        this.timer = setTimeout(tick, 30);
      };
      tick();
    },
    stopMusic() {
      this.playing = false;
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    },
    setTempoForSpeed(speed) {
      const k = clamp((speed - T.startSpeed) / (T.topSpeed - T.startSpeed), 0, 1);
      this.bpm = 100 + k * 46;
    },
    scheduleStep(step, at) {
      const bus = this.musicBus;
      const deg = this.melody[step];
      const root = 146.83; // D3
      const semis = [0, 1, 4, 5, 7, 8, 10, 12]; // hijaz
      const freq = (d) => {
        if (d < 0) return 0;
        const oct = Math.floor(d / 8), idx = d % 8;
        return root * Math.pow(2, (semis[idx] + oct * 12) / 12);
      };
      /* melody: thin, plucky, only on some steps */
      if (deg >= 0 && (step % 2 === 0 || step % 8 === 5)) {
        const f = freq(deg) * 2;
        this.tone({
          type: 'triangle', f0: f, dur: 0.13, gain: 0.10, cutoff: 3000,
          attack: 0.004, at, bus
        });
      }
      /* bass: doum on 0 and 6 of each 8 */
      if (step % 8 === 0 || step % 8 === 6) {
        this.tone({ type: 'sine', f0: root / 2, f1: root / 2 * 0.94, dur: 0.20, gain: 0.22, at, bus, cutoff: 700 });
      }
      /* darbuka maqsoum: D T _ T | D _ T _ */
      const m = step % 8;
      if (m === 0 || m === 4) {
        this.tone({ type: 'sine', f0: 150, f1: 70, dur: 0.11, gain: 0.16, at, bus, cutoff: 500 });
      }
      if (m === 1 || m === 3 || m === 5 || m === 7) {
        this.noise({ dur: 0.035, freq: 3400, filter: 'bandpass', gain: 0.055, at, bus, q: 1.6 });
      }
      if (m === 2 || m === 6) {
        this.noise({ dur: 0.05, freq: 1800, filter: 'bandpass', gain: 0.045, at, bus, q: 1.2 });
      }
    }
  };

  /* ============================================================ canvas setup */
  const canvas = document.getElementById('game');
  let g = canvas.getContext('2d', { alpha: false });
  let W = 390, H = 844, DPR = 1, GROUND = 675, skyGrad = null;
  let sunGrad = null, laneGrad = null, dangerGrad = null;
  /* adaptive resolution: this game is fill-rate bound, so on a slow device we
     trade a little sharpness to keep the frame rate at 60. */
  let dprCap = 1.85, perfAcc = 0, perfN = 0;

  const BG = { far: null, mid: null, near: null };

  function makeLayer(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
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
    skyGrad.addColorStop(0, '#FFD79B');
    skyGrad.addColorStop(0.45, '#FFC078');
    skyGrad.addColorStop(1, '#F0A05E');

    /* gradients are built once per resize, never per frame */
    const sx = W * 0.76, sy = H * 0.155;
    sunGrad = g.createRadialGradient(sx, sy, 4, sx, sy, 120);
    sunGrad.addColorStop(0, 'rgba(255,246,205,0.95)');
    sunGrad.addColorStop(0.35, 'rgba(255,226,150,0.35)');
    sunGrad.addColorStop(1, 'rgba(255,210,120,0)');
    laneGrad = g.createLinearGradient(0, GROUND - 150, 0, GROUND + 30);
    laneGrad.addColorStop(0, 'rgba(40,22,12,0)');
    laneGrad.addColorStop(0.55, 'rgba(40,22,12,0.13)');
    laneGrad.addColorStop(1, 'rgba(40,22,12,0.20)');
    dangerGrad = g.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.62);
    dangerGrad.addColorStop(0, 'rgba(0,0,0,0)');
    dangerGrad.addColorStop(1, 'rgba(150,30,20,1)');

    buildLayers();
  }

  /* ======================================================== background art */
  /* Three tileable strips drawn once, then blitted. Cheap enough for a
     mid-range Android at 60fps. */
  function buildLayers() {
    const farH = Math.round(H * 0.36);
    const midH = Math.round(H * 0.42);
    const nearH = Math.round(H * 0.22);

    /* ---- far skyline: domes, minarets, water tanks, dishes ---- */
    {
      const TW = 620, c = makeLayer(TW, farH), x = c.getContext('2d');
      const R = mulberry32(11);
      x.fillStyle = 'rgba(206,138,102,0.55)';
      let px = 0;
      while (px < TW) {
        const w = 40 + R() * 46;
        const h = farH * (0.34 + R() * 0.34);
        x.fillRect(px, farH - h, w, h);
        /* dome */
        if (R() < 0.45) {
          x.beginPath();
          x.arc(px + w / 2, farH - h, w * 0.32, Math.PI, 0);
          x.fill();
        }
        /* water tanks / dishes on roofs */
        const nT = Math.floor(R() * 3);
        for (let i = 0; i < nT; i++) {
          const tx = px + 6 + R() * (w - 12);
          x.fillRect(tx, farH - h - 7, 8, 8);
        }
        px += w + 4 + R() * 16;
      }
      /* a couple of minarets */
      for (let k = 0; k < 3; k++) {
        const mx = 70 + k * 210 + R() * 40;
        const mh = farH * (0.78 + R() * 0.2);
        x.fillRect(mx, farH - mh, 9, mh);
        x.beginPath();
        x.moveTo(mx - 6, farH - mh);
        x.lineTo(mx + 4.5, farH - mh - 20);
        x.lineTo(mx + 15, farH - mh);
        x.closePath(); x.fill();
        x.beginPath(); x.arc(mx + 4.5, farH - mh - 22, 2.6, 0, 7); x.fill();
        x.fillRect(mx - 3, farH - mh + 26, 15, 4);
      }
      BG.far = { c, TW, h: farH };
    }

    /* ---- mid: apartment blocks with shutters, balconies, laundry ---- */
    {
      const TW = 700, c = makeLayer(TW, midH), x = c.getContext('2d');
      const R = mulberry32(29);
      const walls = ['#CE8459', '#BE7050', '#D69467', '#B2664A', '#C98A63'];
      const shut = ['#2F6E68', '#3E7F8C', '#8C5A3B', '#456B78'];
      let px = 0;
      while (px < TW) {
        const w = 78 + R() * 62;
        const h = midH * (0.62 + R() * 0.36);
        const wall = walls[(R() * walls.length) | 0];
        const y0 = midH - h;
        x.fillStyle = wall;
        x.fillRect(px, y0, w, h);
        /* roof lip */
        x.fillStyle = 'rgba(90,52,36,0.30)';
        x.fillRect(px, y0, w, 5);
        /* satellite dish on some roofs */
        if (R() < 0.5) {
          const dx = px + 12 + R() * (w - 30);
          x.fillStyle = '#9AA6A2';
          x.beginPath(); x.ellipse(dx, y0 - 8, 9, 7, -0.5, 0, 7); x.fill();
          x.fillStyle = '#6E7A76';
          x.fillRect(dx - 1, y0 - 5, 2, 7);
        }
        /* windows */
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
            /* shutters */
            x.fillStyle = shut[(R() * shut.length) | 0];
            x.fillRect(wx - 1.6, wy, 1.8, wh);
            x.fillRect(wx + ww - 0.2, wy, 1.8, wh);
            if (open > 0.7) { /* lit / curtain */
              x.fillStyle = 'rgba(255,214,150,0.55)';
              x.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
            }
          }
        }
        /* balcony with laundry */
        if (R() < 0.55) {
          const by = y0 + h * (0.35 + R() * 0.4);
          x.fillStyle = 'rgba(80,46,32,0.35)';
          x.fillRect(px + 4, by, w - 8, 4);
          const clothes = ['#E4633F', '#F2E3C8', '#4F86C6', '#E9C46A', '#8FBF6A'];
          let cx = px + 8;
          while (cx < px + w - 12) {
            const cwid = 7 + R() * 7;
            const chh = 10 + R() * 12;
            x.fillStyle = clothes[(R() * clothes.length) | 0];
            x.globalAlpha = 0.9;
            x.fillRect(cx, by + 4, cwid, chh);
            x.globalAlpha = 1;
            cx += cwid + 4 + R() * 6;
          }
        }
        /* AC unit */
        if (R() < 0.4) {
          const ax = px + w * 0.6, ay = y0 + h * 0.15;
          x.fillStyle = '#D9D2C4'; x.fillRect(ax, ay, 15, 11);
          x.fillStyle = '#9AA09C'; x.fillRect(ax + 2, ay + 2, 11, 7);
        }
        px += w + 5 + R() * 12;
      }
      BG.mid = { c, TW, h: midH };
    }

    /* ---- near: shopfronts, awnings, palms, tea cart ---- */
    {
      const TW = 640, c = makeLayer(TW, nearH), x = c.getContext('2d');
      const R = mulberry32(53);
      let px = 0;
      while (px < TW) {
        const w = 96 + R() * 70;
        const h = nearH * (0.58 + R() * 0.3);
        const y0 = nearH - h;
        /* wall */
        x.fillStyle = ['#8E5238', '#7C4530', '#9A5C3E', '#6E3E2C'][(R() * 4) | 0];
        x.fillRect(px, y0, w, h);
        /* shop door / window */
        x.fillStyle = '#33241C';
        x.fillRect(px + w * 0.12, y0 + h * 0.42, w * 0.5, h * 0.58);
        x.fillStyle = 'rgba(255,214,150,0.35)';
        x.fillRect(px + w * 0.16, y0 + h * 0.48, w * 0.42, h * 0.34);
        /* striped awning */
        const ay = y0 + h * 0.30;
        const stripes = Math.max(3, Math.floor(w / 16));
        for (let i = 0; i < stripes; i++) {
          x.fillStyle = i % 2 ? '#EFE3CC' : (R() < 0.5 ? '#C0503A' : '#2F6E68');
          x.fillRect(px + (i * w) / stripes, ay, w / stripes + 0.6, 13);
        }
        x.fillStyle = 'rgba(60,30,20,0.35)';
        x.fillRect(px, ay + 13, w, 3);
        /* sign scribble (fake arabic-ish strokes) */
        x.strokeStyle = 'rgba(255,240,210,0.55)';
        x.lineWidth = 2; x.lineCap = 'round';
        let sx = px + w * 0.62;
        for (let i = 0; i < 3; i++) {
          x.beginPath();
          x.moveTo(sx, y0 + 12 + i * 6);
          x.lineTo(sx + 12 + (i % 2) * 5, y0 + 12 + i * 6);
          x.stroke();
        }
        px += w + 6 + R() * 14;
      }
      /* palm */
      for (let k = 0; k < 2; k++) {
        const tx = 120 + k * 300 + R() * 60;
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
      g.drawImage(layer.c, Math.round(x), Math.round(baseY - layer.h));
    }
    if (alpha != null) g.globalAlpha = 1;
  }

  /* ================================================================ people */
  function limb(x1, y1, x2, y2, x3, y3, w, color) {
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

  /* The player. pose: run | jump | fall | slide | idle. phase drives legs. */
  function drawRunner(x, feetY, scale, ch, pose, phase, spin, dim) {
    const s = scale;
    const bodyH = 30 * s;      // hip -> shoulder
    const headR = 9.2 * s;
    let lean = 0;

    g.save();
    g.translate(x, feetY);
    if (spin) {
      g.translate(0, -34 * s);
      g.rotate(spin);
      g.translate(0, 34 * s);
    }
    if (dim) g.globalAlpha = dim;

    if (pose === 'slide') {
      /* squash low and lean in: a duck, not a fall */
      g.translate(2 * s, 0);
      g.scale(1.10, 0.44);
      g.rotate(-0.16);
    } else if (pose === 'jump') {
      lean = -0.12;
    } else if (pose === 'fall') {
      lean = 0.10;
    } else if (pose === 'run') {
      lean = -0.07;
    }

    const hipY = -26 * s;
    const shY = hipY - bodyH;
    const headY = shY - headR - 2 * s;

    /* shadow on the street is drawn by the caller */

    /* ---- legs ---- */
    const swing = pose === 'run' ? 1 : pose === 'idle' ? 0.18 : 0.3;
    for (let i = 0; i < 2; i++) {
      const ph = phase + i * Math.PI;
      let footX, footY;
      if (pose === 'jump') {
        footX = (i === 0 ? 9 : -6) * s;
        footY = (i === 0 ? -8 : -16) * s;
      } else if (pose === 'fall') {
        footX = (i === 0 ? 11 : -4) * s;
        footY = (i === 0 ? -3 : -10) * s;
      } else if (pose === 'slide') {
        footX = (i === 0 ? 26 : 20) * s;
        footY = (i === 0 ? 2 : -4) * s;
      } else {
        footX = Math.sin(ph) * 12 * swing * s;
        footY = -Math.max(0, Math.sin(ph)) * 12 * swing * s;
      }
      const kneeX = footX * 0.45 + 2 * s;
      const kneeY = (hipY + footY) * 0.5 - 2 * s;
      limb(0, hipY, kneeX, kneeY, footX, footY, 5.2 * s, ch.trouser);
      /* foot */
      g.fillStyle = '#3A2A20';
      g.beginPath();
      g.ellipse(footX + 2 * s, footY + 1.2 * s, 4.4 * s, 2.4 * s, 0, 0, 7);
      g.fill();
    }

    /* ---- galabeya body ---- */
    g.save();
    g.rotate(lean);
    g.fillStyle = ch.galabeya;
    g.beginPath();
    const bw = 10.5 * s;
    g.moveTo(-bw * 0.82, shY);
    g.quadraticCurveTo(-bw * 1.05, hipY + 4 * s, -bw * 1.25, hipY + 9 * s);
    g.lineTo(bw * 1.25, hipY + 9 * s);
    g.quadraticCurveTo(bw * 1.05, hipY + 4 * s, bw * 0.82, shY);
    g.closePath();
    g.fill();
    /* fold shading */
    g.fillStyle = ch.galabeyaDark;
    g.beginPath();
    g.moveTo(bw * 0.35, shY + 2 * s);
    g.lineTo(bw * 0.95, hipY + 8 * s);
    g.lineTo(bw * 0.55, hipY + 8 * s);
    g.closePath();
    g.fill();
    /* collar accent */
    g.strokeStyle = ch.accent;
    g.lineWidth = 2.2 * s;
    g.beginPath();
    g.moveTo(-bw * 0.6, shY + 1 * s);
    g.lineTo(0, shY + 5 * s);
    g.lineTo(bw * 0.6, shY + 1 * s);
    g.stroke();
    g.restore();

    /* ---- arms ---- */
    for (let i = 0; i < 2; i++) {
      const ph = phase + i * Math.PI + Math.PI;
      let handX, handY;
      if (pose === 'jump') {
        handX = (i === 0 ? 13 : 9) * s;
        handY = shY - (i === 0 ? 12 : 8) * s;
      } else if (pose === 'fall') {
        handX = (i === 0 ? 14 : 10) * s;
        handY = shY - (i === 0 ? 4 : 1) * s;
      } else if (pose === 'slide') {
        handX = (i === 0 ? 16 : 10) * s;
        handY = shY + (i === 0 ? 4 : 8) * s;
      } else if (pose === 'idle') {
        handX = (i === 0 ? 7 : 4) * s;
        handY = shY + 16 * s;
      } else {
        handX = Math.sin(ph) * 10 * s + 4 * s;
        handY = shY + 14 * s - Math.abs(Math.cos(ph)) * 3 * s;
      }
      const elbowX = (handX + 0) * 0.4 + 5 * s;
      const elbowY = shY + (handY - shY) * 0.55;
      limb(bw * 0.7 * (i === 0 ? 1 : -0.4), shY + 3 * s, elbowX, elbowY, handX, handY, 4.2 * s, ch.skin);
    }

    /* ---- head ---- */
    g.fillStyle = ch.skin;
    g.beginPath();
    g.arc(1.5 * s, headY, headR, 0, 7);
    g.fill();
    /* hair */
    g.fillStyle = ch.hair;
    g.beginPath();
    g.arc(1.5 * s, headY - 1.2 * s, headR * 1.02, Math.PI * 1.05, Math.PI * 2.02);
    g.fill();
    /* ear */
    g.beginPath();
    g.arc(-6.4 * s, headY + 1 * s, 2.3 * s, 0, 7);
    g.fill();
    /* eye + brow (facing right) */
    g.fillStyle = '#241A14';
    g.beginPath();
    g.arc(5.6 * s, headY - 0.5 * s, 1.35 * s, 0, 7);
    g.fill();
    g.strokeStyle = '#241A14';
    g.lineWidth = 1.4 * s;
    g.beginPath();
    g.moveTo(3.6 * s, headY - 4.2 * s);
    g.lineTo(7.4 * s, headY - 3.4 * s);
    g.stroke();
    /* mouth open when running hard */
    if (pose === 'run' || pose === 'jump') {
      g.fillStyle = '#8C3A2E';
      g.beginPath();
      g.ellipse(6.2 * s, headY + 4.2 * s, 1.9 * s, 1.4 * s, 0, 0, 7);
      g.fill();
    }

    /* ---- props per character ---- */
    if (ch.prop === 'bread') {
      /* plastic bag with bread, in the trailing hand */
      const bx = -10 * s, by = shY + 16 * s;
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath();
      g.ellipse(bx, by, 6.4 * s, 7.6 * s, -0.2, 0, 7);
      g.fill();
      g.fillStyle = '#E0BE7C';
      g.beginPath();
      g.ellipse(bx - 1 * s, by - 1 * s, 4.2 * s, 4.6 * s, -0.2, 0, 7);
      g.fill();
    } else if (ch.prop === 'corn') {
      g.fillStyle = '#E9C46A';
      g.beginPath();
      g.ellipse(-12 * s, shY + 14 * s, 5.2 * s, 8.4 * s, 0.3, 0, 7);
      g.fill();
      g.strokeStyle = '#9BBF52'; g.lineWidth = 1.6 * s;
      g.beginPath(); g.moveTo(-12 * s, shY + 22 * s); g.lineTo(-12 * s, shY + 26 * s); g.stroke();
    } else if (ch.prop === 'cap') {
      g.fillStyle = ch.accent;
      g.beginPath();
      g.arc(1.5 * s, headY - 3 * s, headR * 0.98, Math.PI, 0);
      g.fill();
      g.fillRect(1.5 * s, headY - 4.2 * s, headR * 1.35, 2.6 * s);
    } else if (ch.prop === 'schoolbag') {
      g.fillStyle = ch.accent;
      g.beginPath();
      g.roundRect ? g.roundRect(-13 * s, shY + 2 * s, 9 * s, 12 * s, 2 * s)
                  : g.rect(-13 * s, shY + 2 * s, 9 * s, 12 * s);
      g.fill();
    }

    g.restore();
  }

  /* ------------------------------------------------------------ the chasers */
  /* kind 0: uncle in a galabeya, 1: slipper waver, 2: donkey rider */
  function drawChaser(kind, x, feetY, scale, phase, t, alpha) {
    const s = scale;
    g.save();
    g.translate(x, feetY);
    if (alpha != null) g.globalAlpha = alpha;

    if (kind === 2) {
      /* ---------------- donkey + rider ---------------- */
      const bob = Math.sin(t * 11) * 2.4 * s;
      /* legs */
      g.strokeStyle = '#6E4B33'; g.lineWidth = 4.4 * s; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const ph = phase + i * 1.7;
        const lx = (i < 2 ? -14 : 12) * s + Math.sin(ph) * 6 * s;
        const ly = -Math.max(0, Math.sin(ph)) * 5 * s;
        g.beginPath();
        g.moveTo((i < 2 ? -12 : 10) * s, -24 * s + bob);
        g.lineTo(lx, ly);
        g.stroke();
      }
      /* body */
      g.fillStyle = '#8A6344';
      g.beginPath();
      g.ellipse(0, -30 * s + bob, 22 * s, 12 * s, 0, 0, 7);
      g.fill();
      /* neck + head */
      g.beginPath();
      g.moveTo(16 * s, -34 * s + bob);
      g.lineTo(26 * s, -52 * s + bob);
      g.lineTo(34 * s, -50 * s + bob);
      g.lineTo(24 * s, -30 * s + bob);
      g.closePath(); g.fill();
      g.beginPath();
      g.ellipse(31 * s, -52 * s + bob, 7 * s, 4.4 * s, 0.5, 0, 7);
      g.fill();
      /* ears */
      g.strokeStyle = '#6E4B33'; g.lineWidth = 2.6 * s;
      g.beginPath(); g.moveTo(29 * s, -56 * s + bob); g.lineTo(30 * s, -64 * s + bob); g.stroke();
      g.beginPath(); g.moveTo(33 * s, -55 * s + bob); g.lineTo(35 * s, -63 * s + bob); g.stroke();
      /* tail */
      g.strokeStyle = '#5E3F2B'; g.lineWidth = 2 * s;
      g.beginPath(); g.moveTo(-21 * s, -32 * s + bob); g.quadraticCurveTo(-28 * s, -24 * s, -25 * s, -16 * s); g.stroke();
      /* rider */
      g.save();
      g.translate(-2 * s, -40 * s + bob);
      g.fillStyle = '#8FB3AA';
      g.beginPath(); g.ellipse(0, -8 * s, 9 * s, 11 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#B9793F';
      g.beginPath(); g.arc(2 * s, -22 * s, 7 * s, 0, 7); g.fill();
      g.fillStyle = '#241C16';
      g.beginPath(); g.arc(2 * s, -23.4 * s, 7.2 * s, Math.PI * 1.02, Math.PI * 2.1); g.fill();
      g.fillStyle = '#241C16';
      g.beginPath(); g.arc(5.4 * s, -22 * s, 1.2 * s, 0, 7); g.fill();
      /* stick arm */
      g.strokeStyle = '#B9793F'; g.lineWidth = 3.4 * s;
      g.beginPath(); g.moveTo(4 * s, -10 * s); g.lineTo(16 * s, -18 * s); g.stroke();
      g.strokeStyle = '#8A6344'; g.lineWidth = 2 * s;
      g.beginPath(); g.moveTo(16 * s, -18 * s); g.lineTo(22 * s, -30 * s); g.stroke();
      g.restore();
      g.restore();
      return;
    }

    /* ---------------- human chasers ---------------- */
    const bodyH = kind === 0 ? 30 * s : 26 * s;
    const hipY = -25 * s;
    const shY = hipY - bodyH;
    const headY = shY - 8.6 * s;
    const swing = 1;

    /* legs */
    for (let i = 0; i < 2; i++) {
      const ph = phase + i * Math.PI;
      const footX = Math.sin(ph) * 12 * s;
      const footY = -Math.max(0, Math.sin(ph)) * 12 * s;
      limb(0, hipY, footX * 0.45 + 2 * s, (hipY + footY) * 0.5, footX, footY,
        5 * s, kind === 0 ? '#5B6470' : '#2F4B6E');
      g.fillStyle = '#3A2A20';
      g.beginPath();
      g.ellipse(footX + 2 * s, footY + 1.2 * s, 4.2 * s, 2.2 * s, 0, 0, 7);
      g.fill();
    }

    /* body */
    g.fillStyle = kind === 0 ? '#F4EFE2' : '#BCD4E9';
    g.beginPath();
    const bw = kind === 0 ? 13 * s : 9 * s;
    g.moveTo(-bw * 0.8, shY);
    g.quadraticCurveTo(-bw * 1.15, hipY + 4 * s, -bw * 1.2, hipY + 9 * s);
    g.lineTo(bw * 1.2, hipY + 9 * s);
    g.quadraticCurveTo(bw * 1.15, hipY + 4 * s, bw * 0.8, shY);
    g.closePath(); g.fill();

    if (kind === 0) {
      /* belly shading + belt */
      g.fillStyle = 'rgba(120,130,145,0.35)';
      g.beginPath();
      g.ellipse(2 * s, hipY - 6 * s, bw * 0.55, bodyH * 0.42, 0, 0, 7);
      g.fill();
    }

    /* arms: kind 0 waves, kind 1 holds a slipper high */
    const waveT = Math.sin(t * 9);
    if (kind === 0) {
      limb(bw * 0.6, shY + 4 * s, 12 * s, shY - 6 * s, 16 * s, shY - 18 * s - waveT * 4 * s, 4.6 * s, '#B9793F');
      limb(-bw * 0.5, shY + 4 * s, -9 * s, shY + 12 * s, -13 * s, shY + 18 * s, 4.4 * s, '#B9793F');
    } else {
      /* slipper hand up */
      const hx = 10 * s, hy = shY - 22 * s + waveT * 3 * s;
      limb(bw * 0.5, shY + 4 * s, 9 * s, shY - 8 * s, hx, hy, 4 * s, '#C68B57');
      /* the slipper */
      g.save();
      g.translate(hx + 4 * s, hy - 5 * s);
      g.rotate(-0.5 + waveT * 0.35);
      g.fillStyle = '#8C3A2E';
      g.beginPath();
      g.roundRect ? g.roundRect(-9 * s, -3.4 * s, 18 * s, 7 * s, 3 * s)
                  : g.rect(-9 * s, -3.4 * s, 18 * s, 7 * s);
      g.fill();
      g.fillStyle = '#6B2A20';
      g.fillRect(-7 * s, -1.4 * s, 14 * s, 1.6 * s);
      g.restore();
      limb(-bw * 0.5, shY + 4 * s, -10 * s, shY + 10 * s, -16 * s, shY + 14 * s, 4 * s, '#C68B57');
    }

    /* head */
    g.fillStyle = kind === 0 ? '#B9793F' : '#C68B57';
    g.beginPath(); g.arc(1.5 * s, headY, 8.6 * s, 0, 7); g.fill();
    /* hair / cap */
    g.fillStyle = kind === 0 ? '#9AA3AB' : '#241C16';
    g.beginPath(); g.arc(1.5 * s, headY - 1.2 * s, 8.8 * s, Math.PI * 1.03, Math.PI * 2.05); g.fill();
    if (kind === 0) { /* white cap */
      g.fillStyle = '#F7F2E4';
      g.beginPath(); g.arc(1.5 * s, headY - 2 * s, 8.4 * s, Math.PI * 1.02, Math.PI * 2.05); g.fill();
    }
    /* angry eye + brow */
    g.fillStyle = '#241A14';
    g.beginPath(); g.arc(5.6 * s, headY + 0.4 * s, 1.5 * s, 0, 7); g.fill();
    g.strokeStyle = '#241A14'; g.lineWidth = 1.8 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(2.6 * s, headY - 4.6 * s); g.lineTo(8 * s, headY - 2.2 * s); g.stroke();
    /* shouting mouth */
    g.fillStyle = '#7A2A22';
    g.beginPath(); g.ellipse(6 * s, headY + 5 * s, 2.6 * s, 2 * s, 0, 0, 7); g.fill();
    /* moustache */
    if (kind === 0) {
      g.fillStyle = '#4A3A30';
      g.beginPath(); g.ellipse(6 * s, headY + 3.2 * s, 3.4 * s, 1.3 * s, 0, 0, 7); g.fill();
    }

    g.restore();
  }

  /* ============================================================== obstacles */
  /* top: how tall the thing is (px above the street). low: for overhead
     obstacles, the clear space underneath (px above the street). */
  const OBS = {
    tuktuk:  { w: 68, top: 52, low: 0, need: 'jump' },
    cart:    { w: 58, top: 42, low: 0, need: 'jump' },
    vendor:  { w: 42, top: 54, low: 0, need: 'jump' },
    pothole: { w: 60, top: 8,  low: 0, need: 'jump' },
    laundry: { w: 88, top: 98, low: 42, need: 'slide' },
    awning:  { w: 80, top: 96, low: 40, need: 'slide' }
  };

  function drawTuctuk(x, y, w, h, t) {
    /* x,y = centre / street line. A squat green three-wheeler with a canopy. */
    const bw = w * 0.94, left = -bw / 2, right = bw / 2;
    const roofY = -h + 4, floorY = -12;
    /* shadow */
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(0, 2, bw * 0.48, 5, 0, 0, 7); g.fill();
    /* wheels */
    g.fillStyle = '#241C16';
    g.beginPath(); g.arc(left + 15, -8, 8, 0, 7); g.fill();
    g.beginPath(); g.arc(right - 17, -8, 8, 0, 7); g.fill();
    g.fillStyle = '#6E6259';
    g.beginPath(); g.arc(left + 15, -8, 2.8, 0, 7); g.fill();
    g.beginPath(); g.arc(right - 17, -8, 2.8, 0, 7); g.fill();
    /* body: rounded front, flat back */
    g.fillStyle = '#3F9E52';
    g.beginPath();
    g.moveTo(left + 2, floorY);
    g.lineTo(right - 6, floorY);
    g.quadraticCurveTo(right + 2, floorY - 2, right + 1, floorY - 14);
    g.lineTo(right - 5, roofY + 10);
    g.lineTo(left + 4, roofY + 10);
    g.quadraticCurveTo(left - 1, floorY - 20, left + 2, floorY);
    g.closePath();
    g.fill();
    /* canopy roof */
    g.fillStyle = '#C0503A';
    g.beginPath();
    g.moveTo(left - 1, roofY + 12);
    g.lineTo(right - 2, roofY + 12);
    g.lineTo(right - 8, roofY);
    g.lineTo(left + 7, roofY);
    g.closePath();
    g.fill();
    /* open side: dark cabin with a driver */
    g.fillStyle = '#2A3A2E';
    g.beginPath();
    g.moveTo(left + 8, roofY + 15);
    g.lineTo(right - 8, roofY + 15);
    g.lineTo(right - 10, floorY - 4);
    g.lineTo(left + 9, floorY - 4);
    g.closePath();
    g.fill();
    /* driver head + shoulder */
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
    /* yellow stripe + number plate */
    g.fillStyle = '#F2E3C8';
    g.fillRect(left + 2, floorY - 9, bw - 8, 3.4);
    g.fillStyle = '#E9C46A';
    g.beginPath(); g.arc(left + 13, floorY - 18, 3.2, 0, 7); g.fill();
    /* mirror */
    g.strokeStyle = '#4A4038'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(right - 4, roofY + 16); g.lineTo(right + 6, roofY + 12); g.stroke();
    /* exhaust puff at the back */
    const p = (t * 2) % 1;
    g.fillStyle = 'rgba(210,200,190,' + (0.30 * (1 - p)).toFixed(3) + ')';
    g.beginPath(); g.arc(left - 4 - p * 12, floorY - 6 - p * 5, 3 + p * 4, 0, 7); g.fill();
  }

  function drawCart(x, y, w, h) {
    const bw = w * 0.9;
    const bx = x - bw / 2;
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(x, y + 2, bw * 0.5, 5, 0, 0, 7); g.fill();
    /* wheels */
    g.fillStyle = '#3A2A20';
    g.beginPath(); g.arc(bx + bw * 0.22, y - 7, 7, 0, 7); g.fill();
    g.beginPath(); g.arc(bx + bw * 0.78, y - 7, 7, 0, 7); g.fill();
    g.fillStyle = '#B08A5E';
    g.beginPath(); g.arc(bx + bw * 0.22, y - 7, 2.6, 0, 7); g.fill();
    g.beginPath(); g.arc(bx + bw * 0.78, y - 7, 2.6, 0, 7); g.fill();
    /* cart box */
    g.fillStyle = '#9A6B3E';
    g.fillRect(bx, y - 30, bw, 16);
    g.fillStyle = '#7E5530';
    for (let i = 1; i < 4; i++) g.fillRect(bx + (i * bw) / 4, y - 30, 2, 16);
    /* pot of ful */
    g.fillStyle = '#5A5F63';
    g.beginPath();
    g.ellipse(x, y - 32, bw * 0.30, 8, 0, 0, 7);
    g.fill();
    g.fillStyle = '#3E4245';
    g.fillRect(x - bw * 0.30, y - 40, bw * 0.60, 9);
    g.fillStyle = '#D9A32B';
    g.beginPath(); g.ellipse(x, y - 40, bw * 0.30, 4, 0, 0, 7); g.fill();
    /* steam */
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 4, y - 46);
    g.quadraticCurveTo(x - 8, y - 54, x - 2, y - 60);
    g.stroke();
  }

  function drawVendor(x, y, w, h, t) {
    const s = 1;
    g.fillStyle = 'rgba(60,36,22,0.22)';
    g.beginPath(); g.ellipse(x, y + 2, w * 0.35, 5, 0, 0, 7); g.fill();
    /* tray of corn on a stand */
    g.fillStyle = '#8A6344';
    g.fillRect(x - 12, y - 30, 3, 30);
    g.fillRect(x + 9, y - 30, 3, 30);
    g.fillStyle = '#B08A5E';
    g.beginPath(); g.ellipse(x, y - 32, 20, 6, 0, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#E9C46A';
      g.beginPath();
      g.ellipse(x - 10 + i * 10, y - 35, 4, 7, 0.2, 0, 7);
      g.fill();
    }
    /* the seller, leaning */
    const bob = Math.sin(t * 3) * 1.2;
    g.fillStyle = '#DDE3EA';
    g.beginPath();
    g.moveTo(x + 2, y - 26 + bob);
    g.quadraticCurveTo(x + 20, y - 20 + bob, x + 22, y - 2);
    g.lineTo(x + 6, y - 2);
    g.closePath(); g.fill();
    g.fillStyle = '#B9793F';
    g.beginPath(); g.arc(x + 8, y - 34 + bob, 8, 0, 7); g.fill();
    g.fillStyle = '#F7F2E4';
    g.beginPath(); g.arc(x + 8, y - 36 + bob, 8.2, Math.PI * 1.02, Math.PI * 2.04); g.fill();
    g.fillStyle = '#241A14';
    g.beginPath(); g.arc(x + 11, y - 33 + bob, 1.3, 0, 7); g.fill();
    /* arm waving you to stop */
    g.strokeStyle = '#B9793F'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 18, y - 22 + bob);
    g.lineTo(x + 26, y - 30 + bob + Math.sin(t * 8) * 3);
    g.stroke();
  }

  function drawPothole(x, y, w) {
    g.fillStyle = 'rgba(30,24,20,0.92)';
    g.beginPath();
    g.ellipse(x, y + 2, w * 0.5, 8, 0, 0, 7);
    g.fill();
    g.fillStyle = '#2A2320';
    g.beginPath();
    g.ellipse(x, y + 1, w * 0.44, 6.4, 0, 0, 7);
    g.fill();
    /* rim highlights */
    g.strokeStyle = 'rgba(150,130,110,0.55)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(x, y + 1, w * 0.48, 7.4, 0, Math.PI * 0.1, Math.PI * 0.95);
    g.stroke();
    /* water shine */
    g.fillStyle = 'rgba(120,170,180,0.35)';
    g.beginPath();
    g.ellipse(x - 4, y + 3, w * 0.22, 2.6, 0, 0, 7);
    g.fill();
  }

  function drawLaundry(x, y, w, t) {
    const top = y - 100, low = y - 44;
    /* posts */
    g.fillStyle = '#7E5530';
    g.fillRect(x - w / 2 - 4, top, 5, y - top);
    g.fillRect(x + w / 2 - 1, top, 5, y - top);
    /* rope */
    g.strokeStyle = '#5B4A3D'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - w / 2 - 2, top + 3);
    g.quadraticCurveTo(x, top + 10, x + w / 2 + 2, top + 3);
    g.stroke();
    /* clothes hanging to head height */
    const cols = ['#E4633F', '#F2E3C8', '#4F86C6', '#E9C46A', '#8FBF6A', '#B96BA6'];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + 8 + (i * (w - 16)) / n;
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
    /* clear-space cue under the line */
    g.fillStyle = 'rgba(255,240,200,0.10)';
    g.fillRect(x - w / 2, low, w, y - low);
  }

  function drawAwning(x, y, w, t) {
    const top = y - 98, low = y - 42;
    /* legs */
    g.fillStyle = '#6E4B33';
    g.fillRect(x - w / 2 + 3, low, 4, y - low);
    g.fillRect(x + w / 2 - 7, low, 4, y - low);
    /* canopy */
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? '#EFE3CC' : '#C0503A';
      g.fillRect(x - w / 2 + (i * w) / stripes, top, w / stripes + 0.5, 14);
    }
    /* scalloped edge */
    g.fillStyle = '#A63A2B';
    for (let i = 0; i < stripes; i++) {
      g.beginPath();
      g.arc(x - w / 2 + (i * w) / stripes + w / stripes / 2, top + 14, w / stripes / 2, 0, Math.PI);
      g.fill();
    }
    /* goods hanging under */
    for (let i = 0; i < 3; i++) {
      const gx = x - w / 2 + 14 + i * (w - 24) / 3;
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
    const x = 0, y = 0;
    switch (o.type) {
      case 'tuktuk': drawTuctuk(x, y, d.w, d.top, o.t); break;
      case 'cart': drawCart(x, y, d.w, d.top); break;
      case 'vendor': drawVendor(x, y, d.w, d.top, o.t); break;
      case 'pothole': drawPothole(x, y, d.w); break;
      case 'laundry': drawLaundry(x, y, d.w, o.t); break;
      case 'awning': drawAwning(x, y, d.w, o.t); break;
    }
    g.restore();
  }

  /* ================================================================ pickups */
  function drawCoin(x, y, t, phase) {
    const w = 13 * Math.abs(Math.cos(t * 3.4 + phase)) + 4;
    g.save();
    g.translate(x, y);
    g.scale(K, K);
    g.fillStyle = 'rgba(245,197,66,0.18)';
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
    /* glow */
    g.fillStyle = 'rgba(143,191,106,0.20)';
    g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    /* pita */
    g.fillStyle = '#E9C46A';
    g.beginPath();
    g.moveTo(-13, 4);
    g.quadraticCurveTo(-13, -10, 0, -11);
    g.quadraticCurveTo(13, -10, 13, 4);
    g.quadraticCurveTo(0, 9, -13, 4);
    g.closePath(); g.fill();
    /* falafel + salad */
    g.fillStyle = '#6B8E23';
    g.beginPath();
    g.ellipse(-4, -1, 5.4, 4.2, 0.2, 0, 7); g.fill();
    g.fillStyle = '#8FBF6A';
    g.beginPath();
    g.ellipse(4, -2, 4.6, 3.6, -0.2, 0, 7); g.fill();
    g.fillStyle = '#C0392B';
    g.beginPath();
    g.arc(0, 2, 2, 0, 7); g.fill();
    /* tahini drizzle */
    g.strokeStyle = '#F2E3C8'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-9, 1);
    g.quadraticCurveTo(-3, 4, 3, 1);
    g.quadraticCurveTo(8, -1, 11, 2);
    g.stroke();
    g.restore();
  }

  /* ============================================================== particles */
  function puff(x, y, n, color, spread, life) {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rnd(-4, 4), y: y + rnd(-3, 3),
        vx: rnd(-spread, spread) - 20, vy: rnd(-spread * 1.4, -4),
        r: rnd(2.4, 5.4), life: life || rnd(0.28, 0.55), age: 0,
        color: color || 'rgba(232,216,180,1)'
      });
    }
  }
  function sparkle(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), sp = rnd(50, 170);
      G.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        r: rnd(1.4, 3), life: rnd(0.25, 0.5), age: 0, color: 'rgba(255,220,120,1)'
      });
    }
  }
  function floatText(x, y, text, color, size) {
    G.floats.push({ x, y, text, color: color || '#FFE9A3', size: size || 17, life: 0.9, age: 0 });
  }

  function updateParticles(dt) {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.age += dt;
      if (p.age >= p.life) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.vx *= 0.96;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i];
      f.age += dt;
      if (f.age >= f.life) { G.floats.splice(i, 1); continue; }
      f.y -= 42 * dt;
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
      g.globalAlpha = clamp(k * 1.6, 0, 1);
      g.font = `700 ${f.size}px "Noto Naskh Arabic","Noto Sans Arabic",Tahoma,sans-serif`;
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

  /* ============================================================= game state */
  const G = {
    mode: 'start',            // start | run | caught | over
    t: 0, speed: 0, dist: 0, meters: 0, coins: 0, gap: 1,
    scroll: 0, shake: 0, flash: 0,
    obstacles: [], pickups: [], parts: [], floats: [],
    spawnTimer: 0, sandwichTimer: 0, lastOverhead: false, lastType: '',
    caughtKind: 0, caughtT: 0, paused: false, trickCd: 0, obsSeq: 0,
    seen: {}, hint: '', hintT: 0, newBest: false,
    player: {
      y: 0, vy: 0, grounded: true, sliding: 0, phase: 0,
      spin: 0, spinT: 0, invuln: 0, stumbleT: 0, airT: 0, tricks: 0
    }
  };

  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------ hints */
  let hintEl = null;
  function showHint(text, secs) {
    if (!hintEl) hintEl = $('hint');
    if (!hintEl) return;
    G.hint = text; G.hintT = secs || 2.0;
    hintEl.textContent = text;
    hintEl.classList.add('show');
  }
  function tickHint(dt) {
    if (G.hintT > 0) {
      G.hintT -= dt;
      if (G.hintT <= 0 && hintEl) hintEl.classList.remove('show');
    }
  }

  /* ============================================================= run control */
  function startRun() {
    G.mode = 'run';
    G.t = 0; G.dist = 0; G.meters = 0; G.coins = 0; G.gap = 1;
    G.obstacles.length = 0; G.pickups.length = 0; G.parts.length = 0; G.floats.length = 0;
    G.speed = T.startSpeed;
    G.spawnTimer = 1.55;
    G.sandwichTimer = rnd(T.sandwichEvery[0], T.sandwichEvery[1]);
    G.lastOverhead = false; G.lastType = '';
    G.caughtT = 0; G.shake = 0; G.flash = 0; G.paused = false;
    G.seen = {}; G.newBest = false;
    const p = G.player;
    p.y = 0; p.vy = 0; p.grounded = true; p.sliding = 0; p.spin = 0; p.spinT = 0;
    p.invuln = 0; p.stumbleT = 0; p.airT = 0; p.tricks = 0;
    hideAllScreens();
    $('hud').classList.remove('hidden');
    updateHud(true);
    Sound.resume();
    Sound.startMusic();
    showHint('دوس تنط', 1.6);
  }

  function caught() {
    if (G.mode !== 'run') return;
    G.mode = 'caught';
    G.caughtT = 0;
    G.caughtKind = G.gap < -0.10 ? 2 : (G.gap < -0.03 ? 1 : 0);
    G.shake = 16; G.flash = 0.55;
    Sound.stopMusic();
    Sound.sfxCaught();
    G.player.sliding = 0;
  }

  function endRun() {
    G.mode = 'over';
    const d = Save.data;
    const coinsThisRun = G.coins;
    d.coins += coinsThisRun;
    d.runs = (d.runs || 0) + 1;
    const meters = Math.round(G.meters);
    if (coinsThisRun > (d.best || 0)) { d.best = coinsThisRun; G.newBest = true; }
    if (meters > (d.bestMeters || 0)) d.bestMeters = meters;
    Save.save();
    showGameOver();
  }

  /* =============================================================== spawning */
  function difficulty() { return clamp(G.t / 70, 0, 1); }

  function gapSeconds() {
    const p = difficulty();
    const base = lerp(T.spawnGapFrom, T.spawnGapTo, p) * rnd(0.94, 1.08);
    /* never let two obstacles be closer than ~120px of street */
    const minSec = 132 / Math.max(120, G.speed);
    return Math.max(base, minSec);
  }

  function pickType() {
    const p = difficulty();
    const bag = [];
    bag.push('pothole', 'pothole');
    bag.push('cart', 'cart');
    bag.push('tuktuk', 'tuktuk');
    bag.push('vendor');
    if (!G.lastOverhead) {
      bag.push('laundry', 'laundry');
      if (p > 0.25) bag.push('awning', 'awning');
    }
    /* avoid the same type twice in a row once the street gets busy */
    let t = pick(bag);
    let guard = 0;
    while (t === G.lastType && guard++ < 4) t = pick(bag);
    return t;
  }

  function spawnObstacle() {
    const type = pickType();
    const d = OBS[type];
    const x = W + (d.w * K) / 2 + 16;
    G.obstacles.push({ id: ++G.obsSeq, type, x, w: d.w, top: d.top, low: d.low, t: 0, hit: false });
    G.lastType = type;
    G.lastOverhead = d.low > 0;

    /* first-time teaching */
    if (!G.seen[type]) {
      G.seen[type] = 1;
      if (d.need === 'slide') showHint('دوس مرتين تتزحلق', 1.9);
      else if (type === 'pothole') showHint('نط على الحفرة', 1.9);
      else showHint('دوس تنط', 1.5);
    }

    /* coins: an arc over ground obstacles, a low line before overheads */
    if (Math.random() < 0.72) {
      if (d.need === 'jump') {
        const n = rndi(3, 5);
        const arcH = d.top * K + 52;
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
          G.pickups.push({
            type: 'coin', x: x + 60 + i * 34,
            y: GROUND - 30, t: 0, ph: rnd(0, 6.28), got: false
          });
        }
      }
    }
  }

  function spawnSandwich() {
    G.pickups.push({
      type: 'sandwich', x: W + 40, y: GROUND - rnd(34, 72),
      t: 0, ph: rnd(0, 6.28), got: false
    });
  }

  /* ============================================================ run update */
  function updateRun(dt) {
    const p = G.player;
    G.t += dt;

    /* speed and distance */
    const slow = p.stumbleT > 0 ? T.hitSlow : 1;
    const baseSpeed = Math.min(T.topSpeed, T.startSpeed + T.speedRamp * G.t);
    G.speed = baseSpeed * slow;
    G.dist += G.speed * dt;
    G.meters = G.dist / 34;
    G.scroll += G.speed * dt;
    Sound.setTempoForSpeed(baseSpeed);

    /* the street closes in */
    G.gap -= (T.gapDecayA + T.gapDecayB * G.t) * dt;

    /* player physics */
    if (!p.grounded) {
      p.vy -= T.gravity * dt;
      p.y += p.vy * dt;
      p.airT += dt;
      if (p.y <= 0) {
        p.y = 0; p.vy = 0; p.grounded = true; p.airT = 0;
        Sound.sfxLand();
        puff(T.runnerX - 4, GROUND, 5, 'rgba(226,210,178,1)', 42);
        if (p.pendingSlide) { p.pendingSlide = false; startSlide(); }
      }
    }
    if (p.sliding > 0) {
      p.sliding -= dt;
      if (p.sliding <= 0) { p.sliding = 0; }
      if (Math.random() < 0.5) puff(T.runnerX - 14, GROUND - 2, 1, 'rgba(226,210,178,1)', 20, 0.3);
    }
    if (p.spinT > 0) {
      p.spinT -= dt;
      const k = 1 - p.spinT / 0.42;
      p.spin = k * Math.PI * 2;
      if (p.spinT <= 0) { p.spin = 0; }
    }
    if (p.invuln > 0) p.invuln -= dt;
    if (p.stumbleT > 0) p.stumbleT -= dt;
    if (G.trickCd > 0) G.trickCd -= dt;

    /* dust while running */
    if (p.grounded && Math.random() < 0.20) {
      puff(T.runnerX - 12, GROUND - 1, 1, 'rgba(226,210,178,0.8)', 16, 0.28);
    }

    /* spawns */
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      spawnObstacle();
      G.spawnTimer = gapSeconds();
    }
    G.sandwichTimer -= dt;
    if (G.sandwichTimer <= 0) {
      spawnSandwich();
      G.sandwichTimer = rnd(T.sandwichEvery[0], T.sandwichEvery[1]);
    }

    /* move + collide obstacles */
    const px = T.runnerX;
    const pBot = GROUND - p.y;
    const pTop = pBot - (p.sliding > 0 ? 26 : 56) * K;
    const pL = px - (p.sliding > 0 ? 16 : 14);
    const pR = px + (p.sliding > 0 ? 16 : 14);

    for (let i = G.obstacles.length - 1; i >= 0; i--) {
      const o = G.obstacles[i];
      o.x -= G.speed * dt;
      o.t += dt;
      if (o.x < -o.w) { G.obstacles.splice(i, 1); continue; }
      if (o.hit) continue;
      /* the visual is generous, the hitbox is not: kids should clip the edge
         and live, not die on a pixel */
      const ow = o.w * K * (o.low > 0 ? 0.50 : 0.62);
      const oL = o.x - ow / 2, oR = o.x + ow / 2;
      const oTop = GROUND - o.top * K * 0.86;
      const oBot = o.low > 0 ? GROUND - o.low * K : GROUND;
      if (pR > oL && pL < oR && pBot > oTop && pTop < oBot) {
        o.hit = true;
        onHit(o);
      }
    }

    /* pickups */
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const k = G.pickups[i];
      k.x -= G.speed * dt;
      k.t += dt;
      if (k.x < -40) { G.pickups.splice(i, 1); continue; }
      if (k.got) continue;
      const cy = k.y;
      if (Math.abs(k.x - px) < 30 && cy > pTop - 22 && cy < pBot + 18) {
        k.got = true;
        if (k.type === 'coin') {
          G.coins += T.coinValue;
          sparkle(k.x, k.y, 5);
          floatText(k.x, k.y - 12, '+1', '#FFE9A3', 16);
          Sound.sfxCoin();
        } else {
          G.gap = Math.min(1, G.gap + T.gapOnSandwich);
          sparkle(k.x, k.y, 10);
          floatText(k.x, k.y - 16, 'نفسك رجع', '#B6E8A0', 17);
          Sound.sfxSandwich();
          G.flash = 0.25;
        }
        G.pickups.splice(i, 1);
      }
    }

    if (G.gap <= 0) caught();
    updateHud(false);
  }

  function onHit(o) {
    const p = G.player;
    if (p.invuln > 0) return;
    p.invuln = T.hitInvuln;
    p.stumbleT = T.hitSlowTime;
    G.gap -= T.gapOnHit;
    G.shake = 11;
    G.flash = 0.45;
    Sound.sfxHit();
    puff(o.x, GROUND - 30, 8, 'rgba(255,236,200,1)', 90, 0.45);
    floatText(T.runnerX + 6, GROUND - 78, 'آه!', '#FF9B7A', 20);
    if (G.gap <= 0) caught();
  }

  /* ============================================================ render world */
  function drawGround() {
    /* sidewalk behind the runner */
    g.fillStyle = '#C9A87C';
    g.fillRect(0, GROUND - 24, W, 20);
    g.fillStyle = '#B69368';
    const tile = 46;
    let off = -(G.scroll % tile);
    for (let x = off; x < W; x += tile) g.fillRect(x, GROUND - 24, 1.5, 20);
    /* curb */
    g.fillStyle = '#A98B62';
    g.fillRect(0, GROUND - 4, W, 5);
    /* asphalt */
    g.fillStyle = '#4A4038';
    g.fillRect(0, GROUND + 1, W, H - GROUND);
    /* asphalt texture: seams and patches */
    const seam = 150;
    off = -(G.scroll % seam);
    for (let x = off; x < W + seam; x += seam) {
      g.fillStyle = 'rgba(30,25,21,0.35)';
      g.fillRect(x, GROUND + 1, 2, H - GROUND);
    }
    const crack = 97;
    off = -((G.scroll * 1.0) % crack);
    for (let x = off, i = 0; x < W + crack; x += crack, i++) {
      g.strokeStyle = 'rgba(28,23,20,0.45)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, GROUND + 8);
      g.lineTo(x + 9, GROUND + 20);
      g.lineTo(x + 4, GROUND + 32);
      g.stroke();
    }
    /* warm light band on the road */
    g.fillStyle = 'rgba(255,205,150,0.10)';
    g.fillRect(0, GROUND + 1, W, 16);
    /* bottom depth fade */
    g.fillStyle = 'rgba(28,20,14,0.30)';
    g.fillRect(0, H - 70, W, 70);
  }

  /* Three separate lanes. They never share ground: each one sits in its own
     depth band (feet higher on screen = further back) at its own scale, so the
     uncle, the slipper and the donkey stay three readable people at any
     chase level instead of merging into a crowd. */
  function chaserLayout() {
    const back = clamp(1 - G.gap, 0, 1);
    /* a diagonal queue: each one is further back in depth (higher feet, smaller
       scale, a touch dimmer) and in his own lane, so all three stay readable
       even when they are on top of you. */
    return [
      { kind: 0, x: 6 + back * 88,   lift: 0,  s: 0.88 + back * 0.04, dim: 1 },
      { kind: 2, x: -34 + back * 84, lift: 21, s: 0.72 + back * 0.03, dim: 0.98 },
      { kind: 1, x: -70 + back * 84, lift: 42, s: 0.76 + back * 0.03, dim: 0.95 }
    ];
  }

  function drawChasers() {
    const list = chaserLayout();
    const phase = G.dist * 0.055;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (c.x < -95) continue;
      const feet = GROUND - c.lift;
      /* shadow */
      g.fillStyle = 'rgba(50,30,18,0.16)';
      g.beginPath();
      g.ellipse(c.x, feet + 2, 20 * c.s * K, 4.6 * c.s * K, 0, 0, 7);
      g.fill();
      /* a hair darker the further back, for depth */
      drawChaser(c.kind, c.x, feet, c.s * K, phase + i * 1.1, G.t, c.dim);
    }
  }

  function drawPlayer() {
    const p = G.player;
    const feetY = GROUND - p.y;
    let pose = 'run';
    if (p.sliding > 0) pose = 'slide';
    else if (!p.grounded) pose = p.vy > 0 ? 'jump' : 'fall';
    else if (G.mode === 'start' || G.mode === 'over') pose = 'idle';
    const phase = p.grounded && pose === 'run' ? G.dist * 0.058 : G.dist * 0.02;

    /* shadow shrinks with height */
    const k = clamp(1 - p.y / 190, 0.35, 1);
    g.fillStyle = `rgba(50,30,18,${0.26 * k})`;
    g.beginPath();
    g.ellipse(T.runnerX, GROUND + 3, 20 * k * K, 5.4 * k * K, 0, 0, 7);
    g.fill();

    /* hit blink */
    let alpha = 1;
    if (p.invuln > 0) alpha = (Math.floor(p.invuln * 14) % 2) ? 0.45 : 1;
    drawRunner(T.runnerX, feetY, K, currentChar(), pose, phase, p.spin, alpha);
  }

  function drawSpeedLines() {
    const k = clamp((G.speed - 300) / 130, 0, 1);
    if (k <= 0.02) return;
    g.strokeStyle = `rgba(255,244,220,${0.10 * k})`;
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
    g.save();
    if (G.shake > 0.2) {
      const s = G.shake;
      g.translate(rnd(-s, s), rnd(-s, s));
    }

    /* sky */
    g.fillStyle = skyGrad;
    g.fillRect(-20, -20, W + 40, GROUND + 30);
    /* sun */
    const sx = W * 0.76, sy = H * 0.155;
    g.fillStyle = sunGrad;
    g.beginPath(); g.arc(sx, sy, 120, 0, 7); g.fill();
    g.fillStyle = '#FFF3C8';
    g.beginPath(); g.arc(sx, sy, 26, 0, 7); g.fill();

    /* parallax strips */
    blitLayer(BG.far, G.scroll, 0.10, GROUND - 18, 0.9);
    blitLayer(BG.mid, G.scroll, 0.30, GROUND - 12);
    blitLayer(BG.near, G.scroll, 0.58, GROUND - 6);

    /* a soft band behind the running lane so the action reads first */
    g.fillStyle = laneGrad;
    g.fillRect(0, GROUND - 150, W, 180);

    drawGround();

    /* world entities */
    for (const o of G.obstacles) drawObstacle(o);
    for (const k of G.pickups) {
      if (k.type === 'coin') drawCoin(k.x, k.y, k.t, k.ph);
      else drawSandwich(k.x, k.y, k.t);
    }

    drawSpeedLines();
    drawChasers();
    drawPlayer();

    /* during the catch, the nearest chaser grabs you */
    if (G.mode === 'caught') {
      const k = clamp(G.caughtT / 0.55, 0, 1);
      const c = chaserLayout()[0];
      const gx = lerp(c.x, T.runnerX - 22, k);
      drawChaser(c.kind, gx, GROUND - c.lift, c.s * K * 1.02, G.dist * 0.02, G.t, 1);
    }

    drawParticles();
    drawFloats();

    /* flash */
    if (G.flash > 0) {
      g.fillStyle = `rgba(255,120,80,${G.flash * 0.5})`;
      g.fillRect(-20, -20, W + 40, H + 40);
    }

    g.restore();

    /* red edge when they are close */
    const danger = clamp((0.34 - G.gap) / 0.34, 0, 1);
    if (danger > 0.01 && G.mode === 'run') {
      g.globalAlpha = 0.45 * danger * (0.75 + 0.25 * Math.sin(G.t * 9));
      g.fillStyle = dangerGrad;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
  }

  /* ================================================================= input */
  let lastTapAt = -1;

  function doJump() {
    const p = G.player;
    if (!p.grounded) return;
    p.grounded = false;
    p.vy = -T.jumpV;
    p.airT = 0;
    p.sliding = 0;
    Sound.sfxJump();
    puff(T.runnerX - 6, GROUND - 2, 4, 'rgba(232,216,180,1)', 46);
  }

  function startSlide(force) {
    const p = G.player;
    if (p.sliding > 0) return;
    if (!p.grounded) {
      /* just took off: drop straight down and slide on landing. Deeper into
         the jump this is a trick instead, so fast double taps never kill you. */
      if (force || p.airT < 0.16) {
        p.vy = -1500;
        p.pendingSlide = true;
        Sound.sfxSlide();
      } else {
        doTrick();
      }
      return;
    }
    p.sliding = T.slideTime;
    Sound.sfxSlide();
    puff(T.runnerX - 16, GROUND - 3, 5, 'rgba(232,216,180,1)', 60, 0.4);
  }

  function doTrick() {
    const p = G.player;
    if (p.grounded || G.trickCd > 0) return;
    p.spinT = 0.42;
    p.tricks++;
    G.trickCd = 0.55;
    Sound.sfxTap();
    puff(T.runnerX, GROUND - p.y - 20, 4, 'rgba(255,236,200,1)', 70, 0.35);
  }

  function handleTap(x, y) {
    if (G.mode !== 'run') return;
    if (G.paused) { G.paused = false; return; }
    const now = performance.now() / 1000;
    const isDouble = (now - lastTapAt) < 0.30;
    lastTapAt = now;
    const p = G.player;

    if (y > H * 0.70) { startSlide(true); return; }  /* thumb-zone slide */
    if (isDouble) { startSlide(false); return; }     /* tap twice: slide or dive */
    if (p.sliding > 0) { doJump(); return; }       /* cancel slide into a hop */
    if (p.grounded) { doJump(); return; }
    doTrick();
  }

  function bindInput() {
    const app = $('app');
    const onStart = (e) => {
      if (G.mode !== 'run') return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if (e.cancelable) e.preventDefault();
      handleTap(t.clientX, t.clientY);
    };
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      app.addEventListener('touchstart', onStart, { passive: false });
    } else {
      app.addEventListener('mousedown', onStart);
    }
    /* keep the page from scrolling or zooming on the play surface */
    app.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    app.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  /* =================================================================== HUD */
  const hudCache = { coins: -1, meters: -1, gap: -1, cls: '' };
  let breathEl = null;

  function updateHud(force) {
    if (!breathEl) breathEl = $('breath-fill');
    if (G.coins !== hudCache.coins) {
      hudCache.coins = G.coins;
      $('hud-coins').textContent = G.coins;
    }
    const m = Math.floor(G.meters);
    if (m !== hudCache.meters) {
      hudCache.meters = m;
      $('hud-meters').textContent = m;
    }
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

  /* =============================================================== screens */
  const SCREENS = ['screen-start', 'screen-over', 'screen-chars', 'screen-unlock'];
  function hideAllScreens() {
    for (const id of SCREENS) $(id).classList.add('hidden');
  }
  function showScreen(id) {
    hideAllScreens();
    $(id).classList.remove('hidden');
  }

  const CATCH_LINES = [
    'هات العيش يا واد!',
    'الأذان أذّن وإنت لسه في الشارع',
    'العم حمدي مسكك من قفاك',
    'حتى الحمار كان أسرع منك',
    'الشارع كله شافك',
    'العيش برد والطعمية سخنة',
    'جريت كده ليه يا ابني؟'
  ];

  function affordableChar() {
    const d = Save.data;
    for (const c of CHARS) {
      if (!d.unlocked.includes(c.id) && d.coins >= c.price) return c;
    }
    return null;
  }

  function showStart() {
    G.mode = 'start';
    G.gap = 1;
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
    $('over-coins').textContent = G.coins;
    $('over-meters').textContent = Math.round(G.meters);
    $('over-time').textContent = G.t.toFixed(0);
    $('over-line').textContent = pick(CATCH_LINES);
    const d = Save.data;
    $('over-best').innerHTML = (G.newBest ? 'أحسن جيم ليك! ' : '') +
      'أحسن جيم: <b>' + d.best + '</b> جنيه · <b>' + (d.bestMeters || 0) + '</b> متر';
    const nudge = $('over-nudge');
    const c = affordableChar();
    if (c) {
      nudge.classList.remove('hidden');
      nudge.textContent = 'بقى معاك فلوس تفتح ' + c.name + ' — افتحه من الشخصيات';
    } else {
      nudge.classList.add('hidden');
    }
    updateWallet();
  }

  function updateWallet() {
    const w = $('wallet-coins');
    if (w) w.textContent = Save.data.coins;
  }

  function drawCharArt(cv, ch, size) {
    const c2 = cv.getContext('2d');
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, cv.width, cv.height);
    const prev = g;
    g = c2;
    const s = size / 96;
    c2.setTransform(s, 0, 0, s, 0, 0);
    /* soft ground */
    c2.fillStyle = 'rgba(255,240,210,0.10)';
    c2.beginPath(); c2.ellipse(48, 84, 26, 6, 0, 0, 7); c2.fill();
    drawRunner(48, 82, 1.05, ch, 'idle', 0.6, 0);
    g = prev;
  }

  function buildCharCards() {
    const box = $('cards');
    box.innerHTML = '';
    const d = Save.data;
    for (const ch of CHARS) {
      const unlocked = d.unlocked.includes(ch.id);
      const selected = d.selected === ch.id;
      const canBuy = unlocked || d.coins >= ch.price;
      const card = document.createElement('div');
      card.className = 'card' + (selected ? ' selected' : '') +
        (!unlocked ? ' locked' : '') + (canBuy && !unlocked ? ' ready' : '');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');

      const cv = document.createElement('canvas');
      cv.className = 'card-art';
      cv.width = 96; cv.height = 96;
      card.appendChild(cv);

      const name = document.createElement('div');
      name.className = 'card-name';
      name.textContent = ch.name;
      card.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'card-desc';
      desc.textContent = ch.desc;
      card.appendChild(desc);

      if (unlocked) {
        if (selected) {
          const b = document.createElement('div');
          b.className = 'card-badge';
          b.textContent = 'مختار';
          card.appendChild(b);
        }
      } else {
        const price = document.createElement('div');
        price.className = 'card-price';
        price.innerHTML = '<span class="coin-ico"></span>' + ch.price;
        card.appendChild(price);
        const prog = document.createElement('div');
        prog.className = 'card-prog';
        const pct = clamp(d.coins / ch.price, 0, 1) * 100;
        prog.innerHTML = '<i style="width:' + pct.toFixed(1) + '%"></i>';
        card.appendChild(prog);
      }

      card.addEventListener('click', () => onCardClick(ch, unlocked));
      box.appendChild(card);
      /* draw after the card is in the DOM so fonts/metrics are settled */
      requestAnimationFrame(() => drawCharArt(cv, ch, 96));
    }
  }

  function onCardClick(ch, unlocked) {
    const d = Save.data;
    if (unlocked) {
      d.selected = ch.id;
      Save.save();
      Sound.sfxTap();
      buildCharCards();
      return;
    }
    if (d.coins >= ch.price) {
      d.coins -= ch.price;
      d.unlocked.push(ch.id);
      d.selected = ch.id;
      Save.save();
      Sound.sfxUnlock();
      showUnlock(ch);
    } else {
      const need = ch.price - d.coins;
      Sound.sfxTap();
      const w = $('wallet-coins');
      if (w) {
        w.textContent = need + ' جنيه كمان';
        setTimeout(() => { w.textContent = Save.data.coins; }, 1400);
      }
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

  function showChars() {
    G.mode = 'chars';
    $('hud').classList.add('hidden');
    showScreen('screen-chars');
    updateWallet();
    buildCharCards();
  }

  /* ================================================================== loop */
  let lastTs = 0;

  function step(dt) {
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 46);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.4);
    updateParticles(dt);
    tickHint(dt);

    if (G.mode === 'run') {
      if (!G.paused) updateRun(dt);
    } else if (G.mode === 'start') {
      G.scroll += 44 * dt;
      G.dist += 44 * dt;
      G.t += dt * 0.2;
      G.gap = 1;
      if (Math.random() < 0.06) puff(T.runnerX - 10, GROUND - 1, 1, 'rgba(232,216,180,0.7)', 12, 0.4);
    } else if (G.mode === 'caught') {
      G.caughtT += dt;
      G.scroll += 8 * dt;
      if (G.caughtT > 1.15) endRun();
    } else if (G.mode === 'over' || G.mode === 'chars') {
      G.scroll += 10 * dt;
    }
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    let raw = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!isFinite(raw) || raw < 0) raw = 0.016;
    const dt = Math.min(raw, T.maxDt);
    step(dt);
    render();

    /* auto-quality: only while a run is on, and only ever a few steps */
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

  /* ================================================================ wiring */
  function wireButtons() {
    $('btn-play').addEventListener('click', () => { Sound.resume(); Sound.sfxTap(); startRun(); });
    $('btn-again').addEventListener('click', () => { Sound.resume(); Sound.sfxTap(); startRun(); });
    $('btn-home').addEventListener('click', () => { Sound.sfxTap(); showStart(); });
    $('btn-chars').addEventListener('click', () => { Sound.sfxTap(); showChars(); });
    $('btn-chars2').addEventListener('click', () => { Sound.sfxTap(); showChars(); });
    $('btn-chars-back').addEventListener('click', () => {
      Sound.sfxTap();
      if (G.mode === 'over') showGameOver();
      else showStart();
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
    bindInput();
    wireButtons();
    showStart();
    window.addEventListener('resize', () => { resize(); });
    window.addEventListener('orientationchange', () => setTimeout(resize, 220));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (G.mode === 'run') { G.paused = true; showHint('دوس تكمل', 3.0); }
        Sound.stopMusic();
      } else if (G.mode === 'run' && !G.paused) {
        Sound.startMusic();
      }
    });
    requestAnimationFrame(frame);

    /* PWA */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* offline shell unavailable */ });
      });
    }
  }

  /* ------------------------------------------------------- read-only debug */
  window.__RUN = {
    version: '1.0.0',
    state() {
      const p = G.player;
      return {
        mode: G.mode, t: +G.t.toFixed(2), speed: +G.speed.toFixed(1),
        gap: +G.gap.toFixed(3), coins: G.coins, meters: +G.meters.toFixed(1),
        player: {
          x: T.runnerX, feetY: +(GROUND - p.y).toFixed(1), y: +p.y.toFixed(1),
          grounded: p.grounded, sliding: p.sliding > 0, spinning: p.spinT > 0,
          invuln: p.invuln > 0
        },
        ground: GROUND, w: W, h: H,
        obstacles: G.obstacles.map(o => ({
          id: o.id, type: o.type, x: +o.x.toFixed(1), w: o.w, top: o.top, low: o.low, hit: o.hit
        })),
        pickups: G.pickups.map(k => ({ type: k.type, x: +k.x.toFixed(1), y: +k.y.toFixed(1) })),
        save: { coins: Save.data.coins, unlocked: Save.data.unlocked.slice(), selected: Save.data.selected, best: Save.data.best }
      };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
