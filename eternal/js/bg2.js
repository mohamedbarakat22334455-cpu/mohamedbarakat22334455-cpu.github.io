/* ETERNAL :: bg2 — the five new worlds, painted once per age into an offscreen canvas */
(function () {
  var E = window.E, A = E.art;
  var W = function () { return E.W; };

  function canvas(worldH) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(E.W); c.height = Math.ceil(worldH);
    return c;
  }

  /* ================================================================
     BABYLON — the great stair of the ziggurat, 1750 BC
     ================================================================ */
  A.bgBabylon = function (worldH, fate) {
    var c = canvas(worldH), g = c.getContext('2d'), Wd = E.W;
    var cold = fate && fate.choices && fate.choices[1] === 'a';
    /* night over the two rivers */
    g.fillStyle = A.grad(g, 0, 0, 0, worldH, [
      [0, cold ? '#0a1424' : '#0b1426'], [0.18, '#0e1a30'], [0.55, '#101a2c'], [1, '#080d16']
    ]);
    g.fillRect(0, 0, Wd, worldH);
    /* stars, denser at the top */
    for (var i = 0; i < 220; i++) {
      var sy = Math.random() * worldH * 0.5;
      g.fillStyle = 'rgba(210,230,255,' + (0.10 + Math.random() * 0.55) * (1 - sy / (worldH * 0.6)) + ')';
      g.fillRect(Math.random() * Wd, sy, 1.4, 1.4);
    }
    /* the moon, low and cold */
    g.fillStyle = 'rgba(220,235,255,0.10)';
    g.beginPath(); g.arc(Wd * 0.24, worldH * 0.10, 52, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(238,246,255,0.85)';
    g.beginPath(); g.arc(Wd * 0.24, worldH * 0.10, 22, 0, 6.2832); g.fill();

    /* far city: low mudbrick roofs and palm tops along the river */
    g.fillStyle = 'rgba(28,36,52,0.85)';
    for (var b = 0; b < 22; b++) {
      var bx = (b * 41) % Wd, by = worldH * 0.30 + (b % 5) * 9;
      g.fillRect(bx, by, 26 + (b % 3) * 10, 16);
    }

    /* the great stair: a trapezoid narrowing into the night, parapets on both sides */
    var stairTop = worldH * 0.14, stairBot = worldH;
    function insetAt(y) {
      var t = (y - stairTop) / (stairBot - stairTop);
      return 20 + (1 - t) * 92;
    }
    for (var y = stairBot; y > stairTop; y -= 32) {
      var inset = insetAt(y), w = Wd - inset * 2;
      var it = insetAt(y - 32);
      g.beginPath();
      g.moveTo(inset, y); g.lineTo(Wd - inset, y);
      g.lineTo(Wd - it, y - 32); g.lineTo(it, y - 32);
      g.closePath();
      g.fillStyle = (Math.round((stairBot - y) / 32) % 2) ? '#1a2742' : '#1e2d4b';
      g.fill();
      /* each tread: moonlit at the lip, falling into shadow at the riser */
      var tg = g.createLinearGradient(0, y - 32, 0, y);
      tg.addColorStop(0, 'rgba(200,225,255,0.10)');
      tg.addColorStop(0.22, 'rgba(160,190,235,0.03)');
      tg.addColorStop(0.75, 'rgba(0,0,0,0.20)');
      tg.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = tg;
      g.beginPath();
      g.moveTo(inset, y); g.lineTo(Wd - inset, y);
      g.lineTo(Wd - it, y - 32); g.lineTo(it, y - 32);
      g.closePath(); g.fill();
      /* the worn track down the middle of the stair */
      g.fillStyle = 'rgba(230,210,170,0.035)';
      g.beginPath();
      g.moveTo(Wd * 0.5 - w * 0.13, y); g.lineTo(Wd * 0.5 + w * 0.13, y);
      g.lineTo(Wd * 0.5 + w * 0.11, y - 32); g.lineTo(Wd * 0.5 - w * 0.11, y - 32);
      g.closePath(); g.fill();
      /* the sharp lip */
      g.fillStyle = 'rgba(190,218,255,0.16)';
      g.fillRect(it, y - 32, Wd - it * 2, 2.2);
    }
    /* parapets: a low glazed wall that follows the stair up */
    function parapet(side) {
      g.beginPath();
      for (var py = stairBot; py >= stairTop; py -= 16) {
        var ix = side < 0 ? insetAt(py) : Wd - insetAt(py);
        if (py === stairBot) g.moveTo(ix, py); else g.lineTo(ix, py);
      }
      for (var py2 = stairTop; py2 <= stairBot; py2 += 16) {
        var ix2 = side < 0 ? insetAt(py2) - 20 : Wd - insetAt(py2) + 20;
        g.lineTo(ix2, py2);
      }
      g.closePath();
      g.fillStyle = '#22304d'; g.fill();
      g.strokeStyle = 'rgba(120,170,225,0.20)'; g.lineWidth = 1.4; g.stroke();
      /* cuneiform and gold studs along the top of the wall */
      for (var py3 = stairBot; py3 > stairTop; py3 -= 46) {
        var ix3 = side < 0 ? insetAt(py3) - 10 : Wd - insetAt(py3) + 10;
        g.fillStyle = 'rgba(200,225,255,0.22)';
        g.fillRect(ix3 - 3, py3 - 6, 6, 1.4);
        g.fillRect(ix3 - 1, py3 - 6, 1.4, 5);
        g.fillStyle = 'rgba(217,164,65,0.35)';
        g.fillRect(ix3 - 4, py3 - 14, 8, 2);
      }
    }
    parapet(-1); parapet(1);

    /* braziers along the stair: the only warm thing in the city */
    for (var y3 = worldH * 0.20; y3 < worldH; y3 += 300) {
      for (var sd = 0; sd < 2; sd++) {
        var by2 = y3 + (sd ? 150 : 0);
        var bx2 = sd ? Wd - insetAt(by2) + 10 : insetAt(by2) - 10;
        g.fillStyle = 'rgba(30,24,18,0.95)';
        g.fillRect(bx2 - 3, by2, 6, 26);
        g.fillStyle = 'rgba(217,164,65,0.5)';
        g.beginPath(); g.ellipse(bx2, by2, 11, 5, 0, 0, 6.2832); g.fill();
        var gl = g.createRadialGradient(bx2, by2 - 6, 0, bx2, by2 - 6, 62);
        gl.addColorStop(0, 'rgba(255,180,90,0.35)');
        gl.addColorStop(1, 'rgba(255,180,90,0)');
        g.fillStyle = gl;
        g.beginPath(); g.arc(bx2, by2 - 6, 62, 0, 6.2832); g.fill();
      }
    }

    /* hanging gardens: vines spilling over the wall tops */
    for (var v = 0; v < 26; v++) {
      var vx = (v * 53) % Wd, vy = worldH * 0.05 + (v * 97) % (worldH * 0.9);
      g.strokeStyle = 'rgba(60,120,90,' + (0.16 + Math.random() * 0.22) + ')';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(vx, vy);
      g.bezierCurveTo(vx + 8, vy + 18, vx - 8, vy + 34, vx + 4, vy + 52); g.stroke();
      g.fillStyle = 'rgba(90,160,110,0.22)';
      for (var lf = 0; lf < 3; lf++) {
        g.beginPath(); g.ellipse(vx + (lf % 2 ? 5 : -5), vy + 16 + lf * 12, 4, 2.4, 0.5, 0, 6.2832); g.fill();
      }
    }

    /* the shrine at the top: a blue-glazed gate under a gold sun */
    (function shrine() {
      var cx = Wd / 2, y = worldH * 0.055;
      g.fillStyle = 'rgba(217,164,65,0.20)';
      g.beginPath(); g.arc(cx, y + 26, 46, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(230,190,110,0.65)';
      g.beginPath(); g.arc(cx, y + 26, 15, 0, 6.2832); g.fill();
      /* stepped arch */
      g.fillStyle = '#1d3050';
      g.beginPath();
      g.moveTo(cx - 58, y + 132); g.lineTo(cx - 58, y + 62);
      g.lineTo(cx - 40, y + 62); g.lineTo(cx - 40, y + 46);
      g.lineTo(cx - 20, y + 46); g.lineTo(cx - 20, y + 36);
      g.lineTo(cx + 20, y + 36); g.lineTo(cx + 20, y + 46);
      g.lineTo(cx + 40, y + 46); g.lineTo(cx + 40, y + 62);
      g.lineTo(cx + 58, y + 62); g.lineTo(cx + 58, y + 132);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(6,10,18,0.97)';
      g.beginPath();
      g.moveTo(cx - 30, y + 132); g.lineTo(cx - 30, y + 76);
      g.quadraticCurveTo(cx, y + 52, cx + 30, y + 76);
      g.lineTo(cx + 30, y + 132); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(47,143,138,0.75)'; g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 30, y + 132); g.lineTo(cx - 30, y + 76);
      g.quadraticCurveTo(cx, y + 52, cx + 30, y + 76);
      g.lineTo(cx + 30, y + 132); g.stroke();
      /* gold studs along the arch */
      g.fillStyle = 'rgba(230,190,110,0.7)';
      for (var k = 0; k < 9; k++) {
        var a = Math.PI + (k / 8) * Math.PI;
        g.beginPath(); g.arc(cx + Math.cos(a) * 34, y + 78 + Math.sin(a) * 26, 1.8, 0, 6.2832); g.fill();
      }
    })();

    /* the river at the very bottom, and its reflection */
    var rg = g.createLinearGradient(0, worldH - 170, 0, worldH);
    rg.addColorStop(0, 'rgba(10,22,38,0)');
    rg.addColorStop(1, 'rgba(6,16,30,0.95)');
    g.fillStyle = rg; g.fillRect(0, worldH - 170, Wd, 170);
    for (var wl = 0; wl < 26; wl++) {
      g.fillStyle = 'rgba(140,190,235,' + (0.04 + Math.random() * 0.10) + ')';
      g.fillRect(Math.random() * Wd * 0.8, worldH - 150 + Math.random() * 150, 20 + Math.random() * 50, 1.2);
    }
    A.noise(g, 0, 0, Wd, worldH, 500, 'rgba(200,225,255,ALPHA)', 0.08);
    if (cold) {
      /* the frost that followed you out of Egypt */
      g.fillStyle = 'rgba(140,190,240,0.10)';
      g.fillRect(0, 0, Wd, worldH);
      for (var fz = 0; fz < 40; fz++) {
        g.fillStyle = 'rgba(200,230,255,' + (0.05 + Math.random() * 0.12) + ')';
        g.beginPath(); g.ellipse(Math.random() * Wd, Math.random() * worldH, 8 + Math.random() * 20, 2 + Math.random() * 4, 0, 0, 6.2832); g.fill();
      }
    }
    return c;
  };

  /* ================================================================
     JAPAN — the temple approach at night, 1600
     ================================================================ */
  A.bgSamurai = function (worldH, fate) {
    var c = canvas(worldH), g = c.getContext('2d'), Wd = E.W;
    g.fillStyle = A.grad(g, 0, 0, 0, worldH, [
      [0, '#131a2b'], [0.12, '#0e1524'], [0.4, '#0a0e18'], [1, '#07080d']
    ]);
    g.fillRect(0, 0, Wd, worldH);
    /* a low moon behind cloud */
    g.fillStyle = 'rgba(240,235,220,0.10)';
    g.beginPath(); g.arc(Wd * 0.72, worldH * 0.06, 60, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(248,244,232,0.75)';
    g.beginPath(); g.arc(Wd * 0.72, worldH * 0.06, 26, 0, 6.2832); g.fill();
    for (var cl = 0; cl < 5; cl++) {
      g.fillStyle = 'rgba(30,38,56,' + (0.25 + Math.random() * 0.2) + ')';
      g.beginPath();
      g.ellipse(Wd * (0.2 + cl * 0.16), worldH * 0.04 + (cl % 2) * 26, 70, 14, 0, 0, 6.2832);
      g.fill();
    }
    /* distant hills */
    g.fillStyle = 'rgba(12,16,26,0.9)';
    g.beginPath(); g.moveTo(0, worldH * 0.16);
    for (var hx = 0; hx <= Wd; hx += 20) g.lineTo(hx, worldH * 0.16 - Math.sin(hx * 0.012) * 30 - Math.sin(hx * 0.03) * 10);
    g.lineTo(Wd, worldH * 0.3); g.lineTo(0, worldH * 0.3); g.closePath(); g.fill();

    /* bamboo grove on both sides */
    function bamboo(x0, n, spread) {
      for (var i = 0; i < n; i++) {
        var bx = x0 + (i / n) * spread + Math.sin(i * 7) * 8;
        var top = worldH * (0.02 + (i % 5) * 0.05);
        var bot = worldH;
        g.strokeStyle = 'rgba(74,104,72,' + (0.55 + (i % 3) * 0.12) + ')';
        g.lineWidth = 4.4;
        g.beginPath();
        g.moveTo(bx, bot);
        g.bezierCurveTo(bx + 8, bot - worldH * 0.3, bx - 6, worldH * 0.4, bx + 4, top);
        g.stroke();
        /* nodes */
        for (var nd = 0; nd < 9; nd++) {
          var ny = bot - (bot - top) * (nd / 9);
          g.fillStyle = 'rgba(90,120,80,0.35)';
          g.fillRect(bx - 2, ny, 4, 1.4);
        }
        /* leaves */
        for (var lf = 0; lf < 6; lf++) {
          var ly = top + lf * 26 + 20;
          g.fillStyle = 'rgba(86,124,84,' + (0.35 + Math.random() * 0.35) + ')';
          g.beginPath();
          g.ellipse(bx + (lf % 2 ? 12 : -12), ly, 12, 3.2, lf % 2 ? 0.5 : -0.5, 0, 6.2832);
          g.fill();
        }
      }
    }

    /* the stone path, with wet reflections */
    /* the verge: wet earth and gravel either side of the paving */
    g.fillStyle = '#0b0d10';
    g.fillRect(36, 0, Wd - 72, worldH);
    for (var gv = 0; gv < 1100; gv++) {
      var vx = 38 + Math.random() * (Wd - 76);
      g.fillStyle = 'rgba(170,175,170,' + (0.04 + Math.random() * 0.10) + ')';
      g.fillRect(vx, Math.random() * worldH, 1.6, 1.6);
    }
    /* the paving itself: wide flagstones, darker at the joints */
    g.fillStyle = '#24282f';
    g.fillRect(72, 0, Wd - 144, worldH);
    for (var py = 0; py < worldH; py += 56) {
      var off = ((py / 56) % 2) ? 33 : 0;
      for (var px = 72 - off; px < Wd - 72; px += 68) {
        var pw = Math.min(66, Wd - 72 - px);
        if (pw <= 4) continue;
        g.fillStyle = 'rgba(255,255,255,' + (0.018 + Math.random() * 0.030) + ')';
        g.fillRect(px + 1.6, py + 1.6, pw - 3, 52);
        g.fillStyle = 'rgba(0,0,0,0.30)';
        g.fillRect(px, py, 1.6, 56);
      }
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(72, py, Wd - 144, 1.6);
      g.fillStyle = 'rgba(255,255,255,0.030)';
      g.fillRect(72, py + 1.6, Wd - 144, 1);
    }
    /* curbs, so the path has an edge you can read at a glance */
    g.fillStyle = '#2b3038';
    g.fillRect(64, 0, 8, worldH); g.fillRect(Wd - 72, 0, 8, worldH);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(72, 0, 3, worldH); g.fillRect(Wd - 75, 0, 3, worldH);
    g.fillStyle = 'rgba(180,190,190,0.10)';
    g.fillRect(64, 0, 1.6, worldH); g.fillRect(Wd - 66, 0, 1.6, worldH);
    /* fallen leaves along the curb */
    for (var lv = 0; lv < 260; lv++) {
      var lx = Math.random() < 0.5 ? 58 + Math.random() * 16 : Wd - 74 + Math.random() * 16;
      g.fillStyle = 'rgba(190,110,110,' + (0.12 + Math.random() * 0.22) + ')';
      g.beginPath(); g.ellipse(lx, Math.random() * worldH, 2.6, 1.4, Math.random() * 3, 0, 6.2832); g.fill();
    }
    bamboo(-14, 7, 96); bamboo(Wd - 96, 7, 96);
    /* stone gutters either side */
    g.fillStyle = '#101216';
    g.fillRect(60, 0, 6, worldH); g.fillRect(Wd - 66, 0, 6, worldH);

    /* stone lanterns (tōrō) along the path */
    function lantern(x, y, s) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.fillStyle = '#1b1d22';
      g.fillRect(-9, 0, 18, 8);
      g.fillRect(-4, -26, 8, 26);
      g.fillRect(-11, -34, 22, 8);
      /* the light box */
      g.fillStyle = 'rgba(255,180,100,0.85)';
      g.fillRect(-7, -48, 14, 14);
      var gl = g.createRadialGradient(0, -41, 0, 0, -41, 46);
      gl.addColorStop(0, 'rgba(255,170,90,0.30)');
      gl.addColorStop(1, 'rgba(255,170,90,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(0, -41, 46, 0, 6.2832); g.fill();
      g.fillStyle = '#1b1d22';
      g.beginPath(); g.moveTo(-13, -48); g.lineTo(0, -62); g.lineTo(13, -48); g.closePath(); g.fill();
      g.fillRect(-2, -70, 4, 8);
      g.restore();
    }
    for (var ly2 = worldH * 0.16; ly2 < worldH; ly2 += 240) {
      lantern(88, ly2, 1);
      lantern(Wd - 88, ly2 + 120, 1);
    }

    /* torii gates: the passage itself */
    function torii(y, s, alpha) {
      g.save(); g.translate(Wd / 2, y); g.scale(s, s);
      g.globalAlpha = alpha;
      g.fillStyle = '#7d1a20';
      /* pillars */
      g.fillRect(-64, -96, 13, 96);
      g.fillRect(51, -96, 13, 96);
      /* kasagi: the top beam, curved up at the ends */
      g.beginPath();
      g.moveTo(-82, -108); g.quadraticCurveTo(0, -118, 82, -108);
      g.lineTo(82, -98); g.quadraticCurveTo(0, -108, -82, -98);
      g.closePath(); g.fill();
      /* nuki */
      g.fillRect(-70, -84, 140, 9);
      /* gakuzuka */
      g.fillRect(-7, -98, 14, 14);
      g.globalAlpha = 1;
      g.restore();
    }
    torii(worldH * 0.14, 0.55, 0.35);
    torii(worldH * 0.24, 0.72, 0.55);
    torii(worldH * 0.40, 0.95, 0.8);
    torii(worldH * 0.62, 1.2, 1);
    torii(worldH * 0.88, 1.5, 1);

    /* the shrine at the top */
    (function shrine() {
      var cx = Wd / 2, y = worldH * 0.03;
      g.fillStyle = '#1a1414';
      g.beginPath(); g.moveTo(cx - 92, y + 96); g.lineTo(cx - 66, y + 20); g.lineTo(cx + 66, y + 20); g.lineTo(cx + 92, y + 96); g.closePath(); g.fill();
      g.fillStyle = '#241a18';
      g.fillRect(cx - 66, y + 96, 132, 46);
      /* shimenawa rope */
      g.strokeStyle = 'rgba(220,205,170,0.55)'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(cx - 54, y + 108); g.quadraticCurveTo(cx, y + 120, cx + 54, y + 108); g.stroke();
      g.fillStyle = 'rgba(230,220,190,0.6)';
      for (var p2 = 0; p2 < 5; p2++) {
        g.beginPath(); g.moveTo(cx - 40 + p2 * 20, y + 112); g.lineTo(cx - 34 + p2 * 20, y + 126); g.lineTo(cx - 46 + p2 * 20, y + 126); g.closePath(); g.fill();
      }
      /* the dark doorway */
      g.fillStyle = 'rgba(4,4,6,0.97)';
      g.fillRect(cx - 30, y + 116, 60, 26);
      g.strokeStyle = 'rgba(125,26,32,0.7)'; g.lineWidth = 2;
      g.strokeRect(cx - 30, y + 116, 60, 26);
    })();

    /* falling petals, caught in the light */
    for (var pt = 0; pt < 70; pt++) {
      g.fillStyle = 'rgba(220,120,130,' + (0.10 + Math.random() * 0.25) + ')';
      g.beginPath();
      g.ellipse(Math.random() * Wd, Math.random() * worldH, 2.2, 1.2, Math.random() * 3, 0, 6.2832);
      g.fill();
    }
    A.noise(g, 0, 0, Wd, worldH, 420, 'rgba(230,225,210,ALPHA)', 0.06);
    return c;
  };

  /* ================================================================
     THE SEA — the cliff stair to the lighthouse, 1715
     ================================================================ */
  A.bgPirate = function (worldH, fate) {
    var c = canvas(worldH), g = c.getContext('2d'), Wd = E.W;
    g.fillStyle = A.grad(g, 0, 0, 0, worldH, [
      [0, '#0a1a26'], [0.2, '#08141f'], [0.6, '#061019'], [1, '#040a10']
    ]);
    g.fillRect(0, 0, Wd, worldH);
    /* storm cloud bank */
    for (var cl = 0; cl < 9; cl++) {
      g.fillStyle = 'rgba(18,30,44,' + (0.35 + Math.random() * 0.25) + ')';
      g.beginPath();
      g.ellipse(Wd * (0.05 + cl * 0.12), worldH * 0.03 + (cl % 3) * 22, 80, 22, 0, 0, 6.2832);
      g.fill();
    }
    /* the sea, filling the left half, with a long swell */
    var seaW = Wd * 0.40;
    var sg = g.createLinearGradient(0, 0, seaW, 0);
    sg.addColorStop(0, '#0a2230'); sg.addColorStop(1, '#0e3040');
    g.fillStyle = sg; g.fillRect(0, 0, seaW, worldH);
    for (var wy = 0; wy < worldH; wy += 7) {
      var amp = 0.06 + 0.07 * Math.sin(wy * 0.04);
      g.fillStyle = 'rgba(180,225,240,' + amp + ')';
      g.fillRect(0, wy, seaW * (0.4 + Math.random() * 0.6), 1.2);
    }
    /* moonlight on the water */
    for (var mw = 0; mw < 90; mw++) {
      var my = Math.random() * worldH, mxx = Math.random() * seaW;
      g.fillStyle = 'rgba(200,235,245,' + (0.05 + Math.random() * 0.16) + ')';
      g.fillRect(mxx, my, 8 + Math.random() * 26, 1);
    }
    /* the ship: low, black, waiting */
    (function ship() {
      var sx = seaW * 0.34, sy = worldH * 0.46;
      g.fillStyle = 'rgba(6,10,14,0.95)';
      g.beginPath();
      g.moveTo(sx - 62, sy); g.quadraticCurveTo(sx - 40, sy + 20, sx + 40, sy + 16);
      g.quadraticCurveTo(sx + 74, sy + 12, sx + 80, sy - 10);
      g.quadraticCurveTo(sx + 30, sy + 6, sx - 30, sy + 4);
      g.closePath(); g.fill();
      /* masts and tattered sails */
      g.strokeStyle = 'rgba(10,14,18,0.95)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(sx - 20, sy + 2); g.lineTo(sx - 24, sy - 96); g.stroke();
      g.beginPath(); g.moveTo(sx + 30, sy + 2); g.lineTo(sx + 34, sy - 72); g.stroke();
      g.fillStyle = 'rgba(40,52,62,0.5)';
      g.beginPath(); g.moveTo(sx - 24, sy - 92); g.quadraticCurveTo(sx - 54, sy - 50, sx - 26, sy - 30);
      g.lineTo(sx - 18, sy - 40); g.closePath(); g.fill();
      /* gunports, lit from inside */
      for (var gp = 0; gp < 4; gp++) {
        g.fillStyle = 'rgba(255,150,60,0.55)';
        g.fillRect(sx - 30 + gp * 20, sy + 2, 5, 4);
      }
      /* a lantern at the stern */
      g.fillStyle = 'rgba(255,180,90,0.85)';
      g.beginPath(); g.arc(sx + 68, sy - 12, 2.4, 0, 6.2832); g.fill();
    })();
    /* the cliff on the right, and the stair cut into it */
    g.fillStyle = '#0b0f13';
    g.beginPath();
    g.moveTo(seaW, worldH);
    g.lineTo(seaW + 10, worldH * 0.86);
    g.lineTo(seaW + 4, worldH * 0.7);
    g.lineTo(seaW + 26, worldH * 0.55);
    g.lineTo(seaW + 16, worldH * 0.4);
    g.lineTo(seaW + 40, worldH * 0.24);
    g.lineTo(seaW + 26, worldH * 0.1);
    g.lineTo(Wd, 0);
    g.lineTo(Wd, worldH);
    g.closePath(); g.fill();
    /* rock texture */
    for (var rk = 0; rk < 120; rk++) {
      var rx = seaW + Math.random() * (Wd - seaW), ry = Math.random() * worldH;
      g.fillStyle = 'rgba(30,40,50,' + (0.10 + Math.random() * 0.25) + ')';
      g.beginPath(); g.ellipse(rx, ry, 8 + Math.random() * 22, 3 + Math.random() * 8, Math.random() * 3, 0, 6.2832); g.fill();
    }
    /* the stair: treads cut into the cliff face */
    for (var sy2 = worldH; sy2 > worldH * 0.1; sy2 -= 30) {
      var t = 1 - (sy2 / worldH);
      var left = seaW + 26 - t * 6, right = Wd - 14;
      g.fillStyle = 'rgba(26,32,38,0.95)';
      g.fillRect(left, sy2 - 30, right - left, 30);
      g.fillStyle = 'rgba(160,190,205,0.10)';
      g.fillRect(left, sy2 - 30, right - left, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(left, sy2 - 3, right - left, 3);
    }
    /* rope railing along the sea edge */
    g.strokeStyle = 'rgba(140,115,80,0.55)'; g.lineWidth = 2;
    for (var ry2 = worldH * 0.12; ry2 < worldH; ry2 += 90) {
      g.fillStyle = 'rgba(90,74,52,0.9)';
      g.fillRect(seaW + 18, ry2, 4, 34);
    }
    g.beginPath();
    for (var ry3 = worldH * 0.12; ry3 < worldH; ry3 += 20) {
      var rx2 = seaW + 20 + Math.sin(ry3 * 0.02) * 3;
      if (ry3 === worldH * 0.12) g.moveTo(rx2, ry3 + 6); else g.lineTo(rx2, ry3 + 6);
    }
    g.stroke();
    /* palms, bent by the wind */
    function palm(x, y, s) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.strokeStyle = 'rgba(10,16,14,0.95)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-14, -50, -30, -92); g.stroke();
      g.lineWidth = 3;
      for (var f = 0; f < 7; f++) {
        var a = -2.4 + f * 0.36;
        g.beginPath(); g.moveTo(-30, -92);
        g.quadraticCurveTo(-30 + Math.cos(a) * 34, -92 + Math.sin(a) * 22, -30 + Math.cos(a) * 62, -92 + Math.sin(a) * 34);
        g.stroke();
      }
      g.restore();
    }
    palm(Wd - 26, worldH * 0.34, 1.1);
    palm(Wd - 40, worldH * 0.72, 0.9);
    /* the lighthouse at the top */
    (function lighthouse() {
      var cx = Wd * 0.52, y = worldH * 0.02;
      g.fillStyle = '#0d1418';
      g.beginPath();
      g.moveTo(cx - 34, y + 150); g.lineTo(cx - 22, y + 30); g.lineTo(cx + 22, y + 30); g.lineTo(cx + 34, y + 150);
      g.closePath(); g.fill();
      /* bands */
      g.fillStyle = 'rgba(200,220,230,0.10)';
      g.fillRect(cx - 30, y + 96, 60, 10);
      g.fillRect(cx - 26, y + 62, 52, 8);
      /* lamp room */
      g.fillStyle = 'rgba(255,190,100,0.9)';
      g.fillRect(cx - 15, y + 12, 30, 20);
      var gl = g.createRadialGradient(cx, y + 22, 0, cx, y + 22, 110);
      gl.addColorStop(0, 'rgba(255,180,90,0.42)');
      gl.addColorStop(1, 'rgba(255,180,90,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(cx, y + 22, 110, 0, 6.2832); g.fill();
      g.fillStyle = '#0d1418';
      g.beginPath(); g.moveTo(cx - 26, y + 12); g.lineTo(cx, y - 4); g.lineTo(cx + 26, y + 12); g.closePath(); g.fill();
      g.fillRect(cx - 1, y - 12, 2, 8);
    })();
    A.noise(g, 0, 0, Wd, worldH, 400, 'rgba(200,230,240,ALPHA)', 0.06);
    return c;
  };

  /* ================================================================
     THE CITY — inside the clock tower, 1888
     ================================================================ */
  A.bgFactory = function (worldH, fate) {
    var c = canvas(worldH), g = c.getContext('2d'), Wd = E.W;
    g.fillStyle = A.grad(g, 0, 0, 0, worldH, [
      [0, '#1a1510'], [0.15, '#141110'], [0.55, '#0d0b0a'], [1, '#080706']
    ]);
    g.fillRect(0, 0, Wd, worldH);
    /* furnace glow rising from the floor */
    var fg = g.createRadialGradient(Wd / 2, worldH, 20, Wd / 2, worldH, worldH * 0.55);
    fg.addColorStop(0, 'rgba(255,120,40,0.30)');
    fg.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = fg; g.fillRect(0, 0, Wd, worldH);

    /* riveted iron columns, both sides, with cross bracing */
    function column(x, y0, y1) {
      var cg = g.createLinearGradient(x - 22, 0, x + 22, 0);
      cg.addColorStop(0, '#141312'); cg.addColorStop(0.35, '#3c3a37'); cg.addColorStop(1, '#151312');
      g.fillStyle = cg;
      g.fillRect(x - 22, y0, 44, y1 - y0);
      /* rivets */
      for (var ry = y0 + 12; ry < y1; ry += 22) {
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.beginPath(); g.arc(x - 14, ry, 1.8, 0, 6.2832); g.fill();
        g.beginPath(); g.arc(x + 14, ry, 1.8, 0, 6.2832); g.fill();
        g.fillStyle = 'rgba(200,190,170,0.10)';
        g.beginPath(); g.arc(x - 14, ry - 1, 1, 0, 6.2832); g.fill();
      }
      /* flanges */
      g.fillStyle = '#26241f';
      g.fillRect(x - 26, y0, 52, 8);
    }
    column(30, 0, worldH); column(Wd - 30, 0, worldH);
    /* cross braces between the columns and the wall */
    g.strokeStyle = 'rgba(30,28,24,0.9)'; g.lineWidth = 5;
    for (var by = 60; by < worldH; by += 300) {
      g.beginPath(); g.moveTo(52, by); g.lineTo(96, by + 120); g.stroke();
      g.beginPath(); g.moveTo(Wd - 52, by + 150); g.lineTo(Wd - 96, by + 270); g.stroke();
    }
    /* catwalk decks crossing the shaft */
    for (var dy = 200; dy < worldH; dy += 340) {
      g.fillStyle = 'rgba(40,37,32,0.95)';
      g.fillRect(48, dy, Wd - 96, 9);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      for (var gx = 52; gx < Wd - 52; gx += 14) g.fillRect(gx, dy + 2, 7, 5);
      g.strokeStyle = 'rgba(90,84,70,0.5)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(48, dy - 26); g.lineTo(Wd - 48, dy - 26); g.stroke();
      for (var gy = 52; gy < Wd - 52; gy += 26) {
        g.beginPath(); g.moveTo(gy, dy - 26); g.lineTo(gy, dy); g.stroke();
      }
    }
    /* pipes running the height of the shaft */
    function pipe(x, col, w) {
      g.fillStyle = col;
      g.fillRect(x - w / 2, 0, w, worldH);
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(x - w / 2 + 1, 0, 2, worldH);
      for (var jy = 40; jy < worldH; jy += 120) {
        g.fillStyle = 'rgba(20,18,16,0.9)';
        g.fillRect(x - w / 2 - 3, jy, w + 6, 6);
      }
    }
    pipe(74, '#3a3530', 12); pipe(Wd - 74, '#33302a', 9); pipe(Wd - 104, '#4a3f2c', 6);
    /* pressure gauges */
    for (var ga = 0; ga < 6; ga++) {
      var gx2 = ga % 2 ? Wd - 108 : 92, gy2 = worldH * 0.12 + ga * 300;
      g.fillStyle = '#1c1a16'; g.beginPath(); g.arc(gx2, gy2, 11, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(200,180,120,0.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(gx2, gy2, 8, 0, 6.2832); g.stroke();
      g.strokeStyle = 'rgba(255,90,60,0.9)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(gx2, gy2); g.lineTo(gx2 + 5, gy2 - 5); g.stroke();
    }
    /* soot and sparks */
    A.noise(g, 0, 0, Wd, worldH, 700, 'rgba(220,210,190,ALPHA)', 0.05);
    /* the great clock face at the top: the gate is its heart */
    (function clock() {
      var cx = Wd / 2, cy = worldH * 0.085, R = 108;
      g.fillStyle = 'rgba(24,22,19,0.98)';
      g.beginPath(); g.arc(cx, cy, R, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(180,150,90,0.55)'; g.lineWidth = 5;
      g.beginPath(); g.arc(cx, cy, R - 4, 0, 6.2832); g.stroke();
      g.strokeStyle = 'rgba(120,100,60,0.35)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx, cy, R - 16, 0, 6.2832); g.stroke();
      /* hour marks, arabic-indic numerals */
      for (var hh = 0; hh < 12; hh++) {
        var a = (hh / 12) * 6.2832 - 1.5708;
        var tx = cx + Math.cos(a) * (R - 26), ty = cy + Math.sin(a) * (R - 26);
        g.fillStyle = 'rgba(220,200,160,0.45)';
        g.font = '600 13px "Noto Kufi Arabic",system-ui,sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('٠١٢٣٤٥٦٧٨٩'[hh % 10] === undefined ? '' : ['١٢','١','٢','٣','٤','٥','٦','٧','٨','٩','١٠','١١'][hh], tx, ty, 20);
      }
      /* the hands, stopped at the hour of the gate */
      g.strokeStyle = 'rgba(230,210,170,0.7)'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 30, cy - 44); g.stroke();
      g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 52, cy - 18); g.stroke();
      g.fillStyle = 'rgba(255,150,60,0.9)';
      g.beginPath(); g.arc(cx, cy, 6, 0, 6.2832); g.fill();
      var gl = g.createRadialGradient(cx, cy, 0, cx, cy, 70);
      gl.addColorStop(0, 'rgba(255,140,60,0.30)');
      gl.addColorStop(1, 'rgba(255,140,60,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(cx, cy, 70, 0, 6.2832); g.fill();
    })();
    return c;
  };

  /* ================================================================
     THE FUTURE — the core shaft, 2100
     ================================================================ */
  A.bgFuture = function (worldH, fate) {
    var c = canvas(worldH), g = c.getContext('2d'), Wd = E.W;
    g.fillStyle = A.grad(g, 0, 0, 0, worldH, [
      [0, '#061018'], [0.2, '#04080e'], [0.6, '#04060a'], [1, '#020305']
    ]);
    g.fillRect(0, 0, Wd, worldH);
    /* the far city seen through the shaft wall: a grid of cold windows */
    for (var gx = 8; gx < Wd; gx += 16) {
      for (var gy = 0; gy < worldH; gy += 16) {
        if (Math.random() < 0.20) {
          g.fillStyle = Math.random() < 0.7 ? 'rgba(60,200,230,' + (0.05 + Math.random() * 0.18) + ')' : 'rgba(255,60,140,' + (0.04 + Math.random() * 0.12) + ')';
          g.fillRect(gx, gy, 7, 5);
        }
      }
    }
    g.fillStyle = 'rgba(3,5,8,0.6)'; g.fillRect(0, 0, Wd, worldH);

    /* structural ribs receding up the shaft */
    function rib(y, w, a) {
      g.strokeStyle = 'rgba(80,180,210,' + a + ')';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(Wd / 2 - w, y); g.lineTo(Wd / 2 - w * 0.7, y - 16);
      g.lineTo(Wd / 2 + w * 0.7, y - 16); g.lineTo(Wd / 2 + w, y);
      g.stroke();
      g.fillStyle = 'rgba(6,12,18,0.9)';
      g.fillRect(Wd / 2 - w, y, 10, 26);
      g.fillRect(Wd / 2 + w - 10, y, 10, 26);
      g.fillStyle = 'rgba(72,232,255,' + (a * 0.5) + ')';
      g.fillRect(Wd / 2 - w + 3, y + 4, 4, 16);
      g.fillRect(Wd / 2 + w - 7, y + 4, 4, 16);
    }
    for (var ry = 40; ry < worldH; ry += 120) rib(ry, 150 - (ry / worldH) * 20, 0.30);
    /* glass wall panels with vertical light seams */
    g.strokeStyle = 'rgba(60,200,230,0.10)'; g.lineWidth = 1.2;
    for (var sx = 40; sx < Wd - 20; sx += 44) {
      g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + 8, worldH); g.stroke();
    }
    /* cables hanging in the shaft */
    for (var cb = 0; cb < 8; cb++) {
      var cx2 = 30 + cb * 48;
      g.strokeStyle = 'rgba(30,50,60,0.8)'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(cx2, 0);
      g.bezierCurveTo(cx2 + 12, worldH * 0.3, cx2 - 12, worldH * 0.7, cx2 + 6, worldH);
      g.stroke();
    }
    /* holographic signs in arabic, floating at intervals */
    var signs = ['البوابة', 'الخلود', 'الروح', 'العهد'];
    for (var hs = 0; hs < 7; hs++) {
      var hy = worldH * 0.10 + hs * 300;
      var hx = hs % 2 ? Wd - 92 : 44;
      g.save();
      g.globalAlpha = 0.9;
      g.strokeStyle = 'rgba(72,232,255,0.35)'; g.lineWidth = 1;
      g.strokeRect(hx - 4, hy - 12, 72, 24);
      g.fillStyle = 'rgba(72,232,255,0.12)';
      g.fillRect(hx - 4, hy - 12, 72, 24);
      g.fillStyle = 'rgba(196,250,255,0.95)';
      g.font = '600 12px "Noto Kufi Arabic",system-ui,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(signs[hs % signs.length], hx + 32, hy, 64);
      g.restore();
    }
    /* the core at the top */
    (function core() {
      var cx = Wd / 2, cy = worldH * 0.06;
      for (var ring = 0; ring < 3; ring++) {
        g.strokeStyle = ring === 0 ? 'rgba(72,232,255,0.55)' : 'rgba(255,46,136,0.25)';
        g.lineWidth = ring === 0 ? 3 : 1.4;
        g.beginPath(); g.arc(cx, cy, 52 + ring * 18, 0, 6.2832); g.stroke();
      }
      var gl = g.createRadialGradient(cx, cy, 0, cx, cy, 120);
      gl.addColorStop(0, 'rgba(72,232,255,0.35)');
      gl.addColorStop(0.5, 'rgba(40,140,200,0.12)');
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(cx, cy, 120, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(220,250,255,0.95)';
      g.beginPath(); g.arc(cx, cy, 16, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(72,232,255,0.9)';
      g.beginPath(); g.arc(cx, cy, 26, 0, 6.2832); g.fill();
    })();
    A.noise(g, 0, 0, Wd, worldH, 500, 'rgba(120,220,255,ALPHA)', 0.07);
    return c;
  };

  /* ================================================================
     BETWEEN THE AGES — the arena where you meet yourself
     ================================================================ */
  A.bgArena = function (H) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(E.W); c.height = Math.ceil(H);
    var g = c.getContext('2d'), Wd = E.W;
    g.fillStyle = A.grad(g, 0, 0, 0, H, [[0, '#0a0810'], [0.5, '#060409'], [1, '#0a0710']]);
    g.fillRect(0, 0, Wd, H);
    /* seven arches around the floor, one per life */
    var colors = ['#e2b060', '#6fa8d8', '#8fd3ff', '#e0685c', '#ffb04a', '#ff9a3c', '#48e8ff'];
    for (var i = 0; i < 7; i++) {
      var a = Math.PI + (i / 6) * Math.PI;
      var ax = Wd / 2 + Math.cos(a) * Wd * 0.42;
      var ay = H * 0.46 + Math.sin(a) * 54;
      g.strokeStyle = colors[i] + '44';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ax - 16, ay + 40); g.lineTo(ax - 16, ay);
      g.quadraticCurveTo(ax, ay - 26, ax + 16, ay);
      g.lineTo(ax + 16, ay + 40);
      g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(ax - 14, ay + 2, 28, 38);
    }
    /* the floor: concentric rings of light */
    var cy = H * 0.72;
    for (var r = 0; r < 6; r++) {
      g.strokeStyle = 'rgba(255,230,190,' + (0.10 - r * 0.012) + ')';
      g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(Wd / 2, cy, 60 + r * 34, 18 + r * 10, 0, 0, 6.2832); g.stroke();
    }
    var gl = g.createRadialGradient(Wd / 2, cy, 0, Wd / 2, cy, 200);
    gl.addColorStop(0, 'rgba(255,200,140,0.16)');
    gl.addColorStop(1, 'rgba(255,200,140,0)');
    g.fillStyle = gl;
    g.beginPath(); g.arc(Wd / 2, cy, 200, 0, 6.2832); g.fill();
    /* dust in the air */
    A.noise(g, 0, 0, Wd, H, 260, 'rgba(255,230,190,ALPHA)', 0.10);
    return c;
  };
})();
