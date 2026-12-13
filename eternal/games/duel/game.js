(()=>{'use strict';
const cv=document.getElementById('game'),c=cv.getContext('2d',{alpha:false}),W=390,H=844, lanes=[91,195,299];
const bosses=[
 ['الفرعون','مصر','#eac082','رمل',3],['الكاتب','بابل','#91bbfb','ألواح',3],['الفايكنج','الشمال','#9ddbd8','فأس',4],['الساموراي','اليابان','#f2a39f','سيف',4],['القرصان','الكاريبي','#ffd28f','مدفع',4],['صانع الساعات','مدينة الآلات','#eaa273','تروس',4],['الجندي','المستقبل','#9bebc6','ليزر',5]
];
const ar=x=>String(x).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const key='echo-duel-score-v1';let record=0;try{record=Math.min(7,Number(localStorage.getItem(key))||0);}catch{}
let w,h,dpr,fit,ox,oy,portrait,press,last=0,r=0;let i,hp,max,hearts,st,t,lane,aim,marked,cycle,shield,reach,clean,tutorial,part,flash,impact,why,hitThis;
function heroReset(){i=0;hearts=3;shield=0;reach=0;clean=true;tutorial=0;begin();}
function begin(){max=hp=bosses[i][4];lane=1;aim=1;cycle=0;part=0;flash=impact=0;st='warn';t=0;why='';choose();}
function choose(){aim=lane;part=0;hitThis=false;
 if(i===1)marked=[(aim+1)%3];
 else if(i===4||i===6)marked=[aim,(aim+1+(cycle%2))%3];
 else if(i===5)marked=cycle%2?[0,2]:[1];
 else marked=[aim];
}
function more(){cycle++;choose();t=0;st='warn';}
function time(){return Math.max(.52,(i===3?.96:1.15)-i*.048);}
function dodge(to){if(st==='choice'||st==='end'||st==='lost'||st==='pause')return;lane=Math.max(0,Math.min(2,to));if(i===0&&tutorial===0&&!marked.includes(lane)){tutorial=1;t=time()-.22;}}
function harm(){if(!marked.includes(lane))return false;impact=.3;if(shield){shield--;why='الدرع صد الضربة';return true;}hearts--;clean=false;why='الضربة أصابتك';if(!hearts)st='lost';return true;}
function strike(){if(st!=='open')return;hp--;flash=.30;if(i===0)tutorial=2;if(hp===0){record=Math.max(record,i+1);try{localStorage.setItem(key,record);}catch{}st=i===6?'end':'choice';t=0;}else{st='recover';t=0;why='ضربة ناجحة';}}
function update(dt){if(!portrait||!['warn','attack','open','recover'].includes(st))return;flash=Math.max(0,flash-dt);impact=Math.max(0,impact-dt);if(i===0&&tutorial===0||i===0&&tutorial===1&&st==='open')return;t+=dt;
 if(st==='warn'&&t>=time()){st='attack';t=0;const got=harm();hitThis=hitThis||got;if(st!=='lost'&&!got)why='تفاديت الضربة';}
 else if(st==='attack'&&t>.24){if((i===2||i===6)&&part===0){part=1;marked=i===2?[lane]:[lane,(lane+1)%3];st='warn';t=.32;return;} st=hitThis?'recover':'open';t=0;}
 else if(st==='open'&&t>(1.0+reach*.19)){more();why='';}
 else if(st==='recover'&&t>.45){more();why='';}
}
heroReset();
function resize(){w=cv.clientWidth;h=cv.clientHeight;portrait=w<=h;fit=Math.min(w/W,h/H);ox=(w-W*fit)/2;oy=(h-H*fit)/2;dpr=Math.min(1.5,devicePixelRatio||1);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);press=null;}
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
 if(x>=333&&x<=377&&y>=13&&y<=57){before=st;st='pause';return;}
 if(y>=731&&y<=801&&x>=38&&x<=352){strike();return;}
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
function arena(){const ink=bosses[i][2];backdrop();c.drawImage(bg,0,0);
 text('اهزم نسختك',195,29,17,'#f5d79d',800);
 text(bosses[i][0]+' · '+bosses[i][1],195,68,25,'#fff0de',800,296);
 text('المبارزة '+ar(i+1)+' من ٧',195,104,13,ink,750);
 for(let j=0;j<7;j++)box(132+j*19,128,12,4,2,j<=i?ink:'#554460');
 box(333,13,44,44,22,'#36283f');box(349,28,3,14,1,'#f5d79d');box(357,28,3,14,1,'#f5d79d');
 person(195,247,true,1.25);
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
 chip(39,730,312,61,j?'اضرب':'اضرب لما الزر ينور',j);
 if(j&&!(i===0&&tutorial===1)){box(51,781,Math.max(0,288*(1-t/(1+reach*.19))),4,2,'#8c6543');}
 for(let k=0;k<3;k++)box(36+k*18,810,12,8,3,k<hearts?'#ff9b9e':'#503b52');
 text(why||'اسحب يمين أو شمال للتفادي',206,815,12,'#dfcbda',680,210);
 if(shield)text('درع '+ar(shield),352,815,11,'#b4f4de',720,65);
}
function card(title,sub){box(0,0,W,H,0,'#0a0915c9');box(32,296,326,283,20,'#271d33');text(title,195,352,24,'#ffe4ad',850,304);text(sub,195,390,14,'#e3d4e0',650,300);}
function draw(){c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#171321';c.fillRect(0,0,w,h);if(!portrait){text('خلي الموبايل بالطول عشان تكمل',w/2,h/2,18);return;}c.translate(ox,oy);c.scale(fit,fit);arena();
 if(st==='choice'){card('كسبت المبارزة!', 'اختار قوة تكمل بيها الجولة');chip(38,424,149,93,'فرصة أطول');chip(203,424,149,93,'درع');text('وقت أكتر عشان تضرب',111,535,11,'#e3d4e0',650,142);text('يصد ضربة واحدة',278,535,11,'#e3d4e0',650,140);}
 if(st==='end'||st==='lost'){card(st==='end'?'هزمت نسخك السبعة!':'الجولة خلصت',st==='end'?'البوابة اتقفلت'+(clean?' من غير ما تتصاب':''):'أفضل نتيجة: '+ar(record)+' من ٧');chip(64,475,262,65,'العب من جديد');}
 if(st==='pause'){card('وقفة','المبارزة هتكمل من مكانها');chip(64,407,262,60,'كمل');chip(64,484,262,60,'ابدأ جولة جديدة',false);}
}
let slow=0;
function frame(ms){const dt=last?Math.min(.045,(ms-last)/1000):0;last=ms;update(dt);draw();if(dt>.03&&portrait){if(++slow>50&&dpr>1){dpr=1;cv.width=w;cv.height=h;}}else slow=Math.max(0,slow-1);requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
