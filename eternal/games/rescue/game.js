(() => {
'use strict';
const canvas=document.getElementById('game'),c=canvas.getContext('2d',{alpha:false}),W=390,H=844,PI=Math.PI;
const stages=[
 {name:'مصر',who:'الطفل',bg:'#251723',floor:'#6b4435',wall:'#36202a',glow:'#ffd782',hint:'خد الطفل للباب. ابعد عن الشقوق',time:15,child:[195,563],walls:[[100,386,111,34],[269,386,41,34]],traps:[[211,382,58,43,2.4,0.3]]},
 {name:'بابل',who:'الكاتب',bg:'#151b35',floor:'#30446b',wall:'#202748',glow:'#f1af64',hint:'الميه بتطلع. اللوح قريب من الكاتب',time:14,child:[235,535],walls:[[68,419,205,29],[210,302,114,20]],traps:[[269,363,52,37,2.2,0.2]],tablet:[294,558]},
 {name:'الشمال',who:'الصياد',bg:'#101f35',floor:'#345775',wall:'#1b334d',glow:'#b9f4ff',hint:'عدّي لما التلج يهدى',time:14,child:[127,530],walls:[[88,383,215,24]],traps:[[310,365,52,63,2.3,.2],[29,317,58,50,2.1,1.15],[160,252,71,45,2.4,.6]]},
 {name:'اليابان',who:'الحارسة',bg:'#1d1629',floor:'#49504b',wall:'#452934',glow:'#ffab92',hint:'استنى النور يعدّي أو لف من الجنب',time:13,child:[263,550],walls:[[127,450,169,23],[60,313,153,25]],traps:[[26,383,244,28,2.8,1],[138,280,220,29,2.6,.3]]},
 {name:'البحر الكاريبي',who:'البحّار',bg:'#101d2d',floor:'#455c62',wall:'#283540',glow:'#ffc47c',hint:'اللّوح بيبان ويروح مع الموج',time:15,child:[200,546],walls:[[49,378,120,29],[223,378,115,29],[107,281,152,23]],traps:[[170,365,52,54,2.5,.1],[270,281,55,44,2.2,1.1]]},
 {name:'مدينة الآلات',who:'العامل',bg:'#211921',floor:'#624c46',wall:'#382e35',glow:'#ffc689',hint:'لمعة البرتقاني تحذير من البخار',time:13,child:[240,545],walls:[[135,412,220,27],[48,303,158,26]],traps:[[36,380,70,42,2.8,.3],[200,350,65,42,2.4,1.3],[265,282,62,50,2.5,0.2]]},
 {name:'المستقبل',who:'المهندسة',bg:'#13182b',floor:'#344c60',wall:'#20283d',glow:'#83f5dd',hint:'اتحرك بين الحواجز قبل ما الليزر يشتغل',time:13,child:[143,543],walls:[[51,455,205,26],[159,356,182,26],[48,273,109,23]],traps:[[267,415,89,29,2.3,.8],[35,327,111,22,2.5,1.25],[156,243,193,25,2.6,.4]]},
];
const digits='٠١٢٣٤٥٦٧٨٩', ar=n=>String(n).replace(/\d/g,d=>digits[d]);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(x,y,r,p=0)=>x>=r[0]-p&&x<=r[0]+r[2]+p&&y>=r[1]-p&&y<=r[1]+r[3]+p;
const KEY='eternal-rescue-v1', MUTEKEY='eternal-rescue-muted';
let save={level:0,tablet:false,times:[],done:false};
try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&Number.isInteger(v.level)&&v.level>=0&&v.level<7&&Array.isArray(v.times)) save=v;}catch{}

