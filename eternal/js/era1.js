/* ETERNAL :: age 1 — Egypt, 3000 BC. The gate is found; the sand answers. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 E.scenes.era1 = E.makeEra({
 key: 'era1', era: 1, pal: 'egypt',
 card: ['العهد الأول', 'مصر', '٣٠٠٠ ق.م'],
 meter: ['#ff7a2f', '#ffd98a'], drain: 3.2, speed: 172, worldMul: 2.45,
 gateY: 150,
 question: 'أين تضع اللهب؟',
 optA: { label: 'تغلق البوابة', color: '#ffc86e' },
 optB: { label: 'تحرر الطفل', color: '#aad7ff' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتنثر الرمل',
 tapIcon: true, tapCd: 3.0,
 deadText: 'انطفأ اللهب',

 bg: function (worldH) { return A.pharaohBG(worldH); },

 init: function (s) {
 s.motes = [];
 for (var i = 0; i < 10; i++) s.motes.push({ x: E.rand(38, E.W - 38), y: E.rand(240, s.worldH - 140), a: 1, ph: E.rand(0, 6.28) });
 s.shadows = s.hostiles();
 s.spawnT = 0;
 s.bursts = [];
 s.dust = [];
 for (var d = 0; d < 34; d++) s.dust.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), s: E.rand(0.3, 1), v: E.rand(4, 14) });
 },

 spawn: function (s, dt, prog) {
 s.spawnT -= dt;
 var want = 2 + Math.floor(prog * 4);
 if (s.shadows.length < want && s.spawnT <= 0) {
 var p = s.p, ang = E.rand(-2.6, -0.5), r = E.rand(250, 400);
 var x = E.clamp(p.x + Math.cos(ang) * r, 34, E.W - 34);
 var y = E.clamp(p.y + Math.sin(ang) * r, 90, s.worldH - 20);
 if (Math.random() < 0.25) {
 var a2 = E.rand(0.4, 2.7);
 x = E.clamp(p.x + Math.cos(a2) * r, 34, E.W - 34);
 y = E.clamp(p.y + Math.abs(Math.sin(a2)) * r, 90, s.worldH - 20);
 }
 s.shadows.push({ x: x, y: y, seed: E.rand(0, 6.28), vx: 0, vy: 0, cool: 0, stun: 0 });
 s.spawnT = 1.2;
 }
 },

 haz: function (s, sh, dt) {
 var p = s.p;
 sh.cool = Math.max(0, sh.cool - dt);
 sh.stun = Math.max(0, (sh.stun || 0) - dt);
 var dx = p.x - sh.x, dy = p.y - sh.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
 var sp = (102 + s.prog * 74) * (sh.cool > 0 || sh.stun > 0 ? 0.15 : 1);
 sh.vx = E.lerp(sh.vx, (dx / d) * sp, dt * 2.2);
 sh.vy = E.lerp(sh.vy, (dy / d) * sp, dt * 2.2);
 sh.x += sh.vx * dt; sh.y += sh.vy * dt;
 /* keep them from stacking into one wall of black */
 for (var j = 0; j < s.shadows.length; j++) {
 var o = s.shadows[j];
 if (o === sh) continue;
 var ox = sh.x - o.x, oy = sh.y - o.y, od = Math.sqrt(ox * ox + oy * oy);
 if (od < 46 && od > 0.1) { sh.x += (ox / od) * 22 * dt; sh.y += (oy / od) * 22 * dt; }
 }
 if (sh.cool <= 0 && sh.stun <= 0 && d < 25) {
 s.light = Math.max(0, s.light - 14);
 sh.cool = 1.6; s.shake = 9; s.hitFlash = 1;
 sh.x -= (dx / d) * 46; sh.y -= (dy / d) * 46;
 for (var k = 0; k < 10; k++) s.parts.push({ x: p.x, y: p.y, vx: E.rand(-70, 70), vy: E.rand(-70, 70), life: 0.6, c: 'rgba(150,90,200,' });
 }
 if (d > 900) return false;
 return true;
 },

 pick: function (s, dt) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 27) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 14; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-90, 90), vy: E.rand(-90, 90), life: 0.7, c: 'rgba(255,200,110,' });
 }
 }
 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0) A.mote(mo.x, mo.y, s.t + mo.ph, 'rgba(255,190,80,0.9)');
 }
 },

 tap: function (s, x, y) {
 s.tapCd = 3.0;
 s.bursts.push({ x: x, y: y, r: 8, life: 0.55 });
 for (var i = 0; i < s.shadows.length; i++) {
 var sh = s.shadows[i], d = E.dist(sh.x, sh.y, x, y);
 if (d < 165) {
 var k = 1 / (d || 1);
 sh.x += (sh.x - x) * k * 90; sh.y += (sh.y - y) * k * 90;
 sh.stun = 1.5;
 }
 }
 for (var q = 0; q < 26; q++) {
 var a = Math.random() * 6.2832, sp = E.rand(60, 190);
 s.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, c: 'rgba(255,205,130,' });
 }
 s.flash = 0.7;
 },

 drawWorld: function (s) {
 for (var ty = 180; ty < s.worldH; ty += 300) {
 if (ty > s.cam - 80 && ty < s.cam + E.H + 80) {
 A.torch(50, ty, s.t, true);
 A.torch(E.W - 50, ty + 150, s.t, true);
 }
 }
 /* sand bursts */
 for (var i = 0; i < s.bursts.length; i++) {
 var b = s.bursts[i];
 b.r += 260 * 0.016; b.life -= 0.016;
 ctx.strokeStyle = 'rgba(255,215,150,' + Math.max(0, b.life) + ')';
 ctx.lineWidth = 3;
 ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.stroke();
 }
 for (var j = s.bursts.length - 1; j >= 0; j--) if (s.bursts[j].life <= 0) s.bursts.splice(j, 1);
 },

 drawHaz: function (s) {
 for (var i = 0; i < s.shadows.length; i++) A.shadow(s.shadows[i].x, s.shadows[i].y, s.t, s.shadows[i].seed);
 },

 gateArt: function (s) { A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t); },
 vesselArt: function (s) { A.child(s.vessel.x, s.vessel.y, 2.35, false, s.t, 1); },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'egypt', s.p.moving); },

 screenFx: function (s) {
 for (var di = 0; di < s.dust.length; di++) {
 var du = s.dust[di];
 du.y -= du.v * 0.1; if (du.y < -6) { du.y = E.H + 6; du.x = E.rand(0, E.W); }
 ctx.fillStyle = 'rgba(255,215,160,' + (0.10 + du.s * 0.10) + ')';
 ctx.fillRect(du.x, du.y, 1.4, 1.4);
 }
 },

 witnesses: [{ id: 'eg-scribe', x: 0.28, y: 0.40, name: 'الكاتب' }]
 });
})();
