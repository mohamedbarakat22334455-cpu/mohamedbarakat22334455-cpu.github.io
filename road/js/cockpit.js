/* ============================================================
   cockpit.js — الكابينة: إنت قاعد جوه العربية.
   الإطار الثابت (سقف، قوايم، تابلوه، بيوت العدادات) بيترسم مرة
   واحدة ويتخزن، وكل إطار بنحرك بس اللي بيتحرك: العجلة، الإبر،
   المساحات، المراية، والأرقام.
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var clamp = AD.util.clamp;

  var C = {
    W: 360, H: 640, dpr: 1,
    glass: { x: 0, y: 0, w: 0, h: 0, r: 0 },
    dashY: 0,
    frame: null,
    frameKey: '',
    paintedKey: '',
    textCache: new Map(),
    wheel: { cx: 0, cy: 0, rx: 0, ry: 0 },
    dial: { cx: 0, cy: 0, r: 0 },
    fuel: { x: 0, y: 0, w: 0, h: 0 },
    radio: { x: 0, y: 0, w: 0, h: 0 },
    wiper: { x: 0, y: 0, len: 0 },

    layout: function (W, H, dpr) {
      this.W = W; this.H = H; this.dpr = dpr || 1;
      this.dashY = H * 0.655;
      this.glass = { x: -W * 0.05, y: H * 0.101, w: W * 1.10, h: H * 0.544, r: W * 0.018 };
      this.wheel = { cx: W * 0.5, cy: H * 0.905, rx: W * 0.19, ry: W * 0.10 };
      this.dial = { cx: W * 0.5, cy: H * 0.795, r: Math.min(W * 0.112, H * 0.060) };
      this.fuel = { x: W * 0.062, y: H * 0.735, w: W * 0.045, h: H * 0.115 };
      this.radio = { x: W * 0.30, y: this.dashY + H * 0.012, w: W * 0.66, h: H * 0.046 };
      this.wiper = { x: W * 0.08, y: H * 0.655, len: W * 0.78 };
      var nb = document.getElementById('btn-nitro');
      if (nb) nb.style.bottom = Math.round(H - this.wheel.cy - 26) + 'px';
      this.frameKey = '';
      this.paintedKey = '';
      this.reflectGrad = null;
      this.hoodGrad = null;
      this.sunGrad = null;
      this.fuelGrad = null;
      this.textCache.clear();
    },

    glassPath: function (ctx) {
      var g = this.glass;
      var topIn = g.w * 0.0655, botIn = g.w * 0.0955, r = g.r;
      var x1 = g.x + topIn, x2 = g.x + g.w - topIn;
      var x4 = g.x + botIn, x3 = g.x + g.w - botIn;
      var y1 = g.y, y2 = g.y + g.h;
      ctx.beginPath();
      ctx.moveTo(x1 + r, y1);
      ctx.lineTo(x2 - r, y1);
      ctx.quadraticCurveTo(x2, y1, x2, y1 + r);
      ctx.lineTo(x3, y2);
      ctx.lineTo(x4, y2);
      ctx.lineTo(x1, y1 + r);
      ctx.quadraticCurveTo(x1, y1, x1 + r, y1);
      ctx.closePath();
    },
    clipWorld: function (ctx) {
      ctx.save();
      this.glassPath(ctx);
      ctx.clip();
    },
    endWorld: function (ctx) { ctx.restore(); },

    ensureFrame: function (ctx, car, city) {
      var key = this.W + 'x' + this.H + '|' + this.dpr + '|' + car.id + '|' + (city ? city.id : '');
      if (this.paintedKey === key) return;
      var frame = this.bakeFrame(car, city);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(frame, 0, 0);
      ctx.restore();
      this.paintedKey = key;
    },

    /* ---------- الإطار الثابت ---------- */
    bakeFrame: function (car, city) {
      var W = this.W, H = this.H, d = this.dpr;
      var key = W + 'x' + H + '|' + car.id + '|' + (city ? city.id : '');
      if (this.frame && this.frameKey === key) return this.frame;
      var cv = document.createElement('canvas');
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      var c = cv.getContext('2d');
      c.scale(d, d);
      var g = this.glass;

      /* الكابينة كلها */
      var bg = c.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0b0d12');
      bg.addColorStop(0.5, '#14171e');
      bg.addColorStop(1, '#0a0c11');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      /* فتحة الزجاج */
      c.save();
      c.globalCompositeOperation = 'destination-out';
      this.glassPath(c);
      c.fill();
      c.restore();


      /* السقف + الشمسية */
      var rg = c.createLinearGradient(0, 0, 0, g.y + 8);
      rg.addColorStop(0, '#0a0d12');
      rg.addColorStop(0.55, '#1b212a');
      rg.addColorStop(1, '#333b49');
      c.fillStyle = rg;
      c.fillRect(0, 0, W, g.y + 6);

      /* القوايم (A-pillars) — عريضة ومايلة زي العربية الحقيقية */
      /* الزجاج بقى من حرف لحرف، فالقايم بقى وتد في الركن بس:
         عريض عند التابلوه وبيرقّ لفوق — مش إطار حوالين الزجاج */
      var plT = W * 0.022, plB = W * 0.055;
      var prT = W - W * 0.022, prB = W - W * 0.055;
      var pgy = g.y, pgb = g.y + g.h;
      var pg = c.createLinearGradient(0, pgy, 0, pgb);
      pg.addColorStop(0, '#20262f');
      pg.addColorStop(0.55, '#191e27');
      pg.addColorStop(1, '#11151b');
      c.fillStyle = pg;
      c.beginPath();
      c.moveTo(0, pgy - 8); c.lineTo(plT, pgy - 8); c.lineTo(plB, pgb + 6); c.lineTo(0, pgb + 18);
      c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(W, pgy - 8); c.lineTo(prT, pgy - 8); c.lineTo(prB, pgb + 6); c.lineTo(W, pgb + 18);
      c.closePath(); c.fill();
      /* حواف القوايم */
      c.lineWidth = 2.4; c.strokeStyle = 'rgba(212,232,255,.24)';
      c.beginPath(); c.moveTo(plT - 2, pgy); c.lineTo(plB - 2, pgb); c.stroke();
      c.beginPath(); c.moveTo(prT + 2, pgy); c.lineTo(prB + 2, pgb); c.stroke();
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,.62)';
      c.beginPath(); c.moveTo(plT - 6, pgy); c.lineTo(plB - 6, pgb); c.stroke();
      c.beginPath(); c.moveTo(prT + 6, pgy); c.lineTo(prB + 6, pgb); c.stroke();

      /* التابلوه */
      var dy = this.dashY;
      var dg = c.createLinearGradient(0, dy - 10, 0, H);
      dg.addColorStop(0, '#242a34');
      dg.addColorStop(0.16, '#1b202a');
      dg.addColorStop(1, '#0d1015');
      c.fillStyle = dg;
      c.beginPath();
      c.moveTo(0, H);
      c.lineTo(0, dy + H * 0.030);
      c.quadraticCurveTo(W * 0.28, dy - H * 0.010, W * 0.52, dy - H * 0.004);
      c.quadraticCurveTo(W * 0.80, dy + H * 0.002, W, dy + H * 0.026);
      c.lineTo(W, H);
      c.closePath(); c.fill();
      /* حرف التابلوه */
      c.strokeStyle = 'rgba(205,228,255,.22)'; c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, dy + H * 0.030);
      c.quadraticCurveTo(W * 0.28, dy - H * 0.010, W * 0.52, dy - H * 0.004);
      c.quadraticCurveTo(W * 0.80, dy + H * 0.002, W, dy + H * 0.026);
      c.stroke();
      /* خط الدرزة */
      c.strokeStyle = 'rgba(255,255,255,.07)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(W * 0.03, dy + H * 0.040);
      c.quadraticCurveTo(W * 0.30, dy + H * 0.004, W * 0.52, dy + H * 0.010);
      c.quadraticCurveTo(W * 0.78, dy + H * 0.016, W * 0.97, dy + H * 0.040);
      c.stroke();

      /* برواز العدادات */
      var dx = this.dial.cx, dyy = this.dial.cy, dr = this.dial.r;
      var bing = c.createLinearGradient(0, dyy - dr * 1.4, 0, dyy + dr * 1.5);
      bing.addColorStop(0, '#333b49');
      bing.addColorStop(0.42, '#232935');
      bing.addColorStop(1, '#0d1015');
      c.fillStyle = bing;
      c.beginPath(); c.ellipse(dx, dyy + dr * 0.10, dr * 1.20, dr * 1.26, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(205,228,255,.20)'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(dx, dyy + dr * 0.10, dr * 1.20, dr * 1.26, 0, Math.PI * 1.06, Math.PI * 1.94); c.stroke();

      /* بيت العدادات */
      c.fillStyle = '#141821';
      c.beginPath(); c.arc(dx, dyy, dr * 1.20, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 2;
      c.beginPath(); c.arc(dx, dyy, dr * 1.20, 0, 7); c.stroke();
      c.fillStyle = '#080a0e';
      c.beginPath(); c.arc(dx, dyy, dr, 0, 7); c.fill();
      /* تدريج العداد */
      c.strokeStyle = 'rgba(220,235,255,.55)';
      for (var i = 0; i <= 10; i++) {
        var a = Math.PI * 0.75 + (Math.PI * 1.5) * (i / 10);
        var r1 = dr * (i % 5 === 0 ? 0.74 : 0.82);
        c.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
        c.beginPath();
        c.moveTo(dx + Math.cos(a) * r1, dyy + Math.sin(a) * r1);
        c.lineTo(dx + Math.cos(a) * dr * 0.94, dyy + Math.sin(a) * dr * 0.94);
        c.stroke();
      }

      /* بيت عدّاد الوقود — علبة كاملة مع الإطار والاسم جواها */
      var f = this.fuel;
      var bx = f.x - 9, by = f.y - 9, bw = f.w + 18, bh = f.h + 42;
      var bg = c.createLinearGradient(0, by, 0, by + bh);
      bg.addColorStop(0, '#252c37');
      bg.addColorStop(0.35, '#161b23');
      bg.addColorStop(1, '#0b0e13');
      c.fillStyle = bg;
      rrect(c, bx, by, bw, bh, 11); c.fill();
      c.strokeStyle = 'rgba(200,222,245,.16)'; c.lineWidth = 1.4;
      rrect(c, bx, by, bw, bh, 11); c.stroke();
      c.fillStyle = '#05070a';
      rrect(c, f.x - 3, f.y - 3, f.w + 6, f.h + 6, 6); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1;
      rrect(c, f.x - 3, f.y - 3, f.w + 6, f.h + 6, 6); c.stroke();
      c.fillStyle = 'rgba(214,232,248,.88)';
      c.font = '700 10px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('وقود', f.x + f.w / 2, f.y + f.h + 22);

      /* الكونسول الوسطاني */
      var r = this.radio;
      var cons = c.createLinearGradient(0, r.y - 8, 0, r.y + r.h + 10);
      cons.addColorStop(0, '#2b323e');
      cons.addColorStop(0.35, '#1c222b');
      cons.addColorStop(1, '#0d1015');
      c.fillStyle = cons;
      rrect(c, r.x - 8, r.y - 7, r.w + 16, r.h + 16, 9); c.fill();
      c.strokeStyle = 'rgba(205,228,255,.16)'; c.lineWidth = 1;
      rrect(c, r.x - 8, r.y - 7, r.w + 16, r.h + 16, 9); c.stroke();
      /* بيت الراديو */
      c.fillStyle = '#0a0d12';
      rrect(c, r.x, r.y, r.w, r.h, 6); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1.5;
      rrect(c, r.x, r.y, r.w, r.h, 6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.20)';
      rrect(c, r.x + r.w - 26, r.y + r.h / 2 - 3, 18, 6, 3); c.fill();

      /* خط فصل التابلوه */
      c.strokeStyle = 'rgba(255,255,255,.05)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(this.W * 0.04, this.H * 0.722); c.lineTo(this.W * 0.96, this.H * 0.722); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.40)';
      c.beginPath(); c.moveTo(this.W * 0.04, this.H * 0.722 + 1.6); c.lineTo(this.W * 0.96, this.H * 0.722 + 1.6); c.stroke();

      this.frame = cv;
      this.frameKey = key;
      return cv;
    },

    /* ---------- رسم الكابينة كل إطار ---------- */
    draw: function (ctx, st, dc) {
      var W = this.W, H = this.H;
      var car = st.car, city = st.city;

      /* الإطار الثابت بيترسم مرة واحدة بس على الكانفس، والعالم بيتعيد
         رسمه جوه الزجاج كل إطار من غير ما يلمسه */
      this.ensureFrame(ctx, car, city);

      /* حركة الكابينة: اهتزاز بيزيد مع السرعة + غطسة الفرملة (بتحسبها اللعبة) */
      var kmh = st.kmh || 0;
      var speedF = clamp(kmh / 160, 0, 1);
      var t = st.time || 0;
      var amp = 0.55 * speedF * speedF + 0.10;
      var mx = Math.sin(t * 31.7) * amp + Math.sin(t * 12.3) * amp * 0.5;
      var my = Math.cos(t * 27.1) * amp * 0.8 + Math.cos(t * 9.4) * amp * 0.4;
      var motion = { x: mx, y: my, dip: st.pitch || 0 };

      this.drawGlass(ctx, st);
      this.drawVisors(ctx, st);
      this.drawMirror(ctx, st);
      /* نرجّع خلفية التابلوه في منطقتها كل إطار قبل المؤشرات، لأن الإطار
         نفسه بيترسم مرة واحدة بس. من غير كده المؤشر والعجلة بيتراكموا. */
      this.blitDash(ctx);
      this.drawHood(ctx, car, motion);

      var dx2 = dc || ctx;
      this.drawRadio(dx2, st);
      this.drawDial(dx2, st);
      this.drawWheel(dx2, st);
    },

    /* بترجّع جزء التابلوه من صورة الإطار المخزّنة كل إطار */
    blitDash: function (ctx) {
      if (!this.frame) return;
      var W = this.W, H = this.H, d = this.dpr;
      var yT = this.dashY - 2;
      var sy = Math.round(yT * d);
      var sh = Math.round((H - yT) * d);
      var sw = Math.round(W * d);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.frame, 0, sy, sw, sh, 0, sy, sw, sh);
      ctx.restore();
    },

    drawGlass: function (ctx, st) {
      var W = this.W, H = this.H, g = this.glass;
      var w = st.weather;
      ctx.save();
      this.glassPath(ctx);
      ctx.clip();
      if (w === 'rain') {
        ctx.fillStyle = 'rgba(160,190,215,.10)';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        var t = st.time;
        for (var i = 0; i < 26; i++) {
          var seed = i * 12.9898;
          var x = g.x + ((Math.sin(seed) * 0.5 + 0.5) * g.w);
          var y = g.y + ((Math.cos(seed * 1.7) * 0.5 + 0.5) * g.h * 0.9);
          var dy = (t * (12 + (i % 5) * 6) + i * 37) % g.h;
          var yy = g.y + ((y - g.y + dy) % g.h);
          ctx.fillStyle = 'rgba(215,235,250,' + (0.10 + (i % 3) * 0.06) + ')';
          ctx.beginPath();
          ctx.ellipse(x, yy, 1.6 + (i % 3), 3.2 + (i % 4) * 1.4, 0, 0, 7);
          ctx.fill();
        }
      } else if (w === 'dust') {
        ctx.fillStyle = 'rgba(196,164,116,.22)';
        ctx.fillRect(g.x, g.y + g.h * 0.55, g.w, g.h * 0.45);
        var t2 = st.time;
        for (var j = 0; j < 14; j++) {
          var px = g.x + ((j * 97 + t2 * 26) % g.w);
          var py = g.y + g.h * (0.3 + 0.65 * ((j * 37) % 100) / 100);
          ctx.fillStyle = 'rgba(214,186,140,.20)';
          ctx.fillRect(px, py, 2 + (j % 3), 1.5);
        }
      } else if (w === 'sun') {
        if (!this.sunGrad) {
          this.sunGrad = ctx.createRadialGradient(W * 0.62, g.y + g.h * 0.18, 4, W * 0.62, g.y + g.h * 0.18, W * 0.55);
          this.sunGrad.addColorStop(0, 'rgba(255,245,205,.55)');
          this.sunGrad.addColorStop(0.35, 'rgba(255,226,160,.20)');
          this.sunGrad.addColorStop(1, 'rgba(255,220,150,0)');
        }
        ctx.fillStyle = this.sunGrad;
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fillRect(g.x, g.y + g.h * 0.42, g.w, 2);
      }
      /* انعكاس الزجاج (تدرج مخزّن) */
      if (!this.reflectGrad) {
        this.reflectGrad = ctx.createLinearGradient(g.x, g.y, g.x + g.w * 0.5, g.y + g.h * 0.7);
        this.reflectGrad.addColorStop(0, 'rgba(255,255,255,.07)');
        this.reflectGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
      }
      if (!this.fast) {
        ctx.fillStyle = this.reflectGrad;
        ctx.fillRect(g.x, g.y, g.w, g.h);
      }

      /* المساحة في المطر */
      if (w === 'rain' && !st.noWiper) this.drawWiper(ctx, st);
      ctx.restore();
    },

    /* مراية الصالون: معلّقة من السقف في نص الزجاج، وجوّاها الطريق اللي
       ورا. الهيكل والزجاج والمنظر بيتعملوا مرة واحدة كصورة (زي الكبوت
       والعجلة)، وكل إطار بنعمل نسخة منها + عربيات اللي ورا بس. */
    drawMirror: function (ctx, st) {
      var W = this.W, H = this.H;
      if (st && st.mode === 'arrive') return;
      var key = 'mir|' + W + 'x' + H + '|' + (st && st.city ? st.city.id : '') + '|' + this.dpr;
      if (!this._mirror || this._mirror.key !== key) {
        this._mirror = this.bakeMirror(st && st.city);
        this._mirror.key = key;
      }
      var m = this._mirror;
      ctx.drawImage(m.cv, m.x, m.y, m.w, m.h);
      var nb = Math.min(3, (st && st.behind) || 0);
      if (nb) {
        ctx.save();
        rrect(ctx, m.ix, m.iy, m.iw, m.ih, m.mh * 0.22);
        ctx.clip();
        for (var b = 0; b < nb; b++) {
          var bw = m.iw * (0.14 - b * 0.022), bh = bw * 0.66;
          var bx = m.cx + (b === 0 ? -m.iw * 0.16 : m.iw * 0.17);
          var by = m.iy + m.ih * (0.70 - b * 0.07);
          ctx.fillStyle = 'rgba(9,12,17,.92)';
          rrect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 1.5); ctx.fill();
        }
        ctx.restore();
      }
    },

    bakeMirror: function (city) {
      var W = this.W, H = this.H, g = this.glass, d = this.dpr || 1;
      var mw = W * 0.335, mh = mw * 0.30;
      var mx = W * 0.5 - mw / 2, my = g.y + H * 0.010, cx = W * 0.5;
      var padX = 6, padB = H * 0.022;
      var x0 = mx - padX, y0 = g.y - 10, w = mw + padX * 2, h = (my + mh + padB) - y0;
      var cv = document.createElement('canvas');
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      var c = cv.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.translate(-x0, -y0);
      c.fillStyle = '#0c0f14';
      c.beginPath();
      c.moveTo(cx - W * 0.017, g.y - 10);
      c.lineTo(cx + W * 0.017, g.y - 10);
      c.lineTo(cx + W * 0.010, my + 4);
      c.lineTo(cx - W * 0.010, my + 4);
      c.closePath(); c.fill();
      var shg = c.createLinearGradient(0, my + mh, 0, my + mh + padB);
      shg.addColorStop(0, 'rgba(0,0,0,.42)');
      shg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = shg;
      c.fillRect(mx - 3, my + mh, mw + 6, padB);
      var hg = c.createLinearGradient(0, my, 0, my + mh);
      hg.addColorStop(0, '#3a434f');
      hg.addColorStop(0.5, '#232a34');
      hg.addColorStop(1, '#0c1015');
      c.fillStyle = hg;
      rrect(c, mx, my, mw, mh, mh * 0.30); c.fill();
      c.strokeStyle = 'rgba(206,226,248,.20)';
      c.lineWidth = 1;
      rrect(c, mx + 0.5, my + 0.5, mw - 1, mh - 1, mh * 0.30); c.stroke();
      var ix = mx + 3, iy = my + 3, iw = mw - 6, ih = mh - 6;
      c.save();
      rrect(c, ix, iy, iw, ih, mh * 0.22);
      c.clip();
      var hz = iy + ih * 0.44;
      c.fillStyle = city ? city.sky : '#cfe4f5';
      c.fillRect(ix, iy, iw, ih * 0.48);
      c.fillStyle = city ? city.road : '#4a4f5c';
      c.fillRect(ix, hz, iw, ih);
      var rw0 = iw * 0.60, rw1 = iw * 0.09;
      c.fillStyle = city ? shadeHex(city.road, 0.12) : '#565c6a';
      c.beginPath();
      c.moveTo(cx - rw0 / 2, iy + ih);
      c.lineTo(cx - rw1 / 2, hz);
      c.lineTo(cx + rw1 / 2, hz);
      c.lineTo(cx + rw0 / 2, iy + ih);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(238,246,255,.55)';
      c.lineWidth = 1.3;
      [-0.26, 0.26].forEach(function (t0) {
        c.beginPath();
        c.moveTo(cx + t0 * rw0, iy + ih);
        c.lineTo(cx + t0 * rw1, hz);
        c.stroke();
      });
      c.fillStyle = 'rgba(255,255,255,.08)';
      c.beginPath();
      c.moveTo(ix, iy + ih * 0.58);
      c.lineTo(ix + iw * 0.46, iy);
      c.lineTo(ix + iw * 0.63, iy);
      c.lineTo(ix, iy + ih * 0.86);
      c.closePath(); c.fill();
      c.restore();
      return { cv: cv, x: x0, y: y0, w: w, h: h, ix: ix, iy: iy, iw: iw, ih: ih, mh: mh, cx: cx };
    },

    /* الشمسيتين: بيتنزّلوا من السقف جوه الزجاج. لازم يتـرَسموا بعد
       طبقة الزجاج، لأن الوهج والشمس والمطر بيرسموا فوق كل حاجة جوه
       الزجاج وكانوا بيمسحوا الشمسيتين خالص. */
    drawVisors: function (c, st) {
      var W = this.W, g = this.glass;
      if (st && st.mode === 'arrive') return;
      [W * 0.018, W * 0.692].forEach(function (vx) {
        var vw = W * 0.290, vy = g.y - 10, vh = 27;
        var vg = c.createLinearGradient(0, vy, 0, vy + vh);
        vg.addColorStop(0, '#39424f');
        vg.addColorStop(0.55, '#232a34');
        vg.addColorStop(1, '#12171d');
        c.fillStyle = vg;
        rrect(c, vx, vy, vw, vh, 5); c.fill();
        /* حرف فاتح من فوق */
        c.fillStyle = 'rgba(206,226,248,.30)';
        c.fillRect(vx + 3, vy + 1, vw - 6, 1.6);
        /* ظل بينزل على الزجاج تحته */
        var sg = c.createLinearGradient(0, vy + vh, 0, vy + vh + 14);
        sg.addColorStop(0, 'rgba(0,0,0,.50)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = sg;
        c.fillRect(vx, vy + vh, vw, 14);
        /* المفصلة */
        c.fillStyle = 'rgba(8,11,15,.95)';
        c.fillRect(vx + vw / 2 - 7, vy + vh - 5, 14, 4);
        c.fillStyle = 'rgba(190,212,238,.18)';
        c.fillRect(vx + vw / 2 - 7, vy + vh - 5, 14, 1);
      });
    },

    /* الكبوت: بيتقفل جوه الزجاج كل إطار */
    /* الكبوت بيتعمل مرة واحدة كصورة (قصّ + تدرّج) وبيتنسخ كل إطار */
    drawHood: function (ctx, car, motion) {
      var key = 'hood|' + car.id + '|' + this.W + 'x' + this.H + '|' + this.dpr;
      if (this._hoodKey !== key) { this._hood = this.bakeHood(car); this._hoodKey = key; }
      var hd = this._hood;
      if (!hd) return;
      var ox = motion ? motion.x * 0.55 : 0;
      var oy = motion ? (motion.y * 0.5 - motion.dip * 7) : 0;
      ctx.drawImage(hd.cv, hd.x + ox, hd.y + oy, hd.w, hd.h);
    },

    bakeHood: function (car) {
      var W = this.W, H = this.H, g = this.glass, d = this.dpr || 1;
      var hy = g.y + g.h;
      var crest = H * 0.060, edge = H * 0.030;
      var x0 = g.x - 14, y0 = hy - crest - 8;
      var w = g.w + 28, h = crest + 8 + 20;
      var cv = document.createElement('canvas');
      cv.width = Math.round(w * d);
      cv.height = Math.round(h * d);
      var c = cv.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.translate(-x0, -y0);
      c.save();
      this.glassPath(c);
      c.clip();
      var hg = c.createLinearGradient(0, hy - crest, 0, hy + 8);
      hg.addColorStop(0, mixHex(shadeHex(car.color, -0.34), '#ffe6c0', 0.16));
      hg.addColorStop(0.12, shadeHex(car.color, -0.46));
      hg.addColorStop(0.48, shadeHex(car.color, -0.60));
      hg.addColorStop(1, shadeHex(car.color, -0.80));
      c.fillStyle = hg;
      c.beginPath();
      c.moveTo(g.x - 12, hy + 14);
      c.lineTo(g.x - 12, hy - edge);
      c.quadraticCurveTo(W * 0.5, hy - crest, W + 12, hy - edge * 0.92);
      c.lineTo(W + 12, hy + 14);
      c.closePath();
      c.fill();
      c.restore();
      return { cv: cv, x: x0, y: y0, w: w, h: h };
    },

    drawWiper: function (ctx, st) {
      var g = this.glass;
      var phase = st.wiper;                 /* 0..1 */
      var a = -0.34 + Math.sin(phase * Math.PI * 2) * 0.50;
      var px = g.x + g.w * 0.10, py = g.y + g.h + 4;
      var len = g.w * 0.80;
      var ex = px + Math.cos(a - Math.PI / 2) * len;
      var ey = py + Math.sin(a - Math.PI / 2) * len;
      /* قوس التنضيف */
      ctx.strokeStyle = 'rgba(235,245,255,.06)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke();
      /* الذراع */
      ctx.strokeStyle = 'rgba(14,17,22,.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke();
      /* الشفرة */
      ctx.strokeStyle = 'rgba(8,10,14,.92)';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(a - Math.PI / 2 + 1.35) * 5, ey + Math.sin(a - Math.PI / 2 + 1.35) * 5);
      ctx.stroke();
    },

    drawRadio: function (ctx, st) {
      var r = this.radio;
      var city = st.city;
      var st2 = AD.RADIO[city.radio.style] || AD.RADIO.maqam;
      var label = city.radio.name;
      var sp = this.text(label, '600 ' + Math.round(r.h * 0.52) + 'px "Noto Kufi Arabic", system-ui, sans-serif', '#9fe8c9');
      ctx.drawImage(sp, r.x + 8, r.y + (r.h - sp.height / this.dpr) / 2, sp.width / this.dpr, sp.height / this.dpr);
      /* إيكولايزر صغير */
      var n = 4, bw = r.w * 0.018;
      for (var i = 0; i < n; i++) {
        var hgt = (0.25 + 0.75 * Math.abs(Math.sin(st.time * (2.2 + i * 0.7) + i))) * r.h * 0.6;
        ctx.fillStyle = st2.color;
        ctx.fillRect(r.x + r.w - 24 - i * (bw + 3), r.y + r.h * 0.5 - hgt / 2, bw, hgt);
      }
      /* مؤشر المحطة */
      ctx.fillStyle = st2.color;
      ctx.fillRect(r.x, r.y + r.h - 2, r.w * 0.42, 2);
    },

    drawDial: function (ctx, st) {
      var d = this.dial;
      var kmh = Math.round(st.kmh);
      var maxK = 220;
      var frac = clamp(kmh / maxK, 0, 1);
      var a = Math.PI * 0.75 + Math.PI * 1.5 * frac;
      /* قوس السرعة */
      ctx.strokeStyle = 'rgba(96,196,255,.92)';
      ctx.lineWidth = Math.max(2, d.r * 0.07);
      ctx.beginPath();
      ctx.arc(d.cx, d.cy, d.r * 0.86, Math.PI * 0.75, a);
      ctx.stroke();
      /* الإبرة */
      ctx.strokeStyle = '#ff6a4a';
      ctx.lineWidth = Math.max(2.4, d.r * 0.055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.cx + Math.cos(a) * d.r * 0.14, d.cy + Math.sin(a) * d.r * 0.14);
      ctx.lineTo(d.cx + Math.cos(a) * d.r * 0.80, d.cy + Math.sin(a) * d.r * 0.80);
      ctx.stroke();
      ctx.fillStyle = '#151a22';
      ctx.beginPath(); ctx.arc(d.cx, d.cy, d.r * 0.10, 0, 7); ctx.fill();
      /* بيت الرقم — فوق الإبرة عشان الرقم يبان دايمًا */
      var pw = d.r * 0.94, ph = d.r * 0.62;
      var px0 = d.cx - pw / 2, py0 = d.cy + d.r * 0.26;
      ctx.fillStyle = 'rgba(3,6,10,.90)';
      rrect(ctx, px0, py0, pw, ph, d.r * 0.07); ctx.fill();
      ctx.strokeStyle = 'rgba(140,215,255,.22)'; ctx.lineWidth = 1;
      rrect(ctx, px0, py0, pw, ph, d.r * 0.07); ctx.stroke();
      /* الأرقام من الكاش: fillText كل إطار كان غالي على الراستر */
      var fs = Math.round(d.r * 0.36);
      var dpr2 = this.dpr || 1;
      var t1 = this.text(String(kmh), '700 ' + fs + 'px "DejaVu Sans", system-ui, sans-serif', '#cfeeff');
      var t2 = this.text('كم/س', '600 ' + Math.round(d.r * 0.13) + 'px system-ui, sans-serif', 'rgba(190,220,245,.58)');
      ctx.drawImage(t1, d.cx - t1.width / (2 * dpr2), py0 + ph * 0.40 - t1.height / (2 * dpr2), t1.width / dpr2, t1.height / dpr2);
      ctx.drawImage(t2, d.cx - t2.width / (2 * dpr2), py0 + ph * 0.80 - t2.height / (2 * dpr2), t2.width / dpr2, t2.height / dpr2);

      /* الوقود */
      var f = this.fuel;
      var pct = clamp(st.fuel / 100, 0, 1);
      ctx.fillStyle = '#0a0d12';
      ctx.fillRect(f.x, f.y, f.w, f.h);
      var low = pct < 0.26;
      var fh = f.h * pct;
      if (!this.fuelGrad || this.fuelLow !== low) {
        this.fuelLow = low;
        this.fuelGrad = ctx.createLinearGradient(0, f.y + f.h, 0, f.y);
        if (low) { this.fuelGrad.addColorStop(0, '#ff4a3a'); this.fuelGrad.addColorStop(1, '#ffb03a'); }
        else { this.fuelGrad.addColorStop(0, '#39c07a'); this.fuelGrad.addColorStop(1, '#9ff0b9'); }
      }
      ctx.fillStyle = this.fuelGrad;
      ctx.fillRect(f.x, f.y + f.h - fh, f.w, fh);
      if (low && Math.sin(st.time * 10) > 0) {
        ctx.fillStyle = 'rgba(255,70,50,.35)';
        ctx.fillRect(f.x - 5, f.y - 5, f.w + 10, f.h + 10);
      }
    },

    /* ------------------------------------------------------------
       مشهد التسليم: ثانيتين قبل كارت المدينة — العربية بتقف،
       ناس واقفة على جنب الطريق، والصندوق بينزل من العربية لإيديهم.
       ------------------------------------------------------------ */
    drawDelivery: function (ctx, W, H, info, p, time) {
      var city = info.city || {};
      var accent = city.accent || '#e9a52a';
      function rgba(hex, a) {
        var n = parseInt(String(hex).replace('#', ''), 16);
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
      }
      function shade2(hex, k) {
        var n = parseInt(String(hex).replace('#', ''), 16);
        var r = Math.min(255, Math.round(((n >> 16) & 255) * k));
        var g2 = Math.min(255, Math.round(((n >> 8) & 255) * k));
        var b2 = Math.min(255, Math.round((n & 255) * k));
        return 'rgb(' + r + ',' + g2 + ',' + b2 + ')';
      }
      var ground = H * 0.76;
      var fadeIn = Math.min(1, p / 0.12);
      var fadeOut = p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;
      var a = Math.min(fadeIn, fadeOut);
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = a;

      /* ---------- النور: السما بتبقى فاتحة شوية والناس قصادها ---------- */
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1d2836');
      bg.addColorStop(0.42, '#182230');
      bg.addColorStop(0.72, '#0e141c');
      bg.addColorStop(1, '#070a0e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      /* هالة المدينة ورا الناس */
      var glow = ctx.createRadialGradient(W * 0.66, ground - H * 0.16, 6, W * 0.66, ground - H * 0.16, W * 0.66);
      glow.addColorStop(0, rgba(accent, 0.62));
      glow.addColorStop(0.35, rgba(accent, 0.30));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      var core = ctx.createRadialGradient(W * 0.66, ground - H * 0.20, 4, W * 0.66, ground - H * 0.20, W * 0.24);
      core.addColorStop(0, 'rgba(255,246,220,.55)');
      core.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, H);

      /* ---------- الأرض ---------- */
      var gg = ctx.createLinearGradient(0, ground, 0, H);
      gg.addColorStop(0, '#1a222c');
      gg.addColorStop(0.25, '#111821');
      gg.addColorStop(1, '#080b10');
      ctx.fillStyle = gg;
      ctx.fillRect(0, ground, W, H - ground);
      ctx.fillStyle = rgba(accent, 0.30);
      ctx.fillRect(0, ground - 1.5, W, 2);
      /* بركة نور على الأرض */
      ctx.fillStyle = rgba(accent, 0.20);
      ctx.beginPath();
      ctx.ellipse(W * 0.66, ground + H * 0.018, W * 0.32, H * 0.028, 0, 0, 7);
      ctx.fill();

      /* ---------- العربية: ضهر بزاوية يمين، بابين مفتوحين، عجلة باينة ----------
         النور جاي من ورا يمين، فالجنب اليمين هو اللي مضوّي والضهر واقع في ضلّه.
         الأبواب المفتوحة بتترسم ضلوع ضيقة (شبه حرف) لأنها بتبقى جانبية للكاميرا. */
      var gY = ground;
      var rL = W * 0.050, rR = W * 0.296;          /* حرفي الضهر */
      var rT0 = H * 0.300, rT1 = H * 0.276;        /* اليمين أبعد فبيطلع لفوق */
      var rB0 = gY - H * 0.074, rB1 = gY - H * 0.090;
      var sR = W * 0.490, sT = H * 0.262, sB = gY - H * 0.130;

      /* العجلة الخلفية — الأول عشان الجسم يغطي حرفها العلوي */
      var wx = W * 0.138, wy = gY - H * 0.032, wr = H * 0.052;
      ctx.fillStyle = 'rgba(0,0,0,.50)';
      ctx.beginPath();
      ctx.ellipse(wx, gY + 1, wr * 1.10, wr * 0.20, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#0b0e13';
      ctx.beginPath(); ctx.arc(wx, wy, wr, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b333d';
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.52, 0, 7); ctx.fill();
      ctx.fillStyle = '#59636f';
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.30, 0, 7); ctx.fill();
      ctx.fillStyle = '#161b22';
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.11, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(206,228,250,.22)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(wx, wy, wr * 0.90, Math.PI * 1.10, Math.PI * 1.60); ctx.stroke();

      /* الجنب البعيد: مضوّي، منضّم لليمين ولفوق */
      var sg2 = ctx.createLinearGradient(rR, rT1, sR, sB);
      sg2.addColorStop(0, '#5a6572');
      sg2.addColorStop(0.50, '#45505d');
      sg2.addColorStop(1, '#333c47');
      ctx.fillStyle = sg2;
      ctx.beginPath();
      ctx.moveTo(rR, rT1); ctx.lineTo(sR, sT); ctx.lineTo(sR, sB); ctx.lineTo(rR, rB1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(226,242,255,.42)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rR, rT1); ctx.lineTo(sR, sT); ctx.stroke();
      /* ضلوع أفقية على الجنب = جسم صندوق */
      ctx.strokeStyle = 'rgba(18,23,29,.26)';
      ctx.lineWidth = 2;
      [0.120, 0.235, 0.350].forEach(function (f) {
        ctx.beginPath();
        ctx.moveTo(rR, rT1 + H * f);
        ctx.lineTo(sR, sT + H * f);
        ctx.stroke();
      });
      /* ضلّ بيتحد تحت السقف */
      var roofSh = ctx.createLinearGradient(0, sT, 0, sT + H * 0.045);
      roofSh.addColorStop(0, 'rgba(0,0,0,.34)');
      roofSh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = roofSh;
      ctx.beginPath();
      ctx.moveTo(rR, rT1); ctx.lineTo(sR, sT);
      ctx.lineTo(sR, sT + H * 0.048); ctx.lineTo(rR, rT1 + H * 0.048);
      ctx.closePath(); ctx.fill();
      /* حرف آخر الجنب */
      ctx.strokeStyle = 'rgba(232,246,255,.34)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sR, sT); ctx.lineTo(sR, sB); ctx.stroke();

      /* لوحة الجنب: صليب دوا وسنبلة */
      var px0 = rR + W * 0.040, px1 = sR - W * 0.030;
      var py0 = rT1 + H * 0.040, py1 = py0 + H * 0.056;
      ctx.fillStyle = 'rgba(242,247,253,.96)';
      ctx.beginPath();
      ctx.moveTo(px0, py0 + H * 0.010);
      ctx.lineTo(px1, py0);
      ctx.lineTo(px1, py1 - H * 0.006);
      ctx.lineTo(px0, py1 + H * 0.014);
      ctx.closePath(); ctx.fill();
      var mxr = px0 + (px1 - px0) * 0.26, myr = (py0 + py1) / 2 + H * 0.006, mrs = H * 0.0120;
      ctx.fillStyle = '#b32a20';
      ctx.fillRect(mxr - mrs * 0.38, myr - mrs, mrs * 0.76, mrs * 2);
      ctx.fillRect(mxr - mrs, myr - mrs * 0.38, mrs * 2, mrs * 0.76);
      var wtx = px0 + (px1 - px0) * 0.66, wty = py1 - H * 0.006;
      ctx.strokeStyle = '#8a6a22';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(wtx, wty); ctx.lineTo(wtx + W * 0.006, wty - H * 0.046); ctx.stroke();
      ctx.fillStyle = '#c99a2e';
      for (var gi = 0; gi < 3; gi++) {
        var gyy = wty - H * 0.014 - gi * H * 0.011;
        ctx.beginPath(); ctx.ellipse(wtx - W * 0.004, gyy, W * 0.008, H * 0.0045, -0.5, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(wtx + W * 0.014, gyy, W * 0.008, H * 0.0045, 0.5, 0, 7); ctx.fill();
      }

      /* جسم الضهر — واقع في ضلّه */
      var tg = ctx.createLinearGradient(rL, rT0, rR, rB0);
      tg.addColorStop(0, '#333d49');
      tg.addColorStop(0.55, '#28313b');
      tg.addColorStop(1, '#1b222a');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(rL, rT0); ctx.lineTo(rR, rT1); ctx.lineTo(rR, rB1); ctx.lineTo(rL, rB0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(206,228,250,.26)';
      ctx.fillRect(rL, rT0, rR - rL, 2.5);

      /* الفتحة جوه العربية */
      var ox0 = rL + W * 0.024, ox1 = rR - W * 0.022;
      var otY = rT0 + H * 0.076, obY = rB0 - H * 0.070;
      var og = ctx.createLinearGradient(0, otY, 0, obY);
      og.addColorStop(0, '#03050a');
      og.addColorStop(1, '#0b1118');
      ctx.fillStyle = og;
      ctx.fillRect(ox0, otY, ox1 - ox0, obY - otY);
      /* كراتين جوه على الضلمة */
      ctx.fillStyle = 'rgba(146,98,54,.66)';
      ctx.fillRect(ox0 + 5, obY - H * 0.056, W * 0.084, H * 0.056);
      ctx.fillRect(ox0 + 5 + W * 0.092, obY - H * 0.038, W * 0.072, H * 0.038);
      ctx.fillStyle = 'rgba(230,236,244,.24)';
      ctx.fillRect(ox0 + 5, obY - H * 0.056, W * 0.084, 2);
      /* النور بيدخل الفتحة من ناحية الباب المفتوح */
      var ig = ctx.createLinearGradient(ox1, 0, ox1 - W * 0.055, 0);
      ig.addColorStop(0, 'rgba(255,226,180,.20)');
      ig.addColorStop(1, 'rgba(255,226,180,0)');
      ctx.fillStyle = ig;
      ctx.fillRect(ox1 - W * 0.055, otY, W * 0.055, obY - otY);

      /* لوحة بيضا فوق الفتحة: أكل ودوا. مستقيمة مش مايلة عشان الحروف تبان كاملة */
      var bX0 = rL + W * 0.010, bX1 = rR - W * 0.010;
      var bY0 = rT0 + H * 0.013, bY1 = rT0 + H * 0.062;
      ctx.fillStyle = 'rgba(244,248,254,.97)';
      ctx.fillRect(bX0, bY0, bX1 - bX0, bY1 - bY0);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fillRect(bX0, bY1, bX1 - bX0, 2);
      ctx.save();
      ctx.fillStyle = '#a3231b';
      ctx.font = '800 ' + Math.round(W * 0.033) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('أكل ودوا', (bX0 + bX1) / 2, (bY0 + bY1) / 2 + 1);
      ctx.restore();
      ctx.textBaseline = 'alphabetic';

      /* الباب الشمال المفتوح ناحية المشاهد: ضلع ضيق، حرفه بيلقط نور خفيف */
      var ldx = ox0 - W * 0.046;
      var ldg = ctx.createLinearGradient(ox0, 0, ldx, 0);
      ldg.addColorStop(0, '#39434f');
      ldg.addColorStop(1, '#1a2129');
      ctx.fillStyle = ldg;
      ctx.beginPath();
      ctx.moveTo(ox0, otY);
      ctx.lineTo(ldx, otY + H * 0.010);
      ctx.lineTo(ldx, obY + H * 0.012);
      ctx.lineTo(ox0, obY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(214,236,255,.55)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ldx, otY + H * 0.010); ctx.lineTo(ldx, obY + H * 0.012); ctx.stroke();
      /* المفصلة */
      ctx.fillStyle = 'rgba(9,12,17,.9)';
      ctx.fillRect(ox0 - W * 0.008, otY + H * 0.030, W * 0.010, H * 0.012);
      ctx.fillRect(ox0 - W * 0.008, obY - H * 0.048, W * 0.010, H * 0.012);

      /* الباب اليمين المفتوح: ضلع ضيق بيلمع من النور */
      ctx.fillStyle = '#4d5763';
      ctx.beginPath();
      ctx.moveTo(ox1, otY);
      ctx.lineTo(ox1 + W * 0.036, otY - H * 0.012);
      ctx.lineTo(ox1 + W * 0.036, obY - H * 0.022);
      ctx.lineTo(ox1, obY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(232,244,255,.50)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(ox1 + W * 0.036, otY - H * 0.012); ctx.lineTo(ox1 + W * 0.036, obY - H * 0.022); ctx.stroke();

      /* رفرف فوق العجلة */
      ctx.fillStyle = '#1b222a';
      ctx.beginPath();
      ctx.moveTo(wx - wr * 1.25, gY - H * 0.062);
      ctx.quadraticCurveTo(wx, gY - H * 0.088, wx + wr * 1.25, gY - H * 0.062);
      ctx.lineTo(wx + wr * 1.25, gY - H * 0.048);
      ctx.quadraticCurveTo(wx, gY - H * 0.072, wx - wr * 1.25, gY - H * 0.048);
      ctx.closePath(); ctx.fill();

      /* الصادم والفوانيس ولوحة الأرقام */
      ctx.fillStyle = '#12171d';
      ctx.fillRect(rL, rB0 - H * 0.006, rR - rL, H * 0.030);
      ctx.fillStyle = 'rgba(232,72,52,.96)';
      ctx.fillRect(rL + W * 0.016, rB0 - H * 0.046, W * 0.034, H * 0.016);
      ctx.fillRect(rR - W * 0.050, rB1 - H * 0.046, W * 0.034, H * 0.016);
      ctx.fillStyle = 'rgba(255,86,54,.24)';
      ctx.fillRect(rL + W * 0.008, rB0 - H * 0.054, W * 0.050, H * 0.034);
      ctx.fillRect(rR - W * 0.058, rB1 - H * 0.054, W * 0.050, H * 0.034);
      ctx.fillStyle = 'rgba(236,242,250,.90)';
      ctx.fillRect(rL + (rR - rL) * 0.31, rB0 - H * 0.044, W * 0.068, H * 0.013);

      /* ---------- الناس ---------- */
      var n = 2 + ((city.index || 0) % 3);
      var figs = [];
      var fh = H * 0.185;
      for (var i = 0; i < n; i++) {
        var fx = W * (0.640 + i * (0.255 / Math.max(1, n - 1)));
        var bob = p > 0.70 ? Math.sin(time * 2.4 + i * 1.7) * 2 : 0;
        figs.push({ x: fx, h: fh * (0.92 + (i % 3) * 0.05), bob: bob });
      }
      /* مسار الصندوق: بيتحسب بدري عشان دراع اللي بيستلم يعرف يوصل لحرفه */
      var q = clamp((p - 0.14) / 0.50, 0, 1);
      var sx = ox1 + W * 0.020, sy = obY - H * 0.034;
      var f0 = figs[0];
      var ex = f0.x - f0.h * 0.600, ey = ground - f0.h * 0.500;
      var cx = sx + (ex - sx) * q;
      var cy = sy + (ey - sy) * q - Math.sin(q * Math.PI) * H * 0.075;
      var cs = W * 0.090;
      var crot = (1 - q) * 0.5 + Math.sin(q * Math.PI) * 0.35;
      var nearX = cx + Math.cos(crot) * cs * 0.5, nearY = cy + Math.sin(crot) * cs * 0.5;
      var farX = cx - Math.cos(crot) * cs * 0.5, farY = cy - Math.sin(crot) * cs * 0.5;

      /* شكل الساعد: بيتسع عند الكتف ويضيق عند الرسغ، وبيتدخل جوه
         الصندوق شوية عشان الكرتونة تغطي آخره */
      var armEndX = cx + Math.cos(crot) * cs * 0.30;
      var armEndY = cy + Math.sin(crot) * cs * 0.30;
      function armShape(grow) {
        var f1 = figs[0];
        var shX = f1.x - f1.h * 0.075, shY = ground + f1.bob - f1.h * 0.665;
        var dxa = armEndX - shX, dya = armEndY - shY;
        var la = Math.max(1, Math.sqrt(dxa * dxa + dya * dya));
        var nx = -dya / la, ny = dxa / la;
        var g4 = grow || 0;
        var w1 = f1.h * 0.098 + g4, w2 = f1.h * 0.080 + g4;
        ctx.beginPath();
        ctx.moveTo(shX + nx * w1, shY + ny * w1);
        ctx.lineTo(armEndX + nx * w2, armEndY + ny * w2);
        ctx.lineTo(armEndX - nx * w2, armEndY - ny * w2);
        ctx.lineTo(shX - nx * w1, shY - ny * w1);
        ctx.closePath();
        ctx.fill();
      }

      figs.forEach(function (f, i) {
        var fy = ground + f.bob, hh = f.h;
        function body(fill, grow) {
          var g3 = grow || 0;
          ctx.fillStyle = fill;
          /* رجلين */
          ctx.fillRect(f.x - hh * 0.095 - g3, fy - hh * 0.44, hh * 0.075 + g3, hh * 0.44);
          ctx.fillRect(f.x + hh * 0.020, fy - hh * 0.44, hh * 0.075 + g3, hh * 0.44);
          /* جسم */
          ctx.beginPath();
          ctx.moveTo(f.x - hh * 0.155 - g3, fy - hh * 0.735);
          ctx.quadraticCurveTo(f.x, fy - hh * 0.80 - g3, f.x + hh * 0.155 + g3, fy - hh * 0.735);
          ctx.lineTo(f.x + hh * 0.115 + g3, fy - hh * 0.42);
          ctx.lineTo(f.x - hh * 0.115 - g3, fy - hh * 0.42);
          ctx.closePath();
          ctx.fill();
          /* رقبة وراس */
          ctx.fillRect(f.x - hh * 0.028, fy - hh * 0.815, hh * 0.056, hh * 0.05);
          ctx.beginPath();
          ctx.arc(f.x, fy - hh * 0.885, hh * 0.083 + g3, 0, 7);
          ctx.fill();
        }
        /* هالة نور حواليهم الأول، وبعدها الجسم الغامق = حافة مضيئة */
        if (i === 0) { ctx.fillStyle = rgba(accent, 0.55); armShape(2.2); }
        body(rgba(accent, 0.55), 2.2);
        body('rgba(6,8,12,.97)', 0);
        /* الساعد جزء من صورة الجسم: شكل ممتلئ بيتسع عند الكتف ويضيق عند
           الرسغ، وبينتهي عند حرف الصندوق اللي بيتغطى بيه بعد كده.
           خط رفيع بحافة نور كان بيبان مقبض مركّب على الكرتونة. */
        /* الساعد: الجزء الغامق بس فوق الجسم. حافة النور بتترسم تحته
           (قبل الجسم) عشان تبان بره الصورة مش خط قاطع وسطها. */
        if (i === 0) {
          ctx.fillStyle = 'rgba(6,8,12,.97)';
          armShape(0);
        }
      });

      /* ---------- الصندوق: من الباب لإيد أول واحد ---------- */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(crot);
      var cg = ctx.createLinearGradient(-cs / 2, -cs / 2, cs / 2, cs / 2);
      cg.addColorStop(0, '#b07a45');
      cg.addColorStop(1, '#7d5127');
      ctx.fillStyle = cg;
      ctx.fillRect(-cs / 2, -cs / 2, cs, cs);
      ctx.fillStyle = 'rgba(226,196,150,.85)';
      ctx.fillRect(-cs / 2, -cs / 2, cs, cs * 0.22);
      ctx.strokeStyle = 'rgba(38,24,10,.60)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-cs / 2, -cs / 2, cs, cs);
      ctx.beginPath();
      ctx.moveTo(-cs / 2, 0); ctx.lineTo(cs / 2, 0);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    },

    drawWheel: function (ctx, st) {
      var w = this.wheel;
      var steer = clamp(st.steer || 0, -1, 1);
      var rot = steer * 0.80;                 /* ±46 درجة، زي عجلة حقيقية */
      var car = st.car;
      /* العجلة والإيدين ثابتين شكلًا وبيتلفوا بس، فبترسم مرة واحدة
         على كانفس لوحدها وبتتنسخ ملوية كل إطار */
      if (!this._baking) {
        var wk = 'wheel|' + car.id + '|' + Math.round(w.rx) + 'x' + Math.round(w.ry) + '|' + this.dpr;
        if (this._wheelKey !== wk) { this._wheelKey = wk; this._wheelImg = this.bakeWheel(car); }
        if (this._wheelImg) {
          var wi = this._wheelImg;
          ctx.save();
          ctx.translate(w.cx, w.cy);
          ctx.rotate(rot);
          ctx.drawImage(wi.cv, -wi.ox, -wi.oy, wi.cw, wi.ch);
          ctx.restore();
          return;
        }
      }
      ctx.save();
      ctx.translate(w.cx, w.cy);
      ctx.rotate(rot);
      /* الحلقة */
      /* ظل تحت العجلة */
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.beginPath(); ctx.ellipse(0, w.ry * 0.30, w.rx * 1.06, w.ry * 1.04, 0, 0, 7); ctx.fill();
      ctx.lineWidth = Math.max(9, w.rx * 0.16);
      ctx.strokeStyle = '#39414f';
      ctx.beginPath(); ctx.ellipse(0, 0, w.rx, w.ry, 0, 0, 7); ctx.stroke();
      ctx.lineWidth = Math.max(3, w.rx * 0.055);
      ctx.strokeStyle = 'rgba(214,232,255,.40)';
      ctx.beginPath(); ctx.ellipse(0, -2, w.rx * 0.99, w.ry * 0.99, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
      ctx.strokeStyle = 'rgba(8,10,14,.55)';
      ctx.beginPath(); ctx.ellipse(0, 2, w.rx * 0.99, w.ry * 0.99, 0, Math.PI * 0.06, Math.PI * 0.94); ctx.stroke();
      /* الأذرع */
      ctx.strokeStyle = '#2c333e';
      ctx.lineWidth = Math.max(7, w.rx * 0.10);
      ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) {
        var a = rot + Math.PI * 0.5 + i * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * w.rx * 0.16, Math.sin(a) * w.ry * 0.16);
        ctx.lineTo(Math.cos(a) * w.rx * 0.95, Math.sin(a) * w.ry * 0.95);
        ctx.stroke();
      }
      /* الصرة */
      ctx.fillStyle = '#0f1217';
      ctx.beginPath(); ctx.ellipse(0, 0, w.rx * 0.26, w.ry * 0.30, 0, 0, 7); ctx.fill();
      ctx.fillStyle = car.color;
      ctx.beginPath(); ctx.ellipse(0, 0, w.rx * 0.12, w.ry * 0.14, 0, 0, 7); ctx.fill();
      /* الإيدين: كف على الحلقة، صوابع بتلف على الحرف، إبهام فوق، وكم
         بيوصل للإيد عشان تبان دراع مش حتة لازقة. الحافة العليا بيلقط
         نفس نور الكابينة. */
      var skin = '#c98f63', skinD = '#9d6a45', skinL = '#e2b189', skinH = '#f0c79f';
      for (var h = 0; h < 2; h++) {
        var sgn = h === 0 ? -1 : 1;
        var hx = sgn * w.rx * 0.955, hy = w.ry * 0.02;
        var pw = w.rx * 0.235, ph = w.ry * 0.74;

        var slvG = ctx.createLinearGradient(hx, hy - ph, hx + sgn * w.rx * 0.5, hy + w.ry * 1.5);
        slvG.addColorStop(0, '#39445a');
        slvG.addColorStop(1, '#1d2430');
        ctx.strokeStyle = slvG;
        ctx.lineCap = 'round';
        ctx.lineWidth = w.ry * 0.66;
        ctx.beginPath();
        ctx.moveTo(hx + sgn * w.rx * 0.10, hy + w.ry * 0.42);
        ctx.lineTo(hx + sgn * w.rx * 0.50, hy + w.ry * 1.45);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(176,200,228,.28)';
        ctx.lineWidth = Math.max(1.2, w.ry * 0.05);
        ctx.beginPath();
        ctx.moveTo(hx + sgn * w.rx * 0.02, hy + w.ry * 0.26);
        ctx.lineTo(hx + sgn * w.rx * 0.40, hy + w.ry * 1.28);
        ctx.stroke();

        var pg = ctx.createLinearGradient(hx - pw * 0.6, hy - ph * 0.7, hx + pw * 0.5, hy + ph * 0.7);
        pg.addColorStop(0, skinL);
        pg.addColorStop(0.55, skin);
        pg.addColorStop(1, skinD);
        ctx.fillStyle = pg;
        ctx.beginPath();
        rrect(ctx, hx - pw / 2, hy - ph / 2, pw, ph, pw * 0.42);
        ctx.fill();

        for (var fg2 = 0; fg2 < 4; fg2++) {
          var fy2 = hy - ph * 0.34 + fg2 * ph * 0.225;
          var fwd = pw * 0.78;
          var fht = ph * 0.19;
          var fx0 = hx - sgn * pw * 0.30;
          ctx.fillStyle = fg2 % 2 ? skinL : skin;
          ctx.beginPath();
          rrect(ctx, Math.min(fx0, fx0 - sgn * fwd), fy2, fwd, fht, fht * 0.48);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,74,44,.35)';
          ctx.lineWidth = Math.max(0.8, ph * 0.018);
          ctx.beginPath();
          ctx.moveTo(Math.min(fx0, fx0 - sgn * fwd) + 1, fy2 + fht);
          ctx.lineTo(Math.max(fx0, fx0 - sgn * fwd) - 1, fy2 + fht);
          ctx.stroke();
        }

        ctx.fillStyle = skinD;
        ctx.beginPath();
        ctx.ellipse(hx - sgn * pw * 0.05, hy - ph * 0.56, pw * 0.30, ph * 0.20, sgn * 0.5, 0, 7);
        ctx.fill();
        ctx.fillStyle = skinH;
        ctx.beginPath();
        ctx.ellipse(hx - sgn * pw * 0.10, hy - ph * 0.60, pw * 0.14, ph * 0.09, sgn * 0.5, 0, 7);
        ctx.fill();

        ctx.fillStyle = 'rgba(240,199,159,.55)';
        for (var kn = 0; kn < 3; kn++) {
          ctx.beginPath();
          ctx.ellipse(hx - sgn * pw * 0.34, hy - ph * 0.24 + kn * ph * 0.22, pw * 0.09, ph * 0.055, 0, 0, 7);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,232,200,.45)';
        ctx.lineWidth = Math.max(1, pw * 0.09);
        ctx.beginPath();
        ctx.moveTo(hx + sgn * pw * 0.34, hy - ph * 0.34);
        ctx.lineTo(hx + sgn * pw * 0.34, hy + ph * 0.34);
        ctx.stroke();
      }
      ctx.restore();
    },

    /* العجلة والإيدين مرة واحدة على كانفس، وبعدها بنلف الصورة */
    bakeWheel: function (car) {
      var w = this.wheel, d = this.dpr || 1;
      var hw = w.rx * 1.75, hh = w.ry * 1.95;
      var cv = document.createElement('canvas');
      cv.width = Math.round(hw * 2 * d);
      cv.height = Math.round(hh * 2 * d);
      var c = cv.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.translate(hw, hh);
      var wcx = w.cx, wcy = w.cy;
      w.cx = 0; w.cy = 0;
      this._baking = true;
      this.drawWheel(c, { steer: 0, car: car });
      this._baking = false;
      w.cx = wcx; w.cy = wcy;
      return { cv: cv, ox: hw, oy: hh, cw: hw * 2, ch: hh * 2 };
    },

    /* نص مخزّن (بنرسمه مرة وننسخه) */
    text: function (str, font, color) {
      var key = font + '|' + color + '|' + str;
      var hit = this.textCache.get(key);
      if (hit) return hit;
      var d = this.dpr;
      var cv = document.createElement('canvas');
      var c = cv.getContext('2d');
      c.font = font;
      var w = Math.ceil(c.measureText(str).width) + 8;
      var h = Math.ceil(parseInt(font.match(/(\d+)px/)[1], 10) * 1.5) + 4;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      c.scale(d, d);
      c.font = font;
      c.fillStyle = color;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillText(str, w / 2, h / 2);
      this.textCache.set(key, cv);
      if (this.textCache.size > 160) {
        var first = this.textCache.keys().next().value;
        this.textCache.delete(first);
      }
      return cv;
    }
  };

  /* أرقام سبع قطع */
  var SEG7 = {
    '0': [1, 1, 1, 1, 1, 1, 0], '1': [0, 1, 1, 0, 0, 0, 0], '2': [1, 1, 0, 1, 1, 0, 1],
    '3': [1, 1, 1, 1, 0, 0, 1], '4': [0, 1, 1, 0, 0, 1, 1], '5': [1, 0, 1, 1, 0, 1, 1],
    '6': [1, 0, 1, 1, 1, 1, 1], '7': [1, 1, 1, 0, 0, 0, 0], '8': [1, 1, 1, 1, 1, 1, 1],
    '9': [1, 1, 1, 1, 0, 1, 1]
  };
  function seg7(ctx, ch, x, y, w, h, t, color) {
    var m = SEG7[ch];
    if (!m) return;
    var hh = (h - t) / 2;
    ctx.fillStyle = color;
    if (m[0]) ctx.fillRect(x + t * 0.7, y, w - t * 1.4, t);
    if (m[1]) ctx.fillRect(x + w - t, y + t * 0.7, t, hh - t * 0.7);
    if (m[2]) ctx.fillRect(x + w - t, y + hh + t * 0.3, t, hh - t * 0.3);
    if (m[3]) ctx.fillRect(x + t * 0.7, y + h - t, w - t * 1.4, t);
    if (m[4]) ctx.fillRect(x, y + hh + t * 0.3, t, hh - t * 0.3);
    if (m[5]) ctx.fillRect(x, y + t * 0.7, t, hh - t * 0.7);
    if (m[6]) ctx.fillRect(x + t * 0.7, y + hh - t * 0.5, w - t * 1.4, t);
  }

  function mixHex(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
    var g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
    var bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }
  function shadeHex(hex, amt) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    var rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    var f = function (v) { return clamp(Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)), 0, 255); };
    return 'rgb(' + f(rgb[0]) + ',' + f(rgb[1]) + ',' + f(rgb[2]) + ')';
  }

  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  AD.Cockpit = C;
})();
