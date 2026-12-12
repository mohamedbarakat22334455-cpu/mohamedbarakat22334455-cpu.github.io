/* ETERNAL :: title, the decision, the thousand years, the endings */
(function () {
  var E = window.E, ctx = E.ctx, A = E.art;

  /* ================= title ================= */
  var T = (E.scenes.title = {});
  T.enter = function () {
    this.t = 0;
    this.motes = [];
    for (var i = 0; i < 16; i++) this.motes.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), s: E.rand(0.4, 1), ph: E.rand(0, 6.3) });
    var self = this;
    E.onTap(function () { E.go('era1'); });
    E.onPointerDown(function () { self.down = E.now(); });
    E.onPointerUp(function () {
      if (self.down && E.now() - self.down > 260) E.go('era1');
    });
  };
  T.resize = function () { E.go('title'); };
  T.update = function (dt) { this.t += dt; };
  T.draw = function () {
    var H = E.H, t = this.t;
    E.clear('#08070b');
    // deep stone arch behind the title
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(40,26,14,0.9)'); g.addColorStop(0.55, 'rgba(14,10,8,1)'); g.addColorStop(1, 'rgba(8,6,6,1)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
    ctx.strokeStyle = 'rgba(226,176,96,0.16)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(60, H * 0.62); ctx.lineTo(60, H * 0.3);
    ctx.quadraticCurveTo(E.W / 2, H * 0.06, E.W - 60, H * 0.3); ctx.lineTo(E.W - 60, H * 0.62); ctx.stroke();
    for (var i = 0; i < this.motes.length; i++) {
      var m = this.motes[i];
      var y = (m.y - t * 9 * m.s) % H; if (y < 0) y += H;
      E.blob(m.x, y, 6 * m.s + 3, 'rgba(255,190,90,0.55)', 0.5 * m.s + 0.2);
    }
    // seven souls: six dim, one alight
    var cx = E.W / 2;
    for (var s = 0; s < 7; s++) {
      var x = cx - 96 + s * 32;
      var lit = s === 0;
      var r = lit ? 5.4 + Math.sin(t * 3) * 1.2 : 3.4;
      if (lit) E.blob(x, H * 0.255, 26, 'rgba(255,180,80,0.7)', 0.8);
      ctx.fillStyle = lit ? '#ffd98a' : 'rgba(226,176,96,0.28)';
      ctx.beginPath(); ctx.arc(x, H * 0.255, r, 0, 6.2832); ctx.fill();
    }
    A.text('الخلود', cx, H * 0.40, 56, '#f7e6c4', 700);
    A.text('E T E R N A L', cx, H * 0.465, 12, 'rgba(226,176,96,0.75)', 400);
    A.text('سبعُ أرواح. سبعةُ عصور.', cx, H * 0.545, 15, 'rgba(255,240,214,0.72)', 400);
    A.text('وأنت آخرُ حُرّاسِ البوابة.', cx, H * 0.585, 15, 'rgba(255,240,214,0.72)', 400);

    // start affordance
    var a = 0.55 + 0.45 * Math.sin(t * 2.4);
    E.blob(cx, H * 0.74, 46, 'rgba(255,170,70,0.55)', 0.5 + a * 0.3);
    A.rrect(cx - 78, H * 0.715, 156, 50, 25);
    ctx.fillStyle = 'rgba(255,190,90,' + (0.10 + a * 0.10) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,' + (0.35 + a * 0.35) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
    A.text('ابدأ الرحلة', cx, H * 0.742, 18, '#ffeccd', 600);
    A.text('اسحب إصبعك للحركة', cx, H * 0.855, 12, 'rgba(255,240,214,0.45)', 400);
  };

  /* ================= the decision ================= */
  var D = (E.scenes.decision = {});
  D.enter = function (arg) {
    this.t = 0;
    this.flame = arg.flame === undefined ? 70 : arg.flame;
    this.H0 = E.H;
    this.gateY = E.H * 0.31;
    this.childY = E.H * 0.63;
    this.player = { x: E.W / 2, y: E.H * 0.855 };
    this.hold = { target: null, t: 0 };
    this.pour = null;
    this.branch = null;
    this.rings = [];
    var self = this;
    E.onPointerDown(function (x, y) { self.pick(x, y); });
    E.onPointerMove(function (x, y) { self.move(x, y); });
    E.onPointerUp(function () { self.hold.target = null; });
  };
  D.resize = function () { E.go('decision', { flame: this.flame }); };
  D.targets = function () {
    return {
      gate: { x: E.W / 2, y: this.gateY - 6, r: 54 },
      child: { x: E.W / 2, y: this.childY - 42, r: 58 }
    };
  };
  D.pick = function (x, y) {
    if (this.pour) return;
    var tg = this.targets();
    if (E.dist(x, y, tg.gate.x, tg.gate.y) < tg.gate.r) this.hold = { target: 'gate', t: 0 };
    else if (E.dist(x, y, tg.child.x, tg.child.y) < tg.child.r) this.hold = { target: 'child', t: 0 };
  };
  D.move = function (x, y) {
    if (!this.hold.target || this.pour) return;
    var tg = this.targets()[this.hold.target];
    if (E.dist(x, y, tg.x, tg.y) > tg.r * 1.15) this.hold.target = null;
  };
  D.update = function (dt) {
    this.t += dt;
    if (this.pour) {
      this.pour.t += dt;
      if (this.pour.t > 1.5) E.go('transition', { branch: this.pour.branch });
      return;
    }
    if (this.hold.target) {
      this.hold.t += dt;
      if (Math.random() < 0.5) {
        var tg = this.targets()[this.hold.target];
        this.rings.push({ x: tg.x, y: tg.y, r: 6, life: 0.7 });
      }
      if (this.hold.t >= 1.05) {
        this.pour = { branch: this.hold.target === 'gate' ? 'seal' : 'free', t: 0 };
        this.branch = this.pour.branch;
        this.hold.target = null;
      }
    }
    for (var i = this.rings.length - 1; i >= 0; i--) {
      var r = this.rings[i]; r.r += dt * 70; r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  };
  D.draw = function () {
    var H = E.H, t = this.t, tg = this.targets();
    E.clear('#0a0806');
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b1c11'); g.addColorStop(0.5, '#150e0a'); g.addColorStop(1, '#0a0706');
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
    // floor
    ctx.fillStyle = 'rgba(255,200,140,0.05)';
    ctx.fillRect(0, H * 0.70, E.W, 2);
    for (var i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(255,220,170,' + (Math.random() * 0.03) + ')';
      ctx.fillRect(Math.random() * E.W, H * 0.70 + Math.random() * H * 0.3, 1.4, 1.4);
    }

    // ---- the gate, and the dark it holds back ----
    var glowA = 0.35 + 0.15 * Math.sin(t * 1.6);
    E.blob(tg.gate.x, this.gateY - 10, 150, 'rgba(255,150,60,0.16)', glowA);
    A.gate(tg.gate.x, this.gateY, 1.05, 'intact', t);
    // a shaft of warm light falling from the door onto the floor
    var sg = ctx.createLinearGradient(0, this.gateY + 60, 0, this.childY + 120);
    sg.addColorStop(0, 'rgba(255,190,110,0.10)');
    sg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(tg.gate.x - 46, this.gateY + 60); ctx.lineTo(tg.gate.x + 46, this.gateY + 60);
    ctx.lineTo(tg.gate.x + 96, this.childY + 120); ctx.lineTo(tg.gate.x - 96, this.childY + 120);
    ctx.closePath(); ctx.fill();

    // ---- the child at the foot of the gate ----
    A.child(tg.child.x, this.childY, 2.35, false, t, 1);
    // the cold coming off them, in small breaths
    for (var cb = 0; cb < 5; cb++) {
      var ph = (t * 0.5 + cb * 0.2) % 1;
      E.blob(tg.child.x + Math.sin(cb * 2.1 + t) * 14, this.childY - 60 - ph * 46, 7 * (1 - ph) + 3, 'rgba(170,215,255,0.35)', (1 - ph) * 0.5);
    }

    // ---- interactive affordances (wordless) ----
    function afford(x, y, r, active, prog, col) {
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.lineDashOffset = -t * 18;
      ctx.strokeStyle = col.replace('ALPHA', active ? '0.95' : '0.45');
      ctx.lineWidth = active ? 2.6 : 1.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke();
      ctx.setLineDash([]);
      if (prog > 0) {
        ctx.strokeStyle = col.replace('ALPHA', '1');
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, r - 4, -1.5708, -1.5708 + 6.2832 * prog); ctx.stroke();
      }
      ctx.restore();
    }
    var gp = this.hold.target === 'gate' ? Math.min(1, this.hold.t / 1.05) : 0;
    var cp = this.hold.target === 'child' ? Math.min(1, this.hold.t / 1.05) : 0;
    afford(tg.gate.x, tg.gate.y, tg.gate.r, this.hold.target === 'gate' || this.pour && this.pour.branch === 'seal', gp, 'rgba(255,200,110,ALPHA)');
    afford(tg.child.x, tg.child.y, tg.child.r, this.hold.target === 'child' || this.pour && this.pour.branch === 'free', cp, 'rgba(170,215,255,ALPHA)');

    // rings
    for (var ri = 0; ri < this.rings.length; ri++) {
      var rr = this.rings[ri];
      ctx.strokeStyle = 'rgba(255,215,150,' + rr.life + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rr.x, rr.y, rr.r, 0, 6.2832); ctx.stroke();
    }

    // ---- the guardian, and the flame being poured ----
    A.guardian(this.player.x, this.player.y, t, this.flame, 'pharaoh', 0);
    if (this.pour) {
      var to = this.pour.branch === 'seal' ? tg.gate : tg.child;
      var pr = E.clamp(this.pour.t / 0.7, 0, 1);
      for (var s = 0; s < 14; s++) {
        var f = E.clamp(pr - s * 0.045, 0, 1);
        var x = E.lerp(this.player.x + 10, to.x, f);
        var y = E.lerp(this.player.y - 6, to.y, f) + Math.sin(f * 6 + t * 8 + s) * 10;
        E.blob(x, y, 9 - s * 0.4, this.pour.branch === 'seal' ? 'rgba(255,190,90,0.9)' : 'rgba(190,225,255,0.9)', 0.9);
      }
      E.blob(to.x, to.y, 40 + pr * 60, this.pour.branch === 'seal' ? 'rgba(255,200,110,0.5)' : 'rgba(190,230,255,0.5)', 0.5 * pr);
      ctx.fillStyle = 'rgba(255,245,225,' + (pr * 0.55) + ')';
      ctx.fillRect(0, 0, E.W, H);
    }

    // ---- one short question, nothing else ----
    if (this.t > 1.4 && !this.pour) {
      var a = Math.min(1, (this.t - 1.4) / 0.9) * (0.6 + 0.15 * Math.sin(t * 2));
      A.text('أين تضع اللهب؟', E.W / 2, H * 0.085, 19, 'rgba(255,240,214,' + a + ')', 600);
      if (this.t > 4.2) A.text('اضغط واحتفظ', E.W / 2, H * 0.122, 12, 'rgba(255,240,214,' + (a * 0.5) + ')', 400);
    }
  };

  /* ================= a thousand years ================= */
  var TR = (E.scenes.transition = {});
  TR.enter = function (arg) {
    this.branch = arg.branch;
    this.t = 0; this.done = false;
    var self = this;
    E.onTap(function () { if (self.t > 0.8) E.go('era2', { branch: self.branch }); });
  };
  TR.resize = function () { E.go('transition', { branch: this.branch }); };
  TR.update = function (dt) {
    this.t += dt;
    if (this.t > 5.2 && !this.done) { this.done = true; E.go('era2', { branch: this.branch }); }
  };
  TR.draw = function () {
    var H = E.H, t = this.t;
    var warm = this.branch === 'free';
    E.clear(warm ? '#0a0d07' : '#060d14');
    var a = Math.min(1, t / 0.8);
    // ground turning from sand to the new world
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (warm) { g.addColorStop(0, 'rgba(30,40,22,1)'); g.addColorStop(1, 'rgba(6,9,5,1)'); }
    else { g.addColorStop(0, 'rgba(22,38,56,1)'); g.addColorStop(1, 'rgba(5,10,16,1)'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
    // the soul rising
    var sy = E.lerp(H * 0.82, H * 0.34, E.clamp(t / 4.2, 0, 1));
    E.blob(E.W / 2, sy, 34, warm ? 'rgba(255,190,90,0.85)' : 'rgba(150,210,255,0.8)', 0.9);
    ctx.fillStyle = '#fff8ea';
    ctx.beginPath(); ctx.arc(E.W / 2, sy, 3.2, 0, 6.2832); ctx.fill();
    // rising trail
    for (var i = 1; i < 12; i++) {
      var y = sy + i * 13;
      E.blob(E.W / 2 + Math.sin(t * 3 + i) * 5, y, 8 - i * 0.5, warm ? 'rgba(255,190,90,0.5)' : 'rgba(150,210,255,0.5)', 0.35 - i * 0.02);
    }
    // years ticking
    var years = Math.floor(E.clamp(t / 3.4, 0, 1) * 1000);
    var arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    var str = String(years).split('').map(function (d) { return arabicDigits[+d]; }).join('');
    A.text(str, E.W / 2, H * 0.60, 40, 'rgba(255,240,214,' + (a * 0.9) + ')', 700);
    A.text('سنة', E.W / 2, H * 0.645, 13, 'rgba(255,240,214,' + (a * 0.5) + ')', 400);
    if (t > 3.6) {
      var b = Math.min(1, (t - 3.6) / 0.8);
      A.text('العهد الثاني', E.W / 2, H * 0.72, 16, (warm ? 'rgba(226,176,96,' : 'rgba(150,210,255,') + b + ')', 400);
    }
    // drifting dust / snow
    for (var k = 0; k < 40; k++) {
      var px = (k * 97 + t * 12 * (k % 3 + 1)) % E.W;
      var py = (k * 173 + t * 26) % H;
      ctx.fillStyle = warm ? 'rgba(255,210,140,0.25)' : 'rgba(200,230,255,0.25)';
      ctx.fillRect(px, py, 1.6, 1.6);
    }
  };

  /* ================= endings ================= */
  var EN = (E.scenes.ending = {});
  EN.enter = function (arg) {
    this.branch = arg.branch;
    this.t = 0;
    var self = this;
    E.onTap(function (x, y) {
      if (self.t > 2.6 && y > E.H * 0.80) E.go('title');
    });
  };
  EN.resize = function () { E.go('ending', { branch: this.branch }); };
  EN.update = function (dt) { this.t += dt; };
  EN.draw = function () {
    var H = E.H, t = this.t, frozen = this.branch === 'seal';
    E.clear(frozen ? '#060d14' : '#0a0d07');
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (frozen) { g.addColorStop(0, '#16283c'); g.addColorStop(1, '#050a10'); }
    else { g.addColorStop(0, '#1d2a1c'); g.addColorStop(1, '#070a05'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);

    var cx = E.W / 2, cy = H * 0.40;
    var zoom = E.lerp(1.05, 1.35, E.clamp(t / 6, 0, 1));
    if (frozen) {
      // the sealed gate, and the child kept in the ice
      A.gate(cx, cy, zoom * 1.15, 'sealed', t);
      A.child(cx, cy + 46, 1.25, false, t * 0.12, 0.55);
      ctx.fillStyle = 'rgba(170,220,255,0.22)';
      A.rrect(cx - 66, cy - 62, 132, 208, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(225,248,255,0.5)'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 60, cy - 48); ctx.lineTo(cx - 14, cy + 34);
      ctx.lineTo(cx + 18, cy - 22); ctx.lineTo(cx + 60, cy + 112); ctx.stroke();
      ctx.strokeStyle = 'rgba(225,248,255,0.28)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(cx + 40, cy - 56); ctx.lineTo(cx + 8, cy + 70); ctx.stroke();
      // the guardian's cold light on the ice
      var fl = 0.75 + 0.25 * Math.sin(t * 1.6);
      E.blob(cx, cy + H * 0.20, 90, 'rgba(150,205,255,0.5)', 0.5 * fl);
      A.guardian(cx, cy + H * 0.26, t, 60, 'seal', 0);
    } else {
      // the living hall, the hearth, the child who lived
      A.longhouse(cx, cy + 60, zoom * 1.1, t);
      A.child(cx, cy + 112, 1.3, true, t, 1);
      var fl2 = 0.7 + 0.3 * Math.sin(t * 5);
      E.blob(cx, cy + 60, 110, 'rgba(255,150,60,0.45)', 0.55 * fl2);
      A.guardian(cx, cy + H * 0.26, t, 80, 'free', 0);
      // the freed souls still rising
      for (var i = 0; i < 10; i++) {
        var yy = H * 0.55 - ((t * 26 + i * 61) % (H * 0.45));
        E.blob(30 + ((i * 79) % (E.W - 60)), yy, 10, 'rgba(255,200,110,0.65)', 0.5);
      }
    }

    var a = Math.min(1, Math.max(0, (t - 1.0) / 1.2));
    if (a > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.45 * a) + ')';
      ctx.fillRect(0, H * 0.66, E.W, H * 0.20);
      if (frozen) {
        A.text('حفظتَ البوابة…', cx, H * 0.695, 17, 'rgba(255,240,214,' + a + ')', 600);
        A.text('وبقيَ الطفلُ في الجليد، ينتظرُ يدًا لن تأتي.', cx, H * 0.732, 14, 'rgba(200,225,245,' + (a * 0.9) + ')', 400);
      } else {
        A.text('انكسرت البوابة…', cx, H * 0.695, 17, 'rgba(255,240,214,' + a + ')', 600);
        A.text('وعاشَ الطفل. وبقيَ الضوءُ يجدُ طريقَه إلى بيتٍ دافئ.', cx, H * 0.732, 14, 'rgba(255,225,180,' + (a * 0.9) + ')', 400);
      }
    }
    if (t > 2.6) {
      var b = Math.min(1, (t - 2.6) / 0.8);
      var pulse = 0.55 + 0.45 * Math.sin(t * 2.4);
      A.rrect(cx - 80, H * 0.80, 160, 50, 25);
      ctx.fillStyle = 'rgba(255,190,90,' + (0.08 * b) + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,200,120,' + ((0.25 + pulse * 0.3) * b) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
      A.text('من جديد', cx, H * 0.827, 17, 'rgba(255,236,205,' + b + ')', 600);
    }
    if (t > 1.4 && t < 6.4) {
      var c = Math.min(1, Math.min((t - 1.4) / 1, (6.4 - t) / 1.2));
      A.text(frozen ? 'الطريق الذي اخترتَه' : 'الطريق الذي اخترتَه', cx, H * 0.115, 12, 'rgba(255,240,214,' + (c * 0.35) + ')', 400);
    }
  };

  /* boot */
  E.scenes.title.enter.call(E.scenes.title);
  E.go('title');
  E.start();
})();
