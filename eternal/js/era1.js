/* ETERNAL :: era 1 — the pharaoh's gate */
(function () {
  var E = window.E, ctx = E.ctx, A = E.art;

  var s = (E.scenes.era1 = {});
  s.enter = function () {
    var H = E.H;
    this.worldH = H * 2.4;
    this.bg = A.pharaohBG(this.worldH);
    this.p = { x: E.W / 2, y: this.worldH - 96, vx: 0, vy: 0, moving: 0 };
    this.flame = 100;
    this.cam = this.worldH - H;
    this.shake = 0;
    this.t = 0;
    this.dead = 0;
    this.gate = { x: E.W / 2, y: 118 };
    this.parts = [];
    this.burst = 0;
    this.motes = [];
    for (var i = 0; i < 17; i++) {
      this.motes.push({
        x: E.rand(38, E.W - 38),
        y: E.rand(230, this.worldH - 140),
        a: 1, ph: E.rand(0, 6.28)
      });
    }
    this.shadows = [];
    this.spawnT = 0;
    this.dust = [];
    for (var d = 0; d < 34; d++) this.dust.push({ x: E.rand(0, E.W), y: E.rand(0, H), s: E.rand(0.3, 1), v: E.rand(4, 14) });
    this.vign = document.createElement('canvas');
    this.vign.width = Math.ceil(E.W); this.vign.height = Math.ceil(H);
    var g = this.vign.getContext('2d');
    var grd = g.createRadialGradient(E.W / 2, H * 0.45, H * 0.18, E.W / 2, H * 0.5, H * 0.72);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(0,0,0,0.95)');
    g.fillStyle = grd; g.fillRect(0, 0, E.W, H);

    var self = this;
    E.onPointerDown(function () { if (self.dead) E.go('era1'); });
  };
  s.resize = function () { E.go('era1'); };

  s.spawnShadow = function () {
    var p = this.p, ang = E.rand(-2.6, -0.5), r = E.rand(250, 400);
    var x = E.clamp(p.x + Math.cos(ang) * r, 34, E.W - 34);
    var y = E.clamp(p.y + Math.sin(ang) * r, 90, this.worldH - 20);
    if (Math.random() < 0.25) { // sometimes from behind, so you cannot simply run
      var a2 = E.rand(0.4, 2.7);
      x = E.clamp(p.x + Math.cos(a2) * r, 34, E.W - 34);
      y = E.clamp(p.y + Math.abs(Math.sin(a2)) * r, 90, this.worldH - 20);
    }
    this.shadows.push({ x: x, y: y, seed: E.rand(0, 6.28), vx: 0, vy: 0, cool: 0 });
  };

  s.update = function (dt) {
    var p = this.p, I = E.input;
    this.t += dt;
    if (this.dead) {
      this.dead -= dt;
      if (this.dead <= 0) E.go('era1');
      return;
    }
    // ---- movement (floating stick) ----
    var spd = 172;
    var tx = I.down ? I.dx / 52 : 0, ty = I.down ? I.dy / 52 : 0;
    var m = Math.sqrt(tx * tx + ty * ty);
    if (m > 1) { tx /= m; ty /= m; m = 1; }
    p.vx = E.lerp(p.vx, tx * spd, 1 - Math.pow(0.0008, dt));
    p.vy = E.lerp(p.vy, ty * spd, 1 - Math.pow(0.0008, dt));
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.moving = E.lerp(p.moving, Math.min(1, Math.sqrt(p.vx * p.vx + p.vy * p.vy) / 90), dt * 6);
    p.x = E.clamp(p.x, 26, E.W - 26);
    p.y = E.clamp(p.y, 150, this.worldH - 26);

    // ---- camera ----
    var target = E.clamp(p.y - E.H * 0.62, 0, this.worldH - E.H);
    this.cam = E.lerp(this.cam, target, 1 - Math.pow(0.002, dt));

    // ---- flame ----
    this.flame -= dt * 0.95;
    this.burst = Math.max(0, this.burst - dt * 2);
    if (this.flame <= 0) {
      this.flame = 0;
      this.dead = 1.7;
      return;
    }

    // ---- progress drives pressure ----
    var prog = E.clamp(1 - (p.y - 150) / (this.worldH - 246), 0, 1);

    // ---- shadows ----
    this.spawnT -= dt;
    var want = 2 + Math.floor(prog * 4);
    if (this.shadows.length < want && this.spawnT <= 0) { this.spawnShadow(); this.spawnT = 0.9; }
    for (var i = 0; i < this.shadows.length; i++) {
      var sh = this.shadows[i];
      sh.cool = Math.max(0, sh.cool - dt);
      var dx = p.x - sh.x, dy = p.y - sh.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var sp = (58 + prog * 52) * (sh.cool > 0 ? 0.2 : 1);
      sh.vx = E.lerp(sh.vx, (dx / d) * sp, dt * 2.2);
      sh.vy = E.lerp(sh.vy, (dy / d) * sp, dt * 2.2);
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      // keep them from stacking into one blob
      for (var j = 0; j < i; j++) {
        var o = this.shadows[j];
        var ox = sh.x - o.x, oy = sh.y - o.y, od = Math.sqrt(ox * ox + oy * oy);
        if (od < 46 && od > 0.1) { sh.x += (ox / od) * 22 * dt; sh.y += (oy / od) * 22 * dt; }
      }
      if (sh.cool <= 0 && E.dist(sh.x, sh.y, p.x, p.y) < 25) {
        this.flame = Math.max(0, this.flame - 15);
        sh.cool = 1.6; this.shake = 9;
        sh.x -= (dx / d) * 46; sh.y -= (dy / d) * 46;
        for (var k = 0; k < 10; k++) this.parts.push({ x: p.x, y: p.y, vx: E.rand(-70, 70), vy: E.rand(-70, 70), life: 0.6, c: 'rgba(150,90,200,' });
      }
      if (E.dist(sh.x, sh.y, p.x, p.y) > 900) { this.shadows.splice(i, 1); i--; }
    }

    // ---- motes ----
    for (var mi = 0; mi < this.motes.length; mi++) {
      var mo = this.motes[mi];
      if (mo.a <= 0) continue;
      if (E.dist(mo.x, mo.y, p.x, p.y) < 27) {
        mo.a = 0; this.flame = Math.min(100, this.flame + 17); this.burst = 1;
        for (var q = 0; q < 14; q++) this.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-90, 90), vy: E.rand(-90, 90), life: 0.7, c: 'rgba(255,200,110,' });
      }
    }

    // ---- particles ----
    for (var pi = this.parts.length - 1; pi >= 0; pi--) {
      var pt = this.parts[pi];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vx *= 0.94; pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) this.parts.splice(pi, 1);
    }
    if (this.parts.length > 160) this.parts.splice(0, this.parts.length - 160);
    this.shake = Math.max(0, this.shake - dt * 26);

    // ---- arrival ----
    if (p.y <= 190) E.go('decision', { flame: this.flame });
  };

  s.draw = function () {
    var H = E.H, p = this.p, cam = this.cam;
    E.clear('#07060a');
    ctx.save();
    var sx = this.shake ? E.rand(-this.shake, this.shake) * 0.35 : 0;
    ctx.translate(sx, -cam);
    ctx.drawImage(this.bg, 0, 0, E.W, this.worldH);

    // wall torches (only the ones in view)
    for (var ty = 180; ty < this.worldH; ty += 300) {
      if (ty > cam - 80 && ty < cam + E.H + 80) {
        A.torch(50, ty, this.t, true);
        A.torch(E.W - 50, ty + 150, this.t, true);
      }
    }
    // gate at the far end
    A.gate(this.gate.x, this.gate.y, 1, 'intact', this.t);

    // motes
    for (var i = 0; i < this.motes.length; i++) {
      var mo = this.motes[i];
      if (mo.a <= 0) continue;
      A.mote(mo.x, mo.y, this.t + mo.ph, 'rgba(255,190,80,0.9)');
    }
    // shadows
    for (var si = 0; si < this.shadows.length; si++) {
      var sh = this.shadows[si];
      A.shadow(sh.x, sh.y, this.t, sh.seed);
    }
    // particles
    for (var pi = 0; pi < this.parts.length; pi++) {
      var pt = this.parts[pi];
      ctx.fillStyle = pt.c + (pt.life * 0.9) + ')';
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }
    // player
    if (!this.dead) A.guardian(p.x, p.y, this.t, this.flame, 'pharaoh', p.moving);
    ctx.restore();

    // drifting dust in the air (screen space)
    for (var di = 0; di < this.dust.length; di++) {
      var du = this.dust[di];
      du.y -= du.v * 0.016 * 6; if (du.y < -6) { du.y = H + 6; du.x = E.rand(0, E.W); }
      ctx.fillStyle = 'rgba(255,215,160,' + (0.10 + du.s * 0.10) + ')';
      ctx.fillRect(du.x, du.y, 1.4, 1.4);
    }

    // ---- screen-space: darkness closes in as the flame dies ----
    var dark = 0.24 + (1 - this.flame / 100) * 0.55;
    ctx.globalAlpha = E.clamp(dark, 0.22, 0.86);
    ctx.drawImage(this.vign, 0, 0);
    ctx.globalAlpha = 1;

    // flame meter (bottom, above safe area)
    var bw = 150, bx = E.W / 2 - bw / 2, by = H - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    A.rrect(bx, by, bw, 7, 4); ctx.fill();
    var fw = (bw - 2) * (this.flame / 100);
    var grd = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grd.addColorStop(0, '#ff7a2f'); grd.addColorStop(1, '#ffd98a');
    ctx.fillStyle = grd;
    A.rrect(bx + 1, by + 1, Math.max(2, fw), 5, 3); ctx.fill();
    E.blob(bx + bw - 4, by + 3, 12 + this.burst * 12, 'rgba(255,180,80,0.8)', 0.7 + this.burst * 0.3);

    // era card on arrival
    if (this.t < 3.6) {
      var a = Math.min(1, Math.min(this.t / 0.7, (3.6 - this.t) / 0.9));
      var cg = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.34 + 84);
      cg.addColorStop(0, 'rgba(0,0,0,0)');
      cg.addColorStop(0.5, 'rgba(0,0,0,' + (0.5 * a) + ')');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, H * 0.34, E.W, 84);
      A.text('العهد الأول', E.W / 2, H * 0.34 + 30, 15, 'rgba(226,176,96,' + a + ')', 400);
      A.text('مصر', E.W / 2, H * 0.34 + 60, 30, 'rgba(255,240,214,' + a + ')', 700);
    }
    if (this.t < 6.5) {
      var a2 = Math.min(1, Math.min((this.t - 0.4) / 0.8, (6.5 - this.t) / 1.2));
      if (a2 > 0) A.text('اسحب إصبعك للحركة', E.W / 2, H - 74, 13, 'rgba(255,240,214,' + (a2 * 0.75) + ')', 400);
    }
    if (this.dead) {
      var da = E.clamp(1 - this.dead / 1.7, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,' + (da * 0.9) + ')';
      ctx.fillRect(0, 0, E.W, H);
      A.text('انطفأ اللهب', E.W / 2, H / 2, 26, 'rgba(255,235,205,' + da + ')', 700);
    }
  };

  E.debug = E.debug || {};
})();
