/* ETERNAL — الخلود :: core (canvas, input, loop, scene manager) */
(function () {
  var E = (window.E = window.E || {});
  E.W = 390;                       // fixed logical width (mobile-first)
  E.H = 844;                       // logical height, recomputed on resize
  E.dpr = Math.min(window.devicePixelRatio || 1, 2);
  // render scale: full on capable devices, stepped down once if frames come in slow
  E.quality = 1;
  var cv = (E.cv = document.getElementById('game'));
  var ctx = (E.ctx = cv.getContext('2d', { alpha: false }));

  /* ---------- math ---------- */
  E.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  E.lerp = function (a, b, t) { return a + (b - a) * t; };
  E.rand = function (a, b) { return a + Math.random() * (b - a); };
  E.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
  E.ease = function (t) { return t * t * (3 - 2 * t); };
  E.now = function () { return performance.now(); };

  /* ---------- canvas sizing: fixed 390 logical width, height follows device ---------- */
  E.resize = function () {
    var cw = cv.clientWidth || window.innerWidth;
    var ch = cv.clientHeight || window.innerHeight;
    E.dpr = Math.min(window.devicePixelRatio || 1, 2) * E.quality;
    cv.width = Math.round(cw * E.dpr);
    cv.height = Math.round(ch * E.dpr);
    E.scale = cw / E.W;
    E.H = ch / E.scale;
    E.viewH = E.H;
    if (E.scene && E.scene.resize) E.scene.resize();
  };
  /* re-back the canvas at a new device pixel ratio without touching the layout
     or the scene state (used by the quality watchdog, mid-play) */
  E.rebacking = function () {
    var cw = cv.clientWidth || window.innerWidth;
    var ch = cv.clientHeight || window.innerHeight;
    E.dpr = Math.min(window.devicePixelRatio || 1, 2) * E.quality;
    cv.width = Math.round(cw * E.dpr);
    cv.height = Math.round(ch * E.dpr);
    E.scale = cw / E.W;
    E.H = ch / E.scale;
    E.viewH = E.H;
  };
  E.begin = function () {
    ctx.setTransform(E.dpr * E.scale, 0, 0, E.dpr * E.scale, 0, 0);
  };
  E.clear = function (color) {
    ctx.fillStyle = color || '#07060a';
    ctx.fillRect(0, 0, E.W, E.H);
  };

  /* ---------- glow sprites (pre-rendered: cheap on mid-range Android) ---------- */
  var glowCache = {};
  E.glow = function (color) {
    if (glowCache[color]) return glowCache[color];
    var s = 96, c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, color);
    grd.addColorStop(0.35, color);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1;
    g.fillStyle = grd;
    g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 6.2832); g.fill();
    glowCache[color] = c;
    return c;
  };
  E.blob = function (x, y, r, color, alpha) {
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.drawImage(E.glow(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  };

  /* ---------- input: floating stick + tap ---------- */
  var I = (E.input = {
    down: false, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0, mag: 0, t0: 0, moved: 0, id: null
  });
  var listeners = [];
  E.onPointerDown = function (fn) { listeners.push({ d: fn }); };
  E.onPointerMove = function (fn) { listeners.push({ m: fn }); };
  E.onPointerUp = function (fn) { listeners.push({ u: fn }); };
  E.onTap = function (fn) { listeners.push({ t: fn }); };
  function emit(kind, a, b) {
    for (var i = 0; i < listeners.length; i++) if (listeners[i][kind]) listeners[i][kind](a, b);
  }
  E.clearListeners = function () { listeners = []; };

  function local(ev) {
    var r = cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / E.scale, y: (ev.clientY - r.top) / E.scale };
  }
  cv.addEventListener('pointerdown', function (ev) {
    ev.preventDefault();
    if (I.id !== null) return;
    var p = local(ev);
    I.id = ev.pointerId; I.down = true;
    I.ox = I.x = p.x; I.oy = I.y = p.y;
    I.dx = I.dy = 0; I.mag = 0; I.moved = 0; I.t0 = E.now();
    if (cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
    emit('d', p.x, p.y);
  }, { passive: false });
  cv.addEventListener('pointermove', function (ev) {
    if (!I.down || ev.pointerId !== I.id) return;
    ev.preventDefault();
    var p = local(ev);
    var dx = p.x - I.ox, dy = p.y - I.oy;
    var m = Math.sqrt(dx * dx + dy * dy);
    I.moved = Math.max(I.moved, m);
    var maxR = 52;
    if (m > maxR) { var k = maxR / m; dx *= k; dy *= k; m = maxR; }
    I.x = p.x; I.y = p.y; I.dx = dx; I.dy = dy; I.mag = m / maxR;
    emit('m', p.x, p.y);
  }, { passive: false });
  function up(ev) {
    if (!I.down || (ev && ev.pointerId !== I.id)) return;
    var quick = E.now() - I.t0 < 260 && I.moved < 14;
    var px = I.x, py = I.y;
    I.down = false; I.id = null; I.dx = I.dy = 0; I.mag = 0;
    emit('u', px, py);
    if (quick) emit('t', px, py);
  }
  cv.addEventListener('pointerup', function (ev) { ev.preventDefault(); up(ev); }, { passive: false });
  cv.addEventListener('pointercancel', function (ev) { up(ev); }, { passive: false });
  window.addEventListener('blur', function () { I.down = false; I.id = null; I.dx = I.dy = 0; I.mag = 0; });

  /* ---------- scene manager ---------- */
  E.scenes = {};
  E.scene = null;
  E.sceneName = '';
  E.go = function (name, arg) {
    var s = E.scenes[name];
    if (!s) return;
    listeners = [];
    E.scene = s; E.sceneName = name;
    if (s.enter) s.enter(arg || {});
  };
  E.time = 0;

  /* ---------- loop ---------- */
  var last = 0;
  var ftimes = [];                       // rolling frame times for the quality watchdog
  function frame(t) {
    if (!last) last = t;
    var raw = (t - last) / 1000;
    var dt = raw;
    last = t;
    if (dt > 1 / 25) dt = 1 / 25;       // clamp: stable on slow devices
    // if the device cannot hold ~42fps at full resolution, drop the render scale once
    if (raw > 0 && raw < 0.5 && E.time > 1.2 && E.quality > 0.7) {
      ftimes.push(raw);
      if (ftimes.length > 28) {
        ftimes.sort(function (a, b) { return a - b; });
        if (ftimes[14] > 0.026) { E.quality = 0.7; E.rebacking(); }
        ftimes.length = 0;
      }
    }
    if (dt < 0) dt = 0;
    E.time += dt;
    E.begin();
    if (E.scene) {
      if (E.scene.update) E.scene.update(dt);
      if (E.scene.draw) E.scene.draw(ctx);
    }
    requestAnimationFrame(frame);
  }
  E.start = function () {
    E.resize();
    requestAnimationFrame(frame);
  };
  window.addEventListener('resize', function () { E.resize(); });
  window.addEventListener('orientationchange', function () { setTimeout(E.resize, 120); });
  E.ready = true;
})();
