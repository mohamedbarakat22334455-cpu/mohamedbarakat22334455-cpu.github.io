/* ============================================================
   map.js — المدينة من فوق: شبكة شوارع حقيقية، تقاطعات، مباني،
   رصيف، محطات بنزين، ومحل التسليم. السواق بيمشي فيها حر.
   ============================================================ */
window.AD = window.AD || {};
(function () {
  'use strict';
  var AD = window.AD;
  var clamp = AD.util.clamp;

  var B = 84;        /* المسافة من شارع لشارع (متر) */
  var R = 15;        /* عرض الشارع العادي */
  var RM = 23;       /* عرض الشارع الرئيسي */
  var SW = 3.4;      /* الرصيف */
  var WALLGAP = 3.2; /* المسافة بين آخر رصيف والسور */
  var COLS = 12, ROWS = 9;

  /* الشوارع اللي على الحرف بتاعة حلقة المدينة كلها رئيسية */
  function halfW(i) { return (i % 4 === 0 || i === COLS || i === ROWS) ? RM / 2 : R / 2; }

  function rng(seed) {
    var s = Math.floor(Math.abs(seed) * 1e9) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }

  function parseColor(c) {
    if (typeof c !== 'string') return [0, 0, 0];
    if (c.charAt(0) === '#') {
      var h = c.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    var m = c.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var p = m[1].split(',');
      return [parseFloat(p[0]) || 0, parseFloat(p[1]) || 0, parseFloat(p[2]) || 0];
    }
    return [0, 0, 0];
  }
  function mix(a, b, t) {
    var A = parseColor(a), B = parseColor(b);
    return 'rgb(' + Math.round(A[0] * (1 - t) + B[0] * t) + ',' +
      Math.round(A[1] * (1 - t) + B[1] * t) + ',' +
      Math.round(A[2] * (1 - t) + B[2] * t) + ')';
  }

  /* ---------- بناء المدينة ---------- */
  function build(city, stage) {
    var rnd = rng(AD.util.hash(city.name.length * 13.7 + stage * 91.3 + city.id.length * 3.1) + 0.017);
    var map = {
      city: city, stage: stage,
      B: B, R: R, RM: RM, SW: SW, cols: COLS, rows: ROWS,
      blocks: [], stations: [], coins: [], dest: null,
      pxm: 5.0,
      ground: city.ground || '#e9c48d',
      ground2: city.ground2 || '#d9ae74',
      road: city.road || '#4a4f5c',
      accent: city.accent || '#e08a2e',
      seed: rnd
    };

    for (var i = 0; i < COLS; i++) {
      map.blocks[i] = [];
      for (var j = 0; j < ROWS; j++) {
        var x0 = i * B + halfW(i), x1 = (i + 1) * B - halfW(i + 1);
        var y0 = j * B + halfW(j), y1 = (j + 1) * B - halfW(j + 1);
        var bl = { i: i, j: j, x0: x0, y0: y0, x1: x1, y1: y1,
          cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, type: 'build', rects: [], shade: rnd() };
        map.blocks[i][j] = bl;
      }
    }

    var stSlots = [[2, 5], [6, 2], [9, 6]];
    for (var s = 0; s < stSlots.length; s++) {
      var b = map.blocks[stSlots[s][0]][stSlots[s][1]];
      if (!b) continue;
      b.type = 'lot';
      map.stations.push({ i: b.i, j: b.j, x: b.cx, y: b.cy, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, r: 24 });
    }

    var db = map.blocks[COLS - 2][1];
    db.type = 'dest';
    map.dest = { x: db.cx, y: db.y1, bx: db.cx, by: db.cy, block: db, r: 11 };

    for (i = 0; i < COLS; i++) {
      for (j = 0; j < ROWS; j++) {
        var bb = map.blocks[i][j];
        if (bb.type === 'lot' || bb.type === 'dest') continue;
        var r2 = rng(bb.cx * 0.37 + bb.cy * 1.13 + stage * 7.7);
        if (r2() < 0.10) { bb.type = 'park'; continue; }
        var ix = bb.x0 + SW, iy = bb.y0 + SW, iw = (bb.x1 - bb.x0) - SW * 2, ih = (bb.y1 - bb.y0) - SW * 2;
        if (iw < 12 || ih < 12) continue;
        var split = r2() < 0.5 ? 2 : 3;
        for (var kk = 0; kk < split; kk++) {
          var fw = iw / split;
          var rx = ix + kk * fw + 1.6, rw = fw - 3.2;
          var ry = iy + 1.6, rh = ih - 3.2;
          if (r2() < 0.35) { rh *= 0.62; }
          bb.rects.push({ x: rx, y: ry, w: rw, h: rh, hh: 0.35 + r2() * 0.65, tone: r2() });
        }
      }
    }

    var coins = [];
    for (var c = 0; c < 26; c++) {
      var vert = rnd() < 0.5;
      var li = 1 + Math.floor(rnd() * (vert ? COLS - 2 : ROWS - 2));
      var t = 0.2 + rnd() * 0.6;
      var cx2 = vert ? li * B : t * COLS * B;
      var cy2 = vert ? t * ROWS * B : li * B;
      if (vert) cx2 += (rnd() < 0.5 ? -3.4 : 3.4); else cy2 += (rnd() < 0.5 ? -3.4 : 3.4);
      coins.push({ x: cx2, y: cy2, got: false, ph: rnd() * 6.28 });
    }
    map.coins = coins;

    /* عربيات بتتحرك في الشوارع */
    map.traffic = [];
    var tcol = ['#d8dde5', '#5f7fbf', '#4f9a7a', '#d9a441', '#c86b52', '#8e8ea6', '#3d5a80', '#b8c2cf'];
    var tCount = Math.round(46 + stage * 5);
    var tBase = 5.8 + Math.min(2.4, stage * 0.16);
    for (var ti = 0; ti < tCount; ti++) {
      map.traffic.push({
        i: 1 + Math.floor(rnd() * (COLS - 1)),
        j: 1 + Math.floor(rnd() * (ROWS - 1)),
        dir: Math.floor(rnd() * 4),
        t: rnd(),
        speed: tBase + rnd() * 4.5,
        kind: rnd() < 0.18 ? 'bus' : 'car',
        color: tcol[Math.floor(rnd() * tcol.length)],
        cool: 0
      });
    }

    map.start = { x: 1.6 * B, y: (ROWS - 1) * B, heading: 0 };
    /* ما يبقاش فيه عربيات على دماغك أول ما تبدأ الجولة */
    if (map.traffic && map.traffic.length) {
      var keepT = [];
      for (var tk2 = 0; tk2 < map.traffic.length; tk2++) {
        var tp2 = trafficPos(map, map.traffic[tk2]);
        var ddx2 = tp2.x - map.start.x, ddy2 = tp2.y - map.start.y;
        if (ddx2 * ddx2 + ddy2 * ddy2 > 120 * 120) keepT.push(map.traffic[tk2]);
      }
      map.traffic = keepT;
    }
    map.w = COLS * B; map.h = ROWS * B;

    /* السور اللي بيقفل المدينة: بعد آخر رصيف بشوية،
       فآخر شارع بيبقى حلقة حوالين البلد كلها */
    map.wall = {
      x0: -halfW(0) - WALLGAP,
      y0: -halfW(0) - WALLGAP,
      x1: map.w + halfW(COLS) + WALLGAP,
      y1: map.h + halfW(ROWS) + WALLGAP
    };
    var wl = map.wall;

    /* صحرا بره السور: نخل وصخور عشان يبان إن المدينة خلصت */
    map.outside = [];
    for (var oi = 0; oi < 110; oi++) {
      var side = Math.floor(rnd() * 4);
      var off = 9 + rnd() * 62;
      var tt = rnd();
      var ox2, oy2;
      if (side === 0) { ox2 = wl.x0 + (wl.x1 - wl.x0) * tt; oy2 = wl.y0 - off; }
      else if (side === 1) { ox2 = wl.x0 + (wl.x1 - wl.x0) * tt; oy2 = wl.y1 + off; }
      else if (side === 2) { ox2 = wl.x0 - off; oy2 = wl.y0 + (wl.y1 - wl.y0) * tt; }
      else { ox2 = wl.x1 + off; oy2 = wl.y0 + (wl.y1 - wl.y0) * tt; }
      map.outside.push({ x: ox2, y: oy2, kind: rnd() < 0.5 ? 'palm' : 'rock', s: 0.75 + rnd() * 0.7 });
    }

    /* كتوف رمل بره السور عشان الصحرا ما تبقاش بقعة فاضية */
    map.dunes = [];
    for (var ui = 0; ui < 110; ui++) {
      var sd2 = Math.floor(rnd() * 4);
      var ofd = 16 + rnd() * 130;
      var tdd = rnd();
      var ux, uy;
      if (sd2 === 0) { ux = wl.x0 + (wl.x1 - wl.x0) * tdd; uy = wl.y0 - ofd; }
      else if (sd2 === 1) { ux = wl.x0 + (wl.x1 - wl.x0) * tdd; uy = wl.y1 + ofd; }
      else if (sd2 === 2) { ux = wl.x0 - ofd; uy = wl.y0 + (wl.y1 - wl.y0) * tdd; }
      else { ux = wl.x1 + ofd; uy = wl.y0 + (wl.y1 - wl.y0) * tdd; }
      map.dunes.push({ x: ux, y: uy, rx: 24 + rnd() * 62, ry: 8 + rnd() * 15, a: (rnd() - 0.5) * 0.5 });
    }

    /* صف نخل ورا السور عشان الحد يبان من بعيد */
    function palmRow(ax, ay, bx, by, nx, ny) {
      var len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
      for (var d = 5; d < len - 4; d += 22 + rnd() * 13) {
        var t3 = d / len;
        map.outside.push({
          x: ax + (bx - ax) * t3 + nx * (7 + rnd() * 9),
          y: ay + (by - ay) * t3 + ny * (7 + rnd() * 9),
          kind: rnd() < 0.82 ? 'palm' : 'rock',
          s: 0.8 + rnd() * 0.65
        });
      }
    }
    palmRow(wl.x0, wl.y0, wl.x1, wl.y0, 0, -1);
    palmRow(wl.x0, wl.y1, wl.x1, wl.y1, 0, 1);
    palmRow(wl.x0, wl.y0, wl.x0, wl.y1, -1, 0);
    palmRow(wl.x1, wl.y0, wl.x1, wl.y1, 1, 0);
    return map;
  }

  function surfaceAt(map, x, y) {
    var i = Math.round(x / B), j = Math.round(y / B);
    var dx = Math.abs(x - i * B), dy = Math.abs(y - j * B);
    if (dx <= halfW(i) || dy <= halfW(j)) return 'road';
    var bi = Math.floor(x / B), bj = Math.floor(y / B);
    var b = map.blocks[bi] && map.blocks[bi][bj];
    if (b) {
      if (b.type === 'lot') return 'lot';
      if (b.type === 'park') return 'park';
      if (b.type === 'dest') return 'dest';
      return 'block';
    }
    return 'road';
  }

  function collide(map, x, y, r) {
    var bi = Math.floor(x / B), bj = Math.floor(y / B);
    for (var di = -1; di <= 1; di++) {
      for (var dj = -1; dj <= 1; dj++) {
        var col = map.blocks[bi + di];
        var b = col && col[bj + dj];
        if (!b || !b.rects.length) continue;
        for (var k = 0; k < b.rects.length; k++) {
          var q = b.rects[k];
          var cx = clamp(x, q.x, q.x + q.w), cy = clamp(y, q.y, q.y + q.h);
          var dx = x - cx, dy = y - cy;
          if (dx * dx + dy * dy < r * r) return true;
        }
      }
    }
    return false;
  }

  function stationAt(map, x, y) {
    for (var i = 0; i < map.stations.length; i++) {
      var s = map.stations[i];
      var dx = x - s.x, dy = y - s.y;
      if (dx * dx + dy * dy < s.r * s.r) return s;
    }
    return null;
  }

  function coinAt(map, x, y, r) {
    for (var i = 0; i < map.coins.length; i++) {
      var c = map.coins[i];
      if (c.got) continue;
      var dx = x - c.x, dy = y - c.y;
      if (dx * dx + dy * dy < r * r) { c.got = true; return c; }
    }
    return null;
  }

  var DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  function trafficPos(map, c) {
    var B = map.B;
    var x = (c.i + DX[c.dir] * c.t) * B;
    var y = (c.j + DY[c.dir] * c.t) * B;
    var lane = 3.6;
    if (c.dir === 0) y += lane;
    else if (c.dir === 2) y -= lane;
    else if (c.dir === 1) x -= lane;
    else x += lane;
    return { x: x, y: y, a: Math.atan2(DY[c.dir], DX[c.dir]) };
  }

  /* مسار على شبكة الشوارع من العربية للمحل — عشان اللاعب يعرف يروح فين */
  function route(map, sx, sy, gx, gy) {
    var W2 = COLS + 1;
    var ci = Math.max(0, Math.min(COLS, Math.round(sx / B)));
    var cj = Math.max(0, Math.min(ROWS, Math.round(sy / B)));
    var gi = Math.max(0, Math.min(COLS, Math.round(gx / B)));
    var gj = Math.max(0, Math.min(ROWS, Math.round(gy / B)));
    var k0 = function (i, j) { return j * W2 + i; };
    var g = {}, f = {}, came = {}, closed = {}, open = [k0(ci, cj)];
    g[k0(ci, cj)] = 0;
    f[k0(ci, cj)] = Math.abs(gi - ci) + Math.abs(gj - cj);
    var guard = 0, goal = k0(gi, gj);
    while (open.length && guard++ < 600) {
      var bi = 0;
      for (var q = 1; q < open.length; q++) if (f[open[q]] < f[open[bi]]) bi = q;
      var cur = open.splice(bi, 1)[0];
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) break;
      var cxi = cur % W2, cyj = (cur - cxi) / W2;
      for (var d = 0; d < 4; d++) {
        var ni = cxi + DX[d], nj = cyj + DY[d];
        if (ni < 0 || ni > COLS || nj < 0 || nj > ROWS) continue;
        var nk = k0(ni, nj);
        if (closed[nk]) continue;
        var ng = g[cur] + 1;
        if (g[nk] === undefined || ng < g[nk]) {
          g[nk] = ng; f[nk] = ng + Math.abs(gi - ni) + Math.abs(gj - nj);
          came[nk] = cur;
          open.push(nk);
        }
      }
    }
    var pts = [], node = goal, hop = 0;
    while (node !== undefined && hop++ < 60) {
      var px = node % W2, py = (node - px) / W2;
      pts.push({ x: px * B, y: py * B });
      node = came[node];
    }
    pts.reverse();
    return { pts: pts, from: { x: sx, y: sy }, to: { x: gx, y: gy } };
  }

  function distToDest(map, x, y) {
    var dx = x - map.dest.x, dy = y - map.dest.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* الصحرا اللي بره السور */
  function drawOutside(ctx, map, k, ox, oy, W, H) {
    var w = map.wall;
    var X0 = w.x0 * k + ox, X1 = w.x1 * k + ox, Y0 = w.y0 * k + oy, Y1 = w.y1 * k + oy;
    var sand = mix(map.ground, '#a3703a', 0.46);
    ctx.fillStyle = sand;
    if (Y0 > 0) ctx.fillRect(0, 0, W, Math.min(Y0, H));
    if (Y1 < H) ctx.fillRect(0, Math.max(0, Y1), W, H - Math.max(0, Y1));
    if (X0 > 0) ctx.fillRect(0, 0, Math.min(X0, W), H);
    if (X1 < W) ctx.fillRect(Math.max(0, X1), 0, W - Math.max(0, X1), H);

    /* كل الرسم الجاي بره السور بس */
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.rect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.clip('evenodd');

    var dunes = map.dunes || [];
    for (var di = 0; di < dunes.length; di++) {
      var du = dunes[di];
      var ux2 = du.x * k + ox, uy2 = du.y * k + oy;
      if (ux2 < -500 || ux2 > W + 500 || uy2 < -260 || uy2 > H + 260) continue;
      ctx.fillStyle = 'rgba(146,100,54,.15)';
      ctx.beginPath(); ctx.ellipse(ux2, uy2, du.rx * k, du.ry * k, du.a, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(219,183,128,.17)';
      ctx.beginPath();
      ctx.ellipse(ux2 - du.rx * k * 0.10, uy2 - du.ry * k * 0.52, du.rx * k * 0.74, du.ry * k * 0.42, du.a, 0, 6.3);
      ctx.fill();
    }

    var list = map.outside || [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      var px = o.x * k + ox, py = o.y * k + oy;
      if (px < -40 || px > W + 40 || py < -40 || py > H + 40) continue;
      if (o.kind === 'palm') {
        var cw = 2.1 * k * o.s;
        ctx.fillStyle = 'rgba(92,60,28,.26)';
        ctx.beginPath(); ctx.ellipse(px + cw * 0.22, py + cw * 0.28, cw * 0.92, cw * 0.80, 0, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#3d7a49';
        ctx.lineWidth = Math.max(1.2, 0.34 * k);
        ctx.beginPath();
        for (var f = 0; f < 6; f++) {
          var af = f * 1.0472 + o.s * 2.1;
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(af) * cw, py + Math.sin(af) * cw);
        }
        ctx.stroke();
        ctx.fillStyle = '#2f6b3d';
        ctx.beginPath(); ctx.arc(px, py, cw * 0.26, 0, 6.3); ctx.fill();
      } else {
        var rr2 = 1.5 * k * o.s;
        ctx.fillStyle = 'rgba(112,84,50,.50)';
        ctx.beginPath(); ctx.ellipse(px + rr2 * 0.3, py + rr2 * 0.34, rr2, rr2 * 0.74, 0.4, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(170,134,90,.80)';
        ctx.beginPath(); ctx.ellipse(px, py, rr2 * 0.84, rr2 * 0.62, 0.4, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(210,180,138,.70)';
        ctx.beginPath(); ctx.ellipse(px - rr2 * 0.22, py - rr2 * 0.22, rr2 * 0.42, rr2 * 0.30, 0.4, 0, 6.3); ctx.fill();
      }
    }
    ctx.restore();
  }

  /* السور نفسه: حيطة واطية بعمود كل عشر متر */
  function drawWall(ctx, map, k, ox, oy, W, H) {
    var w = map.wall;
    var X0 = w.x0 * k + ox, X1 = w.x1 * k + ox, Y0 = w.y0 * k + oy, Y1 = w.y1 * k + oy;
    if (X1 < -40 || X0 > W + 40 || Y1 < -40 || Y0 > H + 40) return;
    var t = Math.max(3, 0.9 * k);
    ctx.save();
    ctx.strokeStyle = 'rgba(56,38,20,.32)';
    ctx.lineWidth = t;
    ctx.strokeRect(X0 + 2, Y0 + 3, X1 - X0, Y1 - Y0);
    ctx.strokeStyle = '#a29886';
    ctx.lineWidth = t;
    ctx.strokeRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.strokeStyle = 'rgba(255,255,255,.40)';
    ctx.lineWidth = Math.max(1, t * 0.28);
    ctx.strokeRect(X0, Y0 - t * 0.22, X1 - X0, Y1 - Y0);

    var step = 10 * k, pT = Math.max(2.6, 1.2 * k);
    ctx.fillStyle = '#7c7365';
    var gx0 = Math.max(X0, -20), gx1 = Math.min(X1, W + 20);
    var gy0 = Math.max(Y0, -20), gy1 = Math.min(Y1, H + 20);
    var x, y;
    if (Y0 > -30) { for (x = Math.ceil(gx0 / step) * step; x <= gx1; x += step) ctx.fillRect(x - pT / 2, Y0 - pT / 2, pT, pT); }
    if (Y1 < H + 30) { for (x = Math.ceil(gx0 / step) * step; x <= gx1; x += step) ctx.fillRect(x - pT / 2, Y1 - pT / 2, pT, pT); }
    if (X0 > -30) { for (y = Math.ceil(gy0 / step) * step; y <= gy1; y += step) ctx.fillRect(X0 - pT / 2, y - pT / 2, pT, pT); }
    if (X1 < W + 30) { for (y = Math.ceil(gy0 / step) * step; y <= gy1; y += step) ctx.fillRect(X1 - pT / 2, y - pT / 2, pT, pT); }
    ctx.restore();
  }

  /* ---------- الطبقة الثابتة من المدينة ---------- */
  function paintStatic(ctx, map, k, ox, oy, W, H, st) {
    var x0 = -ox / k, x1 = (W - ox) / k;
    var y0 = -oy / k, y1 = (H - oy) / k;

    ctx.fillStyle = map.ground;
    ctx.fillRect(0, 0, W, H);

    var i0 = Math.max(0, Math.floor(x0 / B) - 1), i1 = Math.min(COLS, Math.ceil(x1 / B) + 1);
    var j0 = Math.max(0, Math.floor(y0 / B) - 1), j1 = Math.min(ROWS, Math.ceil(y1 / B) + 1);

    ctx.fillStyle = map.road;
    for (var i = i0; i <= i1; i++) {
      var hw = halfW(i);
      ctx.fillRect(i * B * k + ox - hw * k, 0, hw * 2 * k, H);
    }
    for (var j = j0; j <= j1; j++) {
      var hw2 = halfW(j);
      ctx.fillRect(0, j * B * k + oy - hw2 * k, W, hw2 * 2 * k);
    }

    for (i = i0; i < i1; i++) {
      for (j = j0; j < j1; j++) {
        var b = map.blocks[i][j];
        if (!b) continue;
        var bx = b.x0 * k + ox, by = b.y0 * k + oy;
        var bw = (b.x1 - b.x0) * k, bh = (b.y1 - b.y0) * k;
        /* ظل البلوك على الأسفلت */
        ctx.fillStyle = 'rgba(16,22,32,.20)';
        ctx.fillRect(bx - SW * k + 1.5, by - SW * k + 2.5, bw + SW * 2 * k, bh + SW * 2 * k);
        ctx.fillStyle = mix(map.ground2, '#e9edf2', 0.55);
        ctx.fillRect(bx - SW * k, by - SW * k, bw + SW * 2 * k, bh + SW * 2 * k);
        ctx.strokeStyle = 'rgba(30,36,46,.28)';
        ctx.lineWidth = Math.max(1, 0.18 * k);
        ctx.strokeRect(bx - SW * k, by - SW * k, bw + SW * 2 * k, bh + SW * 2 * k);
        if (b.type === 'park') {
          ctx.fillStyle = mix('#3f7a4a', map.ground2, 0.25 + b.shade * 0.15);
          ctx.fillRect(bx, by, bw, bh);
          var tr = rng(b.cx * 0.71 + b.cy * 1.37);
          for (var tt = 0; tt < 5; tt++) {
            var tx = bx + (0.18 + tr() * 0.64) * bw, ty = by + (0.18 + tr() * 0.64) * bh;
            ctx.fillStyle = 'rgba(22,58,34,.35)';
            ctx.beginPath(); ctx.arc(tx + 1.5, ty + 1.8, 5.5, 0, 6.3); ctx.fill();
            ctx.fillStyle = '#2f6b3d';
            ctx.beginPath(); ctx.arc(tx, ty, 5.2, 0, 6.3); ctx.fill();
          }
        } else if (b.type === 'lot') {
          /* ساحة المحطة: أسفلت غامق بدل البلوك الرمادي الفاتح */
          ctx.fillStyle = mix(map.road, '#141922', 0.35);
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = 'rgba(255,255,255,.20)';
          ctx.lineWidth = Math.max(1, 0.3 * k);
          ctx.strokeRect(bx + 1.1 * k, by + 1.1 * k, bw - 2.2 * k, bh - 2.2 * k);
        } else {
          ctx.fillStyle = b.type === 'dest' ? mix(map.ground2, map.accent, 0.18) : mix(map.ground2, '#000000', 0.06 + b.shade * 0.08);
          ctx.fillRect(bx, by, bw, bh);
        }
      }
    }

    ctx.strokeStyle = 'rgba(255,255,255,.42)';
    ctx.lineWidth = Math.max(1, 0.22 * k);
    ctx.setLineDash([2.6 * k, 3.4 * k]);
    for (i = i0; i <= i1; i++) {
      var xx = i * B * k + ox;
      if (xx < -20 || xx > W + 20) continue;
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, H); ctx.stroke();
    }
    for (j = j0; j <= j1; j++) {
      var yy = j * B * k + oy;
      if (yy < -20 || yy > H + 20) continue;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
    }
    ctx.setLineDash([]);

    /* خطوط عبور المشاة عند التقاطعات */
    ctx.fillStyle = 'rgba(246,248,250,.42)';
    for (i = Math.max(1, i0); i <= Math.min(COLS - 1, i1); i++) {
      for (j = Math.max(1, j0); j <= Math.min(ROWS - 1, j1); j++) {
        var cxp = i * B * k + ox, cyp = j * B * k + oy;
        if (cxp < -160 || cxp > W + 160 || cyp < -160 || cyp > H + 160) continue;
        var hwi = halfW(i) * k, hwj = halfW(j) * k;
        var sw2 = Math.max(1, 0.5 * k), stp = Math.max(2, 1.0 * k), band = 3.0 * k, edge = 0.7 * k;
        var xx2, yy2;
        for (xx2 = -hwi + edge; xx2 < hwi - edge - sw2; xx2 += stp) {
          ctx.fillRect(cxp + xx2, cyp - hwj - band - edge, sw2, band);
          ctx.fillRect(cxp + xx2, cyp + hwj + edge, sw2, band);
        }
        for (yy2 = -hwj + edge; yy2 < hwj - edge - sw2; yy2 += stp) {
          ctx.fillRect(cxp - hwi - band - edge, cyp + yy2, band, sw2);
          ctx.fillRect(cxp + hwi + edge, cyp + yy2, band, sw2);
        }
      }
    }

    for (i = i0; i < i1; i++) {
      for (j = j0; j < j1; j++) {
        var bb = map.blocks[i][j];
        if (!bb || !bb.rects.length) continue;
        for (var q = 0; q < bb.rects.length; q++) {
          var r = bb.rects[q];
          var rx = r.x * k + ox, ry = r.y * k + oy, rw = r.w * k, rh = r.h * k;
          if (rx > W || ry > H || rx + rw < 0 || ry + rh < 0) continue;
          var lift = 3 + r.hh * 6;
          ctx.fillStyle = 'rgba(0,0,0,.30)';
          ctx.fillRect(rx + 2.6, ry + 3.2, rw, rh);
          var pal = b.pal || (b.pal = [
            mix('#c6c0b2', map.accent, 0.10),
            mix('#ded7c6', '#ffffff', 0.28),
            mix('#cbc3b1', map.accent, 0.46),
            mix('#b3ada0', map.accent, 0.18),
            mix('#e7e0d1', '#ffffff', 0.10),
            mix('#cfc7b6', '#7f8a96', 0.30)
          ]);
          var base = pal[Math.floor(r.tone * pal.length) % pal.length];
          ctx.fillStyle = base;
          ctx.fillRect(rx, ry, rw, rh);
          ctx.fillStyle = mix(base, '#ffffff', 0.12);
          ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
          /* حافة النور (فوق وشمال) وحافة الظل (تحت ويمين) */
          ctx.fillStyle = 'rgba(255,255,255,.34)';
          ctx.fillRect(rx, ry, rw, Math.max(1, 0.5 * k));
          ctx.fillRect(rx, ry, Math.max(1, 0.5 * k), rh);
          ctx.fillStyle = 'rgba(20,26,36,.18)';
          ctx.fillRect(rx, ry + rh - Math.max(1, 0.6 * k), rw, Math.max(1, 0.6 * k));
          ctx.fillRect(rx + rw - Math.max(1, 0.6 * k), ry, Math.max(1, 0.6 * k), rh);
          if (rw > 34 && rh > 30) {
            var cols = Math.max(2, Math.round(rw / 24)), rows = Math.max(2, Math.round(rh / 24));
            var gx = (rw - 10) / cols, gy = (rh - 10) / rows;
            ctx.fillStyle = 'rgba(40,54,72,.20)';
            for (var wx = 0; wx < cols; wx++) {
              for (var wy = 0; wy < rows; wy++) {
                ctx.fillRect(rx + 6 + wx * gx, ry + 6 + wy * gy, gx * 0.44, gy * 0.38);
              }
            }
          }
          if (rw > 26 && rh > 22) {
            var rr2 = rng(rx * 0.91 + ry * 1.27);
            var nDet = 1 + Math.floor(rr2() * 2);
            for (var de = 0; de < nDet; de++) {
              var dw2 = 3 + rr2() * 6, dh2 = 3 + rr2() * 6;
              var dx2 = rx + 6 + rr2() * (rw - 12 - dw2), dy2 = ry + 6 + rr2() * (rh - 12 - dh2);
              ctx.fillStyle = 'rgba(30,38,50,.20)';
              ctx.fillRect(dx2, dy2, dw2, dh2);
              ctx.strokeStyle = 'rgba(30,38,50,.22)';
              ctx.lineWidth = 1;
              ctx.strokeRect(dx2, dy2, dw2, dh2);
            }
          }
          if (rw > 40 && rh > 34) {
            var tr2 = rng(rx * 0.57 + ry * 1.93);
            var tanks = 1 + Math.floor(tr2() * 2);
            for (var tk = 0; tk < tanks; tk++) {
              var tkx = rx + 10 + tr2() * (rw - 26), tky = ry + 10 + tr2() * (rh - 26);
              var trr = 2.2 * k * (0.8 + tr2() * 0.5);
              ctx.fillStyle = 'rgba(30,38,50,.30)';
              ctx.beginPath(); ctx.arc(tkx + 1.2, tky + 1.6, trr, 0, 6.3); ctx.fill();
              ctx.fillStyle = '#9aa3ad';
              ctx.beginPath(); ctx.arc(tkx, tky, trr, 0, 6.3); ctx.fill();
              ctx.fillStyle = 'rgba(255,255,255,.35)';
              ctx.beginPath(); ctx.arc(tkx - trr * 0.25, tky - trr * 0.28, trr * 0.45, 0, 6.3); ctx.fill();
            }
          }
          ctx.fillStyle = mix(base, '#000000', 0.22);
          ctx.fillRect(rx, ry + rh - lift, rw, lift);
          ctx.strokeStyle = 'rgba(24,30,40,.35)';
          ctx.lineWidth = Math.max(1, 0.16 * k);
          ctx.strokeRect(rx, ry, rw, rh);
        }
      }
    }

    /* عربيات واقفة على جنب الشارع */
    for (i = i0; i < i1; i++) {
      for (j = j0; j < j1; j++) {
        var pb = map.blocks[i][j];
        if (!pb || pb.type === 'lot') continue;
        var pr2 = rng(pb.cx * 0.43 + pb.cy * 1.71 + 3.3);
        if (pr2() > 0.55) continue;
        var horiz = pr2() < 0.5;
        var px3, py3, ang3;
        if (horiz) { px3 = pb.x0 + pr2() * (pb.x1 - pb.x0); py3 = pb.y1 + SW * 1.6; ang3 = 0; }
        else { px3 = pb.x1 + SW * 1.6; py3 = pb.y0 + pr2() * (pb.y1 - pb.y0); ang3 = Math.PI / 2; }
        var sx3 = px3 * k + ox, sy3 = py3 * k + oy;
        if (sx3 < -20 || sx3 > W + 20 || sy3 < -20 || sy3 > H + 20) continue;
        var cols2 = ['#c9d2dd', '#8fa6c2', '#d8b06a', '#a9b7a0', '#c07d6a', '#6f7f96'];
        ctx.save();
        ctx.translate(sx3, sy3); ctx.rotate(ang3);
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.fillRect(-10, -4.5, 20, 10);
        ctx.fillStyle = cols2[Math.floor(pr2() * cols2.length)];
        ctx.fillRect(-11, -5, 22, 10);
        ctx.fillStyle = 'rgba(24,32,44,.55)';
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      }
    }

    /* ديكور المدينة: نخل، مآذن، بيوت — على الرصيف حوالين البلوكات */
    var decor = (map.city.decor || []);
    if (decor.length) {
      for (i = i0; i < i1; i++) {
        for (j = j0; j < j1; j++) {
          var db2 = map.blocks[i][j];
          if (!db2 || db2.type === 'lot') continue;
          var dr = rng(db2.cx * 1.91 + db2.cy * 0.53 + 7.7);
          var kind = decor[Math.floor(dr() * decor.length) % decor.length];
          var n = 2 + Math.floor(dr() * 2.6);
          for (var dd = 0; dd < n; dd++) {
            var side2 = Math.floor(dr() * 4);
            var px2, py2;
            if (side2 === 0) { px2 = db2.x0 + dr() * (db2.x1 - db2.x0); py2 = db2.y0 - SW * 0.5; }
            else if (side2 === 1) { px2 = db2.x0 + dr() * (db2.x1 - db2.x0); py2 = db2.y1 + SW * 0.5; }
            else if (side2 === 2) { px2 = db2.x0 - SW * 0.5; py2 = db2.y0 + dr() * (db2.y1 - db2.y0); }
            else { px2 = db2.x1 + SW * 0.5; py2 = db2.y0 + dr() * (db2.y1 - db2.y0); }
            var sx2 = px2 * k + ox, sy2 = py2 * k + oy;
            if (sx2 < -30 || sx2 > W + 30 || sy2 < -30 || sy2 > H + 30) continue;
            if (kind === 'palm') {
              ctx.fillStyle = 'rgba(20,40,26,.30)';
              ctx.beginPath(); ctx.arc(sx2 + 1.6, sy2 + 2, 4.6, 0, 6.3); ctx.fill();
              ctx.strokeStyle = '#6b5334'; ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.moveTo(sx2, sy2 + 2); ctx.lineTo(sx2, sy2 - 3); ctx.stroke();
              ctx.fillStyle = '#2f7a45';
              ctx.beginPath(); ctx.arc(sx2, sy2 - 4, 5.4, 0, 6.3); ctx.fill();
            } else if (kind === 'minaret') {
              ctx.fillStyle = 'rgba(20,26,36,.28)';
              ctx.fillRect(sx2 - 1.5, sy2 - 6, 4, 12);
              ctx.fillStyle = mix('#e8e2d2', map.accent, 0.25);
              ctx.fillRect(sx2 - 2.5, sy2 - 9, 5, 12);
              ctx.beginPath(); ctx.arc(sx2, sy2 - 9, 2.6, 0, 6.3); ctx.fill();
            } else if (kind === 'house') {
              ctx.fillStyle = 'rgba(20,26,36,.26)';
              ctx.fillRect(sx2 - 3.5, sy2 - 3.5, 8, 8);
              ctx.fillStyle = mix('#efe6d2', map.accent, 0.18);
              ctx.fillRect(sx2 - 4.5, sy2 - 4.5, 8, 8);
            } else if (kind === 'pyramid') {
              ctx.fillStyle = 'rgba(120,96,58,.55)';
              ctx.beginPath();
              ctx.moveTo(sx2, sy2 - 8); ctx.lineTo(sx2 + 7, sy2 + 4); ctx.lineTo(sx2 - 7, sy2 + 4);
              ctx.closePath(); ctx.fill();
            } else if (kind === 'boat') {
              ctx.fillStyle = '#e8eef4';
              ctx.beginPath();
              ctx.moveTo(sx2 - 6, sy2); ctx.lineTo(sx2 + 6, sy2); ctx.lineTo(sx2 + 3, sy2 + 4); ctx.lineTo(sx2 - 3, sy2 + 4);
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = map.accent;
              ctx.fillRect(sx2 - 0.6, sy2 - 7, 1.2, 7);
            }
          }
        }
      }
    }

    for (var s = 0; s < map.stations.length; s++) {
      var stn = map.stations[s];
      var sx = stn.x * k + ox, sy = stn.y * k + oy;
      if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) continue;

      /* خطوط الدخول والخروج على حرف الساحة */
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      for (var lz = -1; lz <= 1; lz++) {
        ctx.fillRect(sx - 0.4 * k + lz * 9.4 * k, sy + 11.4 * k, 0.8 * k, 6.0 * k);
      }

      /* الطرمبات: قاعدة غامقة وجسم فاتح وشريط بلون المدينة */
      for (var p = -1; p <= 1; p++) {
        var px = sx + p * 8.6 * k;
        ctx.fillStyle = 'rgba(0,0,0,.38)';
        ctx.fillRect(px - 1.5 * k + 0.7 * k, sy - 4.2 * k + 0.9 * k, 3.0 * k, 8.4 * k);
        ctx.fillStyle = '#e6eaef';
        ctx.fillRect(px - 1.5 * k, sy - 4.2 * k, 3.0 * k, 8.4 * k);
        ctx.fillStyle = '#2c333d';
        ctx.fillRect(px - 0.9 * k, sy - 2.4 * k, 1.8 * k, 3.0 * k);
        ctx.fillStyle = map.accent;
        ctx.fillRect(px - 1.5 * k, sy - 4.2 * k, 3.0 * k, 0.9 * k);
      }

      /* مظلة شفافة فوق الطرمبات: سقف، مش لوح أبيض */
      ctx.fillStyle = 'rgba(0,0,0,.30)';
      ctx.fillRect(sx - 15 * k + 1.3 * k, sy - 8.2 * k + 1.9 * k, 30 * k, 16.4 * k);
      ctx.fillStyle = 'rgba(232,240,248,.20)';
      ctx.fillRect(sx - 15 * k, sy - 8.2 * k, 30 * k, 16.4 * k);
      ctx.strokeStyle = 'rgba(240,246,252,.42)';
      ctx.lineWidth = Math.max(1, 0.38 * k);
      ctx.strokeRect(sx - 15 * k, sy - 8.2 * k, 30 * k, 16.4 * k);
      ctx.fillStyle = map.accent;
      ctx.fillRect(sx - 15 * k, sy - 8.2 * k, 30 * k, 1.2 * k);

      /* كشك المحطة */
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.fillRect(sx + 16.9 * k, sy - 13.0 * k, 8.0 * k, 6.0 * k);
      ctx.fillStyle = mix('#e6dcc6', map.accent, 0.22);
      ctx.fillRect(sx + 16.5 * k, sy - 13.6 * k, 8.0 * k, 6.0 * k);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(sx + 16.5 * k, sy - 13.6 * k, 8.0 * k, 1.0 * k);
      ctx.strokeStyle = 'rgba(30,36,46,.30)';
      ctx.lineWidth = Math.max(1, 0.2 * k);
      ctx.strokeRect(sx + 16.5 * k, sy - 13.6 * k, 8.0 * k, 6.0 * k);
      ctx.fillStyle = map.accent;
      ctx.fillRect(sx + 19.7 * k, sy - 11.0 * k, 1.6 * k, 3.4 * k);

      /* لوحة السعر */
      ctx.fillStyle = 'rgba(0,0,0,.34)';
      ctx.fillRect(sx - 19.9 * k, sy - 8.2 * k, 0.9 * k, 5.4 * k);
      ctx.fillStyle = '#1e242d';
      ctx.fillRect(sx - 22.1 * k, sy - 12.4 * k, 5.2 * k, 4.0 * k);
      ctx.fillStyle = map.accent;
      ctx.fillRect(sx - 22.1 * k, sy - 12.4 * k, 5.2 * k, 0.9 * k);
    }

    if (map.wall) { drawOutside(ctx, map, k, ox, oy, W, H); drawWall(ctx, map, k, ox, oy, W, H); }
  
  }

  /* ---------- الحاجات اللي بتتحرك كل فريم ---------- */
  function drawDynamic(ctx, map, k, ox, oy, W, H, st) {
    /* عربيات المرور */
    for (var tv = 0; tv < (map.traffic || []).length; tv++) {
      var tc = map.traffic[tv];
      var tp = trafficPos(map, tc);
      var tx = tp.x * k + ox, ty = tp.y * k + oy;
      if (tx < -60 || tx > W + 60 || ty < -60 || ty > H + 60) continue;
      var L2 = (tc.kind === 'bus' ? 9.4 : 4.8) * k, W2 = (tc.kind === 'bus' ? 2.6 : 2.2) * k;
      ctx.save();
      ctx.translate(tx, ty); ctx.rotate(tp.a);
      ctx.fillStyle = 'rgba(0,0,0,.30)';
      ctx.fillRect(-L2 / 2 + 1.4, -W2 / 2 + 1.6, L2, W2);
      ctx.fillStyle = tc.color;
      ctx.fillRect(-L2 / 2, -W2 / 2, L2, W2);
      ctx.fillStyle = 'rgba(22,30,42,.78)';
      ctx.fillRect(-L2 * 0.10, -W2 * 0.34, L2 * (tc.kind === 'bus' ? 0.62 : 0.34), W2 * 0.68);
      if (tc.kind === 'bus') {
        ctx.fillStyle = 'rgba(255,255,255,.30)';
        ctx.fillRect(-L2 * 0.44, -W2 * 0.34, L2 * 0.30, W2 * 0.68);
      }
      ctx.restore();
    }
    for (var ci = 0; ci < map.coins.length; ci++) {
      var cn = map.coins[ci];
      if (cn.got) continue;
      var px = cn.x * k + ox, py = cn.y * k + oy;
      if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
      var pulse = 1 + 0.12 * Math.sin((st.time || 0) * 4 + cn.ph);
      ctx.fillStyle = 'rgba(255,201,77,.92)';
      ctx.beginPath(); ctx.arc(px, py, 1.5 * k * pulse, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,236,180,.9)';
      ctx.beginPath(); ctx.arc(px - 0.4 * k, py - 0.4 * k, 0.6 * k, 0, 6.3); ctx.fill();
    }

    if (map.dest) {
      var dxp = map.dest.x * k + ox, dyp = map.dest.y * k + oy;
      if (dxp > -300 && dxp < W + 300 && dyp > -300 && dyp < H + 300) {
        var pr = (9 + 2.5 * Math.sin((st.time || 0) * 3)) * k;
        ctx.strokeStyle = 'rgba(88,214,141,.9)';
        ctx.lineWidth = 0.7 * k;
        ctx.beginPath(); ctx.arc(dxp, dyp, pr, 0, 6.3); ctx.stroke();
        ctx.fillStyle = 'rgba(88,214,141,.20)';
        ctx.beginPath(); ctx.arc(dxp, dyp, pr, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#2f7d55';
        ctx.fillRect(dxp - 3 * k, dyp - 3 * k, 6 * k, 6 * k);
        ctx.fillStyle = '#8ef0b3';
        ctx.fillRect(dxp - 3 * k, dyp - 3 * k, 6 * k, 1.4 * k);
      }
    }
  }

  /* ---------- كاش بلاطات المدينة: الرسم الثابت بيتعمل مرة ويتنسخ ---------- */
  var TWM = 84;                 /* مقاس البلاطة بالمتر */
  var TC = { key: '', tiles: {}, order: [], max: 10, budget: 0 };

  function tileKey(tx, ty) { return tx + ',' + ty; }

  function tileReset(key) { TC.key = key; TC.tiles = {}; TC.order = []; }

  function tileTouch(kk) {
    var at = TC.order.indexOf(kk);
    if (at >= 0) TC.order.splice(at, 1);
    TC.order.push(kk);
    while (TC.order.length > TC.max) delete TC.tiles[TC.order.shift()];
  }

  function renderTile(map, k, ox, oy, W, H, st, tx, ty, tw, dpr) {
    var px = Math.round(tw * dpr);
    if (px < 16 || px > 1400) return null;
    var cv = document.createElement('canvas');
    cv.width = px; cv.height = px;
    var c2 = cv.getContext('2d', { alpha: false });
    /* لو أي حتة في البلاطة ما اتغطتش، تبان لون الأرض مش أسود */
    c2.fillStyle = map.ground || '#c9b98f';
    c2.fillRect(0, 0, px, px);
    var sx = tx * tw + ox, sy = ty * tw + oy;
    c2.setTransform(dpr, 0, 0, dpr, -sx * dpr, -sy * dpr);
    c2.beginPath(); c2.rect(sx, sy, tw, tw); c2.clip();
    paintStatic(c2, map, k, ox, oy, W, H, st);
    return cv;
  }

  var USE_TILES = true;
  function draw(ctx, map, cam, W, H, st) {
    var k = map.pxm;
    var ox = W / 2 - cam.x * k, oy = H / 2 - cam.y * k;
    var dpr = (st && st.dpr) || 1;
    if (!USE_TILES) { paintStatic(ctx, map, k, ox, oy, W, H, st); drawDynamic(ctx, map, k, ox, oy, W, H, st); return; }
    var lvl = (st && st.level) || 0;
    var tw = TWM * k;
    var key = (map.city && map.city.id) + '|' + map.stage + '|' + k + '|' + dpr + '|' + lvl;
    if (key !== TC.key) tileReset(key);
    TC.budget = 3;

    /* نقرب الإزاحة لبكسل الجهاز عشان البلاطات تترص من غير خطوط فاصلة */
    var oxr = Math.round(ox * dpr) / dpr, oyr = Math.round(oy * dpr) / dpr;
    var tx0 = Math.floor((0 - oxr) / tw), tx1 = Math.floor((W - oxr) / tw);
    var ty0 = Math.floor((0 - oyr) / tw), ty1 = Math.floor((H - oyr) / tw);
    /* عدد البلاطات اللي الشاشة محتاجاها فعلاً — لو الكاش أقل منها بيفضل يعيد الرسم كل فريم */
    var need = (tx1 - tx0 + 1) * (ty1 - ty0 + 1) + 4;
    TC.max = Math.max(12, Math.min(60, need));

    for (var ty = ty0; ty <= ty1; ty++) {
      for (var tx = tx0; tx <= tx1; tx++) {
        var kk = tileKey(tx, ty);
        var cv = TC.tiles[kk];
        if (!cv && TC.budget > 0) {
          cv = renderTile(map, k, oxr, oyr, W, H, st, tx, ty, tw, dpr);
          TC.budget--;
          if (cv) { TC.tiles[kk] = cv; tileTouch(kk); }
        }
        if (cv) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(cv, tx * tw + oxr, ty * tw + oyr, tw, tw);
        } else {
          /* البلاطة لسه مش جاهزة: نرسم الجزء ده على طول في الفريم الحالي */
          ctx.save();
          ctx.beginPath(); ctx.rect(tx * tw + oxr, ty * tw + oyr, tw, tw); ctx.clip();
          paintStatic(ctx, map, k, ox, oy, W, H, st);
          ctx.restore();
        }
      }
    }
    drawDynamic(ctx, map, k, ox, oy, W, H, st);
  }

  function drawCar(ctx, W, H, car, st) {
    var k = 5.0;
    ctx.save();
    ctx.translate(st.sx === undefined ? W / 2 : st.sx, st.sy === undefined ? H / 2 : st.sy);
    ctx.rotate(st.heading + (st.lean || 0) * 0.42);
    var L = 5.4 * k, Wd = 2.5 * k;
    ctx.fillStyle = 'rgba(0,0,0,.30)';
    ctx.beginPath();
    ctx.ellipse(0.5, 1.2, L * 0.52, Wd * 0.56, 0, 0, 6.3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(-L / 2 - 2, -Wd / 2 - 2, L + 4, Wd + 4, 3); }
    else { ctx.rect(-L / 2 - 2, -Wd / 2 - 2, L + 4, Wd + 4); }
    ctx.stroke();
    ctx.fillStyle = car.color || '#c8543a';
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(-L / 2, -Wd / 2, L, Wd, 2.4); }
    else { ctx.rect(-L / 2, -Wd / 2, L, Wd); }
    ctx.fill();
    ctx.fillStyle = 'rgba(20,28,40,.82)';
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(-L * 0.12, -Wd * 0.38, L * 0.34, Wd * 0.76, 1.4); }
    else { ctx.rect(-L * 0.12, -Wd * 0.38, L * 0.34, Wd * 0.76); }
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,214,.95)';
    ctx.fillRect(L / 2 - 1.2, -Wd * 0.40, 1.2, Wd * 0.22);
    ctx.fillRect(L / 2 - 1.2, Wd * 0.18, 1.2, Wd * 0.22);
    if (st.braking) {
      ctx.fillStyle = 'rgba(255,74,58,.95)';
      ctx.fillRect(-L / 2, -Wd * 0.42, 1.4, Wd * 0.26);
      ctx.fillRect(-L / 2, Wd * 0.16, 1.4, Wd * 0.26);
    }
    ctx.restore();
  }

  AD.Map = {
    build: build, draw: draw, drawCar: drawCar, surfaceAt: surfaceAt, trafficPos: trafficPos,
    collide: collide, stationAt: stationAt, coinAt: coinAt, distToDest: distToDest, route: route,
    setTiles: function (v) { USE_TILES = !!v; }, cacheInfo: function () { return { n: TC.order.length, max: TC.max, key: TC.key }; },
    B: B, SW: SW
  };
})();
