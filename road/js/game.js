/* ============================================================
   game.js — الحالة، المرور، التصادم، القصة، والحلقة الرئيسية
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var U = AD.util;
  var clamp = U.clamp, rand = U.rand, pick = U.pick, fmt = U.fmt, hash = U.hash;

  /* كومة ردود الأفعال: كل جولة بتخلط مرة، وكل رد بيطلع مرة قبل ما يتكرر */
  var reactionDeck = {};
  function resetReactions() { reactionDeck = {}; }
  function pickReaction(rating, hasBeat) {
    /* المدن اللي ليها حدث في الطريق بتسحب من مجموعة موافقة للحدث:
       مفيش فيها كلام عن الوصول بدري أو عن الطريق، عشان ما يتناقضش مع الحكاية. */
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
  var World = AD.World, Sound = AD.Sound, Cockpit = AD.Cockpit;

  /* ---------- الحفظ ---------- */
  var SAVE_KEY = 'arabdrive.save.v3';
  var OLD_KEY = 'arabdrive.save.v2';
  var DEFAULT_SAVE = {
    wallet: 0, best: 0, owned: ['lada'], car: 'lada',
    stage: 0, maxStage: 0, board: [], sound: true, music: true, name: '', quality: 'auto',
    stars: {}, upgrades: {}, delivered: {}, totalKm: 0, runs: 0, v: 3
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
    /* ترحيل من النسخة القديمة: النقاط بقت محفظة */
    if (!raw) {
      var old = readKey(OLD_KEY);
      if (old) {
        try {
          var o = JSON.parse(old) || {};
          s.wallet = Math.max(s.wallet, o.points || 0);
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

  /* ---------- الجودة ---------- */
  var Q = { mode: 'auto', level: 1, auto: true, ema: 16.7, bad: 0, good: 0, cooldown: 0, ceil: 2 };
  Q.mode = (save.quality === 'high' || save.quality === 'fast') ? save.quality : 'auto';
  Q.auto = Q.mode === 'auto';
  Q.level = Q.mode === 'high' ? 2 : (Q.mode === 'fast' ? 0 : 1);
  /* سقف الدقة: العربية اللي اللعبة ليها موبايل اقتصادي، فالحركة الناعمة
     أهم من الحروف الحادة. 1.25 هي الافتراضي، و1.0 هي الأرضية. */
  var dprCap = function () { return Q.level >= 2 ? 1.5 : (Q.level === 1 ? 1.25 : 1); };

  /* ---------- الحالة ---------- */
  var G = {
    mode: 'menu',
    stage: Math.min(save.stage || 0, AD.CITIES.length - 1),
    position: 0, dist: 0, speed: 0, u: 0, uVel: 0, uTarget: 0,
    fuel: 100, cash: 0, points: 0, combo: 0, bestCombo: 0,
    nitro: 0, nitroCd: 0,
    objects: [], parts: [], floats: [],
    shake: 0, flash: 0, time: 0, wiper: 0,
    hits: 0, coins: 0, near: 0, legTime: 0, runTime: 0,
    legCoins: 0, legHits: 0, legNear: 0, legNitro: 0, legSpeedT: 0,
    arriveT: 0, arriveInfo: null,
    nextSpawn: 0, lastFuel: -900, lastLane: 1,
    challengeOk: false, challengeDone: false,
    starsEarned: 0, runCash: 0, dirty: false,
    fps: 60, renderMs: 0, forceRender: true, legStartPoints: 0,
    finished: false, behind: 0
  };
  var pointFrac = 0;

  var city = function () { return AD.CITIES[G.stage]; };
  var nextCity = function () { return AD.CITIES[Math.min(G.stage + 1, AD.CITIES.length - 1)]; };

  function addPoints(n) {
    G.points = Math.max(0, G.points + n);
    pointFrac += n;
  }
  function addCash(n) {
    G.cash = Math.max(0, G.cash + n);
    G.runCash = G.cash;
  }
  function addFloat(text, x, y, color, size) {
    G.floats.push({ text: text, x: x, y: y, color: color || '#ffe08a', size: size || 18, life: 0.9, max: 0.9 });
    if (G.floats.length > 10) G.floats.shift();
  }
  function burst(x, y, color, n, spread) {
    for (var i = 0; i < n; i++) {
      if (G.parts.length > 90) break;
      var a = Math.random() * Math.PI * 2;
      var sp = rand(40, 200) * (spread || 1);
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: rand(0.3, 0.7), max: 0.7, size: rand(1.5, 3.4), color: color });
    }
  }
  function updateParticles(dt) {
    for (var i = G.parts.length - 1; i >= 0; i--) {
      var p = G.parts[i];
      p.life -= dt;
      if (p.life <= 0) { G.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy = p.vy * 0.94 + 120 * dt;
    }
    for (var j = G.floats.length - 1; j >= 0; j--) {
      var f = G.floats[j];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) G.floats.splice(j, 1);
    }
  }

  /* ---------- توليد الطريق ---------- */
  var LANES = [-0.62, 0, 0.62];
  var KINDS = ['car', 'car', 'taxi', 'pickup', 'truck', 'bus'];
  var COLORS = ['#e6eaf2', '#5f7fbf', '#4f9a7a', '#8e8ea6', '#d9a441', '#3d5a80', '#b3bccb', '#c86b52'];

  function lanePick() {
    var i = (Math.random() * 3) | 0;
    if (i === G.lastLane && Math.random() < 0.55) i = (i + 1 + ((Math.random() * 2) | 0)) % 3;
    G.lastLane = i;
    return i;
  }

  function makeTraffic(kind, lane, z, speed) {
    var w = kind === 'truck' || kind === 'bus' ? 300 : (kind === 'pickup' ? 260 : 240);
    return {
      type: 'traffic', kind: kind, lane: lane, u: LANES[lane], targetU: LANES[lane],
      z: z, speed: speed, baseSpeed: speed, brake: 0, laneT: 0, blink: 0, laneDir: 0,
      w: w, ar: kind === 'bus' ? 1.05 : (kind === 'truck' ? 0.95 : 0.86),
      sprite: World.trafficSprite(kind, pick(COLORS)), passed: false, hit: false,
      changeCd: rand(2, 7)
    };
  }

  function spawnAhead() {
    var diff = clamp(G.stage * 0.055 + G.dist / 5200, 0, 1);
    var ahead = G.position + 26000;
    var c = city();
    var guard = 0;
    while (G.nextSpawn < ahead && guard++ < 40) {
      var z = G.nextSpawn;
      if (z - G.lastFuel > 43000) {
        G.lastFuel = z;
        G.objects.push({ type: 'fuel', z: z, u: pick(LANES) + rand(-0.05, 0.05), w: 150, ar: 1.2,
          sprite: World.fuelSprite() });
        G.nextSpawn += 16000;
        continue;
      }
      var roll = Math.random();
      var lane = lanePick();
      if (roll < 0.42) {
        var kind = pick(KINDS);
        if (kind === 'bus' || kind === 'truck') kind = Math.random() < 0.4 ? kind : 'car';
        G.objects.push(makeTraffic(kind, lane, z, rand(10, 19) * (1 - diff * 0.15)));
      } else if (roll < 0.56) {
        /* عربية بتفرمل فجأة */
        var t = makeTraffic('car', lane, z, rand(12, 20));
        t.braker = true;
        t.brakeTimer = rand(1.5, 4);
        G.objects.push(t);
      } else if (roll < 0.68 && c.cross) {
        /* عربية بتقطع الطريق بالعرض */
        G.objects.push({ type: 'cross', z: G.position + 13000 + rand(0, 9000), u: -1.7, dir: Math.random() < 0.5 ? 1 : -1,
          w: 190, ar: 0.86, speed: 1.15, sprite: World.trafficSprite('car', pick(COLORS)), hit: false, passed: false });
      } else if (roll < 0.74) {
        G.objects.push({ type: 'work', z: z, u: LANES[lane], w: 240, ar: 0.5, sprite: coneSprite() });
      } else {
        spawnCoins(z, lane);
      }
      G.nextSpawn += U.lerp(12500, 7000, diff) * rand(0.8, 1.25);
    }
  }

  function spawnCoins(z, lane) {
    var n = 4 + ((Math.random() * 4) | 0);
    var u = LANES[lane] + rand(-0.06, 0.06);
    for (var i = 0; i < n; i++) {
      G.objects.push({ type: 'coin', z: z + i * 500, u: u, w: 125, ar: 1, sprite: World.coinSprite(), spin: i });
    }
  }

  var _cone = null;
  function coneSprite() {
    if (_cone) return _cone;
    var cv = document.createElement('canvas');
    cv.width = 96; cv.height = 96;
    var c = cv.getContext('2d');
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.beginPath(); c.ellipse(48, 84, 34, 9, 0, 0, 7); c.fill();
    c.fillStyle = '#ff7a2a';
    c.beginPath(); c.moveTo(48, 14); c.lineTo(78, 82); c.lineTo(18, 82); c.closePath(); c.fill();
    c.fillStyle = '#f2f2ee';
    c.fillRect(30, 56, 36, 9);
    _cone = cv;
    return cv;
  }

  /* ---------- تصادم ---------- */
  function checkHits() {
    var pz = G.position;
    var halfU = 0.17;
    for (var i = G.objects.length - 1; i >= 0; i--) {
      var o = G.objects[i];
      var dz = o.z - pz;
      var du = Math.abs(o.u - G.u);
      if (o.type === 'coin' || o.type === 'fuel') {
        if (Math.abs(dz) < 320 && du < 0.22) {
          var p = World.projectAt(o.z, o.u);
          if (o.type === 'coin') {
            var gain = 10 + Math.min(20, G.combo * 2);
            addPoints(gain);
            addCash(gain);
            G.coins++; G.legCoins++;
            if (p) { addFloat('+' + gain, p.x, p.y - 20, '#ffe08a', 19); burst(p.x, p.y - 20, '#ffc94d', 7, 0.7); }
            Sound.coin();
          } else {
            G.fuel = Math.min(100, G.fuel + 20);
            addPoints(5);
            if (p) { addFloat('وقود +20', p.x, p.y - 20, '#9df0b9', 19); burst(p.x, p.y - 20, '#5fe08a', 9, 0.8); }
            Sound.fuel();
          }
          G.objects.splice(i, 1);
        }
        continue;
      }
      if (o.type === 'cross') {
        if (!o.hit && Math.abs(dz) < 420 && du < halfU + 0.10) { crash(o, du); }
        continue;
      }
      if (!o.hit && Math.abs(dz) < 480 && du < halfU + (o.type === 'work' ? 0.16 : 0.10)) {
        crash(o, du);
      } else if (!o.passed && dz < -300) {
        o.passed = true;
        if (o.type === 'traffic' && du < 0.34) {
          G.near++; G.legNear++;
          G.combo = Math.min(25, G.combo + 1);
          G.bestCombo = Math.max(G.bestCombo, G.combo);
          var gain2 = 4 + G.combo;
          addPoints(gain2);
          addCash(gain2);
          var p2 = World.projectAt(o.z, o.u);
          if (p2) addFloat('قريب!', p2.x, p2.y - 24, '#cfe6ff', 14);
          Sound.near();
        }
      }
    }
  }

  function crash(o, du) {
    o.hit = true;
    G.hits++; G.legHits++;
    G.combo = 0;
    G.speed *= (o.type === 'work' ? 0.55 : 0.45);
    G.brakePulse = 1;
    G.fuel = Math.max(0, G.fuel - 4);
    addPoints(-40);
    addCash(-120);
    G.shake = 0.5;
    G.flash = 1;
    var p = World.projectAt(o.z, o.u);
    if (p) {
      burst(p.x, p.y - 20, '#ffd0a0', 14, 1.2);
      addFloat('-120', p.x, p.y - 26, '#ff8b8b', 17);
    }
    Sound.crash();
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  }

  /* ---------- حركة المرور ---------- */
  function updateTraffic(dt) {
    var st = carStats(save.car);
    for (var i = 0; i < G.objects.length; i++) {
      var o = G.objects[i];
      if (o.type === 'traffic') {
        o.z += o.speed * 100 * dt;
        /* فرملة مفاجئة */
        if (o.braker) {
          o.brakeTimer -= dt;
          if (o.brakeTimer <= 0) { o.brake = 1.1; o.brakeTimer = rand(2.5, 5.5); }
        }
        if (o.brake > 0) {
          o.brake -= dt;
          o.speed += (o.baseSpeed * 0.35 - o.speed) * dt * 6;
        } else {
          o.speed += (o.baseSpeed - o.speed) * dt * 1.6;
        }
        /* تغيير حارة مفاجئ */
        o.changeCd -= dt;
        if (o.changeCd <= 0 && o.laneT <= 0) {
          var chance = (o.kind === 'taxi' || o.kind === 'pickup') ? 0.85 : 0.52;
          if (Math.random() < chance) {
            var dir = o.lane === 0 ? 1 : (o.lane === 2 ? -1 : (Math.random() < 0.5 ? 1 : -1));
            var nl = clamp(o.lane + dir, 0, 2);
            if (nl !== o.lane) {
              o.lane = nl; o.targetU = LANES[nl]; o.laneT = 0.75; o.blink = 1; o.laneDir = dir;
            }
          }
          o.changeCd = rand(2.2, 5.5);
        }
        if (o.laneT > 0) {
          o.laneT -= dt;
          o.u += (o.targetU - o.u) * Math.min(1, dt * 7);
          if (o.laneT <= 0) { o.u = o.targetU; o.blink = 0; }
        }
        if (o.z < G.position - 4000) { G.objects.splice(i, 1); i--; continue; }
      } else if (o.type === 'cross') {
        o.u += o.dir * o.speed * dt;
        if (o.u > 2.4 || o.u < -2.4) { G.objects.splice(i, 1); i--; continue; }
      } else if (o.type === 'work') {
        if (o.z < G.position - 4000) { G.objects.splice(i, 1); i--; }
      } else {
        if (o.z < G.position - 2000) { G.objects.splice(i, 1); i--; }
      }
    }
    /* عدد العربيات اللي ورا (للمراية) */
    var behind = 0;
    for (var k = 0; k < G.objects.length; k++) {
      var ob = G.objects[k];
      if (ob.type === 'traffic' && ob.z < G.position && ob.z > G.position - 4000) behind++;
    }
    G.behind = behind;
  }

  /* ---------- التحدي ---------- */
  function challengeState() {
    var c = city(), ch = c.challenge;
    var val = 0, done = false;
    var moved = G.legTime > 10;
    switch (ch.kind) {
      case 'coins': val = G.legCoins; done = val >= ch.value; break;
      case 'clean': val = G.legHits; done = moved && val <= ch.value; break;
      case 'nonitro': val = G.legNitro; done = moved && val === 0; break;
      case 'combo': val = G.bestCombo; done = val >= ch.value; break;
      case 'near': val = G.legNear; done = val >= ch.value; break;
      case 'fuel': val = Math.round(G.fuel); done = val >= ch.value; break;
      case 'speed': val = Math.floor(G.legSpeedT); done = val >= ch.value; break;
    }
    return { val: val, done: done };
  }

  /* ---------- التدفق ---------- */
  function resetLeg() {
    G.dist = 0;
    G.legTime = 0;
    G.legCoins = 0; G.legHits = 0; G.legNear = 0; G.legNitro = 0; G.legSpeedT = 0;
    G.bestCombo = 0;
    G.objects.length = 0;
    G.nextSpawn = 5000;
    G.lastFuel = -90000;
    G.lastLane = 1;
    /* بنزين مضمون في حارة اللاعب: عدد الكنس بيكبر مع طول المرحلة،
       لأن المرحلة الأخيرة (5750) بتاخد ضعف بنزين الأولى (2400). */
    var legC = city();
    var cans = Math.max(3, Math.round(legC.target / 800));
    var stepZ = (legC.target * 100) / (cans + 1);
    for (var ci = 1; ci <= cans; ci++) {
      G.objects.push({ type: 'fuel', z: Math.round(stepZ * ci), u: 0, w: 150, ar: 1.2,
        sprite: World.fuelSprite() });
    }
    G.arriveT = 0;
    G.arriveInfo = null;
    G.challengeDone = false;
    G.challengeOk = false;
  }

  function startRun(fromStage) {
    window.ARAB_DRIVE_RUNNING = true;
    if (typeof fromStage === 'number') {
      G.stage = clamp(fromStage, 0, AD.CITIES.length - 1);
      save.stage = G.stage;
    }
    G.position = 0;
    G.speed = 0; G.u = 0; G.uVel = 0; G.uTarget = 0;
    G.fuel = 100; G.cash = 0; G.points = 0; G.combo = 0;
    G.nitro = 0; G.nitroCd = 0;
    G.parts.length = 0; G.floats.length = 0;
    G.shake = 0; G.flash = 0;
    G.hits = 0; G.coins = 0; G.near = 0; G.runTime = 0;
    G.finished = false;
    pointFrac = 0;
    resetReactions();
    resetLeg();
    G.mode = 'play';
    World.setCity(city());
    World.position = 0;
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

  /* الوصول لمدينة: الجولة تقف ثانيتين وتقول وصلت، وبعدها تكمل على طول */
  function arriveCity() {
    var c = city();
    var ch = challengeState();
    var clean = G.legHits <= c.hitGoal;
    var par = c.par;
    var fast = G.legTime <= par * 1.02 && G.legHits <= 1;
    var late = G.legTime > par * 1.45 || G.legHits >= 4;
    var stars = 1;
    if (ch.done) stars++;
    if (clean) stars++;
    /* الفلوس بتتبع النجوم الأول: نجمة 600، اتنين 1000، تلاتة 1500،
       وبعد كده بونص السرعة وخصم التأخير فوقهم. كده مستحيل مرحلة
       اتقّيمت متأخرة تدفع نفس مرحلة نضيفة. */
    var starBase = stars >= 3 ? 1500 : (stars === 2 ? 1000 : 600);
    var bonus = Math.round(starBase * (1 + (fast ? 0.25 : 0) - (late ? 0.15 : 0)));
    /* رد الناس بيتبع النجوم، مش الساعة لوحدها: تلاتة فرحانين، اتنين
       شاكرين (وبيقولوا إنهم استنوا لو فعلاً اتأخر)، وواحد زعلان.
       وأول مدينة في الرحلة ترحيب مهما حصل — مينفعش حد يزعّق له في أول شحنة. */
    /* مجموعة الكلام بتتختار من نفس الحالة اللي اتحسبت بيها النجوم:
       مرحلة اتقّيمت متأخرة ما ينفعش تسمع "وصلت بدري". */
    var rating = stars >= 3 ? (late ? 'celebrateLate' : 'celebrate')
      : (stars === 2 ? (late ? 'waited' : 'thanks') : 'sad');
    /* آخر مدينة استثناء واحد: عم حسين مستني الشحنة، والكارت دافي مهما
       كانت النجوم. النجوم بتفضل ظاهرة كتقييم. */
    if (G.stage >= AD.CITIES.length - 1) rating = 'finale';
    if (G.stage === 0 && rating === 'sad') rating = late ? 'waited' : 'thanks';
    G.starsEarned = stars;
    var prev = cityStars(G.stage);
    if (stars > prev) save.stars[G.stage] = stars;
    save.maxStage = Math.max(save.maxStage || 0, Math.min(AD.CITIES.length - 1, G.stage + 1));
    save.delivered[G.stage] = {
      rating: rating, stars: stars, time: Math.round(G.legTime), at: Date.now()
    };
    save.totalKm = (save.totalKm || 0) + c.target / 1000;
    addPoints(bonus);
    addCash(600);
    G.fuel = Math.min(100, G.fuel + 40);

    G.arriveInfo = {
      city: c, stars: stars, bonus: bonus, rating: rating,
      /* كلام السواق برضه بيتختار من نفس الحالة: لو المرحلة اتقّيمت
         متأخرة، بناخد السطر اللي مش بيدّعي إنه وصل بدري. */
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
    World.setCity(city());
    World.position = 0;
    G.position = 0;
    resetLeg();
    G.mode = 'play';
    if (Sound.on && Sound.musicOn) Sound.startMusic(city().radio.style);
    AD.UI.legBanner(city());
    AD.UI.updateHud(true);
  }

  var TRIP_BONUS = 2500;
  function finishJourney() {
    G.finished = true;
    /* مكافأة إتمام الرحلة: حتى أسوأ جولة توصل أكدال يبقى معاها تمن
       عربية من غير ما نلمس أسعار العربيات. */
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
    save.totalKm = (save.totalKm || 0);
    persist();
    Sound.setEngine(0, false);
    Sound.stopMusic();
    AD.UI.hideArrive();
    AD.UI.showOver(reason, {
      points: Math.round(G.points), cash: Math.round(G.cash), city: city(),
      dist: G.dist, hits: G.hits, coins: G.coins, finished: !!G.finished
    });
  }

  /* ---------- التحديث ---------- */
  function update(dt) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.6);
    updateParticles(dt);

    if (G.mode === 'menu') { updateDemo(dt); return; }
    if (G.mode === 'paused') return;
    if (G.mode === 'arrive') {
      G.arriveT -= dt;
      if (G.speed > 0.5) G.brakePulse = 0.8;
      G.speed = Math.max(0, G.speed - 75 * dt);
      G.position += G.speed * 100 * dt;
      World.position = G.position;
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
    if (G.speed * 3.6 > 120) G.legSpeedT += dt;

    /* التوجيه */
    var grip = w.grip;
    var steerResp = st.handling * 1.35 * (0.85 + grip * 0.15);
    G.uVel = clamp((G.uTarget - G.u) * steerResp, -2.8, 2.8);
    if (grip < 0.9) G.uVel *= 0.92;             /* مطر/تراب: انزلاق */
    G.u = clamp(G.u + G.uVel * dt, -1, 1);
    if (Math.abs(G.u) >= 0.999) G.uVel = 0;

    if (G.nitro > 0) { G.nitro -= dt; if (G.nitro < 0) G.nitro = 0; }
    if (G.nitroCd > 0) G.nitroCd -= dt;

    /* السرعة */
    var target = st.top * (G.nitro > 0 ? 1.45 : 1);
    if (G.speed < target) G.speed = Math.min(target, G.speed + st.accel * dt);
    else G.speed = Math.max(target, G.speed - st.accel * 1.4 * dt);
    if (Math.abs(G.u) > 0.93) { G.speed = Math.max(12, G.speed - 22 * dt); G.brakePulse = 0.45; }

    G.position += G.speed * 100 * dt;
    G.dist = G.position / 100;
    World.position = G.position;

    /* البنزين */
    var burn = (0.55 + G.speed * 0.011) * (100 / st.tank) + (G.nitro > 0 ? 5 : 0);
    G.fuel -= burn * dt;
    addPoints(G.speed * dt * 0.30);
    if (G.fuel <= 0) { G.fuel = 0; AD.UI.updateHud(true); gameOver('fuel'); return; }

    spawnAhead();
    updateTraffic(dt);
    checkHits();

    /* المساحات */
    if (city().weather === 'rain') {
      var prev = G.wiper;
      G.wiper = (G.wiper + dt * 0.85) % 1;
      if (prev < 0.5 && G.wiper >= 0.5) Sound.wiper();
    }

    /* التحدي */
    var ch = challengeState();
    G.challengeOk = ch.done;
    if (ch.done && !G.challengeDone) {
      G.challengeDone = true;
      AD.UI.toast('التحدي خلص: ' + city().challenge.label);
      Sound.blip(880, 0.1, 'triangle', 0.07, 1.5);
    }

    if (G.dist >= city().target) { arriveCity(); return; }

    if (G.dirty) { persist(); G.dirty = false; }
  }

  function updateDemo(dt) {
    G.speed = 24;
    G.position += G.speed * 100 * dt;
    G.dist = G.position / 100;
    World.position = G.position;
    G.uTarget = Math.sin(G.time * 0.35) * 0.5;
    G.u += (G.uTarget - G.u) * Math.min(1, dt * 1.2);
    if (city().weather === 'rain') G.wiper = (G.wiper + dt * 0.85) % 1;
    if (G.dist > city().target) {
      G.stage = (G.stage + 1) % AD.CITIES.length;
      World.setCity(city());
      G.position = 0; G.dist = 0;
      G.objects.length = 0;
      G.nextSpawn = 5000;
    }
    spawnAhead();
    updateTraffic(dt);
  }

  /* ---------- الرسم ---------- */
  function render() {
    var ctx = AD.UI.ctx();
    var W = AD.UI.W(), H = AD.UI.H();
    var c = city();

    /* غطسة الفرملة. مقدرناهاش من فرق السرعة الخام لأن مثبّت السرعة
       في اللعبة بينزّل السرعة كل إطار لوحده، فكانت الغطسة بتفضل مشدودة
       على طول ومش بتتقري كفرملة. بقى فيه نبضة صريحة بتتحدد عند التباطؤ
       الحقيقي: تصادم، فرملة دخول المدينة، ورفع رجل عن البنزين في المنحنيات.
       هجوم فوري ورجوع هادي، والعمق بيتناسب مع السرعة اللي كانت قبل النزول. */
    var kmhNow = G.speed * 3.6;
    var kmhPrev = (G._kmhPrev == null) ? kmhNow : G._kmhPrev;
    G._kmhPrev = kmhNow;
    var pulse = G.brakePulse || 0;
    G.brakePulse = 0;
    G.brake = pulse > (G.brake || 0) ? pulse : (G.brake || 0) * 0.88;
    G.pitch = G.brake * Math.min(1, Math.max(kmhNow, kmhPrev) / 160);

    var st = {
      playerU: G.u, time: G.time, objects: G.objects, city: c,
      speed: G.speed, kmh: G.speed * 3.6, fuel: G.fuel, nitro: G.nitro, pitch: G.pitch || 0,
      steer: G.u, wiper: G.wiper, weather: c.weather, behind: G.behind,
      car: carById(save.car)
    };

    Cockpit.clipWorld(ctx);
    /* ميل الجسم مع الدركسيون: الأفق بيلف جوه الزجاج، والعربية بتحس بالوزن */
    var sfR = Math.min(1, (G.speed * 3.6) / 160);
    var roll = G.u * 0.020 * (0.30 + 0.70 * sfR);
    if (G.mode === 'play' || G.mode === 'arrive') {
      /* القدّام بينزل، فالأفق بيعلى في الزجاج */
      ctx.translate(0, -(G.pitch || 0) * 9);
      ctx.translate(W / 2, H / 2);
      ctx.rotate(roll);
      ctx.scale(1.06, 1.06);
      ctx.translate(-W / 2, -H / 2);
    }
    if (G.shake > 0) {
      ctx.translate(rand(-1, 1) * G.shake * 10, rand(-1, 1) * G.shake * 8);
    } else if (G.mode === 'play') {
      var sf = Math.min(1, (G.speed * 3.6) / 160);
      var sAmp = 0.5 * sf * sf;
      ctx.translate(Math.sin(G.time * 33.1) * sAmp, Math.cos(G.time * 29.3) * sAmp);
    }
    World.render(ctx, st);
    drawParticles(ctx);
    drawFloats(ctx);
    if (G.flash > 0) {
      ctx.fillStyle = 'rgba(255,120,90,' + (G.flash * 0.22) + ')';
      ctx.fillRect(-40, -40, W + 80, H + 80);
    }
    Cockpit.endWorld(ctx);
    /* كانفس واحد: الطبقة التانية كانت بتكلّف نسخ ودمج شاشة كاملة كل إطار */
    var dc = ctx;
    Cockpit.draw(ctx, st, dc);
    if (G.mode === 'arrive' && G.arrivePhase === 'scene' && G.arriveInfo) {
      Cockpit.drawDelivery(dc, W, H, G.arriveInfo, clamp(1 - G.arriveT / 2.6, 0, 1), G.time);
      /* المشهد بيمسح الكابينة كلها، فلازم الإطار يترسم تاني بعديه */
      Cockpit.paintedKey = '';
    }
  }

  function drawParticles(ctx) {
    for (var i = 0; i < G.parts.length; i++) {
      var p = G.parts[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
  function drawFloats(ctx) {
    ctx.textAlign = 'center';
    for (var i = 0; i < G.floats.length; i++) {
      var f = G.floats[i];
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.color;
      ctx.font = '800 ' + f.size + 'px system-ui, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'right';
  }

  /* ---------- الحلقة ---------- */
  var STEP = 1 / 60;
  var lastT = 0, acc = 0, fpsAcc = 0, fpsN = 0, hudT = 0, frameNo = 0;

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

    frameNo++;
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
      /* نزل مستوى وخلاص: بنقفل السقف تحته، وإلا اللعبة كانت بتطلع تاني
         بعد ٦ ثواني كويسة وتنزل، فتفضل تترنح بين ٦٠ و٣٠ طول اللعب. */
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
    burst(AD.UI.W() * 0.5, AD.UI.H() * 0.7, '#9ad8ff', 12, 1.1);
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
    cityUnlocked: cityUnlocked, city: city, nextCity: nextCity,
    startRun: startRun, arriveCity: arriveCity, continueRun: continueRun, gameOver: gameOver,
    nitroFire: nitroFire, setQuality: setQuality, challengeState: challengeState,
    addPoints: addPoints, addCash: addCash,
    dprCap: dprCap,
    init: function () {
      World.init();
      lastT = 0;
      requestAnimationFrame(frame);
    },
    debug: {
      get state() { return G; },
      get save() { return save; },
      startRun: startRun, gameOver: gameOver, arriveCity: arriveCity, continueRun: continueRun,
      setStage: function (i) { G.stage = i; save.stage = i; World.setCity(city()); persist(); },
      teleport: function (m) { G.position = m * 100; G.dist = m; World.position = G.position; },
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
