/* ============================================================
   game.js — الحالة، السواقة من فوق، البنزين، المحطات، والرحلة
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var U = AD.util;
  var clamp = U.clamp, fmt = U.fmt;

  var reactionDeck = {};
  function resetReactions() { reactionDeck = {}; }
  function pickReaction(rating, hasBeat) {
    var src = hasBeat && AD.BEAT_REACTIONS ? AD.BEAT_REACTIONS : AD.REACTIONS;
    var pool = (src && src[rating]) || [];
    if (!pool.length) return '';
    var deckKey = rating + (hasBeat ? ':beat' : '');
    var d = reactionDeck[deckKey];
    if (!d || !d.length) {
      d = pool.slice();
      for (var i = d.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = d[i]; d[i] = d[j]; d[j] = t;
      }
      reactionDeck[deckKey] = d;
    }
    return d.pop();
  }
  var Sound = AD.Sound, Map = AD.Map;

  var SAVE_KEY = 'arabdrive.save.v4';
  var OLD_KEY = 'arabdrive.save.v3';
  var DEFAULT_SAVE = {
    wallet: 0, best: 0, owned: ['lada'], car: 'lada',
    stage: 0, maxStage: 0, board: [], sound: true, music: true, name: '', quality: 'auto',
    stars: {}, upgrades: {}, delivered: {}, totalKm: 0, runs: 0, v: 4
  };
  var memSave = null;
  function readKey(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function loadSave() {
    var raw = readKey(SAVE_KEY);
    if (!raw && memSave) return JSON.parse(JSON.stringify(memSave));
    var data = {};
    try { data = JSON.parse(raw || '{}') || {}; } catch (e) { data = {}; }
    var s = Object.assign({}, DEFAULT_SAVE, data);
    if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['lada'];
    if (!Array.isArray(s.board)) s.board = [];
    if (!s.stars || typeof s.stars !== 'object') s.stars = {};
    if (!s.upgrades || typeof s.upgrades !== 'object') s.upgrades = {};
    if (!s.delivered || typeof s.delivered !== 'object') s.delivered = {};
    if (!raw) {
      var old = readKey(OLD_KEY);
      if (old) {
        try {
          var o = JSON.parse(old) || {};
          s.wallet = Math.max(s.wallet, o.wallet || 0);
          s.best = Math.max(s.best, o.best || 0);
          if (Array.isArray(o.owned)) o.owned.forEach(function (id) {
            if (AD.CARS.some(function (c) { return c.id === id; }) && s.owned.indexOf(id) < 0) s.owned.push(id);
          });
          if (o.car && AD.CARS.some(function (c) { return c.id === o.car; })) s.car = o.car;
          s.stage = Math.min(o.stage || 0, AD.CITIES.length - 1);
          s.maxStage = Math.max(s.maxStage, s.stage);
          if (Array.isArray(o.board)) s.board = o.board;
          if (typeof o.name === 'string') s.name = o.name;
          if (o.stars) s.stars = o.stars;
          if (o.upgrades) s.upgrades = o.upgrades;
          if (typeof o.sound === 'boolean') s.sound = o.sound;
          if (typeof o.music === 'boolean') s.music = o.music;
          if (o.quality) s.quality = o.quality;
        } catch (e) {}
      }
    }
    return s;
  }
  var save = loadSave();
  function persist() {
    memSave = save;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  var carById = AD.carById;
  function carStats(carId) {
    var car = carById(carId);
    var u = (save.upgrades && save.upgrades[car.id]) || {};
    var e = u.engine || 0, g = u.grip || 0, t = u.tank || 0;
    return {
      top: car.top + e * 2.6,
      accel: car.accel + e * 2,
      handling: car.handling + g * 0.45,
      tank: car.tank + t * 18,
      color: car.color,
      dash: car.dash
    };
  }
  function totalStars() {
    return Object.keys(save.stars).reduce(function (n, k) { return n + (save.stars[k] || 0); }, 0);
  }
  function cityStars(i) { return save.stars[i] || 0; }
  function cityUnlocked(i) {
    return i === 0 || cityStars(i - 1) > 0 || i <= (save.maxStage || 0);
  }

  var Q = { mode: 'auto', level: 1, auto: true, ema: 16.7, bad: 0, good: 0, cooldown: 0, ceil: 2 };
  Q.mode = (save.quality === 'high' || save.quality === 'fast') ? save.quality : 'auto';
  Q.auto = Q.mode === 'auto';
  Q.level = Q.mode === 'high' ? 2 : (Q.mode === 'fast' ? 0 : 1);
  var dprCap = function () { return Q.level >= 2 ? 1.5 : (Q.level === 1 ? 1.25 : 1); };

  var G = {
    mode: 'menu',
    stage: Math.min(save.stage || 0, AD.CITIES.length - 1),
    x: 0, y: 0, heading: 0, speed: 0, steer: 0, u: 0, uTarget: 0,
    fuel: 100, cash: 0, points: 0, combo: 0, bestCombo: 0,
    nitro: 0, nitroCd: 0, braking: false,
    objects: [], parts: [], floats: [],
    shake: 0, flash: 0, time: 0, wiper: 0,
    hits: 0, coins: 0, near: 0, legTime: 0, runTime: 0, wallCd: 0,
    legCoins: 0, legHits: 0, legNear: 0, legNitro: 0, legSpeedT: 0,
    legRefuel: 0, legDist: 0, legTarget: 1, destDist: 0, dist: 0,
    arriveT: 0, arrivePhase: '', arriveInfo: null,
    challengeOk: false, challengeDone: false,
    starsEarned: 0, runCash: 0, dirty: false,
    fps: 60, renderMs: 0, forceRender: true, legStartPoints: 0,
    finished: false, behind: 0,
    map: null, cam: { x: 0, y: 0 }, surface: 'road', refuel: 0, refuelToast: false,
    steerHeld: false, lean: 0, slip: 0, markT: 0, marks: [], nitroPunch: 0, hitCd: 0, blockCd: 0,
    route: null, routeT: 0
  };
  var pointFrac = 0;
  var vigCache = null;

  var city = function () { return AD.CITIES[G.stage]; };

  function addPoints(n) {
    G.points = Math.max(0, G.points + n);
    pointFrac += n;
    while (pointFrac >= 1) { G.points += 0; pointFrac -= 1; }
  }
  function addCash(n) {
    G.cash = Math.max(0, G.cash + n);
    G.runCash = G.cash;
  }

  var lastVib = 0;
  function vibrate(ms) {
    try {
      if (!navigator.vibrate || save.haptics === false) return;
      var t = Date.now();
      if (t - lastVib < 70) return;   /* الصدمات المتكررة ما تعملش زنة كل مرة */
      lastVib = t;
      navigator.vibrate(ms);
    } catch (e) {}
  }

  function burst(x, y, color, n, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, v = spd * (0.4 + Math.random() * 0.9);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, color: color });
    }
  }
  function updateFloats(dt) {
    for (var i = G.floats.length - 1; i >= 0; i--) {
      var f = G.floats[i];
      f.y += (f.vy || -14) * dt;
      f.life -= dt * 0.9;
      if (f.life <= 0) G.floats.splice(i, 1);
    }
  }

  function updateParts(dt) {
    for (var i = G.parts.length - 1; i >= 0; i--) {
      var p = G.parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) G.parts.splice(i, 1);
    }
  }

  function challengeState() {
    var c = city(), ch = c.challenge;
    var val = 0, done = false;
    var moved = G.legTime > 6;
    switch (ch.kind) {
      case 'coins': val = G.legCoins; done = val >= ch.value; break;
      case 'clean': val = G.legHits; done = moved && val <= ch.value; break;
      case 'nonitro': val = G.legNitro; done = moved && val === 0; break;
      case 'combo': val = G.bestCombo; done = val >= ch.value; break;
      case 'near': val = G.legNear; done = moved && val >= ch.value; break;
      case 'fuel': val = Math.round(G.fuel); done = val >= ch.value; break;
      case 'speed': val = Math.floor(G.legSpeedT); done = val >= ch.value; break;
    }
    return { val: val, done: done };
  }

  function resetLeg() {
    G.dist = 0;
    G.legTime = 0;
    G.legCoins = 0; G.legHits = 0; G.legNear = 0; G.legNitro = 0; G.legSpeedT = 0;
    G.legRefuel = 0;
    G.bestCombo = 0;
    G.arriveT = 0;
    G.arrivePhase = '';
    G.arriveInfo = null;
    G.challengeDone = false;
    G.challengeOk = false;
    G.parts.length = 0;
    G.floats.length = 0;
    G.marks.length = 0;
    G.lean = 0; G.slip = 0;
    G.combo = 0;
    G.refuel = 0; G.refuelToast = false;
  }

  function placeCar() {
    var m = G.map;
    G.x = m.start.x; G.y = m.start.y; G.heading = m.start.heading;
    G.speed = 0; G.steer = 0; G.u = 0; G.uTarget = 0; G.lean = 0; G.slip = 0;
    G.marks.length = 0; G.floats.length = 0;
    G.cam.x = G.x; G.cam.y = G.y;
    G.destDist = Map.distToDest(m, G.x, G.y);
    G.legTarget = Math.max(60, G.destDist);
    G.legDist = 0;
  }

  function startRun(fromStage) {
    window.ARAB_DRIVE_RUNNING = true;
    if (typeof fromStage === 'number') {
      G.stage = clamp(fromStage, 0, AD.CITIES.length - 1);
      save.stage = G.stage;
    }
    G.fuel = 100; G.cash = 0; G.points = 0; G.combo = 0;
    G.nitro = 0; G.nitroCd = 0;
    G.shake = 0; G.flash = 0;
    G.hits = 0; G.coins = 0; G.near = 0; G.runTime = 0;
    G.finished = false;
    G.braking = false;
    pointFrac = 0;
    resetReactions();
    G.map = Map.build(city(), G.stage);
    placeCar();
    seedTraffic();
    resetLeg();
    G.mode = 'play';
    Sound.resume();
    if (Sound.on && Sound.musicOn) Sound.startMusic(city().radio.style);
    persist();
    AD.UI.hideScreens();
    AD.UI.updateHud(true);
    AD.UI.legBanner(city());
    if (G.stage === 0 && AD.UI.showPrologue && !window.__prologueShown) {
      window.__prologueShown = true;
      AD.UI.showPrologue(AD.PROLOGUE);
    }
  }

  function arriveCity() {
    if (G.mode !== 'play') return;
    var c = city();
    var ch = challengeState();
    var clean = G.legHits <= c.hitGoal;
    var par = c.par || 90;
    var fast = G.legTime <= par * 1.02 && G.legHits <= 1;
    var late = G.legTime > par * 1.45 || G.legHits >= 4;
    var stars = 1;
    if (ch.done) stars++;
    if (clean) stars++;
    var starBase = stars >= 3 ? 1500 : (stars === 2 ? 1000 : 600);
    var bonus = Math.round(starBase * (1 + (fast ? 0.25 : 0) - (late ? 0.15 : 0)));
    var rating = stars >= 3 ? (late ? 'celebrateLate' : 'celebrate')
      : (stars === 2 ? (late ? 'waited' : 'thanks') : 'sad');
    if (G.stage >= AD.CITIES.length - 1) rating = 'finale';
    if (G.stage === 0 && rating === 'sad') rating = late ? 'waited' : 'thanks';
    G.starsEarned = stars;
    var prev = cityStars(G.stage);
    if (stars > prev) save.stars[G.stage] = stars;
    save.maxStage = Math.max(save.maxStage || 0, Math.min(AD.CITIES.length - 1, G.stage + 1));
    save.delivered[G.stage] = {
      rating: rating, stars: stars, time: Math.round(G.legTime), at: Date.now()
    };
    save.totalKm = (save.totalKm || 0) + Math.max(0.2, G.legDist / 1000);
    addPoints(bonus);
    addCash(600);
    G.fuel = Math.min(100, G.fuel + 15);
    G.arriveInfo = {
      city: c, stars: stars, bonus: bonus, rating: rating,
      reaction: pickReaction(rating, !!c.beat),
      voice: (late && c.voiceLate) ? c.voiceLate : (c.voice || ''), beat: c.beat || null,
      challenge: ch, challengeDone: ch.done,
      clean: clean, last: G.stage >= AD.CITIES.length - 1
    };
    G.mode = 'arrive';
    G.arrivePhase = 'scene';
    G.arriveT = 2.6;
    if (AD.UI.setSceneHud) AD.UI.setSceneHud(true);
    Sound.arrive();
    Sound.cityJingle(c.radio.style);
    persist();
  }

  function continueRun() {
    var info = G.arriveInfo;
    if (AD.UI.setSceneHud) AD.UI.setSceneHud(false);
    AD.UI.hideArrive();
    if (info && info.last) { finishJourney(); return; }
    G.stage = Math.min(AD.CITIES.length - 1, G.stage + 1);
    save.stage = G.stage;
    persist();
    G.map = Map.build(city(), G.stage);
    placeCar();
    seedTraffic();
    resetLeg();
    G.mode = 'play';
    if (Sound.on && Sound.musicOn) Sound.startMusic(city().radio.style);
    AD.UI.legBanner(city());
    AD.UI.updateHud(true);
  }

  var TRIP_BONUS = 2500;
  function finishJourney() {
    G.finished = true;
    addCash(TRIP_BONUS);
    G.tripBonus = TRIP_BONUS;
    gameOver('finish');
  }

  function gameOver(reason) {
    if (G.mode === 'over') return;
    window.ARAB_DRIVE_RUNNING = false;
    G.mode = 'over';
    save.best = Math.max(save.best, Math.round(G.points));
    save.wallet = (save.wallet || 0) + Math.round(G.cash);
    save.runs = (save.runs || 0) + 1;
    persist();
    Sound.setEngine(0, false);
    Sound.stopMusic();
    AD.UI.hideArrive();
    AD.UI.showOver(reason, {
      points: Math.round(G.points), cash: Math.round(G.cash), city: city(),
      dist: G.dist, hits: G.hits, coins: G.coins, finished: !!G.finished
    });
  }

  function update(dt) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.6);
    updateParts(dt);
    updateFloats(dt);
    if (G.mode === 'menu') { updateDemo(dt); return; }
    if (G.mode === 'paused') return;
    if (G.mode === 'arrive') {
      G.arriveT -= dt;
      G.speed = Math.max(0, G.speed - 40 * dt);
      if (G.arriveT <= 0 && G.arrivePhase === 'scene') {
        G.arrivePhase = 'card';
        AD.UI.showArrive(G.arriveInfo);
      }
      return;
    }
    if (G.mode !== 'play') return;

    var st = carStats(save.car);
    var w = AD.WEATHER[city().weather] || AD.WEATHER.clear;
    G.runTime += dt;
    G.legTime += dt;

    /* العجلة بترجع لنصها لو إيده شالت، زي عجلة حقيقية */
    if (!G.steerHeld) G.steer *= Math.max(0, 1 - dt * 6);
    var steerRate = st.handling * 0.30 * (0.75 + w.grip * 0.25);
    var grip = clamp(G.speed / 4.5, 0, 1);
    var fast = clamp(G.speed / 30, 0, 1);
    G.heading += G.steer * steerRate * grip * (1 - 0.12 * fast) * dt;

    /* ميل العربية في اللفة + انزلاق بيتحسب للكاوتش */
    G.lean += (G.steer * fast * 0.26 - G.lean) * Math.min(1, dt * 7);
    G.slip = G.steer * fast;

    var cruise = Math.min(st.top * 0.62, 30);
    var rate;
    if (G.nitro > 0) {
      G.nitro -= dt;
      cruise = Math.min(cruise * 1.35, 40);
      rate = st.accel * 1.05;
      if (G.nitroPunch < 1) G.nitroPunch = 1;
    } else {
      rate = st.accel * 0.52;
    }
    if (G.braking) G.speed = Math.max(0, G.speed - 26 * dt);
    else if (G.speed < cruise) G.speed = Math.min(cruise, G.speed + rate * dt);
    else G.speed = Math.max(cruise, G.speed - 20 * dt);
    if (G.nitroPunch > 0) G.nitroPunch = Math.max(0, G.nitroPunch - dt * 1.6);
    if (G.nitroCd > 0) G.nitroCd -= dt;

    /* علامات كاوتش وقت الفرملة أو اللفة العنيفة */
    G.markT -= dt;
    if (G.speed > 5 && G.markT <= 0 && (G.braking || Math.abs(G.slip) > 0.42)) {
      G.markT = 0.05;
      var ca = Math.cos(G.heading), sa = Math.sin(G.heading);
      for (var sd = -1; sd <= 1; sd += 2) {
        G.marks.push({ x: G.x - ca * 1.7 + sa * 1.05 * sd, y: G.y - sa * 1.7 - ca * 1.05 * sd, a: G.heading, life: 1 });
      }
      while (G.marks.length > 240) G.marks.shift();
      if (G.braking && G.speed > 9 && Math.random() < 0.55) {
        G.parts.push({ x: G.x - ca * 2.2, y: G.y - sa * 2.2, vx: -ca * 2 + (Math.random() - 0.5) * 3, vy: -sa * 2 + (Math.random() - 0.5) * 3, life: 0.7 + Math.random() * 0.5, color: 'rgba(214,214,214,.55)' });
      }
    }
    for (var mi = G.marks.length - 1; mi >= 0; mi--) {
      G.marks[mi].life -= dt * 0.09;
      if (G.marks[mi].life <= 0) G.marks.splice(mi, 1);
    }

    var surf = Map.surfaceAt(G.map, G.x, G.y);
    G.surface = surf;
    var surfMul = surf === 'park' ? 0.55 : 1;
    if (surf === 'park') G.speed = Math.min(G.speed, cruise * 0.55);

    var nx = G.x + Math.cos(G.heading) * G.speed * surfMul * dt;
    var ny = G.y + Math.sin(G.heading) * G.speed * surfMul * dt;
    if (G.wallCd > 0) G.wallCd -= dt;
    if (G.blockCd > 0) G.blockCd -= dt;

    /* السور اللي حوالين المدينة: بيوقّفه بحاجة بيشوفها،
       ومن غير ما ياخد خبطة كل فريم وهو بيتحك فيه */
    var wl = G.map.wall, wr = 2.6;
    if (wl && (nx < wl.x0 + wr || nx > wl.x1 - wr || ny < wl.y0 + wr || ny > wl.y1 - wr)) {
      var spd = Math.abs(G.speed);
      G.x = clamp(nx, wl.x0 + wr, wl.x1 - wr);
      G.y = clamp(ny, wl.y0 + wr, wl.y1 - wr);
      if (G.wallCd > 0) {
        G.speed = Math.min(G.speed, 1.5);
      } else if (spd > 3.2) {
        G.speed = -Math.min(2.5, spd * 0.22);
        if (G.hitCd <= 0) { G.hits++; G.legHits++; G.hitCd = 0.35; }
        G.wallCd = 0.7;
        G.shake = 1.4; G.flash = 0.8;
        Sound.crash(1);
        vibrate(28);
        burst(G.x, G.y, '#e8dcc4', 16, 30);
        if (G.combo > 0) G.combo = 0;
      } else {
        G.speed = 0;
      }
    } else if (Map.collide(G.map, nx, ny, 2.1)) {
      /* نفس منطق السور: الخبطة تتحسب مرة، ولو لازق في الحيطة يوقف بس */
      var bspd = Math.abs(G.speed);
      G.speed = bspd > 3.2 ? -Math.min(2.5, bspd * 0.22) : 0;
      if (G.blockCd <= 0 && bspd > 3.2) {
        if (G.hitCd <= 0) { G.hits++; G.legHits++; G.hitCd = 0.35; }
        G.shake = 1.3; G.flash = 0.75;
        Sound.crash(0.85);
        vibrate(26);
        burst(G.x, G.y, '#ffd08a', 15, 28);
        if (G.combo > 0) G.combo = 0;
        G.blockCd = 0.8;
      }
    } else {
      G.x = nx; G.y = ny;
    }
    updateTraffic(dt);
    G.legDist += Math.abs(G.speed) * dt;
    G.dist += Math.abs(G.speed) * dt;

    var burn = (0.30 + Math.abs(G.speed) * 0.016) * (100 / st.tank) * (surf === 'park' ? 1.5 : 1);
    G.fuel -= burn * dt;
    if (G.fuel <= 0) { G.fuel = 0; AD.UI.updateHud(true); gameOver('fuel'); return; }

    if (G.hitCd > 0) G.hitCd -= dt;

    var stn = Map.stationAt(G.map, G.x, G.y);
    if (stn && G.fuel < 99.5) {
      G.refuel += dt;
      G.fuel = Math.min(100, G.fuel + 26 * dt);
      G.speed = Math.min(G.speed, 6);
      if (G.refuel > 0.4 && !G.refuelToast) {
        G.refuelToast = true;
        AD.UI.toast('بتمون… البنزين بيرجع');
      }
    } else if (G.refuel > 0.4) {
      G.refuel = 0; G.refuelToast = false;
      G.legRefuel++;
    } else { G.refuel = 0; G.refuelToast = false; }

    var coin = Map.coinAt(G.map, G.x, G.y, 4.2);
    if (coin) {
      G.coins++; G.legCoins++;
      G.combo++; if (G.combo > G.bestCombo) G.bestCombo = G.combo;
      addCash(15); addPoints(25);
      Sound.coin(G.combo);
      burst(G.x, G.y, '#ffd86b', 8, 20);
      G.floats.push({ x: G.x, y: G.y, text: '+15', color: '#ffd86b', life: 1, vy: -18 });
      if (G.combo === 5 || G.combo === 10 || G.combo === 15) {
        G.floats.push({ x: G.x, y: G.y - 3, text: 'كومبو ×' + G.combo, color: '#8ef0b3', life: 1.4, vy: -12 });
        Sound.blip(660 + G.combo * 20, 0.16, 'triangle', 0.08, 1.3);
      }
    }

    addPoints(Math.abs(G.speed) * dt * 0.30);
    if (G.speed * 3.6 > 90) G.legSpeedT += dt;

    /* الكاميرا بتسبق العربية شوية في اتجاه الحركة عشان السرعة تتحس */
    var ahead = Math.min(30, G.speed * 0.95);
    var lookX = G.x + Math.cos(G.heading) * ahead;
    var lookY = G.y + Math.sin(G.heading) * ahead;
    var camK = Math.min(1, dt * (G.mode === 'play' ? 6.2 : 4));
    G.cam.x += (lookX - G.cam.x) * camK;
    G.cam.y += (lookY - G.cam.y) * camK;

    G.destDist = Map.distToDest(G.map, G.x, G.y);
    var ch = challengeState();
    G.challengeOk = ch.done;
    if (ch.done && !G.challengeDone) {
      G.challengeDone = true;
      AD.UI.toast('التحدي خلص: ' + city().challenge.label);
      Sound.blip(880, 0.1, 'triangle', 0.07, 1.5);
    }

    G.routeT -= dt;
    if (G.routeT <= 0 && G.map.dest) {
      G.routeT = 0.6;
      G.route = Map.route(G.map, G.x, G.y, G.map.dest.x, G.map.dest.y);
    }

    if (G.destDist <= G.map.dest.r) { arriveCity(); return; }
    if (G.dirty) { persist(); G.dirty = false; }
  }

  var TDX = [1, 0, -1, 0], TDY = [0, 1, 0, -1];

  /* عربيات المرور بتفضل حوالين اللاعب: اللي بتبعد بترجع تظهر في شارع
     قريب، فالدنيا ما تبقاش فاضية ولا الزحمة تتكدس في حتة واحدة */
  function trafficNear(c) {
    var m = G.map;
    for (var t = 0; t < 14; t++) {
      var i = Math.round(G.x / m.B) + Math.round((Math.random() - 0.5) * 6);
      var j = Math.round(G.y / m.B) + Math.round((Math.random() - 0.5) * 6);
      i = Math.max(0, Math.min(m.cols, i));
      j = Math.max(0, Math.min(m.rows, j));
      var dx = i * m.B - G.x, dy = j * m.B - G.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 88 && d < 250) {
        c.i = i; c.j = j; c.t = Math.random();
        c.dir = Math.floor(Math.random() * 4);
        c.cool = 0.5;
        return;
      }
    }
  }

  function seedTraffic() {
    var list = (G.map && G.map.traffic) || [];
    for (var i = 0; i < list.length; i++) trafficNear(list[i]);
  }
  function updateTraffic(dt) {
    var m = G.map, list = (m && m.traffic) || [], B = m ? m.B : 84;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.cool > 0) { c.cool -= dt; continue; }
      c.t += c.speed * dt / B;
      var guard = 0;
      while (c.t >= 1 && guard++ < 4) {
        c.t -= 1;
        c.i += TDX[c.dir]; c.j += TDY[c.dir];
        var r = Math.random();
        if (r < 0.60) { /* كمل على طول */ }
        else if (r < 0.80) c.dir = (c.dir + 1) % 4;
        else c.dir = (c.dir + 3) % 4;
        if (c.i + TDX[c.dir] < 0 || c.i + TDX[c.dir] > m.cols ||
            c.j + TDY[c.dir] < 0 || c.j + TDY[c.dir] > m.rows) {
          c.dir = (c.dir + 2) % 4;
        }
      }
      var p = Map.trafficPos(m, c);
      var dx = p.x - G.x, dy = p.y - G.y;
      if (dx * dx + dy * dy > 250 * 250) { trafficNear(c); continue; }
      var d2 = dx * dx + dy * dy;
      /* عدّيت جنبه بسرعة من غير ما تخبط: نقط وكومبو وصوت */
      if (d2 > 30 && d2 < 100 && Math.abs(G.speed) > 9 && !c.near) {
        c.near = 1;
        G.legNear++; G.near++;
        G.combo++; if (G.combo > G.bestCombo) G.bestCombo = G.combo;
        addPoints(40);
        Sound.near();
        G.floats.push({ x: G.x, y: G.y - 2, text: 'عدّيت جنبه!', color: '#9ad8ff', life: 1, vy: -16 });
        burst(G.x, G.y, 'rgba(154,216,255,.9)', 4, 14);
      } else if (d2 > 400) { c.near = 0; }
      if (d2 < 25) {
        c.cool = 0.9;
        if (Math.abs(G.speed) > 2) {
          G.speed = -Math.min(2.2, Math.abs(G.speed) * 0.2);
          if (G.hitCd <= 0) { G.hits++; G.legHits++; G.hitCd = 0.35; }
          G.shake = 1.3; G.flash = 0.7;
          Sound.crash(1);
          vibrate(26);
          burst(G.x, G.y, '#ffd08a', 15, 28);
          if (G.combo > 0) G.combo = 0;
        }
      }
    }
  }

  function updateDemo(dt) {
    if (!G.map) G.map = Map.build(AD.CITIES[Math.min(G.stage, AD.CITIES.length - 1)], G.stage);
    G.cam.x = G.map.dest.bx * 0.55 + Math.sin(G.time * 0.06) * 140;
    G.cam.y = G.map.dest.by * 0.6 + Math.cos(G.time * 0.06) * 110;
  }

  function render() {
    var ctx = AD.UI.ctx();
    var W = AD.UI.W(), H = AD.UI.H();
    if (!G.map) G.map = Map.build(city(), G.stage);
    var sh = G.shake;
    ctx.save();
    if (sh > 0) ctx.translate((Math.random() - 0.5) * 5 * sh, (Math.random() - 0.5) * 5 * sh);
    Map.draw(ctx, G.map, G.cam, W, H, { time: G.time, dpr: AD.UI.DPR ? AD.UI.DPR() : 1, level: Q.level });
    if (G.mode === 'play' || G.mode === 'arrive') {
      var k = G.map.pxm;
      var csx = W / 2 + (G.x - G.cam.x) * k, csy = H / 2 + (G.y - G.cam.y) * k;

      /* خط المسار على الشوارع */
      if (G.route && G.route.pts && G.route.pts.length > 1) {
        var rp = G.route.pts;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,205,90,.30)';
        ctx.lineWidth = 1.9 * k;
        ctx.beginPath();
        ctx.moveTo(W / 2 + (G.x - G.cam.x) * k, H / 2 + (G.y - G.cam.y) * k);
        for (var pi = 0; pi < rp.length; pi++) {
          ctx.lineTo(W / 2 + (rp[pi].x - G.cam.x) * k, H / 2 + (rp[pi].y - G.cam.y) * k);
        }
        ctx.lineTo(W / 2 + (G.map.dest.x - G.cam.x) * k, H / 2 + (G.map.dest.y - G.cam.y) * k);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,230,155,.60)';
        ctx.lineWidth = 0.5 * k;
        ctx.stroke();
        ctx.restore();
      }

      /* علامات الكاوتش على الأسفلت */
      for (var mk2 = 0; mk2 < G.marks.length; mk2++) {
        var mk = G.marks[mk2];
        var mx = W / 2 + (mk.x - G.cam.x) * k, my = H / 2 + (mk.y - G.cam.y) * k;
        if (mx < -24 || mx > W + 24 || my < -24 || my > H + 24) continue;
        ctx.save();
        ctx.translate(mx, my); ctx.rotate(mk.a);
        ctx.fillStyle = 'rgba(22,24,28,' + (0.34 * mk.life) + ')';
        ctx.fillRect(-1.8 * k, -0.44 * k, 3.6 * k, 0.88 * k);
        ctx.restore();
      }

      Map.drawCar(ctx, W, H, carById(save.car), { heading: G.heading, braking: G.braking, sx: csx, sy: csy, lean: G.lean });

      /* خطوط سرعة وقت النيترو */
      if (G.nitro > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        var maxR = Math.max(W, H) * 0.62;
        for (var sl = 0; sl < 14; sl++) {
          var aa2 = (sl / 14) * 6.283 + G.time * 1.6;
          var rr0 = maxR * (0.74 + ((sl * 37) % 9) / 30);
          ctx.strokeStyle = 'rgba(174,224,255,' + (0.10 + 0.10 * ((sl * 13) % 7) / 7) + ')';
          ctx.lineWidth = 1.2 + ((sl * 7) % 3) * 0.6;
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(aa2) * rr0, H / 2 + Math.sin(aa2) * rr0);
          ctx.lineTo(W / 2 + Math.cos(aa2) * (rr0 + 42), H / 2 + Math.sin(aa2) * (rr0 + 42));
          ctx.stroke();
        }
        ctx.restore();
      }

      for (var i = 0; i < G.parts.length; i++) {
        var p = G.parts[i];
        var sx = W / 2 + (p.x - G.cam.x) * k, sy = H / 2 + (p.y - G.cam.y) * k;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
        ctx.globalAlpha = 1;
      }

      /* أرقام طايرة: +15، كومبو، عدّيت جنبه */
      if (G.floats.length) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 13px "Noto Kufi Arabic", system-ui, sans-serif';
        for (var fi = 0; fi < G.floats.length; fi++) {
          var fl = G.floats[fi];
          var fx = W / 2 + (fl.x - G.cam.x) * k, fy = H / 2 + (fl.y - G.cam.y) * k;
          ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
          ctx.fillStyle = 'rgba(0,0,0,.55)';
          ctx.fillText(fl.text, fx + 1, fy + 1);
          ctx.fillStyle = fl.color || '#fff';
          ctx.fillText(fl.text, fx, fy);
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
    ctx.restore();

    if (G.mode === 'play' && G.map && G.map.dest) {
      var d = G.map.dest;
      var dx = (d.x - G.x) * G.map.pxm, dy = (d.y - G.y) * G.map.pxm;
      var onScreen = Math.abs(dx) < W / 2 - 30 && Math.abs(dy) < H / 2 - 30;
      if (!onScreen) {
        var a = Math.atan2(dy, dx);
        var rr = Math.min(W, H) * 0.40;
        var ax = W / 2 + Math.cos(a) * rr, ay = H / 2 + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(ax, ay); ctx.rotate(a);
        ctx.fillStyle = 'rgba(88,214,141,.95)';
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, 9); ctx.lineTo(-8, -9); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    /* فينييت وشمس خفيفة عشان الصورة تبان أعمق */
    if (!vigCache || vigCache.w !== W || vigCache.h !== H) {
      var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(6,8,14,.38)');
      var sun = ctx.createLinearGradient(0, 0, W * 0.25, H);
      sun.addColorStop(0, 'rgba(255,214,140,.10)');
      sun.addColorStop(0.55, 'rgba(255,214,140,.02)');
      sun.addColorStop(1, 'rgba(40,60,90,.06)');
      vigCache = { w: W, h: H, vg: vg, sun: sun };
    }
    ctx.fillStyle = vigCache.sun;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = vigCache.vg;
    ctx.fillRect(0, 0, W, H);

    var wx = city().weather;
    if (wx === 'rain') { ctx.fillStyle = 'rgba(40,60,90,.16)'; ctx.fillRect(0, 0, W, H); }
    else if (wx === 'dust') { ctx.fillStyle = 'rgba(196,150,90,.16)'; ctx.fillRect(0, 0, W, H); }
    else if (wx === 'sun') { ctx.fillStyle = 'rgba(255,210,120,.07)'; ctx.fillRect(0, 0, W, H); }
    if (G.flash > 0) {
      ctx.fillStyle = 'rgba(255,120,90,' + (0.30 * G.flash) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (AD.UI.drawControls) AD.UI.drawControls(ctx, W, H);
  }

  var STEP = 1 / 60;
  var lastT = 0, acc = 0, fpsAcc = 0, fpsN = 0, hudT = 0;

  function frame(t) {
    requestAnimationFrame(frame);
    if (!lastT) { lastT = t; return; }
    var dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.2) dt = 0.2;
    acc += dt;
    var guard = 0;
    while (acc >= STEP && guard < 4) { update(STEP); acc -= STEP; guard++; }
    if (guard >= 4) acc = 0;

    var live = G.mode === 'play' || G.mode === 'menu' || G.mode === 'arrive';
    if (live || G.forceRender) {
      var t0 = performance.now();
      render();
      var rd = performance.now() - t0;
      G.renderMs = G.renderMs ? G.renderMs * 0.9 + rd * 0.1 : rd;
      G.forceRender = false;
    }
    hudT += dt;
    if (hudT > 0.15) { hudT = 0; AD.UI.updateHud(); }
    fpsAcc += dt; fpsN++;
    if (fpsAcc >= 0.5) { G.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    adaptQuality(dt);
  }

  function adaptQuality(dt) {
    if (!Q.auto) return;
    var ms = Math.min(dt, 0.25) * 1000;
    Q.ema += (ms - Q.ema) * 0.08;
    if (Q.cooldown > 0) { Q.cooldown -= dt; return; }
    if (Q.ema > 20 && Q.level > 0) {
      Q.bad += dt; Q.good = 0;
      if (Q.bad > 1.2) { Q.level--; Q.ceil = Math.min(Q.ceil, Q.level); Q.bad = 0; Q.cooldown = 2.5; AD.UI.applyQuality(); }
    } else if (Q.ema < 17.6 && Q.level < Q.ceil) {
      Q.good += dt; Q.bad = 0;
      if (Q.good > 6) { Q.level++; Q.good = 0; Q.cooldown = 6; AD.UI.applyQuality(); }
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
    G.legNitro++;
    Sound.nitro();
    burst(G.x, G.y, '#9ad8ff', 12, 24);
  }

  function setQuality(mode) {
    Q.mode = mode;
    Q.auto = mode === 'auto';
    Q.level = mode === 'fast' ? 0 : (mode === 'high' ? 2 : 1);
    Q.ema = 16.7; Q.bad = 0; Q.good = 0; Q.cooldown = 0;
    save.quality = mode;
    persist();
    AD.UI.applyQuality();
  }

  var Game = {
    G: G, Q: Q,
    save: function () { return save; },
    get saveData() { return save; },
    persist: persist, carStats: carStats, totalStars: totalStars, cityStars: cityStars,
    cityUnlocked: cityUnlocked, city: city,
    nextCity: function () { return AD.CITIES[Math.min(G.stage + 1, AD.CITIES.length - 1)]; },
    startRun: startRun, arriveCity: arriveCity, continueRun: continueRun, gameOver: gameOver,
    nitroFire: nitroFire, setQuality: setQuality, challengeState: challengeState,
    addPoints: addPoints, addCash: addCash,
    brake: function (on) { G.braking = !!on; },
    steer: function (v) { G.steer = clamp(v, -1, 1); G.u = G.steer; G.uTarget = G.steer; },
    dprCap: dprCap,
    init: function () { lastT = 0; requestAnimationFrame(frame); },
    redraw: function () { if (G.map) { try { render(); G.forceRender = false; } catch (e) {} } },
    debug: {
      get state() { return G; },
      get save() { return save; },
      startRun: startRun, gameOver: gameOver, arriveCity: arriveCity, continueRun: continueRun,
      setStage: function (i) { G.stage = i; save.stage = i; G.map = Map.build(city(), i); placeCar(); persist(); },
      teleport: function (x, y) { G.x = x; G.y = y; G.cam.x = x; G.cam.y = y; },
      setFuel: function (v) { G.fuel = v; },
      setCoins: function (n) { G.coins = n; G.legCoins = n; },
      setHits: function (n) { G.hits = n; G.legHits = n; },
      nitroFire: nitroFire,
      fps: function () { return G.fps; },
      renderMs: function () { return Math.round(G.renderMs * 100) / 100; },
      quality: function () { return { mode: Q.mode, level: Q.level, ema: Math.round(Q.ema * 10) / 10 }; },
      setQuality: setQuality
    }
  };
  AD.Game = Game;
})();
