/* ETERNAL :: the last door — seven shadows of yourself, one at a time */
(function () {
  var E = window.E, A = E.art, ctx = E.ctx;

  var s = (E.scenes.boss = {});
  var COL = ['#e2b060', '#6fa8d8', '#8fd3ff', '#e0685c', '#ffb04a', '#ff9a3c', '#48e8ff'];
  var NAME = ['فرعون', 'كاتب', 'فايكنج', 'ساموراي', 'قرصان', 'صانع الساعات', 'جندي'];
  var BODY = ['egypt', 'babylon', 'viking', 'samurai', 'pirate', 'industrial', 'future'];

  s.enter = function () {
    var f = E.fate || E.newFate();
    s.fin = 0; s.t = 0; s.dead = 0; s.done = 0; s.intro = 0;
    s.bg = A.bgArena(E.H);
    if (E.snd) E.snd.era('boss');
    s.p = { x: E.W / 2, y: E.H * 0.74, vx: 0, vy: 0, moving: 0 };
    s.light = 100;
    if (f.choices && f.choices[4] === 'a') s.light = 55;      /* you chose the blade */
    if (f.choices && f.choices[4] === 'b') s.light = 100;     /* you sheathed it */
    s.light -= Math.min(25, (f.killed || []).length * 5);     /* the shades you made come with you */
    s.light = E.clamp(s.light, 30, 100);
    s.dmg = (f.choices && f.choices[4] === 'a') ? 2 : 1;
    s.hard = (f.choices && f.choices[2] === 'a') ? 1 : 0;     /* the gate knows your name */
    s.wave = -1;
    s.echo = null;
    s.bolts = []; s.parts = []; s.bursts = []; s.spawnT = 0;
    s.tapCd = 0; s.shake = 0; s.hitFlash = 0; s.flash = 0;
    s.cardT = 2.6;
    var self = s;
    E.onTap(function (x, y) { self.tap(x, y); });
    E.onPointerDown(function () { if (self.dead) E.go('boss'); });
  };
  s.resize = function () { s.bg = A.bgArena(E.H); };

  s.nextWave = function () {
    s.wave++;
    if (s.wave >= 7) { s.done = 1; s.doneT = 0; return; }
    var hp = (s.hard ? 9 : 8);
    s.echo = {
      i: s.wave, hp: hp, max: hp, x: E.W / 2, y: E.H * 0.30,
      t: 0, st: 'enter', stT: 0.9, cd: 1.2, hurt: 0, dead: 0, seed: E.rand(0, 6.3)
    };
    s.bolts = [];
  };

  s.tap = function (x, y) {
    if (s.dead || s.done || s.tapCd > 0 || s.intro < 1.6) return;
    s.tapCd = 0.32;
    if (E.snd) E.snd.tap('boss');
    s.bursts.push({ x: x, y: y, t: 0 });
    var e = s.echo;
    if (e && !e.dead && !(e.inv > 0) && E.dist(e.x, e.y - 10, x, y) < 108) {
      e.hp -= s.dmg; e.hurt = 1; s.shake = 6;
      /* it steps out of your reach the moment you land a blow */
      e.inv = 0.68;
      e.x = E.clamp(e.x + E.rand(-130, 130), 62, E.W - 62);
      e.y = E.clamp(e.y + E.rand(-34, 46), E.H * 0.22, E.H * 0.44);
      for (var q = 0; q < 14; q++) s.parts.push({ x: e.x, y: e.y - 10, vx: E.rand(-120, 120), vy: E.rand(-120, 60), life: 0.7, c: 'rgba(255,225,170,' });
      if (e.hp <= 0) { e.dead = 0.01; s.flash = 1; }
    }
  };

  s.update = function (dt) {
    var I = E.input, p = s.p, i;
    s.t += dt;
    s.intro = Math.min(1.6, s.intro + dt);
    if (s.dead) { s.dead -= dt; if (s.dead <= 0) E.go('boss'); return; }
    if (s.done) { s.doneT += dt; if (s.doneT > 0.2 && !s.fin) { s.fin = 1; if (E.snd) { E.snd.stop(); E.snd.gate(); } } if (s.doneT > 2.6) E.go('ending'); return; }
    if (s.wave < 0) {
      s.cardT -= dt;
      if (s.cardT <= 0) s.nextWave();
      return;
    }
    /* movement */
    var tx = I.down ? I.dx / 52 : 0, ty = I.down ? I.dy / 52 : 0;
    var m = Math.sqrt(tx * tx + ty * ty);
    if (m > 1) { tx /= m; ty /= m; m = 1; }
    p.vx = E.lerp(p.vx, tx * 190, 1 - Math.pow(0.0008, dt));
    p.vy = E.lerp(p.vy, ty * 190, 1 - Math.pow(0.0008, dt));
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.moving = E.lerp(p.moving, Math.min(1, Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 90), dt * 6);
    p.x = E.clamp(p.x, 30, E.W - 30);
    p.y = E.clamp(p.y, E.H * 0.42, E.H * 0.88);

    s.tapCd = Math.max(0, s.tapCd - dt);
    s.shake = Math.max(0, s.shake - dt * 26);
    s.flash = Math.max(0, s.flash - dt * 2.4);
    s.hitFlash = Math.max(0, s.hitFlash - dt * 2.2);
    s.light -= dt * 0.8;

    var e = s.echo;
    if (e) {
      e.t += dt;
      e.hurt = Math.max(0, e.hurt - dt * 3);
        e.inv = Math.max(0, (e.inv || 0) - dt);
      if (e.dead) {
        e.dead += dt;
        if (e.dead > 0.9) { s.echo = null; s.nextWave(); }
      } else if (e.st === 'enter') {
        e.stT -= dt;
        e.y = E.lerp(e.y, E.H * 0.30, 1 - Math.pow(0.002, dt));
        if (e.stT <= 0) { e.st = 'fight'; e.cd = 1.1; }
      } else if (e.st === 'aim') {
        e.stT -= dt;
        if (e.stT <= 0) {
          var dx2 = e.aimX - e.x, dy2 = e.aimY - e.y, dist = Math.hypot(dx2, dy2) || 1;
          var speed = e.i === 2 ? 380 : 560;
          e.cvx = dx2 * speed / dist; e.cvy = dy2 * speed / dist;
          e.st = 'charge'; e.stT = Math.min(1.3, dist / speed + 0.15); e.chargeHit = false;
        }
      } else if (e.st === 'charge') {
        e.stT -= dt;
        e.x += e.cvx * dt; e.y += e.cvy * dt;
        if (!e.chargeHit && E.dist(e.x, e.y, p.x, p.y) < 26) { e.chargeHit = true; s.hit(e.i === 2 ? 13 : 16); }
        if (e.stT <= 0) { e.st = 'return'; }
      } else if (e.st === 'return') {
        e.x = E.lerp(e.x, E.W / 2, Math.min(1, dt * 6));
        e.y = E.lerp(e.y, E.H * 0.30, Math.min(1, dt * 6));
        if (Math.abs(e.y - E.H * 0.30) < 8) e.st = 'fight';
      } else {
        e.cd -= dt;
        if (e.cd <= 0) {
          s.attack(e);
          /* each life you meet is a little faster than the one before it */
          e.cd = (1.5 + (e.i % 3) * 0.2) * (s.hard ? 0.8 : 1) * (1 - e.i * 0.055);
        }
      }
    }
    /* hazards */
    for (i = s.bolts.length - 1; i >= 0; i--) {
      var b = s.bolts[i];
      b.t += dt;
      if (b.kind === 'shadow') {
        var dx = p.x - b.x, dy = p.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        b.x += (dx / d) * 74 * dt; b.y += (dy / d) * 74 * dt;
        if (E.dist(b.x, b.y, p.x, p.y) < 22) { s.hit(14); s.bolts.splice(i, 1); continue; }
      } else if (b.kind === 'brick') {
        if (b.warn > 0) { b.warn -= dt; }
        else {
          b.vy = Math.min(760, b.vy + 2400 * dt); b.y += b.vy * dt;
          if (Math.abs(b.x - p.x) < 20 && Math.abs(b.y - p.y) < 24) { s.hit(13); s.bolts.splice(i, 1); continue; }
        }
      } else if (b.kind === 'ball') {
        b.vy += 720 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (E.dist(b.x, b.y, p.x, p.y) < 20) { s.hit(14); s.bolts.splice(i, 1); continue; }
      } else if (b.kind === 'laser') {
        if (b.t > 0.85 && b.t < 1.3 && Math.abs(p.y - b.y) < 15) { s.hit(15); s.bolts.splice(i, 1); continue; }
      } else if (b.kind === 'steam') {
        if (b.t > 0.8 && b.t < 1.4 && Math.abs(p.x - b.x) < 28 && p.y > b.y - 130 && p.y < b.y) { s.hit(14); s.bolts.splice(i, 1); continue; }
      }
      if (b.t > (b.life || 4.4) || b.y > E.H + 40 || b.x < -40 || b.x > E.W + 40) s.bolts.splice(i, 1);
    }
    for (i = s.parts.length - 1; i >= 0; i--) {
      var pt = s.parts[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
      if (pt.life <= 0) s.parts.splice(i, 1);
    }
    for (i = s.bursts.length - 1; i >= 0; i--) { s.bursts[i].t += dt; if (s.bursts[i].t > 0.4) s.bursts.splice(i, 1); }

    if (s.light <= 0) { s.light = 0; s.dead = 1.9; if (E.snd) E.snd.dead(); }
  };

  s.hit = function (n) {
    s.light = Math.max(0, s.light - n);
    s.shake = 11; s.hitFlash = 1;
    if (E.snd) E.snd.hit();
  };

  s.attack = function (e) {
    var p = s.p, i = e.i;
    if (i === 0) {
      for (var k = 0; k < 3; k++) {
        var a = (k / 3) * 6.2832 + s.t;
        s.bolts.push({ kind: 'shadow', x: e.x + Math.cos(a) * 60, y: e.y + Math.sin(a) * 40, t: 0, life: 6 });
      }
    } else if (i === 1) {
      s.bolts.push({ kind: 'brick', x: E.clamp(p.x + E.rand(-40, 40), 40, E.W - 40), y: -30, vy: 0, warn: 0.7, t: 0, life: 5 });
      s.bolts.push({ kind: 'brick', x: E.clamp(p.x + E.rand(-90, 90), 40, E.W - 40), y: -30, vy: 0, warn: 1.05, t: 0, life: 5 });
    } else if (i === 2 || i === 3) {
      e.st = 'aim'; e.stT = i === 2 ? 0.75 : 0.52;
      e.aimX = p.x; e.aimY = p.y;
    } else if (i === 4) {
      for (var b = 0; b < 2; b++) {
        var T = 1.3;
        var sx = e.x + (b ? 40 : -40), sy = e.y + 10;
        var vx = (p.x - sx) / T + E.rand(-30, 30);
        var vy = (p.y - sy - 0.5 * 720 * T * T) / T;
        s.bolts.push({ kind: 'ball', x: sx, y: sy, vx: vx, vy: vy, t: 0, life: 3 });
      }
    } else if (i === 5) {
      s.bolts.push({ kind: 'steam', x: p.x, y: p.y + 30, t: 0, life: 2 });
      s.bolts.push({ kind: 'steam', x: E.clamp(p.x + E.rand(-120, 120), 40, E.W - 40), y: p.y + 30, t: 0, life: 2 });
    } else {
      s.bolts.push({ kind: 'laser', y: E.clamp(p.y + E.rand(-60, 60), E.H * 0.42, E.H * 0.9), t: 0, life: 2 });
      s.bolts.push({ kind: 'laser', y: E.clamp(p.y + E.rand(-60, 60), E.H * 0.42, E.H * 0.9), t: 0, life: 2 });
    }
  };

  s.draw = function () {
    var H = E.H, p = s.p, e = s.echo, i;
    E.clear('#07050c');
    ctx.save();
    ctx.translate(s.shake ? E.rand(-s.shake, s.shake) * 0.4 : 0, s.shake ? E.rand(-s.shake, s.shake) * 0.3 : 0);
    ctx.drawImage(s.bg, 0, 0, E.W, H);
    /* the seven doors light when their owner comes */
    for (i = 0; i < 7; i++) {
      var a = Math.PI + (i / 6) * Math.PI;
      var ax = E.W / 2 + Math.cos(a) * E.W * 0.42;
      var ay = H * 0.46 + Math.sin(a) * 54;
      var lit = (i === s.wave && e && !e.dead) ? 1 : 0;
      if (lit) {
        E.blob(ax, ay + 20, 46, COL[i] + 'aa', 0.7);
        ctx.strokeStyle = COL[i] + 'cc'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax - 16, ay + 40); ctx.lineTo(ax - 16, ay);
        ctx.quadraticCurveTo(ax, ay - 26, ax + 16, ay); ctx.lineTo(ax + 16, ay + 40);
        ctx.stroke();
      }
    }

    /* the echo */
    if (e) {
      if (!e.dead && e.st === 'aim') {
        ctx.save(); ctx.strokeStyle = '#ff866e'; ctx.lineWidth = 2;
        ctx.setLineDash([6, 7]); ctx.beginPath();
        ctx.moveTo(e.x, e.y); ctx.lineTo(e.aimX, e.aimY); ctx.stroke(); ctx.restore();
      }
      var alpha = e.dead ? Math.max(0, 1 - e.dead) : 1;
      ctx.globalAlpha = alpha;
      /* its own shadow, cast forward */
      E.blob(e.x, e.y - 10, 40, 'rgba(255,80,60,0.20)', 0.7);
      E.blob(e.x, e.y - 18, 44, 'rgba(200,20,30,0.30)', 0.8);
      A.hero(e.x, e.y, s.t, 100, BODY[e.i], 0);
      /* its eyes, the only red thing left of you */
      ctx.fillStyle = 'rgba(255,60,60,' + (0.7 + 0.3 * Math.sin(s.t * 5)) + ')';
      ctx.beginPath(); ctx.arc(e.x - 2.4, e.y - 15, 1.7, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(e.x + 2.4, e.y - 15, 1.7, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
      /* its health, as notches */
      var bw = 96, bx = E.W / 2 - bw / 2, by = H * 0.175;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      A.rrect(bx, by, bw, 5, 3); ctx.fill();
      for (var n = 0; n < e.max; n++) {
        if (n < e.hp) {
          ctx.fillStyle = COL[e.i];
          ctx.fillRect(bx + 2 + n * (bw - 4) / e.max, by + 1, (bw - 4) / e.max - 2, 3);
        }
      }
      if (e.hurt > 0) {
        ctx.fillStyle = 'rgba(255,230,200,' + (e.hurt * 0.25) + ')';
        ctx.fillRect(0, 0, E.W, H);
      }
      A.text(NAME[e.i], E.W / 2, H * 0.14, 13, COL[e.i], 500);
    }

    /* hazards */
    for (i = 0; i < s.bolts.length; i++) {
      var b = s.bolts[i];
      if (b.kind === 'shadow') {
        A.shadow(b.x, b.y, s.t, i);
      } else if (b.kind === 'brick') {
        if (b.warn > 0) {
          ctx.strokeStyle = 'rgba(255,210,150,' + (0.2 + 0.3 * Math.abs(Math.sin(s.t * 14))) + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(b.x, H - 40, 24, 8, 0, 0, 6.2832); ctx.stroke();
        } else {
          ctx.fillStyle = '#3a2a1e';
          ctx.fillRect(b.x - 11, b.y - 9, 22, 18);
        }
      } else if (b.kind === 'ball') {
        E.blob(b.x, b.y, 16, 'rgba(255,150,70,0.5)', 0.7);
        ctx.fillStyle = '#151a1e';
        ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, 6.2832); ctx.fill();
      } else if (b.kind === 'laser') {
        if (b.t < 0.85) {
          ctx.strokeStyle = 'rgba(255,60,140,' + (0.2 + 0.4 * Math.abs(Math.sin(b.t * 20))) + ')';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath(); ctx.moveTo(0, b.y); ctx.lineTo(E.W, b.y); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          var f = Math.max(0, 1 - (b.t - 0.85) / 0.45);
          ctx.fillStyle = 'rgba(255,200,230,' + (0.8 * f) + ')';
          ctx.fillRect(0, b.y - 10, E.W, 20);
          ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * f) + ')';
          ctx.fillRect(0, b.y - 1.4, E.W, 2.8);
        }
      } else if (b.kind === 'steam') {
        if (b.t < 0.8) {
          ctx.strokeStyle = 'rgba(255,235,210,' + (0.2 + 0.4 * Math.abs(Math.sin(b.t * 18))) + ')';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(b.x, b.y, 22, 0, 6.2832); ctx.stroke();
        } else {
          var g2 = ctx.createLinearGradient(b.x, b.y, b.x, b.y - 130);
          g2.addColorStop(0, 'rgba(240,250,255,0.8)');
          g2.addColorStop(1, 'rgba(240,250,255,0)');
          ctx.fillStyle = g2;
          ctx.fillRect(b.x - 22, b.y - 130, 44, 130);
        }
      }
    }

    /* your bursts */
    for (i = 0; i < s.bursts.length; i++) {
      var bu = s.bursts[i];
      var aa = 1 - bu.t / 0.4;
      ctx.strokeStyle = 'rgba(255,225,170,' + aa + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bu.x, bu.y, 10 + bu.t * 260, 0, 6.2832); ctx.stroke();
    }
    for (i = 0; i < s.parts.length; i++) {
      var pt = s.parts[i];
      ctx.fillStyle = pt.c + (pt.life * 0.9) + ')';
      ctx.fillRect(pt.x - 1.6, pt.y - 1.6, 3.2, 3.2);
    }

    /* you */
    if (!s.dead) A.hero(p.x, p.y, s.t, s.light, 'future', p.moving);
    ctx.restore();

    /* light */
    ctx.globalAlpha = E.clamp(0.28 + (1 - s.light / 100) * 0.5, 0.26, 0.85);
    ctx.drawImage(E.vignette('rgba(4,2,8,0.95)'), 0, 0);
    ctx.globalAlpha = 1;
    if (s.hitFlash > 0) { ctx.fillStyle = 'rgba(200,50,60,' + (s.hitFlash * 0.2) + ')'; ctx.fillRect(0, 0, E.W, H); }
    if (s.flash > 0) { ctx.fillStyle = 'rgba(255,245,225,' + (s.flash * 0.5) + ')'; ctx.fillRect(0, 0, E.W, H); }
    E.meter(s.light, '#ff7a2f', '#ffd98a');
    if (!s.dead && s.wave >= 0 && s.echo) {
      A.text('اضغط في مكان الظل', E.W / 2, H - 74, 12, 'rgba(255,240,214,0.45)', 400);
    }
    /* the title card of the last door */
    if (s.wave < 0) {
      var a3 = Math.min(1, Math.min((2.6 - s.cardT) / 0.7, s.cardT / 0.6));
      ctx.fillStyle = 'rgba(0,0,0,' + (0.55 * a3) + ')';
      ctx.fillRect(0, H * 0.30, E.W, 110);
      A.text('الباب الأخير', E.W / 2, H * 0.345, 15, '#e2b060', 400, 'center', a3);
      A.text('الظلال السبعة', E.W / 2, H * 0.385, 28, '#fff0d6', 700, 'center', a3);
      A.text('سبعُ حياتك، تنتظرك في الداخل', E.W / 2, H * 0.418, 12, '#fff0d6', 400, 'center', a3 * 0.6);
    }
    if (s.done) {
      var da = Math.min(1, s.doneT / 0.8);
      ctx.fillStyle = 'rgba(255,250,240,' + (da * 0.75) + ')';
      ctx.fillRect(0, 0, E.W, H);
    }
    if (s.dead) {
      var dd = E.clamp(1 - s.dead / 1.9, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,' + (dd * 0.9) + ')';
      ctx.fillRect(0, 0, E.W, H);
      A.text('انطفأتَ', E.W / 2, H / 2 - 10, 28, '#ffebcd', 700, 'center', dd);
      A.text('اضغط لتعود', E.W / 2, H / 2 + 32, 13, '#ffebcd', 400, 'center', dd * 0.6);
    }
  };
})();