/* sound: small synth, no files */
const Sound=(()=>{
 let ctx=null,master=null,buf=null,muted=false;
 try{muted=localStorage.getItem(MUTEKEY)==='1';}catch{}
 const ready=()=>{if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();master=ctx.createGain();master.gain.value=.5;master.connect(ctx.destination);
  buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.4),ctx.sampleRate);const d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return ctx;};
 function wake(){const a=ready();if(a&&a.state==='suspended')a.resume();}
 function tone(f,dur,type,vol,to,delay){const a=ready();if(!a||muted)return;const t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(Math.max(40,to),t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol||.2,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.03);}
 function hiss(dur,vol,hp,delay){const a=ready();if(!a||muted)return;const t=a.currentTime+(delay||0),s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
  s.buffer=buf;f.type='highpass';f.frequency.value=hp||900;g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur+.02);}
 return {
  wake,
  get muted(){return muted;},
  toggle(){muted=!muted;try{localStorage.setItem(MUTEKEY,muted?'1':'0');}catch{}if(master)master.gain.value=muted?0:.5;if(!muted){wake();tone(660,.09,'sine',.18);}return muted;},
  tap(){tone(600,.07,'sine',.16,720);},
  grab(){tone(430,.1,'triangle',.2,640);tone(640,.12,'sine',.12,860,.06);},
  tablet(){tone(880,.12,'triangle',.16);tone(1174,.14,'triangle',.14,null,.09);tone(1568,.2,'sine',.12,null,.18);},
  warn(){tone(220,.09,'square',.09,190);},
  fail(){tone(150,.42,'sawtooth',.18,58);hiss(.3,.14,420);},
  win(){[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.15,null,i*.085));},
  step(){hiss(.05,.05,1400);},
  goal(){[392,523,659].forEach((f,i)=>tone(f,.24,'sine',.12,null,i*.09));}
 };
})();
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms);}catch{}};

let ql=1,level=save.level, mode=save.done?'done':'play', paused=false, tall=true, scale=1,offX=0,offY=0,dpr=1,cw=390,ch=844;
let st,p,child,held,started,clock,pace,reason='',tablet,fx,stick=null,dt0=0,newBest=false,trail=[];
let shake=0,freeze=0,banner=0,sparks=[],stepT=0,warnT=0,flash=0,stars=0,goalShown=0;
const gate={x:195,y:168};
function persist(){try{localStorage.setItem(KEY,JSON.stringify(save));}catch{}}
function enter(n){level=n;st=stages[n];mode='play';paused=false;started=false;held=false;clock=0;pace=0;fx=0;tablet=false;newBest=false;stick=null;trail=[];
 sparks=[];shake=0;freeze=0;banner=2.4;flash=0;stars=0;goalShown=0;p={x:195,y:673};child={x:st.child[0],y:st.child[1]};}
