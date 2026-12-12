/* ETERNAL — الخلود :: engine — the ledger of fate and the shared runner behind all seven ages */
(function () {
  var E = window.E, A = E.art, ctx = E.ctx;

  /* ======================= the ledger of fate ======================= */
  var KEY = 'eternal.fate.v1';
  E.fate = null;

  E.newFate = function () {
    return { v: 1, era: 1, choices: {}, killed: [], spared: [], light: 0, done: 0, t0: Date.now() };
  };
  E.saveFate = function () {
    try { if (E.fate) localStorage.setItem(KEY, JSON.stringify(E.fate)); } catch (e) {}
  };
  E.loadFate = function () {
    try {
      var s = localStorage.getItem(KEY);
      if (!s) return null;
      var f = JSON.parse(s);
      if (!f || f.v !== 1 || !f.era) return null;
      return f;
    } catch (e) { return null; }
  };
  E.clearFate = function () { try { localStorage.removeItem(KEY); } catch (e) {} };
  E.mercy = function () {
    var c = (E.fate && E.fate.choices) || {}, n = 0, k;
    for (k in c) if (c[k] === 'a') n++;
    return n;
  };
  E.startEra = function (i) {
    E.fate.era = i;
    E.saveFate();
    E.go('era' + i);
  };

  /* the seven ages, in the order the soul lived them */
  E.ERAS = [
    { n: 1, scene: 'era1', name: 'مصر', sub: 'العهد الأول', year: -3000, who: 'الفرعون', art: 'gate', color: '#e2b060' },
    { n: 2, scene: 'era2', name: 'بابل', sub: 'العهد الثاني', year: -1750, who: 'الكاتب', art: 'ziggurat', color: '#6fa8d8' },
    { n: 3, scene: 'era3', name: 'الشمال', sub: 'العهد الثالث', year: 900, who: 'الفايكنج', art: 'rift', color: '#8fd3ff' },
    { n: 4, scene: 'era4', name: 'اليابان', sub: 'العهد الرابع', year: 1600, who: 'الساموراي', art: 'torii', color: '#e0685c' },
    { n: 5, scene: 'era5', name: 'البحر', sub: 'العهد الخامس', year: 1715, who: 'القرصان', art: 'lantern', color: '#ffb04a' },
    { n: 6, scene: 'era6', name: 'المدينة', sub: 'العهد السادس', year: 1888, who: 'صانع الساعات', art: 'clock', color: '#ff9a3c' },
    { n: 7, scene: 'era7', name: 'المستقبل', sub: 'العهد السابع', year: 2100, who: 'الجندي', art: 'core', color: '#48e8ff' }
  ];

  /* arabic-indic digits, so every number in the game reads in one voice */
  var DIG = '٠١٢٣٤٥٦٧٨٩';
  E.ar = function (n) {
    var s = String(Math.abs(Math.round(n))), o = '', i;
    for (i = 0; i < s.length; i++) o += DIG[+s[i]];
    return o;
  };
  E.yearStr = function (y) { return y < 0 ? E.ar(-y) + ' ق.م' : E.ar(y) + ' م'; };

  /* ======================= shared screen furniture ======================= */
  var vCache = {};
  E.vignette = function (tint) {
    var c = vCache[tint];
    if (c && c.height === Math.ceil(E.H) && c.width === Math.ceil(E.W)) return c;
    c = document.createElement('canvas');
    c.width = Math.ceil(E.W); c.height = Math.ceil(E.H);
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(E.W / 2, E.H * 0.44, E.H * 0.16, E.W / 2, E.H * 0.5, E.H * 0.78);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, tint || 'rgba(0,0,0,0.95)');
    g.fillStyle = grd; g.fillRect(0, 0, E.W, E.H);
    vCache[tint] = c;
    return c;
  };

  /* meter bar, used by every age */
  E.meter = function (v, c1, c2, y, alpha) {
    var bw = 150, bx = E.W / 2 - bw / 2, by = (y || E.H - 44);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    A.rrect(bx, by, bw, 7, 4); ctx.fill();
    var fw = Math.max(2, (bw - 2) * E.clamp(v / 100, 0, 1));
    var grd = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grd.addColorStop(0, c1); grd.addColorStop(1, c2);
    ctx.fillStyle = grd;
    A.rrect(bx + 1, by + 1, fw, 5, 3); ctx.fill();
    ctx.globalAlpha = 1;
  };

  /* a thin ascent rail on the right edge: how far up this age you have come */
  E.ascent = function (prog) {
    var x = E.W - 7, y0 = E.H * 0.24, y1 = E.H * 0.72;
    ctx.fillStyle = 'rgba(255,240,214,0.10)';
    ctx.fillRect(x, y0, 1.4, y1 - y0);
    var y = y1 - (y1 - y0) * E.clamp(prog, 0, 1);
    E.blob(x, y, 9, 'rgba(255,220,160,0.75)', 0.9);
    ctx.fillStyle = 'rgba(255,245,225,0.9)';
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.2832); ctx.fill();
  };

  /* ======================= the shared age runner ======================= */
  /* cfg:
     key, card:[sub,name,year], meter:[c1,c2], drain, speed, worldMul, gateY,
     bg(worldH,fate), init(s,fate), spawn(s,dt,prog), haz(s,h,dt)->keep?, drawHaz(s),
     pick(s,dt,prog), drawPick(s,o), tap(s,x,y), tapIcon:true, tapCd,
     drawWorld(s), drawPlayer(s), gateArt(s), vesselArt(s), screenFx(s),
     witnesses:[{id,x,y,look,name}], helpers:[{from,x,y,line}],
     question, optA:{label,color}, optB:{label,color}, hint, tapHint, arriveLine
  */
  E.makeEra = function (cfg) {
    var s = (E.scenes[cfg.key] = {});
    s.cfg = cfg;
    // All hostile groups are created here. Raw arrays used for rendering are
    // views of the same registered storage that the simulation steps.
    var groups = [];
    s.hostiles = function (step) {
      var update = step || cfg.haz;
      if (typeof update !== 'function') throw new Error('Hostile group needs an update function: ' + cfg.key);
      var items = [];
      groups.push({ items: items, update: update });
      return items;
    };

    s.enter = function () {
      var f = (E.fate = E.fate || E.newFate());
      var H = E.H;
      s.worldH = H * (cfg.worldMul || 2.55);
      s.bg = cfg.bg(s.worldH, f);
      s.p = { x: E.W / 2, y: s.worldH - 96, vx: 0, vy: 0, moving: 0 };
      s.light = E.clamp((cfg.start || 100) + (f.light || 0), 20, 100);
      s.cam = s.worldH - H;
      s.t = 0; s.shake = 0; s.dead = 0; s.arrived = 0; s.arrT = 0;
      s.hold = { target: null, t: 0 };
      s.commit = null;
      groups = []; s.beat = null; s.pickups = []; s.parts = []; s.rings = [];
      s.spawnT = 0; s.pickT = 0; s.tapCd = 0; s.flash = 0; s.hitFlash = 0; s.line = null;
      s.prog = 0;
      s.gate = { x: E.W / 2, y: (cfg.gateY || 150) };
      s.vessel = { x: E.W / 2, y: E.H * 0.62 };
      s.witnesses = (cfg.witnesses || []).map(function (w) {
        return { id: w.id, x: E.W * w.x, y: s.worldH * w.y, look: w.look || cfg.key, name: w.name, dead: 0, seed: E.rand(0, 6.3) };
      });
      s.helpers = (cfg.helpers || []).filter(function (h) {
        return f.spared && f.spared.indexOf(h.from) >= 0;
      }).map(function (h) {
        return { x: E.W * h.x, y: s.worldH * h.y, line: h.line, who: h.who, given: 0, seed: E.rand(0, 6.3) };
      });
      if (cfg.init) cfg.init(s, f);
      if (E.snd) E.snd.era(cfg.pal);

      var self = s;
      E.onTap(function (x, y) { self.onTap(x, y); });
      E.onPointerDown(function (x, y) {
        if (self.dead) { E.go(cfg.key); return; }
        if (self.arrived && !self.commit) self.pick(x, y);
      });
      E.onPointerMove(function (x, y) { if (self.arrived) self.moveHold(x, y); });
      E.onPointerUp(function () { if (self.hold) self.hold.target = null; });
    };

    /* resize must never cost the player progress: only screen-space art is rebuilt */
    s.resize = function () {
      vCache = {};
      if (s.arrived) {
        s.gate.x = E.W / 2; s.gate.y = E.H * 0.30;
        s.vessel.x = E.W / 2; s.vessel.y = E.H * 0.62;
        s.p.x = E.W / 2; s.p.y = E.H * 0.84;
      }
    };

    s.say = function (txt, dur) { s.line = { txt: txt, t: dur || 3.4 }; };

    /* ---------- the weapon / the witness ---------- */
    s.onTap = function (x, y) {
      if (s.dead || s.arrived) return;
      var i, w;
      for (i = 0; i < s.witnesses.length; i++) {
        w = s.witnesses[i];
        if (!w.dead && E.dist(x, y + s.cam, w.x, w.y) < 42) {
          w.dead = 1;
          E.fate.killed.push(w.id);
          s.light = Math.min(100, s.light + 18);
          s.flash = 1; s.shake = 8;
          s.say('أخذتَ حياته… وأضفتَ إلى لهبك', 3.2);
          for (var k = 0; k < 18; k++) s.parts.push({ x: w.x, y: w.y - 10, vx: E.rand(-90, 90), vy: E.rand(-120, 20), life: 0.9, c: 'rgba(190,60,50,' });
          return;
        }
      }
      if (s.tapCd > 0) return;
      if (cfg.tap) cfg.tap(s, x, y + s.cam);
      if (E.snd) E.snd.tap(cfg.pal);
    };

    /* ---------- the decision at the gate ---------- */
    s.pick = function (x, y) {
      if (s.arrT < 1.2) return;
      if (E.dist(x, y, s.gate.x, s.gate.y - 6) < 58) s.hold = { target: 'a', t: 0 };
      else if (E.dist(x, y, s.vessel.x, s.vessel.y - 34) < 60) s.hold = { target: 'b', t: 0 };
    };
    s.moveHold = function (x, y) {
      if (!s.hold.target) return;
      var tg = s.hold.target === 'a' ? { x: s.gate.x, y: s.gate.y - 6 } : { x: s.vessel.x, y: s.vessel.y - 34 };
      if (E.dist(x, y, tg.x, tg.y) > 74) s.hold.target = null;
    };

    s.arrive = function () {
      s.arrived = 1; s.arrT = 0; s.p.vx = s.p.vy = 0;
      s.gateTo = { y: E.H * 0.30 };
      s.pTo = { y: E.H * 0.84 };
      if (cfg.onArrive) cfg.onArrive(s);
      /* whoever is still standing is written into the ledger as spared */
      for (var i = 0; i < s.witnesses.length; i++) {
        var w = s.witnesses[i];
        if (!w.dead && E.fate.spared.indexOf(w.id) < 0) E.fate.spared.push(w.id);
      }
      E.saveFate();
    };

    s.updateArrive = function (dt) {
      s.arrT += dt;
      s.cam = E.lerp(s.cam, 0, 1 - Math.pow(0.0009, dt));
      s.gate.y = E.lerp(s.gate.y, s.gateTo.y, 1 - Math.pow(0.002, dt));
      s.p.y = E.lerp(s.p.y, s.pTo.y, 1 - Math.pow(0.002, dt));
      s.p.x = E.lerp(s.p.x, E.W / 2, 1 - Math.pow(0.002, dt));
      if (s.commit) {
        s.commit.t += dt;
        if (s.commit.t > 1.5) {
          E.fate.choices[cfg.era] = s.commit.target;
          E.saveFate();
          E.go('transition', { era: cfg.era, choice: s.commit.target });
        }
        return;
      }
      if (s.hold.target) {
        s.hold.t += dt;
        if (Math.random() < 0.6) {
          var tg = s.hold.target === 'a' ? { x: s.gate.x, y: s.gate.y - 6 } : { x: s.vessel.x, y: s.vessel.y - 34 };
          s.rings.push({ x: tg.x, y: tg.y, r: 6, life: 0.75 });
        }
        if (s.hold.t >= 1.1) { s.commit = { target: s.hold.target, t: 0 }; s.hold.target = null; if (E.snd) E.snd.gate(); }
      }
      for (var i = s.rings.length - 1; i >= 0; i--) {
        var r = s.rings[i]; r.r += dt * 78; r.life -= dt;
        if (r.life <= 0) s.rings.splice(i, 1);
      }
    };

    /* ---------- frame ---------- */
    s.update = function (dt) {
      var p = s.p, I = E.input, i;
      /* the beat: when a spared man comes back, the world slows to show you */
      if (s.beat) {
        s.beat.t += dt;
        if (s.beat.t > 3.6) s.beat = null; else dt *= 0.28;
      }
      s.t += dt;
      if (s.line) { s.line.t -= dt; if (s.line.t <= 0) s.line = null; }
      if (s.dead) {
        s.dead -= dt;
        if (s.dead <= 0) E.go(cfg.key);
        return;
      }
      if (s.arrived) { s.updateArrive(dt); return; }

      /* movement: floating stick */
      var spd = cfg.speed || 174;
      var tx = I.down ? I.dx / 52 : 0, ty = I.down ? I.dy / 52 : 0;
      var m = Math.sqrt(tx * tx + ty * ty);
      if (m > 1) { tx /= m; ty /= m; m = 1; }
      if (cfg.steer) cfg.steer(s, tx, ty, dt);
      else {
        p.vx = E.lerp(p.vx, tx * spd, 1 - Math.pow(0.0008, dt));
        p.vy = E.lerp(p.vy, ty * spd, 1 - Math.pow(0.0008, dt));
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.moving = E.lerp(p.moving, Math.min(1, Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 90), dt * 6);
      p.x = E.clamp(p.x, cfg.minX || 26, cfg.maxX || E.W - 26);
      p.y = E.clamp(p.y, 196, s.worldH - 26);

      s.cam = E.lerp(s.cam, E.clamp(p.y - E.H * 0.62, 0, s.worldH - E.H), 1 - Math.pow(0.002, dt));
      s.prog = E.clamp(1 - (p.y - 196) / (s.worldH - 300), 0, 1);

      /* the flame drains; it is the only clock in the game */
      s.light -= dt * (cfg.drain || 1.0) * (cfg.drainMul ? cfg.drainMul(s) : 1);
      s.flash = Math.max(0, s.flash - dt * 2.2);
      s.hitFlash = Math.max(0, s.hitFlash - dt * 2.4);
      s.tapCd = Math.max(0, s.tapCd - dt);
      if (s.light <= 0) { s.light = 0; s.dead = 1.7; if (E.snd) E.snd.dead(); return; }

      var prevL = s.light;
      if (cfg.spawn) cfg.spawn(s, dt, s.prog);

      for (var j = 0; j < groups.length; j++) {
        var g = groups[j];
        for (i = g.items.length - 1; i >= 0; i--) {
          if (g.update(s, g.items[i], dt) === false) g.items.splice(i, 1);
        }
      }
      if (s.light <= 0) { s.light = 0; s.dead = 1.7; if (E.snd) E.snd.dead(); return; }
      if (s.light < prevL - 3 && E.snd) E.snd.hit();
      if (cfg.pick) cfg.pick(s, dt, s.prog);
      for (i = s.pickups.length - 1; i >= 0; i--) {
        var o = s.pickups[i];
        if (o.taken) { s.pickups.splice(i, 1); continue; }
        if (E.dist(o.x, o.y, p.x, p.y) < 30) {
          o.taken = 1;
          s.light = Math.min(100, s.light + (cfg.pickGain || 16));
          if (E.snd) E.snd.pick(cfg.pal);
          s.flash = 1;
          for (var q = 0; q < 12; q++) s.parts.push({ x: o.x, y: o.y, vx: E.rand(-90, 90), vy: E.rand(-90, 90), life: 0.7, c: 'rgba(255,200,110,' });
        }
      }
      /* the spared come back to help, one age later */
      for (i = 0; i < s.helpers.length; i++) {
        var hp = s.helpers[i];
        if (!hp.given && E.dist(hp.x, hp.y, p.x, p.y) < 36) {
          hp.given = 1;
          s.light = Math.min(100, s.light + 24);
          s.flash = 1;
          s.beat = { t: 0, line: hp.line, who: hp.who || '' };
          if (E.snd) E.snd.beat();
          for (var q2 = 0; q2 < 16; q2++) s.parts.push({ x: hp.x, y: hp.y - 20, vx: E.rand(-70, 70), vy: E.rand(-90, -10), life: 0.9, c: 'rgba(255,215,140,' });
        }
      }
      for (i = s.parts.length - 1; i >= 0; i--) {
        var pt = s.parts[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
        if (pt.life <= 0) s.parts.splice(i, 1);
      }
      if (s.parts.length > 170) s.parts.splice(0, s.parts.length - 170);
      s.shake = Math.max(0, s.shake - dt * 26);

      if (p.y <= 210) s.arrive();
    };

    s.draw = function () {
      var H = E.H, p = s.p, cam = s.cam, i;
      var cy = E.clamp(cam, 0, Math.max(0, s.worldH - E.H));
      var vh = Math.min(E.H, s.worldH);
      ctx.drawImage(s.bg, 0, cy, E.W, vh, 0, 0, E.W, vh);
      ctx.save();
      ctx.translate(s.shake ? E.rand(-s.shake, s.shake) * 0.35 : 0, -cam);
      if (cfg.drawWorld) cfg.drawWorld(s);

      /* helpers and witnesses stand in the world */
      for (i = 0; i < s.helpers.length; i++) {
        var hp = s.helpers[i];
        if (!hp.given) A.friend(hp.x, hp.y, s.t, hp.seed, true, cfg.pal);
      }
      for (i = 0; i < s.witnesses.length; i++) {
        var w = s.witnesses[i];
        if (w.dead) {
          ctx.globalAlpha = 0.5; A.friend(w.x, w.y + 8, s.t, w.seed, false, cfg.pal, true); ctx.globalAlpha = 1;
        } else A.friend(w.x, w.y, s.t, w.seed, false, cfg.pal);
      }

      if (cfg.drawPick) cfg.drawPick(s);
      if (cfg.drawHaz) cfg.drawHaz(s);
      if (cfg.gateArt) cfg.gateArt(s); else A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t);
      if (s.arrived && cfg.vesselArt) cfg.vesselArt(s);

      for (i = 0; i < s.parts.length; i++) {
        var pt = s.parts[i];
        ctx.fillStyle = pt.c + (pt.life * 0.9) + ')';
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
      if (!s.dead) { if (cfg.drawPlayer) cfg.drawPlayer(s); else A.guardian(p.x, p.y, s.t, s.light, cfg.pal || 'free', p.moving); }

      /* decision rings live in world space so they sit on the gate and the vessel */
      for (i = 0; i < s.rings.length; i++) {
        var r = s.rings[i];
        ctx.strokeStyle = 'rgba(255,215,150,' + r.life + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.2832); ctx.stroke();
      }
      ctx.restore();

      if (cfg.screenFx) cfg.screenFx(s);

      /* darkness closes in as the flame dies */
      var dark = 0.26 + (1 - s.light / 100) * 0.52;
      ctx.globalAlpha = E.clamp(dark, 0.24, 0.86);
      ctx.drawImage(E.vignette(cfg.vign), 0, 0);
      ctx.globalAlpha = 1;
      if (s.hitFlash > 0) {
        ctx.fillStyle = 'rgba(190,70,50,' + (s.hitFlash * 0.20) + ')';
        ctx.fillRect(0, 0, E.W, H);
      }

      if (!s.arrived) {
        E.meter(s.light, cfg.meter[0], cfg.meter[1]);
        E.ascent(s.prog);
      }
      if (cfg.tapIcon && !s.arrived) {
        var cx = E.W - 42, cy = H - 96, ready = s.tapCd <= 0;
        ctx.strokeStyle = ready ? 'rgba(255,220,150,0.85)' : 'rgba(255,220,150,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 6.2832); ctx.stroke();
        if (!ready) {
          ctx.strokeStyle = 'rgba(255,220,150,0.65)';
          ctx.beginPath(); ctx.arc(cx, cy, 20, -1.5708, -1.5708 + 6.2832 * (1 - s.tapCd / (cfg.tapCd || 3))); ctx.stroke();
        }
        E.blob(cx, cy, ready ? 22 : 11, 'rgba(255,200,110,0.75)', ready ? 0.85 : 0.35);
      }

      /* the age card, once */
      if (s.t < 3.8 && cfg.card && !s.arrived) {
        var a = Math.min(1, Math.min(s.t / 0.7, (3.8 - s.t) / 0.9));
        var cg = ctx.createLinearGradient(0, H * 0.32, 0, H * 0.32 + 96);
        cg.addColorStop(0, 'rgba(0,0,0,0)');
        cg.addColorStop(0.5, 'rgba(0,0,0,' + (0.58 * a) + ')');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg; ctx.fillRect(0, H * 0.32, E.W, 96);
        A.text(cfg.card[0], E.W / 2, H * 0.32 + 26, 14, '#e2b060', 400, 'center', a);
        A.text(cfg.card[1], E.W / 2, H * 0.32 + 56, 30, '#fff0d6', 700, 'center', a);
        A.text(cfg.card[2], E.W / 2, H * 0.32 + 80, 12, '#fff0d6', 400, 'center', a * 0.55);
      }
      /* one short instruction, then silence */
      if (s.t > 0.6 && s.t < 6.4 && cfg.hint && !s.arrived) {
        var a2 = Math.min(1, Math.min((s.t - 0.6) / 0.8, (6.4 - s.t) / 1.2));
        if (a2 > 0) A.text(cfg.hint, E.W / 2, H - 74, 13, '#fff0d6', 400, 'center', a2 * 0.7);
      }
      if (s.t > 5.2 && s.t < 9.6 && cfg.tapHint && cfg.tapIcon && !s.arrived) {
        var a3 = Math.min(1, Math.min((s.t - 5.2) / 0.8, (9.6 - s.t) / 1.2));
        if (a3 > 0) A.text(cfg.tapHint, E.W / 2, H - 132, 11, '#fff0d6', 400, 'center', a3 * 0.6);
      }
      /* the spared one returns: the world recedes, both figures stay lit, he is named */
      if (s.beat) {
        var bt = s.beat.t;
        var ba = Math.min(1, Math.min(bt / 0.45, (3.6 - bt) / 0.7));
        ctx.fillStyle = 'rgba(4,3,6,' + (0.34 * ba) + ')';
        ctx.fillRect(0, 0, E.W, H);
        for (i = 0; i < s.helpers.length; i++) {
          if (!s.helpers[i].given) continue;
          var hb = s.helpers[i];
          var sy2 = hb.y - s.cam;
          /* he steps aside so you can see him standing next to you */
          var side = (hb.x <= s.p.x) ? -1 : 1;
          var hx = hb.x + side * 46 * Math.sin(Math.min(1, bt / 1.0) * 1.5708);
          var bloom = 20 + 20 * Math.sin(Math.min(1, bt / 0.9) * 1.5708);
          E.blob(hx + 9, sy2 - 16, bloom * 2.0, 'rgba(255,170,80,0.26)', 0.5 * ba);
          A.friend(hx, sy2, s.t, hb.seed, true, cfg.pal);
          E.blob(hx + 9, sy2 - 2, bloom, 'rgba(255,220,160,0.85)', 0.75 * ba);
        }
        A.hero(s.p.x, s.p.y - s.cam, s.t, s.light, cfg.pal, 0);
        A.text(s.beat.who, E.W / 2, H * 0.665, 15, '#e2b060', 600, 'center', ba);
        A.text(s.beat.line, E.W / 2, H * 0.702, 13, '#ffeccd', 400, 'center', ba);
      }
      if (s.line) {
        var la = Math.min(1, Math.min(s.line.t / 0.5, (4.2 - s.line.t) / 0.8));
        if (la > 0) A.text(s.line.txt, E.W / 2, H * 0.72, 14, '#ffeccd', 400, 'center', la * 0.95);
      }
      if (s.dead) {
        var da = E.clamp(1 - s.dead / 1.7, 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,' + (da * 0.9) + ')';
        ctx.fillRect(0, 0, E.W, H);
        A.text(cfg.deadText || 'انطفأ اللهب', E.W / 2, H / 2 - 12, 26, '#ffebcd', 700, 'center', da);
        A.text('اضغط لتعود', E.W / 2, H / 2 + 30, 13, '#ffebcd', 400, 'center', da * 0.6);
      }

      /* ---------- the question, and the two places ---------- */
      if (s.arrived) {
        var qa = E.clamp((s.arrT - 1.0) / 0.9, 0, 1);
        if (qa > 0) {
          var pulse = 0.6 + 0.4 * Math.sin(s.t * 2);
          A.text(cfg.question, E.W / 2, H * 0.085, 19, '#fff0d6', 600, 'center', qa);
          if (s.arrT > 4.4 && !s.hold.target && !s.commit) A.text('اضغط واحتفظ', E.W / 2, H * 0.122, 12, '#fff0d6', 400, 'center', qa * 0.5);

          var opts = [
            { k: 'a', x: s.gate.x, y: s.gate.y - 6, r: 56, col: cfg.optA.color, lab: cfg.optA.label },
            { k: 'b', x: s.vessel.x, y: s.vessel.y - 34, r: 58, col: cfg.optB.color, lab: cfg.optB.label }
          ];
          for (var oi = 0; oi < opts.length; oi++) {
            var o = opts[oi];
            var act = s.hold.target === o.k || (s.commit && s.commit.target === o.k);
            var pr = s.hold.target === o.k ? Math.min(1, s.hold.t / 1.1) : 0;
            ctx.save();
            ctx.setLineDash([5, 6]); ctx.lineDashOffset = -s.t * 18;
            ctx.globalAlpha = act ? 0.95 : 0.42;
            ctx.strokeStyle = o.col;
            ctx.lineWidth = act ? 2.6 : 1.5;
            ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.2832); ctx.stroke();
            ctx.setLineDash([]);
            if (pr > 0) {
              ctx.globalAlpha = 1; ctx.strokeStyle = o.col; ctx.lineWidth = 5;
              ctx.beginPath(); ctx.arc(o.x, o.y, o.r - 4, -1.5708, -1.5708 + 6.2832 * pr); ctx.stroke();
            }
            ctx.restore();
            if (s.arrT > 2.2) {
              var oa = E.clamp((s.arrT - 2.2) / 0.8, 0, 1) * (0.55 + 0.25 * pulse);
              /* a plate behind the words, so they never sit on busy stone */
              var lw = o.lab.length * 7.6 + 20;
              ctx.fillStyle = 'rgba(6,5,8,' + (0.62 * oa) + ')';
              A.rrect(o.x - lw / 2, o.y + o.r + 5, lw, 23, 11); ctx.fill();
              A.text(o.lab, o.x, o.y + o.r + 17, 14, o.col, 600, 'center', oa);
            }
          }
          if (s.commit) {
            var ca = E.clamp(s.commit.t / 0.5, 0, 1);
            ctx.fillStyle = 'rgba(255,245,225,' + (ca * 0.6) + ')';
            ctx.fillRect(0, 0, E.W, H);
          }
        }
      }
    };
    return s;
  };
})();
