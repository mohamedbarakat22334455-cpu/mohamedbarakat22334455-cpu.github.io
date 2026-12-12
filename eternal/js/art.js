/* ETERNAL :: procedural art v2 — everything drawn here is original canvas work */
(function () {
  var E = window.E, ctx = E.ctx;
  var A = (E.art = {});
  var FONT = '"Noto Kufi Arabic","Noto Naskh Arabic","Segoe UI",system-ui,-apple-system,sans-serif';

  var textCache = {}, textScale = 0;
  function fontStr(size, weight) {
    return (weight || 400) + ' ' + size + 'px ' + FONT;
  }
  /* Arabic shaping + font fallback is expensive per frame, so each string is
     rendered once into a small canvas and then blitted. */
  A.text = function (t, x, y, size, color, weight, align, alpha, nocache) {
    var sc = E.dpr * E.scale;
    if (sc !== textScale) { textCache = {}; textScale = sc; }
    var a = align || 'center';
    if (nocache) {
      ctx.save();
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      ctx.fillStyle = color; ctx.font = fontStr(size, weight);
      ctx.textAlign = a; ctx.textBaseline = 'middle'; ctx.direction = 'rtl';
      ctx.fillText(t, x, y);
      ctx.restore();
      return;
    }
    var key = t + '|' + size + '|' + color + '|' + (weight || 400) + '|' + a;
    var ent = textCache[key];
    if (!ent) {
      ctx.save();
      ctx.font = fontStr(size, weight);
      var w = ctx.measureText(t).width;
      ctx.restore();
      var pad = 8;
      var cw = Math.ceil(w * sc) + pad * 2, chh = Math.ceil(size * 1.6 * sc) + pad * 2;
      var cvs = document.createElement('canvas');
      cvs.width = Math.max(2, cw); cvs.height = Math.max(2, chh);
      var g = cvs.getContext('2d');
      g.scale(sc, sc);
      g.font = fontStr(size, weight); g.fillStyle = color;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(t, cw / (2 * sc), chh / (2 * sc));
      ent = textCache[key] = { c: cvs, w: cvs.width / sc, h: cvs.height / sc };
    }
    /* nothing is allowed to run off the screen, whatever the string */
    var w = ent.w, hh = ent.h;
    if (w > E.W - 16) { var k = (E.W - 16) / w; w *= k; hh *= k; }
    var dx = a === 'right' ? x : (a === 'left' ? x - w : x - w / 2);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(ent.c, dx, y - hh / 2, w, hh);
    ctx.globalAlpha = 1;
  };

  A.rrect = function (x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  /* ---------- a carved flame glyph, used on the gate and the icon motif ---------- */
  A.flameGlyph = function (x, y, s, col, lw) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = col; ctx.lineWidth = lw || 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.bezierCurveTo(7, -4, 9, 1, 5, 7);
    ctx.bezierCurveTo(2, 11, -2, 11, -5, 7);
    ctx.bezierCurveTo(-9, 1, -6, -4, -2, -8);
    ctx.stroke();
    ctx.restore();
  };

  /* ================= ERA 1 — a corridor of stone ================= */
  A.pylon = function (g, cx, y, t) {
    // temple pylon: two tapered towers, cavetto cornice, dark doorway
    g.fillStyle = '#4a3420';
    g.beginPath(); g.moveTo(cx - 150, y + 150); g.lineTo(cx - 118, y - 60); g.lineTo(cx - 40, y - 60); g.lineTo(cx - 40, y + 150); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 150, y + 150); g.lineTo(cx + 118, y - 60); g.lineTo(cx + 40, y - 60); g.lineTo(cx + 40, y + 150); g.closePath(); g.fill();
    g.fillStyle = '#5b4026';
    g.fillRect(cx - 160, y - 74, 320, 16);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    for (var i = 0; i < 12; i++) g.fillRect(cx - 150 + i * 27, y - 72, 2, 12);
    // doorway
    g.fillStyle = 'rgba(6,3,2,0.96)';
    g.fillRect(cx - 38, y - 40, 76, 190);
    // carved registers on the towers
    for (var r = 0; r < 5; r++) {
      g.fillStyle = 'rgba(240,196,120,' + (0.10 + Math.random() * 0.10) + ')';
      g.fillRect(cx - 108, y - 40 + r * 26, 58, 2);
      g.fillRect(cx + 50, y - 40 + r * 26, 58, 2);
    }
    // flagpoles with pennants
    g.strokeStyle = 'rgba(180,140,90,0.7)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - 140, y - 74); g.lineTo(cx - 140, y - 150); g.stroke();
    g.beginPath(); g.moveTo(cx + 140, y - 74); g.lineTo(cx + 140, y - 150); g.stroke();
    g.fillStyle = 'rgba(200,60,40,0.55)';
    g.beginPath(); g.moveTo(cx - 140, y - 148); g.lineTo(cx - 118 + Math.sin(t) * 4, y - 138); g.lineTo(cx - 140, y - 126); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 140, y - 148); g.lineTo(cx + 162 + Math.sin(t + 1) * 4, y - 138); g.lineTo(cx + 140, y - 126); g.closePath(); g.fill();
  };

  A.pharaohBG = function (worldH) {
    var c = document.createElement('canvas');
    c.width = E.W; c.height = Math.ceil(worldH);
    var g = c.getContext('2d');
    // sand floor: warm, sunlit at the gate end
    var grd = g.createLinearGradient(0, 0, 0, worldH);
    grd.addColorStop(0, '#8a6134');
    grd.addColorStop(0.12, '#6b4726');
    grd.addColorStop(0.5, '#4a3018');
    grd.addColorStop(1, '#33200f');
    g.fillStyle = grd; g.fillRect(0, 0, E.W, worldH);
    // wind ripples in the sand
    g.strokeStyle = 'rgba(255,220,160,0.10)';
    for (var y = 0; y < worldH; y += 26) {
      g.beginPath();
      for (var x = 0; x <= E.W; x += 16) {
        var yy = y + Math.sin(x * 0.05 + y * 0.03) * 4;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
    for (var i = 0; i < 420; i++) {
      g.fillStyle = 'rgba(255,225,170,' + (Math.random() * 0.12) + ')';
      g.fillRect(Math.random() * E.W, Math.random() * worldH, 1.6, 1.6);
    }
    // ---- columns with papyrus capitals, both sides ----
    function column(x, y) {
      var cg = g.createLinearGradient(x - 24, 0, x + 24, 0);
      cg.addColorStop(0, '#3a2614');
      cg.addColorStop(0.4, '#8a6234');
      cg.addColorStop(1, '#2e1d0e');
      g.fillStyle = cg;
      g.fillRect(x - 20, y, 40, 200);
      // flutes
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 2;
      for (var f = -12; f <= 12; f += 8) { g.beginPath(); g.moveTo(x + f, y + 20); g.lineTo(x + f, y + 190); g.stroke(); }
      // papyrus capital
      g.fillStyle = '#9c713c';
      g.beginPath();
      g.moveTo(x - 20, y + 22); g.quadraticCurveTo(x - 34, y + 4, x - 30, y - 12);
      g.lineTo(x + 30, y - 12); g.quadraticCurveTo(x + 34, y + 4, x + 20, y + 22);
      g.closePath(); g.fill();
      // abacus
      g.fillStyle = '#5d4227';
      g.fillRect(x - 34, y - 20, 68, 10);
      // painted bands
      g.fillStyle = 'rgba(180,70,40,0.35)';
      g.fillRect(x - 30, y - 2, 60, 4);
      g.fillStyle = 'rgba(230,190,110,0.25)';
      g.fillRect(x - 30, y + 6, 60, 2);
      // torch bracket
      g.fillStyle = '#2a1c12';
      g.fillRect(x + (x < E.W / 2 ? 18 : -22), y + 70, 5, 16);
    }
    for (var cy = 120; cy < worldH; cy += 240) {
      column(34, cy);
      column(E.W - 34, cy + 120);
    }
    // ---- wall frieze behind the columns ----
    for (var fy = 40; fy < worldH; fy += 240) {
      g.fillStyle = 'rgba(120,84,48,0.55)';
      g.fillRect(0, fy, E.W, 3);
      g.fillRect(0, fy + 58, E.W, 2);
      // register of small carved figures
      for (var k = 0; k < 13; k++) {
        var fx = 22 + k * 30, alpha = 0.10 + Math.random() * 0.14;
        g.fillStyle = 'rgba(245,200,120,' + alpha + ')';
        var kind = k % 4;
        if (kind === 0) { // ankh
          g.beginPath(); g.arc(fx, fy + 22, 5, 0, 6.2832); g.fill();
          g.fillRect(fx - 1.5, fy + 26, 3, 16); g.fillRect(fx - 7, fy + 32, 14, 3);
        } else if (kind === 1) { // seated figure
          g.beginPath(); g.arc(fx, fy + 20, 3.4, 0, 6.2832); g.fill();
          g.fillRect(fx - 2, fy + 24, 4, 12); g.fillRect(fx - 2, fy + 34, 10, 3);
        } else if (kind === 2) { // eye
          g.beginPath(); g.ellipse(fx, fy + 28, 8, 4, 0, 0, 6.2832); g.fill();
          g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(fx, fy + 28, 1.8, 0, 6.2832); g.fill();
        } else { // bird
          g.beginPath(); g.moveTo(fx - 8, fy + 34); g.quadraticCurveTo(fx, fy + 18, fx + 8, fy + 30);
          g.quadraticCurveTo(fx, fy + 26, fx - 8, fy + 34); g.fill();
        }
      }
    }
    // ---- the temple pylon at the far end ----
    A.pylon(g, E.W / 2, 60, 0);
    // sand piled at the base of the walls
    for (var d = 0; d < 90; d++) {
      var dx = Math.random() < 0.5 ? Math.random() * 60 : E.W - Math.random() * 60;
      g.fillStyle = 'rgba(255,220,160,' + (0.03 + Math.random() * 0.05) + ')';
      g.beginPath(); g.ellipse(dx, Math.random() * worldH, 12 + Math.random() * 22, 4 + Math.random() * 8, 0, 0, 6.2832); g.fill();
    }
    return c;
  };

  /* live torch on the wall */
  A.torch = function (x, y, t, warm) {
    var f = 0.75 + 0.25 * Math.sin(t * 9 + x) + Math.random() * 0.06;
    E.blob(x, y, 54 * f, warm ? 'rgba(255,160,60,0.55)' : 'rgba(140,200,255,0.45)', 0.75);
    ctx.fillStyle = '#2a1c12';
    ctx.fillRect(x - 4, y + 6, 8, 12);
    ctx.fillStyle = warm ? '#ffd28a' : '#dff1ff';
    ctx.beginPath(); ctx.ellipse(x, y - 2, 3.4, 7 * f, 0, 0, 6.2832); ctx.fill();
  };

  /* ================= ERA 2 — a fjord shore ================= */
  A.vikingBG = function (worldH, branch) {
    var frozen = branch === 'seal';
    var c = document.createElement('canvas');
    c.width = E.W; c.height = Math.ceil(worldH);
    var g = c.getContext('2d');
    var SHORE = 126; // water left of this, land right of it
    // dusk sky over the whole scene
    var grd = g.createLinearGradient(0, 0, 0, worldH);
    if (frozen) {
      grd.addColorStop(0, '#254866'); grd.addColorStop(0.10, '#1b3651');
      grd.addColorStop(0.3, '#122437'); grd.addColorStop(1, '#08111b');
    } else {
      grd.addColorStop(0, '#2f5233'); grd.addColorStop(0.10, '#24402a');
      grd.addColorStop(0.3, '#16251a'); grd.addColorStop(1, '#0a1109');
    }
    g.fillStyle = grd; g.fillRect(0, 0, E.W, worldH);
    // stars and a low aurora in the far sky
    for (var st = 0; st < 90; st++) {
      var sx = Math.random() * E.W, sy = Math.random() * 240;
      g.fillStyle = 'rgba(235,245,255,' + (0.15 + Math.random() * 0.5) + ')';
      g.fillRect(sx, sy, 1.4, 1.4);
    }
    for (var b = 0; b < 3; b++) {
      g.beginPath();
      for (var x = 0; x <= E.W; x += 10) {
        var yy = 60 + b * 30 + Math.sin(x * 0.02 + b * 1.7) * 14;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.strokeStyle = frozen ? 'rgba(150,210,255,0.10)' : (b ? 'rgba(255,190,90,0.10)' : 'rgba(120,255,180,0.10)');
      g.lineWidth = 18; g.stroke();
    }
    // far cliff across the water
    g.fillStyle = frozen ? 'rgba(90,130,170,0.35)' : 'rgba(70,90,60,0.35)';
    g.beginPath(); g.moveTo(0, 250);
    for (var cx2 = 0; cx2 <= 150; cx2 += 15) g.lineTo(cx2, 210 + Math.sin(cx2 * 0.06) * 22);
    g.lineTo(150, 400); g.lineTo(0, 400); g.closePath(); g.fill();

    // ---- the fjord ----
    var wg = g.createLinearGradient(0, 0, SHORE, 0);
    wg.addColorStop(0, frozen ? '#0d2438' : '#0a1a12');
    wg.addColorStop(1, frozen ? '#1d4360' : '#14261a');
    g.fillStyle = wg; g.fillRect(0, 0, SHORE, worldH);
    for (var wl = 0; wl < worldH; wl += 9) {
      var amp = 0.10 + 0.10 * Math.sin(wl * 0.05);
      g.fillStyle = (frozen ? 'rgba(180,225,255,' : 'rgba(160,220,170,') + amp + ')';
      g.fillRect(Math.random() * 20, wl, SHORE - Math.random() * 40, 1.4);
    }
    // reflection of the far cliff
    g.fillStyle = frozen ? 'rgba(120,170,215,0.10)' : 'rgba(100,140,90,0.10)';
    g.fillRect(0, 250, SHORE, 140);

    // ---- a beached longship, half buried ----
    (function ship(bx, by, sc) {
      g.save(); g.translate(bx, by); g.scale(sc, sc);
      g.fillStyle = 'rgba(20,14,10,0.92)';
      g.beginPath();
      g.moveTo(-74, 0);
      g.quadraticCurveTo(-40, 26, 30, 22);
      g.quadraticCurveTo(72, 18, 86, -18);
      g.quadraticCurveTo(40, 6, -30, 6);
      g.quadraticCurveTo(-60, 6, -74, 0);
      g.closePath(); g.fill();
      // ribs
      g.strokeStyle = 'rgba(120,92,60,0.55)'; g.lineWidth = 2;
      for (var r = -56; r < 60; r += 16) {
        g.beginPath(); g.moveTo(r, 2); g.lineTo(r + 4, -14 - Math.cos(r * 0.03) * 6); g.stroke();
      }
      // dragon prow
      g.strokeStyle = 'rgba(30,22,16,0.95)'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(-70, 2); g.quadraticCurveTo(-96, -26, -84, -56); g.stroke();
      g.fillStyle = 'rgba(28,20,14,0.95)';
      g.beginPath(); g.moveTo(-86, -58); g.lineTo(-72, -70); g.lineTo(-70, -54); g.closePath(); g.fill();
      // mast stump
      g.strokeStyle = 'rgba(40,28,18,0.9)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(8, 2); g.lineTo(6, -60); g.stroke();
      g.restore();
    })(58, worldH * 0.52, 1.0);
    (function ship2(bx, by) {
      g.fillStyle = 'rgba(18,12,9,0.75)';
      g.beginPath(); g.moveTo(bx - 30, by); g.quadraticCurveTo(bx, by + 12, bx + 34, by - 4);
      g.quadraticCurveTo(bx + 4, by + 4, bx - 30, by); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(40,28,18,0.6)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(bx + 2, by); g.lineTo(bx + 4, by - 30); g.stroke();
    })(74, worldH * 0.80);

    // ---- the shore ----
    var sg = g.createLinearGradient(SHORE, 0, E.W, 0);
    sg.addColorStop(0, frozen ? 'rgba(150,185,220,0.35)' : 'rgba(140,130,80,0.30)');
    sg.addColorStop(0.15, frozen ? 'rgba(70,95,125,0.9)' : 'rgba(60,58,34,0.9)');
    sg.addColorStop(1, frozen ? 'rgba(18,30,44,1)' : 'rgba(16,22,12,1)');
    g.fillStyle = sg; g.fillRect(SHORE, 0, E.W - SHORE, worldH);
    // wet shoreline edge
    g.strokeStyle = frozen ? 'rgba(210,240,255,0.35)' : 'rgba(210,230,190,0.25)';
    g.lineWidth = 3;
    g.beginPath();
    for (var sy2 = 0; sy2 <= worldH; sy2 += 30) {
      var ex = SHORE + Math.sin(sy2 * 0.03) * 8;
      if (sy2 === 0) g.moveTo(ex, sy2); else g.lineTo(ex, sy2);
    }
    g.stroke();
    // snow drifts / frozen grass
    for (var i = 0; i < 700; i++) {
      var px = SHORE + 12 + Math.random() * (E.W - SHORE - 24), py = Math.random() * worldH;
      if (frozen) {
        g.fillStyle = 'rgba(225,242,255,' + (0.04 + Math.random() * 0.10) + ')';
        g.beginPath(); g.ellipse(px, py, 8 + Math.random() * 20, 3 + Math.random() * 5, 0, 0, 6.2832); g.fill();
      } else {
        g.fillStyle = 'rgba(140,175,95,' + (0.05 + Math.random() * 0.10) + ')';
        g.fillRect(px, py, 1.4, 3 + Math.random() * 5);
      }
    }
    // ---- rune stones along the shore ----
    function runeStone(x, y, h, w) {
      g.fillStyle = frozen ? '#2b4356' : '#3a3c32';
      g.beginPath();
      g.moveTo(x - w, y); g.lineTo(x - w * 0.7, y - h); g.lineTo(x + w * 0.6, y - h * 0.96);
      g.lineTo(x + w, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.30)';
      g.beginPath(); g.moveTo(x + w * 0.2, y); g.lineTo(x + w * 0.4, y - h * 0.9); g.lineTo(x + w, y); g.closePath(); g.fill();
      // rune rows
      g.strokeStyle = 'rgba(200,80,60,0.45)'; g.lineWidth = 2;
      for (var row = 0; row < 4; row++) {
        var ry = y - h * 0.22 - row * (h * 0.17);
        g.beginPath(); g.moveTo(x - w * 0.45, ry); g.lineTo(x + w * 0.45, ry); g.stroke();
        for (var k = 0; k < 4; k++) {
          var rx = x - w * 0.35 + k * (w * 0.22);
          g.beginPath(); g.moveTo(rx, ry - 7); g.lineTo(rx + 3, ry); g.lineTo(rx, ry + 7); g.stroke();
        }
      }
    }
    runeStone(196, worldH * 0.68, 74, 26);
    runeStone(330, worldH * 0.42, 92, 30);
    runeStone(168, worldH * 0.30, 66, 24);

    // ---- pines ----
    function pine(x, y, sc) {
      g.save(); g.translate(x, y); g.scale(sc, sc);
      g.strokeStyle = frozen ? 'rgba(22,34,46,0.95)' : 'rgba(18,26,14,0.95)';
      g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -54); g.stroke();
      g.lineWidth = 2.4;
      for (var i = 0; i < 6; i++) {
        var hh = -16 - i * 7, len = 20 - i * 2.6, dir = i % 2 ? 1 : -1;
        g.beginPath(); g.moveTo(0, hh); g.lineTo(dir * len, hh - 10); g.stroke();
        g.beginPath(); g.moveTo(0, hh); g.lineTo(-dir * len * 0.6, hh - 8); g.stroke();
      }
      g.restore();
    }
    pine(300, worldH * 0.20, 1.15); pine(358, worldH * 0.26, 0.9);
    pine(214, worldH * 0.56, 1.0); pine(366, worldH * 0.62, 1.1);
    pine(186, worldH * 0.86, 1.0); pine(344, worldH * 0.90, 1.2);
    return c;
  };

  /* dead pine, used along the pass */
  A.pine = function (x, y, s, frozen) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = frozen ? 'rgba(26,38,52,0.95)' : 'rgba(20,26,16,0.95)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -46); ctx.stroke();
    ctx.lineWidth = 2.4;
    for (var i = 0; i < 5; i++) {
      var h = -14 - i * 8, len = 18 - i * 2.4, dir = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(dir * len, h - 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(-dir * len * 0.6, h - 7); ctx.stroke();
    }
    if (frozen) {
      ctx.strokeStyle = 'rgba(220,240,255,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -20); ctx.stroke();
    }
    ctx.restore();
  };

  /* ================= the gate ================= */
  A.gate = function (x, y, s, mode, t) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    var sealed = mode === 'sealed', broken = mode === 'shattered';
    var stone = sealed ? '#1d3348' : (broken ? '#2e2b28' : '#3b2a1a');
    var edge = sealed ? 'rgba(160,215,255,0.6)' : 'rgba(226,176,96,0.62)';
    var lit = sealed ? 'rgba(190,230,255,0.40)' : 'rgba(240,196,120,0.45)';
    // steps
    ctx.fillStyle = sealed ? '#16283a' : '#2c1f13';
    A.rrect(-96, 96, 192, 15, 4); ctx.fill();
    A.rrect(-84, 82, 168, 15, 4); ctx.fill();
    // pillars
    ctx.fillStyle = stone;
    A.rrect(-86, -98, 28, 188, 3); ctx.fill();
    A.rrect(58, -98, 28, 188, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-86, -98, 7, 188); ctx.fillRect(79, -98, 7, 188);
    // lintel with a winged sun
    ctx.fillStyle = stone;
    A.rrect(-98, -126, 196, 30, 4); ctx.fill();
    ctx.fillStyle = lit;
    ctx.beginPath(); ctx.arc(0, -111, 8, 0, 6.2832); ctx.fill();
    for (var w = 0; w < 2; w++) {
      var sg = w ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(sg * 11, -114);
      ctx.quadraticCurveTo(sg * 44, -118, sg * 78, -106);
      ctx.quadraticCurveTo(sg * 44, -104, sg * 11, -104);
      ctx.closePath(); ctx.fill();
    }
    // the arch
    ctx.beginPath();
    ctx.moveTo(-54, 96); ctx.lineTo(-54, -44);
    ctx.quadraticCurveTo(0, -108, 54, -44);
    ctx.lineTo(54, 96); ctx.closePath();
    ctx.fillStyle = 'rgba(4,2,8,0.97)'; ctx.fill();
    // what waits behind it
    if (!broken) {
      for (var k = 0; k < 4; k++) {
        var yy = -50 + k * 40 + Math.sin(t * 0.8 + k * 1.3) * 9;
        E.blob(Math.sin(t * 0.6 + k * 2) * 14, yy, 46, sealed ? 'rgba(60,110,170,0.14)' : 'rgba(96,30,140,0.24)', 0.55);
      }
    } else {
      E.blob(0, 24, 76, 'rgba(255,170,80,0.22)', 0.6 + 0.2 * Math.sin(t * 2));
    }
    // carved frame around the arch
    ctx.strokeStyle = edge; ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-54, 96); ctx.lineTo(-54, -44);
    ctx.quadraticCurveTo(0, -108, 54, -44);
    ctx.lineTo(54, 96); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-64, 96); ctx.lineTo(-64, -44);
    ctx.quadraticCurveTo(0, -118, 64, -44);
    ctx.lineTo(64, 96); ctx.stroke();
    // the socket, where a flame belongs
    if (!broken) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.beginPath(); ctx.arc(0, -8, 26, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = sealed ? 'rgba(170,220,255,' + (0.45 + pulse * 0.4) + ')' : 'rgba(255,205,130,' + (0.45 + pulse * 0.4) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -8, 26, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, -8, 33, 0, 6.2832); ctx.stroke();
      E.blob(0, -8, 40 + pulse * 12, sealed ? 'rgba(120,190,255,0.5)' : 'rgba(255,170,70,0.6)', 0.5 + pulse * 0.4);
      A.flameGlyph(0, -8, 1.5, sealed ? 'rgba(210,240,255,0.95)' : 'rgba(255,230,180,0.98)', 2.4);
    }
    ctx.restore();
  };

  /* ================= the child ================= */
  A.child = function (x, y, s, warm, t, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    var sh = Math.sin(t * 5.5) * 0.6;
    var skin = warm ? '#f6dcb2' : '#cddcea';
    var cloth = warm ? '#7a4a28' : '#5c6b7a';
    // ground shadow + cold halo
    ctx.globalAlpha = (alpha === undefined ? 1 : alpha) * 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 14, 13, 4, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    E.blob(0, -20, 44, warm ? 'rgba(255,190,110,0.28)' : 'rgba(140,195,255,0.28)', 0.8);
    // knees on the floor
    ctx.fillStyle = cloth;
    ctx.beginPath(); ctx.ellipse(-6, 8, 7, 6, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, 8, 7, 6, 0, 0, 6.2832); ctx.fill();
    // torso
    ctx.beginPath();
    ctx.moveTo(-6.5, 6); ctx.quadraticCurveTo(-8, -6, -5.5, -12);
    ctx.lineTo(5.5, -12); ctx.quadraticCurveTo(8, -6, 6.5, 6);
    ctx.closePath(); ctx.fill();
    // neck + head, tipped up to look at the flame
    ctx.fillStyle = skin;
    ctx.fillRect(-2, -16, 4, 4);
    ctx.beginPath(); ctx.arc(sh, -21, 7.6, 0, 6.2832); ctx.fill();
    ctx.fillStyle = warm ? '#2a1a10' : '#1d242b';
    ctx.beginPath(); ctx.arc(sh, -23.5, 7.8, 3.3, 6.15); ctx.fill();
    // arms reaching up, hands open
    ctx.strokeStyle = skin; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5.5, -10); ctx.quadraticCurveTo(-12, -18, -9.5, -29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5.5, -10); ctx.quadraticCurveTo(12, -18, 9.5, -29); ctx.stroke();
    ctx.beginPath(); ctx.arc(-9.5, -30, 3, 0, 6.2832); ctx.fillStyle = skin; ctx.fill();
    ctx.beginPath(); ctx.arc(9.5, -30, 3, 0, 6.2832); ctx.fill();
    // the small light they are holding up
    E.blob(0, -31, 17, warm ? 'rgba(255,200,110,0.85)' : 'rgba(170,215,255,0.75)', 0.85);
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(0, -31, 1.6, 0, 6.2832); ctx.fill();
    ctx.restore();
  };

  /* ================= the guardian ================= */
  A.guardian = function (x, y, t, flame, branch, moving) {
    var cold = branch === 'seal';
    var warmCol = cold ? 'rgba(140,200,255,0.95)' : 'rgba(255,185,95,0.95)';
    var auraCol = cold ? 'rgba(80,150,255,0.40)' : 'rgba(255,145,45,0.50)';
    var rimCol = cold ? 'rgba(200,235,255,0.85)' : 'rgba(255,225,170,0.9)';
    E.blob(x, y, 26 + flame * 0.34, auraCol, 0.8);
    var sway = moving ? Math.sin(t * 10) * 1.8 : Math.sin(t * 1.8) * 0.6;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1.12, 1.12);
    // cloak
    ctx.fillStyle = cold ? '#0d1a28' : '#231508';
    ctx.beginPath();
    ctx.moveTo(-10, 16); ctx.quadraticCurveTo(-8, -4, -5 + sway, -8);
    ctx.lineTo(5 + sway, -8); ctx.quadraticCurveTo(8, -4, 10, 16);
    ctx.closePath(); ctx.fill();
    // rim light along the cloak edge
    ctx.strokeStyle = rimCol; ctx.lineWidth = 1.3; ctx.stroke();
    // shoulders / head
    ctx.fillStyle = cold ? '#c3d6e6' : '#e9c99e';
    ctx.beginPath(); ctx.arc(sway * 0.6, -13, 5.6, 0, 6.2832); ctx.fill();
    // the flame in the raised hand
    var fh = 13 + Math.sin(t * 12) * 1.4 + Math.random() * 1.2;
    E.blob(x + 11, y - 6, fh * 1.7, warmCol, 0.95);
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.ellipse(x + 11, y - 8, 2.2, 4.4, 0, 0, 6.2832); ctx.fill();
    // ground shadow
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x, y + 18, 12, 4, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
  };

  /* ================= hazards ================= */
  var shadowSprite = null;
  A.shadow = function (x, y, t, seed) {
    if (!shadowSprite) {
      shadowSprite = document.createElement('canvas');
      shadowSprite.width = shadowSprite.height = 72;
      var sg = shadowSprite.getContext('2d');
      var grd0 = sg.createRadialGradient(36, 36, 3, 36, 36, 34);
      grd0.addColorStop(0, 'rgba(4,0,10,0.98)');
      grd0.addColorStop(0.6, 'rgba(16,4,30,0.92)');
      grd0.addColorStop(1, 'rgba(8,0,18,0)');
      sg.fillStyle = grd0;
      sg.beginPath(); sg.arc(36, 36, 34, 0, 6.2832); sg.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    var r = 26;
    ctx.drawImage(shadowSprite, -r - 8, -r - 8, (r + 8) * 2, (r + 8) * 2);
    // smoky edge
    ctx.strokeStyle = 'rgba(96,40,150,0.35)'; ctx.lineWidth = 2;
    for (var i = 0; i < 3; i++) {
      var a = i * 2.1 + t * 0.8 + seed;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, r * 0.72, a, a + 1.6);
      ctx.stroke();
    }
    // eyes
    ctx.fillStyle = 'rgba(235,190,255,0.95)';
    ctx.beginPath(); ctx.ellipse(-4.6, -3, 2, 2.6, -0.2, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.6, -3, 2, 2.6, 0.2, 0, 6.3); ctx.fill();
    ctx.restore();
  };

  A.mote = function (x, y, t, hue) {
    var p = 0.6 + 0.4 * Math.sin(t * 3 + x);
    var fy = y + Math.sin(t * 2 + y) * 2;
    E.blob(x, fy, 12 * p + 6, hue || 'rgba(255,196,90,0.9)', 0.9);
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath(); ctx.arc(x, fy, 2.2, 0, 6.2832); ctx.fill();
  };

  A.draugr = function (x, y, t, seed, stunned) {
    ctx.save();
    ctx.translate(x, y);
    var lean = Math.sin(t * 5 + seed) * 0.1;
    ctx.scale(1.18, 1.18);
    ctx.rotate(lean);
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 18, 12, 4, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;
    // body: hunched, ragged
    ctx.fillStyle = stunned ? 'rgba(96,116,126,0.92)' : 'rgba(24,30,26,0.98)';
    ctx.beginPath();
    ctx.moveTo(-13, 17); ctx.quadraticCurveTo(-11, -4, -6, -9);
    ctx.lineTo(6, -9); ctx.quadraticCurveTo(12, -2, 13, 17);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = stunned ? 'rgba(170,200,210,0.6)' : 'rgba(90,110,80,0.5)';
    ctx.lineWidth = 1.2; ctx.stroke();
    // head + helmet
    ctx.fillStyle = stunned ? '#93a8b2' : '#4a4a3c';
    ctx.beginPath(); ctx.arc(0, -14, 6.6, 0, 6.2832); ctx.fill();
    ctx.fillStyle = stunned ? '#b9ccd4' : '#6a6a56';
    ctx.beginPath(); ctx.arc(0, -16, 7.4, 3.3, 6.1); ctx.fill();
    if (!stunned) {
      ctx.fillStyle = 'rgba(140,255,190,0.95)';
      ctx.beginPath(); ctx.arc(-2.6, -15, 1.7, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(2.6, -15, 1.7, 0, 6.3); ctx.fill();
    }
    // axe
    ctx.strokeStyle = stunned ? 'rgba(150,170,180,0.7)' : 'rgba(92,72,50,0.95)';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(19, -13); ctx.stroke();
    ctx.fillStyle = stunned ? 'rgba(150,170,180,0.6)' : 'rgba(140,150,140,0.85)';
    ctx.beginPath();
    ctx.moveTo(19, -13); ctx.lineTo(24, -18); ctx.lineTo(25, -10); ctx.closePath(); ctx.fill();
    ctx.restore();
  };

  A.icicle = function (x, y, h, w) {
    ctx.save();
    ctx.translate(x, y);
    var grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(235,250,255,0.97)');
    grd.addColorStop(0.6, 'rgba(150,200,240,0.92)');
    grd.addColorStop(1, 'rgba(90,150,210,0.85)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(w, 0); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-w * 0.3, 2); ctx.lineTo(0, h * 0.9); ctx.stroke();
    ctx.restore();
  };

  /* ================= the longhouse ================= */
  A.longhouse = function (x, y, s, t) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    // roof
    ctx.fillStyle = '#241a12';
    ctx.beginPath(); ctx.moveTo(-70, -18); ctx.lineTo(-58, -30); ctx.lineTo(0, -76); ctx.lineTo(58, -30); ctx.lineTo(70, -18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,60,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    // roof beams
    ctx.strokeStyle = 'rgba(60,44,30,0.9)'; ctx.lineWidth = 2;
    for (var i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 16, -30); ctx.lineTo(0, -74); ctx.stroke(); }
    // walls
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(-58, -20, 116, 60);
    ctx.strokeStyle = 'rgba(20,14,8,0.6)'; ctx.lineWidth = 1.4;
    for (var b = -40; b <= 40; b += 16) { ctx.beginPath(); ctx.moveTo(b, -20); ctx.lineTo(b, 40); ctx.stroke(); }
    // door with firelight
    var fl = 0.7 + 0.3 * Math.sin(t * 7) + Math.random() * 0.08;
    ctx.fillStyle = 'rgba(255,150,60,' + (0.75 * fl) + ')';
    A.rrect(-16, -12, 32, 52, 4); ctx.fill();
    E.blob(0, 22, 56, 'rgba(255,140,50,0.40)', 0.8);
    // runes
    ctx.strokeStyle = 'rgba(226,176,96,0.5)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-44, -6); ctx.lineTo(-44, 20); ctx.moveTo(-49, 2); ctx.lineTo(-39, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, -6); ctx.lineTo(44, 20); ctx.moveTo(39, 6); ctx.lineTo(49, 6); ctx.stroke();
    ctx.restore();
  };
})();
