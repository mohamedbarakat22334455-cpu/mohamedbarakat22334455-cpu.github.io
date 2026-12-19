(()=>{'use strict';
const cv=document.getElementById('game'),c=cv.getContext('2d',{alpha:false}),W=390,H=844, lanes=[91,195,299];
const bosses=[
 ['الفرعون','مصر','#eac082','رمل',3],['الكاتب','بابل','#91bbfb','ألواح',3],['الفايكنج','الشمال','#9ddbd8','فأس',4],['الساموراي','اليابان','#f2a39f','سيف',4],['القرصان','الكاريبي','#ffd28f','مدفع',4],['صانع الساعات','مدينة الآلات','#eaa273','تروس',4],['الجندي','المستقبل','#9bebc6','ليزر',5]
];
const ar=x=>String(x).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const key='echo-duel-score-v1';let record=0;try{record=Math.min(7,Number(localStorage.getItem(key))||0);}catch{}
const MUTEKEY='eternal-duel-muted';
const Sound=(()=>{
 let ctx=null,master=null,buf=null,muted=false;
 try{muted=localStorage.getItem(MUTEKEY)==='1';}catch{}
 const ready=()=>{if(ctx)return ctx;const AC=(typeof window!=='undefined')&&(window.AudioContext||window.webkitAudioContext);if(!AC)return null;ctx=new AC();master=ctx.createGain();master.gain.value=.5;master.connect(ctx.destination);
  buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.4),ctx.sampleRate);const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return ctx;};
 function wake(){const a=ready();if(a&&a.state==='suspended')a.resume();}
 function tone(f,dur,type,vol,to,delay){const a=ready();if(!a||muted)return;const t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(Math.max(40,to),t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol||.2,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.03);}
 function hiss(dur,vol,hp,delay){const a=ready();if(!a||muted)return;const t=a.currentTime+(delay||0),s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
  s.buffer=buf;f.type='highpass';f.frequency.value=hp||900;g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur+.02);}
 return {wake,
  get muted(){return muted;},
  toggle(){muted=!muted;try{localStorage.setItem(MUTEKEY,muted?'1':'0');}catch{}if(master)master.gain.value=muted?0:.5;if(!muted){wake();tone(660,.09,'sine',.18);}return muted;},
  tap(){tone(600,.06,'sine',.15,700);},
  nope(){tone(190,.12,'square',.09,150);},
  whoosh(){hiss(.18,.09,700);tone(420,.12,'sine',.06,260);},
  tell(){tone(240,.08,'square',.07,200);},
  hurt(){tone(160,.26,'sawtooth',.16,70);hiss(.18,.12,500);},
  block(){tone(880,.1,'triangle',.14,1200);tone(1320,.14,'sine',.1,null,.05);},
  slash(){hiss(.12,.13,1600);tone(520,.12,'triangle',.14,880);},
  kill(){[392,523,659,784].forEach((f,k)=>tone(f,.22,'triangle',.13,null,k*.06));},
  win(){[523,659,784,1046,1318].forEach((f,k)=>tone(f,.34,'triangle',.14,null,k*.09));},
  lose(){tone(180,.5,'sawtooth',.15,60);hiss(.4,.1,400);}
 };
})();
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms);}catch{}};
let puffs=[],shake=0,redFlash=0,entrance=0,nudge=0,ql=1;
let w,h,dpr,fit,ox,oy,portrait,press,last=0,r=0;let i,hp,max,hearts,st,t,lane,aim,marked,cycle,shield,reach,clean,tutorial,part,flash,impact,why,hitThis;
function heroReset(){i=0;hearts=3;shield=0;reach=0;clean=true;tutorial=0;begin();}
function begin(){max=hp=bosses[i][4];lane=1;aim=1;cycle=0;part=0;flash=impact=0;st='warn';t=0;why='';entrance=1;puffs=[];choose();}
function choose(){aim=lane;part=0;hitThis=false;
 if(i===1)marked=[(aim+1)%3];
 else if(i===4||i===6)marked=[aim,(aim+1+(cycle%2))%3];
 else if(i===5)marked=cycle%2?[0,2]:[1];
 else marked=[aim];
}
function more(){cycle++;choose();t=0;st='warn';}
function time(){return Math.max(.46,((i===3?.96:1.15)-i*.048)*(1-.05*(max-hp)));}
function dodge(to){if(st==='choice'||st==='end'||st==='lost'||st==='pause')return;lane=Math.max(0,Math.min(2,to));if(i===0&&tutorial===0&&!marked.includes(lane)){tutorial=1;t=time()-.22;}}
function puff(x,y,n,col){for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,sp=.5+Math.random()*1.5;
 puffs.push({x,y,vx:Math.cos(a)*sp*130,vy:Math.sin(a)*sp*130-30,life:.35+Math.random()*.35,max:.7,r:1.6+Math.random()*2.4,col});}
 if(puffs.length>70)puffs.splice(0,puffs.length-70);}
