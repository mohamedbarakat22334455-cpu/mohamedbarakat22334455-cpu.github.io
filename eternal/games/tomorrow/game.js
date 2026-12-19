(()=>{'use strict';
const cv=document.getElementById('game'),c=cv.getContext('2d',{alpha:false}),W=390,H=844;
const times={egypt:['مصر','#e7b572','#553628','#251920'],babylon:['بابل','#b2c8ff','#363d67','#1c203c'],north:['الشمال','#b8edf1','#264c57','#14262e'],japan:['اليابان','#f5b8bd','#5b3e4a','#251e32'],sea:['الكاريبي','#ffd397','#355663','#132b37'],city:['مدينة الآلات','#ffd0a4','#634237','#2c222c'],future:['المستقبل','#9df1d6','#234555','#102531']};
const scenarios=[
 {name:'الباب المقفول',goal:'افتح الباب من الماضي',eras:['egypt','future'],kind:'door',ideal:1,hint:'في مصر، ذراع الباب لسه شغالة.',buttons:[[['ذراع الباب','ارفع الذراع']],[]],solve:v=>v[0][0]},
 {name:'الممر الغرقان',goal:'نشّف الممر من غير ما تعطّش البيوت',eras:['babylon','future'],kind:'water',ideal:2,hint:'افتح قناة التصريف مع قناة البيوت.',buttons:[[['قناة التصريف','افتح القناة'],['قناة البيوت','افتح قناة البيوت']],[]],solve:v=>v[0][0]&&v[0][1]},
 {name:'الجسر الناقص',goal:'خلّي الجسر يستحمل العبور',eras:['north','city','future'],kind:'bridge',ideal:2,hint:'القاعدة في الشمال، والجزء اللي فوقها في مدينة الآلات.',buttons:[[['قاعدة الجسر','ثبّت القاعدة']],[['الجسر','نزّل الجسر']],[]],req:(v,i)=>i!==1||v[0][0], solve:v=>v[0][0]&&v[1][0]},
 {name:'نور الميناء',goal:'نوّر الميناء عشان السفينة توصل',eras:['japan','sea','future'],kind:'light',ideal:2,hint:'نظّف الزجاج في اليابان، وبعدها ولّع الفنار في الكاريبي.',buttons:[[['زجاج الإشارة','نظّف الزجاج']],[['الفنار','ولّع الفنار'],['الستارة','اقفل الستارة']],[]],solve:v=>v[0][0]&&v[1][0]&&!v[1][1]},
 {name:'مفتاح الإغلاق',goal:'وصّل الطاقة وافتح غرفة البوابة',eras:['egypt','city','future'],kind:'core',ideal:3,hint:'ثبّت الحجر، شغّل المولد، ثم وصّل المفتاح.',buttons:[[['الحجر','ثبّت الحجر']],[['المولد','شغّل المولد'],['المفتاح','وصّل المفتاح']],[]],req:(v,i,j)=>i===0||v[0][0]&&(j===0||v[1][0]),solve:v=>v[0][0]&&v[1][0]&&v[1][1]}
];
const KEY='fix-tomorrow-progress-v1',A='٠١٢٣٤٥٦٧٨٩',ar=n=>String(n).replace(/\d/g,d=>A[d]);
const MUTEKEY='eternal-tomorrow-muted';
let state={next:0,best:[],stars:[],done:false};try{const a=JSON.parse(localStorage.getItem(KEY));if(a&&Array.isArray(a.best)&&a.next>=0&&a.next<scenarios.length)state=a}catch{}
if(!Array.isArray(state.stars))state.stars=[];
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
 return {wake,
  get muted(){return muted;},
  toggle(){muted=!muted;try{localStorage.setItem(MUTEKEY,muted?'1':'0');}catch{}if(master)master.gain.value=muted?0:.5;if(!muted){wake();tone(660,.09,'sine',.18);}return muted;},
  tap(){tone(600,.06,'sine',.15,700);},
  on(){tone(523,.1,'triangle',.16,784);tone(784,.12,'sine',.1,null,.06);},
  off(){tone(392,.1,'triangle',.14,262);},
  nope(){tone(180,.14,'square',.1,140);},
  whoosh(){hiss(.22,.1,600);tone(320,.16,'sine',.07,520);},
  ready(){tone(659,.14,'triangle',.13);tone(988,.18,'sine',.1,null,.1);},
  win(){[523,659,784,1046].forEach((f,i)=>tone(f,.32,'triangle',.15,null,i*.09));},
  undo(){tone(330,.08,'sine',.12,300);},
  hint(){tone(880,.09,'sine',.1);}
 };
})();
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms);}catch{}};
let sparks=[],shake=0,press=null,starN=0,lastT=0;
let level,scene,era,values,moves,undo,hint=false,mode='play',mark=0,why='',tall=true,sc=1,offX=0,offY=0,w=1,h=1,dpr=1,dirty=true,down=null;
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}}
function open(n){level=n;scene=scenarios[n];era=scene.eras.length-1;values=scene.buttons.map(b=>b.map(()=>false));moves=0;undo=[];hint=false;mode='play';mark=0;why='';sparks=[];shake=0;starN=0;dirty=true;}
open(state.next);if(state.done)mode='end';
function resize(){w=cv.clientWidth;h=cv.clientHeight;tall=w<=h;sc=Math.min(w/W,h/H);offX=(w-sc*W)/2;offY=(h-sc*H)/2;dpr=Math.min(1.5,devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);down=null;dirty=true;}resize();addEventListener('resize',resize);
function rect(x,y,w,h,r=12){c.beginPath();c.roundRect(x,y,w,h,r);}
function box(x,y,w,h,color,r=12){rect(x,y,w,h,r);c.fillStyle=color;c.fill();}
function line(points,color,w=2){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function text(s,x,y,n=15,color='#fff1e3',weight=650,max=344){c.fillStyle=color;c.font=`${weight} ${n}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.direction='rtl';c.fillText(s,x,y,max);}
function controls(){const n=scene.eras.length,bw=(340-(n-1)*8)/n;return scene.eras.map((key,i)=>({key,i,x:25+i*(bw+8),y:667,w:bw,h:57}));}
function levers(){const b=scene.buttons[era];return b.map(([label,action],i)=>({i,label,action,x:(b.length===1?95:25+i*177),y:510,w:b.length===1?200:163,h:81}));}
function inB(x,y,r){return x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;}
function burst(x,y,n,col){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,sp=.5+Math.random()*1.6;
 sparks.push({x,y,vx:Math.cos(a)*sp*95,vy:Math.sin(a)*sp*95-40,life:.5+Math.random()*.4,max:.9,r:1.5+Math.random()*2.4,col});}
 if(sparks.length>80)sparks.splice(0,sparks.length-80);}
function tap(x,y){if(!tall)return;dirty=true;why='';
 if(inB(x,y,{x:12,y:12,w:42,h:42})){Sound.toggle();Sound.tap();return;}
 if(mode==='win'||mode==='end'){
  if(inB(x,y,{x:58,y:434,w:274,h:52})){
   Sound.tap();
   if(mode==='end'){state.next=0;state.done=false;save();open(0);}
   else if(level===scenarios.length-1){mode='end';}
   else open(level+1);
  }else if(mode==='win'&&inB(x,y,{x:58,y:500,w:274,h:45})){Sound.tap();open(level);}
  return;
 }
 const tab=controls().find(r=>inB(x,y,r));
 if(tab){if(tab.i!==era){era=tab.i;mark=performance.now();Sound.whoosh();}return;}
 const b=levers().find(r=>inB(x,y,r)) || (level===0&&era===0&&inB(x,y,{x:266,y:248,w:85,h:133}) ? {i:0} : null);
 if(b){if(!values[era][b.i]&&scene.req&&!scene.req(values,era,b.i)){why='جهّز الجزء اللي قبله الأول';hint=true;Sound.nope();return;}
  undo.push(values.map(v=>v.slice()));values[era][b.i]=!values[era][b.i];moves++;mark=performance.now();
  const lv=levers().find(r=>r.i===b.i);
  if(lv)burst(lv.x+lv.w/2,lv.y+lv.h/2,10,values[era][b.i]?'#a0e6c6':'#e8b47c');
  if(values[era][b.i]){Sound.on();buzz(12);}else Sound.off();
  if(scene.solve(values)){Sound.ready();}
  return;}
 if(y>=746&&y<=801){if(x>=26&&x<=132&&undo.length){values=undo.pop();moves=Math.max(0,moves-1);mark=performance.now();Sound.undo();}else if(x>=258&&x<=364){hint=!hint;Sound.hint();}return;}
 if(era===scene.eras.length-1&&scene.solve(values)&&inB(x,y,{x:95,y:510,w:200,h:81})){
  starN=moves<=scene.ideal?3:moves<=scene.ideal+1?2:1;
  state.best[level]=Math.min(state.best[level]??Infinity,moves);
  state.stars[level]=Math.max(state.stars[level]||0,starN);
  if(level<scenarios.length-1)state.next=level+1;else state.done=true;
  save();mode='win';Sound.win();buzz(35);shake=.7;burst(195,330,26,'#b8ffdc');
  mark=performance.now();
 }
}
function loc(e){return [(e.clientX-offX)/sc,(e.clientY-offY)/sc];}
cv.addEventListener('pointerdown',e=>{if(!tall||down)return;e.preventDefault();Sound.wake();down={id:e.pointerId,p:loc(e)};press=loc(e);dirty=true;cv.setPointerCapture?.(e.pointerId);});
cv.addEventListener('pointercancel',()=>{down=null;press=null;dirty=true;});cv.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId)return;const p=loc(e),old=down.p;down=null;press=null;dirty=true;if(Math.hypot(p[0]-old[0],p[1]-old[1])<22)tap(...p);});
function button(x,y,w,h,label,style='plain',small=15){const p={plain:['#262f3d','#616b78','#f0e4db'],on:['#a0e6c6','#d0f9e6','#142b2c'],go:['#f6d18e','#ffe6b8','#2b2030'],off:['#202731','#394453','#928e98']}[style];box(x,y,w,h,p[0],14);c.strokeStyle=p[1];c.lineWidth=1.2;c.stroke();text(label,x+w/2,y+h/2,small,p[2],750,w-12);}
function arch(x,y,col){line([[x-66,y+78],[x-66,y-10]],col,8);line([[x+66,y+78],[x+66,y-10]],col,8);c.strokeStyle=col;c.lineWidth=8;c.beginPath();c.arc(x,y-10,66,Math.PI,0);c.stroke();}
function stage(t,open){const [_,ink,floor,wall]=times[scene.eras[era]],present=era===scene.eras.length-1;
 const g=c.createLinearGradient(0,145,0,500);g.addColorStop(0,wall);g.addColorStop(1,floor);c.fillStyle=g;c.fillRect(24,147,342,342);
 c.save();rect(24,147,342,342,16);c.clip();
 for(let i=0;i<9;i++){let y=164+i*40;line([[24,y],[366,y]],'#ffffff17',1);for(let j=0;j<4;j++){const x=(i%2)*30+j*100;line([[x,y],[x,y+40]],'#090b252d',2);}}
 for(let i=0;i<7;i++){const x=37+i*53;
 if(scene.eras[era]==='future')line([[x,147],[x+12,207],[x+12,244]],'#a3fff32c',2);
 else if(scene.eras[era]==='japan'){line([[x-8,169],[x+12,169],[x+12,202]],'#f6b8b637',3);}
 else if(scene.eras[era]==='sea'){line([[x,160],[x+9,176],[x+21,159]],'#ffd39729',2);}
 else {box(x,155,13,25,ink+'50',3);}}
 const color=open&&present?'#9ee9c0':ink;
 if(scene.kind==='door'||scene.kind==='core'){
   arch(195,318,color);box(137,300,116,95,present&&open?'#73c9a555':'#10131d',2);
   if(open&&present){
     box(137,300,116,11,'#6a9f88',2);
     line([[195,380],[195,323],[177,342]],'#b8ffdc',4);line([[195,323],[213,342]],'#b8ffdc',4);
   }
   else {for(let x=151;x<254;x+=23)line([[x,308],[x,394]],ink+'65',4);line([[143,353],[250,353]],ink+'88',5);}
 } else if(scene.kind==='water'){
   const dry=present&&values[0][0];
   box(75,234,240,191,dry?'#8c7651':'#3679a7',12);
   if(dry){line([[98,401],[175,337],[200,310],[282,251]],'#bfeed4',7);}
   else for(let j=0;j<7;j++){let yy=257+j*23;line([[92,yy],[120,yy-5],[174,yy],[227,yy-5],[298,yy]],'#b5ecfe62',2);}
   for(const x of [91,268]){box(x,219,30,24,'#d0b28c',2);line([[x-4,220],[x+15,205],[x+34,220]],'#e8bf9b',3);if(present)box(x+10,227,9,9,values[0][1]?'#9bf3e2':'#46354b',2);}
 } else if(scene.kind==='bridge'){
   box(24,283,342,94,'#224b6a');for(let j=0;j<4;j++)line([[30,297+j*21],[355,297+j*21]],'#7fcce955',2);
   if(values[0][0]){box(166,257,58,140,'#ccc0ac',3);}
   if(open){box(139,235,112,180,'#b8996e',4);for(let j=0;j<8;j++)line([[143,242+j*23],[247,242+j*23]],'#625440',2);}
   else {box(142,235,106,45,'#866750',5);box(142,386,106,28,'#866750',5);}
 } else {
   box(25,300,340,190,'#203b60',0);line([[25,320],[365,320]],'#87c6e060',2);
   if(open){c.beginPath();c.moveTo(194,262);c.lineTo(357,297);c.lineTo(354,383);c.closePath();c.fillStyle='#f9dc8766';c.fill();}
   box(172,274,46,130,'#c5a2ac',4);box(177,255,36,31,open?'#ffe59c':'#535565',6);line([[170,256],[195,238],[220,256]],ink,4);
   c.beginPath();c.moveTo(274,396);c.lineTo(341,396);c.lineTo(329,410);c.lineTo(284,410);c.closePath();c.fillStyle=ink;c.fill();line([[301,395],[301,361],[322,384],[303,384]],ink,2);
 }
 if(!present){
   if(scene.kind==='door'){
     line([[296,356],[296,311],[319,values[0][0]?272:334]],values[0][0]?'#9ee9c0':'#eac190',7);
     c.fillStyle=values[0][0]?'#9ee9c0':'#eac190';c.beginPath();c.arc(319,values[0][0]?272:334,7,0,2*Math.PI);c.fill();
   }
   if(scene.kind==='water'){
     if(values[0][0])line([[96,400],[67,426],[28,426]],'#b9effb',6);
     if(values[0][1])line([[267,254],[283,238],[323,238]],'#b9effb',6);
   }
   const done=values[era].filter(Boolean).length;
   text(scene.kind==='door'?(done?'الذراع اترفعت':'ذراع الباب سليمة هنا'):(done?'الحالة اتغيّرت':'غيّر حاجة هنا وشوف أثرها قدّام'),195,453,13,'#fff4db',650);
 }
 else {text(open?'الطريق بقى مفتوح':scene.kind==='water'&&values[0][0]?'الممر نشف، بس البيوت من غير ميه':'الطريق لسه مقفول',195,453,15,open?'#c5ffdf':'#ffe0b4',800);}
 c.restore();
}
function stars(y,n){for(let i=0;i<3;i++){const x=195+(i-1)*32;c.save();c.translate(x,y);c.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,r=k%2?5:11.5;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fillStyle=i<n?'#ffd782':'#2d3a41';c.fill();c.restore();}}
function dots(){for(let i=0;i<scenarios.length;i++){const x=195+(i-(scenarios.length-1)/2)*16;c.beginPath();c.arc(x,132,3.4,0,2*Math.PI);c.fillStyle=i<level?'#8fd9bb':i===level?'#e8d29a':'#3c4b52';c.fill();}}
function draw(t){
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#0c1720';c.fillRect(0,0,w,h);
 if(!tall){text('صلّح بكرة',w/2,h/2-30,24,'#b8f4d5',800);text('خلي الموبايل بالطول عشان تكمل',w/2,h/2+12,19);return;}
 c.translate(offX,offY);c.scale(sc,sc);
 if(shake>0){const k=shake*shake*6;c.translate((Math.random()-.5)*k,(Math.random()-.5)*k);}
 const [label,ink]=times[scene.eras[era]],present=era===scene.eras.length-1,isOpen=scene.solve(values),blink=mark&&t-mark<430;
 text('صلّح بكرة',195,32,15,'#a8d9d3',750);
 text(scene.goal,195,74,23,'#fff2dd',800,345);
 text('لغز '+ar(level+1)+' من '+ar(scenarios.length)+'  ·  '+scene.name,195,108,13,'#c5cdc9',690);
 dots();
 box(12,12,42,42,'#16222b',21);c.strokeStyle='#3d5a56';c.lineWidth=1;c.stroke();
 if(Sound.muted){line([[23,23],[43,43]],'#ff9aa2',2.4);line([[43,23],[23,43]],'#ff9aa2',2.4);}
 else{c.fillStyle='#9fe3cd';c.beginPath();c.moveTo(24,30);c.lineTo(30,30);c.lineTo(36,24);c.lineTo(36,42);c.lineTo(30,36);c.lineTo(24,36);c.closePath();c.fill();}
 stage(t,isOpen);
 if(blink){c.globalAlpha=(1-(t-mark)/430)*.22;box(24,147,342,342,ink,16);c.globalAlpha=1;}
 for(const sp of sparks){c.globalAlpha=Math.max(0,sp.life/sp.max);c.fillStyle=sp.col;c.beginPath();c.arc(sp.x,sp.y,sp.r,0,2*Math.PI);c.fill();}
 c.globalAlpha=1;
 if(present){
  const pr=press&&inB(...press,{x:95,y:510,w:200,h:81});
  if(pr){box(97,512,196,77,'#ffffff12',12);}
  button(95,510,200,81,isOpen?(level===scenarios.length-1?'اقفل البوابة':'اعبر'):'مقفول',isOpen?'go':'off',18);
  text(isOpen?'اضغط عشان تعدّي':level===0?'اضغط «زمان» عشان تلاقي ذراع الباب':'غيّر حاجة في الماضي وارجع هنا',195,626,14,isOpen?'#b8f4d5':'#e7cdab',700);
 } else {
  for(const l of levers()){const on=values[era][l.i];
   if(press&&inB(...press,l))box(l.x+2,l.y+2,l.w-4,l.h-4,'#ffffff14',12);
   button(l.x,l.y,l.w,l.h,on?l.label+' ✓':l.action,on?'on':'go',16);}
  text(why||(level===0?(values[0][0]?'الذراع اترفعت. ارجع لـ«دلوقتي»':'المس الذراع، وبعدين ارجع لـ«دلوقتي»'):'المكان ده في عصر '+label),195,626,13,'#e7cdab',690);
 }
 for(const b of controls()){const title=level===0?(b.i===0?'زمان':'دلوقتي'):times[b.key][0];const style=era===b.i?'on':level===0&&((!values[0][0]&&b.i===0)||(values[0][0]&&b.i===1))?'go':'plain';
  if(press&&inB(...press,b)&&era!==b.i)box(b.x+2,b.y+2,b.w-4,b.h-4,'#ffffff14',12);
  button(b.x,b.y,b.w,b.h,title,style,16);}
 button(26,746,106,55,'تراجع',undo.length?'plain':'off',14);
 text('الحركات: '+ar(moves),195,773,13,'#c5cdc9');button(258,746,106,55,hint?'إخفاء':'تلميح',hint?'on':'plain',14);
 if(hint){box(31,593,328,61,'#18252e',14);c.strokeStyle='#6a786e';c.stroke();text(why||scene.hint,195,623,13,'#ffdfab',750,305);}
 if(mode!=='play'){
  c.fillStyle='#070b16ca';c.fillRect(0,0,W,H);const ch=mode==='end'?224:290;box(35,282,320,ch,'#182833',22);c.strokeStyle='#597b72';c.lineWidth=1.5;c.stroke();
  text(mode==='end'?'قفلت البوابة!':'الطريق اتفتح!',195,326,26,'#b8f4d5',850);
  text(mode==='end'?'الماضي اتصلّح، والمستقبل بقى آمن.':'الحركات: '+ar(moves)+'  ·  أقل عدد: '+ar(scene.ideal),195,366,14,'#e5dace');
  if(mode==='end'){let total=0;for(let i=0;i<scenarios.length;i++)total+=state.stars[i]||0;text('نجومك: '+ar(total)+' من '+ar(scenarios.length*3),195,404,14,'#ffd782',800);}
  else stars(404,starN);
  button(58,434,274,52,mode==='end'?'العب من جديد':level===scenarios.length-1?'النهاية':'اللغز اللي بعده','go',17);
  if(mode==='win')button(58,500,274,45,'جرّب اللغز تاني','plain',15);
 }
}
function tick(t){const dt=lastT?Math.min(.05,(t-lastT)/1000):0;lastT=t;
 shake=Math.max(0,shake-dt*2);
 for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.life-=dt;if(s.life<=0){sparks.splice(i,1);continue;}s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=180*dt;s.vx*=.98;}
 const animating=(mark&&t-mark<900)||sparks.length>0||shake>0;
 if(dirty||animating){draw(t);dirty=false;}
 requestAnimationFrame(tick);}
requestAnimationFrame(tick);
})();
