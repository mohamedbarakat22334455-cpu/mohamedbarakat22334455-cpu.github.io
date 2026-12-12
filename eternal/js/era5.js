/* ETERNAL :: age 5 — the Caribbean, 1715. The sea keeps what it is given. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 E.scenes.era5 = E.makeEra({
 key: 'era5', era: 5, pal: 'pirate',
 card: ['العهد الخامس', 'البحر', '١٧١٥ م'],
 meter: ['#d08a2a', '#ffe6b0'], drain: 3.5, speed: 180, worldMul: 2.55, minX: 204, maxX: 358,
 gateY: 150,
 question: 'والضوء؟',
 optA: { label: 'تأخذ الضوء لنفسك', color: '#ffc86e' },
 optB: { label: 'تنير للسفينة الغارقة', color: '#b4ebff' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتُطلق النار',
 tapIcon: true, tapCd: 1.1,
 deadText: 'انطفأ الفانوس',
 vign: 'rgba(2,8,14,0.94)',

 bg: function (worldH) { return A.bgPirate(worldH, E.fate); },

 init: function (s, fate) {
 s.balls = s.hostiles(); s.rocks = s.hostiles(); s.spawnT = 1.6; s.rockT = 3; s.shots = [];
 s.shipY = s.worldH * 0.46;
 s.motes = [];
 for (var i = 0; i < 9; i++) s.motes.push({ x: E.rand(212, E.W - 62), y: E.rand(300, s.worldH - 200), a: 1, ph: E.rand(0, 6.28) });
 s.rain = [];
 for (var r = 0; r < 70; r++) s.rain.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), v: E.rand(1, 1.9) });
 s.lightning = 0; s.lightT = E.rand(3, 7);
 if (fate && fate.choices && fate.choices[4] === 'a') s.light = Math.min(100, s.light + 6);
 },

 spawn: function (s, dt, prog) {
 s.spawnT -= dt;
 if (s.spawnT <= 0) {
 s.spawnT = Math.max(1.0, 2.3 - prog * 1.2);
 /* a ball leaves the ship below, aimed where you are standing */
 var T = 1.45;
 var sx = 26, sy = s.shipY;
 var vx = (s.p.x - sx) / T;
 var vy = (s.p.y - sy - 0.5 * 760 * T * T) / T;
 s.balls.push({ x: sx, y: sy, vx: vx, vy: vy, g: 760, t: 0, dead: 0, flash: 0.3 });
 }
 s.rockT -= dt;
 if (s.rockT <= 0) {
 s.rockT = E.rand(2.4, 4.6);
 s.rocks.push({ x: E.W - E.rand(10, 40), y: s.cam - 30, vy: 0, r: E.rand(5, 11), spin: E.rand(-2, 2), done: 0 });
 }
 },

 haz: function (s, h, dt) {
 if (h.g !== undefined) {
 /* cannonball */
 h.t += dt;
 h.vy += h.g * dt;
 h.x += h.vx * dt; h.y += h.vy * dt;
 h.flash = Math.max(0, h.flash - dt);
 if (!h.dead && E.dist(h.x, h.y, s.p.x, s.p.y) < 22) {
 h.dead = 1; s.light = Math.max(0, s.light - 21); s.shake = 12; s.hitFlash = 1;
 for (var k = 0; k < 10; k++) s.parts.push({ x: h.x, y: h.y, vx: E.rand(-120, 120), vy: E.rand(-120, 40), life: 0.6, c: 'rgba(255,170,90,' });
 }
 if (h.dead || h.y > s.worldH || h.x > E.W + 40 || h.t > 3.2) return false;
 return true;
 }
 /* falling rock */
 h.vy = Math.min(700, h.vy + 1900 * dt);
 h.y += h.vy * dt; h.spin += dt * 3;
 if (!h.done && Math.abs(h.x - s.p.x) < 24 && Math.abs(h.y - s.p.y) < 26) {
 h.done = 1; s.light = Math.max(0, s.light - 17); s.shake = 9; s.hitFlash = 1;
 }
 return !(h.y > s.cam + E.H + 40 || h.done);
 },

 pick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 28) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.7, c: 'rgba(255,200,120,' });
 }
 }
 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a <= 0) continue;
 var fy = mo.y + Math.sin(s.t * 1.7 + mo.ph) * 4;
 E.blob(mo.x, fy, 22, 'rgba(255,180,90,0.6)', 0.8);
 ctx.fillStyle = 'rgba(30,24,16,0.95)';
 ctx.fillRect(mo.x - 4, fy - 8, 8, 12);
 ctx.fillStyle = 'rgba(255,220,150,0.95)';
 ctx.beginPath(); ctx.ellipse(mo.x, fy - 1, 2.6, 4.4, 0, 0, 6.2832); ctx.fill();
 ctx.strokeStyle = 'rgba(255,200,120,0.5)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.arc(mo.x, fy - 1, 8, 0, 6.2832); ctx.stroke();
 }
 },

 tap: function (s, x, y) {
 s.tapCd = 1.1;
 s.shots.push({ x: s.p.x, y: s.p.y - 6, tx: x, ty: y, t: 0 });
 /* the ball you aimed at, if it is close enough to the shot */
 var best = null, bd = 1e9;
 for (var i = 0; i < s.balls.length; i++) {
 var b = s.balls[i];
 var d = E.dist(b.x, b.y, x, y);
 if (!b.dead && d < 84 && d < bd) { bd = d; best = b; }
 }
 if (best) {
 best.dead = 1;
 s.light = Math.min(100, s.light + 5);
 for (var k = 0; k < 16; k++) s.parts.push({ x: best.x, y: best.y, vx: E.rand(-150, 150), vy: E.rand(-150, 150), life: 0.6, c: 'rgba(255,210,140,' });
 }
 },

 drawWorld: function (s) {
 /* lightning */
 s.lightT -= 0.016;
 if (s.lightT <= 0) { s.lightT = E.rand(4, 9); s.lightning = 1; }
 if (s.lightning > 0) {
 s.lightning -= 0.06;
 ctx.fillStyle = 'rgba(180,215,240,' + Math.max(0, s.lightning) * 0.18 + ')';
 ctx.fillRect(0, 0, E.W, E.H);
 if (s.lightning > 0.8) {
 ctx.strokeStyle = 'rgba(230,245,255,0.8)'; ctx.lineWidth = 2;
 ctx.beginPath();
 var lx = E.W * 0.3, ly = 0;
 ctx.moveTo(lx, ly);
 for (var seg = 0; seg < 5; seg++) { lx += E.rand(-24, 24); ly += E.rand(24, 52); ctx.lineTo(lx, ly); }
 ctx.stroke();
 }
 }
 /* your shot */
 for (var i = s.shots.length - 1; i >= 0; i--) {
 var sh = s.shots[i];
 sh.t += 0.016;
 var a = Math.max(0, 1 - sh.t / 0.22);
 ctx.strokeStyle = 'rgba(255,235,180,' + a + ')';
 ctx.lineWidth = 2.4;
 ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.tx, sh.ty); ctx.stroke();
 if (sh.t > 0.22) s.shots.splice(i, 1);
 }
 },

 drawHaz: function (s) {
 var i;
 for (i = 0; i < s.balls.length; i++) {
 var b = s.balls[i];
 if (b.flash > 0) {
 E.blob(26, s.shipY, 40, 'rgba(255,170,80,0.7)', 0.9);
 ctx.fillStyle = 'rgba(255,220,160,0.9)';
 ctx.beginPath(); ctx.arc(26, s.shipY, 6, 0, 6.2832); ctx.fill();
 }
 /* spray trailing behind it: this is something the sea threw, not an orb */
 for (var sp2 = 0; sp2 < 5; sp2++) {
 var k2 = sp2 / 5;
 ctx.fillStyle = 'rgba(205,238,248,' + (0.34 - k2 * 0.06) + ')';
 ctx.beginPath();
 ctx.arc(b.x - b.vx * 0.010 * (sp2 + 1), b.y - b.vy * 0.010 * (sp2 + 1), 1.6 + k2 * 2.4, 0, 6.2832);
 ctx.fill();
 }
 E.blob(b.x, b.y, 16, 'rgba(255,150,70,0.45)', 0.6);
 ctx.fillStyle = '#141a1d';
 ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, 6.2832); ctx.fill();
 ctx.fillStyle = 'rgba(120,140,150,0.55)';
 ctx.beginPath(); ctx.arc(b.x - 1.8, b.y - 2, 2.4, 0, 6.2832); ctx.fill();
 /* a lit fuse, so it reads as a bomb with intent */
 var fz = 0.6 + 0.4 * Math.sin(s.t * 22 + b.x);
 ctx.fillStyle = 'rgba(255,220,150,' + fz + ')';
 ctx.beginPath(); ctx.arc(b.x + 3.4, b.y - 4.6, 1.5, 0, 6.2832); ctx.fill();
 E.blob(b.x + 3.4, b.y - 4.6, 7, 'rgba(255,190,90,0.8)', 0.8 * fz);
 }
 for (i = 0; i < s.rocks.length; i++) {
 var r = s.rocks[i];
 ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.spin);
 ctx.fillStyle = '#12181d';
 ctx.beginPath(); ctx.moveTo(-r.r, 0); ctx.lineTo(-r.r * 0.3, -r.r); ctx.lineTo(r.r, -r.r * 0.4); ctx.lineTo(r.r * 0.6, r.r); ctx.closePath(); ctx.fill();
 ctx.restore();
 }
 },

 gateArt: function (s) { A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t); },
 vesselArt: function (s) {
 /* the sinking ship, and the crew still on it */
 var x = s.vessel.x, y = s.vessel.y + 26;
 ctx.save(); ctx.translate(x, y); ctx.rotate(-0.14);
 ctx.fillStyle = 'rgba(10,16,20,0.98)';
 ctx.beginPath();
 ctx.moveTo(-56, 0); ctx.quadraticCurveTo(-30, 22, 34, 18);
 ctx.quadraticCurveTo(64, 14, 70, -6);
 ctx.quadraticCurveTo(20, 8, -24, 6); ctx.closePath(); ctx.fill();
 ctx.strokeStyle = 'rgba(30,36,42,0.98)'; ctx.lineWidth = 4;
 ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-10, -56); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(26, 2); ctx.lineTo(30, -40); ctx.stroke();
 ctx.fillStyle = 'rgba(50,62,72,0.6)';
 ctx.beginPath(); ctx.moveTo(-10, -52); ctx.quadraticCurveTo(-36, -26, -12, -8); ctx.lineTo(-4, -16); ctx.closePath(); ctx.fill();
 /* three small lights of the crew */
 for (var i = 0; i < 3; i++) {
 E.blob(-20 + i * 22, 4 + (i % 2) * 6, 14, 'rgba(255,190,110,0.8)', 0.9);
 ctx.fillStyle = '#fff2d0';
 ctx.beginPath(); ctx.arc(-20 + i * 22, 4 + (i % 2) * 6, 1.6, 0, 6.2832); ctx.fill();
 }
 ctx.restore();
 },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'pirate', s.p.moving); },

 screenFx: function (s) {
 A.rain(s.rain, 0.016, E.W, E.H, 780);
 for (var i = 0; i < s.rain.length; i++) {
 var d = s.rain[i];
 ctx.strokeStyle = 'rgba(190,220,235,0.22)';
 ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 4, d.y + 12 * d.v); ctx.stroke();
 }
 },

 witnesses: [{ id: 'pir-sailor', x: 0.62, y: 0.40, name: 'البحّار' }],
 helpers: [{ who: 'الراهب الذي تركتَه في اليابان', from: 'jp-monk', x: 0.34, y: 0.56, line: 'الراهب الذي تركتَه في اليابان، علّمني أن الضوء لا يُشترى' }]
 });
})();