enter(level);if(save.done)mode='done';
function resize(){cw=canvas.clientWidth;ch=canvas.clientHeight;tall=cw<=ch;scale=Math.min(cw/W,ch/H);offX=(cw-W*scale)/2;offY=(ch-H*scale)/2;dpr=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(cw*dpr*ql);canvas.height=Math.round(ch*dpr*ql);stick=null;}
window.addEventListener('resize',resize);window.addEventListener('blur',()=>{stick=null;});
document.addEventListener('visibilitychange',()=>{stick=null;dt0=0;if(document.hidden&&mode==='play'&&started)paused=true;});
resize();
function next(){if(level===6){save.done=true;persist();mode='done';}else{save.level=level+1;persist();enter(level+1);}}
function hit(x,y,a,b,w,h){return inside(x,y,[a,b,w,h]);}
const muteBox=[13,15,44,44], pauseBox=[333,15,44,44];
function loc(e){return {x:(e.clientX-offX)/scale,y:(e.clientY-offY)/scale};}
canvas.addEventListener('pointerdown',e=>{if(!tall||stick)return;e.preventDefault();Sound.wake();const q=loc(e);
 stick={id:e.pointerId,x:q.x,y:q.y,ox:q.x,oy:q.y,ui:paused||mode!=='play'||hit(q.x,q.y,...muteBox)||hit(q.x,q.y,...pauseBox)};canvas.setPointerCapture?.(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(stick?.id!==e.pointerId)return;const q=loc(e);stick.x=q.x;stick.y=q.y;if(!stick.ui&&Math.hypot(stick.x-stick.ox,stick.y-stick.oy)>7) started=true;});
canvas.addEventListener('pointercancel',()=>{stick=null;});
canvas.addEventListener('pointerup',e=>{if(stick?.id!==e.pointerId)return;const q=loc(e),ui=stick.ui&&Math.hypot(q.x-stick.ox,q.y-stick.oy)<22;stick=null;if(!ui)return;
 if(hit(q.x,q.y,...muteBox)){Sound.toggle();Sound.tap();return;}
 if(paused){if(hit(q.x,q.y,75,397,240,49)){paused=false;Sound.tap();}else if(hit(q.x,q.y,75,460,240,49)){Sound.tap();enter(level);}return;}
 if(mode==='play'&&hit(q.x,q.y,...pauseBox)){paused=true;Sound.tap();return;}
 if(!hit(q.x,q.y,75,470,240,56))return;
 Sound.tap();
 if(mode==='failed')enter(level);
 else if(mode==='win')next();
 else if(mode==='done'){save={level:0,tablet:false,times:save.times,done:false};persist();enter(0);}
});
function phase(t){return (pace+t[5])%t[4]/t[4];}
function safe(t){return level===2&&save.tablet&&t===st.traps[1];}
function burst(x,y,n,col,spread){for(let i=0;i<n;i++){const a=Math.random()*PI*2,s=(spread||1)*(.4+Math.random()*1.4);
 sparks.push({x,y,vx:Math.cos(a)*s*60,vy:Math.sin(a)*s*60-20,life:.45+Math.random()*.35,max:.8,r:1.4+Math.random()*2.2,col});}
 if(sparks.length>90)sparks.splice(0,sparks.length-90);}
function lose(s){if(mode!=='play')return;mode='failed';reason=s;stick=null;shake=1;freeze=.16;flash=.35;burst(p.x,p.y-10,14,'#ff8b8b',1.6);Sound.fail();buzz(70);}
function move(dt){
 if(freeze>0){freeze=Math.max(0,freeze-dt);shake=Math.max(0,shake-dt*2.4);}
 if(started&&banner>0)banner=Math.max(0,banner-dt);
 flash=Math.max(0,flash-dt*2.6);
 for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.life-=dt;if(s.life<=0){sparks.splice(i,1);continue;}s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=140*dt;s.vx*=.985;}
 if(!started||paused||mode!=='play'||!tall)return;
 pace+=dt;fx=Math.max(0,fx-dt);if(held)clock+=dt;
 if(stick&&!stick.ui){const dx=stick.x-stick.ox,dy=stick.y-stick.oy,m=Math.hypot(dx,dy);if(m>7){const step=(held?192:216)*dt*Math.min(1,(m-7)/31)/m;
 const nx=clamp(p.x+dx*step,36,354),ny=clamp(p.y+dy*step,147,705);
 if(!st.walls.some(r=>inside(nx,p.y,r,12)))p.x=nx;
 if(!st.walls.some(r=>inside(p.x,ny,r,12)))p.y=ny;
 stepT-=dt;if(stepT<=0&&m>12){stepT=.17;burst(p.x,p.y+10,1,'#ffffff44',.3);Sound.step();}
 }}
 if(!held&&distance(p,child)<31){held=true;fx=1;shake=.5;const ax=p.x-child.x,ay=p.y-child.y;child.x=p.x+22;child.y=p.y+12;trail=[{x:p.x+ax*.15,y:p.y+ay*.15}];Sound.grab();burst(child.x,child.y,8,st.glow,.9);}
 if(held){
   const last=trail[trail.length-1];
   if(distance(last,p)>4)trail.push({x:p.x,y:p.y});
   // Follow the same footsteps instead of cutting through corners.
   while(trail.length>6){const pt=trail.shift();child.x=pt.x;child.y=pt.y;}
   if(distance(p,gate)<32&&distance(child,gate)>43){child.x+=(p.x-child.x)*dt*7;child.y+=(p.y-child.y)*dt*7;}
 }
 if(st.tablet&&held&&!tablet&&distance(p,{x:st.tablet[0],y:st.tablet[1]})<27){tablet=true;fx=1;Sound.tablet();buzz(25);burst(st.tablet[0],st.tablet[1],16,'#c999e8',1.2);}
 if(held&&distance(p,gate)<32&&distance(child,gate)<43){
  if(level===1)save.tablet=tablet;
  const t=Math.round(clock*10);newBest=t<(save.times[level]??Infinity);save.times[level]=Math.min(save.times[level]??Infinity,t);
  const ratio=t/(st.time*10);stars=ratio<.5?3:ratio<.72?2:1;
  if(level===6)save.done=true;else save.level=level+1;
  persist();mode='win';stick=null;Sound.win();buzz(35);shake=.7;burst(gate.x,gate.y,22,'#a9ffc4',1.5);return;
 }
 if(clock>=st.time){lose('الطريق انهار قبل ما توصل');return;}
 if(level===1&&held&&p.y>715-clock*29){lose('الميه لحقتكم. اطلع لفوق أسرع');return;}
 if(level>0&&st.traps.some(r=>!safe(r)&&phase(r)>.73&&inside(p.x,p.y,r,3))){lose('الطريق قفل. استنى التحذير يعدّي');return;}
 if(level===0&&held&&clock>4.8&&inside(p.x,p.y,st.traps[0],3)){lose('الشق فتح. جرّب تلف من الجنب');}
 if(level>0){warnT-=dt;const near=st.traps.some(r=>!safe(r)&&phase(r)>.5&&phase(r)<=.73&&inside(p.x,p.y,r,26));if(near&&warnT<=0){warnT=.42;Sound.warn();}}
}
function rect(x,y,w,h,r=12){c.beginPath();c.roundRect(x,y,w,h,r);}
const fonts=new Map();
function text(s,x,y,n=15,color='#fbf0e3',weight=600,max=344){const k=weight+' '+n;let f=fonts.get(k);if(!f){f=`${weight} ${n}px system-ui,sans-serif`;fonts.set(k,f);}
 c.fillStyle=color;c.font=f;c.textAlign='center';c.textBaseline='middle';c.direction='rtl';c.fillText(s,x,y,max);}
