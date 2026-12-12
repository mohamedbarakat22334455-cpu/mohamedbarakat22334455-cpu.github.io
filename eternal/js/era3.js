/* ETERNAL :: age 3 — the north, 900 AD. What you did to the child is still falling as snow. */
(function () {
 var E = window.E, A = E.art, ctx = E.ctx;

 E.scenes.era3 = E.makeEra({
 key: 'era3', era: 3, pal: 'viking',
 card: ['العهد الثالث', 'الشمال', '٩٠٠ م'],
 meter: ['#4d8fd0', '#dff2ff'], drain: 3.7, speed: 176, worldMul: 2.5,
 gateY: 150,
 question: 'أين تذهب الآن؟',
 optA: { label: 'تغلق الصدع', color: '#96d2ff' },
 optB: { label: 'تعود إلى القرية', color: '#ffbe6e' },
 hint: 'اسحب إصبعك للحركة',
 tapHint: 'اضغط لتُشعل الروح',
 tapIcon: true, tapCd: 2.6,
 deadText: 'انطفأ الدفء',
 vign: 'rgba(2,10,20,0.92)',

 bg: function (worldH, fate) {
 var free = fate && fate.choices && fate.choices[1] === 'b';
 return A.vikingBG(worldH, free ? 'free' : 'seal');
 },

 init: function (s, fate) {
 s.free = !!(fate && fate.choices && fate.choices[1] === 'b');
 s.ice = s.hostiles(); s.iceT = 1.2; s.gust = { t: 3, dir: 1, str: 0, blow: 0 };
 s.snow = [];
 for (var i = 0; i < 70; i++) s.snow.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), s: E.rand(0.6, 1.8) });
 s.foes = s.hostiles(); s.souls = []; s.pulse = { cd: 0, r: 0, active: 0 };
 if (s.free) {
 for (var f = 0; f < 4; f++) s.foes.push({ x: E.rand(150, E.W - 60), y: s.worldH - 420 - f * 210, seed: E.rand(0, 6.3), stun: 0, cool: 0, vx: 0, vy: 0 });
 for (var m = 0; m < 4; m++) s.souls.push({ x: E.rand(140, E.W - 40), y: E.rand(300, s.worldH - 200), a: 1, ph: E.rand(0, 6.3) });
 }
 /* the archive you saved in Babylon is worth one more light here */
 if (fate && fate.choices && fate.choices[2] === 'b') s.light = Math.min(100, s.light + 8);
 if (fate && fate.choices && fate.choices[2] === 'a') s.known = 1;
 },

 steer: function (s, tx, ty, dt) {
 var p = s.p, spd = 176;
 if (!s.free) {
 s.gust.t -= dt;
 if (s.gust.t <= 0) {
 s.gust.t = E.rand(3.4, 5.4);
 s.gust.dir = Math.random() < 0.5 ? -1 : 1;
 s.gust.str = E.rand(60, 96);
 s.gust.blow = 1.5;
 }
 s.gust.blow = Math.max(0, s.gust.blow - dt);
 }
 var push = (!s.free && s.gust.blow > 0) ? s.gust.dir * s.gust.str : 0;
 p.vx = E.lerp(p.vx, tx * spd + push, 1 - Math.pow(0.0008, dt));
 p.vy = E.lerp(p.vy, ty * spd, 1 - Math.pow(0.0008, dt));
 },

 spawn: function (s, dt, prog) {
 if (s.free) {
 for (var i = 0; i < s.foes.length; i++) {
 var fo = s.foes[i];
 if (fo.y > s.p.y + E.H * 0.9) { fo.y = s.p.y - E.H * 0.75; fo.x = E.rand(150, E.W - 40); }
 }
 return;
 }
 s.iceT -= dt;
 if (s.iceT <= 0) {
 s.iceT = Math.max(0.68, 1.5 - prog * 0.65);
 var ix = E.clamp(s.p.x + E.rand(-96, 96), 60, E.W - 30);
 s.ice.push({ x: ix, y: s.cam - 46, warn: 0.55, vy: 0, h: E.rand(30, 52), w: E.rand(5, 9), done: 0 });
 }
 },

 haz: function (s, h, dt) {
 var p = s.p;
 if (!s.free) {
 if (h.warn > 0) { h.warn -= dt; h.y = s.cam - 46; return true; }
 h.vy = Math.min(760, h.vy + 2400 * dt);
 h.y += h.vy * dt;
 if (!h.done && Math.abs(h.x - p.x) < 20 && Math.abs(h.y - p.y) < 26) {
 h.done = 1; s.light = Math.max(0, s.light - 15); s.shake = 10; s.hitFlash = 1;
 }
 return !(h.y > p.y + 36 || h.done);
 }
 /* draugr */
 var fo = h;
 fo.cool = Math.max(0, fo.cool - dt);
 if (fo.stun > 0) { fo.stun -= dt; return true; }
 var dx = p.x - fo.x, dy = p.y - fo.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
 var fsp = 95 + s.prog * 62;
 fo.vx = E.lerp(fo.vx, (dx / d) * fsp, dt * 1.6);
 fo.vy = E.lerp(fo.vy, (dy / d) * fsp, dt * 1.6);
 fo.x += fo.vx * dt; fo.y += fo.vy * dt;
 if (fo.cool <= 0 && d < 24) {
 s.light = Math.max(0, s.light - 15); fo.cool = 1.5; s.shake = 9; s.hitFlash = 1;
 fo.x -= (dx / d) * 40; fo.y -= (dy / d) * 40;
 }
 return true;
 },

 pick: function (s) {
 if (!s.free) return;
 for (var i = 0; i < s.souls.length; i++) {
 var so = s.souls[i];
 if (so.a > 0 && E.dist(so.x, so.y, s.p.x, s.p.y) < 28) {
 so.a = 0; s.light = Math.min(100, s.light + 13); s.flash = 1;
 for (var q = 0; q < 12; q++) s.parts.push({ x: so.x, y: so.y, vx: E.rand(-80, 80), vy: E.rand(-80, 80), life: 0.6, c: 'rgba(255,220,150,' });
 }
 }
 },
 drawPick: function (s) {
 if (!s.free) return;
 for (var i = 0; i < s.souls.length; i++) {
 var so = s.souls[i];
 if (so.a > 0) A.mote(so.x, so.y + Math.sin(s.t * 1.4 + so.ph) * 6, s.t + so.ph, 'rgba(255,205,120,0.85)');
 }
 },

 tap: function (s, x, y) {
 if (s.free) {
 s.tapCd = 2.6;
 s.pulse = { cd: 2.6, r: 0, active: 0.55 };
 for (var i = 0; i < s.foes.length; i++) {
 var f = s.foes[i], d = E.dist(f.x, f.y, s.p.x, s.p.y);
 if (d < 145) {
 var k = 1 / (d || 1);
 f.x += (f.x - s.p.x) * k * 70; f.y += (f.y - s.p.y) * k * 70;
 f.stun = 1.4;
 }
 }
 s.flash = 1;
 } else {
 /* a flare of warmth: it melts the falling ice */
 s.tapCd = 2.6;
 s.pulse = { cd: 2.6, r: 0, active: 0.55 };
 for (var j = s.ice.length - 1; j >= 0; j--) {
 var ic = s.ice[j];
 if (E.dist(ic.x, ic.warn > 0 ? s.p.y : ic.y, s.p.x, s.p.y - 10) < 150) {
 s.ice.splice(j, 1);
 for (var q = 0; q < 7; q++) s.parts.push({ x: ic.x, y: ic.y, vx: E.rand(-60, 60), vy: E.rand(-40, 60), life: 0.6, c: 'rgba(200,240,255,' });
 }
 }
 s.flash = 1;
 }
 },

 drawWorld: function (s) {
 var frozen = !s.free;
 if (frozen && s.cam < 620) {
 E.blob(E.W * 0.72, 150, 70, 'rgba(210,235,255,0.30)', 0.8);
 ctx.fillStyle = 'rgba(232,245,255,0.85)';
 ctx.beginPath(); ctx.arc(E.W * 0.72, 150, 26, 0, 6.2832); ctx.fill();
 ctx.fillStyle = 'rgba(160,195,225,0.35)';
 ctx.beginPath(); ctx.arc(E.W * 0.72 - 7, 144, 6, 0, 6.2832); ctx.fill();
 ctx.beginPath(); ctx.arc(E.W * 0.72 + 8, 158, 4.5, 0, 6.2832); ctx.fill();
 }
 if (s.pulse.active > 0) {
 s.pulse.active -= 0.016; s.pulse.r += 420 * 0.016;
 ctx.strokeStyle = 'rgba(255,225,150,' + Math.max(0, s.pulse.active) * 1.6 + ')';
 ctx.lineWidth = 3;
 ctx.beginPath(); ctx.arc(s.p.x, s.p.y, s.pulse.r, 0, 6.2832); ctx.stroke();
 }
 },

 drawHaz: function (s) {
 var i;
 if (!s.free) {
 for (i = 0; i < s.ice.length; i++) {
 var ic = s.ice[i];
 if (ic.warn > 0) {
 var wa = 0.10 + 0.22 * Math.abs(Math.sin(s.t * 14));
 ctx.strokeStyle = 'rgba(180,230,255,' + wa + ')'; ctx.lineWidth = 3;
 ctx.beginPath(); ctx.moveTo(ic.x, s.cam - 40); ctx.lineTo(ic.x, s.p.y + 10); ctx.stroke();
 ctx.strokeStyle = 'rgba(210,240,255,' + (wa * 2.2) + ')'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.ellipse(ic.x, s.p.y + 10, 18, 6, 0, 0, 6.2832); ctx.stroke();
 } else A.icicle(ic.x, ic.y, ic.h, ic.w);
 }
 } else {
 for (i = 0; i < s.foes.length; i++) {
 var fo = s.foes[i];
 A.draugr(fo.x, fo.y, s.t, fo.seed, fo.stun > 0);
 }
 }
 },

 gateArt: function (s) {
 if (s.free) A.gate(s.gate.x, s.gate.y + 40, 1.0, 'intact', s.t);
 else A.gate(s.gate.x, s.gate.y + 40, 1.0, 'sealed', s.t);
 },
 vesselArt: function (s) {
 /* the village you can still go back for */
 var x = s.vessel.x, y = s.vessel.y + 30;
 A.longhouse(x, y, 0.62, s.t);
 A.child(x + 34, y + 26, 0.9, s.free, s.t, 1);
 },
 drawPlayer: function (s) { A.hero(s.p.x, s.p.y, s.t, s.light, 'viking', s.p.moving); },

 screenFx: function (s) {
 if (!s.free) {
 for (var i = 0; i < s.snow.length; i++) {
 var f = s.snow[i];
 f.y += (28 + f.s * 26) * 0.016;
 f.x += (s.gust.blow > 0 ? s.gust.dir * 190 * f.s : 12) * 0.016;
 if (f.y > E.H) { f.y = -6; f.x = E.rand(0, E.W); }
 if (f.x < -10) f.x = E.W + 8; if (f.x > E.W + 10) f.x = -8;
 ctx.fillStyle = 'rgba(232,246,255,' + (0.30 + f.s * 0.30) + ')';
 ctx.fillRect(f.x, f.y, 2.2 * f.s, 2.2 * f.s);
 }
 }
 },

 witnesses: [{ id: 'vik-smith', x: 0.68, y: 0.46, name: 'الحدّاد' }],
 helpers: [{ who: 'كاتب المدينة الذي تركتَه في بابل', from: 'bab-scribe', x: 0.30, y: 0.58, line: 'قرأتُ اللوح الذي أنقذتَه من الطوفان، فعرفتُ الطريق إليك.' }]
 });
})();
