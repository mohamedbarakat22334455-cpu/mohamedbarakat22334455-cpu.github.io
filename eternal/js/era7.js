/* ETERNAL :: age 7 — the future, 2100. The gate has become a core, and you have become a soldier. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 function stepBolt(s, b, dt) {
 b.t += dt;
 b.x += b.vx * dt; b.y += b.vy * dt;
 if (s.inv <= 0 && E.dist(b.x, b.y, s.p.x, s.p.y) < 20) {
 s.light = Math.max(0, s.light - 14); s.shake = 8; s.hitFlash = 1;
 return false;
 }
 return !(b.t > 2.4 || b.x < -20 || b.x > E.W + 20 || b.y < s.cam - 60 || b.y > s.cam + E.H + 60);
 }

 E.scenes.era7 = E.makeEra({
 key: 'era7', era: 7, pal: 'future',
 card: ['العهد السابع', 'المستقبل', '٢١٠٠ م'],
 meter: ['#2aa8c8', '#b8f6ff'], drain: 3.6, speed: 186, worldMul: 2.6,
 gateY: 150,
 question: 'وأنت؟',
 optA: { label: 'تصير البوابة', color: '#48e8ff' },
 optB: { label: 'تغلقها إلى الأبد', color: '#ff8cbe' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتنتقل',
 tapIcon: true, tapCd: 1.5,
 deadText: 'انطفأ اللهب',
 vign: 'rgba(2,4,10,0.95)',

 bg: function (worldH) { return A.bgFuture(worldH, E.fate); },

 init: function (s, fate) {
 s.lasers = s.hostiles(); s.drones = s.hostiles(); s.bolts = s.hostiles(stepBolt); s.spawnT = 1.2; s.droneT = 2;
 s.dash = 0; s.inv = 0; s.dashV = { x: 0, y: 0 };
 s.motes = [];
 for (var i = 0; i < 9; i++) s.motes.push({ x: E.rand(80, E.W - 80), y: E.rand(300, s.worldH - 220), a: 1, ph: E.rand(0, 6.28) });
 s.broken = !!(fate && fate.choices && fate.choices[6] === 'b');
 if (fate && fate.choices && fate.choices[2] === 'a') s.known = 1;
 },

 spawn: function (s, dt, prog) {
 s.inv = Math.max(0, s.inv - dt);
 if (s.dash > 0) {
 var travel = Math.min(dt, s.dash);
 s.dash -= travel;
 s.p.x = E.clamp(s.p.x + s.dashV.x * travel, 26, E.W - 26);
 s.p.y = E.clamp(s.p.y + s.dashV.y * travel, 196, s.worldH - 26);
 }
 s.spawnT -= dt;
 if (s.spawnT <= 0) {
 s.spawnT = Math.max(0.9, 2.0 - prog * 0.9) * (s.broken ? 1.25 : 1);
 s.lasers.push({ y: E.clamp(s.p.y - E.rand(120, 360), 250, s.worldH - 60), t: 0, fired: 0 });
 }
 s.droneT -= dt;
 if (s.droneT <= 0 && s.drones.length < 3) {
 s.droneT = E.rand(3.2, 5.0);
 s.drones.push({ x: E.rand(60, E.W - 60), y: s.p.y - E.rand(260, 420), cd: 1.4, ph: E.rand(0, 6.3), dead: 0 });
 }
 },

 haz: function (s, h, dt) {
 var p = s.p, i;
 if (h.fired !== undefined) {
 /* a laser sweep: it charges, then crosses the shaft */
 h.t += dt;
 if (h.t > 0.9 && !h.fired) h.fired = 1;
 if (h.fired && h.t < 1.35) {
 if (!h.hit && s.inv <= 0 && Math.abs(p.y - h.y) < 15) {
 h.hit = 1; s.light = Math.max(0, s.light - 17); s.shake = 10; s.hitFlash = 1;
 }
 }
 return h.t < 1.7;
 }
 /* drone */
 if (h.dead) { h.dead += dt; return h.dead < 0.4; }
 h.ph += dt;
 h.x = E.clamp(h.x + Math.sin(h.ph * 1.2) * 14 * dt, 40, E.W - 40);
 h.y = E.lerp(h.y, p.y - 240, dt * 0.5);
 h.cd -= dt;
 if (h.cd <= 0) {
 h.cd = 2.6;
 var dx = p.x - h.x, dy = p.y - h.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
 s.bolts.push({ x: h.x, y: h.y + 8, vx: (dx / d) * 300, vy: (dy / d) * 300, t: 0 });
 }
 return true;
 },

 pick: function (s) {
 var i;
 for (i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 28) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-90, 90), vy: E.rand(-90, 90), life: 0.7, c: 'rgba(120,240,255,' });
 }
 }

 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a <= 0) continue;
 var fy = mo.y + Math.sin(s.t * 1.8 + mo.ph) * 3;
 E.blob(mo.x, fy, 18, 'rgba(72,232,255,0.7)', 0.85);
 ctx.fillStyle = 'rgba(220,252,255,0.95)';
 A.rrect(mo.x - 3.4, fy - 8, 6.8, 16, 2); ctx.fill();
 ctx.fillStyle = 'rgba(20,90,120,0.9)';
 ctx.fillRect(mo.x - 2, fy - 6, 4, 2);
 ctx.fillRect(mo.x - 2, fy + 3, 4, 2);
 }
 },

 tap: function (s, x, y) {
 if (s.dash > 0 || s.inv > 0) return;
 s.tapCd = 1.5;
 var dx = x - s.p.x, dy = y - s.p.y;
 if (Math.abs(dx) + Math.abs(dy) < 10 || y - s.cam > E.H - 140) { dx = 0; dy = -1; }
 var m = Math.sqrt(dx * dx + dy * dy) || 1;
 s.dashV = { x: (dx / m) * 520, y: (dy / m) * 520 };
 s.dash = 0.18; s.inv = 0.34;
 s.flash = 1;
 for (var q = 0; q < 10; q++) s.parts.push({ x: s.p.x, y: s.p.y - 10, vx: E.rand(-90, 90), vy: E.rand(-90, 90), life: 0.5, c: 'rgba(120,240,255,' });
 },

 drawWorld: function (s) {
 var i;
 /* dash after-images */
 if (s.dash > 0) {
 for (i = 0; i < 3; i++) {
 ctx.globalAlpha = 0.18 - i * 0.05;
 A.hero(s.p.x - s.dashV.x * 0.02 * (i + 1), s.p.y - s.dashV.y * 0.02 * (i + 1), s.t, s.light, 'future', 1);
 ctx.globalAlpha = 1;
 }
 }
 /* lasers */
 for (i = 0; i < s.lasers.length; i++) {
 var l = s.lasers[i];
 if (l.t < 0.9) {
 var a = 0.15 + 0.5 * Math.abs(Math.sin(l.t * 22));
 ctx.strokeStyle = 'rgba(255,60,140,' + a + ')';
 ctx.lineWidth = 1.2;
 ctx.setLineDash([8, 8]); ctx.lineDashOffset = -s.t * 60;
 ctx.beginPath(); ctx.moveTo(0, l.y); ctx.lineTo(E.W, l.y); ctx.stroke();
 ctx.setLineDash([]);
 } else if (l.t < 1.35) {
 var f = 1 - (l.t - 0.9) / 0.45;
 var grd = ctx.createLinearGradient(0, l.y - 14, 0, l.y + 14);
 grd.addColorStop(0, 'rgba(255,60,140,0)');
 grd.addColorStop(0.5, 'rgba(255,200,230,' + (0.9 * f) + ')');
 grd.addColorStop(1, 'rgba(255,60,140,0)');
 ctx.fillStyle = grd;
 ctx.fillRect(0, l.y - 14, E.W, 28);
 ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * f) + ')';
 ctx.fillRect(0, l.y - 1.6, E.W, 3.2);
 }
 }
 /* bolts */
 for (i = 0; i < s.bolts.length; i++) {
 var b = s.bolts[i];
 E.blob(b.x, b.y, 14, 'rgba(255,60,140,0.8)', 0.9);
 ctx.fillStyle = '#fff0f6';
 ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, 6.2832); ctx.fill();
 }
 /* drones */
 for (i = 0; i < s.drones.length; i++) {
 var d = s.drones[i];
 if (d.dead) {
 ctx.globalAlpha = Math.max(0, 1 - d.dead * 2.5);
 E.blob(d.x, d.y, 30, 'rgba(255,140,60,0.8)', 0.9);
 ctx.globalAlpha = 1;
 continue;
 }
 E.blob(d.x, d.y, 20, 'rgba(255,60,140,0.35)', 0.7);
 ctx.fillStyle = 'rgba(12,18,26,0.98)';
 A.rrect(d.x - 12, d.y - 5, 24, 10, 4); ctx.fill();
 ctx.fillStyle = 'rgba(255,60,140,0.95)';
 ctx.fillRect(d.x - 5, d.y - 1.6, 10, 3.2);
 ctx.strokeStyle = 'rgba(120,220,240,0.5)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(d.x - 14, d.y - 6); ctx.lineTo(d.x + 14, d.y - 6); ctx.stroke();
 }
 },

 drawHaz: function () {},

 gateArt: function (s) { A.gate(s.gate.x, s.gate.y, 1, 'intact', s.t); },
 vesselArt: function (s) {
 /* seven souls, waiting to be closed or kept */
 var x = s.vessel.x, y = s.vessel.y;
 for (var i = 0; i < 7; i++) {
 var a = (i / 7) * 6.2832 + s.t * 0.4;
 var px = x + Math.cos(a) * 46, py = y - 14 + Math.sin(a) * 20;
 E.blob(px, py, 14, 'rgba(255,210,150,0.8)', 0.85);
 ctx.fillStyle = '#fff6e2';
 ctx.beginPath(); ctx.arc(px, py, 2.2, 0, 6.2832); ctx.fill();
 }
 ctx.strokeStyle = 'rgba(255,220,160,0.25)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.ellipse(x, y - 14, 46, 20, 0, 0, 6.2832); ctx.stroke();
 },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'future', s.p.moving); },

 screenFx: function (s) {
 if (s.inv > 0) {
 ctx.fillStyle = 'rgba(120,240,255,' + (s.inv * 0.12) + ')';
 ctx.fillRect(0, 0, E.W, E.H);
 }
 },

 witnesses: [{ id: 'fut-tech', x: 0.30, y: 0.34, name: 'المهندسة' }],
 helpers: [{ who: 'العامل الذي أخرجتَه من الآلة', from: 'fac-worker', x: 0.68, y: 0.48, line: 'العامل الذي أخرجتَه من الآلة، حكى عنك، فبنوا لي هذا الطريق' }]
 });
})();