function line(points,color,w){c.strokeStyle=color;c.lineWidth=w;c.lineJoin='round';c.lineCap='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function hero(o,small,look,squash){const x=o.x,y=o.y,k=(small?.72:1)*(squash||1);c.save();c.translate(x,y);c.scale(k,2-k);
 c.fillStyle='#100d199b';c.beginPath();c.ellipse(0,12,13,5,0,0,2*PI);c.fill();
 c.fillStyle=small?'#f2b060':st.glow;rect(-9,-5,18,19,6);c.fill();
 c.fillStyle='#f8cba4';c.beginPath();c.arc(0,-11,7,0,2*PI);c.fill();
 c.fillStyle=look?'#40303f':'#46334a';c.fillRect(-6,-15,12,3);c.restore();}
let doorGlow=null,doorKey='';
function drawDoor(now){const {x,y}=gate;const k=(held?'h':'c')+level;
 if(k!==doorKey){doorKey=k;doorGlow=c.createRadialGradient(x,y,8,x,y,63);doorGlow.addColorStop(0,held?'#a7ffbd70':'#ffc67750');doorGlow.addColorStop(1,'#ffc67700');}
 c.fillStyle=doorGlow;c.fillRect(x-65,y-65,130,130);
 const pulse=1+Math.sin(now*2.4)*.03;c.save();c.translate(x,y);c.scale(pulse,pulse);c.translate(-x,-y);
 c.strokeStyle=held?'#acf8b5':st.glow;c.lineWidth=5;c.beginPath();c.moveTo(x-20,y+17);c.lineTo(x-20,y-12);c.arc(x,y-12,20,PI,0);c.lineTo(x+20,y+17);c.stroke();c.restore();
 text('باب النجاة',x,y+34,12,held?'#c2f9c7':'#fff1cd');}
