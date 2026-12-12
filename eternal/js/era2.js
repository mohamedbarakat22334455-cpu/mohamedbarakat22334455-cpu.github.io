/* ETERNAL :: era 2 — the north, one thousand years later */
(function () {
  var E = window.E, ctx = E.ctx, A = E.art;
  var s = (E.scenes.era2 = {});

  s.enter = function (arg) {
    var H = E.H;
    this.branch = arg.branch === 'free' ? 'free' : 'seal';
    var frozen = this.branch === 'seal';
    this.worldH = H * 2.4;
    this.bg = A.vikingBG(this.worldH, this.branch);
    this.p = { x: 250, y: this.worldH - 96, vx: 0, vy: 0, moving: 0 };
    this.light = 100;
    this.cam = this.worldH - H;
    this.t = 0; this.shake = 0; this.dead = 0; this.hitFlash = 0;
    this.goal = { x: 246, y: 150 };
    this.parts = [];
    this.flash = 0;

    // --- branch-specific state ---
    this.ice = [];        // falling icicles (seal)
    this.iceT = 1.2;
    this.gust = { t: 3, dir: 1, str: 0 };
    this.snow = [];
    for (var i = 0; i < 70; i++) this.snow.push({ x: E.rand(0, E.W), y: E.rand(0, H), s: E.rand(0.6, 1.8) });
    this.foes = [];       // draugr (free)
    this.souls = [];      // freed souls = pickups (free)
    this.pulse = { cd: 0, r: 0, active: 0 };
    if (this.branch === 'free') {
      for (var f = 0; f < 4; f++) {
        this.foes.push({ x: E.rand(170, E.W - 60), y: this.worldH - 420 - f * 210, seed: E.rand(0, 6.3), stun: 0, cool: 0, vx: 0, vy: 0 });
      }
      for (var m = 0; m < 7; m++) {
        this.souls.push({ x: E.rand(160, E.W - 40), y: E.rand(300, this.worldH - 200), a: 1, ph: E.rand(0, 6.3) });
      }
    }
    this.trees = [];
    for (var tr = 0; tr < 9; tr++) {
      this.trees.push({ x: (tr % 2 ? E.W - 52 - (tr % 3) * 9 : 44 + (tr % 3) * 9), y: 210 + tr * ((this.worldH - 300) / 9), s: 0.9 + (tr % 4) * 0.12 });
    }
    this.vign = document.createElement('canvas');
    this.vign.width = Math.ceil(E.W); this.vign.height = Math.ceil(H);
    var g = this.vign.getContext('2d');
    var grd = g.createRadialGradient(E.W / 2, H * 0.45, H * 0.2, E.W / 2, H * 0.5, H * 0.75);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, frozen ? 'rgba(2,10,20,0.92)' : 'rgba(4,8,2,0.92)');
    g.fillStyle = grd; g.fillRect(0, 0, E.W, H);

    var self = this;
    E.onTap(function (x, y) { self.onTap(x, y); });
    E.onPointerDown(function () { if (self.dead) E.go('era2', { branch: self.branch }); });
  };
  s.resize = function () { E.go('era2', { branch: this.branch }); };

  s.onTap = function () {
    if (this.branch !== 'free' || this.pulse.cd > 0) return;
    this.pulse.cd = 3.2; this.pulse.r = 0; this.pulse.active = 0.55; this.flash = 1;
    var p = this.p;
    for (var i = 0; i < this.foes.length; i++) {
      var f = this.foes[i], d = E.dist(f.x, f.y, p.x, p.y);
      if (d < 140) {
        var k = 1 / (d || 1);
        f.x += (f.x - p.x) * k * 70; f.y += (f.y - p.y) * k * 70;
        f.stun = 1.4;
      }
    }
  };

  s.update = function (dt) {
    var p = this.p, I = E.input;
    this.t += dt;
    if (this.dead) { this.dead -= dt; if (this.dead <= 0) E.go('era2', { branch: this.branch }); return; }

    var frozen = this.branch === 'seal';
    var spd = 176;
    var tx = I.down ? I.dx / 52 : 0, ty = I.down ? I.dy / 52 : 0;
    var m = Math.sqrt(tx * tx + ty * ty);
    if (m > 1) { tx /= m; ty /= m; m = 1; }

    // wind gusts shove the guardian sideways (seal branch)
    if (frozen) {
      this.gust.t -= dt;
      if (this.gust.t <= 0) {
        this.gust.t = E.rand(3.4, 5.4);
        this.gust.dir = Math.random() < 0.5 ? -1 : 1;
        this.gust.str = E.rand(60, 96);
        this.gust.blow = 1.5;
      }
      this.gust.blow = Math.max(0, (this.gust.blow || 0) - dt);
      var push = (this.gust.blow > 0 ? this.gust.dir * this.gust.str : 0);
      p.vx = E.lerp(p.vx, tx * spd + push, 1 - Math.pow(0.0008, dt));
    } else {
      p.vx = E.lerp(p.vx, tx * spd, 1 - Math.pow(0.0008, dt));
    }
    p.vy = E.lerp(p.vy, ty * spd, 1 - Math.pow(0.0008, dt));
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.moving = E.lerp(p.moving, Math.min(1, Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 90), dt * 6);
    p.x = E.clamp(p.x, 144, E.W - 24);
    p.y = E.clamp(p.y, 190, this.worldH - 26);

    var target = E.clamp(p.y - E.H * 0.62, 0, this.worldH - E.H);
    this.cam = E.lerp(this.cam, target, 1 - Math.pow(0.002, dt));

    this.light -= dt * (frozen ? 0.95 : 0.8);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.pulse.cd = Math.max(0, this.pulse.cd - dt);
    if (this.pulse.active > 0) { this.pulse.active -= dt; this.pulse.r += dt * 420; }
    if (this.light <= 0) { this.light = 0; this.dead = 1.7; return; }

    var prog = E.clamp(1 - (p.y - 190) / (this.worldH - 286), 0, 1);

    if (frozen) {
      // falling ice
      this.iceT -= dt;
      if (this.iceT <= 0) {
        this.iceT = Math.max(0.40, 1.25 - prog * 0.7);
        var ix = E.clamp(p.x + E.rand(-96, 96), 140, E.W - 26);
        this.ice.push({ x: ix, y: this.cam - 46, warn: 0.55, vy: 0, h: E.rand(30, 52), w: E.rand(5, 9), done: 0, ground: p.y + 10 });
      }
      for (var i = this.ice.length - 1; i >= 0; i--) {
        var ic = this.ice[i];
        if (ic.warn > 0) { ic.warn -= dt; ic.ground = p.y + 10; ic.y = this.cam - 46; continue; }
        ic.vy = Math.min(760, ic.vy + 2400 * dt);
        ic.y += ic.vy * dt;
        if (!ic.done && Math.abs(ic.x - p.x) < 20 && Math.abs(ic.y - p.y) < 26) {
          ic.done = 1; this.light = Math.max(0, this.light - 16); this.shake = 10; this.hitFlash = 1;
        }
        if (ic.y > ic.ground + 26 || ic.done) this.ice.splice(i, 1);
      }
      // snow drift
      for (var sn = 0; sn < this.snow.length; sn++) {
        var f = this.snow[sn];
        f.y += (28 + f.s * 26) * dt;
        f.x += (this.gust.blow > 0 ? this.gust.dir * 190 * f.s : 12) * dt;
        if (f.y > E.H) { f.y = -6; f.x = E.rand(0, E.W); }
        if (f.x < -10) f.x = E.W + 8; if (f.x > E.W + 10) f.x = -8;
      }
    } else {
      // draugr hunt
      for (var fi = 0; fi < this.foes.length; fi++) {
        var fo = this.foes[fi];
        fo.cool = Math.max(0, fo.cool - dt);
        if (fo.stun > 0) { fo.stun -= dt; continue; }
        var dx = p.x - fo.x, dy = p.y - fo.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var fsp = 54 + prog * 30;
        fo.vx = E.lerp(fo.vx, (dx / d) * fsp, dt * 1.6);
        fo.vy = E.lerp(fo.vy, (dy / d) * fsp, dt * 1.6);
        fo.x += fo.vx * dt; fo.y += fo.vy * dt;
        if (fo.cool <= 0 && d < 24) {
          this.light = Math.max(0, this.light - 15); fo.cool = 1.5; this.shake = 9; this.hitFlash = 1;
          fo.x -= (dx / d) * 40; fo.y -= (dy / d) * 40;
        }
        // respawn behind the player if left far behind
        if (fo.y > p.y + E.H * 0.9) { fo.y = p.y - E.H * 0.75; fo.x = E.rand(160, E.W - 40); }
      }
      // the freed souls drift toward the guardian and give light back
      for (var si = 0; si < this.souls.length; si++) {
        var so = this.souls[si];
        if (so.a <= 0) continue;
        if (E.dist(so.x, so.y, p.x, p.y) < 28) {
          so.a = 0; this.light = Math.min(100, this.light + 16); this.flash = 1;
          for (var q = 0; q < 12; q++) this.parts.push({ x: so.x, y: so.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.6 });
        }
      }
    }

    for (var pi = this.parts.length - 1; pi >= 0; pi--) {
      var pt = this.parts[pi];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
      if (pt.life <= 0) this.parts.splice(pi, 1);
    }
    if (this.parts.length > 120) this.parts.splice(0, this.parts.length - 120);
    this.shake = Math.max(0, this.shake - dt * 26);

    if (p.y <= 196) E.go('ending', { branch: this.branch });
  };

  s.draw = function () {
    var H = E.H, p = this.p, cam = this.cam, frozen = this.branch === 'seal';
    E.clear(frozen ? '#08111b' : '#0c0e09');
    ctx.save();
    ctx.translate(this.shake ? E.rand(-this.shake, this.shake) * 0.35 : 0, -cam);
    ctx.drawImage(this.bg, 0, 0, E.W, this.worldH);
    if (frozen && cam < 620) {
      E.blob(E.W * 0.72, 150, 70, 'rgba(210,235,255,0.30)', 0.8);
      ctx.fillStyle = 'rgba(232,245,255,0.85)';
      ctx.beginPath(); ctx.arc(E.W * 0.72, 150, 26, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(160,195,225,0.35)';
      ctx.beginPath(); ctx.arc(E.W * 0.72 - 7, 144, 6, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(E.W * 0.72 + 8, 158, 4.5, 0, 6.2832); ctx.fill();
    }

    // ---- the goal: what your choice left behind ----
    if (frozen) {
      A.gate(this.goal.x, this.goal.y + 40, 1.0, 'sealed', this.t);
      // the child, kept in the ice of the door
      A.child(this.goal.x, this.goal.y + 82, 1.0, false, this.t * 0.2, 0.62);
      ctx.fillStyle = 'rgba(170,220,255,0.22)';
      A.rrect(this.goal.x - 54, this.goal.y - 48, 108, 178, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(225,248,255,0.5)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(this.goal.x - 50, this.goal.y - 36); ctx.lineTo(this.goal.x - 12, this.goal.y + 30);
      ctx.lineTo(this.goal.x + 16, this.goal.y - 18); ctx.lineTo(this.goal.x + 50, this.goal.y + 96);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(225,248,255,0.28)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(this.goal.x + 30, this.goal.y - 44); ctx.lineTo(this.goal.x + 6, this.goal.y + 60);
      ctx.stroke();
    } else {
      // aurora of freed souls over the living hall
      if (cam < 520) {
        for (var b = 0; b < 2; b++) {
          ctx.beginPath();
          for (var x = 0; x <= E.W; x += 12) {
            var yy = 60 + b * 34 + Math.sin(x * 0.02 + this.t * 0.6 + b) * 16;
            if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
          }
          ctx.strokeStyle = b ? 'rgba(255,190,90,0.22)' : 'rgba(120,255,180,0.16)';
          ctx.lineWidth = 16; ctx.stroke();
        }
      }
      A.longhouse(this.goal.x, this.goal.y + 52, 1.05, this.t);
      A.child(this.goal.x, this.goal.y + 96, 1.05, true, this.t, 1);
    }

    // souls (free) drift in the world
    if (!frozen) {
      for (var si = 0; si < this.souls.length; si++) {
        var so = this.souls[si];
        if (so.a <= 0) continue;
        var fy = so.y + Math.sin(this.t * 1.4 + so.ph) * 6;
        A.mote(so.x, fy, this.t + so.ph, 'rgba(255,205,120,0.85)');
      }
    }

    // hazards
    if (frozen) {
      for (var i = 0; i < this.ice.length; i++) {
        var ic = this.ice[i];
        if (ic.warn > 0) {
          var wa = 0.10 + 0.22 * Math.abs(Math.sin(this.t * 14));
          ctx.strokeStyle = 'rgba(180,230,255,' + wa + ')'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(ic.x, this.cam - 40); ctx.lineTo(ic.x, ic.ground); ctx.stroke();
          ctx.strokeStyle = 'rgba(210,240,255,' + (wa * 2.2) + ')'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(ic.x, ic.ground, 18, 6, 0, 0, 6.2832); ctx.stroke();
        } else A.icicle(ic.x, ic.y, ic.h, ic.w);
      }
    } else {
      for (var fi = 0; fi < this.foes.length; fi++) {
        var fo = this.foes[fi];
        A.draugr(fo.x, fo.y, this.t, fo.seed, fo.stun > 0);
      }
    }

    for (var pi = 0; pi < this.parts.length; pi++) {
      var pt = this.parts[pi];
      ctx.fillStyle = 'rgba(255,220,150,' + (pt.life * 0.9) + ')';
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }
    if (!this.dead) A.guardian(p.x, p.y, this.t, this.light, this.branch, p.moving);
    if (this.pulse.active > 0) {
      ctx.strokeStyle = 'rgba(255,225,150,' + (this.pulse.active * 1.6) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, this.pulse.r, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();

    // snow (seal) drawn in screen space so it always fills the view
    if (frozen) {
      for (var s2 = 0; s2 < this.snow.length; s2++) {
        var fl = this.snow[s2];
        ctx.fillStyle = 'rgba(232,246,255,' + (0.30 + fl.s * 0.30) + ')';
        ctx.fillRect(fl.x, fl.y, 2.2 * fl.s, 2.2 * fl.s);
      }
    }

    ctx.globalAlpha = E.clamp(0.30 + (1 - this.light / 100) * 0.45, 0.28, 0.88);
    ctx.drawImage(this.vign, 0, 0);
    ctx.globalAlpha = 1;
    if (this.hitFlash > 0) {
      ctx.fillStyle = frozen ? 'rgba(150,210,255,' + (this.hitFlash * 0.20) + ')' : 'rgba(180,60,40,' + (this.hitFlash * 0.22) + ')';
      ctx.fillRect(0, 0, E.W, H);
    }

    // meter
    var bw = 150, bx = E.W / 2 - bw / 2, by = H - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    A.rrect(bx, by, bw, 7, 4); ctx.fill();
    var fw = Math.max(2, (bw - 2) * (this.light / 100));
    var grd = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (frozen) { grd.addColorStop(0, '#6fa8d8'); grd.addColorStop(1, '#dff2ff'); }
    else { grd.addColorStop(0, '#ff7a2f'); grd.addColorStop(1, '#ffd98a'); }
    ctx.fillStyle = grd;
    A.rrect(bx + 1, by + 1, fw, 5, 3); ctx.fill();

    // pulse rune (free branch only)
    if (!frozen) {
      var cx = E.W - 42, cy = H - 96;
      var ready = this.pulse.cd <= 0;
      ctx.strokeStyle = ready ? 'rgba(255,220,150,0.9)' : 'rgba(255,220,150,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 6.2832); ctx.stroke();
      if (!ready) {
        ctx.strokeStyle = 'rgba(255,220,150,0.7)';
        ctx.beginPath(); ctx.arc(cx, cy, 20, -1.5708, -1.5708 + 6.2832 * (1 - this.pulse.cd / 3.2)); ctx.stroke();
      }
      E.blob(cx, cy, ready ? 22 : 12, 'rgba(255,200,110,0.8)', ready ? 0.9 : 0.4);
    }

    if (this.t < 3.6) {
      var a = Math.min(1, Math.min(this.t / 0.7, (3.6 - this.t) / 0.9));
      var cg2 = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.34 + 84);
      cg2.addColorStop(0, 'rgba(0,0,0,0)');
      cg2.addColorStop(0.5, 'rgba(0,0,0,' + (0.55 * a) + ')');
      cg2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg2;
      ctx.fillRect(0, H * 0.34, E.W, 84);
      A.text('العهد الثاني', E.W / 2, H * 0.34 + 30, 15, (frozen ? 'rgba(150,210,255,' : 'rgba(226,176,96,') + a + ')', 400);
      A.text('الشمال', E.W / 2, H * 0.34 + 60, 30, 'rgba(255,240,214,' + a + ')', 700);
    }
    if (this.t > 1 && this.t < 6.2 && !frozen) {
      var a3 = Math.min(1, Math.min((this.t - 1) / 0.8, (6.2 - this.t) / 1.2));
      if (a3 > 0) A.text('اضغط لتُشعل الروح', E.W / 2, H - 74, 13, 'rgba(255,240,214,' + (a3 * 0.7) + ')', 400);
    }
    if (this.dead) {
      var da = E.clamp(1 - this.dead / 1.7, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,' + (da * 0.9) + ')';
      ctx.fillRect(0, 0, E.W, H);
      A.text(frozen ? 'انطفأ الدفء' : 'انطفأت الروح', E.W / 2, H / 2, 26, 'rgba(255,235,205,' + da + ')', 700);
    }
  };
})();
