/* ETERNAL :: age 4 — Japan, 1600. A blade is a question you answer once. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 function ronin(x, y, t, seed, st, aimX, aimY) {
 ctx.save();
 ctx.translate(x, y);
 var lean = st === 'dash' ? 0.18 : Math.sin(t * 3 + seed) * 0.03;
 ctx.rotate(lean);
 ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
 ctx.beginPath(); ctx.ellipse(0, 16, 12, 4, 0, 0, 6.2832); ctx.fill();
 ctx.globalAlpha = 1;
 /* body */
 ctx.fillStyle = st === 'rest' ? 'rgba(40,36,34,0.9)' : 'rgba(22,20,22,0.98)';
 ctx.beginPath();
 ctx.moveTo(-9, 15); ctx.quadraticCurveTo(-8, 0, -5, -8);
 ctx.lineTo(5, -8); ctx.quadraticCurveTo(8, 0, 9, 15);
 ctx.closePath(); ctx.fill();
 /* obi */
 ctx.fillStyle = 'rgba(125,26,32,0.9)'; ctx.fillRect(-9, 1, 18, 4);
 /* head + kasa hat */
 ctx.fillStyle = '#d8c9a8';
 ctx.beginPath(); ctx.arc(0, -13, 5.2, 0, 6.2832); ctx.fill();
 ctx.fillStyle = 'rgba(26,22,20,0.98)';
 ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(0, -24); ctx.lineTo(13, -16); ctx.closePath(); ctx.fill();
 /* the mask: two red eyes */
 ctx.fillStyle = st === 'aim' ? 'rgba(255,90,70,0.98)' : 'rgba(200,60,50,0.7)';
 ctx.beginPath(); ctx.arc(-2.4, -13, 1.5, 0, 6.3); ctx.fill();
 ctx.beginPath(); ctx.arc(2.4, -13, 1.5, 0, 6.3); ctx.fill();
 /* katana */
 ctx.strokeStyle = st === 'dash' ? 'rgba(255,240,230,0.95)' : 'rgba(190,200,210,0.85)';
 ctx.lineWidth = 2; ctx.lineCap = 'round';
 if (st === 'dash') {
 ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(18, -10); ctx.stroke();
 ctx.strokeStyle = 'rgba(255,120,100,0.35)'; ctx.lineWidth = 7;
 ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(18, -10); ctx.stroke();
 } else {
 ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(14, -14); ctx.stroke();
 }
 ctx.restore();
 if (st === 'aim') {
 var a = 0.25 + 0.35 * Math.abs(Math.sin(t * 16));
 ctx.strokeStyle = 'rgba(230,70,60,' + a + ')';
 ctx.lineWidth = 1.4;
 ctx.setLineDash([6, 7]); ctx.lineDashOffset = -t * 40;
 ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(aimX, aimY); ctx.stroke();
 ctx.setLineDash([]);
 }
 }

 function kneel(x, y, t) {
 ctx.save(); ctx.translate(x, y);
 E.blob(0, -16, 40, 'rgba(230,120,100,0.22)', 0.7);
 ctx.fillStyle = 'rgba(20,18,20,0.98)';
 ctx.beginPath(); ctx.ellipse(-7, 8, 8, 6, 0, 0, 6.2832); ctx.fill();
 ctx.beginPath(); ctx.ellipse(7, 8, 8, 6, 0, 0, 6.2832); ctx.fill();
 ctx.beginPath();
 ctx.moveTo(-7, 6); ctx.quadraticCurveTo(-9, -8, -4, -14);
 ctx.lineTo(4, -14); ctx.quadraticCurveTo(9, -8, 7, 6);
 ctx.closePath(); ctx.fill();
 ctx.fillStyle = 'rgba(216,201,168,0.95)';
 ctx.beginPath(); ctx.arc(0, -19, 5, 0, 6.2832); ctx.fill();
 ctx.fillStyle = 'rgba(26,22,20,0.98)';
 ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(0, -29); ctx.lineTo(12, -22); ctx.closePath(); ctx.fill();
 /* the sword laid down */
 ctx.strokeStyle = 'rgba(210,220,230,0.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
 ctx.beginPath(); ctx.moveTo(-18, 12); ctx.lineTo(16, 10); ctx.stroke();
 ctx.strokeStyle = 'rgba(60,50,40,0.95)'; ctx.lineWidth = 3;
 ctx.beginPath(); ctx.moveTo(-22, 12); ctx.lineTo(-16, 12); ctx.stroke();
 ctx.restore();
 }

 E.scenes.era4 = E.makeEra({
 key: 'era4', era: 4, pal: 'samurai',
 card: ['العهد الرابع', 'اليابان', '١٦٠٠ م'],
 meter: ['#c0443c', '#ffd9c8'], drain: 3.4, speed: 178, worldMul: 2.5, minX: 78, maxX: 312,
 gateY: 150,
 question: 'والسيف؟',
 optA: { label: 'تضرب', color: '#ff7864' },
 optB: { label: 'تغمد السيف', color: '#e6e1d2' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط في اللحظة',
 tapIcon: true, tapCd: 0.75,
 deadText: 'انطفأ اللهب',
 vign: 'rgba(10,4,6,0.94)',

 bg: function (worldH) { return A.bgSamurai(worldH, E.fate); },

 init: function (s, fate) {
 s.foes = s.hostiles(); s.spawnT = 1.4; s.slashes = [];
 s.motes = [];
 for (var i = 0; i < 9; i++) s.motes.push({ x: E.rand(80, E.W - 80), y: E.rand(280, s.worldH - 220), a: 1, ph: E.rand(0, 6.28) });
 s.petals = [];
 for (var p = 0; p < 34; p++) s.petals.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), s: E.rand(0.6, 1.6), ph: E.rand(0, 6.3) });
 if (fate && fate.choices && fate.choices[3] === 'b') s.light = Math.min(100, s.light + 8);
 },

 spawn: function (s, dt, prog) {
 s.spawnT -= dt;
 var want = 1 + Math.floor(prog * 2.4);
 if (s.foes.length < want && s.spawnT <= 0) {
 s.spawnT = Math.max(0.8, 2.2 - prog * 1.1);
 s.foes.push({
 x: E.rand(70, E.W - 70),
 y: E.clamp(s.p.y - E.rand(300, 460), 260, s.worldH - 40),
 seed: E.rand(0, 6.3), st: 'wait', stT: E.rand(0.5, 1.1), vx: 0, vy: 0, dead: 0
 });
 }
 },

 haz: function (s, f, dt) {
 var p = s.p;
 if (f.dead) { f.dead += dt; return f.dead < 0.5; }
 f.stT -= dt;
 if (f.st === 'wait') {
 if (f.stT <= 0) { f.st = 'aim'; f.stT = 0.72; }
 } else if (f.st === 'aim') {
 if (f.stT <= 0) {
 var dx = p.x - f.x, dy = p.y - f.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
 f.vx = (dx / d) * 470; f.vy = (dy / d) * 470;
 f.st = 'dash'; f.stT = 1.05;
 }
 } else if (f.st === 'dash') {
 f.x += f.vx * dt; f.y += f.vy * dt;
 if (E.dist(f.x, f.y, p.x, p.y) < 24) {
 s.light = Math.max(0, s.light - 19); s.shake = 12; s.hitFlash = 1;
 f.dead = 0.01;
 }
 if (f.stT <= 0 || f.x < -30 || f.x > E.W + 30) { f.st = 'rest'; f.stT = 0.9; }
 } else {
 if (f.stT <= 0) return false;
 }
 if (E.dist(f.x, f.y, p.x, p.y) > 1200) return false;
 return true;
 },

 pick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 28) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.7, c: 'rgba(255,210,190,' });
 }
 }
 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a <= 0) continue;
 var fy = mo.y + Math.sin(s.t * 1.5 + mo.ph) * 4;
 E.blob(mo.x, fy, 16, 'rgba(255,190,140,0.7)', 0.8);
 ctx.fillStyle = 'rgba(245,232,214,0.95)';
 A.rrect(mo.x - 5, fy - 8, 10, 15, 3); ctx.fill();
 ctx.fillStyle = 'rgba(200,120,90,0.9)';
 ctx.fillRect(mo.x - 5, fy - 2, 10, 1.4);
 ctx.fillStyle = 'rgba(120,40,30,0.9)';
 ctx.fillRect(mo.x - 1, fy - 10, 2, 3);
 }
 },

 tap: function (s, x, y) {
 s.tapCd = 0.75;
 s.slashes.push({ x: x, y: y, t: 0 });
 for (var i = 0; i < s.foes.length; i++) {
 var f = s.foes[i];
 if (f.dead) continue;
 if (E.dist(f.x, f.y - 8, x, y) < 105) {
 f.dead = 0.01;
 s.light = Math.min(100, s.light + 8);
 s.flash = 1;
 for (var q = 0; q < 14; q++) s.parts.push({ x: f.x, y: f.y - 10, vx: E.rand(-120, 120), vy: E.rand(-100, 30), life: 0.7, c: 'rgba(230,90,80,' });
 }
 }
 },

 drawWorld: function (s) {
 /* the cut itself */
 for (var i = s.slashes.length - 1; i >= 0; i--) {
 var sl = s.slashes[i];
 sl.t += 0.016;
 var a = Math.max(0, 1 - sl.t / 0.26);
 ctx.strokeStyle = 'rgba(255,250,240,' + a + ')';
 ctx.lineWidth = 3.5; ctx.lineCap = 'round';
 ctx.beginPath();
 ctx.arc(sl.x, sl.y, 46, -0.9, 0.9);
 ctx.stroke();
 ctx.strokeStyle = 'rgba(255,120,100,' + (a * 0.5) + ')';
 ctx.lineWidth = 8;
 ctx.beginPath(); ctx.arc(sl.x, sl.y, 46, -0.9, 0.9); ctx.stroke();
 if (sl.t > 0.26) s.slashes.splice(i, 1);
 }
 /* the shrine's lanterns, when the village was saved in the north */
 if (E.fate && E.fate.choices && E.fate.choices[3] === 'b') {
 for (var k = 0; k < 4; k++) {
 var ly = s.cam + E.H * 0.12 + k * (E.H * 0.2);
 E.blob(E.W * 0.5, ly, 26, 'rgba(255,180,100,0.16)', 0.5);
 }
 }
 },

 drawHaz: function (s) {
 for (var i = 0; i < s.foes.length; i++) {
 var f = s.foes[i];
 if (f.dead) {
 ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.dead * 2);
 ronin(f.x, f.y + f.dead * 40, s.t, f.seed, 'rest', 0, 0);
 ctx.restore();
 } else ronin(f.x, f.y, s.t, f.seed, f.st, s.p.x, s.p.y);
 }
 },

 gateArt: function (s) { A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t); },
 vesselArt: function (s) { kneel(s.vessel.x, s.vessel.y, s.t); },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'samurai', s.p.moving); },

 screenFx: function (s) {
 /* rain, and petals going sideways in it */
 if (!s.rain) { s.rain = []; for (var i = 0; i < 70; i++) s.rain.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), v: E.rand(0.8, 1.6) }); }
 A.rain(s.rain, 0.016, E.W, E.H, 640);
 for (var r = 0; r < s.rain.length; r++) {
 var d = s.rain[r];
 ctx.strokeStyle = 'rgba(190,215,235,0.20)';
 ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 11 * d.v); ctx.stroke();
 }
 for (var p = 0; p < s.petals.length; p++) {
 var pe = s.petals[p];
 pe.y += (20 + pe.s * 16) * 0.016; pe.x += (-24 + Math.sin(s.t + pe.ph) * 18) * 0.016;
 if (pe.y > E.H + 6) { pe.y = -8; pe.x = E.rand(0, E.W); }
 if (pe.x < -8) pe.x = E.W + 6;
 ctx.fillStyle = 'rgba(226,140,140,' + (0.25 + pe.s * 0.25) + ')';
 ctx.beginPath(); ctx.ellipse(pe.x, pe.y, 2.4, 1.3, s.t + pe.ph, 0, 6.2832); ctx.fill();
 }
 },

 witnesses: [{ id: 'jp-monk', x: 0.32, y: 0.44, name: 'الراهب' }],
 helpers: [{ who: 'الحدّاد الذي تركتَه في الشمال', from: 'vik-smith', x: 0.70, y: 0.60, line: 'الحدّاد الذي تركتَه حيًّا في الشمال، علّمني أن أصنع لك حدًّا لا ينكسر' }]
 });
})();