function harm(){if(!marked.includes(lane))return false;impact=.3;shake=.8;
 if(shield){shield--;why='الدرع صد الضربة';Sound.block();puff(lanes[lane],640,10,'#a9f0d8');buzz(20);return true;}
 hearts--;clean=false;why='الضربة أصابتك';Sound.hurt();buzz(60);redFlash=.5;puff(lanes[lane],640,12,'#ff8b93');if(!hearts)st='lost';return true;}
function strike(){if(st!=='open')return;hp--;flash=.30;shake=.45;Sound.slash();puff(195,250,10,bosses[i][2]);if(hp===0){Sound.kill();buzz(30);shake=1;}if(i===0)tutorial=2;if(hp===0){record=Math.max(record,i+1);try{localStorage.setItem(key,record);}catch{}st=i===6?'end':'choice';t=0;}else{st='recover';t=0;why='ضربة ناجحة';}}
function update(dt){shake=Math.max(0,shake-dt*2.6);nudge=Math.max(0,nudge-dt);redFlash=Math.max(0,redFlash-dt*2);entrance=Math.max(0,entrance-dt*1.6);
 for(let k=puffs.length-1;k>=0;k--){const q=puffs[k];q.life-=dt;if(q.life<=0){puffs.splice(k,1);continue;}q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=170*dt;q.vx*=.97;}
 if(!portrait||!['warn','attack','open','recover'].includes(st))return;flash=Math.max(0,flash-dt);impact=Math.max(0,impact-dt);if(i===0&&tutorial===0||i===0&&tutorial===1&&st==='open')return;t+=dt;
 if(st==='warn'&&t>=time()){st='attack';t=0;Sound.tell();const got=harm();hitThis=hitThis||got;if(st!=='lost'&&!got)why='تفاديت الضربة';}
 else if(st==='attack'&&t>.24){if((i===2||i===6)&&part===0){part=1;marked=i===2?[lane]:[lane,(lane+1)%3];st='warn';t=.32;return;} st=hitThis?'recover':'open';t=0;}
 else if(st==='open'&&t>(1.0+reach*.19)){more();why='';}
 else if(st==='recover'&&t>.45){more();why='';}
}
heroReset();
function resize(){w=cv.clientWidth;h=cv.clientHeight;portrait=w<=h;fit=Math.min(w/W,h/H);ox=(w-W*fit)/2;oy=(h-H*fit)/2;dpr=Math.min(1.5,devicePixelRatio||1);cv.width=Math.round(w*dpr*ql);cv.height=Math.round(h*dpr*ql);press=null;}
resize();addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{press=null;last=0;});
function loc(e){return [(e.clientX-ox)/fit,(e.clientY-oy)/fit];}
let before='warn';
cv.addEventListener('pointerdown',e=>{if(!portrait||press)return;e.preventDefault();press={id:e.pointerId,p:loc(e),moved:false};cv.setPointerCapture?.(e.pointerId);});
cv.addEventListener('pointermove',e=>{if(press?.id!==e.pointerId||press.moved||press.p[1]>=715)return;const [x]=loc(e);if(Math.abs(x-press.p[0])>=30){press.moved=true;dodge(lane+Math.sign(x-press.p[0]));}});
cv.addEventListener('pointercancel',()=>press=null);
cv.addEventListener('pointerup',e=>{if(press?.id!==e.pointerId)return;const moved=press.moved;press=null;if(moved)return;const [x,y]=loc(e);
 if(st==='choice'){if(y>=424&&y<=517){if(x>=38&&x<=187)reach++;else if(x>=203&&x<=352)shield=Math.min(2,shield+1);else return;i++;begin();}return;}
 if(st==='lost'||st==='end'){if(x>=64&&x<=326&&y>=475&&y<=540)heroReset();return;}
 if(st==='pause'){if(x>=64&&x<=326&&y>=407&&y<=468)st=before;else if(x>=64&&x<=326&&y>=484&&y<=545)heroReset();return;}
 if(x>=13&&x<=57&&y>=13&&y<=57){Sound.toggle();Sound.tap();return;}
 if(x>=333&&x<=377&&y>=13&&y<=57){before=st;st='pause';Sound.tap();return;}
 if(y>=731&&y<=801&&x>=38&&x<=352){if(st!=='open'){nudge=.32;Sound.nope();buzz(12);}strike();return;}
 if(y>=440&&y<=702)dodge(x<145?0:x<245?1:2);
});
function box(x,y,w,h,r,col){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();}
function line(ps,col,n){c.strokeStyle=col;c.lineWidth=n;c.lineJoin='round';c.lineCap='round';c.beginPath();ps.forEach(([x,y],k)=>k?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function text(v,x,y,n,col='#fff2e2',wt=700,maxW=350){c.fillStyle=col;c.font=`${wt} ${n}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.direction='rtl';c.fillText(v,x,y,maxW);}
function chip(x,y,w,h,label,on=true){box(x,y,w,h,15,on?'#f5d79d':'#282334');text(label,x+w/2,y+h/2,18,on?'#241b2d':'#e9dae5',750,w-16);}
function person(x,y,alt,k=1){const pal=bosses[i][2];c.save();c.translate(x,y);c.scale(k,k);c.fillStyle='#100c1a9c';c.beginPath();c.ellipse(0,18,22,6,0,0,Math.PI*2);c.fill();line([[-8,2],[-10,17]],'#242033',6);line([[8,2],[10,17]],'#242033',6);box(-15,-18,30,26,6,alt?'#3e254b':'#754936');box(-13,-13,26,6,2,alt?pal:'#f7cd87');c.fillStyle=alt?'#dbc0e9':'#f9cfa5';c.beginPath();c.arc(0,-26,10,0,Math.PI*2);c.fill();box(-10,-31,20,5,2,alt?pal:'#5d3b39');if(alt){box(-6,-27,4,2,1,'#301b3b');box(2,-27,4,2,1,'#301b3b');}if(!alt)line([[14,-2],[24,-22],[27,-31]],'#ffe1ad',4);
 else if(i===0){line([[14,-2],[21,-22],[27,-31]],pal,4);box(-13,-40,26,9,4,pal);}
 else if(i===1){box(14,-30,15,20,4,pal);line([[18,-24],[25,-24]],'#28334e',1.6);line([[18,-19],[25,-19]],'#28334e',1.6);}
 else if(i===2){line([[14,-2],[24,-24]],pal,4);box(19,-34,17,12,3,pal);}
 else if(i===3){line([[11,4],[28,-30],[32,-36]],pal,4);line([[9,-4],[18,1]],'#fff1dc',3);}
 else if(i===4){box(13,-17,22,9,3,pal);box(14,-10,7,8,2,pal);line([[-12,-35],[15,-35],[8,-42],[-5,-42],[-12,-35]],pal,3);}
 else if(i===5){box(16,-26,15,15,4,pal);box(18,-24,11,11,4,'#4c314e');line([[16,-3],[23,-18]],pal,4);}
 else {box(-10,-28,20,5,2,'#203245');box(13,-17,22,10,3,pal);line([[34,-12],[44,-16]],'#c7fff0',3);}
 c.restore();}
const bg=document.createElement('canvas');bg.width=W;bg.height=H;const art=bg.getContext('2d');let painted=-1;
function backdrop(){if(painted===i)return;painted=i;const ink=bosses[i][2],g=art.createLinearGradient(0,0,0,H);g.addColorStop(0,'#191321');g.addColorStop(.57,'#2d2038');g.addColorStop(1,'#171321');art.fillStyle=g;art.fillRect(0,0,W,H);
 art.fillStyle=ink+'20';art.fillRect(26,230,338,477);
 for(let j=0;j<3;j++){const x=lanes[j];art.fillStyle='#130f2560';art.fillRect(x-48,328,96,372);art.strokeStyle=ink+'40';art.lineWidth=1;art.strokeRect(x-48,328,96,372);}
 for(let y=348;y<700;y+=28){art.fillStyle='#ffffff10';art.fillRect(44,y,302,1);}
 art.strokeStyle=ink+'61';art.lineWidth=2;
 for(let k=0;k<2;k++){const x=k?351:39;for(let y=237;y<690;y+=58){art.strokeRect(x-9,y,18,23);art.fillStyle=ink+'88';art.fillRect(x-10,y,20,3);for(let j=0;j<=i%4;j++)art.fillRect(x-6+j*4,y+8,2,8);}}
 art.beginPath();art.arc(195,249,59,Math.PI,Math.PI*2);art.stroke();art.beginPath();art.arc(195,249,69,Math.PI,Math.PI*2);art.stroke();
 art.fillStyle='#191321';art.fillRect(0,0,W,179);art.fillRect(0,712,W,132);
}
function heart(x,y,on){c.beginPath();c.moveTo(x,y+5);c.bezierCurveTo(x-8,y-3,x-6,y-11,x,y-5);c.bezierCurveTo(x+6,y-11,x+8,y-3,x,y+5);c.closePath();c.fillStyle=on?'#ff9b9e':'#4b3750';c.fill();}
function arena(){const ink=bosses[i][2];backdrop();c.drawImage(bg,0,0);
 text('اهزم نسختك',195,29,17,'#f5d79d',800);
 text(bosses[i][0]+' · '+bosses[i][1],195,68,25,'#fff0de',800,296);
 text('المبارزة '+ar(i+1)+' من ٧',195,104,13,ink,750);
 for(let j=0;j<7;j++)box(132+j*19,128,12,4,2,j<=i?ink:'#554460');
 box(333,13,44,44,22,'#36283f');box(349,28,3,14,1,'#f5d79d');box(357,28,3,14,1,'#f5d79d');
 box(13,13,44,44,22,'#36283f');
 if(Sound.muted){line([[24,24],[46,46]],'#ff9aa2',2.4);line([[46,24],[24,46]],'#ff9aa2',2.4);}
 else{c.fillStyle='#f5d79d';c.beginPath();c.moveTo(26,31);c.lineTo(32,31);c.lineTo(38,25);c.lineTo(38,45);c.lineTo(32,39);c.lineTo(26,39);c.closePath();c.fill();}
 person(195,247-(entrance*14),true,1.25);if(entrance>0){c.globalAlpha=entrance*.5;c.strokeStyle=ink;c.lineWidth=3;c.beginPath();c.arc(195,247,60+(1-entrance)*40,0,Math.PI*2);c.stroke();c.globalAlpha=1;}
 const bw=153/max;for(let j=0;j<max;j++)box(118+j*bw,284,bw-4,8,3,j<hp?ink:'#48374e');
 text('صحة الخصم',195,309,12,'#e5ccd5');
 if(st==='attack'){text(bosses[i][3],195,407,17,ink,800);}
 if(st==='warn'||st==='attack'||st==='pause'&&(before==='warn'||before==='attack')){
  const attack=st==='attack'||(st==='pause'&&before==='attack');
  for(const j of marked){const x=lanes[j];box(x-46,330,92,369,9,attack?'#dc4f657d':'#be3e594a');line([[x-29,350],[x,377],[x+29,350]],'#ffc0bb',4);line([[x-29,581],[x,608],[x+29,581]],'#ffa2a4',3);
   c.setLineDash([7,9]);line([[x,387],[x,573]],attack?'#ffd8bf':'#fc818a',attack?8:3);c.setLineDash([]);}
 }
 if(st==='open'){
  c.strokeStyle='#a9edbc';c.lineWidth=2;c.beginPath();c.arc(195,227,38,0,Math.PI*2);c.stroke();
  if(i===0&&tutorial===1)text('دلوقتي اضغط «اضرب»',195,420,20,'#d5ffcf',800);
 }
 if((st==='warn'||st==='attack')&&i===0&&tutorial===0){
  line([[131,546],[94,546],[108,533]],'#ffe3a9',3);line([[94,546],[107,559]],'#ffe3a9',3);
  line([[259,546],[296,546],[282,533]],'#ffe3a9',3);line([[296,546],[283,559]],'#ffe3a9',3);
  text('اسحب بعيد عن الحارة الحمرا',195,423,19,'#ffe3a9',800);
 }
 if(flash>0){c.globalAlpha=Math.min(1,flash*4);line([[158,233],[232,204]],'#ffe8b4',6);c.globalAlpha=1;}
 if(impact>0){box(lanes[lane]-38,604,76,67,9,'#f7677471');}
 person(lanes[lane],642,false);text('إنت',lanes[lane],672,13,'#ffe1ab');
 const j=st==='open';
 if(nudge>0){const k=Math.sin(nudge*40)*4;c.save();c.translate(k,0);chip(39,730,312,61,'لسه مش دلوقتي',false);c.restore();}
 else chip(39,730,312,61,j?'اضرب':'اضرب لما الزر ينور',j);
 if(j&&!(i===0&&tutorial===1)){box(51,781,Math.max(0,288*(1-t/(1+reach*.19))),4,2,'#8c6543');}
 for(let k=0;k<3;k++)heart(44+k*17,812,k<hearts);
 text(why||'اسحب يمين أو شمال للتفادي',206,815,12,'#dfcbda',680,210);
 if(shield)text('درع '+ar(shield),352,815,11,'#b4f4de',720,65);
 for(const q of puffs){c.globalAlpha=Math.max(0,q.life/q.max);c.fillStyle=q.col;c.beginPath();c.arc(q.x,q.y,q.r,0,Math.PI*2);c.fill();}c.globalAlpha=1;
 if(redFlash>0){c.globalAlpha=redFlash*.5;const g=c.createRadialGradient(195,420,120,195,420,430);g.addColorStop(0,'#ff2d4500');g.addColorStop(1,'#ff2d45');c.fillStyle=g;c.fillRect(0,0,W,H);c.globalAlpha=1;}
}
function card(title,sub){box(0,0,W,H,0,'#0a0915c9');box(32,296,326,283,20,'#271d33');text(title,195,352,24,'#ffe4ad',850,304);text(sub,195,390,14,'#e3d4e0',650,300);}
function draw(){c.setTransform(dpr*ql,0,0,dpr*ql,0,0);c.fillStyle='#171321';c.fillRect(0,0,w,h);if(!portrait){text('خلي الموبايل بالطول عشان تكمل',w/2,h/2,18);return;}c.translate(ox,oy);c.scale(fit,fit);if(shake>0){const k=shake*shake*8;c.translate((Math.random()-.5)*k,(Math.random()-.5)*k);}arena();
 if(st==='choice'){card('كسبت المبارزة!', 'اختار قوة تكمل بيها الجولة');chip(38,424,149,93,'فرصة أطول');chip(203,424,149,93,'درع');text('وقت أكتر عشان تضرب',111,535,11,'#e3d4e0',650,142);text('يصد ضربة واحدة',278,535,11,'#e3d4e0',650,140);}
 if(st==='end'||st==='lost'){card(st==='end'?'هزمت نسخك السبعة!':'الجولة خلصت',st==='end'?'البوابة اتقفلت'+(clean?' من غير ما تتصاب':''):'وصلت لنسخة '+ar(i+1)+' من ٧');text('أفضل نتيجة: '+ar(record)+' من ٧',195,430,13,'#cbb7c8',700);chip(64,475,262,65,'العب من جديد');}
 if(st==='pause'){card('وقفة','المبارزة هتكمل من مكانها');chip(64,407,262,60,'كمل');chip(64,484,262,60,'ابدأ جولة جديدة',false);}
}
let slow=0;
function frame(ms){const dt=last?Math.min(.045,(ms-last)/1000):0;last=ms;update(dt);draw();
 if(dt>.03&&portrait){if(++slow>28){slow=0;if(ql>.66){ql=ql>.9?.8:.66;cv.width=Math.round(w*dpr*ql);cv.height=Math.round(h*dpr*ql);}}}
 else slow=Math.max(0,slow-1);
 requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
