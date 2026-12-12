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

  /* A landscape screen renders only the rotate card. The running scene is
     kept at its last portrait dimensions until the device is upright again. */
  E.landscape = false;
  function backCanvas(cw, ch) {
    E.dpr = Math.min(window.devicePixelRatio || 1, 2) * E.quality;
    cv.width = Math.round(cw * E.dpr);
    cv.height = Math.round(ch * E.dpr);
  }
  E.resize = function () {
    var cw = cv.clientWidth || window.innerWidth;
    var ch = cv.clientHeight || window.innerHeight;
    var wide = cw > ch;
    var newH = ch / (cw / E.W);
    if (wide !== E.landscape || (!wide && E.scale && Math.abs(newH - E.H) > 0.5)) clearPointer();
    E.landscape = wide;
    E.paintVersion = (E.paintVersion || 0) + 1;
    backCanvas(cw, ch);
    E.screenW = cw; E.screenH = ch;
    var mute = document.getElementById('mute');
    E.controlTop = mute ? mute.offsetTop : 10;
    if (!wide) {
      E.scale = cw / E.W;
      E.H = E.viewH = newH;
      if (E.scene && E.scene.resize) E.scene.resize();
    }
    syncAudio();
  };
  E.rebacking = function () { backCanvas(E.screenW, E.screenH); };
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
  var overlayPress = 0;
  function clearPointer() {
    var wasDown = I.down && !overlayPress;
    I.down = false; I.id = null; I.dx = I.dy = I.mag = 0;
    overlayPress = 0;
    if (wasDown) emit('u', I.x, I.y);
  }
  function syncAudio() {
    if (E.snd && E.snd.hold) E.snd.hold(E.landscape || !!E.overlay);
  }
  E.overlay = null;
  E.setOverlay = function (name) {
    clearPointer();
    E.overlay = name ? E.scenes[name] : null;
    E.paintVersion = (E.paintVersion || 0) + 1;
    syncAudio();
  };
  E.pauseAvailable = function () {
    return /^era[1-7]$/.test(E.sceneName) || E.sceneName === 'boss' || E.sceneName === 'transition';
  };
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
    if (I.id !== null || E.landscape) return;
    var p = local(ev);
    I.id = ev.pointerId; I.down = true;
    I.ox = I.x = p.x; I.oy = I.y = p.y;
    I.dx = I.dy = 0; I.mag = 0; I.moved = 0; I.t0 = E.now();
    if (cv.setPointerCapture) { try { cv.setPointerCapture(ev.pointerId); } catch (e) {} }
    overlayPress = E.overlay ? 2 : (E.pauseAvailable() && E.pauseHit && E.pauseHit(p.x, p.y) ? 1 : 0);
    if (!overlayPress) emit('d', p.x, p.y);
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
    I.x = p.x; I.y = p.y;
    if (overlayPress) return;
    I.dx = dx; I.dy = dy; I.mag = m / maxR;
    emit('m', p.x, p.y);
  }, { passive: false });
  function up(ev) {
    if (!I.down || (ev && ev.pointerId !== I.id)) return;
    var quick = E.now() - I.t0 < 260 && I.moved < 14;
    var p = local(ev), px = p.x, py = p.y;
    quick = quick && E.dist(px, py, I.ox, I.oy) < 14;
    if (overlayPress) {
      var press = overlayPress;
      clearPointer();
      if (quick && press === 1 && E.pauseHit(px, py)) E.setOverlay('pause');
      if (quick && press === 2 && E.overlay && E.overlay.tap) E.overlay.tap(px, py);
      return;
    }
    I.down = false; I.id = null; I.dx = I.dy = 0; I.mag = 0;
    emit('u', px, py);
    if (quick) emit('t', px, py);
  }
  cv.addEventListener('pointerup', function (ev) { ev.preventDefault(); up(ev); }, { passive: false });
  cv.addEventListener('pointercancel', function (ev) { if (ev.pointerId === I.id) clearPointer(); }, { passive: false });
  window.addEventListener('blur', clearPointer);

  /* ---------- scene manager ---------- */
  E.scenes = {};
  E.scene = null;
  E.sceneName = '';
  E.go = function (name, arg) {
    var s = E.scenes[name];
    if (!s) return;
    if (E.overlay) E.setOverlay(null);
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
    if (!E.landscape && !E.overlay && raw > 0 && raw < 0.5 && E.time > 1.2 && E.quality > 0.7) {
      ftimes.push(raw);
      if (ftimes.length > 28) {
        ftimes.sort(function (a, b) { return a - b; });
        if (ftimes[14] > 0.026) { E.quality = 0.7; E.rebacking(); }
        ftimes.length = 0;
      }
    }
    if (dt < 0) dt = 0;
    if (E.landscape) {
      if (E.scenes.rotate && E.scenes.rotate.paintVersion !== E.paintVersion) {
        E.scenes.rotate.draw(); E.scenes.rotate.paintVersion = E.paintVersion;
      }
    } else if (E.scene) {
      E.begin();
      if (!E.overlay) {
        E.time += dt;
        if (E.scene.update) E.scene.update(dt);
      }
      // Some older scenes also advance decorative effects while drawing.
      // Paint once on pause, then keep the composited frame until a resize.
      if (!E.overlay || E.overlay.paintVersion !== E.paintVersion) {
        if (E.scene.draw) E.scene.draw(ctx);
        if (E.pauseAvailable() && E.drawPauseControl) E.drawPauseControl();
        if (E.overlay) { E.overlay.draw(); E.overlay.paintVersion = E.paintVersion; }
      }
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