const bg=document.createElement('canvas');bg.width=W;bg.height=H;const b=bg.getContext('2d');let bgLevel=-1;
function paintBase(){if(bgLevel===level)return;bgLevel=level; const gradient=b.createLinearGradient(0,0,0,H);gradient.addColorStop(0,st.bg);gradient.addColorStop(.53,st.floor);gradient.addColorStop(1,st.bg);b.fillStyle=gradient;b.fillRect(0,0,W,H);
 b.fillStyle=st.wall;b.fillRect(0,110,24,620);b.fillRect(366,110,24,620);
 for(let y=122;y<724;y+=32){b.fillStyle='#110e2660';b.fillRect(25,y,340,2);b.fillStyle='#ffffff10';b.fillRect(27+(y%64?18:0),y+2,1,30);b.fillRect(361,y+2,1,30);}
 for(let i=0;i<150;i++){b.fillStyle=i%2?'#fff0cb17':'#100b201e';b.fillRect(30+(i*313)%326,117+(i*67)%607,1+(i%9),1);}
 // The side details tell you whose world this is without changing the controls.
 for(let i=0;i<8;i++){const y=137+i*76;b.fillStyle=st.glow+'7a';
  if(level===0){
   for(const x of [19,371]){b.fillStyle='#39242c';b.fillRect(x-19,y-20,38,48);b.fillStyle='#a26b44';b.fillRect(x-18,y-20,36,6);b.fillStyle='#674437';b.fillRect(x-10,y-13,20,36);b.fillStyle='#b67b49';b.fillRect(x-12,y+22,24,5);b.fillStyle='#d6985e55';b.fillRect(x-7,y-12,2,32);}
  }
  else if(level===1){for(let j=0;j<3;j++){b.fillRect(5+j*5,y+j*4,12,2);b.fillRect(373-j,y+j*4,9,2);}}
  else if(level===2){b.beginPath();b.moveTo(4,y+12);b.lineTo(12,y-13);b.lineTo(20,y+12);b.fill();b.fillRect(372,y,8,18);}
  else if(level===3){b.fillRect(4,y,17,4);b.fillRect(7,y,3,13);b.fillRect(16,y,3,13);b.fillRect(371,y+13,14,4);}
  else if(level===4){for(let j=0;j<3;j++){b.fillRect(2+j*4,y+j*5,13,1);b.fillRect(371+j,y+j*5,13,1);}}
  else if(level===5){b.beginPath();b.arc(12,y,7,0,2*PI);b.fill();b.fillRect(377,y,3,34);}
  else {b.fillRect(8,y,8,20);b.fillRect(375,y,8,20);}
 }
 for(const [x,y,w,h] of st.walls){b.fillStyle='#140f1c69';b.fillRect(x+3,y+6,w,h);b.fillStyle=st.wall;b.fillRect(x,y,w,h);b.fillStyle=st.glow+'7a';b.fillRect(x,y,w,3);for(let q=x+18;q<x+w;q+=26){b.fillStyle='#ffffff16';b.fillRect(q,y+4,1,h-6);} }
 // vignette, painted once
 const v=b.createRadialGradient(W/2,H*.5,120,W/2,H*.5,520);v.addColorStop(0,'#00000000');v.addColorStop(1,'#05030c66');b.fillStyle=v;b.fillRect(0,0,W,H);
}
function guide(now){const target=held?gate:child; const rad=held?27:24;
 const pulse=.55+.45*Math.sin(now*3.2);c.strokeStyle=held?'#a5efab':'#ffe6a6';c.globalAlpha=.45+.45*pulse;c.lineWidth=1.7;c.setLineDash([5,6]);c.beginPath();c.arc(target.x,target.y,rad+(held?0:Math.sin(now*3)*2),0,2*PI);c.stroke();c.setLineDash([]);c.globalAlpha=1;
 if(level===0&&!started){line([[p.x,p.y-32],[p.x,p.y-70]],'#ffe6a6',2);line([[p.x-7,p.y-62],[p.x,p.y-70],[p.x+7,p.y-62]],'#ffe6a6',2);}
 if(held&&level===0){const x=clock<3.1?240:(p.x<195?63:327);for(let j=0;j<3;j++){const y=354+j*34;line([[x-5,y+4],[x,y],[x+5,y+4]],clock<3.1?'#ffe6a6':'#b9f4b9',2);}}
 if(!held&&level===0){text('إنت',p.x,p.y+36,12,'#ffe6a6',750);}
 if(!held)text('هنا!',child.x,child.y-43-(Math.sin(now*3)+1)*2,13,'#ffe8ad',750);
}
function action(x,y,w,h,label,main=true){rect(x,y,w,h,14);c.fillStyle=main?'#ffdc91':'#282135';c.fill();if(!main){c.strokeStyle='#7d6a72';c.lineWidth=1;c.stroke();}text(label,x+w/2,y+h/2,18,main?'#201724':'#fbf0e3',760);}
function overlay(title,detail,label,extra){c.fillStyle='#0c0917cc';c.fillRect(0,0,W,H);rect(40,300,310,236,22);c.fillStyle='#21192d';c.fill();c.strokeStyle='#5d485b';c.lineWidth=1.5;c.stroke();
 text(title,195,346,24,'#ffe2a4',800,296);text(detail,195,386,13.5,'#ead5ca',600,288);if(extra)extra();action(75,470,240,56,label);}
