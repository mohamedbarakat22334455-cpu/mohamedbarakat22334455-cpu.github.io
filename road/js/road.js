/* ============================================================
   road.js — العالم: طريق بمنظور من جوه العربية (pseudo-3D)
   الطريق بيتقسم لمقاطع، كل مقطع ليه انحناء وارتفاع، وبيترسم
   كشبه منحرف بعد إسقاطه على الشاشة. الرسم بيتجمّع في مسارات
   قليلة (مسار لكل لون) عشان يفضل خفيف على الموبايل.
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var clamp = AD.util.clamp, lerp = AD.util.lerp, rand = AD.util.rand, hash = AD.util.hash;

  var SEG = 200;            /* طول المقطع بالوحدات (2 متر) */
  var ROAD_HALF = 900;      /* نصف عرض الطريق */
  var CAM_H = 380;          /* ارتفاع الكاميرا (جوه الكابينة) */
  var CAM_DEPTH = 1.2;      /* 1/tan(fov/2) */
  var HORIZON = 0.415;      /* مكان الأفق في الشاشة */

  var World = {
    SEG: SEG, ROAD_HALF: ROAD_HALF, CAM_H: CAM_H, HORIZON: HORIZON,
    W: 360, H: 640, k: 180, horizonY: 265,
    position: 0,
    city: null, weather: 'clear',
    drawN: 170,
    fast: false,
    segs: [],
    spr: new Map(),
    silhouette: null,
    fogGrad: null,
    skyGrad: null,
    groundGrad: null,
    time: 0,
    rainX: [], rainY: [], rainL: [],
    dustX: [], dustY: [], dustS: [],
    carsBehind: 0,

    init: function () {
      for (var i = 0; i < 520; i++) this.segs.push({ x1: 0, y1: 0, w1: 0, x2: 0, y2: 0, w2: 0, idx: 0, ok: false });
      for (var j = 0; j < 46; j++) {
        this.rainX.push(Math.random()); this.rainY.push(Math.random()); this.rainL.push(0.4 + Math.random() * 0.6);
      }
      for (var k = 0; k < 34; k++) {
        this.dustX.push(Math.random()); this.dustY.push(Math.random()); this.dustS.push(0.4 + Math.random() * 0.9);
      }
    },

    resize: function (W, H, level) {
      this.W = W; this.H = H;
      this.k = W * 0.5;
      this.horizonY = H * HORIZON;
      this.drawN = level >= 2 ? 180 : (level === 1 ? 150 : 105);
      this.fast = level === 0;
      this.fogGrad = null; this.skyGrad = null; this.groundGrad = null; this.hazeGrad = null; this.silhouette = null;
    },

    setCity: function (city) {
      this.city = city;
      this.weather = city.weather;
      this.silhouette = null; this.skyGrad = null; this.fogGrad = null; this.groundGrad = null;
      this.position = 0;
    },

    /* ---------- شكل الطريق ---------- */
    curveAt: function (i) {
      var c = this.city.curve;
      var f1 = c.f1 * 0.55;
      return c.amp * 2.1 * (Math.sin(i * f1 + c.seed) + 0.42 * Math.sin(i * c.f2 + c.seed * 2.3));
    },
    yAt: function (i) {
      var h = this.city.hill;
      return h.amp * (Math.sin(i * h.f1 + h.seed) * 0.7 + Math.sin(i * h.f1 * 2.3 + h.seed) * 0.3);
    },

    /* ---------- رسم ---------- */
    render: function (ctx, st) {
      var W = this.W, H = this.H, k = this.k, city = this.city;
      if (!city) return;
      var pos = this.position;
      var base = Math.floor(pos / SEG);
      var pct = (pos - base * SEG) / SEG;
      var playerY = lerp(this.yAt(base), this.yAt(base + 1), pct);
      var camY = playerY + CAM_H;
      var camX = st.playerU * ROAD_HALF;
      var x = 0, dx = -(this.curveAt(base) * pct);
      var maxy = H;
      var n, drawN = this.drawN;
      var segs = this.segs;

      /* ---- المرور الأول: إسقاط المقاطع ---- */
      for (n = 0; n < drawN; n++) {
        var idx = base + n;
        var z1 = idx * SEG - pos;
        var z2 = z1 + SEG;
        var s1 = CAM_DEPTH / Math.max(z1, 1);
        var s2 = CAM_DEPTH / Math.max(z2, 1);
        var cx1 = x - camX, cx2 = x + dx - camX;
        var cy1 = this.yAt(idx) - camY, cy2 = this.yAt(idx + 1) - camY;
        var seg = segs[n];
        seg.idx = idx;
        seg.x1 = W * 0.5 + s1 * cx1 * k;
        seg.y1 = this.horizonY - s1 * cy1 * k;
        seg.w1 = s1 * ROAD_HALF * k;
        seg.x2 = W * 0.5 + s2 * cx2 * k;
        seg.y2 = this.horizonY - s2 * cy2 * k;
        seg.w2 = s2 * ROAD_HALF * k;
        seg.s = s1;
        seg.z = z1;
        seg.ok = (z1 > CAM_DEPTH) && (seg.y2 < seg.y1) && (seg.y2 < maxy);
        seg.clip = maxy;
        if (seg.ok) maxy = seg.y2;
        x += dx;
        dx += this.curveAt(idx);
      }

      /* ---- خلفية: سما وفحة وسلاسل جبال ---- */
      this.drawSky(ctx, st);

      /* ---- الأرض (مسارين: فاتح وغامق) ---- */
      var groundFar = this.horizonY;
      ctx.beginPath();
      for (n = drawN - 1; n >= 0; n--) {
        var g = segs[n];
        if (!g.ok) continue;
        var half = (n & 2) ? 1 : 0;
        if (half) continue;
        ctx.moveTo(0, g.y2); ctx.lineTo(W, g.y2); ctx.lineTo(W, g.y1); ctx.lineTo(0, g.y1);
      }
      ctx.fillStyle = city.ground2;
      ctx.fill();
      ctx.beginPath();
      for (n = drawN - 1; n >= 0; n--) {
        var g2 = segs[n];
        if (!g2.ok) continue;
        if (!(n & 2)) continue;
        ctx.moveTo(0, g2.y2); ctx.lineTo(W, g2.y2); ctx.lineTo(W, g2.y1); ctx.lineTo(0, g2.y1);
      }
      ctx.fillStyle = city.ground;
      ctx.fill();

      /* ---- البحر على المدن الساحلية ---- */
      var seaCol = city.sea || (city.decor.indexOf('boat') >= 0 ? '#2f93c8' : null);
      if (seaCol) {
        var farX = null, farY = 0, nearX = 0, nearY = 0, got = false;
        ctx.beginPath();
        for (n = drawN - 1; n >= 0; n--) {
          var sw = segs[n];
          if (!sw.ok) continue;
          var sx1 = sw.x1 + sw.w1 * 2.35, sx2 = sw.x2 + sw.w2 * 2.35;
          if (!got) { farX = sx1; farY = sw.y1; ctx.moveTo(sx1, sw.y1); got = true; }
          ctx.lineTo(sx2, sw.y2);
          nearX = sx2; nearY = sw.y2;
        }
        if (got) {
          ctx.lineTo(W, nearY); ctx.lineTo(W, farY); ctx.closePath();
          var sg = ctx.createLinearGradient(0, farY, 0, nearY);
          sg.addColorStop(0, shadeHex(seaCol, 0.28));
          sg.addColorStop(0.55, seaCol);
          sg.addColorStop(1, shadeHex(seaCol, -0.22));
          ctx.fillStyle = sg;
          ctx.fill();
          /* خط الشط */
          ctx.strokeStyle = 'rgba(255,255,255,.30)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(farX, farY);
          for (n = drawN - 1; n >= 0; n--) {
            var s3 = segs[n];
            if (!s3.ok) continue;
            ctx.lineTo(s3.x2 + s3.w2 * 2.35, s3.y2);
          }
          ctx.stroke();
        }
      }

      /* ---- الأسفلت (مسارين) ---- */
      var roadCol = city.road;
      var wet = this.weather === 'rain';
      ctx.beginPath();
      for (n = drawN - 1; n >= 0; n--) {
        var a = segs[n];
        if (!a.ok || (n & 2)) continue;
        ctx.moveTo(a.x1 - a.w1, a.y1); ctx.lineTo(a.x1 + a.w1, a.y1);
        ctx.lineTo(a.x2 + a.w2, a.y2); ctx.lineTo(a.x2 - a.w2, a.y2);
      }
      ctx.fillStyle = roadCol;
      ctx.fill();
      ctx.beginPath();
      for (n = drawN - 1; n >= 0; n--) {
        var b = segs[n];
        if (!b.ok || !(n & 2)) continue;
        ctx.moveTo(b.x1 - b.w1, b.y1); ctx.lineTo(b.x1 + b.w1, b.y1);
        ctx.lineTo(b.x2 + b.w2, b.y2); ctx.lineTo(b.x2 - b.w2, b.y2);
      }
      ctx.fillStyle = wet ? shadeHex(roadCol, 0.08) : shadeHex(roadCol, -0.05);
      ctx.fill();

      /* ---- حواف الطريق (رمل/أبيض وأسود) ---- */
      if (!this.fast) {
        ctx.beginPath();
        for (n = drawN - 1; n >= 0; n--) {
          var r = segs[n];
          if (!r.ok) continue;
          var col = (n & 1) ? 1 : 0;
          if (!col) continue;
          var e1 = r.w1 * 0.032, e2 = r.w2 * 0.032;
          ctx.moveTo(r.x1 - r.w1, r.y1); ctx.lineTo(r.x1 - r.w1 + e1, r.y1);
          ctx.lineTo(r.x2 - r.w2 + e2, r.y2); ctx.lineTo(r.x2 - r.w2, r.y2);
          ctx.moveTo(r.x1 + r.w1, r.y1); ctx.lineTo(r.x1 + r.w1 - e1, r.y1);
          ctx.lineTo(r.x2 + r.w2 - e2, r.y2); ctx.lineTo(r.x2 + r.w2, r.y2);
        }
        ctx.fillStyle = 'rgba(240,240,235,0.85)';
        ctx.fill();
      }

      /* ---- خطوط الحارات ---- */
      ctx.beginPath();
      for (n = drawN - 1; n >= 0; n--) {
        var l = segs[n];
        if (!l.ok) continue;
        if ((l.idx & 3) > 1) continue;      /* شرطات */
        var lw1 = l.w1 * 0.012 + 0.4, lw2 = l.w2 * 0.012 + 0.4;
        for (var d = -1; d <= 1; d += 2) {
          var off1 = l.x1 + d * l.w1 * 0.3333, off2 = l.x2 + d * l.w2 * 0.3333;
          ctx.moveTo(off1 - lw1, l.y1); ctx.lineTo(off1 + lw1, l.y1);
          ctx.lineTo(off2 + lw2, l.y2); ctx.lineTo(off2 - lw2, l.y2);
        }
      }
      ctx.fillStyle = 'rgba(250,246,230,0.75)';
      ctx.fill();

      /* ---- الديكور على الجانبين + السيارات (من البعيد للقريب) ---- */
      this.drawSprites(ctx, st, base, drawN);

      /* ---- خطوط السرعة على الحواف ---- */
      if (!this.fast && st.speed > 18) {
        var k2 = clamp((st.speed - 18) / 40, 0, 1);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.05 + k2 * 0.16) + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (n = 2; n < 46; n++) {
          var q = segs[n];
          if (!q.ok) continue;
          var len = 6 + k2 * 26;
          ctx.moveTo(q.x1 - q.w1 * 1.04, q.y1);
          ctx.lineTo(q.x1 - q.w1 * 1.04, q.y1 + len);
          ctx.moveTo(q.x1 + q.w1 * 1.04, q.y1);
          ctx.lineTo(q.x1 + q.w1 * 1.04, q.y1 + len);
        }
        ctx.stroke();
      }

      /* ---- طقس + ضباب ---- */
      this.drawWeather(ctx, st);
      this.drawFog(ctx);
    },

    drawSky: function (ctx, st) {
      var W = this.W, H = this.H, city = this.city;
      if (!this.skyGrad) {
        var g = ctx.createLinearGradient(0, 0, 0, this.horizonY + 8);
        g.addColorStop(0, shadeHex(city.sky2, -0.22));
        g.addColorStop(0.62, city.sky2);
        g.addColorStop(1, city.sky);
        this.skyGrad = g;
        /* هالة غبار عند الأفق: بتفصل السما عن الأرض وبتخلي الزجاج يبان منظر */
        var hz = ctx.createLinearGradient(0, this.horizonY - this.H * 0.075, 0, this.horizonY + this.H * 0.02);
        hz.addColorStop(0, 'rgba(255,255,255,0)');
        hz.addColorStop(0.72, 'rgba(255,248,232,0.30)');
        hz.addColorStop(1, 'rgba(255,248,232,0)');
        this.hazeGrad = hz;
        var gg = ctx.createLinearGradient(0, this.horizonY, 0, H);
        gg.addColorStop(0, city.ground2);
        gg.addColorStop(1, shadeHex(city.ground, -0.1));
        this.groundGrad = gg;
      }
      ctx.fillStyle = this.skyGrad;
      ctx.fillRect(0, 0, W, this.horizonY + 10);
      ctx.fillStyle = this.groundGrad;
      ctx.fillRect(0, this.horizonY, W, H - this.horizonY);
      if (this.hazeGrad) {
        ctx.fillStyle = this.hazeGrad;
        ctx.fillRect(0, this.horizonY - this.H * 0.075, W, this.H * 0.095);
      }

      /* شمس */
      var sun = this.spr.get('sun|' + city.id);
      if (!sun) {
        sun = bake(220, 220, function (c) {
          var rg = c.createRadialGradient(110, 110, 6, 110, 110, 108);
          rg.addColorStop(0, 'rgba(255,250,225,1)');
          rg.addColorStop(0.18, 'rgba(255,236,170,0.95)');
          rg.addColorStop(0.5, 'rgba(255,210,130,0.30)');
          rg.addColorStop(1, 'rgba(255,200,120,0)');
          c.fillStyle = rg; c.beginPath(); c.arc(110, 110, 108, 0, 7); c.fill();
        });
        this.spr.set('sun|' + city.id, sun);
      }
      var sunY = this.horizonY - this.H * (this.weather === 'sun' ? 0.16 : 0.28);
      var sunR = this.W * (this.weather === 'sun' ? 0.55 : 0.30);
      ctx.globalAlpha = this.weather === 'sun' ? 0.95 : (this.weather === 'rain' ? 0.15 : 0.5);
      ctx.drawImage(sun, this.W * 0.62 - sunR / 2, sunY - sunR / 2, sunR, sunR);
      ctx.globalAlpha = 1;

      /* سيلويت المدينة عند الأفق */
      if (!this.silhouette) this.silhouette = this.bakeSilhouette(city);
      var sw = this.W * 2.2, sh = this.H * 0.16;
      var off = (-this.curveOffset * 0.25) % sw;
      ctx.globalAlpha = this.weather === 'dust' ? 0.35 : 0.72;
      for (var i = -1; i <= 1; i++) {
        ctx.drawImage(this.silhouette, off + i * sw - (sw - this.W) / 2, this.horizonY - sh + 2, sw, sh);
      }
      ctx.globalAlpha = 1;
    },

    bakeSilhouette: function (city) {
      var W = 512, H = 110;
      var cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      var c = cv.getContext('2d');
      var types = city.decor;
      c.fillStyle = shadeHex(city.sky2, -0.35);
      for (var i = 0; i < 26; i++) {
        var t = types[i % types.length];
        var x = (i / 26) * W + hash(i * 3.1) * 14;
        var w = 16 + hash(i * 7.7) * 26;
        var h = 22 + hash(i * 5.3) * 58;
        if (t === 'tower') { c.fillRect(x, H - h, w * 0.7, h); }
        else if (t === 'minaret') {
          c.fillRect(x, H - h, w * 0.42, h);
          c.beginPath(); c.moveTo(x - 3, H - h); c.lineTo(x + w * 0.21, H - h - 16); c.lineTo(x + w * 0.42 + 3, H - h); c.fill();
        } else if (t === 'palm') {
          c.fillRect(x + w * 0.2, H - h * 0.8, 3, h * 0.8);
          c.beginPath(); c.ellipse(x + w * 0.24, H - h * 0.8, w * 0.5, h * 0.16, 0, 0, 7); c.fill();
        } else if (t === 'pyramid') {
          c.beginPath(); c.moveTo(x - w * 0.3, H); c.lineTo(x + w * 0.2, H - h * 0.85); c.lineTo(x + w * 0.7, H); c.fill();
        } else if (t === 'dune' || t === 'hill') {
          c.beginPath(); c.ellipse(x, H, w * 0.8, h * 0.5, 0, Math.PI, 0); c.fill();
        } else if (t === 'boat') {
          c.fillRect(x, H - 8, w * 0.8, 5);
          c.beginPath(); c.moveTo(x + w * 0.4, H - 8); c.lineTo(x + w * 0.4, H - h * 0.5); c.lineTo(x + w * 0.7, H - 8); c.fill();
        } else {
          c.fillRect(x, H - h * 0.7, w, h * 0.7);
        }
      }
      return cv;
    },

    /* ---------- السبرايتات ---------- */
    drawSprites: function (ctx, st, base, drawN) {
      var segs = this.segs, W = this.W, k = this.k, city = this.city;
      var objs = st.objects || [];
      /* bucket: مقطع -> عناصر */
      var buckets = this._buckets || (this._buckets = []);
      var i, n;
      for (n = 0; n < drawN; n++) {
        if (!buckets[n]) buckets[n] = [];
        else buckets[n].length = 0;
      }
      for (i = 0; i < objs.length; i++) {
        var o = objs[i];
        var bi = Math.floor(o.z / SEG) - base;
        if (bi >= 0 && bi < drawN && buckets[bi]) buckets[bi].push(o);
      }
      /* ديكور ثابت لكل مقطع */
      for (n = drawN - 1; n >= 0; n--) {
        var seg = segs[n];
        if (!seg.ok) continue;
        /* ديكور الجانبين */
        var step = this.fast ? 7 : 4;
        if ((seg.idx % step) === 0) {
          for (var side = -1; side <= 1; side += 2) {
            var h1 = hash(seg.idx * 3.7 + side * 11.3);
            if (h1 > 0.72) continue;
            var dh = hash(seg.idx * 2.37 + (side > 0 ? 11.3 : 0));
            var type = dh < 0.18 ? null : city.decor[Math.floor(dh * 131) % city.decor.length];
            if (!type) continue;
            /* المراكب على الناحية اللي فيها البحر بس */
            if (type === 'boat' && side < 0 && (city.sea || city.decor.indexOf('boat') >= 0)) continue;
            var u = side * (1.35 + h1 * 1.9);
            this.blit(ctx, type, seg, u, h1, side);
          }
        }
        /* عناصر الطريق */
        var list = buckets[n];
        for (var j = 0; j < list.length; j++) {
          var ob = list[j];
          var u2 = ob.u;
          var sp = ob.sprite;
          var sx = seg.x1 + u2 * seg.w1;
          var scale = seg.s;
          var dw = ob.w * scale * k;
          var dh = dw * (ob.ar || 1);
          if (dw < 1.2) continue;
          var sy = seg.y1;
          var clipH = seg.clip ? Math.max(0, sy - seg.clip) : 0;
          if (clipH >= dh) continue;
          var img = sp;
          if (!img) continue;
          ctx.drawImage(img, sx - dw / 2, sy - dh, dw, dh - clipH < 1 ? 1 : dh - clipH);
          if (ob.blink) {
            var a = 0.35 + 0.35 * Math.sin(st.time * 14);
            ctx.globalAlpha = a;
            ctx.fillStyle = '#ffb020';
            ctx.beginPath();
            ctx.arc(sx + (ob.laneDir > 0 ? dw * 0.42 : -dw * 0.42), sy - dh * 0.45, Math.max(1.2, dw * 0.05), 0, 7);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
      }
    },

    blit: function (ctx, type, seg, u, seed, side) {
      var key = type;
      var img = this.spr.get(key);
      if (!img) {
        img = SPRITES[type] ? SPRITES[type]() : null;
        if (!img) return;
        this.spr.set(key, img);
      }
      var scale = seg.s;
      var wWorld = img.wu || 400;
      var dw = wWorld * scale * this.k;
      if (dw < 2) return;
      var dh = dw * (img.height / img.width);
      var sx = seg.x1 + u * seg.w1;
      var sy = seg.y1;
      if (sx < -dw || sx > this.W + dw) return;
      var clipH = seg.clip ? Math.max(0, sy - seg.clip) : 0;
      if (clipH >= dh) return;
      ctx.drawImage(img, sx - dw / 2, sy - dh, dw, dh - clipH);
    },

    /* ---------- طقس ---------- */
    drawWeather: function (ctx, st) {
      var W = this.W, H = this.H;
      var t = st.time || 0;
      if (this.weather === 'rain') {
        ctx.strokeStyle = 'rgba(190,215,235,0.45)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (var i = 0; i < this.rainX.length; i++) {
          var x = (this.rainX[i] * W + t * 40) % W;
          var y = (this.rainY[i] * H + t * 900 * this.rainL[i]) % H;
          var len = 14 + this.rainL[i] * 22;
          ctx.moveTo(x, y);
          ctx.lineTo(x - 5, y + len);
        }
        ctx.stroke();
      } else if (this.weather === 'dust') {
        for (var d = 0; d < this.dustX.length; d++) {
          var dxp = (this.dustX[d] * W + t * (120 * this.dustS[d])) % W;
          var dyp = this.horizonY + (this.dustY[d] * (H - this.horizonY) * 0.9);
          ctx.fillStyle = 'rgba(210,180,130,' + (0.10 + 0.16 * this.dustS[d]) + ')';
          ctx.fillRect(dxp, dyp, 3 + 7 * this.dustS[d], 1.6);
        }
      }
    },

    drawFog: function (ctx) {
      if (!this.fogGrad) {
        var g = ctx.createLinearGradient(0, this.horizonY - this.H * 0.10, 0, this.horizonY + this.H * 0.16);
        var a = this.weather === 'dust' ? 0.85 : (this.weather === 'rain' ? 0.5 : 0.28);
        g.addColorStop(0, rgbaHex(this.city.sky, a));
        g.addColorStop(0.55, rgbaHex(this.city.sky, a * 0.5));
        g.addColorStop(1, rgbaHex(this.city.sky, 0));
        this.fogGrad = g;
      }
      ctx.fillStyle = this.fogGrad;
      ctx.fillRect(0, this.horizonY - this.H * 0.10, this.W, this.H * 0.26);
    },

    /* موقع مركبة على الشاشة (للنيترو والشرر) */
    projectAt: function (z, u) {
      var base = Math.floor(this.position / SEG);
      var n = Math.floor(z / SEG) - base;
      if (n < 0 || n >= this.drawN) return null;
      var seg = this.segs[n];
      if (!seg || !seg.ok) return null;
      return { x: seg.x1 + u * seg.w1, y: seg.y1, s: seg.s };
    }
  };

  /* ---------- أدوات لون ---------- */
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shadeHex(hex, amt) {
    var rgb = hexToRgb(hex);
    var f = function (v) { return clamp(Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)), 0, 255); };
    return 'rgb(' + f(rgb[0]) + ',' + f(rgb[1]) + ',' + f(rgb[2]) + ')';
  }
  function rgbaHex(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  World.shadeHex = shadeHex;
  World.rgbaHex = rgbaHex;

  function bake(w, h, draw) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    draw(c, w, h);
    return trim(cv);
  }

  /* قص السبرايت على البكسلات المرسومة عشان يتنسخ بالحجم الصح */
  function trim(cv) {
    var w = cv.width, h = cv.height, data;
    try { data = cv.getContext('2d').getImageData(0, 0, w, h).data; } catch (e) { return cv; }
    var x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (var y = 0; y < h; y++) {
      var row = y * w * 4;
      for (var x = 0; x < w; x++) {
        if (data[row + x * 4 + 3]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return cv;
    var tw = x1 - x0 + 1, th = y1 - y0 + 1;
    var out = document.createElement('canvas');
    out.width = tw; out.height = th;
    out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th);
    out.wu = cv.wu;
    return out;
  }

  /* ============================================================
     سبرايتات مرسومة مرة واحدة (مفيش صور)
     ============================================================ */
  var SPRITES = {
    palm: function () {
      var cv = bake(120, 200, function (c) {
        c.strokeStyle = '#8b6a44'; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(58, 198); c.quadraticCurveTo(52, 120, 62, 60); c.stroke();
        for (var i = 0; i < 7; i++) {
          var a = -Math.PI / 2 + (i - 3) * 0.46;
          c.fillStyle = i % 2 ? '#3f8a52' : '#327a45';
          c.beginPath();
          c.moveTo(62, 58);
          c.quadraticCurveTo(62 + Math.cos(a) * 40, 58 + Math.sin(a) * 34 - 8, 62 + Math.cos(a) * 62, 58 + Math.sin(a) * 40 + 8);
          c.quadraticCurveTo(62 + Math.cos(a) * 40, 58 + Math.sin(a) * 30 + 8, 62, 62);
          c.fill();
        }
        c.fillStyle = '#7a5a38'; c.beginPath(); c.arc(62, 58, 6, 0, 7); c.fill();
      });
      cv.wu = 420; return cv;
    },
    house: function () {
      var cv = bake(160, 140, function (c) {
        c.fillStyle = '#d9c6a4'; c.fillRect(30, 62, 100, 76);
        c.fillStyle = '#c2ac89'; c.fillRect(30, 62, 100, 8);
        c.fillStyle = '#a5714a';
        c.beginPath(); c.moveTo(22, 62); c.lineTo(138, 62); c.lineTo(80, 26); c.closePath(); c.fill();
        c.fillStyle = '#5a4630'; c.fillRect(66, 96, 28, 42);
        c.fillStyle = '#6d7f96'; c.fillRect(40, 78, 18, 16); c.fillRect(102, 78, 18, 16);
      });
      cv.wu = 520; return cv;
    },
    minaret: function () {
      var cv = bake(110, 230, function (c) {
        c.fillStyle = '#e3d6bd'; c.fillRect(42, 44, 26, 186);
        c.fillStyle = '#cdbb9c'; c.fillRect(30, 100, 50, 8); c.fillRect(30, 150, 50, 8);
        c.fillStyle = '#3f8f7a';
        c.beginPath(); c.arc(55, 44, 15, Math.PI, 0); c.fill();
        c.beginPath(); c.moveTo(52, 30); c.lineTo(58, 30); c.lineTo(55, 8); c.fill();
        c.fillStyle = '#5a4630'; c.fillRect(50, 176, 10, 24);
        c.fillStyle = '#6d7f96'; c.fillRect(48, 118, 14, 16);
      });
      cv.wu = 300; return cv;
    },
    tower: function () {
      var cv = bake(140, 260, function (c) {
        c.fillStyle = '#b9c9df'; c.fillRect(46, 30, 50, 230);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(46, 30, 14, 230);
        c.fillStyle = 'rgba(44,58,82,.55)';
        for (var r = 0; r < 9; r++) c.fillRect(50, 40 + r * 24, 42, 5);
        c.fillStyle = '#93a4bc'; c.fillRect(68, 6, 5, 26);
      });
      cv.wu = 460; return cv;
    },
    dune: function () {
      var cv = bake(240, 110, function (c) {
        c.fillStyle = '#d9ab6c';
        c.beginPath(); c.ellipse(120, 108, 118, 76, 0, Math.PI, 0); c.fill();
        c.fillStyle = '#eccb90';
        c.beginPath(); c.ellipse(88, 108, 66, 48, 0, Math.PI, 0); c.fill();
      });
      cv.wu = 900; return cv;
    },
    hill: function () {
      var cv = bake(240, 170, function (c) {
        c.fillStyle = '#8f7d84';
        c.beginPath(); c.moveTo(0, 168); c.lineTo(96, 22); c.lineTo(196, 168); c.closePath(); c.fill();
        c.fillStyle = '#7a6a72';
        c.beginPath(); c.moveTo(96, 22); c.lineTo(196, 168); c.lineTo(240, 168); c.closePath(); c.fill();
        c.fillStyle = '#b9a7b6';
        c.beginPath(); c.moveTo(96, 22); c.lineTo(112, 56); c.lineTo(80, 56); c.closePath(); c.fill();
      });
      cv.wu = 1100; return cv;
    },
    arch: function () {
      var cv = bake(180, 170, function (c) {
        c.fillStyle = '#c9b190'; c.fillRect(24, 40, 34, 128);
        c.fillStyle = '#bda484'; c.fillRect(122, 40, 34, 128);
        c.fillStyle = '#d6bf9c'; c.fillRect(16, 24, 148, 22);
        c.fillStyle = 'rgba(60,45,30,.45)';
        c.beginPath(); c.arc(90, 118, 26, Math.PI, 0); c.fill();
        c.fillRect(64, 118, 52, 50);
      });
      cv.wu = 480; return cv;
    },
    boat: function () {
      var cv = bake(160, 130, function (c) {
        c.fillStyle = '#f2f4f8';
        c.beginPath(); c.moveTo(20, 92); c.lineTo(140, 92); c.lineTo(120, 112); c.lineTo(40, 112); c.closePath(); c.fill();
        c.fillStyle = '#ff7b5a';
        c.beginPath(); c.moveTo(78, 92); c.lineTo(78, 18); c.lineTo(122, 92); c.closePath(); c.fill();
        c.fillStyle = '#2f5a6e'; c.fillRect(30, 100, 100, 5);
      });
      cv.wu = 520; return cv;
    },
    pyramid: function () {
      var cv = bake(260, 190, function (c) {
        c.fillStyle = '#d3a25c';
        c.beginPath(); c.moveTo(20, 186); c.lineTo(150, 12); c.lineTo(240, 186); c.closePath(); c.fill();
        c.fillStyle = 'rgba(0,0,0,.14)';
        c.beginPath(); c.moveTo(150, 12); c.lineTo(240, 186); c.lineTo(150, 186); c.closePath(); c.fill();
        c.fillStyle = '#e2b976';
        c.beginPath(); c.moveTo(20, 186); c.lineTo(150, 12); c.lineTo(158, 26); c.lineTo(34, 186); c.closePath(); c.fill();
      });
      cv.wu = 1500; return cv;
    }
  };

  /* سيارات منظر خلفي (اللي إحنا شايفينه من الكابينة) */
  function trafficSprite(kind, color) {
    var key = 'traffic|' + kind + '|' + color;
    var hit = World.spr.get(key);
    if (hit) return hit;
    var sizes = { car: [120, 104], taxi: [124, 112], pickup: [132, 118], truck: [150, 140], bus: [150, 150] };
    var sz = sizes[kind] || sizes.car;
    var w = sz[0], h = sz[1];
    var cv = bake(w * 2, h * 2, function (c) {
      c.scale(2, 2);
      var bw = w * 0.84, bh = h * 0.58;
      var x = (w - bw) / 2, y = h - bh - 6;
      /* ظل */
      c.fillStyle = 'rgba(0,0,0,.30)';
      c.beginPath(); c.ellipse(w / 2, h - 5, bw * 0.55, 6, 0, 0, 7); c.fill();
      /* كاوتش */
      c.fillStyle = '#191c22';
      c.fillRect(x + bw * 0.06, h - 20, bw * 0.16, 16);
      c.fillRect(x + bw * 0.78, h - 20, bw * 0.16, 16);
      /* الجسم */
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x + 6, y + bh);
      c.lineTo(x + 2, y + bh * 0.42);
      c.quadraticCurveTo(x + bw * 0.5, y - 2, x + bw - 2, y + bh * 0.42);
      c.lineTo(x + bw - 6, y + bh);
      c.closePath(); c.fill();
      /* زجاج خلفي */
      c.fillStyle = 'rgba(150,190,220,.85)';
      c.beginPath();
      c.moveTo(x + bw * 0.20, y + bh * 0.42);
      c.quadraticCurveTo(x + bw * 0.5, y + bh * 0.10, x + bw * 0.80, y + bh * 0.42);
      c.closePath(); c.fill();
      /* شنطة */
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.fillRect(x + bw * 0.12, y + bh * 0.62, bw * 0.76, bh * 0.30);
      /* فوانيس */
      c.fillStyle = '#ff4b3a';
      c.fillRect(x + bw * 0.10, y + bh * 0.72, bw * 0.17, 7);
      c.fillRect(x + bw * 0.73, y + bh * 0.72, bw * 0.17, 7);
      c.fillStyle = 'rgba(255,90,70,.35)';
      c.fillRect(x + bw * 0.06, y + bh * 0.66, bw * 0.24, 16);
      c.fillRect(x + bw * 0.70, y + bh * 0.66, bw * 0.24, 16);
      /* نمرة */
      c.fillStyle = '#f2efe4';
      c.fillRect(x + bw * 0.42, y + bh * 0.80, bw * 0.16, 8);
      if (kind === 'taxi') {
        c.fillStyle = '#1b1b1b';
        c.fillRect(x + bw * 0.30, y - 10, bw * 0.40, 12);
        c.fillStyle = '#ffd54a';
        c.fillRect(x + bw * 0.34, y - 8, bw * 0.32, 7);
      }
      if (kind === 'truck' || kind === 'bus') {
        c.fillStyle = 'rgba(0,0,0,.20)';
        c.fillRect(x + 2, y + bh * 0.20, bw - 4, bh * 0.16);
      }
    });
    cv.wu = 190;
    World.spr.set(key, cv);
    return cv;
  }

  function coinSprite() {
    var hit = World.spr.get('coin');
    if (hit) return hit;
    var cv = bake(64, 64, function (c) {
      var g = c.createRadialGradient(26, 24, 3, 32, 32, 30);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.6, '#ffcf4a'); g.addColorStop(1, '#d99a1c');
      c.fillStyle = g; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.beginPath(); c.arc(32, 32, 20, 0, 7); c.stroke();
      c.fillStyle = '#8a5f10'; c.font = 'bold 24px system-ui'; c.textAlign = 'center'; c.fillText('$', 32, 41);
    });
    cv.wu = 90;
    World.spr.set('coin', cv);
    return cv;
  }

  function fuelSprite() {
    var hit = World.spr.get('fuel');
    if (hit) return hit;
    var cv = bake(70, 84, function (c) {
      c.fillStyle = '#2f7f4f'; c.fillRect(14, 18, 42, 60);
      c.fillStyle = '#3f9f63'; c.fillRect(18, 22, 34, 52);
      c.fillStyle = '#d8e8dc'; c.fillRect(28, 8, 14, 12);
      c.fillStyle = '#ffd54a'; c.font = 'bold 26px system-ui'; c.textAlign = 'center'; c.fillText('⛽', 35, 60);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.strokeRect(14, 18, 42, 60);
    });
    cv.wu = 120;
    World.spr.set('fuel', cv);
    return cv;
  }

  World.trafficSprite = trafficSprite;
  World.coinSprite = coinSprite;
  World.fuelSprite = fuelSprite;
  World.shade = shadeHex;
  World.rgba = rgbaHex;
  AD.World = World;
})();
