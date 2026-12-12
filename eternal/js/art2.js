/* ETERNAL :: art2 — the seven bodies of one soul, the people it meets, shared drawing parts */
(function () {
  var E = window.E, A = E.art, ctx = E.ctx;

  /* ======================= shared parts ======================= */
  A.grad = function (g, x0, y0, x1, y1, stops) {
    var grd = g.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) grd.addColorStop(stops[i][0], stops[i][1]);
    return grd;
  };
  A.noise = function (g, x, y, w, h, n, col, a) {
    for (var i = 0; i < n; i++) {
      g.fillStyle = col.replace('ALPHA', (Math.random() * a).toFixed(3));
      g.fillRect(x + Math.random() * w, y + Math.random() * h, 1.5, 1.5);
    }
  };
  /* a band of repeating small marks, used for carving, cuneiform and circuitry */
  A.band = function (g, x, y, w, h, n, col, kind) {
    for (var i = 0; i < n; i++) {
      var px = x + (i + 0.5) * (w / n);
      g.fillStyle = col;
      if (kind === 'cuneiform') {
        g.beginPath(); g.moveTo(px - 4, y + h * 0.5); g.lineTo(px + 4, y + h * 0.15);
        g.lineTo(px + 2, y + h * 0.55); g.lineTo(px + 5, y + h * 0.9); g.closePath(); g.fill();
        g.fillRect(px - 5, y + h * 0.5, 5, 1.2);
      } else if (kind === 'circuit') {
        g.fillRect(px - 3, y + h * 0.5, 6, 1.2);
        g.fillRect(px + (i % 2 ? 2 : -3), y + h * 0.5, 1.2, h * 0.34);
      } else {
        g.fillRect(px - 1, y + h * 0.3, 2, h * 0.4);
        g.fillRect(px - 4, y + h * 0.5, 8, 1.4);
      }
    }
  };
  A.rain = function (arr, dt, W, H, speed) {
    for (var i = 0; i < arr.length; i++) {
      var r = arr[i];
      r.y += r.v * speed * dt; r.x -= r.v * 0.22 * speed * dt;
      if (r.y > H + 10) { r.y = -14; r.x = E.rand(-20, W + 20); }
      if (r.x < -20) r.x = W + 10;
    }
  };

  /* ======================= the people you meet ======================= */
  /* a standing figure with a lamp; warm = the spared one come back to help */
  A.friend = function (x, y, t, seed, warm, pal, fallen) {
    var hp = HERO[pal] || HERO.egypt;
    ctx.save();
    ctx.translate(x, y);
    var br = Math.sin(t * 1.6 + seed) * 0.8;
    ctx.globalAlpha = fallen ? 0.45 : 1;
    /* they belong to the world they are standing in: a little of its light on them */
    E.blob(0, -8, 20, hp.aura, 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 16, 11, 4, 0, 0, 6.2832); ctx.fill();
    if (fallen) {
      ctx.translate(0, 12); ctx.rotate(1.2);
    }
    var robe = warm ? '#6b4a2a' : '#2b3138';
    var skin = warm ? '#e8c79a' : '#c8bca6';
    /* robe */
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(-7, 14); ctx.quadraticCurveTo(-8, 0, -5, -6 + br);
    ctx.lineTo(5, -6 + br); ctx.quadraticCurveTo(8, 0, 7, 14);
    ctx.closePath(); ctx.fill();
    /* shoulders and a rim of the age's light along the robe */
    ctx.strokeStyle = hp.rim; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-7, 14); ctx.quadraticCurveTo(-8, 0, -5, -6 + br);
    ctx.stroke();
    ctx.globalAlpha = fallen ? 0.45 : 1;
    /* head */
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(br * 0.5, -11, 5.2, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(30,22,16,0.9)';
    ctx.beginPath(); ctx.arc(br * 0.5, -13, 5.3, 3.2, 6.1); ctx.fill();
    /* a face, so it is a person and not a mannequin */
    ctx.fillStyle = 'rgba(30,22,16,0.55)';
    ctx.fillRect(br * 0.5 - 2.6, -11.4, 1.5, 1.5);
    ctx.fillRect(br * 0.5 + 1.1, -11.4, 1.5, 1.5);
    if (warm) {
      /* the lamp they carry, and the light it gives back */
      E.blob(9, -2, 20, 'rgba(255,190,110,0.8)', 0.85);
      ctx.fillStyle = '#ffe6b0';
      ctx.beginPath(); ctx.ellipse(9, -2, 2.2, 3.4, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,150,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(9, -2, 7, 0, 6.2832); ctx.stroke();
    }
    ctx.restore();
  };

  /* ======================= the seven bodies ======================= */
  var HERO = {
    egypt: { aura: 'rgba(255,150,45,0.46)', rim: 'rgba(255,228,175,0.92)', cloth: '#2a1809', skin: '#e9c99e', accent: '#e2b060' },
    babylon: { aura: 'rgba(90,150,255,0.42)', rim: 'rgba(190,225,255,0.9)', cloth: '#141f38', skin: '#e4c9a6', accent: '#6fa8d8' },
    viking: { aura: 'rgba(120,190,255,0.40)', rim: 'rgba(210,238,255,0.9)', cloth: '#1a2018', skin: '#e3c4a2', accent: '#8fd3ff' },
    samurai: { aura: 'rgba(230,90,70,0.42)', rim: 'rgba(255,205,195,0.9)', cloth: '#14100f', skin: '#e8c9a4', accent: '#e0685c' },
    pirate: { aura: 'rgba(255,165,60,0.46)', rim: 'rgba(255,220,170,0.92)', cloth: '#12212a', skin: '#e6c39c', accent: '#ffb04a' },
    industrial: { aura: 'rgba(255,140,50,0.44)', rim: 'rgba(255,215,170,0.9)', cloth: '#1b1815', skin: '#e2c3a0', accent: '#ff9a3c' },
    future: { aura: 'rgba(60,220,255,0.42)', rim: 'rgba(190,250,255,0.92)', cloth: '#0a1220', skin: '#d9e6ee', accent: '#48e8ff' }
  };
  A.HERO = HERO;

  A.hero = function (x, y, t, light, era, moving) {
    var p = HERO[era] || HERO.egypt;
    var sway = moving ? Math.sin(t * 11) * 1.7 : Math.sin(t * 1.8) * 0.6;
    var step = moving ? Math.sin(t * 11) : 0;
    E.blob(x, y, 24 + light * 0.30, p.aura, 0.72);
    ctx.save();
    ctx.translate(x, y); ctx.scale(1.26, 1.26);
    /* shadow */
    ctx.globalAlpha = 0.34; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 16, 12, 4, 0, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;

    /* legs */
    ctx.strokeStyle = p.cloth; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 4); ctx.lineTo(-4 + step * 3, 15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3, 4); ctx.lineTo(4 - step * 3, 15); ctx.stroke();

    /* body */
    ctx.fillStyle = p.cloth;
    if (era === 'samurai') {
      ctx.beginPath();
      ctx.moveTo(-9, 14); ctx.quadraticCurveTo(-9, 0, -5 + sway, -7);
      ctx.lineTo(5 + sway, -7); ctx.quadraticCurveTo(9, 0, 9, 14);
      ctx.closePath(); ctx.fill();
      /* obi */
      ctx.fillStyle = 'rgba(120,30,32,0.95)'; ctx.fillRect(-9, 0, 18, 4);
      /* shoulder plates */
      ctx.fillStyle = 'rgba(40,34,30,0.95)';
      ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(-4, -9); ctx.lineTo(-3, -2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(11, -6); ctx.lineTo(4, -9); ctx.lineTo(3, -2); ctx.closePath(); ctx.fill();
    } else if (era === 'pirate') {
      ctx.beginPath();
      ctx.moveTo(-11, 15); ctx.quadraticCurveTo(-8, 0, -5 + sway, -7);
      ctx.lineTo(5 + sway, -7); ctx.quadraticCurveTo(8, 0, 11, 15);
      ctx.closePath(); ctx.fill();
      /* coat lapels */
      ctx.strokeStyle = 'rgba(200,170,120,0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-5 + sway, -6); ctx.lineTo(-2, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(5 + sway, -6); ctx.lineTo(2, 8); ctx.stroke();
    } else if (era === 'industrial') {
      ctx.beginPath();
      ctx.moveTo(-10, 15); ctx.quadraticCurveTo(-8, 0, -5 + sway, -7);
      ctx.lineTo(5 + sway, -7); ctx.quadraticCurveTo(8, 0, 10, 15);
      ctx.closePath(); ctx.fill();
      /* brass buttons */
      ctx.fillStyle = 'rgba(210,170,80,0.7)';
      for (var b = 0; b < 3; b++) { ctx.beginPath(); ctx.arc(0, -2 + b * 4, 1, 0, 6.2832); ctx.fill(); }
    } else if (era === 'future') {
      ctx.beginPath();
      ctx.moveTo(-8, 15); ctx.quadraticCurveTo(-7, 0, -4 + sway, -7);
      ctx.lineTo(4 + sway, -7); ctx.quadraticCurveTo(7, 0, 8, 15);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(72,232,255,0.75)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(6, 10); ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-9, 14); ctx.quadraticCurveTo(-8, -2, -5 + sway, -8);
      ctx.lineTo(5 + sway, -8); ctx.quadraticCurveTo(8, -2, 9, 14);
      ctx.closePath(); ctx.fill();
    }
    /* rim light down the cloak */
    ctx.strokeStyle = p.rim; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(-9, 14); ctx.quadraticCurveTo(-8, -2, -5 + sway, -8);
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* head and headgear */
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.arc(sway * 0.6, -13, 5.4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = p.cloth;
    if (era === 'egypt') {
      /* nemes headdress: two flat lappets either side */
      ctx.beginPath();
      ctx.moveTo(-6.4, -16); ctx.lineTo(-8.2, -4); ctx.lineTo(-4.6, -4); ctx.lineTo(-4.2, -15);
      ctx.lineTo(4.2, -15); ctx.lineTo(4.6, -4); ctx.lineTo(8.2, -4); ctx.lineTo(6.4, -16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(226,176,96,0.85)';
      ctx.fillRect(-6.4, -17.4, 12.8, 2.6);
      /* the cobra at the brow */
      ctx.fillStyle = 'rgba(255,210,120,0.95)';
      ctx.beginPath(); ctx.arc(0, -17.6, 1.7, 0, 6.2832); ctx.fill();
    } else if (era === 'babylon') {
      /* conical cap and a beard */
      ctx.beginPath(); ctx.moveTo(-5.4, -15); ctx.lineTo(0, -24); ctx.lineTo(5.4, -15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(20,24,34,0.95)';
      ctx.beginPath(); ctx.moveTo(-4, -10); ctx.quadraticCurveTo(0, -2, 4, -10); ctx.quadraticCurveTo(0, -7, -4, -10); ctx.fill();
      ctx.fillStyle = 'rgba(226,176,96,0.6)'; ctx.fillRect(-5.4, -15.6, 10.8, 1.6);
    } else if (era === 'viking') {
      /* helm with a nose guard */
      ctx.beginPath(); ctx.arc(0, -14, 6, 3.14, 6.28); ctx.fill();
      ctx.fillRect(-6, -14.4, 12, 2.2);
      ctx.fillStyle = 'rgba(200,215,225,0.85)'; ctx.fillRect(-1, -14, 2, 5);
    } else if (era === 'samurai') {
      /* topknot and a dark brow band */
      ctx.beginPath(); ctx.arc(0, -15.6, 5.6, 3.2, 6.1); ctx.fill();
      ctx.fillStyle = 'rgba(12,10,10,0.95)';
      ctx.beginPath(); ctx.arc(0, -19, 2.6, 0, 6.2832); ctx.fill();
      ctx.fillRect(-5.4, -16.6, 10.8, 1.8);
    } else if (era === 'pirate') {
      /* tricorn: three points */
      ctx.beginPath();
      ctx.moveTo(-9, -15); ctx.lineTo(-3, -21); ctx.lineTo(0, -18.4);
      ctx.lineTo(3, -21); ctx.lineTo(9, -15); ctx.lineTo(0, -13.6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(226,176,96,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8, -15); ctx.lineTo(8, -15); ctx.stroke();
    } else if (era === 'industrial') {
      /* flat cap and goggles */
      ctx.beginPath(); ctx.arc(0, -15.4, 5.8, 3.2, 6.1); ctx.fill();
      ctx.fillRect(-7.4, -15.6, 14.8, 1.8);
      ctx.fillStyle = 'rgba(255,190,90,0.85)';
      ctx.beginPath(); ctx.arc(-2.2, -13.4, 1.9, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(2.2, -13.4, 1.9, 0, 6.2832); ctx.fill();
    } else if (era === 'future') {
      /* visor */
      ctx.fillStyle = 'rgba(10,18,28,0.95)';
      ctx.beginPath(); ctx.arc(0, -14.6, 5.8, 3.2, 6.1); ctx.fill();
      ctx.fillStyle = 'rgba(72,232,255,0.95)';
      ctx.fillRect(-4.6, -14.4, 9.2, 1.7);
      E.blob(0, -14, 12, 'rgba(72,232,255,0.6)', 0.7);
    }

    /* ---------- the weapon, in the forward hand ---------- */
    ctx.save();
    ctx.translate(7, -4);
    if (era === 'egypt') {
      /* a khopesh held low, sand running off it */
      ctx.strokeStyle = 'rgba(226,176,96,0.95)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(4, -6, 10, -10); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,150,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(3, -4, 8, -8); ctx.stroke();
    } else if (era === 'babylon') {
      /* a clay tablet, its lines alight */
      ctx.fillStyle = 'rgba(30,42,66,0.95)';
      A.rrect(-4, -9, 9, 12, 1.5); ctx.fill();
      ctx.strokeStyle = 'rgba(120,200,255,0.95)'; ctx.lineWidth = 0.9;
      for (var l = 0; l < 3; l++) { ctx.beginPath(); ctx.moveTo(-2.4, -7 + l * 3); ctx.lineTo(3.4, -7 + l * 3); ctx.stroke(); }
      E.blob(1, -4, 14, 'rgba(120,190,255,0.55)', 0.7);
    } else if (era === 'viking') {
      /* axe over the shoulder */
      ctx.strokeStyle = 'rgba(120,90,60,0.95)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(2, -12); ctx.stroke();
      ctx.fillStyle = 'rgba(190,205,215,0.95)';
      ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(10, -15); ctx.lineTo(11, -8); ctx.lineTo(3, -7); ctx.closePath(); ctx.fill();
    } else if (era === 'samurai') {
      /* katana, blade catching the light */
      ctx.strokeStyle = 'rgba(240,246,255,0.95)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-1, 4); ctx.quadraticCurveTo(8, -6, 14, -16); ctx.stroke();
      ctx.strokeStyle = 'rgba(20,16,14,0.95)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(1, 1); ctx.stroke();
    } else if (era === 'pirate') {
      /* pistol raised */
      ctx.fillStyle = 'rgba(60,44,30,0.95)';
      ctx.fillRect(-2, -2, 10, 3.2);
      ctx.fillRect(-1, 1, 3, 5);
      ctx.fillStyle = 'rgba(200,180,140,0.9)';
      ctx.fillRect(8, -1.6, 3, 2.4);
    } else if (era === 'industrial') {
      /* a pipe wrench, and a wisp of steam */
      ctx.strokeStyle = 'rgba(150,150,155,0.95)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-1, 6); ctx.lineTo(4, -10); ctx.stroke();
      ctx.strokeStyle = 'rgba(180,180,185,0.95)'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(5, -12, 3.2, 0.6, 4.4); ctx.stroke();
      E.blob(6, -14, 10, 'rgba(230,240,255,0.25)', 0.5);
    } else if (era === 'future') {
      /* an energy edge, hard light */
      var fl = 0.7 + 0.3 * Math.sin(t * 14);
      ctx.strokeStyle = 'rgba(120,245,255,' + fl + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(6, -14); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(6, -14); ctx.stroke();
      E.blob(3, -6, 16, 'rgba(72,232,255,0.5)', 0.7);
    }
    ctx.restore();

    /* ---------- the flame itself, in the other hand ---------- */
    var fh = 12 + Math.sin(t * 12) * 1.3 + Math.random() * 1.1;
    var fs = 0.55 + light / 100 * 0.55;
    E.blob(x - 11, y - 8, fh * 1.6 * fs, p.accent === '#48e8ff' ? 'rgba(140,240,255,0.95)' : 'rgba(255,185,95,0.95)', 0.95);
    ctx.fillStyle = '#fff8e8';
    ctx.beginPath(); ctx.ellipse(x - 11, y - 9, 2.1, 4.2 * fs, 0, 0, 6.2832); ctx.fill();
    ctx.restore();
  };
})();
