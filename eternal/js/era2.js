/* ETERNAL :: age 2 — Babylon, 1750 BC. The first writing, the first flood. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 function stepFlood(s, h, dt) {
 s.water -= dt * (22 + s.prog * 23) * s.flood;
 /* drowning */
 if (s.p.y > s.water - 16) {
 s.light = Math.max(0, s.light - dt * 17);
 s.shake = 6; s.hitFlash = Math.max(s.hitFlash, 0.5);
 }
 }

 E.scenes.era2 = E.makeEra({
 key: 'era2', era: 2, pal: 'babylon',
 card: ['العهد الثاني', 'بابل', '١٧٥٠ ق.م'],
 meter: ['#4d7fc4', '#bfe0ff'], drain: 3.7, speed: 176, worldMul: 2.55, minX: 80, maxX: 310,
 gateY: 140,
 question: 'ماذا تُنقِذ من الطوفان؟',
 optA: { label: 'تأخذ لوحك وحدك', color: '#ffc86e' },
 optB: { label: 'تنقذ أرشيف المدينة', color: '#78c8ff' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتكتب كلمةً تُحطِّم',
 tapIcon: true, tapCd: 2.2,
 deadText: 'انطفأ اللهب',
 vign: 'rgba(2,6,14,0.95)',

 bg: function (worldH, fate) { return A.bgBabylon(worldH, fate); },

 init: function (s, fate) {
 s.bricks = s.hostiles(); s.spawnT = 1.2; s.glyphs = [];
 s.water = s.worldH;
 s.floodHazard = s.hostiles(stepFlood); s.floodHazard.push({});
 s.flood = (fate && fate.choices && fate.choices[1] === 'a') ? 1.15 : 1.0;
 s.motes = [];
 for (var i = 0; i < 6; i++) s.motes.push({ x: E.rand(60, E.W - 60), y: E.rand(260, s.worldH - 200), a: 1, ph: E.rand(0, 6.28) });
 },

 spawn: function (s, dt, prog) {
 s.spawnT -= dt;
 if (s.spawnT <= 0) {
 s.spawnT = Math.max(0.85, 1.85 - prog * 0.85);
 var x = E.clamp(s.p.x + E.rand(-120, 120), 70, E.W - 70);
 s.bricks.push({ x: x, y: s.cam - 40, warn: 0.75, vy: 0, w: E.rand(16, 26), h: E.rand(14, 22), done: 0, spin: E.rand(-1, 1) });
 }
 for (var i = s.glyphs.length - 1; i >= 0; i--) {
 var gl = s.glyphs[i]; gl.t += dt;
 if (gl.t > 0.4 && !gl.burst) {
 gl.burst = 1;
 /* the word lands: everything close enough breaks */
 for (var b = s.bricks.length - 1; b >= 0; b--) {
 var br = s.bricks[b];
 if (E.dist(br.x, br.warn > 0 ? s.p.y + 6 : br.y, gl.x, gl.y) < 92) {
 s.bricks.splice(b, 1);
 for (var q = 0; q < 8; q++) s.parts.push({ x: br.x, y: br.y, vx: E.rand(-110, 110), vy: E.rand(-110, 40), life: 0.7, c: 'rgba(150,210,255,' });
 }
 }
 s.shake = 5;
 }
 if (gl.t > 0.75) s.glyphs.splice(i, 1);
 }

 },

 haz: function (s, b, dt) {
 if (b.warn > 0) {
 b.warn -= dt;
 b.y = s.cam - 40;
 b.x = E.lerp(b.x, s.p.x, 1 - Math.exp(-0.45 * dt)); /* it follows, a little: you must keep moving */
 return true;
 }
 b.vy = Math.min(820, b.vy + 2500 * dt);
 b.y += b.vy * dt;
 b.spin += dt * 2;
 if (!b.done && Math.abs(b.x - s.p.x) < 22 && Math.abs(b.y - s.p.y) < 26) {
 b.done = 1;
 s.light = Math.max(0, s.light - 15); s.shake = 10; s.hitFlash = 1;
 for (var k = 0; k < 8; k++) s.parts.push({ x: b.x, y: b.y, vx: E.rand(-80, 80), vy: E.rand(-80, 40), life: 0.6, c: 'rgba(200,140,90,' });
 }
 if (b.y > s.cam + E.H + 60 || b.done) return false;
 return true;
 },

 pick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 28) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.7, c: 'rgba(150,210,255,' });
 }
 }
 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a <= 0) continue;
 var fy = mo.y + Math.sin(s.t * 1.6 + mo.ph) * 3;
 E.blob(mo.x, fy, 10, 'rgba(120,190,255,0.7)', 0.7);
 ctx.fillStyle = '#e8f6ff';
 ctx.save(); ctx.translate(mo.x, fy); ctx.rotate(0.2);
 ctx.fillRect(-3.4, -4.2, 6.8, 8.4);
 ctx.fillStyle = 'rgba(40,80,120,0.9)';
 for (var l = 0; l < 3; l++) ctx.fillRect(-2.2, -2.6 + l * 2.6, 4.4, 0.8);
 ctx.restore();
 }
 },

 tap: function (s, x, y) {
 s.tapCd = 2.2;
 s.glyphs.push({ x: x, y: y, t: 0 });
 },

 drawWorld: function (s) {
 /* glyphs: written, then spoken */
 for (var i = s.glyphs.length - 1; i >= 0; i--) {
 var gl = s.glyphs[i];
 var a = gl.t < 0.4 ? gl.t / 0.4 : Math.max(0, 1 - (gl.t - 0.4) / 0.3);
 ctx.save();
 ctx.translate(gl.x, gl.y);
 ctx.strokeStyle = 'rgba(150,220,255,' + a + ')';
 ctx.lineWidth = 2.4; ctx.lineCap = 'round';
 ctx.beginPath(); ctx.moveTo(-9, 7); ctx.lineTo(9, -7); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(9, -7); ctx.lineTo(8, 0); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(-2, 8); ctx.stroke();
 E.blob(gl.x, gl.y, 20 + gl.t * 60, 'rgba(120,200,255,0.5)', a * 0.6);
 ctx.restore();
 }
 /* the flood */
 var wy = s.water;
 if (wy < s.cam + E.H + 40) {
 var wg = ctx.createLinearGradient(0, wy - 40, 0, wy + 260);
 wg.addColorStop(0, 'rgba(40,90,130,0.20)');
 wg.addColorStop(0.15, 'rgba(18,50,80,0.72)');
 wg.addColorStop(1, 'rgba(4,16,30,0.95)');
 ctx.fillStyle = wg;
 ctx.fillRect(0, wy - 40, E.W, 300);
 ctx.strokeStyle = 'rgba(150,220,255,0.45)'; ctx.lineWidth = 2;
 ctx.beginPath();
 for (var x2 = 0; x2 <= E.W; x2 += 12) {
 var yy = wy - 4 + Math.sin(x2 * 0.05 + s.t * 2.4) * 3;
 if (x2 === 0) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
 }
 ctx.stroke();
 }
 },

 drawHaz: function (s) {
 for (var i = 0; i < s.bricks.length; i++) {
 var b = s.bricks[i];
 if (b.warn > 0) {
 var wa = 0.12 + 0.22 * Math.abs(Math.sin(s.t * 12));
 ctx.fillStyle = 'rgba(200,160,120,' + (wa * 0.5) + ')';
 ctx.beginPath(); ctx.ellipse(b.x, s.p.y + 6, 26, 8, 0, 0, 6.2832); ctx.fill();
 ctx.strokeStyle = 'rgba(255,210,150,' + (wa * 1.4) + ')'; ctx.lineWidth = 1.6;
 ctx.beginPath(); ctx.ellipse(b.x, s.p.y + 6, 26, 8, 0, 0, 6.2832); ctx.stroke();
 /* dust falling from above */
 for (var d = 0; d < 3; d++) {
 ctx.fillStyle = 'rgba(220,190,150,' + wa + ')';
 ctx.fillRect(b.x + E.rand(-8, 8), s.cam + E.rand(0, E.H * 0.4), 1.6, 1.6);
 }
 } else {
 ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin);
 ctx.fillStyle = '#3a2a1e';
 ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
 ctx.fillStyle = 'rgba(0,0,0,0.35)';
 ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 2);
 ctx.strokeStyle = 'rgba(217,164,65,0.35)'; ctx.lineWidth = 1;
 ctx.strokeRect(-b.w / 2 + 2, -b.h / 2 + 2, b.w - 4, b.h - 4);
 ctx.restore();
 }
 }
 },

 gateArt: function (s) { A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t); },
 vesselArt: function (s) {
 /* the archive: a shelf of tablets, and one that is yours */
 var x = s.vessel.x, y = s.vessel.y;
 E.blob(x, y - 10, 54, 'rgba(120,190,255,0.35)', 0.8);
 ctx.fillStyle = 'rgba(40,30,22,0.95)';
 ctx.fillRect(x - 40, y - 26, 80, 8);
 for (var i = 0; i < 5; i++) {
 ctx.fillStyle = 'rgba(190,170,140,0.9)';
 ctx.fillRect(x - 36 + i * 15, y - 40 + (i % 2) * 4, 11, 14);
 ctx.fillStyle = 'rgba(60,90,120,0.7)';
 for (var l = 0; l < 3; l++) ctx.fillRect(x - 34 + i * 15, y - 37 + (i % 2) * 4 + l * 3, 7, 0.8);
 }
 ctx.fillStyle = 'rgba(30,24,18,0.95)';
 ctx.fillRect(x - 44, y - 18, 88, 10);
 },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'babylon', s.p.moving); },

 screenFx: function (s) {
 /* rain, and the cold that followed the flame out of Egypt */
 if (!s.rain) { s.rain = []; for (var i = 0; i < 60; i++) s.rain.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), v: E.rand(0.7, 1.5) }); }
 A.rain(s.rain, 0.016, E.W, E.H, 520);
 for (var r = 0; r < s.rain.length; r++) {
 var d = s.rain[r];
 ctx.strokeStyle = 'rgba(170,215,255,0.18)';
 ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 2, d.y + 8 * d.v); ctx.stroke();
 }
 },

 witnesses: [{ id: 'bab-scribe', x: 0.70, y: 0.52, name: 'كاتب المدينة' }],
 helpers: [{ who: 'الكاتب الذي تركتَه في مصر', from: 'eg-scribe', x: 0.32, y: 0.62, line: 'جدّي كان كاتبًا في معبدك. لم تنسَه، فأعاد لك الضوء.' }]
 });
})();
