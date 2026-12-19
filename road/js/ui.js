/* ============================================================
   ui.js — الشاشات، شريط اللعب، الإدخال، والتشغيل
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var U = AD.util;
  var fmt = U.fmt, clamp = U.clamp;
  var Game = AD.Game, Sound = AD.Sound;
  var G = Game.G;

  var $ = function (id) { return document.getElementById(id); };
  var app = $('app');
  var canvas = $('game');
  var ctx = canvas.getContext('2d', { alpha: false });
  var W = 360, H = 640, DPR = 1;

  var screens = {
    menu: $('scr-menu'), levels: $('scr-levels'), garage: $('scr-garage'),
    scores: $('scr-scores'), help: $('scr-help'), pause: $('scr-pause'), over: $('scr-over')
  };
  var hud = $('hud'), controls = $('controls'), arriveEl = $('arrive');
  var current = 'menu';
  var garageTab = 'cars', boardTab = 'local';
  var runStartStage = 0;
  var lastHud = {};

  /* ---------------- الحجم ---------------- */
  function resize() {
    var r = app.getBoundingClientRect();
    W = Math.max(240, Math.round(r.width));
    H = Math.max(320, Math.round(r.height));
    DPR = Math.min(window.devicePixelRatio || 1, Game.dprCap());
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    layoutControls();
    G.forceRender = true;
  }

  /* ---------------- الشاشات ---------------- */
  function showScreen(name) {
    current = name;
    for (var k in screens) {
      if (screens[k]) screens[k].classList.toggle('show', k === name);
    }
    var playing = (name === null);
    hud.classList.toggle('hidden', !(playing || name === 'pause'));
    controls.classList.toggle('hidden', !playing);
    G.forceRender = true;
    if (name === 'garage') buildGarage();
    if (name === 'scores') buildBoard();
    if (name === 'levels') buildRoute();
    if (name === 'menu') {
      refreshMenu();
      window.ARAB_DRIVE_RUNNING = false;
      try { window.dispatchEvent(new Event('arabdrive:idle')); } catch (e) {}
    }
  }
  function hideScreens() { showScreen(null); }

  /* ---------------- شريط اللعب ---------------- */
  function updateHud(force) {
    if (current !== null && current !== 'pause') return;
    var c = Game.city();
    Sound.setEngine(Math.abs(G.speed) / 34, G.mode === 'play');
    Sound.setSkid(G.mode === 'play' && G.speed > 6 ? Math.min(1, Math.abs(G.slip || 0) * 1.3 + (G.braking && G.speed > 9 ? 0.55 : 0)) : 0);
    var f = Math.round(G.fuel);
    var pct = clamp(1 - (G.destDist || 0) / (G.legTarget || 1), 0, 1) * 100;
    if (force || pct !== lastHud.pct) { $('dist-fill').style.width = pct + '%'; lastHud.pct = pct; }
    if (force || c.id !== lastHud.city) {
      $('hud-city-name').textContent = c.name;
      if ($('hud-country')) $('hud-country').textContent = c.country;
      $('hud-next').textContent = c.next ? '← ' + c.next : 'آخر محطة';
      lastHud.city = c.id;
    }
    var dtxt = 'فاضل ' + fmt(Math.round(G.destDist || 0)) + ' م للمحل';
    if (force || f !== lastHud.fuel) {
      var ff = $('fuel-fill'), fp = $('fuel-pct'), hf = $('hud-fuel');
      if (ff) ff.style.width = f + '%';
      if (fp) fp.textContent = f + '%';
      if (hf) hf.classList.toggle('low', f <= 25);
      lastHud.fuel = f;
    }
    if (force || dtxt !== lastHud.d) { $('hud-dist').textContent = dtxt; lastHud.d = dtxt; }
    var cash = fmt(G.cash);
    if (force || cash !== lastHud.cash) { $('hud-cash').textContent = cash; lastHud.cash = cash; }
    var pts = fmt(G.points);
    if (force || pts !== lastHud.pts) { $('hud-points').textContent = pts; lastHud.pts = pts; }
    var ch = Game.challengeState();
    var chTxt = challengeText(c, ch);
    if (force || chTxt !== lastHud.ch) {
      $('chal-label').textContent = 'التحدي';
      $('chal-value').textContent = chTxt;
      lastHud.ch = chTxt;
    }
    $('hud-challenge').classList.toggle('done', ch.done);
    var showCombo = G.combo >= 3;
    if (force || showCombo !== lastHud.combo) {
      $('combo').classList.toggle('hidden', !showCombo);
      lastHud.combo = showCombo;
    }
    if (showCombo) $('combo').innerHTML = '×<b>' + G.combo + '</b>';
  }

  function challengeText(c, ch) {
    var v = ch.val;
    switch (c.challenge.kind) {
      case 'coins': return v + '/' + c.challenge.value + ' عملة';
      case 'clean': return v + '/' + c.challenge.value + ' خبطة';
      case 'nonitro': return v !== 0 ? 'استخدمت نيترو ✕' : (ch.done ? 'من غير نيترو ✓' : 'من غير نيترو');
      case 'combo': return 'كومبو ×' + v;
      case 'near': return v + '/' + c.challenge.value + ' قريب';
      case 'fuel': return 'وقود ' + v + '%';
      case 'speed': return v + '/' + c.challenge.value + ' ث';
    }
    return '';
  }

  function legBanner(c) {
    var el = $('leg-banner');
    el.innerHTML = '<b>' + c.name + '</b><span>' + c.country +
      ' · ' + (AD.WEATHER[c.weather] || {}).label + ' · ' + c.radio.name + '</span>';
    el.classList.add('show');
    clearTimeout(legBanner.t);
    legBanner.t = setTimeout(function () { el.classList.remove('show'); }, 2600);
    if (c.beat) {
      clearTimeout(legBanner.b);
      legBanner.b = setTimeout(function () { toast(c.beat.tag + ' — ' + c.beat.text, 3800); }, 2700);
    }
  }

  var toastT = 0;
  function toast(msg, ms) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('show'); }, ms || 1900);
  }

  /* ---------------- القائمة ---------------- */
  function refreshMenu() {
    var s = Game.saveData;
    $('menu-wallet').textContent = fmt(s.wallet || 0);
    $('menu-best').textContent = fmt(s.best || 0);
    $('menu-stars').textContent = Game.totalStars() + '/' + (AD.CITIES.length * 3);
    syncSound();
    syncQuality();
  }
  function syncSound() {
    var s = Game.saveData;
    var b2 = $('btn-sound2'), m = $('btn-music');
    if (b2) { b2.textContent = Sound.on ? 'صوت' : 'صامت'; b2.classList.toggle('off', !Sound.on); }
    if (m) { m.textContent = Sound.musicOn ? 'موسيقى' : 'بدون'; m.classList.toggle('off', !Sound.musicOn); }
    var pm = $('pause-mute');
    if (pm) pm.textContent = Sound.on ? 'اقفل الصوت' : 'شغّل الصوت';
  }
  function syncQuality() {
    var btns = document.querySelectorAll('.q-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-q') === Game.Q.mode);
    }
  }

  /* ---------------- الوصول لمدينة ---------------- */
  function showArrive(info) {
    var el = arriveEl;
    var banner = $('leg-banner');
    if (banner) {
      banner.style.transition = 'none';
      banner.classList.remove('show');
      void banner.offsetWidth;
      banner.style.transition = '';
    }
    clearTimeout(legBanner.t);
    clearTimeout(legBanner.b);
    var tst = $('toast');
    if (tst) tst.classList.remove('show');
    $('arrive-city').textContent = info.city.name + '!';
    var st = '';
    for (var i = 0; i < info.stars; i++) st += '★';
    $('arrive-reward').innerHTML = '+' + fmt(info.bonus) + ' نقطة <span>' + st + '</span>';
    $('arrive-story').textContent = info.city.story;
    $('arrive-reaction').textContent = info.reaction;
    var beatEl = $('arrive-beat');
    if (beatEl) {
      if (info.beat) { beatEl.innerHTML = '<b>' + info.beat.tag + '</b> ' + info.beat.text; beatEl.classList.add('show'); }
      else { beatEl.textContent = ''; beatEl.classList.remove('show'); }
    }
    var voiceEl = $('arrive-voice');
    if (voiceEl) {
      if (info.voice) { voiceEl.textContent = '«' + info.voice + '»'; voiceEl.classList.add('show'); }
      else { voiceEl.textContent = ''; voiceEl.classList.remove('show'); }
    }
    $('arrive-next').textContent = info.last ? 'الرحلة خلصت — عم حسين خد الدوا' : ('الجاي: ' + AD.CITIES[info.city.index + 1].name);
    el.classList.add('show');
    hud.classList.add('hidden');
  }

  /* كلام السواق قبل ما يتحرك */
  var prologueT = 0, prologuePaused = false;
  function showPrologue(lines) {
    var el = $('prologue');
    if (!el || !lines || !lines.length) return;
    var html = '<div class="prologue-kicker">قبل ما أتحرك</div>';
    for (var i = 0; i < lines.length; i++) html += '<p>' + lines[i] + '</p>';
    el.innerHTML = '<div class="prologue-inner">' + html + '</div>';
    el.classList.add('show');
    if (G.mode === 'play') { pauseGame(); hideScreens(); prologuePaused = true; }
    clearTimeout(prologueT);
    prologueT = setTimeout(hidePrologue, 8000);
  }
  function hidePrologue() {
    var el = $('prologue');
    if (el) el.classList.remove('show');
    clearTimeout(prologueT);
    if (prologuePaused) { prologuePaused = false; resumeGame(); }
  }
  function setSceneHud(on) {
    if (hud) hud.classList.toggle('hidden', !!on);
    if (controls) controls.classList.toggle('hidden', !!on);
  }
  function hideArrive() {
    arriveEl.classList.remove('show');
    hidePrologue();
    if (current === null) hud.classList.remove('hidden');
  }

  /* ---------------- نهاية الجولة ---------------- */
  function showOver(reason, info) {
    var s = Game.saveData;
    /* لافتة المدينة كانت بتقعد فوق عنوان شاشة النهاية — بنشيلها خالص */
    var lb = $('leg-banner');
    if (lb) lb.classList.remove('show');
    clearTimeout(legBanner.t);
    clearTimeout(legBanner.b);
    var tst0 = $('toast');
    if (tst0) tst0.classList.remove('show');
    var badge = $('over-badge');
    if (reason === 'finish') {
      badge.textContent = 'وصلت الرباط';
      badge.classList.add('win');
      $('over-title').textContent = 'خلصت الرحلة!';
    } else {
      badge.textContent = 'انتهى الوقود';
      badge.classList.remove('win');
      $('over-title').textContent = 'الجولة خلصت';
    }
    $('over-score').textContent = fmt(info.points);
    $('over-city').textContent = info.city.name;
    var cityK = $('over-city-k'), distK = $('over-dist-k');
    if (reason === 'finish') {
      if (cityK) cityK.textContent = 'وصلت لـ';
      if (distK) distK.textContent = 'المسافة';
      $('over-dist').textContent = (info.dist / 1000).toFixed(2) + ' كم';
    } else {
      /* خلص بنزين: هو ما وصلش. بنقول كان رايح فين ووقف قبلها بكام. */
      if (cityK) cityK.textContent = 'كنت رايح';
      if (distK) distK.textContent = 'وقفت قبلها بـ';
      $('over-dist').textContent = Math.max(0, (info.city.target - info.dist) / 1000).toFixed(2) + ' كم';
    }
    $('over-cash').textContent = fmt(info.cash);
    $('over-wallet-note').textContent = (reason === 'finish' && Game.G.tripBonus)
      ? 'اتضافت للمحفظة — رصيدك دلوقتي ' + fmt(s.wallet) + ' · مكافأة إتمام الرحلة +' + fmt(Game.G.tripBonus)
      : 'اتضافت للمحفظة — رصيدك دلوقتي ' + fmt(s.wallet);
    var nameEl = $('player-name');
    nameEl.value = s.name || '';
    var btn = document.querySelector('[data-act="save-score"]');
    btn.disabled = false;
    btn.textContent = 'سجّل النتيجة';
    buildNameChips();
    renderMiniBoard(-1);
    showScreen('over');
  }

  function buildNameChips() {
    var s = Game.saveData;
    var box = $('name-chips');
    box.innerHTML = '';
    var names = [];
    (s.board || []).forEach(function (r) { if (r.name && names.indexOf(r.name) < 0) names.push(r.name); });
    names.slice(0, 6).forEach(function (n) {
      var b = document.createElement('button');
      b.className = 'name-chip' + (n === s.name ? ' on' : '');
      b.textContent = n;
      b.addEventListener('click', function () {
        $('player-name').value = n;
        var all = box.querySelectorAll('.name-chip');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === b);
      });
      box.appendChild(b);
    });
  }

  function renderMiniBoard(highlight) {
    var s = Game.saveData;
    var box = $('over-board');
    var rows = (s.board || []).slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 10);
    if (!rows.length) { box.innerHTML = ''; return; }
    box.innerHTML = rows.map(function (r, i) {
      return '<div class="mrow' + (i === highlight ? ' me' : '') + '">' +
        '<div class="rank">' + (i + 1) + '</div>' +
        '<div>' + esc(r.name) + ' <span style="opacity:.5">' + esc(r.city || '') + '</span></div>' +
        '<div>' + fmt(r.score) + '</div></div>';
    }).join('');
  }

  function saveScore() {
    var s = Game.saveData;
    var name = ($('player-name').value || '').trim() || 'سائق مجهول';
    s.name = name;
    var entry = {
      name: name, score: Math.round(G.points), city: Game.city().name,
      stars: Game.totalStars(), at: Date.now()
    };
    s.board.push(entry);
    s.board.sort(function (a, b) { return b.score - a.score; });
    s.board = s.board.slice(0, 10);
    s.best = Math.max(s.best || 0, entry.score);
    Game.persist();
    var idx = s.board.indexOf(entry);
    renderMiniBoard(idx);
    var btn = document.querySelector('[data-act="save-score"]');
    btn.disabled = true;
    btn.textContent = idx >= 0 ? 'تم التسجيل ✓ (' + (idx + 1) + ')' : 'بره العشرة الكبار';
    Sound.blip(880, 0.1, 'triangle', 0.07, 1.5);
  }

  /* ---------------- المحطات ---------------- */
  function buildRoute() {
    $('levels-stars').textContent = 'نجوم ' + Game.totalStars() + ' من ' + (AD.CITIES.length * 3);
    var list = $('route-list');
    list.innerHTML = '';
    AD.CITIES.forEach(function (c, i) {
      var unlocked = Game.cityUnlocked(i);
      var stars = Game.cityStars(i);
      var done = !!Game.saveData.delivered[i];
      var row = document.createElement('div');
      row.className = 'route-row' + (unlocked ? '' : ' locked') + (done ? ' done' : '') +
        (i === G.stage ? ' current' : '');
      var w = AD.WEATHER[c.weather] || AD.WEATHER.clear;
      row.innerHTML =
        '<div class="rnum">' + (done ? '✓' : (i + 1)) + '</div>' +
        '<div><div class="rname">' + c.name + ' <span class="rstars">' + starStr(stars) + '</span></div>' +
        '<div class="rsub">' + c.country + ' · ' + (c.target / 1000).toFixed(1) + ' كم · ' + w.label +
        '<br>' + c.radio.name + ' · ' + c.challenge.label + '</div></div>';
      var btn = document.createElement('button');
      if (unlocked) {
        btn.className = 'rbtn go';
        btn.textContent = 'العب';
        btn.addEventListener('click', function () {
          Sound.resume();
          runStartStage = i;
          Game.startRun(i);
        });
      } else {
        btn.className = 'rbtn lock';
        btn.textContent = 'مقفلة';
        btn.disabled = true;
      }
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function starStr(n) {
    var out = '';
    for (var i = 0; i < 3; i++) out += i < n ? '★' : '☆';
    return out;
  }

  /* ---------------- العربيات ---------------- */
  function statBar(label, v, max) {
    return '<div class="stat"><span>' + label + '</span><i><b style="width:' + clamp(v / max, 0, 1) * 100 + '%"></b></i></div>';
  }

  function buildGarage() {
    var s = Game.saveData;
    $('garage-wallet').textContent = fmt(s.wallet || 0);
    var carsList = $('car-list'), upList = $('up-list');
    var showCars = garageTab === 'cars';
    carsList.classList.toggle('hidden', !showCars);
    upList.classList.toggle('hidden', showCars);
    var tabs = document.querySelectorAll('[data-tab]');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].dataset.tab === garageTab);
    if (!showCars) { buildUpgrades(); return; }

    carsList.innerHTML = '';
    AD.CARS.forEach(function (car) {
      var owned = s.owned.indexOf(car.id) >= 0;
      var active = s.car === car.id;
      var afford = (s.wallet || 0) >= car.cost;
      var st = owned ? Game.carStats(car.id) : car;
      var row = document.createElement('div');
      row.className = 'car' + (active ? ' active' : '');
      var cv = document.createElement('canvas');
      cv.width = 168; cv.height = 124;
      var body = document.createElement('div');
      body.innerHTML =
        '<div class="car-name">' + car.name + '</div>' +
        '<div class="car-desc">' + car.desc + '</div>' +
        '<div class="stats">' + statBar('سرعة', st.top, 66) + statBar('تحكم', st.handling, 5.2) +
        statBar('خزان', st.tank, 160) + '</div>';
      var act = document.createElement('div');
      act.className = 'car-act';
      var b = document.createElement('button');
      if (active) { b.textContent = 'مُختارة'; b.className = 'equipped'; b.disabled = true; }
      else if (owned) { b.textContent = 'اختيار'; }
      else { b.textContent = 'شراء ' + fmt(car.cost); b.className = afford ? 'buy' : ''; b.disabled = !afford; }
      b.addEventListener('click', function () {
        if (owned) {
          s.car = car.id; Game.persist(); buildGarage(); refreshMenu();
          toast('تم اختيار ' + car.name); Sound.tap();
        } else if ((s.wallet || 0) >= car.cost) {
          s.wallet -= car.cost;
          s.owned.push(car.id);
          s.car = car.id;
          Game.persist(); buildGarage(); refreshMenu();
          toast('مبروك! ' + car.name); Sound.arrive();
        }
      });
      act.appendChild(b);
      row.appendChild(cv); row.appendChild(body); row.appendChild(act);
      carsList.appendChild(row);
      paintCar(cv, car);
    });
  }

  function buildUpgrades() {
    var s = Game.saveData;
    var list = $('up-list');
    var car = AD.carById(s.car);
    var st = Game.carStats(car.id);
    var ups = s.upgrades[car.id] || (s.upgrades[car.id] = {});
    var html = '<div class="up-car"><b>' + car.name + '</b><span>سرعة ' + Math.round(st.top * 3.6) +
      ' كم/س · تحكم ' + st.handling.toFixed(1) + ' · خزان ' + Math.round(st.tank) + '</span></div>';
    AD.UPGRADES.forEach(function (up) {
      var lvl = ups[up.id] || 0;
      var maxed = lvl >= up.max;
      var cost = maxed ? 0 : AD.upgradeCost(car, up, lvl);
      var afford = (s.wallet || 0) >= cost;
      var pips = '';
      for (var i = 0; i < up.max; i++) pips += '<i class="' + (i < lvl ? 'on' : '') + '"></i>';
      html += '<div class="up"><div><div class="up-name">' + up.name + ' <small>' + up.desc + '</small></div>' +
        '<div class="pips">' + pips + '</div></div>' +
        '<button class="up-btn' + (maxed ? ' maxed' : (afford ? ' buy' : '')) + '" data-up="' + up.id + '"' +
        (maxed || !afford ? ' disabled' : '') + '>' + (maxed ? 'مكتمل' : fmt(cost)) + '</button></div>';
    });
    list.innerHTML = html;
    var btns = list.querySelectorAll('[data-up]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var id = this.dataset.up;
        var up = AD.UPGRADES.filter(function (u) { return u.id === id; })[0];
        var lvl = ups[id] || 0;
        if (lvl >= up.max) return;
        var cost = AD.upgradeCost(car, up, lvl);
        if ((s.wallet || 0) < cost) { toast('مفيش فلوس كفاية'); return; }
        s.wallet -= cost;
        ups[id] = lvl + 1;
        Game.persist();
        buildUpgrades();
        $('garage-wallet').textContent = fmt(s.wallet);
        toast(up.name + ' اتحسن');
        Sound.blip(700 + lvl * 120, 0.12, 'triangle', 0.07, 1.3);
      });
    }
  }

  /* ------------------------------------------------------------
     رسمة العربية في الجراج — منظر جانبي، كل نوع ليه خط جسم مختلف.
     الرسم داخلي 168×124 وبيتعرض 84×62.
     ------------------------------------------------------------ */
  var CAR_SHAPE = {
    lada:   { len: 132, bodyH: 24, cabA: 0.34, cabB: 0.74, roofH: 24, wr: 17, nose: 0.07, tail: 0.06 },
    taxi:   { len: 134, bodyH: 24, cabA: 0.33, cabB: 0.74, roofH: 25, wr: 17, nose: 0.07, tail: 0.06, roofbox: 1, stripe: 1 },
    pickup: { len: 142, bodyH: 23, cabA: 0.44, cabB: 0.74, roofH: 25, wr: 19, nose: 0.07, tail: 0.05, bed: 0.40, bedH: 14 },
    coupe:  { len: 138, bodyH: 21, cabA: 0.40, cabB: 0.70, roofH: 16, wr: 19, nose: 0.10, tail: 0.05, low: 1 },
    suv:    { len: 138, bodyH: 30, cabA: 0.28, cabB: 0.80, roofH: 26, wr: 21, nose: 0.06, tail: 0.05, rack: 1 },
    limo:   { len: 152, bodyH: 24, cabA: 0.26, cabB: 0.84, roofH: 22, wr: 18, nose: 0.06, tail: 0.05, long: 1 },
    hyper:  { len: 144, bodyH: 18, cabA: 0.44, cabB: 0.64, roofH: 13, wr: 20, nose: 0.11, tail: 0.04, low: 1, wing: 1 },
    legend: { len: 142, bodyH: 32, cabA: 0.30, cabB: 0.70, roofH: 26, wr: 24, nose: 0.07, tail: 0.04, rack: 1, bar: 1, roofLights: 1 }
  };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
    return 'rgb(' + Math.min(255, r) + ',' + Math.min(255, g) + ',' + Math.min(255, b) + ')';
  }

  function paintCar(cv, car) {
    var c = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    var S = CAR_SHAPE[car.id] || CAR_SHAPE.lada;
    var L = S.len, wr = S.wr;
    var groundY = H - 12;
    var x0 = (W - L) / 2;
    var bodyBottom = groundY - wr * 0.52;
    var bodyTop = bodyBottom - S.bodyH;
    var col = car.color;
    var noseR = S.bodyH * 0.30;

    /* ظل */
    c.fillStyle = 'rgba(0,0,0,.40)';
    c.beginPath();
    c.ellipse(W / 2, groundY + 2, L * 0.47, 6, 0, 0, 7);
    c.fill();

    /* العجل — بيتحسب قبل الجسم عشان الأقواس تتقطع منه */
    var frontX = x0 + L - L * S.nose - wr * 1.05;
    var rearX = x0 + L * S.tail + wr * 1.05;
    function wheel(wx) {
      c.fillStyle = '#0b0e13';
      c.beginPath(); c.arc(wx, groundY - wr * 0.52, wr, 0, 7); c.fill();
      c.fillStyle = '#171c24';
      c.beginPath(); c.arc(wx, groundY - wr * 0.52, wr * 0.62, 0, 7); c.fill();
      c.fillStyle = '#8b95a4';
      c.beginPath(); c.arc(wx, groundY - wr * 0.52, wr * 0.34, 0, 7); c.fill();
      c.fillStyle = '#2c333c';
      c.beginPath(); c.arc(wx, groundY - wr * 0.52, wr * 0.13, 0, 7); c.fill();
      /* لمعة الجنط */
      c.strokeStyle = 'rgba(220,235,250,.35)';
      c.lineWidth = 1.2;
      c.beginPath(); c.arc(wx, groundY - wr * 0.52, wr * 0.46, Math.PI * 1.15, Math.PI * 1.75); c.stroke();
    }

    /* جسم العربية مع أقواس العجل */
    var grad = c.createLinearGradient(0, bodyTop, 0, bodyBottom);
    grad.addColorStop(0, shade(col, 1.28));
    grad.addColorStop(0.34, col);
    grad.addColorStop(1, shade(col, 0.58));
    c.fillStyle = grad;
    var arch = wr + 3;
    c.beginPath();
    c.moveTo(x0 + noseR, bodyTop);
    c.lineTo(x0 + L - noseR, bodyTop);
    c.quadraticCurveTo(x0 + L, bodyTop, x0 + L, bodyTop + noseR);
    c.lineTo(x0 + L, bodyBottom - noseR * 0.6);
    c.quadraticCurveTo(x0 + L, bodyBottom, x0 + L - noseR * 0.7, bodyBottom);
    c.lineTo(frontX + arch, bodyBottom);
    c.arc(frontX, bodyBottom, arch, 0, Math.PI, true);
    c.lineTo(rearX + arch, bodyBottom);
    c.arc(rearX, bodyBottom, arch, 0, Math.PI, true);
    c.lineTo(x0 + noseR * 0.7, bodyBottom);
    c.quadraticCurveTo(x0, bodyBottom, x0, bodyBottom - noseR * 0.6);
    c.lineTo(x0, bodyTop + noseR);
    c.quadraticCurveTo(x0, bodyTop, x0 + noseR, bodyTop);
    c.closePath();
    c.fill();

    /* حواف الأقواس */
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 1.6;
    c.beginPath(); c.arc(frontX, bodyBottom, arch, Math.PI, 0, false); c.stroke();
    c.beginPath(); c.arc(rearX, bodyBottom, arch, Math.PI, 0, false); c.stroke();

    wheel(rearX); wheel(frontX);

    /* الكابينة */
    var cabA = x0 + L * S.cabA, cabB = x0 + L * S.cabB;
    var roofY = bodyTop - S.roofH;
    var slant = Math.max(6, L * 0.06);
    c.fillStyle = shade(col, 1.10);
    c.beginPath();
    c.moveTo(cabA, bodyTop + 1);
    c.lineTo(cabA + slant, roofY);
    c.lineTo(cabB - slant * 0.8, roofY);
    c.lineTo(cabB, bodyTop + 1);
    c.closePath();
    c.fill();

    /* الزجاج */
    var inset = 3;
    c.fillStyle = 'rgba(118,168,205,.95)';
    c.beginPath();
    c.moveTo(cabA + inset * 1.1, bodyTop - 1);
    c.lineTo(cabA + slant + inset * 0.5, roofY + inset);
    c.lineTo(cabB - slant * 0.8 - inset * 0.5, roofY + inset);
    c.lineTo(cabB - inset * 1.1, bodyTop - 1);
    c.closePath();
    c.fill();
    /* لمعة الزجاج */
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.beginPath();
    c.moveTo(cabA + inset * 1.4, bodyTop - 3);
    c.lineTo(cabA + slant + inset * 0.9, roofY + inset + 1);
    c.lineTo(cabA + slant + inset * 0.9 + 7, roofY + inset + 1);
    c.lineTo(cabA + inset * 1.4 + 7, bodyTop - 3);
    c.closePath();
    c.fill();
    /* قايم بين الإزاز */
    var midX = cabA + (cabB - cabA) * 0.5;
    c.fillStyle = shade(col, 1.05);
    c.fillRect(midX - 1.6, roofY + inset, 3.2, bodyTop - roofY - inset - 1);

    /* خط الكتف */
    c.strokeStyle = 'rgba(255,255,255,.20)';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(x0 + noseR * 1.2, bodyTop + S.bodyH * 0.46);
    c.lineTo(x0 + L - noseR * 1.2, bodyTop + S.bodyH * 0.46);
    c.stroke();

    /* الفوانيس */
    c.fillStyle = '#fff3c4';
    rrect(c, x0 + L - noseR * 1.7, bodyTop + S.bodyH * 0.16, noseR * 1.3, S.bodyH * 0.26, 2); c.fill();
    c.fillStyle = '#e8453a';
    rrect(c, x0 + noseR * 0.5, bodyTop + S.bodyH * 0.14, noseR * 1.0, S.bodyH * 0.24, 2); c.fill();

    /* شبكة أمامية + صادم */
    c.fillStyle = 'rgba(20,24,30,.55)';
    rrect(c, x0 + L - noseR * 0.85, bodyTop + S.bodyH * 0.46, noseR * 0.8, S.bodyH * 0.22, 1.5); c.fill();
    c.fillStyle = 'rgba(28,32,40,.45)';
    rrect(c, x0 + L - noseR * 1.0, bodyBottom - S.bodyH * 0.18, noseR * 1.0, S.bodyH * 0.16, 2); c.fill();
    rrect(c, x0, bodyBottom - S.bodyH * 0.18, noseR * 0.9, S.bodyH * 0.16, 2); c.fill();

    /* باب + مقبض + مراية */
    c.strokeStyle = 'rgba(0,0,0,.30)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(midX, bodyTop + S.bodyH * 0.06);
    c.lineTo(midX, bodyBottom - 3);
    c.stroke();
    c.fillStyle = 'rgba(232,242,255,.60)';
    c.fillRect(midX + 3, bodyTop + S.bodyH * 0.40, 7, 2.4);
    c.fillStyle = shade(col, 0.85);
    rrect(c, cabA - 4, bodyTop - 5, 6, 3, 1.4); c.fill();

    /* صندوق البيك أب */
    if (S.bed) {
      var bx = x0 + 1, bwid = L * S.bed - 1;
      c.fillStyle = shade(col, 0.78);
      c.fillRect(bx, bodyTop - S.bedH, bwid, S.bedH);
      c.fillStyle = shade(col, 1.12);
      c.fillRect(bx, bodyTop - S.bedH, bwid, 2.6);
      c.fillStyle = 'rgba(0,0,0,.42)';
      c.fillRect(bx + 3, bodyTop - S.bedH + 4, bwid - 6, 3.4);
    }

    /* شريط التاكسي */
    if (S.stripe) {
      c.fillStyle = 'rgba(22,24,30,.85)';
      c.fillRect(x0 + L * 0.14, bodyTop + S.bodyH * 0.22, L * 0.72, 2.2);
      c.fillStyle = '#f7f3e6';
      for (var sx = 0; sx < 7; sx++) c.fillRect(x0 + L * 0.14 + sx * (L * 0.72 / 7), bodyTop + S.bodyH * 0.22, L * 0.72 / 21, 2.2);
    }

    /* لافتة التاكسي */
    if (S.roofbox) {
      c.fillStyle = '#f4e6b8';
      rrect(c, (cabA + cabB) / 2 - 9, roofY - 9, 18, 8, 2); c.fill();
      c.fillStyle = 'rgba(40,36,20,.75)';
      c.fillRect((cabA + cabB) / 2 - 5, roofY - 6, 10, 2.4);
    }

    /* حمالة سقف */
    if (S.rack) {
      c.fillStyle = 'rgba(26,30,38,.92)';
      c.fillRect(cabA + slant + 2, roofY - 4, (cabB - cabA) * 0.55, 3);
      c.fillRect(cabA + slant + 4, roofY - 7, 3, 5);
      c.fillRect(cabB - slant * 0.8 - 8, roofY - 7, 3, 5);
    }

    /* كشافات السقف */
    if (S.roofLights) {
      c.fillStyle = '#ffe9a8';
      for (var k = 0; k < 4; k++) c.fillRect(cabA + slant + 4 + k * 7, roofY - 8, 5, 4);
    }

    /* جناح خلفي */
    if (S.wing) {
      c.fillStyle = shade(col, 0.72);
      c.fillRect(x0 + 3, bodyTop - 15, 4, 12);
      rrect(c, x0 - 4, bodyTop - 19, 18, 5, 2); c.fill();
    }

    /* دعامة أمامية */
    if (S.bar) {
      c.strokeStyle = '#2b3038';
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(x0 + L - 3, bodyTop + 1); c.lineTo(x0 + L - 3, bodyBottom - 2); c.stroke();
      c.strokeStyle = 'rgba(212,222,236,.55)';
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x0 + L - 3, bodyTop + 1); c.lineTo(x0 + L - 3, bodyBottom - 2); c.stroke();
    }

    /* صدأ */
    if (car.id === 'lada') {
      c.fillStyle = 'rgba(92,60,36,.45)';
      rrect(c, x0 + L * 0.22, bodyTop + S.bodyH * 0.62, 13, 6, 3); c.fill();
      rrect(c, x0 + L * 0.60, bodyTop + S.bodyH * 0.56, 9, 5, 2); c.fill();
    }
  }

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  /* ---------------- اللوحات ---------------- */
  function buildBoard() {
    var s = Game.saveData;
    $('scores-best').textContent = fmt(s.best || 0);
    var tabs = document.querySelectorAll('[data-board]');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('active', tabs[i].dataset.board === boardTab);
    var list = $('board-list');
    if (boardTab === 'local') {
      var rows = (s.board || []).slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 10);
      if (!rows.length) {
        list.innerHTML = '<div class="empty">لسه مفيش نتايج.<br>العب أول جولة وسجّل اسمك.</div>';
        return;
      }
      list.innerHTML = rows.map(function (r, i) {
        return '<div class="board-row"><div class="rank">' + (i + 1) + '</div>' +
          '<div><div class="nm">' + esc(r.name) + '</div><div class="sub">' + esc(r.city || '') +
          (r.stars ? ' · ★ ' + r.stars : '') + '</div></div>' +
          '<div class="sc">' + fmt(r.score) + '</div></div>';
      }).join('');
      return;
    }
    list.innerHTML = '<div class="empty">لوحة اللاعبين المشتركة لسه مش متوصلة.<br>' +
      '<small>لما تتوصل، هتشتغل بنفس الشكل بالظبط — أعلى 10 نتايج بأسماء اللاعبين.</small></div>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- الإدخال ---------------- */
  /* العجلة: دايرة في الركن بتتلف بإيده، والتوجيه بيتبعها */
  var wheel = { cx: 0, cy: 0, r: 0 };
  var wheelDrag = null, holdDir = 0;

  function layoutControls() {
    wheel.r = Math.min(H * 0.12, W * 0.065);
    wheel.cx = wheel.r + Math.max(12, W * 0.018);
    wheel.cy = H - wheel.r - Math.max(8, H * 0.026);
  }

  function drawControls(c, w, h) {
    if (G.mode !== 'play') return;
    var ang = (G.steer || 0) * 0.85;
    c.save();
    c.translate(wheel.cx, wheel.cy);
    c.fillStyle = 'rgba(0,0,0,.30)';
    c.beginPath(); c.arc(0, 4, wheel.r * 1.01, 0, 6.3); c.fill();
    c.rotate(ang);
    c.lineWidth = wheel.r * 0.26;
    c.strokeStyle = 'rgba(22,28,38,.88)';
    c.beginPath(); c.arc(0, 0, wheel.r * 0.85, 0, 6.3); c.stroke();
    c.lineWidth = Math.max(1.4, wheel.r * 0.05);
    c.strokeStyle = 'rgba(186,214,240,.34)';
    c.beginPath(); c.arc(0, 0, wheel.r * 0.99, 0, 6.3); c.stroke();
    c.strokeStyle = 'rgba(44,52,64,.95)';
    c.lineWidth = wheel.r * 0.12;
    c.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
      c.beginPath();
      c.moveTo(Math.cos(a) * wheel.r * 0.18, Math.sin(a) * wheel.r * 0.18);
      c.lineTo(Math.cos(a) * wheel.r * 0.84, Math.sin(a) * wheel.r * 0.84);
      c.stroke();
    }
    c.restore();

    /* العدّاد في قلب العجلة: السرعة الحالية */
    c.save();
    c.translate(wheel.cx, wheel.cy);
    c.fillStyle = 'rgba(12,16,22,.97)';
    c.beginPath(); c.arc(0, 0, wheel.r * 0.46, 0, 6.3); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.14)';
    c.lineWidth = Math.max(1, wheel.r * 0.035);
    c.beginPath(); c.arc(0, 0, wheel.r * 0.46, 0, 6.3); c.stroke();
    var kmh = Math.round(Math.abs(G.speed || 0) * 3.6);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = G.nitro > 0 ? '#9ad8ff' : (kmh > 85 ? '#ffd76a' : '#eef3fa');
    c.font = '900 ' + Math.round(wheel.r * 0.46) + 'px "Noto Kufi Arabic", system-ui, sans-serif';
    c.fillText(String(kmh), 0, -wheel.r * 0.06);
    c.fillStyle = 'rgba(180,196,214,.8)';
    c.font = '700 ' + Math.round(wheel.r * 0.19) + 'px "Noto Kufi Arabic", system-ui, sans-serif';
    c.fillText('كم/س', 0, wheel.r * 0.26);
    c.restore();
  }

  app.addEventListener('pointerdown', function (e) {
    if (G.mode !== 'play') return;
    if (e.target.closest('button')) return;
    var dx = e.clientX - wheel.cx, dy = e.clientY - wheel.cy;
    if (dx * dx + dy * dy <= Math.pow(wheel.r * 1.5, 2)) {
      wheelDrag = { id: e.pointerId, a0: Math.atan2(dy, dx), s0: G.steer || 0 };
      G.steerHeld = true;
      try { app.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });
  app.addEventListener('pointermove', function (e) {
    if (!wheelDrag || wheelDrag.id !== e.pointerId || G.mode !== 'play') return;
    var dx = e.clientX - wheel.cx, dy = e.clientY - wheel.cy;
    var d = Math.atan2(dy, dx) - wheelDrag.a0;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    Game.steer(wheelDrag.s0 + d / 0.85);
  });
  function endWheel(e) {
    if (wheelDrag && wheelDrag.id === e.pointerId) { wheelDrag = null; G.steerHeld = false; }
  }
  app.addEventListener('pointerup', endWheel);
  app.addEventListener('pointercancel', endWheel);

  /* الفرامل: زرار بيتقفل على طول ما إيده عليه */
  (function () {
    var btn = $('btn-brake');
    if (!btn) return;
    var set = function (on) {
      return function (e) {
        if (e && e.preventDefault) e.preventDefault();
        Game.brake(on);
        btn.classList.toggle('on', on);
      };
    };
    btn.addEventListener('pointerdown', set(true));
    btn.addEventListener('pointerup', set(false));
    btn.addEventListener('pointercancel', set(false));
    btn.addEventListener('pointerleave', set(false));
  })();

  function bindHold(btn, dir) {
    if (!btn) return;
    var on = function (e) { e.preventDefault(); holdDir = dir; G.steerHeld = true; btn.classList.add('on'); };
    var off = function () { if (holdDir === dir) { holdDir = 0; G.steerHeld = false; } btn.classList.remove('on'); };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  }
  bindHold($('btn-left'), -1);
  bindHold($('btn-right'), 1);
  var nitroBtn = $('btn-nitro');
  if (nitroBtn) nitroBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); Game.nitroFire(); });

  setInterval(function () {
    if (G.mode === 'play' && holdDir !== 0) Game.steer((G.steer || 0) + holdDir * 0.08);
  }, 16);

  window.addEventListener('keydown', function (e) {
    if (G.mode === 'play') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { holdDir = -1; G.steerHeld = true; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { holdDir = 1; G.steerHeld = true; e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { Game.brake(true); e.preventDefault(); }
      if (e.key === ' ' || e.key === 'Shift') { Game.nitroFire(); e.preventDefault(); }
    }
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (G.mode === 'play') pauseGame();
      else if (G.mode === 'paused') resumeGame();
    }
    if (e.key === 'Enter' && current === 'menu') { runStartStage = G.stage; Game.startRun(G.stage); }
  });
  window.addEventListener('keyup', function (e) {
    if (['ArrowLeft', 'a', 'A'].indexOf(e.key) >= 0 && holdDir === -1) { holdDir = 0; G.steerHeld = false; }
    if (['ArrowRight', 'd', 'D'].indexOf(e.key) >= 0 && holdDir === 1) { holdDir = 0; G.steerHeld = false; }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') Game.brake(false);
  });

  /* ---------------- التوقف والرجوع ---------------- */
  function pauseGame() {
    if (G.mode !== 'play') return;
    G.mode = 'paused';
    Sound.setEngine(0, false);
    Sound.stopMusic();
    var pp = $('pause-points'), pc = $('pause-cash'), pct = $('pause-city');
    if (pp) pp.textContent = fmt(Math.round(G.points));
    if (pc) pc.textContent = fmt(Math.round(G.cash));
    if (pct) pct.textContent = Game.city().name;
    showScreen('pause');
    syncSound();
  }
  function resumeGame() {
    if (G.mode !== 'paused') return;
    G.mode = 'play';
    if (Sound.on && Sound.musicOn) Sound.startMusic(Game.city().radio.style);
    hideScreens();
  }
  function toMenu() {
    G.mode = 'menu';
    G.dist = 0; G.speed = 0; G.steer = 0; G.u = 0; G.uTarget = 0;
    Sound.setEngine(0, false);
    Sound.stopMusic();
    hideArrive();
    showScreen('menu');
  }

  /* ---------------- الأزرار ---------------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    Sound.resume();
    if (b.tagName === 'BUTTON') Sound.tap();
    var act = b.dataset.act;
    switch (act) {
      case 'play': runStartStage = G.stage; Game.startRun(G.stage); break;
      case 'levels': showScreen('levels'); break;
      case 'garage': showScreen('garage'); break;
      case 'scores': showScreen('scores'); break;
      case 'help': showScreen('help'); break;
      case 'back': showScreen('menu'); break;
      case 'resume': resumeGame(); break;
      case 'restart':
        hideArrive();
        Game.startRun(runStartStage);
        break;
      case 'menu': toMenu(); break;
      case 'mute':
        Sound.setEnabled(!Sound.on);
        Game.saveData.sound = Sound.on;
        Game.persist();
        syncSound();
        break;
      case 'retry': Game.startRun(runStartStage); break;
      case 'save-score': saveScore(); break;
      case 'continue': Game.continueRun(); break;
    }
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]');
    if (t) {
      garageTab = t.dataset.tab;
      buildGarage();
      return;
    }
    var bd = e.target.closest('[data-board]');
    /* اللاعبون لسه مش متوصلة: التاب ظاهر بـ"قريبًا" ومش بيعمل حاجة */
    if (bd) { if (bd.dataset.soon) return; boardTab = bd.dataset.board; buildBoard(); return; }
    var q = e.target.closest('.q-btn');
    if (q) { Game.setQuality(q.getAttribute('data-q')); toast(q.textContent + ': ' + (q.getAttribute('data-q') === 'fast' ? 'أخف' : 'أوضح')); return; }
  });

  var proEl = $('prologue');
  if (proEl) proEl.addEventListener('click', hidePrologue);
  $('btn-pause').addEventListener('click', pauseGame);
  $('btn-sound2').addEventListener('click', function () {
    Sound.setEnabled(!Sound.on);
    Game.saveData.sound = Sound.on;
    Game.persist(); syncSound();
  });
  $('btn-music').addEventListener('click', function () {
    Sound.setMusic(!Sound.musicOn);
    Game.saveData.music = Sound.musicOn;
    Game.persist(); syncSound();
    if (Sound.musicOn && G.mode === 'play') Sound.startMusic(Game.city().radio.style);
  });

  document.addEventListener('visibilitychange', function () {
    G.forceRender = true;
    if (document.hidden && G.mode === 'play') pauseGame();
  });

  function applyQuality() {
    resize();
    syncQuality();
    G.forceRender = true;
    if (Game.redraw) Game.redraw();
  }

  /* ---------------- التشغيل ---------------- */
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 220); });

  Sound.on = Game.saveData.sound !== false;
  Sound.musicOn = Game.saveData.music !== false;

  AD.UI = {
    ctx: function () { return ctx; },
    DPR: function () { return DPR; },
    W: function () { return W; },
    H: function () { return H; },
    resize: resize,
    showScreen: showScreen,
    hideScreens: hideScreens,
    updateHud: updateHud,
    legBanner: legBanner,
    toast: toast,
    showArrive: showArrive,
    setSceneHud: setSceneHud,
    showPrologue: showPrologue,
    hidePrologue: hidePrologue,
    hideArrive: hideArrive,
    showOver: showOver,
    applyQuality: applyQuality,
    drawControls: drawControls,
    wheelAt: function () { return { cx: wheel.cx, cy: wheel.cy, r: wheel.r }; },
    pauseGame: pauseGame
  };

  resize();
  refreshMenu();
  showScreen('menu');
  Game.init();
})();