function starRow(y,n){for(let i=0;i<3;i++){const x=195+(i-1)*34;c.save();c.translate(x,y);c.scale(1,1);c.beginPath();for(let k=0;k<10;k++){const a=-PI/2+k*PI/5,r=k%2?5.2:12;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fillStyle=i<n?'#ffd782':'#3b2f45';c.fill();c.restore();}}
function joystick(){if(!stick||stick.ui)return;const dx=stick.x-stick.ox,dy=stick.y-stick.oy,m=Math.hypot(dx,dy),r=Math.min(34,m);
 const kx=stick.ox+(m?dx/m*r:0),ky=stick.oy+(m?dy/m*r:0);
 c.strokeStyle='#ffe2a43d';c.lineWidth=2;c.beginPath();c.arc(stick.ox,stick.oy,40,0,2*PI);c.stroke();
 c.fillStyle='#ffe2a426';c.beginPath();c.arc(kx,ky,19,0,2*PI);c.fill();
 c.strokeStyle='#ffe2a480';c.lineWidth=2;c.beginPath();c.arc(kx,ky,19,0,2*PI);c.stroke();}
function draw(now){c.setTransform(dpr*ql,0,0,dpr*ql,0,0);c.fillStyle='#100d17';c.fillRect(0,0,cw,ch);
 if(!tall){c.save();c.translate(cw/2,ch/2);text('أنقذ الطفل',0,-35,24,'#ffe2a4',800);text('خلي الموبايل بالطول عشان تكمل',0,20,17);c.restore();return;}
 c.translate(offX,offY);c.scale(scale,scale);
 if(shake>0){const s=shake*shake*7;c.translate((Math.random()-.5)*s,(Math.random()-.5)*s);}
 paintBase();c.drawImage(bg,0,0);
 if(level===1&&held){const y=715-clock*29;c.fillStyle='#4388a759';c.fillRect(24,y,342,719-y);line([[24,y],[366,y]],'#7fe4ff',2);for(let j=1;j<5;j++)line([[31,y+12*j],[356,y+12*j]],'#71bdcf44',1);}
 for(const t of st.traps){const [x,y,w,h]=t;const f=phase(t),live=level===0?held&&clock>4.8:f>.73,warning=level===0?held&&clock>3.1:f>.43;
  rect(x,y,w,h,5);c.fillStyle=level===0&&!warning?'#b78a6355':safe(t)?'#387464':live?'#b03651':warning?'#ad6849':'#211b37';c.fill();
  c.strokeStyle=level===0&&!warning?'#edc387':safe(t)?'#9cf3cd':live?'#ff7789':warning?'#ffc571':'#887695';c.lineWidth=2;c.stroke();
  if(safe(t)){text('✓',x+w/2,y+h/2,16,'#afffd6',700);text('طريق فتحه لوح بابل',x+w/2+22,y-13,11,'#c9ffd9',700);}
  else if(warning||live){const k=live?.5+.5*Math.sin(now*18):1;c.globalAlpha=k;line([[x+4,y+h*.5],[x+w*.25,y+h*.7],[x+w*.51,y+h*.24],[x+w*.74,y+h*.65],[x+w-4,y+h*.41]],live?'#ffc4bc':'#f3bd78',1.6);c.globalAlpha=1;}
 }
 drawDoor(now);guide(now);
 if(st.tablet&&!tablet){const [x,y]=st.tablet;c.save();c.translate(x,y+Math.sin(now*2.6)*2);rect(-9,-11,18,22,3);c.fillStyle='#c999e8';c.fill();for(let i=0;i<3;i++)line([[-4,-5+i*5],[4,-5+i*5]],'#52336a',1);c.restore();text('اللوح',x,y+20,11);}
 for(const s of sparks){c.globalAlpha=Math.max(0,s.life/s.max);c.fillStyle=s.col;c.beginPath();c.arc(s.x,s.y,s.r,0,2*PI);c.fill();}
 c.globalAlpha=1;
 hero(child,true,true,1);hero(p,false,false,1+(fx>0?Math.sin(fx*PI)*.06:0));joystick();
 if(fx>0){c.globalAlpha=fx;text(tablet?'اللوح معاك':'معاك!',p.x,p.y-30,14,'#b9ffce',750);c.globalAlpha=1;}
 c.fillStyle='#100d17';c.fillRect(0,0,W,111);c.fillRect(0,722,W,122);
 text(st.name+' · '+ar(level+1)+' من ٧',195,27,12,st.glow,750);
 text(level===0?(held?'وصّل الطفل للباب':'أنقذ الطفل'):(held?'وصّل '+st.who+' للباب':'أنقذ '+st.who),190,55,19,'#fff2df',800,272);
 for(let i=0;i<7;i++){rect(129+i*19,81,13,4,2);c.fillStyle=i<level?st.glow:i===level?st.glow+'88':'#4b4053';c.fill();}
 rect(muteBox[0],muteBox[1],muteBox[2],muteBox[3],22);c.fillStyle='#241c30';c.fill();c.strokeStyle='#5e4a61';c.lineWidth=1;c.stroke();
 if(Sound.muted){line([[muteBox[0]+15,muteBox[1]+15],[muteBox[0]+29,muteBox[1]+29]],'#ff9aa2',2.4);line([[muteBox[0]+29,muteBox[1]+15],[muteBox[0]+15,muteBox[1]+29]],'#ff9aa2',2.4);}
 else{c.fillStyle='#ffe2a4';c.beginPath();c.moveTo(muteBox[0]+17,muteBox[1]+18);c.lineTo(muteBox[0]+23,muteBox[1]+18);c.lineTo(muteBox[0]+29,muteBox[1]+13);c.lineTo(muteBox[0]+29,muteBox[1]+31);c.lineTo(muteBox[0]+23,muteBox[1]+26);c.lineTo(muteBox[0]+17,muteBox[1]+26);c.closePath();c.fill();}
 rect(...pauseBox,22);c.fillStyle='#241c30';c.fill();c.strokeStyle='#5e4a61';c.lineWidth=1;c.stroke();c.fillStyle='#ffe2a4';c.fillRect(pauseBox[0]+17,pauseBox[1]+14,3,15);c.fillRect(pauseBox[0]+24,pauseBox[1]+14,3,15);
 if(held){rect(45,749,300,8,4);c.fillStyle='#372a3e';c.fill();const ww=Math.max(1,300*(1-clock/st.time));rect(45,749,ww,8,4);c.fillStyle=clock>st.time*.7?'#ff7881':'#a9e9b6';c.fill();text(ar(Math.max(0,Math.ceil(st.time-clock)))+' ثانية قبل ما الطريق يقفل',195,780,15);if(level===1&&!tablet)text('اللوح اختياري. النجاة أهم',195,808,12,'#d9b9e6');if(level===0)text(clock<3.1?'الفتحة أسرع، واللفة من الجنب أأمن':clock<4.8?'الشق قرب يفتح. لف من الجنب':'الفتحة قفلت. لف من الجنب',195,808,12,'#ead5be');}
 else{text('اسحب صباعك عشان تتحرك',195,767,17,'#ffe2a4',750);text(level===0?'قرب من الطفل، هيمشي معاك':st.hint,195,799,13,'#d3c1c8');}
 if(banner>0&&mode==='play'&&!paused){const a=Math.min(1,banner/.35);c.globalAlpha=a;
  rect(52,214,286,42,21);c.fillStyle='#1a1426ee';c.fill();c.strokeStyle=st.glow+'55';c.lineWidth=1.2;c.stroke();
  text('وصّل '+st.who+' للباب قبل '+ar(st.time)+' ثانية',195,235,14,'#ffe2a4',750,266);c.globalAlpha=1;}
 if(paused){c.fillStyle='#0c0917c9';c.fillRect(0,0,W,H);rect(43,286,304,246,20);c.fillStyle='#21192d';c.fill();text('وقفة',195,348,26,'#ffe2a4',800);action(75,397,240,49,'كمل');action(75,460,240,49,'ابدأ المرحلة تاني',false);}
 else if(mode==='failed')overlay('النجدة لسه ممكنة',reason,'حاول تاني');
 else if(mode==='win'){overlay('الإنقاذ تم!',level===1?(tablet?'أنقذت الكاتب ومعاه اللوح':'أنقذت الكاتب وسيبت اللوح'):'وقت الإنقاذ: '+ar((clock).toFixed(1).replace('.', '٫'))+' ثانية',level===6?'اقفل البوابة':'العصر اللي بعده',
  ()=>{starRow(416,stars);text((newBest?'رقم جديد · ':'أفضل وقت · ')+ar((save.times[level]/10).toFixed(1).replace('.', '٫'))+' ثانية',195,444,11.5,'#b9f0c9');});}
 else if(mode==='done'){overlay('أنقذت السبعة','آخر واحد نجا، والبوابة اتقفلت','العب من جديد',
  ()=>{let total=0;for(let i=0;i<7;i++){const t=save.times[i];if(t==null)continue;const r=t/(stages[i].time*10);total+=r<.5?3:r<.72?2:1;}text('نجومك: '+ar(total)+' من ٢١',195,424,13,'#ffd782',800);});}
}
let badFrames=0;
function frame(t){const dt=dt0?Math.min(.04,(t-dt0)/1000):0;dt0=t;move(dt);draw(t/1000);
 if(dt>.03&&!paused&&tall){if(++badFrames>28){badFrames=0;if(ql>.66){ql=ql>.9?.8:.66;canvas.width=Math.round(cw*dpr*ql);canvas.height=Math.round(ch*dpr*ql);}}}
 else badFrames=Math.max(0,badFrames-1);
 requestAnimationFrame(frame);}
requestAnimationFrame(frame);
})();
