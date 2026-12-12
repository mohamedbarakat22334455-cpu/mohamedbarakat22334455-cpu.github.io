/* ETERNAL :: title, the thousand years between, and the last page */
(function () {
 var E = window.E, ctx = E.ctx, A = E.art;

 var LINES = {
 '1a': 'أغلقتَ البوابة. فحملتَ صقيعها معك أربعة آلاف سنة.',
 '1b': 'حرّرتَ الطفل. فبقي في العالم ضوءٌ لا يعرف كيف ينطفئ.',
 '2a': 'أخذتَ لوحك وحدك. فصار اسمك معروفًا في كل عصر، وعرفتك الظلال.',
 '2b': 'أنقذتَ أرشيف المدينة. فبقي من يتذكّر الطريق إليك.',
 '3a': 'أغلقتَ الصدع، وتركتَ القرية تحترق.',
 '3b': 'عدتَ إلى القرية. فبقي في الشمال بيتٌ دافئ.',
 '4a': 'ضربتَ. فصار حدُّك أسرع، وقلبك أثقل.',
 '4b': 'أغمدتَ السيف. فدخلتَ معركتك الأخيرة بكامل ضوئك.',
 '5a': 'أخذتَ الضوء. فاتّسع لهبك، وازدادت الآلة جوعًا.',
 '5b': 'أنرتَ للسفينة الغارقة. فهدأ البحر قليلًا.',
 '6a': 'أطعمتَ الآلة. فأضاءت المدينة، وأكلت منك.',
 '6b': 'كسرتَ الآلة. فأظلمت المدينة، ونجا من فيها.',
 '7a': 'صرتَ البوابة.',
 '7b': 'أغلقتَ البوابة إلى الأبد.'
 };
 E.LINES = LINES;

 /* ================= title ================= */
 var T = (E.scenes.title = {});
 T.enter = function () {
 this.t = 0;
 this.motes = [];
 for (var i = 0; i < 16; i++) this.motes.push({ x: E.rand(0, E.W), y: E.rand(0, E.H), s: E.rand(0.4, 1), ph: E.rand(0, 6.3) });
 if (E.snd) E.snd.era('title');
 var save = E.loadFate();
 this.save = (save && save.era > 1) ? save : null;
 var self = this;
 E.onTap(function (x, y) { self.tap(x, y); });
 };
 T.resize = function () {};
 T.tap = function (x, y) {
 if (this.t < 0.5) return;
 if (this.save) {
 if (y > E.H * 0.695 && y < E.H * 0.775) {
 E.fate = this.save; E.saveFate(); E.startEra(this.save.era); return;
 }
 if (y > E.H * 0.80 && y < E.H * 0.86) {
 E.fate = E.newFate(); E.saveFate(); E.startEra(1); return;
 }
 } else {
 if (y > E.H * 0.695) { E.fate = E.newFate(); E.saveFate(); E.startEra(1); }
 }
 };
 T.update = function (dt) { this.t += dt; };
 T.draw = function () {
 var H = E.H, t = this.t, cx = E.W / 2;
 E.clear('#08070b');
 var g = ctx.createLinearGradient(0, 0, 0, H);
 g.addColorStop(0, 'rgba(40,26,14,0.9)'); g.addColorStop(0.55, 'rgba(14,10,8,1)'); g.addColorStop(1, 'rgba(8,6,6,1)');
 ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
 ctx.strokeStyle = 'rgba(226,176,96,0.16)'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.moveTo(60, H * 0.62); ctx.lineTo(60, H * 0.3);
 ctx.quadraticCurveTo(E.W / 2, H * 0.06, E.W - 60, H * 0.3); ctx.lineTo(E.W - 60, H * 0.62); ctx.stroke();
 for (var i = 0; i < this.motes.length; i++) {
 var m = this.motes[i];
 var y = (m.y - t * 9 * m.s) % H; if (y < 0) y += H;
 E.blob(m.x, y, 6 * m.s + 3, 'rgba(255,190,90,0.55)', 0.5 * m.s + 0.2);
 }
 /* seven souls: how many of them you have already lived */
 var done = this.save ? (this.save.era - 1) : 0;
 for (var s = 0; s < 7; s++) {
 var x = cx - 96 + s * 32;
 var lit = s < done || (s === done && !this.save);
 var r = lit ? 5.4 + Math.sin(t * 3 + s) * 1.2 : 3.4;
 if (lit) E.blob(x, H * 0.255, 26, 'rgba(255,180,80,0.7)', 0.8);
 ctx.fillStyle = lit ? '#ffd98a' : 'rgba(226,176,96,0.28)';
 ctx.beginPath(); ctx.arc(x, H * 0.255, r, 0, 6.2832); ctx.fill();
 }
 A.text('الخلود', cx, H * 0.40, 56, '#f7e6c4', 700);
 A.text('E T E R N A L', cx, H * 0.465, 12, '#e2b060', 400, 'center', 0.75);
 A.text('سبعُ أرواح. سبعةُ عصور.', cx, H * 0.545, 15, '#fff0d6', 400, 'center', 0.72);
 A.text('وأنت آخرُ حُرّاسِ البوابة.', cx, H * 0.585, 15, '#fff0d6', 400, 'center', 0.72);

 var a = 0.55 + 0.45 * Math.sin(t * 2.4);
 if (this.save) {
 var era = E.ERAS[this.save.era - 1];
 E.blob(cx, H * 0.735, 46, 'rgba(255,170,70,0.55)', 0.5 + a * 0.3);
 A.rrect(cx - 96, H * 0.71, 192, 50, 25);
 ctx.fillStyle = 'rgba(255,190,90,' + (0.10 + a * 0.10) + ')'; ctx.fill();
 ctx.strokeStyle = 'rgba(255,200,120,' + (0.35 + a * 0.35) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
 A.text('متابعة من ' + era.sub, cx, H * 0.736, 17, '#ffeccd', 600);
 A.text('من البداية', cx, H * 0.828, 13, '#fff0d6', 400, 'center', 0.45);
 A.text('لعبة تعمل بلا إنترنت', cx, H * 0.905, 11, '#fff0d6', 400, 'center', 0.3);
 } else {
 E.blob(cx, H * 0.74, 46, 'rgba(255,170,70,0.55)', 0.5 + a * 0.3);
 A.rrect(cx - 78, H * 0.715, 156, 50, 25);
 ctx.fillStyle = 'rgba(255,190,90,' + (0.10 + a * 0.10) + ')'; ctx.fill();
 ctx.strokeStyle = 'rgba(255,200,120,' + (0.35 + a * 0.35) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
 A.text('ابدأ الرحلة', cx, H * 0.742, 18, '#ffeccd', 600);
 A.text('اسحب إصبعك للحركة', cx, H * 0.855, 12, '#fff0d6', 400, 'center', 0.45);
 A.text('لعبة تعمل بلا إنترنت', cx, H * 0.905, 11, '#fff0d6', 400, 'center', 0.3);
 }
 };

 /* ================= the years between ================= */
 var TR = (E.scenes.transition = {});
 TR.enter = function (arg) {
 this.era = arg.era; this.choice = arg.choice;
 this.t = 0; this.done = false;
 var a = E.ERAS[this.era - 1], b = E.ERAS[this.era];
 this.years = b ? Math.abs(b.year - a.year) : 0;
 this.nextLine = b ? b.name : null;
 this.line = LINES[this.era + this.choice] || '';
 if (E.snd) { E.snd.stop(); E.snd.gate(); }
 var self = this;
 E.onTap(function () { if (self.t > 1.4) self.next(); });
 };
 TR.resize = function () {};
 TR.next = function () {
 if (this.done) return;
 this.done = true;
 if (this.era >= 7) E.go('boss');
 else E.startEra(this.era + 1);
 };
 TR.update = function (dt) {
 this.t += dt;
 if (this.t > 8.2 && !this.done) this.next();
 };
 TR.draw = function () {
 var H = E.H, t = this.t;
 E.clear('#08070c');
 var g = ctx.createLinearGradient(0, 0, 0, H);
 g.addColorStop(0, 'rgba(24,26,34,1)'); g.addColorStop(1, 'rgba(5,6,9,1)');
 ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
 var a = Math.min(1, t / 0.8);
 /* the soul rising */
 var sy = E.lerp(H * 0.86, H * 0.36, E.clamp(t / 4.6, 0, 1));
 E.blob(E.W / 2, sy, 36, 'rgba(255,190,90,0.85)', 0.9);
 ctx.fillStyle = '#fff8ea';
 ctx.beginPath(); ctx.arc(E.W / 2, sy, 3.2, 0, 6.2832); ctx.fill();
 for (var i = 1; i < 12; i++) {
 E.blob(E.W / 2 + Math.sin(t * 3 + i) * 5, sy + i * 13, 8 - i * 0.5, 'rgba(255,190,90,0.5)', 0.35 - i * 0.02);
 }
 /* the years */
 var years = Math.floor(E.clamp(t / 3.4, 0, 1) * this.years);
 A.text(E.ar(years), E.W / 2, H * 0.58, 38, '#fff0d6', 700, 'center', a * 0.9, true);
 A.text('سنة', E.W / 2, H * 0.625, 13, '#fff0d6', 400, 'center', a * 0.5);
 /* what you did, and what it cost */
 if (t > 3.4) {
 var b = Math.min(1, (t - 3.4) / 0.9);
 ctx.fillStyle = 'rgba(0,0,0,' + (0.45 * b) + ')';
 ctx.fillRect(0, H * 0.665, E.W, H * 0.15);
 A.text(this.line, E.W / 2, H * 0.705, 15, '#ffeccd', 500, 'center', b);
 }
 if (t > 4.6) {
 var c = Math.min(1, (t - 4.6) / 0.8);
 if (this.nextLine) {
 A.text('العهد ' + ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع'][this.era + 1], E.W / 2, H * 0.80, 13, '#e2b060', 400, 'center', c);
 A.text(this.nextLine, E.W / 2, H * 0.845, 24, '#fff0d6', 700, 'center', c);
 } else {
 A.text('الباب الأخير', E.W / 2, H * 0.82, 22, '#fff0d6', 700, 'center', c);
 }
 }
 for (var k = 0; k < 40; k++) {
 var px = (k * 97 + t * 12 * (k % 3 + 1)) % E.W;
 var py = (k * 173 + t * 26) % H;
 ctx.fillStyle = 'rgba(255,210,140,0.25)';
 ctx.fillRect(px, py, 1.6, 1.6);
 }
 A.text('اضغط للتخطي', E.W / 2, H - 40, 11, '#fff0d6', 400, 'center', t > 1.4 ? 0.3 : 0);
 };

 /* ================= the last page ================= */
 var EN = (E.scenes.ending = {});
 EN.enter = function () {
 this.t = 0;
 var f = E.fate || E.newFate();
 this.f = f;
 var mercy = 0, k;
 for (k in f.choices) if (f.choices[k] === 'b') mercy++;
 this.mercy = mercy;
 this.killed = (f.killed || []).length;
 this.spared = (f.spared || []).length;
 this.kind = (f.choices[7] === 'a') ? 'god' : (mercy >= 5 ? 'mercy' : 'guardian');
 if (E.snd) { E.snd.stop(); E.snd.beat(); }
 var self = this;
 E.onTap(function (x, y) {
 if (self.t > 2.6 && y > E.H * 0.86) { E.clearFate(); E.fate = null; E.go('title'); }
 });
 };
 EN.resize = function () {};
 EN.update = function (dt) { this.t += dt; };
 EN.draw = function () {
 var H = E.H, t = this.t, cx = E.W / 2;
 var warm = this.kind !== 'god';
 E.clear(warm ? '#0a0d08' : '#060b12');
 var g = ctx.createLinearGradient(0, 0, 0, H);
 if (this.kind === 'mercy') { g.addColorStop(0, '#1d2a1c'); g.addColorStop(1, '#070a05'); }
 else if (this.kind === 'guardian') { g.addColorStop(0, '#16283c'); g.addColorStop(1, '#050a10'); }
 else { g.addColorStop(0, '#1a1030'); g.addColorStop(1, '#06040c'); }
 ctx.fillStyle = g; ctx.fillRect(0, 0, E.W, H);
 for (var k = 0; k < 46; k++) {
 var yy = H * 0.9 - ((t * 22 + k * 61) % (H * 0.7));
 E.blob(20 + ((k * 79) % (E.W - 40)), yy, 9, warm ? 'rgba(255,200,110,0.55)' : 'rgba(150,200,255,0.45)', 0.4);
 }
 /* the gate, at rest */
 var gy = H * 0.30;
 if (this.kind === 'god') {
 A.gate(cx, gy, 1.05, 'shattered', t);
 E.blob(cx, gy, 90, 'rgba(150,120,255,0.30)', 0.6);
 } else if (this.kind === 'mercy') {
 A.gate(cx, gy, 1.0, 'shattered', t);
 E.blob(cx, gy, 80, 'rgba(255,200,120,0.28)', 0.6);
 } else {
 A.gate(cx, gy, 1.0, 'sealed', t);
 E.blob(cx, gy, 70, 'rgba(150,210,255,0.25)', 0.6);
 }
 var a = Math.min(1, Math.max(0, (t - 0.9) / 1.2));
 var title = this.kind === 'mercy' ? 'الرحمة' : (this.kind === 'guardian' ? 'الحارس' : 'البوابة');
 A.text(title, cx, H * 0.455, 34, '#fff0d6', 700, 'center', a);
 var body = this.kind === 'mercy' ? [
 'أغلقتَ البوابة، ومشيتَ في العصور السبعة إلى نهايتها.',
 'لم يبقَ في العالم ضوءٌ يحتاج حارسًا، ولم يبقَ فيك ما يخاف.',
 'نامت الروح. لأول مرة منذ ثلاثة آلاف سنة، لم يكن هناك ما يوقظها.'
 ] : this.kind === 'guardian' ? [
 'أغلقتَ البوابة وحدك.',
 'بقيتَ تحرسها من الداخل، كما فعلتَ في كل عصر.',
 'العالم نام. أنت لم تنم.'
 ] : [
 'صرتَ البوابة.',
 'كل من أراد الخلود مرّ بك، وكل من مرّ بك أخذ شيئًا منك.',
 'لم تعد سبع أرواح. صرتَ سبعة أبواب.'
 ];
 for (var b = 0; b < body.length; b++) {
 A.text(body[b], cx, H * 0.505 + b * 27, 12, '#ffeccd', 400, 'center', a * (0.85 - b * 0.1));
 }
 /* the ledger, read back */
 if (t > 2.2) {
 var c = Math.min(1, (t - 2.2) / 0.9);
 A.text('سجلّ القدر', cx, H * 0.615, 12, '#e2b060', 500, 'center', c);
 var y = H * 0.645, n = 0;
 for (var e = 1; e <= 7; e++) {
 var ch = this.f.choices[e];
 if (!ch) continue;
 var ln = LINES[e + ch] || '';
 A.text(ln, cx, y + n * 20, 11, '#fff0d6', 400, 'center', c * 0.75);
 n++;
 }
 A.text('قتلتَ ' + E.ar(this.killed) + '، وتركتَ ' + E.ar(this.spared) + ' أحياءً', cx, y + n * 20 + 12, 11, '#fff0d6', 400, 'center', c * 0.55);
 }
 if (t > 2.6) {
 var d = Math.min(1, (t - 2.6) / 0.8);
 var pulse = 0.55 + 0.45 * Math.sin(t * 2.4);
 A.rrect(cx - 80, H * 0.895, 160, 46, 23);
 ctx.fillStyle = 'rgba(255,190,90,' + (0.08 * d) + ')'; ctx.fill();
 ctx.strokeStyle = 'rgba(255,200,120,' + ((0.25 + pulse * 0.3) * d) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
 A.text('من جديد', cx, H * 0.918, 16, '#ffeccd', 600, 'center', d);
 }
 };

 /* Canvas-only controls. Leaving goes to the title without writing a save. */
 function pausePoint() {
 var unit = 1 / E.scale;
 return { x: E.W - 32 * unit, y: (E.controlTop + 22) * unit, unit: unit };
 }
 E.pauseHit = function (x, y) {
 var p = pausePoint();
 return Math.abs(x - p.x) <= 22 * p.unit && Math.abs(y - p.y) <= 22 * p.unit;
 };
 E.drawPauseControl = function () {
 var p = pausePoint();
 ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.unit, p.unit);
 ctx.fillStyle = 'rgba(10,8,8,0.55)'; ctx.strokeStyle = 'rgba(255,200,120,0.33)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.arc(0, 0, 21.5, 0, 6.2832); ctx.fill(); ctx.stroke();
 ctx.fillStyle = '#ffeccd'; ctx.fillRect(-5, -7, 3, 14); ctx.fillRect(2, -7, 3, 14);
 ctx.restore();
 };
 function pauseLayout() {
 return {x: 41, y: E.H / 2 - 132, w: 308, h: 264, a: E.H / 2 - 14, b: E.H / 2 + 50};
 }
 E.scenes.pause = {
 tap: function (x, y) {
 var l = pauseLayout();
 if (E.pauseHit(x,y)) { E.setOverlay(null); return; }
 if (x < 73 || x > 317) return;
 if (Math.abs(y-l.a) <= 25) E.setOverlay(null);
 else if (Math.abs(y-l.b) <= 25) E.go('title');
 },
 draw: function () {
 var l = pauseLayout();
 ctx.fillStyle = 'rgba(5,4,8,0.65)'; ctx.fillRect(0, 0, E.W, E.H);
 A.rrect(l.x, l.y, l.w, l.h, 22); ctx.fillStyle = '#17120f'; ctx.fill();
 ctx.strokeStyle = '#735438'; ctx.lineWidth = 1.4; ctx.stroke();
 A.text('وقفة', 195, l.y + 49, 28, '#ffe9c4', 700);
 A.rrect(73, l.a-25, 244, 50, 16); ctx.fillStyle = '#e5b768'; ctx.fill();
 A.text('كمل', 195, l.a, 19, '#21150c', 700);
 A.rrect(73, l.b-25, 244, 50, 16); ctx.fillStyle = '#241b15'; ctx.fill();
 ctx.strokeStyle = '#715438'; ctx.stroke();
 A.text('ارجع للبداية', 195, l.b, 18, '#ffe9c4', 600);
 A.text('الرجوع لا يمسح تقدمك المحفوظ', 195, l.y+235, 13, '#cfb89c', 500);
 E.drawPauseControl();
 }
 };
 E.scenes.rotate = {
 draw: function () {
 var w = E.screenW, h = E.screenH, x = w/2, y = h/2;
 var fit = Math.min(1, h/290);
 ctx.setTransform(E.dpr, 0, 0, E.dpr, 0, 0);
 var bg = ctx.createLinearGradient(0, 0, 0, h);
 bg.addColorStop(0, '#22170f'); bg.addColorStop(1, '#08070b');
 ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
 ctx.save(); ctx.translate(x, y); ctx.scale(fit, fit);
 A.rrect(-151, -130, 302, 260, 22); ctx.fillStyle = '#17120f'; ctx.fill();
 ctx.strokeStyle = '#735438'; ctx.lineWidth = 1.25; ctx.stroke();
 ctx.save(); ctx.translate(0, -6); ctx.rotate(-0.23);
 A.rrect(-15, -28, 30, 56, 6); ctx.strokeStyle = '#e5b768'; ctx.lineWidth = 2; ctx.stroke();
 ctx.fillStyle = '#e5b768'; ctx.fillRect(-5, 21, 10, 1.5); ctx.restore();
 ctx.strokeStyle = '#b98f52'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
 ctx.beginPath(); ctx.arc(0, -6, 39, -0.80, 0.60); ctx.stroke();
 ctx.beginPath(); ctx.moveTo(32, 16); ctx.lineTo(42, 14); ctx.moveTo(32, 16); ctx.lineTo(33, 7); ctx.stroke();
 ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 ctx.fillStyle = '#e5b768'; ctx.font = '700 24px system-ui,sans-serif'; ctx.fillText('الخلود', 0, -86);
 ctx.fillStyle = '#ffe9c4'; ctx.font = '700 20px system-ui,sans-serif'; ctx.fillText('خلي الموبايل بالطول', 0, 63, 270);
 ctx.fillStyle = '#cfb89c'; ctx.font = '500 13px system-ui,sans-serif'; ctx.fillText('اللعب بيكمل لما ترجع للوضع الرأسي', 0, 96, 270);
 ctx.restore();
 }
 };

 /* boot */
 E.fate = E.loadFate();
 E.go('title');
 E.start();
})();
