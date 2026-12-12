/* ETERNAL :: age 6 — the city of machines, 1888. Time is a wheel you can put your hand in. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 E.scenes.era6 = E.makeEra({
 key: 'era6', era: 6, pal: 'industrial',
 card: ['العهد السادس', 'المدينة', '١٨٨٨ م'],
 meter: ['#e0761f', '#ffd9a0'], drain: 3.6, speed: 176, worldMul: 2.55, minX: 66, maxX: 324,
 gateY: 150,
 question: 'والآلة؟',
 optA: { label: 'تطعم الآلة', color: '#ffaa50' },
 optB: { label: 'تكسر الآلة', color: '#beebff' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتوقف الزمن',
 tapIcon: true, tapCd: 6.0,
 deadText: 'توقف القلب',
 vign: 'rgba(8,6,4,0.95)',

 bg: function (worldH) { return A.bgFactory(worldH, E.fate); },

 init: function (s, fate) {
 s.vents = s.hostiles(); s.pends = s.hostiles(); s.motes = []; s.freeze = 0; s.machineT = 0; s.gears = [];
 var i;
 for (i = 0; i < 12; i++) {
 s.vents.push({ x: (i % 2 ? E.W - 96 : 96), y: 320 + i * 157, ph: E.rand(0, 4.2) });
 }
 for (i = 0; i < 6; i++) {
 s.pends.push({ y: 420 + i * 300, ph: E.rand(0, 6.3), sp: 0.9 + (i % 3) * 0.18, x: E.W / 2 });
 }
 for (i = 0; i < 16; i++) s.motes.push({ x: E.rand(110, E.W - 110), y: E.rand(300, s.worldH - 220), a: 1, ph: E.rand(0, 6.28) });
 for (i = 0; i < 6; i++) s.gears.push({ x: i % 2 ? E.W - 52 : 52, y: 200 + i * 330, r: 22 + (i % 3) * 9, ph: E.rand(0, 6.3) });
 /* the machine was fed in the age before: it is hungrier, and richer */
 s.fed = !!(fate && fate.choices && fate.choices[5] === 'a');
 if (s.fed) { s.motes.push({ x: E.rand(120, E.W - 120), y: s.worldH * 0.4, a: 1, ph: 0 }); }
 s.pipeBursts = s.hostiles(); s.burstT = 2.2;
 },

 spawn: function (s, dt, prog) {
 s.freeze = Math.max(0, s.freeze - dt);
 if (s.freeze <= 0) { s.burstT -= dt; s.machineT += dt; }
 if (s.burstT <= 0) {
 s.burstT = Math.max(2.8, 3.8 - prog);
 s.pipeBursts.push({ burst: 1, x: E.clamp(s.p.x + E.rand(-12, 12), 60, E.W - 60), y: s.p.y - 16, t: 0 });
 }
 },

 haz: function (s, h, dt) {
 if (s.freeze > 0) return true;
 var p = s.p;
 if (h.burst) {
 h.t += dt;
 if (!h.hit && h.t > 0.75 && h.t < 1.25 && Math.abs(p.x - h.x) < 26 && p.y > h.y - 120 && p.y < h.y + 6) {
 h.hit = 1; s.light = Math.max(0, s.light - 14); s.shake = 8; s.hitFlash = 1;
 }
 return h.t < 1.6;
 }
 if (h.ph !== undefined && h.sp !== undefined) {
 /* pendulum blade sweeping the corridor */
 var a = Math.sin(s.machineT * h.sp + h.ph) * 1.15;
 h.x = E.W / 2 + Math.sin(a) * (E.W * 0.44);
 if (Math.abs(p.y - h.y) < 17 && Math.abs(p.x - h.x) < 20) {
 s.light = Math.max(0, s.light - 14); s.shake = 10; s.hitFlash = 1;
 p.y += 26;
 }
 return true;
 }
 /* steam vent */
 var cyc = ((s.machineT + h.ph) % 4.2);
 if (cyc > 3.0 && cyc < 3.9) {
 if (!h.vhit && Math.abs(p.x - h.x) < 26 && p.y < h.y + 6 && p.y > h.y - 132) {
 h.vhit = 1; s.light = Math.max(0, s.light - 14); s.shake = 8; s.hitFlash = 1;
 }
 } else { h.vhit = 0; }
 return true;
 },

 pick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a > 0 && E.dist(mo.x, mo.y, s.p.x, s.p.y) < 28) {
 mo.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: mo.x, y: mo.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.7, c: 'rgba(255,180,90,' });
 }
 }
 },
 drawPick: function (s) {
 for (var i = 0; i < s.motes.length; i++) {
 var mo = s.motes[i];
 if (mo.a <= 0) continue;
 var fy = mo.y + Math.sin(s.t * 1.8 + mo.ph) * 3;
 E.blob(mo.x, fy, 18, 'rgba(255,150,60,0.7)', 0.85);
 ctx.fillStyle = 'rgba(255,190,90,0.95)';
 ctx.beginPath();
 ctx.moveTo(mo.x, fy - 7); ctx.lineTo(mo.x + 5, fy + 3); ctx.lineTo(mo.x + 1, fy + 6);
 ctx.lineTo(mo.x - 4, fy + 4); ctx.closePath(); ctx.fill();
 ctx.fillStyle = 'rgba(120,60,20,0.9)';
 ctx.beginPath(); ctx.arc(mo.x, fy + 2, 2.4, 0, 6.2832); ctx.fill();
 }
 },

 tap: function (s, x, y) {
 s.tapCd = 6.0;
 s.freeze = 1.6;
 s.flash = 1;
 s.frozenAt = { x: x, y: y };
 /* the clock's hand stops: everything with it */
 for (var i = 0; i < s.parts.length; i++) s.parts[i].vx *= 0.2;
 },

 drawWorld: function (s) {
 /* gears turning on the walls */
 for (var i = 0; i < s.gears.length; i++) {
 var g = s.gears[i];
 var a = s.t * 0.6 + g.ph;
 ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(a);
 ctx.strokeStyle = 'rgba(150,130,90,0.35)'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.arc(0, 0, g.r, 0, 6.2832); ctx.stroke();
 for (var tth = 0; tth < 8; tth++) {
 var ta = (tth / 8) * 6.2832;
 ctx.beginPath();
 ctx.moveTo(Math.cos(ta) * g.r, Math.sin(ta) * g.r);
 ctx.lineTo(Math.cos(ta) * (g.r + 5), Math.sin(ta) * (g.r + 5));
 ctx.stroke();
 }
 ctx.restore();
 }
 /* time stopped: a ring of stopped light */
 if (s.freeze > 0 && s.frozenAt) {
 var a2 = s.freeze / 1.6;
 ctx.strokeStyle = 'rgba(200,230,255,' + (a2 * 0.5) + ')';
 ctx.lineWidth = 2;
 ctx.beginPath(); ctx.arc(s.frozenAt.x, s.frozenAt.y, (1 - a2) * 320, 0, 6.2832); ctx.stroke();
 ctx.fillStyle = 'rgba(160,200,230,' + (a2 * 0.10) + ')';
 ctx.fillRect(0, 0, E.W, s.worldH);
 }
 /* pendulum chains */
 for (var j = 0; j < s.pends.length; j++) {
 var pd = s.pends[j];
 ctx.strokeStyle = 'rgba(60,56,50,0.8)'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.moveTo(E.W / 2, pd.y - 140); ctx.lineTo(pd.x, pd.y); ctx.stroke();
 }
 },

 drawHaz: function (s) {
 var i;
 for (i = 0; i < s.pipeBursts.length; i++) {
 var hz = s.pipeBursts[i];
 if (!hz.burst) continue;
 if (hz.t < 0.75) {
 var wa = 0.18 + 0.42 * Math.abs(Math.sin(s.t * 16));
 ctx.strokeStyle = 'rgba(255,235,210,' + wa + ')'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.arc(hz.x, hz.y, 24, 0, 6.2832); ctx.stroke();
 E.blob(hz.x, hz.y, 16, 'rgba(255,220,180,0.5)', wa);
 } else if (hz.t < 1.25) {
 var g3 = ctx.createLinearGradient(hz.x, hz.y, hz.x, hz.y - 120);
 g3.addColorStop(0, 'rgba(245,250,255,0.85)');
 g3.addColorStop(1, 'rgba(245,250,255,0)');
 ctx.fillStyle = g3;
 ctx.fillRect(hz.x - 20, hz.y - 120, 40, 120);
 }
 }
 for (i = 0; i < s.vents.length; i++) {
 var v = s.vents[i];
 var cyc = ((s.machineT + v.ph) % 4.2);
 var warn = cyc > 2.4 && cyc <= 3.0;
 var blast = cyc > 3.0 && cyc < 3.9;
 ctx.fillStyle = '#2a2724';
 A.rrect(v.x - 14, v.y - 8, 28, 12, 3); ctx.fill();
 ctx.fillStyle = 'rgba(0,0,0,0.5)';
 for (var g2 = 0; g2 < 4; g2++) ctx.fillRect(v.x - 11 + g2 * 6, v.y - 6, 3, 6);
 if (warn) {
 var wa = 0.2 + 0.4 * Math.abs(Math.sin(s.t * 18));
 E.blob(v.x, v.y - 6, 18, 'rgba(255,220,180,0.6)', wa);
 ctx.strokeStyle = 'rgba(255,235,210,' + wa + ')'; ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.arc(v.x, v.y - 6, 16, 0, 6.2832); ctx.stroke();
 }
 if (blast) {
 var grd = ctx.createLinearGradient(v.x, v.y, v.x, v.y - 130);
 grd.addColorStop(0, 'rgba(240,250,255,0.85)');
 grd.addColorStop(0.6, 'rgba(220,235,245,0.45)');
 grd.addColorStop(1, 'rgba(220,235,245,0)');
 ctx.fillStyle = grd;
 ctx.beginPath();
 ctx.moveTo(v.x - 10, v.y);
 ctx.quadraticCurveTo(v.x - 26, v.y - 70, v.x - 8, v.y - 130);
 ctx.lineTo(v.x + 8, v.y - 130);
 ctx.quadraticCurveTo(v.x + 26, v.y - 70, v.x + 10, v.y);
 ctx.closePath(); ctx.fill();
 }
 }
 for (i = 0; i < s.pends.length; i++) {
 var pd = s.pends[i];
 ctx.save(); ctx.translate(pd.x, pd.y);
 ctx.strokeStyle = 'rgba(200,205,210,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
 ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
 ctx.fillStyle = 'rgba(170,175,180,0.95)';
 ctx.beginPath();
 ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.lineTo(0, -50); ctx.closePath(); ctx.fill();
 ctx.fillStyle = 'rgba(230,235,240,0.9)';
 ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(22, -34); ctx.lineTo(18, -30); ctx.lineTo(-18, -30); ctx.closePath(); ctx.fill();
 ctx.restore();
 }
 },

 gateArt: function (s) {
 /* the clock face is the gate; its heart is the socket */
 A.gate(s.gate.x, s.gate.y + 30, 1, 'intact', s.t);
 },
 vesselArt: function (s) {
 /* the workers, still inside the machine */
 var x = s.vessel.x, y = s.vessel.y + 20;
 ctx.strokeStyle = 'rgba(180,160,110,0.55)'; ctx.lineWidth = 2.4;
 for (var i = 0; i < 5; i++) {
 var bx = x - 34 + i * 17;
 ctx.beginPath(); ctx.moveTo(bx, y - 46); ctx.lineTo(bx, y + 18); ctx.stroke();
 }
 ctx.beginPath(); ctx.moveTo(x - 40, y - 46); ctx.lineTo(x + 40, y - 46); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(x - 40, y + 18); ctx.lineTo(x + 40, y + 18); ctx.stroke();
 for (var f = 0; f < 3; f++) {
 A.friend(x - 24 + f * 24, y + 14, s.t, f * 2.1, false, 'industrial');
 }
 },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'industrial', s.p.moving); },

 screenFx: function (s) {
 /* sparks rising from the furnace floor */
 if (!s.sparks) { s.sparks = []; for (var i = 0; i < 40; i++) s.sparks.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), v: E.rand(12, 40), s: E.rand(0.5, 1.4) }); }
 for (var j = 0; j < s.sparks.length; j++) {
 var sp = s.sparks[j];
 sp.y -= sp.v * 0.016; sp.x += Math.sin(s.t + sp.v) * 6 * 0.016;
 if (sp.y < -4) { sp.y = E.H + 4; sp.x = E.rand(0, E.W); }
 ctx.fillStyle = 'rgba(255,170,80,' + (0.25 + sp.s * 0.3) + ')';
 ctx.fillRect(sp.x, sp.y, 1.6 * sp.s, 1.6 * sp.s);
 }
 },

 witnesses: [{ id: 'fac-worker', x: 0.66, y: 0.36, name: 'العامل' }],
 helpers: [{ who: 'البحّار الذي تركتَه في البحر', from: 'pir-sailor', x: 0.30, y: 0.50, line: 'البحّار الذي أنرتَ له الطريق، علّمني كيف أُشعل فانوسًا في هذه المدينة' }]
 });
})();
