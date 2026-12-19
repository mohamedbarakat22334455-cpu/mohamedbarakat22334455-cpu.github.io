/* ============================================================
   audio.js — محرك الصوت: محرك العربية، المؤثرات، وراديو العرب
   كله مولّد في المتصفح، مفيش ملفات صوت.
   الطبقات منفصلة: موتور + مؤثرات (sfx) + راديو (music)،
   والراديو تحت المؤثرات في المستوى عشان ما يغطيهاش.
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;

  var Sound = {
    ctx: null, master: null, sfxBus: null, musicBus: null,
    on: true, musicOn: true,
    engine: null, engineOsc2: null, engineGain: null, engineFilter: null,
    roadNoise: null, roadGain: null, roadFilter: null,
    musicTimer: null, nextNote: 0, step: 0, style: null, legSeed: 0,
    trans: 0, phrase: 0, cycle: 0, melodyGain: 0.12,

    init: function () {
      if (this.ctx) return this.ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        var c = new AC();
        this.ctx = c;
        this.master = c.createGain();
        this.master.gain.value = this.on ? 0.9 : 0;
        this.master.connect(c.destination);
        this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
        this.musicBus = c.createGain(); this.musicBus.gain.value = 0.0; this.musicBus.connect(this.master);
        this.startEngine();
      } catch (e) { this.ctx = null; }
      return this.ctx;
    },
    resume: function () {
      var c = this.init();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    },
    setEnabled: function (v) {
      this.on = !!v;
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, this.ctx.currentTime, 0.05);
      if (!this.on) this.stopMusic(); else if (this.musicOn) this.startMusic();
    },
    setMusic: function (v) {
      this.musicOn = !!v;
      if (this.musicOn && this.on) this.startMusic(); else this.stopMusic();
    },

    /* ---------- محرك العربية + صوت الطريق ---------- */
    startEngine: function () {
      var c = this.ctx;
      if (!c || this.engine) return;
      var g = c.createGain(); g.gain.value = 0;
      var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 5;
      var o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 52;
      var o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 53.5;
      var g2 = c.createGain(); g2.gain.value = 0.4;
      o1.connect(f); o2.connect(g2); g2.connect(f);
      f.connect(g); g.connect(this.sfxBus);
      o1.start(); o2.start();
      this.engine = o1; this.engineOsc2 = o2; this.engineGain = g; this.engineFilter = f;

      /* همس الطريق: ضجيج منخفض التردد بيكبر مع السرعة */
      var len = Math.floor(c.sampleRate * 1.2);
      var buf = c.createBuffer(1, len, c.sampleRate);
      var d = buf.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) { last = last * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = last * 3.2; }
      var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      var nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 900;
      var ng = c.createGain(); ng.gain.value = 0;
      src.connect(nf); nf.connect(ng); ng.connect(this.sfxBus);
      src.start();
      this.roadNoise = src; this.roadGain = ng; this.roadFilter = nf;

      /* صرير الكاوتش: ضجيج ضيق التردد بيتفتح مع الفرملة والانزلاق */
      var sk = c.createBufferSource(); sk.buffer = buf; sk.loop = true;
      var kf = c.createBiquadFilter(); kf.type = 'bandpass'; kf.frequency.value = 2400; kf.Q.value = 5.5;
      var kg = c.createGain(); kg.gain.value = 0;
      sk.connect(kf); kf.connect(kg); kg.connect(this.sfxBus);
      sk.start();
      this.skidGain = kg; this.skidFilter = kf;
    },
    setEngine: function (ratio, active) {
      if (!this.ctx || !this.engineGain) return;
      var t = this.ctx.currentTime;
      var r = Math.max(0, Math.min(1.4, ratio));
      var target = active ? 0.030 + r * 0.038 : 0;
      this.engineGain.gain.setTargetAtTime(target, t, 0.12);
      var f = 44 + r * 96;
      this.engine.frequency.setTargetAtTime(f, t, 0.1);
      this.engineOsc2.frequency.setTargetAtTime(f * 1.012, t, 0.1);
      this.engineFilter.frequency.setTargetAtTime(300 + r * 620, t, 0.12);
      if (this.roadGain) {
        this.roadGain.gain.setTargetAtTime(active ? 0.020 + r * 0.055 : 0, t, 0.18);
        this.roadFilter.frequency.setTargetAtTime(500 + r * 1400, t, 0.18);
      }
    },

    setSkid: function (amount) {
      if (!this.ctx || !this.skidGain) return;
      var a = Math.max(0, Math.min(1, amount));
      var t = this.ctx.currentTime;
      this.skidGain.gain.setTargetAtTime(a * 0.075, t, 0.06);
      this.skidFilter.frequency.setTargetAtTime(1900 + a * 1500, t, 0.08);
    },

    /* ---------- مؤثرات قصيرة ---------- */
    blip: function (freq, dur, type, gain, slide) {
      if (!this.on) return;
      var c = this.init(); if (!c) return;
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), c.currentTime + dur);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(gain || 0.09, c.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g); g.connect(this.sfxBus);
      o.start(); o.stop(c.currentTime + dur + 0.02);
    },
    /* البافر بيتعمل مرة ويتعاد استخدامه — الصدمات المتكررة كانت بتعمل بافر جديد كل مرة */
    noiseBuf: {},
    noise: function (dur, gain, cutoff, hp) {
      if (!this.on) return;
      var c = this.init(); if (!c) return;
      var key = dur + '|' + (cutoff || 0) + '|' + (hp ? 1 : 0);
      var buf = this.noiseBuf[key];
      if (!buf) {
        var len = Math.max(1, Math.floor(c.sampleRate * dur));
        buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
        this.noiseBuf[key] = buf;
      }
      var src = c.createBufferSource(); src.buffer = buf;
      var f = c.createBiquadFilter(); f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = cutoff || 900;
      var g = c.createGain(); g.gain.value = gain || 0.3;
      src.connect(f); f.connect(g); g.connect(this.sfxBus); src.start();
    },
    coin: function (combo) {
      var st = Math.min(12, combo || 0);
      this.blip(880 * Math.pow(1.0595, st), 0.10, 'triangle', 0.07, 1.6);
    },
    fuel: function () { this.blip(320, 0.16, 'sine', 0.09, 1.9); },
    crash: function (k) {
      var g = 0.32 * (k === undefined ? 1 : k);
      this.noise(0.26, g, 900);
      this.noise(0.10, g * 0.8, 3200, true);
      this.blip(90, 0.2, 'sine', 0.10 * (k === undefined ? 1 : k), 0.5);
    },
    nitro: function () { this.blip(170, 0.36, 'sawtooth', 0.05, 3.2); },
    near: function () { this.noise(0.12, 0.10, 2600, true); },
    tap: function () { this.blip(520, 0.05, 'sine', 0.04); },
    wiper: function () { this.noise(0.22, 0.05, 1400, true); },
    arrive: function () {
      var self = this;
      this.blip(660, 0.12, 'sine', 0.09);
      setTimeout(function () { self.blip(880, 0.12, 'sine', 0.09); }, 110);
      setTimeout(function () { self.blip(1170, 0.26, 'sine', 0.09); }, 230);
    },
    /* جنجل قصير من مقام المدينة عند الوصول */
    cityJingle: function (styleKey) {
      var st = AD.RADIO[styleKey] || AD.RADIO.maqam;
      var self = this;
      var seq = [0, 2, 4, 3];
      seq.forEach(function (idx, i) {
        var f = st.root * Math.pow(2, st.scale[idx % st.scale.length] / 12) * 2;
        setTimeout(function () { self.blip(f, 0.18, 'triangle', 0.07, 1.02); }, i * 130);
      });
    },

    /* ---------- راديو العرب ---------- */
    startMusic: function (styleKey) {
      if (!this.on || !this.musicOn) return;
      var c = this.init(); if (!c) return;
      var st = AD.RADIO[styleKey] || AD.RADIO.maqam;
      if (this.musicTimer && this.style === styleKey) return;
      this.stopMusic();
      this.style = styleKey;
      this.st = st;
      this.legSeed = Math.random() * 1000;
      this.trans = [-3, -1, 0, 0, 2, 3][(Math.random() * 6) | 0];
      this.phrase = 0;
      this.cycle = 0;
      this.step = 0;
      this.musicBus.gain.setTargetAtTime(this.melodyGain, c.currentTime, 0.7);
      this.nextNote = c.currentTime + 0.12;
      var self = this;
      this.musicTimer = setInterval(function () { self.schedule(); }, 90);
    },
    stopMusic: function () {
      if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
      this.style = null;
      if (this.ctx && this.musicBus) this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.22);
    },

    /* لحن A و B، وكل دورة بتغيّر نهاية العبارة عشان مايبقاش فيه لوپ قصير */
    PHRASE_A: [0, -1, 2, 3, -1, 2, 1, -1, 0, -1, 4, 3, -1, 2, -1, -1,
               2, -1, 3, 4, -1, 3, 2, -1, 1, -1, 2, 0, -1, -1, -1, -1],
    PHRASE_B: [4, -1, 3, 2, -1, 1, 2, -1, 3, -1, 4, 5, -1, 4, 3, -1,
               2, -1, 1, 0, -1, 2, 1, -1, 0, -1, -1, -1, -1, -1, -1, -1],
    ENDINGS: [[0, -1, -1, -1], [2, 1, 0, -1], [4, 3, 2, -1], [0, 0, -1, -1], [3, 2, 1, 0]],

    schedule: function () {
      var c = this.ctx;
      if (!c || !this.st) return;
      var st = this.st;
      var stepDur = 60 / st.tempo / 4;      /* سادس عشر */
      var guard = 0;
      while (this.nextNote < c.currentTime + 0.3 && guard++ < 24) {
        this.playStep(this.step, this.nextNote, stepDur);
        this.step++;
        if (this.step >= 32) {
          this.step = 0;
          this.phrase++;
          if (this.phrase % 4 === 0) this.cycle++;
        }
        this.nextNote += stepDur;
      }
    },
    playStep: function (step, when, dur) {
      var c = this.ctx, st = this.st;
      var bar = this.phrase % 4;                    /* A A' B A'' */
      var pat = (bar === 2) ? this.PHRASE_B : this.PHRASE_A;
      var idx = pat[step];
      /* آخر أربع خطوات في العبارة بتتغير كل دورة */
      if (step >= 28) {
        var e = this.ENDINGS[(this.cycle + bar) % this.ENDINGS.length];
        idx = e[step - 28];
      }
      var sc = st.scale;
      if (idx >= 0) {
        var semi = sc[idx % sc.length] + this.trans + (idx >= sc.length ? 12 : 0);
        var f = st.root * Math.pow(2, semi / 12);
        var o = c.createOscillator(), g = c.createGain(), flt = c.createBiquadFilter();
        o.type = st.wave;
        o.frequency.setValueAtTime(f, when);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1500 + (step % 4) * 220, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.20, when + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, when + dur * 2.1);
        o.connect(flt); flt.connect(g); g.connect(this.musicBus);
        o.start(when); o.stop(when + dur * 2.3);
        /* طبقة أوكتاف خفيفة على أول كل بار */
        if (step % 8 === 0) {
          var o2 = c.createOscillator(), g2 = c.createGain();
          o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2, when);
          g2.gain.setValueAtTime(0.0001, when);
          g2.gain.exponentialRampToValueAtTime(0.07, when + 0.02);
          g2.gain.exponentialRampToValueAtTime(0.0001, when + dur * 3);
          o2.connect(g2); g2.connect(this.musicBus);
          o2.start(when); o2.stop(when + dur * 3.2);
        }
      }
      /* الباص */
      var bassPat = { four: [0, 8, 16, 24], dabke: [0, 6, 12, 18, 24, 28], slow: [0, 16], khaliji: [0, 8, 12, 16, 24, 28] }[st.kick] || [0, 16];
      if (bassPat.indexOf(step) >= 0) {
        var bo = c.createOscillator(), bg = c.createGain();
        bo.type = 'sine';
        bo.frequency.setValueAtTime(st.root / 2 * Math.pow(2, this.trans / 12), when);
        bg.gain.setValueAtTime(0.0001, when);
        bg.gain.exponentialRampToValueAtTime(0.26, when + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.0001, when + dur * 3.4);
        bo.connect(bg); bg.connect(this.musicBus);
        bo.start(when); bo.stop(when + dur * 3.6);
      }
      /* الإيقاع */
      var kick = false;
      if (st.kick === 'four') kick = step % 4 === 0;
      else if (st.kick === 'dabke') kick = step % 8 === 0 || step % 8 === 6;
      else if (st.kick === 'khaliji') kick = step % 8 === 0 || step % 8 === 3;
      else kick = step % 16 === 0;
      if (kick) {
        var ko = c.createOscillator(), kg = c.createGain();
        ko.type = 'sine';
        ko.frequency.setValueAtTime(120, when);
        ko.frequency.exponentialRampToValueAtTime(48, when + 0.11);
        kg.gain.setValueAtTime(0.22, when);
        kg.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        ko.connect(kg); kg.connect(this.musicBus);
        ko.start(when); ko.stop(when + 0.18);
      }
      /* شيكر/تصفيق خفيف */
      if (step % 2 === 1 || (st.kick === 'dabke' && step % 4 === 2)) {
        var len = Math.floor(c.sampleRate * 0.035);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var src = c.createBufferSource(); src.buffer = buf;
        var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
        var sg = c.createGain(); sg.gain.value = 0.05;
        src.connect(hp); hp.connect(sg); sg.connect(this.musicBus);
        src.start(when);
      }
    }
  };

  AD.Sound = Sound;
})();
