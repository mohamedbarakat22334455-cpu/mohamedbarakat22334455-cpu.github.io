(function () {
  'use strict';

  /* ============================================================
     طريق العرب v2 — data, config, storage, audio, layout
     ============================================================ */

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  /* ---------------- shared leaderboard config ----------------
     Leave LEADERBOARD_URL empty to run fully local.
     Set it to the base URL of the small JSON API (see README):
       LEADERBOARD_URL = 'https://barakat11.pythonanywhere.com/api'
     The client then uses GET  <base>/leaderboard?limit=20
     and POST <base>/leaderboard  (see docs in README.md).
     Any network failure falls back to the local board silently.
  ------------------------------------------------------------ */
  const CONFIG = {
    LEADERBOARD_URL: 'https://barakat11.pythonanywhere.com/api',
    VERSION: '2.1'
  };

  /* ---------------- cities (route) ---------------- */
  const CITIES = [
    { id: 'cairo', name: 'القاهرة', country: 'مصر', target: 2400, tag: 'قلب البلد',
      sky: '#ffd79a', sky2: '#ffb267', ground: '#e9c48d', ground2: '#d9ae74', road: '#4a4f5c',
      decor: ['pyramid', 'palm', 'house', 'minaret'], sea: 0, accent: '#e08a2e' },
    { id: 'alex', name: 'الإسكندرية', country: 'مصر', target: 2800, tag: 'كورنيش البحر',
      sky: '#c4e9ff', sky2: '#8ecdf0', ground: '#e7d3a8', ground2: '#d6be8d', road: '#464b58',
      decor: ['palm', 'boat', 'house', 'minaret'], sea: -1, accent: '#2a8fd0' },
    { id: 'amman', name: 'عمّان', country: 'الأردن', target: 3100, tag: 'تلال حجرية',
      sky: '#ffd9b0', sky2: '#f0a173', ground: '#d9b98f', ground2: '#c5a077', road: '#4d525e',
      decor: ['house', 'palm', 'hill', 'arch'], sea: 0, accent: '#b8794a' },
    { id: 'beirut', name: 'بيروت', country: 'لبنان', target: 3300, tag: 'كورنيش المتوسط',
      sky: '#d6e9ff', sky2: '#a6c6ee', ground: '#e4d5b6', ground2: '#d2c19e', road: '#454a57',
      decor: ['tower', 'palm', 'boat', 'minaret'], sea: -1, accent: '#c4485f' },
    { id: 'baghdad', name: 'بغداد', country: 'العراق', target: 3550, tag: 'دجلة والنخيل',
      sky: '#ffdcae', sky2: '#eda36a', ground: '#ddc294', ground2: '#c9a97b', road: '#4c5059',
      decor: ['palm', 'minaret', 'house', 'arch'], sea: 0, accent: '#8f6a3a' },
    { id: 'kuwait', name: 'الكويت', country: 'الكويت', target: 3750, tag: 'أبراج الخليج',
      sky: '#cdeaff', sky2: '#95cdec', ground: '#e8d6b2', ground2: '#d4bf95', road: '#444a56',
      decor: ['tower', 'palm', 'dune', 'minaret'], sea: 1, accent: '#3f8f7a' },
    { id: 'riyadh', name: 'الرياض', country: 'السعودية', target: 3950, tag: 'طريق الصحراء',
      sky: '#ffe0a8', sky2: '#ffb877', ground: '#f0cf96', ground2: '#dfba80', road: '#4a4e59',
      decor: ['dune', 'tower', 'palm', 'minaret'], sea: 0, accent: '#3aa06a' },
    { id: 'jeddah', name: 'جدة', country: 'السعودية', target: 4150, tag: 'البحر الأحمر',
      sky: '#c8ecff', sky2: '#8fd0ee', ground: '#ead9b4', ground2: '#d9c39a', road: '#464b57',
      decor: ['palm', 'tower', 'boat', 'minaret'], sea: 1, accent: '#1f9ec2' },
    { id: 'doha', name: 'الدوحة', country: 'قطر', target: 4350, tag: 'أبراج الخليج',
      sky: '#cdefff', sky2: '#93d3f0', ground: '#e8d8b6', ground2: '#d5c299', road: '#444a56',
      decor: ['tower', 'palm', 'dune', 'boat'], sea: 1, accent: '#8a3f7a' },
    { id: 'manama', name: 'المنامة', country: 'البحرين', target: 4550, tag: 'جزيرة اللؤلؤ',
      sky: '#d2f0ff', sky2: '#9ad6ee', ground: '#e9dab8', ground2: '#d6c49c', road: '#434955',
      decor: ['tower', 'boat', 'palm', 'house'], sea: 1, accent: '#c76a4f' },
    { id: 'dubai', name: 'دبي', country: 'الإمارات', target: 4750, tag: 'أطول الأبراج',
      sky: '#d9f0ff', sky2: '#a0d2ee', ground: '#ecd9b2', ground2: '#d9c295', road: '#3f4552',
      decor: ['tower', 'palm', 'boat', 'dune'], sea: 1, accent: '#c9483f' },
    { id: 'muscat', name: 'مسقط', country: 'عُمان', target: 4950, tag: 'جبال وبحر',
      sky: '#e6dcff', sky2: '#b3a2e6', ground: '#e3cba6', ground2: '#d0b58a', road: '#454b57',
      decor: ['hill', 'palm', 'boat', 'arch'], sea: 1, accent: '#5a4f9e' },
    { id: 'khartoum', name: 'الخرطوم', country: 'السودان', target: 5150, tag: 'ملتقى النيلين',
      sky: '#ffe4c0', sky2: '#e8a878', ground: '#e0c79b', ground2: '#cbaa7e', road: '#4b4f5a',
      decor: ['palm', 'house', 'dune', 'minaret'], sea: 0, accent: '#a8742f' },
    { id: 'tunis', name: 'تونس', country: 'تونس', target: 5350, tag: 'المدينة العتيقة',
      sky: '#e8e2ff', sky2: '#b8b0e8', ground: '#e6d5b4', ground2: '#d3c096', road: '#464c58',
      decor: ['house', 'arch', 'palm', 'minaret'], sea: 1, accent: '#4a6fb5' },
    { id: 'algiers', name: 'الجزائر', country: 'الجزائر', target: 5550, tag: 'البيضاء',
      sky: '#d8ecff', sky2: '#a4c8ea', ground: '#e5d7b8', ground2: '#d2c199', road: '#454a56',
      decor: ['house', 'tower', 'boat', 'hill'], sea: -1, accent: '#2f7f9e' },
    { id: 'rabat', name: 'الرباط', country: 'المغرب', target: 5750, tag: 'برج الحسن',
      sky: '#ffe6c8', sky2: '#f0b98a', ground: '#e8d3ae', ground2: '#d4bd92', road: '#464b57',
      decor: ['arch', 'palm', 'house', 'minaret'], sea: -1, accent: '#b5533c' }
  ];

  CITIES.forEach((c, i) => {
    c.index = i;
    c.coinGoal = 10 + i * 2;
    c.hitGoal = Math.max(1, 5 - Math.floor(i / 4));
    c.stars = 0;
  });

  /* ---------------- cars ---------------- */
  const CARS = [
    { id: 'lada', name: 'سيارة قديمة', cost: 0, top: 33, accel: 13, handling: 2.5, tank: 100,
      color: '#c8543a', desc: 'بداية متواضعة لكنها تصمد' },
    { id: 'taxi', name: 'تاكسي القاهرة', cost: 700, top: 36, accel: 15, handling: 3.0, tank: 106,
      color: '#e8b62a', desc: 'خفيف وسريع في الزحمة' },
    { id: 'pickup', name: 'بيك أب', cost: 1500, top: 39, accel: 16, handling: 2.9, tank: 132,
      color: '#3f7f6a', desc: 'خزان كبير وطريق طويل' },
    { id: 'coupe', name: 'كوبيه رياضية', cost: 3000, top: 45, accel: 20, handling: 3.6, tank: 108,
      color: '#2f6bd8', desc: 'تحكم حاد وسرعة عالية' },
    { id: 'suv', name: 'دفع رباعي صحراوي', cost: 4500, top: 42, accel: 18, handling: 3.2, tank: 150,
      color: '#b5722e', desc: 'يبتلع الكثبان والحفر' },
    { id: 'limo', name: 'ليموزين الخليج', cost: 6000, top: 48, accel: 21, handling: 3.4, tank: 120,
      color: '#1f2a3c', desc: 'فخامة على الطريق السريع' },
    { id: 'hyper', name: 'سيارة خارقة', cost: 9000, top: 55, accel: 25, handling: 4.2, tank: 124,
      color: '#8e3fd8', desc: 'أسطورة الطرق العربية' },
    { id: 'legend', name: 'أسطورة الصحراء', cost: 14000, top: 62, accel: 30, handling: 4.8, tank: 140,
      color: '#d4322f', desc: 'لا شيء يوقفها' }
  ];

  const UPGRADES = [
    { id: 'engine', name: 'محرك', desc: 'سرعة قصوى وتسارع', max: 3, base: 320 },
    { id: 'grip', name: 'تحكم', desc: 'استجابة أوضح للتوجيه', max: 3, base: 280 },
    { id: 'tank', name: 'خزان', desc: 'وقود أكثر لكل جولة', max: 3, base: 300 }
  ];

  function upgradeCost(car, up, level) {
    return Math.round((up.base + car.cost * 0.06) * (level + 1));
  }

  function carStats(carId) {
    const car = carById(carId);
    const u = (save.upgrades && save.upgrades[car.id]) || {};
    const e = u.engine || 0, g = u.grip || 0, t = u.tank || 0;
    return {
      top: car.top + e * 2.6,
      accel: car.accel + e * 2,
      handling: car.handling + g * 0.45,
      tank: car.tank + t * 18,
      color: car.color
    };
  }

  /* ---------------- storage ---------------- */
  const SAVE_KEY = 'arabdrive.save.v2';
  const OLD_KEY = 'arabdrive.save.v1';
  const DEFAULT_SAVE = {
    points: 0, best: 0, owned: ['lada'], car: 'lada',
    stage: 0, maxStage: 0, board: [], sound: true, music: true, name: '', quality: 'auto',
    stars: {}, upgrades: {}, v: 2
  };
  let memSave = null;

  function readKey(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function loadSave() {
    let raw = readKey(SAVE_KEY);
    if (!raw && memSave) return JSON.parse(JSON.stringify(memSave));
    let data = {};
    try { data = JSON.parse(raw || '{}') || {}; } catch (e) { data = {}; }
    const s = Object.assign({}, DEFAULT_SAVE, data);
    if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['lada'];
    if (!Array.isArray(s.board)) s.board = [];
    if (!s.stars || typeof s.stars !== 'object') s.stars = {};
    if (!s.upgrades || typeof s.upgrades !== 'object') s.upgrades = {};
    // migrate v1 progress once
    if (!raw) {
      const old = readKey(OLD_KEY);
      if (old) {
        try {
          const o = JSON.parse(old) || {};
          s.points = Math.max(s.points, o.points || 0);
          s.best = Math.max(s.best, o.best || 0);
          if (Array.isArray(o.owned)) o.owned.forEach((id) => { if (CARS.some((c) => c.id === id) && s.owned.indexOf(id) < 0) s.owned.push(id); });
          if (o.car && CARS.some((c) => c.id === o.car)) s.car = o.car;
          s.stage = Math.min(o.stage || 0, CITIES.length - 1);
          s.maxStage = Math.max(s.maxStage, s.stage);
          if (Array.isArray(o.board)) s.board = o.board;
          if (typeof o.name === 'string') s.name = o.name;
        } catch (e) {}
      }
    }
    return s;
  }
  let save = loadSave();
  function persist() {
    memSave = save;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ }
  }
  const carById = (id) => CARS.find((c) => c.id === id) || CARS[0];
  const cityById = (i) => CITIES[clamp(i, 0, CITIES.length - 1)];
  const totalStars = () => Object.keys(save.stars).reduce((n, k) => n + (save.stars[k] || 0), 0);
  const cityStars = (i) => save.stars[i] || 0;
  const cityUnlocked = (i) => i === 0 || cityStars(i - 1) > 0 || i <= (save.maxStage || 0);

  /* ---------------- quality / performance ---------------- */
  const Q = {
    mode: (save.quality === 'high' || save.quality === 'fast') ? save.quality : 'auto',
    level: 1,            /* 2 = high, 1 = mid, 0 = fast */
    auto: save.quality !== 'high' && save.quality !== 'fast',
    ema: 16.7, bad: 0, good: 0, cooldown: 0
  };
  if (Q.mode === 'high') Q.level = 2;
  if (Q.mode === 'fast') Q.level = 0;
  const dprCap = () => (Q.level >= 2 ? 2 : (Q.level === 1 ? 1.5 : 1.25));
  const isFast = () => Q.level === 0;
  const isMid = () => Q.level <= 1;
  function applyQuality(mode) {
    Q.mode = mode;
    Q.auto = mode === 'auto';
    Q.level = mode === 'fast' ? 0 : (mode === 'high' ? 2 : 1);
    Q.ema = 16.7; Q.bad = 0; Q.good = 0; Q.cooldown = 0;
    save.quality = mode;
    persist();
    resize();
    syncQualityButtons();
    toast(mode === 'fast' ? 'وضع سريع' : (mode === 'high' ? 'وضع عالي' : 'جودة تلقائية'));
  }
  function syncQualityButtons() {
    const btns = document.querySelectorAll('.q-btn');
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('active', btns[i].getAttribute('data-q') === Q.mode);
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    const b = t && t.closest ? t.closest('.q-btn') : null;
    if (!b) return;
    const m = b.getAttribute('data-q');
    if (m && m !== Q.mode) applyQuality(m);
  });

  /* ---------------- audio ---------------- */
  const Sound = {
    ctx: null, master: null, musicBus: null, sfxBus: null,
    on: save.sound !== false, musicOn: save.music !== false,
    engine: null, engineGain: null, engineFilter: null, engineOsc2: null,
    musicTimer: null, nextNote: 0, step: 0, musicLevel: 0.09,
    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        const c = new AC();
        this.ctx = c;
        this.master = c.createGain();
        this.master.gain.value = this.on ? 0.9 : 0;
        this.master.connect(c.destination);
        this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.85; this.sfxBus.connect(this.master);
        this.musicBus = c.createGain(); this.musicBus.gain.value = 0.0; this.musicBus.connect(this.master);
        this.startEngine();
      } catch (e) { this.ctx = null; }
      return this.ctx;
    },
    resume() {
      const c = this.init();
      if (c && c.state === 'suspended') c.resume();
    },
    setEnabled(v) {
      this.on = !!v;
      save.sound = this.on;
      if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.05);
      if (!this.on) this.stopMusic(); else if (this.musicOn) this.startMusic();
    },
    setMusic(v) {
      this.musicOn = !!v;
      save.music = this.musicOn;
      if (this.musicOn && this.on) this.startMusic(); else this.stopMusic();
    },

    /* --- engine drone --- */
    startEngine() {
      const c = this.ctx;
      if (!c || this.engine) return;
      const g = c.createGain(); g.gain.value = 0.0;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 6;
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
      const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 61.5;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      o1.connect(f); o2.connect(g2); g2.connect(f);
      f.connect(g); g.connect(this.sfxBus);
      o1.start(); o2.start();
      this.engine = o1; this.engineOsc2 = o2;
      this.engineGain = g; this.engineFilter = f;
    },
    setEngine(ratio, active) {
      if (!this.ctx || !this.engineGain) return;
      const t = this.ctx.currentTime;
      const r = clamp(ratio, 0, 1.4);
      const target = active ? 0.035 + r * 0.045 : 0;
      this.engineGain.gain.setTargetAtTime(target, t, 0.12);
      const f = 48 + r * 105;
      this.engine.frequency.setTargetAtTime(f, t, 0.1);
      this.engineOsc2.frequency.setTargetAtTime(f * 1.01, t, 0.1);
      this.engineFilter.frequency.setTargetAtTime(320 + r * 700, t, 0.12);
    },

    /* --- short effects --- */
    blip(freq, dur, type, gain, slide) {
      if (!this.on) return;
      const c = this.init(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), c.currentTime + dur);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.09, c.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g); g.connect(this.sfxBus);
      o.start(); o.stop(c.currentTime + dur + 0.02);
    },
    noise(dur, gain, cutoff) {
      if (!this.on) return;
      const c = this.init(); if (!c) return;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff || 900;
      const g = c.createGain(); g.gain.value = gain || 0.3;
      src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start();
    },
    coin() { this.blip(880, 0.10, 'triangle', 0.07, 1.6); },
    fuel() { this.blip(320, 0.16, 'sine', 0.09, 1.9); },
    crash() { this.noise(0.24, 0.34, 900); this.blip(90, 0.2, 'sine', 0.10, 0.5); },
    nitro() { this.blip(170, 0.36, 'sawtooth', 0.05, 3.2); },
    tap() { this.blip(520, 0.05, 'sine', 0.04); },
    arrive() {
      this.blip(660, 0.12, 'sine', 0.08);
      setTimeout(() => this.blip(880, 0.12, 'sine', 0.08), 110);
      setTimeout(() => this.blip(1170, 0.22, 'sine', 0.08), 220);
    },

    /* --- Arabic-flavoured music bed (maqam Hijaz, procedural) --- */
    startMusic() {
      if (!this.on || !this.musicOn) return;
      const c = this.init(); if (!c) return;
      if (this.musicTimer) return;
      this.musicBus.gain.setTargetAtTime(this.musicLevel, c.currentTime, 0.6);
      this.nextNote = c.currentTime + 0.1;
      this.step = 0;
      this.musicTimer = setInterval(() => this.schedule(), 90);
    },
    stopMusic() {
      if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
      if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    },
    schedule() {
      const c = this.ctx;
      if (!c) return;
      const spb = 60 / 92;           // 92 BPM
      const stepDur = spb / 2;       // eighth notes
      while (this.nextNote < c.currentTime + 0.25) {
        this.playStep(this.step, this.nextNote, stepDur);
        this.step = (this.step + 1) % 32;
        this.nextNote += stepDur;
      }
    },
    playStep(step, when, dur) {
      const c = this.ctx;
      // Hijaz on D: D Eb F# G A Bb C
      const mel = [293.66, 311.13, 369.99, 392.00, 440.00, 466.16, 523.25];
      const pat = [0, -1, 2, 3, -1, 2, 1, -1, 3, -1, 4, 3, -1, 2, 0, -1,
                   2, -1, 3, 4, -1, 3, 2, -1, 1, -1, 2, 0, -1, -1, -1, -1];
      const idx = pat[step];
      if (idx >= 0) {
        const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
        o.type = 'triangle';
        o.frequency.value = mel[idx];
        f.type = 'lowpass'; f.frequency.value = 1800;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.16, when + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur * 1.6);
        o.connect(f); f.connect(g); g.connect(this.musicBus);
        o.start(when); o.stop(when + dur * 1.7);
      }
      // bass on the downbeat
      if (step % 8 === 0) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = step === 0 ? 73.42 : 98.0;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.22, when + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur * 3);
        o.connect(g); g.connect(this.musicBus);
        o.start(when); o.stop(when + dur * 3.2);
      }
      // soft percussion
      if (step % 4 === 0) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(110, when);
        o.frequency.exponentialRampToValueAtTime(52, when + 0.1);
        g.gain.setValueAtTime(0.16, when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
        o.connect(g); g.connect(this.musicBus);
        o.start(when); o.stop(when + 0.16);
      } else if (step % 2 === 1) {
        const len = Math.floor(c.sampleRate * 0.035);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = c.createBufferSource(); src.buffer = buf;
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
        const g = c.createGain(); g.gain.value = 0.05;
        src.connect(hp); hp.connect(g); g.connect(this.musicBus);
        src.start(when);
      }
    }
  };

  /* ---------------- canvas & layout ---------------- */
  const app = document.getElementById('app');
  const canvas = document.getElementById('game');
  let ctx = canvas.getContext('2d', { alpha: false });
  const mainCtx = ctx;
  let W = 360, H = 640, DPR = 1;
  /* draw into another 2d context for a moment (used to bake sprite caches) */
  function withCtx(c, fn) { const prev = ctx; ctx = c; try { fn(); } finally { ctx = prev; } }
  /* gradients are expensive to build every frame, so keep the objects */
  const gradCache = new Map();
  function cachedGrad(key, build) {
    let g = gradCache.get(key);
    if (!g) { g = build(mainCtx); gradCache.set(key, g); }
    return g;
  }
  function newLayer(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * DPR));
    cv.height = Math.max(1, Math.round(h * DPR));
    return cv;
  }
  /* crop a baked sprite to its painted pixels so blits stay small */
  function trimLayer(cv) {
    const w = cv.width, h = cv.height;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    let data;
    try { data = cv.getContext('2d').getImageData(0, 0, w, h).data; } catch (e) { return { cv: cv, dx: 0, dy: 0 }; }
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[row + x * 4 + 3]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
      }
    }
    if (x1 < 0) return { cv: cv, dx: 0, dy: 0 };
    const tw = x1 - x0 + 1, th = y1 - y0 + 1;
    const out = document.createElement('canvas');
    out.width = tw; out.height = th;
    out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th);
    return { cv: out, dx: x0, dy: y0 };
  }
  let roadHalf = 130, ppm = 10, playerY = 480, carW = 42, carL = 82;

  function computeLayout() {
    roadHalf = Math.min(W * 0.275, 170);
    ppm = H / 68;
    playerY = H * 0.745;
    carW = clamp(W * 0.104, 30, 46);
    carL = carW * 1.95;
  }
  function resize() {
    const r = app.getBoundingClientRect();
    W = Math.max(240, Math.round(r.width));
    H = Math.max(320, Math.round(r.height));
    DPR = Math.min(window.devicePixelRatio || 1, dprCap());
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    computeLayout();
    /* cached art is tied to the backing-store scale */
    gradCache.clear();
    carSprites.clear();
    decorSprites.clear();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 220));

  /* ---------------- colour helpers ---------------- */
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const f = (v) => clamp(Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)), 0, 255);
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  function rgba(hex, a) {
    const [r, g, b] = hexToRgb(hex);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ---------------- path helpers ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function fillRR(x, y, w, h, r, color) { rr(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); }
  function circle(x, y, r, color) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  function poly(pts, color) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  /* ============================================================
     Part 2: world rendering
     ============================================================ */

  function roadCenterAt(s) {
    // each city gets its own curve signature
    const t = s + (G.stage | 0) * 317;
    return W * 0.5 + Math.sin(t * 0.0085) * W * 0.085 + Math.sin(t * 0.0034 + 1.9) * W * 0.045;
  }
  const screenY = (s) => playerY - (s - G.distRender) * ppm;
  const screenX = (u, s) => roadCenterAt(s) + u * roadHalf;

  function drawGround(city) {
    ctx.fillStyle = cachedGrad('g|' + city.id + '|' + H, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, city.ground2);
      g.addColorStop(0.45, city.ground);
      g.addColorStop(1, shade(city.ground, -0.08));
      return g;
    });
    ctx.fillRect(0, 0, W, H);
  }

  /* scrolling ground streaks — one path, one fill */
  function drawStreaks(city) {
    if (isFast()) return;
    const spacing = 7;
    const s0 = Math.floor((G.dist - 30) / spacing) * spacing;
    ctx.fillStyle = rgba(shade(city.ground, -0.22), 0.5);
    ctx.beginPath();
    for (let s = s0; s < G.dist + 70; s += spacing) {
      const y = screenY(s);
      if (y < -10 || y > H + 10) continue;
      const k = Math.round(s / spacing);
      for (let i = 0; i < 2; i++) {
        const r = hash(k * 2.7 + i * 13.3);
        const r2 = hash(k * 5.1 + i * 7.7);
        const side = r2 > 0.5 ? 1 : -1;
        if (city.sea === side) continue;
        const x = roadCenterAt(s) + side * roadHalf * (1.06 + r * 1.5);
        if (x < -20 || x > W + 20) continue;
        ctx.rect(x, y, 6 + r * 16, Math.max(1.5, 3.4 - (s - G.dist) * 0.02));
      }
    }
    ctx.fill();
  }

  function drawWater(city) {
    const side = city.sea;
    if (!side) return;
    const s0 = G.dist - 30, s1 = G.dist + 74;
    ctx.beginPath();
    let started = false;
    for (let s = s0; s <= s1; s += 3) {
      const x = roadCenterAt(s) + side * roadHalf * 1.12;
      const y = screenY(s);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.lineTo(side > 0 ? W + 60 : -60, screenY(s1));
    ctx.lineTo(side > 0 ? W + 60 : -60, screenY(s0));
    ctx.closePath();
    ctx.fillStyle = cachedGrad('w|' + city.id + '|' + H, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#7cc4e8');
      g.addColorStop(1, '#2f86bd');
      return g;
    });
    ctx.fill();

    // waves
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 2;
    const step = 6;
    const ws = Math.floor((G.dist - 30) / step) * step;
    ctx.beginPath();
    for (let s = ws; s < G.dist + 70; s += step) {
      const y = screenY(s);
      if (y < -10 || y > H + 10) continue;
      const k = Math.round(s / step);
      for (let i = 0; i < 2; i++) {
        const r = hash(k * 3.3 + i * 9.1);
        const x = roadCenterAt(s) + side * roadHalf * (1.45 + r * 1.4);
        if (x < -30 || x > W + 30) continue;
        ctx.moveTo(x, y);
        ctx.lineTo(x + side * (10 + r * 14), y);
      }
    }
    ctx.stroke();
  }

  function drawSilhouette(city) {
    // distant city skyline far up the road
    const horizon = H * 0.10;
    const par = -(roadCenterAt(G.dist + 66) - W * 0.5) * 0.55;
    const seedBase = Math.floor(G.stage) * 17 + 3;
    const tall = city.decor.indexOf('tower') >= 0;
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = shade(city.sky2, -0.45);
    for (let i = -6; i <= 14; i++) {
      const r = hash(seedBase + i * 2.31);
      const r2 = hash(seedBase + i * 5.13);
      if (r2 < 0.32) continue;
      const bw = 14 + r * 30;
      const bh = 16 + r2 * (tall ? 130 : 56);
      const bx = W * 0.5 + par + i * 33 - bw / 2;
      ctx.fillRect(bx, horizon - bh, bw, bh);
      if (r > 0.72) ctx.fillRect(bx + bw * 0.45, horizon - bh - 16, 2.5, 16);
    }
    ctx.restore();
  }

  function drawHaze(city) {
    ctx.fillStyle = cachedGrad('h|' + city.id + '|' + H, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H * 0.30);
      g.addColorStop(0, rgba(city.sky, 0.92));
      g.addColorStop(0.45, rgba(city.sky, 0.42));
      g.addColorStop(1, rgba(city.sky, 0));
      return g;
    });
    ctx.fillRect(0, 0, W, H * 0.30);
  }

  /* ---------------- roadside scenery ---------------- */
  function drawDecor(type, x, y, sc, city, seed, side) {
    ctx.save();
    switch (type) {
      case 'pyramid': {
        const w = (58 + seed * 34) * sc, h = w * 0.74;
        poly([[x, y + h / 2], [x - w / 2, y + h / 2], [x, y - h / 2]], '#d3a25c');
        poly([[x, y + h / 2], [x + w / 2, y + h / 2], [x, y - h / 2]], '#bb8b47');
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.fillRect(x - w / 2, y + h / 2 - 3, w, 3);
        break;
      }
      case 'palm': {
        const h = (52 + seed * 30) * sc;
        const topX = x + side * 5 * sc, topY = y - h / 2;
        ctx.strokeStyle = '#8b6a44';
        ctx.lineWidth = 4.5 * sc;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y + h / 2);
        ctx.quadraticCurveTo(x + side * 3 * sc, y, topX, topY);
        ctx.stroke();
        ctx.fillStyle = '#3f8a52';
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.55;
          const fx = topX + Math.cos(a) * 17 * sc;
          const fy = topY + Math.sin(a) * 15 * sc;
          poly([[topX, topY], [fx, fy - 5 * sc], [fx + 2 * sc, fy + 2 * sc]], i % 2 ? '#3f8a52' : '#347a46');
        }
        circle(topX, topY, 3.2 * sc, '#7a5a38');
        break;
      }
      case 'tower': {
        const h = (78 + seed * 120) * sc, w = (24 + seed * 16) * sc;
        const col = seed > 0.5 ? '#b9c9df' : '#a7bad4';
        fillRR(x - w / 2, y - h / 2, w, h, 3 * sc, col);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillRect(x - w / 2 + 2, y - h / 2, w * 0.3, h);
        ctx.fillStyle = rgba('#2c3a52', 0.55);
        const rows = Math.min(7, Math.floor(h / 14));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < 3; c++) {
            ctx.fillRect(x - w / 2 + 4 + c * (w - 8) / 3, y - h / 2 + 8 + r * (h - 12) / rows, (w - 10) / 5, 3.5 * sc);
          }
        }
        ctx.fillStyle = shade(col, -0.25);
        ctx.fillRect(x - 1, y - h / 2 - 12 * sc, 2, 12 * sc);
        break;
      }
      case 'house': {
        const w = (36 + seed * 22) * sc, h = (28 + seed * 18) * sc;
        fillRR(x - w / 2, y - h / 2, w, h, 2, seed > 0.5 ? '#ddcaa8' : '#cfb995');
        poly([[x - w / 2 - 3, y - h / 2], [x + w / 2 + 3, y - h / 2], [x, y - h / 2 - 12 * sc]], '#a5714a');
        ctx.fillStyle = rgba('#5a4630', 0.5);
        ctx.fillRect(x - w * 0.18, y + h * 0.02, w * 0.36, h * 0.46);
        break;
      }
      case 'hill': {
        const w = (90 + seed * 70) * sc, h = (54 + seed * 46) * sc;
        poly([[x - w / 2, y + h / 2], [x - w * 0.12, y - h / 2], [x + w * 0.3, y + h / 2]], '#9a8794');
        poly([[x - w * 0.12, y - h / 2], [x + w / 2, y + h / 2], [x + w * 0.3, y + h / 2]], '#7f6d7d');
        poly([[x - w * 0.12, y - h / 2], [x - w * 0.02, y - h * 0.34], [x + w * 0.08, y - h / 2]], '#b9a7b6');
        break;
      }
      case 'dune': {
        const w = (80 + seed * 80) * sc, h = (26 + seed * 22) * sc;
        ctx.beginPath();
        ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#d9ab6c';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x - w * 0.12, y - h * 0.12, w * 0.32, h * 0.3, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#eccb90';
        ctx.fill();
        break;
      }
      case 'minaret': {
        const h = (66 + seed * 34) * sc, w = (24 + seed * 10) * sc;
        fillRR(x - w / 2, y - h / 2, w, h, 2, '#e3d6bd');
        ctx.beginPath();
        ctx.arc(x, y - h / 2, w * 0.55, Math.PI, 0);
        ctx.fillStyle = '#3f8f7a';
        ctx.fill();
        ctx.fillStyle = 'rgba(90,70,45,.5)';
        ctx.fillRect(x - w * 0.14, y + h * 0.1, w * 0.28, h * 0.4);
        ctx.fillStyle = '#cdbb9c';
        ctx.fillRect(x - w * 0.64, y - h * 0.06, w * 1.28, 3 * sc);
        const mx = x + w * 0.95;
        fillRR(mx - 3 * sc, y - h * 0.8, 6 * sc, h * 0.9, 1.5, '#e3d6bd');
        poly([[mx - 5 * sc, y - h * 0.8], [mx + 5 * sc, y - h * 0.8], [mx, y - h * 1.0]], '#3f8f7a');
        break;
      }
      case 'arch': {
        const h = (58 + seed * 26) * sc, w = (38 + seed * 16) * sc;
        fillRR(x - w / 2, y - h / 2, w * 0.26, h, 2, '#c9b190');
        fillRR(x + w / 2 - w * 0.26, y - h / 2, w * 0.26, h, 2, '#bda484');
        fillRR(x - w / 2, y - h / 2, w, h * 0.2, 2, '#d6bf9c');
        ctx.fillStyle = 'rgba(60,45,30,.4)';
        ctx.beginPath();
        ctx.arc(x, y + h * 0.04, w * 0.2, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(x - w * 0.2, y + h * 0.04, w * 0.4, h * 0.44);
        break;
      }
      case 'boat': {
        const w = (34 + seed * 18) * sc;
        poly([[x - w / 2, y], [x + w / 2, y], [x + w * 0.32, y + w * 0.22], [x - w * 0.32, y + w * 0.22]], '#f2f4f8');
        poly([[x, y - w * 0.9], [x, y - 2], [x + w * 0.34, y - 2]], '#ff7b5a');
        break;
      }
    }
    ctx.restore();
  }

  const edgeGreens = [];
  function drawEdgeBits(city) {
    const step = 9;
    const s0 = Math.floor((G.dist - 30) / step) * step;
    // two batched paths: dark patches and green tufts
    edgeGreens.length = 0;
    ctx.beginPath();
    for (let s = s0; s < G.dist + 72; s += step) {
      const y = screenY(s);
      if (y < -10 || y > H + 10) continue;
      const k = Math.round(s / step);
      for (let side = -1; side <= 1; side += 2) {
        const r = hash(k * 4.7 + side * 3.1);
        if (r < 0.45) continue;
        const x = roadCenterAt(s) + side * roadHalf * (1.0 + r * 0.12);
        const rx = 2 + r * 4, ry = 1.6 + r * 2.4;
        if (r > 0.8) { edgeGreens.push(x, y, rx, ry); continue; }
        ctx.moveTo(x + rx, y);
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,.14)';
    ctx.fill();
    if (edgeGreens.length) {
      ctx.beginPath();
      for (let i = 0; i < edgeGreens.length; i += 4) {
        const x = edgeGreens[i], y = edgeGreens[i + 1], rx = edgeGreens[i + 2], ry = edgeGreens[i + 3];
        ctx.moveTo(x + rx, y);
        ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = '#6f8a5a';
      ctx.fill();
    }
  }

  const decorSprites = new Map();
  const DECOR_W = 200, DECOR_H = 220, DECOR_AX = 100, DECOR_AY = 130;

  function decorSprite(type, sc, city, seed, side) {
    const q = Math.min(3, (seed * 4) | 0);
    const key = type + '|' + sc + '|' + city.id + '|' + q + '|' + side;
    let cv = decorSprites.get(key);
    if (cv) return cv;
    if (decorSprites.size > 120) decorSprites.clear();
    const full = newLayer(DECOR_W, DECOR_H);
    const c2 = full.getContext('2d');
    c2.setTransform(DPR, 0, 0, DPR, 0, 0);
    c2.translate(DECOR_AX, DECOR_AY);
    withCtx(c2, () => drawDecor(type, 0, 0, sc, city, q / 4 + 0.12, side));
    const sp = trimLayer(full);
    decorSprites.set(key, sp);
    return sp;
  }

  function blitDecor(type, x, y, sc, city, seed, side) {
    const sp = decorSprite(type, sc, city, seed, side);
    ctx.drawImage(sp.cv, x - DECOR_AX + sp.dx / DPR, y - DECOR_AY + sp.dy / DPR, sp.cv.width / DPR, sp.cv.height / DPR);
  }

  function drawScenery(city) {
    const spacing = isFast() ? 26 : 17;
    const s0 = Math.floor((G.dist - 30) / spacing) * spacing;
    for (let s = s0; s < G.dist + 72; s += spacing) {
      const idx = Math.round(s / spacing);
      const y = screenY(s);
      if (y < -120 || y > H + 120) continue;
      for (let side = -1; side <= 1; side += 2) {
        const r1 = hash(idx * 3.1 + side * 7.7);
        const r2 = hash(idx * 1.7 + side * 2.3 + 11);
        if (r1 < 0.14) continue;
        let type;
        if (city.sea === side) {
          if (r1 < 0.55) continue;
          type = 'boat';
        } else {
          type = city.decor[(r2 * city.decor.length) | 0];
          if (type === 'boat') type = city.decor[0] === 'boat' ? 'palm' : city.decor[0];
        }
        const dist = roadHalf * (1.0 + r1 * 0.95);
        const x = roadCenterAt(s) + side * dist;
        if (x < -110 || x > W + 110) continue;
        blitDecor(type, x, y, 0.8, city, r2, side);
      }
    }
  }

  /* ---------------- road ---------------- */
  const roadX = [], roadY = [];
  function drawRoad(city) {
    const s0 = G.dist - 28, s1 = G.dist + 76, step = isMid() ? 4 : 2.5;
    roadX.length = 0; roadY.length = 0;
    for (let s = s0; s <= s1; s += step) { roadX.push(roadCenterAt(s)); roadY.push(screenY(s)); }
    const n = roadX.length;

    const band = (half, color) => {
      ctx.beginPath();
      ctx.moveTo(roadX[0] - half, roadY[0]);
      for (let i = 1; i < n; i++) ctx.lineTo(roadX[i] - half, roadY[i]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(roadX[i] + half, roadY[i]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    if (!isMid()) band(roadHalf + 7, 'rgba(0,0,0,.16)');
    band(roadHalf, city.road);

    // asphalt sheen
    if (!isMid()) {
      ctx.save();
      ctx.globalAlpha = 0.10;
      band(roadHalf * 0.42, '#ffffff');
      ctx.restore();
    }

    // edge lines (one stroke for both sides)
    ctx.beginPath();
    for (let side = -1; side <= 1; side += 2) {
      const off = side * roadHalf * 0.955;
      ctx.moveTo(roadX[0] + off, roadY[0]);
      for (let i = 1; i < n; i++) ctx.lineTo(roadX[i] + off, roadY[i]);
    }
    ctx.lineWidth = Math.max(2.5, W * 0.009);
    ctx.strokeStyle = 'rgba(255,255,255,.82)';
    ctx.stroke();

    // lane dashes — one path for every dash
    const dashLen = 5.5, gap = 10;
    ctx.lineWidth = Math.max(3, W * 0.012);
    ctx.strokeStyle = 'rgba(255,255,255,.70)';
    ctx.beginPath();
    const start = Math.floor(s0 / gap) * gap;
    for (let u = -1; u <= 1; u += 2) {
      const lane = (u / 3) * roadHalf;
      for (let s = start; s < s1; s += gap) {
        const y1 = screenY(s), y2 = screenY(s + dashLen);
        if (y2 > H + 30 || y1 < -30) continue;
        ctx.moveTo(roadCenterAt(s) + lane, y1);
        ctx.lineTo(roadCenterAt(s + dashLen) + lane, y2);
      }
    }
    ctx.stroke();
  }

  /* ---------------- cars ---------------- */
  const carSprites = new Map();
  const CAR_PAD = 5;

  function carSprite(w, l, color) {
    const key = w.toFixed(1) + '|' + l.toFixed(1) + '|' + color;
    let sp = carSprites.get(key);
    if (sp) return sp;
    const cw = w + CAR_PAD * 2, ch = l + CAR_PAD * 2;
    const cv = newLayer(cw, ch);
    const c2 = cv.getContext('2d');
    c2.setTransform(DPR, 0, 0, DPR, 0, 0);
    c2.translate(CAR_PAD + w / 2, CAR_PAD + l / 2);
    withCtx(c2, () => paintCarBody(w, l, color));
    sp = { cv: cv, w: cw, h: ch };
    carSprites.set(key, sp);
    return sp;
  }

  /* draws the car at the origin; baked once into a sprite */
  function paintCarBody(w, l, color) {
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    rr(-w / 2 + 2, -l / 2 + 7, w, l, w * 0.26);
    ctx.fill();

    // wheels
    ctx.fillStyle = '#1c2029';
    const ww = w * 0.17, wl = l * 0.19;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        rr(sx * (w / 2) - (sx > 0 ? 0 : ww), sy * l * 0.24 - wl / 2, ww, wl, ww * 0.4);
        ctx.fill();
      }
    }

    // body
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, shade(color, -0.16));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, -0.24));
    rr(-w / 2, -l / 2, w, l, w * 0.26);
    ctx.fillStyle = g;
    ctx.fill();

    // cabin
    fillRR(-w * 0.36, -l * 0.14, w * 0.72, l * 0.40, w * 0.14, shade(color, -0.32));
    // windshield (front is up)
    fillRR(-w * 0.31, -l * 0.30, w * 0.62, l * 0.13, 3, 'rgba(206,236,255,.9)');
    // rear window
    fillRR(-w * 0.30, l * 0.20, w * 0.60, l * 0.09, 3, 'rgba(206,236,255,.55)');
    // roof stripe
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(-w * 0.06, -l * 0.12, w * 0.12, l * 0.30);

    // lights
    ctx.fillStyle = '#fff6cf';
    rr(-w * 0.44, -l / 2 + 2, w * 0.20, 3.5, 2); ctx.fill();
    rr(w * 0.24, -l / 2 + 2, w * 0.20, 3.5, 2); ctx.fill();
    ctx.fillStyle = '#ff5a4a';
    rr(-w * 0.44, l / 2 - 5.5, w * 0.20, 3.5, 2); ctx.fill();
    rr(w * 0.24, l / 2 - 5.5, w * 0.20, 3.5, 2); ctx.fill();
  }

  function drawCar(x, y, w, l, color, tilt, glow) {
    const sp = carSprite(w, l, color);
    ctx.save();
    ctx.translate(x, y);
    if (tilt) ctx.rotate(tilt * 0.07);
    if (glow) {
      ctx.globalAlpha = glow;
      ctx.fillStyle = 'rgba(255,240,200,.5)';
      ctx.beginPath();
      ctx.ellipse(0, -l / 2 - 6, w * 0.7, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(sp.cv, -(w / 2 + CAR_PAD), -(l / 2 + CAR_PAD), sp.w, sp.h);
    ctx.restore();
  }

  /* ---------------- objects ---------------- */
  function drawObjects(city) {
    const list = G.objs;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      const y = screenY(o.s);
      if (y < -90 || y > H + 90) continue;
      const x = screenX(o.u, o.s);
      if (x < -90 || x > W + 90) continue;
      switch (o.type) {
        case 'traffic':
          drawCar(x, y, carW * 0.95, carL * 0.95, o.color, 0, 0);
          break;
        case 'pothole': {
          const w = roadHalf * 0.30, h = w * 0.72;
          ctx.beginPath();
          ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#23262e';
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0,0,0,.45)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          break;
        }
        case 'work': {
          const w = roadHalf * 0.52, h = 16;
          // cones
          for (const sx of [-1, 1]) {
            const cx = x + sx * w * 0.42;
            poly([[cx - 6, y + 16], [cx + 6, y + 16], [cx, y - 6]], '#ff7b3d');
            ctx.fillStyle = 'rgba(255,255,255,.85)';
            ctx.fillRect(cx - 3.4, y + 1, 6.8, 3);
          }
          // barrier
          fillRR(x - w / 2, y - h / 2, w, h, 3, '#ffb02e');
          ctx.save();
          ctx.beginPath(); rr(x - w / 2, y - h / 2, w, h, 3); ctx.clip();
          ctx.fillStyle = '#f7f2e8';
          for (let k = -1; k < 5; k++) {
            ctx.save();
            ctx.translate(x - w / 2 + k * 18, y - h / 2);
            ctx.rotate(0.4);
            ctx.fillRect(0, -6, 7, h + 14);
            ctx.restore();
          }
          ctx.restore();
          break;
        }
        case 'coin': {
          const pulse = 1 + Math.sin(G.time * 6 + o.s) * 0.08;
          const r = roadHalf * 0.115 * pulse;
          circle(x, y, r + 3, 'rgba(255,201,77,.22)');
          circle(x, y, r, '#ffc94d');
          circle(x, y, r * 0.66, '#ffe08a');
          ctx.fillStyle = '#c98a1c';
          ctx.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
            const a2 = a + Math.PI / 5;
            const px = x + Math.cos(a) * r * 0.5, py = y + Math.sin(a) * r * 0.5;
            const qx = x + Math.cos(a2) * r * 0.22, qy = y + Math.sin(a2) * r * 0.22;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            ctx.lineTo(qx, qy);
          }
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'fuel': {
          const s = roadHalf * 0.30;
          const bob = Math.sin(G.time * 5 + o.s) * 2;
          circle(x, y + bob, s * 0.62, 'rgba(255,93,93,.20)');
          fillRR(x - s * 0.42, y + bob - s * 0.5, s * 0.84, s, 4, '#e8433f');
          ctx.fillStyle = '#ff8a7a';
          ctx.fillRect(x - s * 0.42, y + bob - s * 0.18, s * 0.84, s * 0.14);
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.moveTo(x, y + bob - s * 0.30);
          ctx.quadraticCurveTo(x + s * 0.18, y + bob - s * 0.02, x, y + bob + s * 0.12);
          ctx.quadraticCurveTo(x - s * 0.18, y + bob - s * 0.02, x, y + bob - s * 0.30);
          ctx.fill();
          ctx.strokeStyle = '#e8433f';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x - s * 0.16, y + bob - s * 0.52);
          ctx.lineTo(x - s * 0.16, y + bob - s * 0.66);
          ctx.lineTo(x + s * 0.16, y + bob - s * 0.66);
          ctx.lineTo(x + s * 0.16, y + bob - s * 0.52);
          ctx.stroke();
          break;
        }
      }
    }
  }

  function drawPlayer() {
    const car = carById(save.car);
    const x = screenX(G.u, G.distRender);
    const y = playerY;
    // exhaust / dust
    if (G.speed > 6) {
      const a = clamp((G.speed - 6) / 40, 0, 1) * 0.35;
      ctx.fillStyle = 'rgba(190,170,140,' + a + ')';
      for (let i = 0; i < 3; i++) {
        const ph = (G.time * 2.2 + i * 0.33) % 1;
        ctx.globalAlpha = (1 - ph) * 0.35;
        ctx.beginPath();
        ctx.ellipse(x + (i - 1) * carW * 0.2, y + carL * 0.5 + ph * 26, carW * 0.16 * (1 + ph), 6 * (1 + ph), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (G.nitro > 0) {
      const f = 1 + Math.sin(G.time * 40) * 0.2;
      ctx.fillStyle = 'rgba(120,200,255,.85)';
      poly([[x - carW * 0.22, y + carL * 0.5], [x + carW * 0.22, y + carL * 0.5], [x, y + carL * 0.5 + 26 * f]], 'rgba(150,220,255,.9)');
      poly([[x - carW * 0.12, y + carL * 0.5], [x + carW * 0.12, y + carL * 0.5], [x, y + carL * 0.5 + 14 * f]], '#ffffff');
    }
    drawCar(x, y, carW, carL, car.color, G.uVel * 0.5, G.nitro > 0 ? 0.6 : 0);
    rr(x - carW / 2 - 2.5, y - carL / 2 - 2.5, carW + 5, carL + 5, carW * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* ---------------- particles & fx ---------------- */
  function drawParticles() {
    for (let i = 0; i < G.parts.length; i++) {
      const p = G.parts[i];
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    /* shadowBlur is very slow on phones: draw a dark copy instead */
    for (let i = 0; i < G.floats.length; i++) {
      const f = G.floats[i];
      const t = 1 - f.life / f.max;
      ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
      ctx.font = fontFor(f.size);
      const fy = f.y - 14 - t * 34;
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillText(f.text, f.x, fy + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, fy);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'right';
  }

  const fontCache = new Map();
  function fontFor(size) {
    const k = Math.round(size);
    let f = fontCache.get(k);
    if (!f) { f = '900 ' + k + 'px "Noto Sans Arabic", system-ui, sans-serif'; fontCache.set(k, f); }
    return f;
  }

  function drawFx(city) {
    // speed streaks — one batched stroke
    const sp = clamp((G.speed - 34) / 24, 0, 1);
    if (sp > 0.05 && !isFast()) {
      ctx.globalAlpha = sp * 0.35;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = hash(i * 7.3 + Math.floor(G.time * 12) * 0.13);
        const side = i % 2 ? 1 : -1;
        const x = W * 0.5 + side * (roadHalf * (1.05 + r * 1.2));
        const y = ((G.time * (700 + r * 500) + i * 220) % (H + 200)) - 100;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 26 + r * 30);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (G.crashFlash > 0) {
      ctx.fillStyle = 'rgba(255,70,60,' + (G.crashFlash * 0.42) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (G.nitro > 0 && !isFast()) {
      ctx.fillStyle = cachedGrad('nitro|' + W + 'x' + H, (c) => {
        const g = c.createRadialGradient(W / 2, H * 0.55, H * 0.15, W / 2, H * 0.55, H * 0.75);
        g.addColorStop(0, 'rgba(120,200,255,0)');
        g.addColorStop(1, 'rgba(90,170,255,.22)');
        return g;
      });
      ctx.fillRect(0, 0, W, H);
    }
    // low fuel pulse
    if (G.mode === 'play' && G.fuel < 22 && !isFast()) {
      ctx.globalAlpha = (0.16 + 0.14 * Math.sin(G.time * 6)) * (1 - G.fuel / 22);
      ctx.fillStyle = cachedGrad('fuel|' + W + 'x' + H, (c) => {
        const lg = c.createRadialGradient(W / 2, H * 0.6, H * 0.2, W / 2, H * 0.6, H * 0.8);
        lg.addColorStop(0, 'rgba(255,60,50,0)');
        lg.addColorStop(1, 'rgba(255,60,50,1)');
        return lg;
      });
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    // vignette
    if (!isFast()) {
      ctx.fillStyle = cachedGrad('vig|' + W + 'x' + H, (c) => {
        const v = c.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, H * 0.85);
        v.addColorStop(0, 'rgba(0,0,0,0)');
        v.addColorStop(1, 'rgba(0,0,0,.34)');
        return v;
      });
      ctx.fillRect(0, 0, W, H);
    }
  }
  /* ============================================================
     Part 3: game state, missions, spawning, physics, loop
     ============================================================ */

  const LANES = [-0.62, 0, 0.62];
  const G = {
    mode: 'menu',        // menu | play | paused | arrive | over
    stage: Math.min(save.stage || 0, CITIES.length - 1),
    dist: 0, distRender: 0, speed: 0, u: 0, uVel: 0, uTarget: 0,
    fuel: 100, points: 0, combo: 0,
    nitro: 0, nitroCd: 0,
    objs: [], parts: [], floats: [],
    shake: 0, crashFlash: 0, time: 0,
    nextSpawnS: 60, lastFuelS: -900, lastBlockLane: 1,
    arriveBonus: 0, runTime: 0, legTime: 0,
    fps: 60, dirty: false, hits: 0, coins: 0,
    starsEarned: 0, legStartPoints: 0, forceRender: true, renderMs: 0
  };
  let pointFrac = 0;

  const city = () => CITIES[G.stage % CITIES.length];
  const nextCity = () => CITIES[(G.stage + 1) % CITIES.length];

  function addPoints(n) {
    G.points += n;
    pointFrac += n;
    if (pointFrac >= 1) {
      const whole = Math.floor(pointFrac);
      save.points += whole;
      pointFrac -= whole;
      G.dirty = true;
    }
  }

  function addFloat(text, x, y, color, size) {
    G.floats.push({ text, x, y, color: color || '#ffe08a', size: size || 18, life: 0.9, max: 0.9 });
    if (G.floats.length > 14) G.floats.shift();
  }

  function burst(x, y, color, n, spread) {
    for (let i = 0; i < n; i++) {
      if (G.parts.length > 130) break;
      const a = Math.random() * Math.PI * 2;
      const sp = rand(30, 150) * (spread || 1);
      G.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: rand(0.35, 0.8), max: 0.8, size: rand(1.8, 4.2), color
      });
    }
  }

  function updateParticles(dt) {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.life -= dt;
      if (p.life <= 0) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy = p.vy * 0.94 + 60 * dt;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) {
      const f = G.floats[i];
      f.life -= dt;
      if (f.life <= 0) G.floats.splice(i, 1);
    }
  }

  /* ---------------- spawning ---------------- */
  function laneU() {
    let i = (Math.random() * 3) | 0;
    if (i === G.lastBlockLane && Math.random() < 0.6) i = (i + 1 + ((Math.random() * 2) | 0)) % 3;
    G.lastBlockLane = i;
    return LANES[i];
  }

  function spawnAhead() {
    const diff = clamp(G.stage * 0.06 + G.dist / 6200, 0, 1);
    const ahead = G.dist + 84;
    while (G.nextSpawnS < ahead) {
      const s = G.nextSpawnS;
      if (s - G.lastFuelS > 430) {
        G.lastFuelS = s;
        G.objs.push({ type: 'fuel', s, u: pick(LANES) + rand(-0.06, 0.06), halfU: 0.16, len: 2 });
        G.nextSpawnS += 16;
        continue;
      }
      const roll = Math.random();
      if (roll < 0.38) {
        G.objs.push({ type: 'traffic', s, u: laneU(), v: rand(9, 17), ph: rand(0, 6),
          color: pick(['#e6eaf2', '#5f7fbf', '#4f9a7a', '#8e8ea6', '#d9a441', '#3d5a80', '#b3bccb']),
          halfU: 0.155, len: 4.6 });
      } else if (roll < 0.57) {
        G.objs.push({ type: 'pothole', s, u: laneU() + rand(-0.1, 0.1), halfU: 0.15, len: 2.2 });
      } else if (roll < 0.70) {
        G.objs.push({ type: 'work', s, u: laneU(), halfU: 0.26, len: 1.6 });
      } else if (roll < 0.90) {
        spawnCoins(s);
      } else {
        spawnCoins(s);
      }
      G.nextSpawnS += lerp(31, 18, diff) * rand(0.85, 1.15);
    }
  }

  function spawnCoins(s) {
    const u = pick(LANES) + rand(-0.08, 0.08);
    const n = 3 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      G.objs.push({ type: 'coin', s: s + i * 4.6, u, halfU: 0.14, len: 1.6 });
    }
  }

  /* ---------------- collisions ---------------- */
  function checkHits() {
    const playerHalfU = (carW * 0.5) / roadHalf;
    for (let i = 0; i < G.objs.length; i++) {
      const o = G.objs[i];
      const ds = o.s - G.dist;
      const du = o.u - G.u;
      const ad = Math.abs(du);
      if (o.type === 'coin' || o.type === 'fuel') {
        if (Math.abs(ds) < 2.6 && ad < playerHalfU + o.halfU) {
          const x = screenX(o.u, o.s), y = screenY(o.s);
          if (o.type === 'coin') {
            const gain = 10 + Math.min(20, G.combo * 2);
            addPoints(gain);
            G.coins++;
            addFloat('+' + gain, x, y, '#ffe08a', 20);
            burst(x, y, '#ffc94d', 8, 0.7);
            Sound.coin();
          } else {
            G.fuel = Math.min(100, G.fuel + 20);
            addPoints(5);
            addFloat('وقود +20', x, y, '#9df0b9', 20);
            burst(x, y, '#5fe08a', 10, 0.8);
            Sound.fuel();
          }
          G.objs.splice(i, 1);
          i--;
        }
        continue;
      }
      if (!o.hit && Math.abs(ds) < (4.6 + o.len) / 2 * 0.86 && ad < (playerHalfU + o.halfU) * 0.84) {
        o.hit = true;
        G.hits++;
        G.combo = 0;
        G.speed *= o.type === 'pothole' ? 0.62 : 0.45;
        G.fuel = Math.max(0, G.fuel - 4);
        G.shake = 0.45;
        G.crashFlash = 1;
        addPoints(-8);
        const x = screenX(o.u, o.s), y = screenY(o.s);
        addFloat('-8', x, y, '#ff8b8b', 18);
        burst(x, y + 6, o.type === 'pothole' ? '#8a7a5e' : '#ffd0a0', 16, 1.2);
        Sound.crash();
        if (navigator.vibrate) { try { navigator.vibrate(28); } catch (e) {} }
      }
      if (!o.passed && !o.hit && ds < -1.5 && ad < 0.34) {
        o.passed = true;
        G.combo = Math.min(25, G.combo + 1);
        addPoints(4 + G.combo);
        addFloat('قريب!', screenX(o.u, o.s), screenY(o.s), '#cfe6ff', 15);
      }
      if (ds < -1.5) o.passed = true;
    }
  }

  /* ---------------- flow ---------------- */
  function resetRun(keepScore) {
    G.dist = 0; G.speed = 0; G.u = 0; G.uVel = 0; G.uTarget = 0;
    G.fuel = 100; if (!keepScore) G.points = 0; G.combo = 0; G.nitro = 0; G.nitroCd = 0;
    G.objs.length = 0; G.parts.length = 0; G.floats.length = 0;
    G.shake = 0; G.crashFlash = 0;
    G.nextSpawnS = 62; G.lastFuelS = -900; G.lastBlockLane = 1;
    G.arriveBonus = 0; G.runTime = 0; G.legTime = 0; G.hits = 0; G.coins = 0;
    G.starsEarned = 0; G.legStartPoints = G.points;
    pointFrac = 0;
  }

  function startRun(fromStage, keepScore) {
    window.ARAB_DRIVE_RUNNING = true;
    if (typeof fromStage === 'number') { G.stage = clamp(fromStage, 0, CITIES.length - 1); save.stage = G.stage; }
    resetRun(keepScore);
    G.mode = 'play';
    Sound.resume();
    if (Sound.on && Sound.musicOn) Sound.startMusic();
    persist();
    showScreen(null);
    updateHud(true);
    showLegBanner();
  }

  function showLegBanner() {
    const el = document.getElementById('leg-banner');
    if (!el) return;
    const c = city();
    el.innerHTML = '<b>إلى ' + nextCity().name + '</b><span>' + (c.target / 1000).toFixed(1) + ' كم · ' + c.country + '</span>';
    el.classList.add('show');
    clearTimeout(showLegBanner.t);
    showLegBanner.t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function arrive() {
    window.ARAB_DRIVE_RUNNING = false;
    if (G.mode !== 'play') return;
    G.mode = 'arrive';
    const c = city();
    const bonus = 220 + 140 * G.stage;
    G.arriveBonus = bonus;
    addPoints(bonus);
    G.fuel = Math.min(100, G.fuel + 25);

    // stars: arrival + coin goal + clean driving
    let stars = 1;
    if (G.coins >= c.coinGoal) stars++;
    if (G.hits <= c.hitGoal) stars++;
    G.starsEarned = stars;
    const prev = cityStars(G.stage);
    if (stars > prev) save.stars[G.stage] = stars;

    save.maxStage = Math.max(save.maxStage || 0, Math.min(CITIES.length - 1, G.stage + 1));
    save.stage = Math.min(CITIES.length - 1, G.stage + 1);
    save.best = Math.max(save.best, Math.round(G.points));
    G.dirty = true;
    persist();
    Sound.arrive();
    showArrive();
  }

  function gameOver(reason) {
    if (G.mode !== 'play') return;
    window.ARAB_DRIVE_RUNNING = false;
    G.mode = 'over';
    save.best = Math.max(save.best, Math.round(G.points));
    G.dirty = true;
    persist();
    Sound.crash();
    Sound.setEngine(0, false);
    showOver(reason || 'fuel');
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);
    if (G.crashFlash > 0) G.crashFlash = Math.max(0, G.crashFlash - dt * 2.6);
    updateParticles(dt);

    if (G.mode !== 'play' && G.mode !== 'menu') return;

    const c = city();
    const demo = G.mode === 'menu';

    if (demo) {
      G.uTarget = Math.sin(G.time * 0.5) * 0.55;
      G.dist += 26 * dt;
      return;
    }

    if (typeof applyHeldInput === 'function') applyHeldInput(dt);

    const st = carStats(save.car);
    G.runTime += dt;
    G.legTime += dt;

    G.uVel = clamp((G.uTarget - G.u) * st.handling * 1.35, -2.6, 2.6);
    G.u = clamp(G.u + G.uVel * dt, -1, 1);
    if (Math.abs(G.u) >= 0.999) G.uVel = 0;

    if (G.nitro > 0) { G.nitro -= dt; if (G.nitro < 0) G.nitro = 0; }
    if (G.nitroCd > 0) G.nitroCd -= dt;

    const target = st.top * (G.nitro > 0 ? 1.45 : 1);
    if (G.speed < target) G.speed = Math.min(target, G.speed + st.accel * dt);
    else G.speed = Math.max(target, G.speed - st.accel * 1.4 * dt);

    if (Math.abs(G.u) > 0.93) G.speed = Math.max(12, G.speed - 22 * dt);

    G.dist += G.speed * dt;

    const burn = (0.55 + G.speed * 0.011) * (100 / st.tank) + (G.nitro > 0 ? 5 : 0);
    G.fuel -= burn * dt;
    addPoints(G.speed * dt * 0.30);
    if (G.fuel <= 0) { G.fuel = 0; updateHud(true); gameOver('fuel'); return; }

    spawnAhead();
    checkHits();

    for (let i = G.objs.length - 1; i >= 0; i--) {
      const o = G.objs[i];
      if (o.type === 'traffic') {
        o.s += o.v * dt;
        o.u = clamp(o.u + Math.sin(G.time * 0.6 + o.ph) * 0.06 * dt, -0.85, 0.85);
      }
      if (o.s < G.dist - 45) G.objs.splice(i, 1);
    }

    if (G.dist >= c.target) { arrive(); return; }

    if (G.dirty && (G.time | 0) % 3 === 0) { persist(); G.dirty = false; }
  }

  /* ---------------- render ---------------- */
  function render() {
    const c = city();
    ctx.save();
    if (G.shake > 0) ctx.translate(rand(-1, 1) * G.shake * 12, rand(-1, 1) * G.shake * 12);
    drawGround(c);
    drawStreaks(c);
    drawWater(c);
    drawSilhouette(c);
    drawEdgeBits(c);
    drawScenery(c);
    drawRoad(c);
    drawObjects(c);
    if (G.mode !== 'demo' || true) drawPlayer();
    drawParticles();
    ctx.restore();
    drawHaze(c);
    drawFx(c);
  }

  /* ---------------- main loop ---------------- */
  const STEP = 1 / 60;
  let lastT = 0, acc = 0, fpsAcc = 0, fpsN = 0, hudT = 0, frameNo = 0;

  function frame(t) {
    requestAnimationFrame(frame);
    if (!lastT) { lastT = t; return; }
    let dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.2) dt = 0.2;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 4) { update(STEP); acc -= STEP; guard++; }
    if (guard >= 4) acc = 0;
    /* draw the scroll position in between fixed steps so slow frames stay smooth */
    const vs = G.mode === 'play' ? G.speed : (G.mode === 'menu' ? 26 : 0);
    G.distRender = G.dist + vs * acc;
    /* only the play and menu scenes animate; sheets sit on the last frame */
    frameNo++;
    if (G.mode === 'play' || G.forceRender || (G.mode === 'menu' && (frameNo & 1) === 0)) {
      const _rt = performance.now();
    render();
    const _rd = performance.now() - _rt;
    G.renderMs = G.renderMs ? G.renderMs * 0.9 + _rd * 0.1 : _rd;
      G.forceRender = false;
    }
    hudT += dt;
    if (hudT > 0.08) { hudT = 0; updateHud(); }
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    adaptQuality(dt);
  }

  /* auto mode: step the quality down when frames get long, back up when there is room */
  function adaptQuality(dt) {
    if (!Q.auto) return;
    const ms = Math.min(dt, 0.25) * 1000;
    Q.ema += (ms - Q.ema) * 0.08;
    if (Q.cooldown > 0) { Q.cooldown -= dt; return; }
    if (Q.ema > 20 && Q.level > 0) {
      Q.bad += dt; Q.good = 0;
      if (Q.bad > 1.2) { Q.level--; Q.bad = 0; Q.cooldown = 2.5; resize(); }
    } else if (Q.ema < 17.6 && Q.level < 2) {
      Q.good += dt; Q.bad = 0;
      if (Q.good > 5) { Q.level++; Q.good = 0; Q.cooldown = 5; resize(); }
    } else {
      Q.bad = Math.max(0, Q.bad - dt * 0.5);
      Q.good = Math.max(0, Q.good - dt * 0.5);
    }
  }

  function nitroFire() {
    if (G.mode !== 'play') return;
    if (G.nitroCd > 0 || G.fuel < 16) return;
    G.nitro = 2.2;
    G.nitroCd = 3.2;
    G.fuel = Math.max(0, G.fuel - 8);
    Sound.nitro();
    burst(screenX(G.u, G.dist), playerY + carL * 0.5, '#9ad8ff', 14, 1.1);
  }

  /* ---------------- debug hook ---------------- */
  window.__AD = {
    get state() { return G; },
    get save() { return save; },
    cities: CITIES, cars: CARS, config: CONFIG,
    startRun, gameOver, arrive, nitroFire, carStats, totalStars,
    setStage(i) { G.stage = i; save.stage = i; persist(); resetRun(); },
    setFuel(v) { G.fuel = v; },
    addPoints,
    teleport(p) { G.dist = p; },
    setCoins(n) { G.coins = n; },
    setHits(n) { G.hits = n; },
    clearObjs() { G.objs.length = 0; },
    fps: () => G.fps,
    renderMs: () => Math.round(G.renderMs * 100) / 100,
    get quality() { return { mode: Q.mode, level: Q.level, dpr: DPR, ema: Math.round(Q.ema * 10) / 10, w: W, h: H, renderMs: Math.round(G.renderMs * 100) / 100 }; },
    setQuality: applyQuality,
    menu: () => showScreen('menu')
  };
  /* ============================================================
     Part 4: UI shell, HUD, input, navigation
     ============================================================ */

  const $ = (id) => document.getElementById(id);
  const screens = {
    menu: $('scr-menu'), levels: $('scr-levels'), garage: $('scr-garage'),
    scores: $('scr-scores'), help: $('scr-help'), pause: $('scr-pause'),
    arrive: $('scr-arrive'), over: $('scr-over'), share: $('scr-share')
  };
  const hud = $('hud'), controls = $('controls');
  let currentScreen = 'menu';
  let garageReturn = 'menu';
  let garageTab = 'cars';
  let boardTab = 'local';

  function showScreen(name) {
    currentScreen = name;
    G.forceRender = true;
    for (const k in screens) {
      if (screens[k]) screens[k].classList.toggle('show', k === name);
    }
    const inGame = (name === null);
    hud.classList.toggle('hidden', !(inGame || name === 'pause'));
    controls.classList.toggle('hidden', !inGame);
    if (name && G.mode === 'play') { G.mode = 'paused'; Sound.setEngine(0, false); Sound.stopMusic(); }
    if (name === 'garage') buildGarage();
    if (name === 'scores') buildBoard();
    if (name === 'levels') buildRoute();
    if (name === 'menu') {
      refreshMenu();
      /* safe moment for a deferred app update */
      window.ARAB_DRIVE_RUNNING = false;
      try { window.dispatchEvent(new Event('arabdrive:idle')); } catch (err) {}
    }
  }

  /* ---------------- HUD ---------------- */
  const elFuel = $('fuel-fill'), elFuelBar = document.querySelector('.hud-fuel .bar');
  const elDist = $('dist-fill'), elCity = $('hud-city'), elDistTxt = $('hud-dist');
  const elPoints = $('hud-points'), elSpeed = $('hud-speed'), elCombo = $('combo');
  const elMCoins = $('mission-coins'), elMHits = $('mission-hits'), elMission = $('mission');
  let lastHud = {};

  function updateHud(force) {
    if (currentScreen !== null && currentScreen !== 'pause') return;
    const c = city();
    Sound.setEngine(G.speed / 62, G.mode === 'play');
    const f = Math.round(G.fuel);
    if (force || f !== lastHud.f) {
      elFuel.style.width = clamp(G.fuel, 0, 100) + '%';
      elFuelBar.classList.toggle('low', G.fuel < 26);
      lastHud.f = f;
    }
    const dp = Math.round(clamp(G.dist / c.target, 0, 1) * 1000) / 10;
    if (force || dp !== lastHud.dp) { elDist.style.width = dp + '%'; lastHud.dp = dp; }
    if (force || c.id !== lastHud.city) { elCity.textContent = c.name; lastHud.city = c.id; }
    const dt = c.country + ' · ' + Math.round(G.dist) + ' / ' + fmt(c.target) + ' م';
    if (force || dt !== lastHud.dt) { elDistTxt.textContent = dt; lastHud.dt = dt; }
    const p = fmt(G.points);
    if (force || p !== lastHud.p) { elPoints.textContent = p; lastHud.p = p; }
    const sp = Math.round(G.speed * 3.6);
    if (force || sp !== lastHud.sp) { elSpeed.innerHTML = sp + ' <span>كم/س</span>'; lastHud.sp = sp; }
    const showCombo = G.combo >= 3;
    if (force || showCombo !== lastHud.comboOn) {
      elCombo.classList.toggle('hidden', !showCombo);
      lastHud.comboOn = showCombo;
    }
    if (showCombo) elCombo.innerHTML = '×<b>' + G.combo + '</b>';

    const mc = 'عملات ' + Math.min(G.coins, c.coinGoal) + '/' + c.coinGoal;
    const mh = 'حوادث ' + G.hits + '/' + c.hitGoal;
    if (force || mc !== lastHud.mc) { elMCoins.textContent = mc; lastHud.mc = mc; }
    if (force || mh !== lastHud.mh) {
      elMHits.textContent = mh;
      elMHits.classList.toggle('fail', G.hits > c.hitGoal);
      lastHud.mh = mh;
    }
    elMission.classList.toggle('hidden', G.mode !== 'play');
  }

  /* ---------------- toast ---------------- */
  const toastEl = $('toast');
  let toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 1900);
  }

  /* ---------------- small car painter for cards ---------------- */
  function paintCar(cv, car) {
    const c2 = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    c2.clearRect(0, 0, w, h);
    const bw = w * 0.56, bl = h * 0.82;
    const x = w / 2, y = h / 2;
    const rr2 = (rx, ry, rw, rh, r) => {
      r = Math.min(r, rw / 2, rh / 2);
      c2.beginPath();
      c2.moveTo(rx + r, ry);
      c2.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
      c2.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
      c2.arcTo(rx, ry + rh, rx, ry, r);
      c2.arcTo(rx, ry, rx + rw, ry, r);
      c2.closePath();
    };
    c2.save();
    c2.translate(x, y);
    c2.fillStyle = 'rgba(0,0,0,.35)';
    rr2(-bw / 2 + 2, -bl / 2 + 4, bw, bl, bw * 0.26); c2.fill();
    c2.fillStyle = '#1c2029';
    const ww = bw * 0.17, wl = bl * 0.19;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      rr2(sx * (bw / 2) - (sx > 0 ? 0 : ww), sy * bl * 0.24 - wl / 2, ww, wl, ww * 0.4);
      c2.fill();
    }
    rr2(-bw / 2, -bl / 2, bw, bl, bw * 0.26);
    c2.fillStyle = car.color; c2.fill();
    c2.fillStyle = 'rgba(0,0,0,.22)';
    rr2(-bw * 0.36, -bl * 0.14, bw * 0.72, bl * 0.40, bw * 0.14); c2.fill();
    c2.fillStyle = 'rgba(206,236,255,.9)';
    rr2(-bw * 0.31, -bl * 0.30, bw * 0.62, bl * 0.13, 2); c2.fill();
    c2.fillStyle = '#fff6cf';
    rr2(-bw * 0.44, -bl / 2 + 2, bw * 0.20, 3, 1.5); c2.fill();
    rr2(bw * 0.24, -bl / 2 + 2, bw * 0.20, 3, 1.5); c2.fill();
    c2.fillStyle = '#ff5a4a';
    rr2(-bw * 0.44, bl / 2 - 5, bw * 0.20, 3, 1.5); c2.fill();
    rr2(bw * 0.24, bl / 2 - 5, bw * 0.20, 3, 1.5); c2.fill();
    c2.restore();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const starStr = (n, max) => {
    let out = '';
    for (let i = 0; i < (max || 3); i++) out += i < n ? '★' : '☆';
    return out;
  };

  /* ---------------- menu ---------------- */
  function refreshMenu() {
    $('menu-best').textContent = fmt(save.best);
    $('menu-stars').textContent = totalStars() + '/' + (CITIES.length * 3);
    syncSoundButtons();
  }
  function syncSoundButtons() {
    const s1 = $('btn-sound'), s2 = $('btn-sound2'), m = $('btn-music');
    if (s1) s1.textContent = Sound.on ? '🔊' : '🔇';
    if (s2) { s2.textContent = Sound.on ? '🔊' : '🔇'; s2.classList.toggle('off', !Sound.on); }
    if (m) { m.textContent = Sound.musicOn ? '🎵' : '🚫'; m.classList.toggle('off', !Sound.musicOn); }
  }

  /* ---------------- arrive / over ---------------- */
  function showArrive() {
    const c = city();
    $('arrive-city').textContent = c.name;
    $('arrive-stars').textContent = starStr(G.starsEarned);
    $('arrive-sub').textContent = 'أحسنت! ' + nextCity().name + ' هي المحطة التالية';
    const coinOk = G.coins >= c.coinGoal;
    const hitOk = G.hits <= c.hitGoal;
    $('arrive-missions').innerHTML =
      '<div class="mrow ' + (coinOk ? 'ok' : 'no') + '"><span>' + (coinOk ? '✓' : '✕') + '</span> اجمع ' + c.coinGoal + ' عملة <b>' + G.coins + '</b></div>' +
      '<div class="mrow ' + (hitOk ? 'ok' : 'no') + '"><span>' + (hitOk ? '✓' : '✕') + '</span> أقل من ' + (c.hitGoal + 1) + ' حادث <b>' + G.hits + '</b></div>';
    $('arrive-bonus').textContent = '+' + fmt(G.arriveBonus);
    $('arrive-points').textContent = fmt(G.points);
    $('arrive-dist').textContent = (c.target / 1000).toFixed(1) + ' كم';
    showScreen('arrive');
  }

  function showOver(reason) {
    const c = city();
    $('over-title').textContent = reason === 'quit' ? 'أنهيت الجولة' : 'نفد الوقود';
    document.querySelector('.over-badge').textContent = reason === 'quit' ? 'جولة مكتملة' : 'انتهى الوقود';
    $('over-score').textContent = fmt(G.points);
    $('over-city').textContent = c.name;
    $('over-dist').textContent = (G.dist / 1000).toFixed(2) + ' كم';
    $('over-best').textContent = fmt(save.best);
    const nameEl = $('player-name');
    if (nameEl) nameEl.value = save.name || '';
    const btn = document.querySelector('[data-act="save-score"]');
    if (btn) { btn.disabled = false; btn.textContent = 'سجّل النتيجة'; }
    showScreen('over');
  }

  /* ---------------- score submission ---------------- */
  function saveScore() {
    const nameEl = $('player-name');
    const name = (nameEl && nameEl.value.trim()) || 'سائق مجهول';
    save.name = name;
    const entry = { name, score: Math.round(G.points), city: city().name, stars: totalStars(), at: Date.now() };
    save.board.push(entry);
    save.board.sort((a, b) => b.score - a.score);
    save.board = save.board.slice(0, 10);
    save.best = Math.max(save.best, entry.score);
    persist();
    const btn = document.querySelector('[data-act="save-score"]');
    if (btn) { btn.disabled = true; btn.textContent = 'تم التسجيل ✓'; }
    Net.submit(entry).then((res) => {
      if (res.ok) toast('تم إرسال نتيجتك إلى لوحة اللاعبين');
      else if (res.error && res.reason === 'offline') toast('تم التسجيل على جهازك فقط');
      else toast('تم التسجيل على جهازك');
    });
  }

  /* ---------------- shared leaderboard client ---------------- */
  const Net = {
    base: (CONFIG.LEADERBOARD_URL || '').replace(/\/$/, ''),
    get enabled() { return !!this.base; },
    request(path, opts) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4500);
      return fetch(this.base + path, Object.assign({ signal: ctrl.signal }, opts))
        .then((r) => {
          clearTimeout(timer);
          if (!r.ok) throw new Error('http ' + r.status);
          return r.json();
        })
        .catch((e) => { clearTimeout(timer); throw e; });
    },
    top(limit) {
      if (!this.enabled) return Promise.resolve({ ok: false, reason: 'offline' });
      return this.request('/leaderboard?limit=' + (limit || 20), { cache: 'no-store' })
        .then((data) => ({ ok: true, entries: Array.isArray(data.entries) ? data.entries : [] }))
        .catch(() => ({ ok: false, reason: 'offline' }));
    },
    submit(entry) {
      if (!this.enabled) return Promise.resolve({ ok: false, reason: 'offline' });
      return this.request('/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: entry.name, score: entry.score, city: entry.city, stars: entry.stars
        })
      }).then((d) => ({ ok: true, rank: d.rank })).catch(() => ({ ok: false, reason: 'offline' }));
    }
  };

  /* ---------------- input ---------------- */
  let dragId = null, dragStartX = 0, dragStartU = 0, holdDir = 0;

  function applyHeldInput(dt) {
    if (holdDir !== 0) G.uTarget = clamp(G.uTarget + holdDir * 1.9 * dt, -1, 1);
  }

  app.addEventListener('pointerdown', (e) => {
    if (G.mode !== 'play') return;
    if (e.target.closest('button')) return;
    dragId = e.pointerId;
    dragStartX = e.clientX;
    dragStartU = G.uTarget;
    try { app.setPointerCapture(e.pointerId); } catch (err) {}
  });
  app.addEventListener('pointermove', (e) => {
    if (dragId !== e.pointerId || G.mode !== 'play') return;
    const dx = e.clientX - dragStartX;
    G.uTarget = clamp(dragStartU + dx / (roadHalf * 1.1), -1, 1);
  });
  const endDrag = (e) => { if (dragId === e.pointerId) dragId = null; };
  app.addEventListener('pointerup', endDrag);
  app.addEventListener('pointercancel', endDrag);

  function bindHold(btn, dir) {
    const on = (e) => { e.preventDefault(); holdDir = dir; btn.classList.add('on'); };
    const off = () => { if (holdDir === dir) holdDir = 0; btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  }
  bindHold($('btn-left'), -1);
  bindHold($('btn-right'), 1);
  $('btn-nitro').addEventListener('pointerdown', (e) => { e.preventDefault(); nitroFire(); });

  window.addEventListener('keydown', (e) => {
    if (G.mode === 'play') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { holdDir = -1; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { holdDir = 1; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'Shift') { nitroFire(); e.preventDefault(); }
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (G.mode === 'play') pauseGame();
      else if (G.mode === 'paused') resumeGame();
    }
    if (e.key === 'Enter' && G.mode === 'menu') startRun(save.stage % CITIES.length, false);
  });
  window.addEventListener('keyup', (e) => {
    if (['ArrowLeft', 'a', 'A'].indexOf(e.key) >= 0 && holdDir === -1) holdDir = 0;
    if (['ArrowRight', 'd', 'D'].indexOf(e.key) >= 0 && holdDir === 1) holdDir = 0;
  });

  /* ---------------- flow helpers ---------------- */
  function pauseGame() {
    if (G.mode !== 'play') return;
    G.mode = 'paused';
    Sound.setEngine(0, false);
    Sound.stopMusic();
    showScreen('pause');
  }
  function resumeGame() {
    if (G.mode !== 'paused') return;
    G.mode = 'play';
    if (Sound.on && Sound.musicOn) Sound.startMusic();
    showScreen(null);
  }

  /* ---------------- actions ---------------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    Sound.resume();
    if (b.tagName === 'BUTTON') Sound.tap();
    const act = b.dataset.act;
    switch (act) {
      case 'play': startRun(save.stage % CITIES.length, false); break;
      case 'levels': showScreen('levels'); break;
      case 'garage':
        garageReturn = currentScreen === 'pause' ? 'pause' : (currentScreen === 'over' ? 'over' : (currentScreen === 'arrive' ? 'arrive' : 'menu'));
        showScreen('garage');
        break;
      case 'scores': showScreen('scores'); break;
      case 'help': showScreen('help'); break;
      case 'back':
        if (currentScreen === 'garage' && garageReturn !== 'menu') showScreen(garageReturn);
        else showScreen('menu');
        break;
      case 'resume': resumeGame(); break;
      case 'quit': if (G.mode === 'paused') { G.mode = 'play'; gameOver('quit'); } break;
      case 'next': startRun(save.stage % CITIES.length, true); break;
      case 'save-score': saveScore(); break;
      case 'share': drawShareCard(); showScreen('share'); break;
      case 'retry': startRun(save.stage % CITIES.length, false); break;
      case 'share-now': doShare(); break;
      case 'save-img': downloadCard(); break;
      case 'close-share': showScreen('over'); break;
      case 'toggle-music':
        Sound.setMusic(!Sound.musicOn);
        persist();
        syncSoundButtons();
        if (Sound.musicOn && G.mode === 'play') Sound.startMusic();
        toast(Sound.musicOn ? 'الموسيقى تعمل' : 'الموسيقى مغلقة');
        break;
    }
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) {
      garageTab = t.dataset.tab;
      document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x === t));
      buildGarage();
      return;
    }
    const bd = e.target.closest('[data-board]');
    if (bd) {
      boardTab = bd.dataset.board;
      document.querySelectorAll('[data-board]').forEach((x) => x.classList.toggle('active', x === bd));
      buildBoard();
    }
  });

  $('btn-pause').addEventListener('click', pauseGame);
  $('btn-sound').addEventListener('click', () => { Sound.setEnabled(!Sound.on); persist(); syncSoundButtons(); });
  $('btn-sound2').addEventListener('click', () => { Sound.setEnabled(!Sound.on); persist(); syncSoundButtons(); });
  $('btn-music').addEventListener('click', () => {
    Sound.setMusic(!Sound.musicOn);
    persist();
    syncSoundButtons();
    if (Sound.musicOn && (G.mode === 'play')) Sound.startMusic();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.mode === 'play') pauseGame();
  });
  /* ============================================================
     Part 5: route, garage, upgrades, boards, share card, boot
     ============================================================ */

  /* ---------------- route / levels ---------------- */
  function buildRoute() {
    $('levels-stars').textContent = '★ ' + totalStars() + ' / ' + (CITIES.length * 3);
    const list = $('route-list');
    list.innerHTML = '';
    CITIES.forEach((c, i) => {
      const unlocked = cityUnlocked(i);
      const stars = cityStars(i);
      const row = document.createElement('div');
      row.className = 'route-row' + (unlocked ? '' : ' locked') + (i === G.stage ? ' current' : '');
      const btn = document.createElement('button');
      if (unlocked) {
        btn.textContent = i === G.stage ? 'العب' : 'اذهب';
        btn.className = 'rbtn';
        btn.addEventListener('click', () => startRun(i, false));
      } else {
        btn.textContent = 'مقفلة';
        btn.className = 'rbtn lock';
        btn.disabled = true;
      }
      row.innerHTML =
        '<div class="rstars">' + starStr(stars) + '</div>' +
        '<div class="rmain"><div class="rname">' + c.name + '</div>' +
        '<div class="rsub">' + c.country + ' · ' + (c.target / 1000).toFixed(1) + ' كم</div></div>' +
        '<div class="rgoals">عملات ' + c.coinGoal + ' · حوادث ' + c.hitGoal + '</div>';
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  /* ---------------- garage ---------------- */
  function statBar(label, v, max) {
    const pct = clamp(v / max, 0, 1) * 100;
    return '<div class="stat"><span>' + label + '</span><i><b style="width:' + pct + '%"></b></i></div>';
  }

  function buildGarage() {
    $('garage-points').textContent = fmt(save.points);
    const carsList = $('car-list');
    const upList = $('up-list');
    const showCars = garageTab === 'cars';
    carsList.classList.toggle('hidden', !showCars);
    upList.classList.toggle('hidden', showCars);
    document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x.dataset.tab === garageTab));

    if (!showCars) { buildUpgrades(); return; }

    carsList.innerHTML = '';
    CARS.forEach((car) => {
      const owned = save.owned.indexOf(car.id) >= 0;
      const active = save.car === car.id;
      const afford = save.points >= car.cost;
      const st = owned ? carStats(car.id) : car;
      const row = document.createElement('div');
      row.className = 'car' + (active ? ' active' : '');
      const cv = document.createElement('canvas');
      cv.width = 104; cv.height = 148;
      const body = document.createElement('div');
      body.className = 'car-body';
      body.innerHTML =
        '<div class="car-name">' + car.name + '</div>' +
        '<div class="car-desc">' + car.desc + '</div>' +
        '<div class="stats">' +
          statBar('سرعة', st.top, 66) +
          statBar('تحكم', st.handling, 5.2) +
          statBar('خزان', st.tank, 160) +
        '</div>';
      const act = document.createElement('div');
      act.className = 'car-act';
      const b = document.createElement('button');
      if (active) { b.textContent = 'مُختارة'; b.className = 'equipped'; b.disabled = true; }
      else if (owned) { b.textContent = 'اختيار'; }
      else if (afford) { b.textContent = 'شراء ' + fmt(car.cost); b.className = 'buy'; }
      else { b.textContent = 'شراء ' + fmt(car.cost); b.disabled = true; }
      b.addEventListener('click', () => {
        if (owned) {
          save.car = car.id; persist();
          buildGarage(); refreshMenu();
          toast('تم اختيار ' + car.name);
          Sound.tap();
        } else if (save.points >= car.cost) {
          save.points -= car.cost;
          save.owned.push(car.id);
          save.car = car.id;
          persist();
          buildGarage(); refreshMenu();
          toast('مبروك! ' + car.name);
          Sound.arrive();
        }
      });
      act.appendChild(b);
      row.appendChild(cv); row.appendChild(body); row.appendChild(act);
      carsList.appendChild(row);
      paintCar(cv, car);
    });
  }

  function buildUpgrades() {
    const list = $('up-list');
    const car = carById(save.car);
    const st = carStats(car.id);
    const ups = save.upgrades[car.id] || (save.upgrades[car.id] = {});
    let html = '<div class="up-car"><b>' + car.name + '</b>' +
      '<span>سرعة ' + Math.round(st.top * 3.6) + ' · تحكم ' + st.handling.toFixed(1) + ' · خزان ' + Math.round(st.tank) + '</span></div>';
    UPGRADES.forEach((up) => {
      const lvl = ups[up.id] || 0;
      const maxed = lvl >= up.max;
      const cost = maxed ? 0 : upgradeCost(car, up, lvl);
      const afford = save.points >= cost;
      let pips = '';
      for (let i = 0; i < up.max; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      html += '<div class="up">' +
        '<div class="up-info"><div class="up-name">' + up.name + ' <small>' + up.desc + '</small></div>' +
        '<div class="pips">' + pips + '</div></div>' +
        '<button class="up-btn' + (maxed ? ' maxed' : (afford ? ' buy' : '')) + '" data-up="' + up.id + '"' +
        (maxed || !afford ? ' disabled' : '') + '>' +
        (maxed ? 'مكتمل' : '★ ' + fmt(cost)) + '</button></div>';
    });
    list.innerHTML = html;
    list.querySelectorAll('[data-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.up;
        const up = UPGRADES.find((u) => u.id === id);
        const lvl = ups[id] || 0;
        if (lvl >= up.max) return;
        const cost = upgradeCost(car, up, lvl);
        if (save.points < cost) { toast('نقاط غير كافية'); return; }
        save.points -= cost;
        ups[id] = lvl + 1;
        persist();
        buildUpgrades();
        $('garage-points').textContent = fmt(save.points);
        toast(up.name + ' تحسّن');
        Sound.blip(700 + lvl * 120, 0.12, 'triangle', 0.07, 1.3);
      });
    });
  }

  /* ---------------- boards ---------------- */
  function buildBoard() {
    $('scores-best').textContent = fmt(save.best);
    document.querySelectorAll('[data-board]').forEach((x) => x.classList.toggle('active', x.dataset.board === boardTab));
    const list = $('board-list');
    if (boardTab === 'local') {
      renderBoardRows(list, save.board.slice().sort((a, b) => b.score - a.score).slice(0, 10), false);
      return;
    }
    if (!Net.enabled) {
      list.innerHTML = '<div class="empty">لوحة اللاعبين غير متصلة بعد.<br><small>ستعمل تلقائيًا عند ربط الخادم.</small></div>';
      return;
    }
    list.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
    Net.top(20).then((res) => {
      if (currentScreen !== 'scores' || boardTab !== 'global') return;
      if (!res.ok) { list.innerHTML = '<div class="empty">تعذر الاتصال. النتائج المحلية متاحة في التبويب الأول.</div>'; return; }
      if (!res.entries.length) { list.innerHTML = '<div class="empty">لا توجد نتائج على اللوحة بعد.</div>'; return; }
      renderBoardRows(list, res.entries, true);
    });
  }

  function renderBoardRows(list, rows, remote) {
    if (!rows.length) {
      list.innerHTML = '<div class="empty">لا توجد نتائج بعد.<br>العب أول جولة وسجّل نتيجتك.</div>';
      return;
    }
    list.innerHTML = rows.map((r, i) =>
      '<div class="board-row"><div class="rank">' + (i + 1) + '</div>' +
      '<div class="who"><div class="nm">' + escapeHtml(r.name || 'سائق') + '</div>' +
      '<div class="sub">' + escapeHtml(r.city || '') + (r.stars ? ' · ★ ' + r.stars : '') + '</div></div>' +
      '<div class="sc">' + fmt(r.score) + '</div></div>'
    ).join('');
    if (remote) {
      const note = document.createElement('div');
      note.className = 'board-note';
      note.textContent = 'أفضل اللاعبين';
      list.prepend(note);
    }
  }

  /* ---------------- share ---------------- */
  function drawShareCard() {
    const cv = $('share-canvas');
    if (!cv) return;
    const w = cv.width, h = cv.height;
    const c2 = cv.getContext('2d');
    const bg = c2.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1a2b4d');
    bg.addColorStop(0.55, '#101a30');
    bg.addColorStop(1, '#080e1a');
    c2.fillStyle = bg;
    c2.fillRect(0, 0, w, h);

    const sun = c2.createRadialGradient(w / 2, h * 0.44, 10, w / 2, h * 0.44, w * 0.46);
    sun.addColorStop(0, 'rgba(255,171,46,.30)');
    sun.addColorStop(1, 'rgba(255,171,46,0)');
    c2.fillStyle = sun;
    c2.fillRect(0, 0, w, h);

    c2.fillStyle = 'rgba(255,171,46,.10)';
    c2.beginPath();
    c2.moveTo(0, h * 0.82);
    c2.quadraticCurveTo(w * 0.28, h * 0.74, w * 0.58, h * 0.81);
    c2.quadraticCurveTo(w * 0.80, h * 0.86, w, h * 0.80);
    c2.lineTo(w, h); c2.lineTo(0, h); c2.closePath(); c2.fill();
    c2.fillStyle = 'rgba(255,171,46,.07)';
    c2.beginPath();
    c2.moveTo(0, h * 0.90);
    c2.quadraticCurveTo(w * 0.35, h * 0.84, w * 0.70, h * 0.91);
    c2.quadraticCurveTo(w * 0.88, h * 0.94, w, h * 0.90);
    c2.lineTo(w, h); c2.lineTo(0, h); c2.closePath(); c2.fill();

    c2.textAlign = 'center';
    c2.direction = 'rtl';
    c2.fillStyle = '#ffc94d';
    c2.font = '900 44px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText('طريق العرب', w / 2, h * 0.11);
    c2.fillStyle = 'rgba(255,255,255,.55)';
    c2.font = '600 20px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText('رحلة عبر المدن العربية', w / 2, h * 0.11 + 30);

    c2.fillStyle = '#ffffff';
    c2.font = '900 116px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText(fmt(G.points), w / 2, h * 0.47);
    c2.fillStyle = 'rgba(255,201,77,.92)';
    c2.font = '700 22px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText('نقطة', w / 2, h * 0.47 + 34);

    c2.fillStyle = 'rgba(255,255,255,.88)';
    c2.font = '700 24px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText('وصلت إلى ' + city().name, w / 2, h * 0.63);
    c2.fillStyle = 'rgba(255,201,77,.85)';
    c2.font = '700 24px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText(starStr(cityStars(G.stage)), w / 2, h * 0.675);
    c2.fillStyle = 'rgba(255,255,255,.5)';
    c2.font = '600 19px "Noto Sans Arabic", system-ui, sans-serif';
    c2.fillText(carById(save.car).name + ' · أفضل نتيجة ' + fmt(save.best), w / 2, h * 0.715);
  }

  function shareText() {
    const lines = [
      '🚗 طريق العرب',
      fmt(G.points) + ' نقطة — وصلت إلى ' + city().name,
      'نجوم ' + totalStars() + '/' + (CITIES.length * 3) + ' · ' + carById(save.car).name,
      'أفضل نتيجة: ' + fmt(save.best)
    ];
    if (/^https?:/.test(location.href)) lines.push(location.href);
    return lines.join('\n');
  }

  function doShare() {
    const text = shareText();
    if (navigator.share) {
      navigator.share({ title: 'طريق العرب', text }).catch(() => copyText(text));
      return;
    }
    copyText(text);
  }
  function copyText(text) {
    const done = () => toast('تم نسخ النتيجة، الصقها حيث تريد');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => legacyCopy(text, done));
    } else legacyCopy(text, done);
  }
  function legacyCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('انسخ النتيجة يدويًا'); }
    document.body.removeChild(ta);
  }
  function downloadCard() {
    const cv = $('share-canvas');
    try {
      const a = document.createElement('a');
      a.download = 'arab-drive-' + Math.round(G.points) + '.png';
      a.href = cv.toDataURL('image/png');
      a.click();
      toast('تم حفظ الصورة');
    } catch (e) { toast('تعذر حفظ الصورة'); }
  }

  /* ---------------- boot ---------------- */
  resize();
  refreshMenu();
  showScreen('menu');
  requestAnimationFrame(frame);
})();
