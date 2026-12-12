/* ETERNAL :: sound — every age has its own instrument, its own pulse, and its own verb for the tap.
   Nothing is loaded: it is all oscillators and filtered noise, a few nodes at a time. */
(function () {
  var E = window.E;
  var AC = window.AudioContext || window.webkitAudioContext;
  var ac = null, master = null, noiseBuf = null, bed = null, sched = null;
  var muted = false, held = false;
  try { muted = localStorage.getItem('eternal.mute') === '1'; } catch (e) {}

  var S = (E.snd = {});

  function now() { return ac ? ac.currentTime : 0; }

  function ensure() {
    if (ac) { if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} } return true; }
    if (!AC) return false;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted || held ? 0 : 0.8;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 2), ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      sched = setInterval(tick, 220);
    } catch (e) { ac = null; }
    return !!ac;
  }

  function env(g, t, a, d, peak) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(type, f0, f1, t, dur, peak, dest) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, 0.006, dur, peak);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(t, dur, peak, type, f, q, dest) {
    var src = ac.createBufferSource(), g = ac.createGain(), fl = ac.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true;
    fl.type = type || 'bandpass'; fl.frequency.value = f || 1200; fl.Q.value = q || 1;
    env(g, t, 0.004, dur, peak);
    src.connect(fl); fl.connect(g); g.connect(dest || master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /* ---------- the seven beds ---------- */
  var ERA = {
    title:   { root: 110, type: 'sine', det: 5, lp: 420, ng: 0.012, nf: 500, period: 2.4, pulse: 'drumLow' },
    egypt:   { root: 110, type: 'sine', det: 7, lp: 380, ng: 0.016, nf: 520, period: 1.15, pulse: 'drumLow' },
    babylon: { root: 146.8, type: 'triangle', det: 4, lp: 900, ng: 0.010, nf: 1400, period: 0.95, pulse: 'drip' },
    viking:  { root: 82.4, type: 'sawtooth', det: 12, lp: 260, ng: 0.018, nf: 700, period: 1.5, pulse: 'horn' },
    samurai: { root: 196, type: 'triangle', det: 3, lp: 1400, ng: 0.008, nf: 2600, period: 0.78, pulse: 'koto' },
    pirate:  { root: 98, type: 'square', det: 9, lp: 500, ng: 0.012, nf: 900, period: 1.7, pulse: 'bell' },
    industrial: { root: 55, type: 'sawtooth', det: 6, lp: 220, ng: 0.014, nf: 3000, period: 0.52, pulse: 'tick' },
    future:  { root: 130.8, type: 'sawtooth', det: 15, lp: 700, ng: 0.008, nf: 4800, period: 0.66, pulse: 'blip' },
    boss:    { root: 65.4, type: 'sine', det: 11, lp: 300, ng: 0.014, nf: 260, period: 0.95, pulse: 'heart' }
  };
  var cfg = null, nextPulse = 0;

  S.era = function (key) {
    if (!ensure()) return;
    cfg = ERA[key] || ERA.egypt;
    if (bed) {
      try {
        bed.a.stop(); bed.b.stop(); bed.n.stop();
        bed.g1.disconnect(); bed.g2.disconnect();
      } catch (e) {}
      bed = null;
    }
    var t = now();
    var g1 = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cfg.lp;
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(0.055, t + 1.2);
    lp.connect(g1); g1.connect(master);
    var a = ac.createOscillator(), b = ac.createOscillator();
    a.type = cfg.type; a.frequency.value = cfg.root;
    b.type = cfg.type; b.frequency.value = cfg.root; b.detune.value = cfg.det;
    a.connect(lp); b.connect(lp);
    a.start(t); b.start(t);
    var n = ac.createBufferSource(), nf = ac.createBiquadFilter(), g2 = ac.createGain();
    n.buffer = noiseBuf; n.loop = true;
    nf.type = 'bandpass'; nf.frequency.value = cfg.nf; nf.Q.value = 0.7;
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(cfg.ng, t + 2);
    n.connect(nf); nf.connect(g2); g2.connect(master);
    n.start(t);
    bed = { a: a, b: b, n: n, g1: g1, g2: g2 };
    nextPulse = t + 0.4;
  };

  S.stop = function () {
    if (!ac) return;
    if (bed) {
      var t = now();
      bed.g1.gain.cancelScheduledValues(t);
      bed.g1.gain.setTargetAtTime(0.0001, t, 0.25);
      bed.g2.gain.setTargetAtTime(0.0001, t, 0.25);
      try { bed.a.stop(t + 1.2); bed.b.stop(t + 1.2); bed.n.stop(t + 1.2); } catch (e) {}
      bed = null;
    }
    cfg = null;
  };

  /* ---------- the pulse of each age ---------- */
  function pulse(kind, t) {
    if (kind === 'drumLow') {
      tone('sine', 78, 42, t, 0.22, 0.20);
      noise(t, 0.10, 0.05, 'lowpass', 300, 0.7);
    } else if (kind === 'drip') {
      tone('sine', 900, 320, t, 0.09, 0.09);
    } else if (kind === 'horn') {
      var o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 55;
      lp.type = 'lowpass'; lp.frequency.value = 320;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      o.connect(lp); lp.connect(g); g.connect(master);
      o.start(t); o.stop(t + 1.3);
    } else if (kind === 'koto') {
      tone('triangle', 392, 392, t, 0.30, 0.10);
      tone('triangle', 587, 587, t + 0.02, 0.24, 0.05);
    } else if (kind === 'bell') {
      tone('sine', 523, 523, t, 0.9, 0.07);
      tone('sine', 1444, 1444, t, 0.7, 0.035);
      tone('sine', 2823, 2823, t, 0.5, 0.02);
    } else if (kind === 'tick') {
      noise(t, 0.05, 0.08, 'highpass', 2600, 1);
      tone('square', 1400, 1400, t, 0.03, 0.02);
    } else if (kind === 'blip') {
      tone('sine', 880, 1320, t, 0.07, 0.05);
      tone('sine', 1320, 1760, t + 0.09, 0.06, 0.03);
    } else if (kind === 'heart') {
      tone('sine', 62, 40, t, 0.18, 0.18);
      tone('sine', 62, 40, t + 0.22, 0.16, 0.12);
    }
  }
  function tick() {
    if (!ac || !cfg || ac.state !== 'running') return;
    var t = now();
    while (nextPulse < t + 0.5) {
      pulse(cfg.pulse, Math.max(t + 0.02, nextPulse));
      nextPulse += cfg.period;
    }
  }

  /* ---------- the verbs ---------- */
  S.tap = function (key) {
    if (!ac || muted) return;
    var t = now() + 0.01;
    if (key === 'egypt') { noise(t, 0.26, 0.16, 'bandpass', 900, 0.8); noise(t, 0.18, 0.08, 'lowpass', 400, 0.7); }
    else if (key === 'babylon') { noise(t, 0.10, 0.14, 'highpass', 2200, 0.9); tone('sine', 420, 240, t, 0.12, 0.08); tone('sine', 1320, 1320, t + 0.02, 0.35, 0.03); }
    else if (key === 'viking') { noise(t, 0.16, 0.16, 'bandpass', 700, 0.6); tone('sine', 92, 48, t, 0.18, 0.16); }
    else if (key === 'samurai') { noise(t, 0.09, 0.12, 'highpass', 3200, 1.2); tone('sine', 1760, 2100, t, 0.30, 0.06); }
    else if (key === 'pirate') { noise(t, 0.12, 0.18, 'highpass', 1500, 0.7); tone('sine', 120, 50, t, 0.14, 0.14); }
    else if (key === 'industrial') { tone('sine', 1046, 1046, t, 0.45, 0.06); tone('sine', 1568, 1568, t + 0.02, 0.35, 0.03); }
    else if (key === 'future') { tone('sine', 1600, 300, t, 0.13, 0.09); noise(t, 0.08, 0.05, 'highpass', 4000, 1); }
    else { noise(t, 0.22, 0.14, 'bandpass', 1200, 0.8); tone('sine', 300, 700, t, 0.2, 0.07); }
  };
  S.pick = function (key) {
    if (!ac || muted) return;
    var t = now() + 0.01;
    var base = (cfg && cfg.root ? cfg.root : 110) * 4;
    tone('sine', base, base * 1.5, t, 0.16, 0.05);
    tone('sine', base * 2, base * 2, t + 0.03, 0.10, 0.02);
  };
  S.hit = function () {
    if (!ac || muted) return;
    var t = now() + 0.01;
    noise(t, 0.14, 0.16, 'lowpass', 500, 0.6);
    tone('sine', 110, 55, t, 0.2, 0.12);
  };
  S.dead = function () {
    if (!ac || muted) return;
    var t = now() + 0.01;
    tone('sine', 220, 60, t, 1.1, 0.10);
    noise(t, 0.8, 0.06, 'lowpass', 400, 0.6);
  };
  S.gate = function () {
    if (!ac || muted) return;
    var t = now() + 0.01;
    [220, 330, 440, 660].forEach(function (f, i) {
      tone('sine', f, f, t + i * 0.08, 0.9, 0.045);
    });
  };
  S.beat = function () {
    if (!ac || muted) return;
    var t = now() + 0.01;
    [196, 294, 392].forEach(function (f, i) { tone('triangle', f, f, t + i * 0.06, 1.4, 0.05); });
  };
  S.mute = function (v) {
    muted = v === undefined ? !muted : !!v;
    try { localStorage.setItem('eternal.mute', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted || held ? 0 : 0.8, now(), 0.05);
    return muted;
  };
  S.hold = function (value) {
    held = value;
    if (master) master.gain.setTargetAtTime(muted || held ? 0 : 0.8, now(), 0.05);
  };
  S.isMuted = function () { return muted; };
  S.init = ensure;

  /* the context can only be created from a gesture */
  document.addEventListener('pointerdown', function () { ensure(); }, { passive: true });
  document.addEventListener('touchstart', function () { ensure(); }, { passive: true });
  var btn = document.getElementById('mute');
  if (btn) {
    btn.textContent = muted ? '🔇' : '🔊';
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      ensure();
      btn.textContent = S.mute() ? '🔇' : '🔊';
    });
  }
})();
