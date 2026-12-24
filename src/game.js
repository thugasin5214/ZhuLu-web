'use strict';
(()=>{
const TS=40,MW=60,MH=38,WW=MW*TS,WH=MH*TS,PI=Math.PI,TAU=PI*2;
const PLAIN=0,HILL=1,FOREST=2,RIVER=3,FORD=4,ROAD=5,WALL=6,GATE=7,CAMP=8,BURNT=9,MARSH=10,CLIFF=11,RUBBLE=12;
const TNAME_ZH=['平地','山丘','林地','河流','浅滩','道路','城垣','垒门','营垒','焦土','沮泽','绝壁','残垣'];
const TNAME_EN=['Plain','Hill','Forest','River','Ford','Road','Wall','Gate','Camp','Scorched','Marsh','Cliff','Breach'];
const TNOTE_EN=['Open ground; favors cavalry charges','Higher ground: stronger in melee, longer bow range; steep slopes injure horses','Hold here to lie in ambush; slows and wears cavalry; burns','','Troops wading take double casualties','Fast marching','','','Defenders behind ramparts shrug off missiles','Burnt out','Mud: very slow, horses bog down, heaviest attrition','','Collapsed wall; troops can storm through'];
const TNAME=TNAME_ZH.slice();
const TNOTE_ZH=['无险可守，利骑兵驰突','地势越高，攻守越利，弩矢越远；陡处战马易伤','镇守可设伏；骑兵难行且折损，畏火攻','','半渡受击，伤亡倍增','行军迅捷','','','守军依垒，矢石难伤','草木已尽','泥淖难行，战马陷足，折损最重','','城垣崩缺，可由此突入'];const TNOTE=TNOTE_ZH.slice();
const SPD=new Array(13).fill(0);   // 地形速度，由 RU.terrainSpeed 填入
const GN_ZH={ram:'冲车',ladder:'云梯',cata:'发石车'},GN_EN={ram:'battering ram',ladder:'scaling ladders',cata:'trebuchet'},GN=Object.assign({},GN_ZH),GT={ram:12,ladder:9,cata:18},GS={ram:.75,ladder:.9,cata:.6};
const HN='子丑寅卯辰巳午未申酉戌亥',HNP=['Zi','Chou','Yin','Mao','Chen','Si','Wu','Wei','Shen','You','Xu','Hai'],GAN_ZH='甲乙丙丁戊己庚辛壬癸';let GAN=GAN_ZH;
const INK='#1d1b19',QING='#2f4d66',ZHU='#b3261e',ZHE='#8f6a3f',PAPER='#e6dfcc';
const BRUSH_ZH='"Ma Shan Zheng","STKaiti","KaiTi","Kaiti SC",serif';let BRUSH=BRUSH_ZH;
const UT={
 ji:{name:'戟兵',ch:'戟'},dun:{name:'盾兵',ch:'盾'},nu:{name:'弩手',ch:'弩'},qi:{name:'骑兵',ch:'骑'},liang:{name:'粮队',ch:'粮'}};   // 数值见 src/rules.json
const CT={};
const FM={
 fang:{name:'方阵'},feng:{name:'锋矢阵'},yuan:{name:'圆阵',noflank:true},yan:{name:'雁行阵'}};
const UT_EN={ji:'Halberdiers',dun:'Shieldmen',nu:'Crossbowmen',qi:'Cavalry',liang:'Supply Train'},UT_ZH={};for(const k in UT)UT_ZH[k]=UT[k].name;
const FM_EN={fang:'Square',feng:'Arrowhead',yuan:'Circle',yan:'Wild Goose'},FM_ZH={};for(const k in FM)FM_ZH[k]=FM[k].name;
const FMC={};
/* 规则参数：默认值在 src/rules.json，构建时嵌入。setRules(覆盖) 先恢复默认、再合并覆盖值（调参器用）。 */
const RULES0=/*__RULES__*/null;let RU=null;
const TSK=['plain','hill','forest','','ford','road','wall','gate','camp','burnt','marsh','','rubble'];
function setRules(o){
 if(!RULES0)throw new Error('RULES0 未嵌入：请用 build.py 构建，或在测试里替换 /*__RULES__*/');
 const merge=(a,b)=>{for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==='object')merge(a[k],b[k]);else a[k]=b[k];}return a;};
 RU=merge(JSON.parse(JSON.stringify(RULES0)),o||{});
 for(const k in RU.units)if(UT[k])Object.assign(UT[k],RU.units[k]);
 for(const k in RU.counters)CT[k]=Object.assign({},RU.counters[k]);
 for(const k in RU.formations)if(FM[k])Object.assign(FM[k],RU.formations[k]);
 for(const k in RU.formationCounters)FMC[k]=Object.assign({},RU.formationCounters[k]);
 TSK.forEach((k,i)=>{SPD[i]=k?RU.terrainSpeed[k]:0;});
 return RU;}
setRules();
const QUOTES={
 flank:['出其不意，攻其无备','计篇','Attack where he is unprepared; appear where you are not expected.'],high:['凡军好高而恶下','行军篇','An army prefers high ground and dislikes the low.'],ford:['令半济而击之，利','行军篇','Let half the enemy cross the river, then strike.'],
 rest:['以近待远，以佚待劳','军争篇','Close to the field, await the distant foe; rested, await the weary.'],ai:['隘形者，我先居之，必盈之以待敌','地形篇','In a narrow pass, occupy it first, hold it in strength, and await the enemy.'],siege:['攻城之法，为不得已','谋攻篇','Attacking walled cities is the last resort.'],shi:['如转圆石于千仞之山者，势也','势篇','Like round stones rolled down a mountain a thousand fathoms high: that is momentum.'],marsh:['绝斥泽，惟亟去无留','行军篇','Cross salt marshes quickly; do not linger.'],terrain:['夫地形者，兵之助也','地形篇','The lie of the land is the soldier\'s best ally.'],fire:['发火有时，起火有日','火攻篇','There is a season for fire, and days for kindling it.'],wind:['火发上风，无攻下风','火攻篇','Set fire from upwind; never attack from downwind.'],
 ambush:['兵者，诡道也','计篇','All warfare is based on deception.'],death:['围师必阙，穷寇勿迫','军争篇','Leave a surrounded army a way out; do not press a desperate foe.'],rout:['三军可夺气，将军可夺心','军争篇','An army can be robbed of its spirit, a general of his resolve.'],
 supply:['军无辎重则亡，无粮食则亡','军争篇','An army without baggage train or provisions is lost.'],speed:['兵之情主速，乘人之不及','九地篇','Speed is the essence of war: strike where the enemy is unready.'],
 dig:['先为不可胜，以待敌之可胜','形篇','First make yourself invincible, then wait for the enemy to become vulnerable.'],night:['夜战多火鼓，昼战多旌旗','军争篇','Fight at night with many fires and drums; by day with many banners.'],
 mass:['我专为一，敌分为十','虚实篇','We concentrate into one; the enemy divides into ten.'],rain:['上雨，水沫至，欲涉者，待其定也','行军篇','When rain upstream sends foam downriver, wait until it settles before fording.'],
 fog:['难知如阴，动如雷震','军争篇','Be as unknowable as darkness; move like thunder.'],qi:['凡战者，以正合，以奇胜','势篇','Engage with the orthodox; win with the unexpected.'],march:['其疾如风，其徐如林','军争篇','Swift as the wind, steady as the forest.']};

const $=id=>document.getElementById(id);
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const angDiff=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d;};
const turn=(a,b,mx)=>{const d=angDiff(a,b);return Math.abs(d)<=mx?b:a+Math.sign(d)*mx;};
const tileIdx=(x,y)=>cl(y/TS|0,0,MH-1)*MW+cl(x/TS|0,0,MW-1);
const cen=i=>({x:(i%MW+.5)*TS,y:((i/MW|0)+.5)*TS});
/* ---------- 语言：zh / en。孙子语录、士卒呼喝、旗上字、地图题字始终用中文 ---------- */
let LANG='zh';
try{LANG=localStorage.getItem('changping-lang')||(typeof navigator!=='undefined'&&!/^zh/i.test(navigator.language||'zh')?'en':'zh');}catch(e){}
if(typeof window!=='undefined'&&window.__TEST)LANG=window.__LANG||'zh';
const EN=()=>LANG==='en';
const tr=(zh,en)=>LANG==='en'&&en!=null?en:zh;
function rng32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

let G=null;
/* ---------- 难度 ---------- */
const PRESET=[{force:75,might:85,wit:1,pace:80},{force:100,might:100,wit:2,pace:100},{force:125,might:110,wit:3,pace:115}];
const WIT_ZH=['守拙','常法','善谋'],WIT_EN=['Plodding','Orthodox','Cunning'];let WIT=WIT_ZH;
const D={force:100,might:100,wit:2,pace:100,vol:70,snd:true,gfx:3};
try{Object.assign(D,JSON.parse(localStorage.getItem('changping-set')||'{}'));}catch(e){}
const saveD=()=>{try{localStorage.setItem('changping-set',JSON.stringify(D));}catch(e){}};
const paceName=v=>v<=85?tr('宽裕','ample'):v>=115?tr('紧迫','tight'):tr('如常','normal');
const diffLine=()=>tr('敌军兵力 '+D.force+'%，战力 '+D.might+'%，敌将'+WIT[D.wit-1]+'，粮草时限'+paceName(D.pace),'enemy strength '+D.force+'%, might '+D.might+'%, enemy general '+WIT[D.wit-1]+', supply time '+paceName(D.pace));
/* ---------- 音效（全部即时合成，无外部文件） ---------- */
const SND={ctx:null,master:null,buf:null,last:{},rain:null};
const GAP={hail:220,hoof:300,clash:120,arrow:260,thud:380,gong:2500,horn:2600,pluck:280,tick:40,move:120,fire:600,drum:160,crash:500,fall:700};
function audio(){
 if(!D.snd)return null;
 if(!SND.ctx){try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;const a=SND.ctx=new A();SND.master=a.createGain();SND.master.gain.value=D.vol/100;SND.master.connect(a.destination);
  const b=a.createBuffer(1,a.sampleRate*2|0,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;SND.buf=b;}catch(e){return null;}}
 if(SND.ctx.state==='suspended')SND.ctx.resume();return SND.ctx;}
function tone(f0,f1,dur,type,vol,delay){const a=audio();if(!a)return;const t=a.currentTime+(delay||0),o=a.createOscillator(),g=a.createGain();o.type=type;
 o.frequency.setValueAtTime(f0,t);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0006,t+dur);o.connect(g);g.connect(SND.master);o.start(t);o.stop(t+dur+.03);}
function hiss(dur,ft,f0,f1,q,vol,delay){const a=audio();if(!a)return;const t=a.currentTime+(delay||0),n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
 n.buffer=SND.buf;f.type=ft;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0006,t+dur);n.connect(f);f.connect(g);g.connect(SND.master);n.start(t,Math.random());n.stop(t+dur+.03);}
const drum=(v,dl)=>{tone(120,44,.45,'sine',.9*v,dl);hiss(.1,'lowpass',500,120,1,.45*v,dl);};
const PENTA=[146.8,174.6,196,220,261.6,293.7,349.2,392,440];
const SCALES={yu:PENTA,gong:[130.8,146.8,164.8,196,220,261.6,293.7,329.6,392],shang:[146.8,164.8,196,220,261.6,293.7,329.6,392,440],jue:[164.8,196,220,261.6,293.7,329.6,392,440,523.3],zhi:[196,220,261.6,293.7,329.6,392,440,523.3,587.3]};
const MUS={scale:PENTA,gap:[1.6,4.8],vol:.3,drum:.28};
function setMusic(m){m=m||{};const sc=Array.isArray(m.scale)?m.scale.map(Number).filter(f=>f>40&&f<4000):SCALES[m.scale];MUS.scale=sc&&sc.length>=3?sc:PENTA;
 const g=Array.isArray(m.gap)&&m.gap[1]>=m.gap[0]&&m.gap[0]>=.2?m.gap:[1.6,4.8];MUS.gap=[g[0],g[1]];MUS.vol=cl(typeof m.vol==='number'?m.vol:.3,0,1);MUS.drum=cl(typeof m.drum==='number'?m.drum:.28,0,1);}
function playOps(ops,v){for(const o of ops){if(!Array.isArray(o))continue;const p=o.slice(1);if(o[0]==='tone')tone(p[0]||220,p[1]||p[0]||220,cl(p[2]||.3,.02,6),p[3]||'sine',cl((p[4]||.2)*v,0,1),p[5]||0);
 else if(o[0]==='hiss')hiss(cl(p[0]||.3,.02,6),p[1]||'bandpass',p[2]||1000,p[3]||p[2]||1000,p[4]||1,cl((p[5]||.2)*v,0,1),p[6]||0);else if(o[0]==='drum')drum(cl((p[0]||1)*v,0,2),p[1]||0);else if(o[0]==='pluck')pluck(p[0]|0,cl((p[1]||1)*v,0,2),p[2]||0);}}
const pluck=(i,v,dl)=>{const f=MUS.scale[cl(i,0,MUS.scale.length-1)];tone(f,f*.997,1.7,'triangle',.24*v,dl);tone(f*2,f*2,.5,'sine',.07*v,dl);tone(f*3,f*3,.18,'sine',.03*v,dl);};
function sfx(name,x,y){
 if(ACT!==ME)return;
 if(NET.role==='host'&&!CMDCTX){const ri=RELAY.indexOf(name);if(ri>=0){const nw=Date.now();if(nw-(NET.sfxT[name]||0)>(GAP[name]||200)){NET.sfxT[name]=nw;fx([1,ri,x===undefined?null:Math.round(x),y===undefined?null:Math.round(y)]);}}}
 if(!D.snd)return;const now=typeof performance!=='undefined'?performance.now():0;if(now-(SND.last[name]||-1e9)<(GAP[name]||0))return;SND.last[name]=now;
 let v=1;if(x!==undefined&&G){const sx=(x-cam.x)*cam.z,sy=(y-cam.y)*K*cam.z;if(sx<-90||sy<-90||sx>W+90||sy>H+90)v=.2;}
 const cu=G&&G.M&&G.M.data&&G.M.data.sfx&&G.M.data.sfx[name];if(Array.isArray(cu)){playOps(cu,v);return;}
 const r=Math.random();
 switch(name){
  case'clash':hiss(.08,'bandpass',2400+r*2200,1700,3,.26*v);tone(1400+r*1700,900+r*400,.13,'triangle',.06*v);break;
  case'arrow':hiss(.34,'bandpass',800,3400,5,.2*v);break;
  case'thud':tone(95,48,.2,'sine',.55*v);hiss(.07,'lowpass',800,200,1,.3*v);break;
  case'crash':hiss(.8,'lowpass',2200,140,1,.7*v);tone(72,34,.65,'sine',.7*v);break;
  case'fall':drum(.7*v);tone(60,38,.7,'sine',.4*v,.05);break;
  case'fire':hiss(.55,'bandpass',420,1700,1,.24*v);break;
  case'gong':tone(196,191,2.4,'sine',.3);tone(294,288,1.9,'sine',.17);tone(417,406,1.4,'sine',.1);tone(588,570,.8,'sine',.05);hiss(.22,'bandpass',1000,500,2,.14);break;
  case'horn':tone(147,151,1.05,'sawtooth',.075);tone(220.5,226,1.05,'sawtooth',.035);tone(73.5,75,1.05,'sine',.12);break;
  case'pluck':pluck(3+(r*5|0),1);break;
  case'qin':pluck(2,1);pluck(5,.9,.28);pluck(7,.8,.6);break;
  case'hail':for(let j=0;j<4;j++)tone(150+r*30+j*17,112+j*9,.3,'sawtooth',.045,j*.035);hiss(.3,'bandpass',760,480,1.6,.2);hiss(.3,'bandpass',1500,1000,3,.07,.02);hiss(.05,'bandpass',3200,2200,3,.1,.16);hiss(.05,'bandpass',2800,2000,3,.08,.24);break;
  case'hoof':for(let j=0;j<4;j++){tone(170,90,.07,'sine',.22,.1+j*.085+(j%2)*.02);hiss(.03,'lowpass',1200,500,1,.1,.1+j*.085);}tone(820,1320,.14,'sawtooth',.018,.05);tone(1320,620,.34,'sawtooth',.018,.19);break;
  case'tick':tone(880,620,.05,'square',.05);break;
  case'move':tone(190,110,.12,'sine',.32);hiss(.04,'lowpass',900,300,1,.16);break;
  case'drum':drum(v);break;
  case'drums':drum(1);drum(1,.32);drum(1,.64);drum(1,.84);drum(1.1,1.04);break;
  case'win':drum(1);drum(1,.25);drum(1.1,.5);[2,4,5,7,8].forEach((n,i)=>pluck(n,1,.8+i*.22));break;
  case'lose':tone(196,188,3,'sine',.3);tone(277,262,2.4,'sine',.16);hiss(.3,'bandpass',900,400,2,.14);drum(.8,.9);drum(.6,1.7);break;
 }}
function ambient(){const a=SND.ctx;if(!a)return;const want=D.snd&&G&&!G.paused&&!G.over&&G.weather==='rain';
 if(want&&!SND.rain){try{const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();n.buffer=SND.buf;n.loop=true;f.type='highpass';f.frequency.value=2600;g.gain.value=.05;n.connect(f);f.connect(g);g.connect(SND.master);n.start();SND.rain=n;}catch(e){}}
 else if(!want&&SND.rain){try{SND.rain.stop();}catch(e){}SND.rain=null;}}
let musT=2,musI=3,beatT=0;
function music(el){if(!D.snd||!SND.ctx||!G||G.paused||G.over)return;
 musT-=el;if(musT<=0){musI=cl(musI+((Math.random()*5|0)-2),0,8);pluck(musI,MUS.vol);if(Math.random()<.35)pluck(cl(musI+2,0,8),MUS.vol*.73,.3);musT=MUS.gap[0]+Math.random()*(MUS.gap[1]-MUS.gap[0]);}
 if(G.heat>0){G.heat-=el;beatT-=el;if(beatT<=0){beatT=G.heat>1.5?.55:.9;if(MUS.drum>0)drum(MUS.drum);}}}
const cam={x:0,y:0,z:1};
let W=800,H=600,dpr=1;
const tAtU=u=>G.map[tileIdx(u.x,u.y)];
// 地势：平地 0；山丘由外向内 1~3；己方城头 2；箭楼每层再加 1
function elevAt(i,side){let e=G.elev[i];if(G.ramp[i]&&G.own[i]!==side)e=0;const tw=G.tower[i];if(tw)e=Math.max(e,1)+tw;return e;}
const elevOf=u=>elevAt(tileIdx(u.x,u.y),u.side);
// 隘口：两侧被绝壁、城垣、河水夹住，横向或纵向只容一二格通行
function computeGap(){const blk=(x,y)=>{if(x<0||y<0||x>=MW||y>=MH)return false;const t=G.map[y*MW+x];return t===WALL||t===RIVER||t===CLIFF;};
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const i=y*MW+x;G.gap[i]=0;if(blk(x,y))continue;let w=9;
  for(const[ax,ay]of[[1,0],[0,1]]){let n=1;for(let k=1;k<5&&!blk(x+ax*k,y+ay*k);k++)n++;for(let k=1;k<5&&!blk(x-ax*k,y-ay*k);k++)n++;if(n<w)w=n;}
  if(w<=2)G.gap[i]=w;}}
const frontage=g=>RU.terrain.frontageBase+RU.terrain.frontagePer*g;
function computeElev(){const m=G.map,e=G.elev;const hill=(x,y)=>x<0||y<0||x>=MW||y>=MH||m[y*MW+x]===HILL||m[y*MW+x]===CLIFF;
 for(let i=0;i<MW*MH;i++)e[i]=m[i]===HILL?1:m[i]===WALL?2:0;
 for(let lv=2;lv<=3;lv++){const up=[];for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const i=y*MW+x;if(e[i]!==lv-1)continue;let ok=true;
   for(let d=0;d<4;d++){const nx=x+DX[d],ny=y+DY[d];if(!hill(nx,ny)||(nx>=0&&ny>=0&&nx<MW&&ny<MH&&e[ny*MW+nx]<lv-1)){ok=false;break;}}if(ok)up.push(i);}
  for(const i of up)e[i]=lv;}
 for(let y=1;y<MH-1;y++)for(let x=1;x<MW-1;x++){const i=y*MW+x;if(m[i]!==CAMP||!G.own[i])continue;for(let d=0;d<8;d++){const t=m[(y+DY[d])*MW+x+DX[d]];if(t===WALL||t===GATE){e[i]=2;G.ramp[i]=1;break;}}}}
const hourOf=()=>(G.hour0+G.t/G.hourLen)%12;
function dark(){const h=hourOf();if(h>=10||h<3)return 1;if(h>=9)return h-9;if(h<4)return 4-h;return 0;}

/* ---------- 地图构筑 ---------- */
function build(g){
 const m=g.map,R=g.rnd;
 const set=(x,y,t)=>{m[y*MW+x]=t;};
 function poly(pts,rad,fn){for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*3);
  for(let s=0;s<=n;s++){const px=a[0]+(b[0]-a[0])*s/n,py=a[1]+(b[1]-a[1])*s/n;
   for(let y=Math.floor(py-rad);y<=Math.ceil(py+rad);y++)for(let x=Math.floor(px-rad);x<=Math.ceil(px+rad);x++){
    if(x<0||y<0||x>=MW||y>=MH)continue;if(Math.hypot(x-px,y-py)<=rad)fn(x,y);}}}}
 return{
  river(p){g.riverLines.push(p);poly(p,1.15,(x,y)=>set(x,y,RIVER));},
  road(p){g.roadLines.push(p);poly(p,1.05,(x,y)=>{if(m[y*MW+x]===RIVER)set(x,y,FORD);});
   poly(p,.72,(x,y)=>{const t=m[y*MW+x];if(t!==FORD&&t!==RIVER)set(x,y,ROAD);});},
  blob(cx,cy,r,t){for(let y=Math.floor(cy-r-1);y<=cy+r+1;y++)for(let x=Math.floor(cx-r-1);x<=cx+r+1;x++){
   if(x<0||y<0||x>=MW||y>=MH)continue;if(Math.hypot(x-cx,y-cy)<r*(.72+.4*R())&&m[y*MW+x]===PLAIN)set(x,y,t);}},
  fort(x0,y0,x1,y1,side,gates){g.fortList.push({x0,y0,x1,y1,side,gates});for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const e=x===x0||x===x1||y===y0||y===y1;set(x,y,e?WALL:CAMP);g.own[y*MW+x]=side;}
   for(const[gx,gy,hp]of gates){const i=gy*MW+gx;set(gx,gy,GATE);const o={i,tx:gx,ty:gy,x:(gx+.5)*TS,y:(gy+.5)*TS,hp,max:hp,side};g.gates.push(o);g.gateIdx[i]=o;
    const ix=gx===x0?1:gx===x1?-1:0,iy=gy===y0?1:gy===y1?-1:0;for(const k of[-1,1]){const tx=gx+ix+(ix?0:k),ty=gy+iy+(iy?0:k);if(tx>x0&&tx<x1&&ty>y0&&ty<y1)g.tower[ty*MW+tx]=1;}}},
  cliff(p,rad){poly(p,rad||1,(x,y)=>{const t=m[y*MW+x];if(t===PLAIN||t===HILL||t===FOREST||t===MARSH)set(x,y,CLIFF);});},
  camp(x0,y0,x1,y1,side){g.campList.push({x0,y0,x1,y1,side});for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(m[y*MW+x]===PLAIN||m[y*MW+x]===ROAD){if(m[y*MW+x]===PLAIN)set(x,y,CAMP);g.own[y*MW+x]=side;}}}
 };
}

/* ---------- 寻路 ---------- */
const gS=new Float32Array(MW*MH),came=new Int32Array(MW*MH),closed=new Uint8Array(MW*MH);
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
const pass=(i,u)=>{const t=G.map[i];if(t===RIVER||t===CLIFF)return false;if(t===WALL)return !!(u&&u.gear==='ladder');return true;};
function spdF(t,type){const cs=RU.cavSpeed;let s=SPD[t];if(type==='qi'){if(t===HILL)s=cs.hill;else if(t===FOREST)s=cs.forest;else if(t===MARSH)s=cs.marsh;}
 if(G.weather==='rain'&&(t===PLAIN||t===BURNT))s*=type==='qi'?RU.weather.rainPlainCav:RU.weather.rainPlainInf;return s;}
function nearPass(tx,ty){for(let r=1;r<8;r++)for(let y=ty-r;y<=ty+r;y++)for(let x=tx-r;x<=tx+r;x++){if(x<0||y<0||x>=MW||y>=MH)continue;if(Math.max(Math.abs(x-tx),Math.abs(y-ty))!==r)continue;if(pass(y*MW+x))return y*MW+x;}return -1;}
function los(x0,y0,x1,y1){const d=Math.hypot(x1-x0,y1-y0),n=Math.ceil(d/13);for(let s=0;s<=n;s++){const t=G.map[tileIdx(x0+(x1-x0)*s/n,y0+(y1-y0)*s/n)];if(!(t===PLAIN||t===ROAD||t===CAMP||t===BURNT))return false;}return true;}
function hpush(h,f,i){h.push([f,i]);let c=h.length-1;while(c>0){const p=(c-1)>>1;if(h[p][0]<=h[c][0])break;[h[p],h[c]]=[h[c],h[p]];c=p;}}
function hpop(h){const top=h[0],last=h.pop();if(h.length){h[0]=last;let c=0;for(;;){let l=c*2+1,r=l+1,s=c;if(l<h.length&&h[l][0]<h[s][0])s=l;if(r<h.length&&h[r][0]<h[s][0])s=r;if(s===c)break;[h[s],h[c]]=[h[c],h[s]];c=s;}}return top[1];}
function findPath(u,gx,gy){
 gx=cl(gx,4,WW-4);gy=cl(gy,4,WH-4);
 const tx=gx/TS|0,ty=gy/TS|0;let goal=ty*MW+tx,exact=true;
 if(!pass(goal,u)){goal=nearPass(tx,ty);exact=false;if(goal<0)return[];}
 const start=tileIdx(u.x,u.y);
 if(start===goal)return[exact?{x:gx,y:gy}:cen(goal)];
 const gxT=goal%MW,gyT=goal/MW|0;
 gS.fill(1e9);closed.fill(0);const heap=[];gS[start]=0;came[start]=-1;hpush(heap,0,start);let found=false;
 let bestI=start,bestH=1e9;
 while(heap.length){const cur=hpop(heap);if(closed[cur])continue;closed[cur]=1;if(cur===goal){found=true;break;}
  const cx=cur%MW,cy=cur/MW|0;{const hx=Math.abs(cx-gxT),hy=Math.abs(cy-gyT),hh=Math.max(hx,hy)+.414*Math.min(hx,hy);if(hh<bestH){bestH=hh;bestI=cur;}}
  for(let d=0;d<8;d++){const nx=cx+DX[d],ny=cy+DY[d];if(nx<0||ny<0||nx>=MW||ny>=MH)continue;const ni=ny*MW+nx;
   if(closed[ni]||!pass(ni,u))continue;if(d>=4&&(!pass(cy*MW+nx,u)||!pass(ny*MW+cx,u)))continue;
   const t=G.map[ni];let c=(d>=4?1.414:1)/spdF(t,u.type);
   if(t===GATE){const g=G.gateIdx[ni];if(g&&g.hp>0&&g.side!==u.side)c+=14;}
   if(G.fires.has(ni))c+=8;
   const ng=gS[cur]+c;if(ng<gS[ni]){gS[ni]=ng;came[ni]=cur;const ax=Math.abs(nx-gxT),ay=Math.abs(ny-gyT);
    hpush(heap,ng+(Math.max(ax,ay)+.414*Math.min(ax,ay))*.77,ni);}}}
 if(!found){if(bestI===start)return[];goal=bestI;exact=false;}
 const pts=[];let c=goal;while(c!==start&&c>=0){pts.push(cen(c));c=came[c];}pts.reverse();
 if(exact)pts[pts.length-1]={x:gx,y:gy};
 const out=[];let ax=u.x,ay=u.y,i=0;
 while(i<pts.length){let j=Math.min(pts.length-1,i+14);while(j>i&&!los(ax,ay,pts[j].x,pts[j].y))j--;out.push(pts[j]);ax=pts[j].x;ay=pts[j].y;i=j+1;}
 return out;
}

/* ---------- 军阵 ---------- */
function spawn(side,type,n,tx,ty,opt){
 const kind=type;if(UT[type]&&UT[type].base)type=UT[type].base;
 if(side===2&&type!=='liang'&&!G.pvp)n=Math.max(500,Math.round(n*D.force/10000)*100);
 let i=cl(ty|0,0,MH-1)*MW+cl(tx|0,0,MW-1);
 if(!pass(i)){const j=nearPass(tx|0,ty|0);if(j>=0){i=j;tx=j%MW;ty=j/MW|0;}}
 const k=side+kind;G.nameIdx[k]=G.nameIdx[k]||0;
 const u={id:G.uid++,side,type,kind,n,nMax:n,x:(tx+.5)*TS,y:(ty+.5)*TS,face:G.M.face[side],fm:'fang',morale:90,stam:100,path:[],target:null,ordered:false,
  hold:false,holdT:0,march:false,state:'idle',cd:Math.random()*2,fireCd:0,hidden:false,vis:side===1,visA:side===ME?1:0,ambushT:0,lastHit:-99,lastAtk:-99,
  chargeT:0,runT:0,death:false,alive:true,thinkT:Math.random()*.4,repT:0,general:false,auto:false,ai:null,siege:null,routT:0,r:20,hitT:0,contact:null,cd2:0,atkN:0,atkP:0,had:false,tag:''};
 if(opt)Object.assign(u,opt);
 if(EN()&&u.nameEn)u.name=u.nameEn;
 if(!u.name)u.name=EN()?UT[kind].name+' '+GAN[G.nameIdx[k]++%10]:UT[kind].name+GAN[G.nameIdx[k]++%10]+'阵';
 u.home=u.home||{x:u.x,y:u.y};
 G.units.push(u);return u;
}
function removeUnit(u){u.alive=false;}
function kill(u){
 if(!u.alive)return;u.alive=false;stain(u.x,u.y,u.r);sfx('fall',u.x,u.y);
 if(u.type==='liang'){G.convLost++;msg(tr('粮队被劫，辎重尽失！','A supply train has been captured!'),'warn');return;}
 if(u.general){msg(tr((u.side===1?'我军主将':'敌将')+u.name.replace('亲卫','')+'阵亡！',(u.side===1?'Our general ':'Enemy general ')+u.name.replace(/[’']s Guard$/,'')+' has fallen!'),u.side===1?'warn':'good');
  for(const o of G.units)if(o.side===u.side&&o.alive&&!o.death)o.morale-=30;}
 else msg(tr((u.side===1?'我军':'敌军')+u.name+'覆没',(u.side===1?'Our ':'Enemy ')+u.name+' destroyed'),u.side===1?'warn':'good');
}
function rout(u){
 sfx('gong');u.state='rout';u.target=null;u.ordered=false;u.hold=false;u.march=false;u.routT=0;u.path=findPath(u,u.home.x,u.home.y);
 for(const o of G.units)if(o!==u&&o.side===u.side&&o.alive&&!o.death&&dist(o,u)<220)o.morale-=6;
 if(u.side===2){msg(tr('敌'+u.name+'溃走','Enemy '+u.name+' routs'),'good');quote('rout');}else msg(tr('我军'+u.name+'溃退！','Our '+u.name+' is routing!'),'warn');
}
function surrounded(u){let q=0;for(const e of G.units){if(e.side===u.side||!e.alive||e.state==='rout'||e.type==='liang')continue;const dx=e.x-u.x,dy=e.y-u.y;if(dx*dx+dy*dy>190*190)continue;q|=1<<((dx>0?1:0)+(dy>0?2:0));}
 return((q&1)+(q>>1&1)+(q>>2&1)+(q>>3&1))>=3;}
function wallBetween(a,b){if(G.map[tileIdx(a.x,a.y)]===WALL||G.map[tileIdx(b.x,b.y)]===WALL)return false;for(let s=1;s<4;s++){const i=tileIdx(a.x+(b.x-a.x)*s/4,a.y+(b.y-a.y)*s/4),t=G.map[i];if(t===WALL)return true;if(t===GATE){const g=G.gateIdx[i];if(g&&g.hp>0)return true;}}return false;}
const canSee=(u,e)=>u.side===1||G.pvp?e.vis:(!e.hidden||dist(u,e)<70);
function visionOf(u){const W=RU.weather;let v=W.vision-W.nightVision*dark();if(G.weather==='fog')v*=W.fogVision;return v*(1+RU.elevation.vision*elevOf(u));}
function rangeOf(u){let r=UT[u.kind].range*(FM[u.fm].rng||1)*(1+RU.elevation.range*elevOf(u));if(G.weather==='fog')r*=RU.weather.fogRange;return r*(1-RU.weather.nightRange*dark());}
function rangeTo(u,t){return rangeOf(u)*(1-RU.elevation.rangeTarget*Math.min(RU.elevation.maxLv,elevOf(t)))*(1+Math.cos(ang(u,t)-G.wind)*(G.windStr>1?.22:.08));}

let FLK=1;
const ctr=(a,b)=>{const c=CT[a.kind]||CT[a.type]||{},v=c[b.kind];return v!==undefined?v:(c[b.type]||1);};
function meleeMult(a,b){
 const A=UT[a.kind],B=UT[b.kind],fa=FM[a.fm],fb=FM[b.fm],E=RU.elevation,T=RU.terrain,H=RU.hold,C=RU.combat,K=RU.charge,F=RU.flank;
 let m=A.atk*fa.atk/(B.def*fb.def)*ctr(a,b)*(FMC[a.fm][b.fm]||1)*(a.chargeT>0?(A.charge||1):1);
 const ta=tAtU(a),tb=tAtU(b);
 const dh=elevOf(a)-elevOf(b);if(dh>0){m*=1+E.meleeUp*Math.min(dh,E.maxLv);quote('high');}else if(dh<0)m*=1-E.meleeDown*Math.min(-dh,E.maxLv);
 if(tb===FOREST)m*=T.forestDef;
 if(a.type==='qi'&&(ta===FOREST||tb===FOREST||ta===MARSH))m*=T.cavForest;
 if(tb===FORD){m*=T.fordTarget;quote('ford');}if(ta===FORD)m*=T.fordAttacker;
 if(tb===MARSH)m*=T.marshTarget;
 if(tb===WALL)m*=T.wallTarget;if(ta===WALL)m*=T.wallAttacker;if(a.gear==='ram')m*=.85;
 if(tb===CAMP&&G.own[tileIdx(b.x,b.y)]===b.side)m*=T.campDef;
 const dug=b.hold&&b.holdT>H.dugTime;
 if(b.hold){m*=dug?H.dugMelee:H.melee;if(dug)quote('dig');}
 FLK=1;let fl=0;
 if(!fb.noflank&&b.state!=='rout'){const da=Math.abs(angDiff(b.face,ang(b,a)));if(da>2.2){m*=F.rear;FLK=F.rearMorale;fl=2;quote('flank');}else if(da>1.35){m*=F.side;FLK=F.sideMorale;fl=1;}}
 if(a.chargeT>0&&!dug){if(a.type==='qi'){if(dh>=0&&!(b.type==='ji'&&b.fm!=='feng'&&fl===0))m*=K.cav;}else m*=K.inf;
  if(dh>0){m*=E.chargeDown;quote('shi');}
  if(dark()>.6){m*=K.night;quote('night');}}
 m*=(C.stamMin+(1-C.stamMin)*a.stam/100)*(C.moraleMin+C.moraleSpan*cl(a.morale,0,100)/100);
 if(a.ambushT>0)m*=H.ambushMelee;
 if(a.death)m*=C.deathFight;
 if(b.state==='rout')m*=C.routHit;
 if(a.stam-b.stam>C.restGap){m*=C.restBonus;quote('rest');}
 if(b.atkP>=3){FLK*=F.massMorale;quote('mass');}
 return m;
}
function rangedMult(a,b){
 const W=RU.weather,T=RU.terrain,S=RU.shield,C=RU.combat,E=RU.elevation,H=RU.hold;
 let m=(UT[a.kind].shot||1)*(UT[b.kind].arrowDef||1)*(FM[a.fm].shot||1)*(C.shotStamMin+(1-C.shotStamMin)*a.stam/100)*(C.shotMoraleMin+C.shotMoraleSpan*cl(a.morale,0,100)/100);
 if(b.type==='dun')m*=b.fm==='yuan'?S.dunYuanArrow:S.dunArrow;else if(b.fm==='yuan')m*=S.yuanArrow;
 const tb=tAtU(b);
 if(tb===FOREST)m*=T.forestShot;if(tb===FORD)m*=T.fordShot;if(tb===WALL)m*=T.wallShot;
 if(G.gap[tileIdx(b.x,b.y)]&&tb!==GATE){m*=T.gapShot;if(elevOf(a)>elevOf(b)){m*=T.gapHighShot;quote('ai');}}
 if(tb===CAMP&&G.own[tileIdx(b.x,b.y)]===b.side)m*=T.campShot;
 if(G.weather==='rain')m*=W.rainShot;
 if(b.hold&&b.holdT>H.dugTime)m*=H.dugShot;
 if(a.ambushT>0)m*=H.ambushShot;
 if(b.state==='rout')m*=C.routShot;
 const dh=elevOf(a)-elevOf(b);m*=1+E.shot*cl(dh,-E.maxLv,E.maxLv+1);if(dh>0)quote('high');
 return m*(1-W.nightShot*dark());
}
function hurt(b,dmg,mk){
 if(dmg<=0||!b.alive)return;dmg=Math.min(dmg,b.n);b.n-=dmg;b.lastHit=G.t;b.hitT=.2;
 if(b.type!=='liang'&&!b.death)b.morale-=dmg/b.nMax*100*RU.combat.moraleHit*mk;
 if(b.side===1)G.stats.loss+=dmg;else G.stats.kill+=dmg;
}
function fight(u,dt){
 if(u.chargeT>0)u.chargeT-=dt;if(u.ambushT>0)u.ambushT-=dt;if(u.hitT>0)u.hitT-=dt;if(u.fireCd>0)u.fireCd-=dt;
 if(u.state==='rout'||u.type==='liang'){u.had=false;return;}
 const tg=u.target&&u.target.alive?u.target:null;let foe=null;
 if(tg&&dist(u,tg)<u.r+tg.r+10&&!wallBetween(u,tg))foe=tg;else if(u.contact&&u.contact.alive)foe=u.contact;
 if(foe&&!u.had&&u.runT>RU.charge.run&&!(G.weather==='rain'&&u.type==='qi')){u.chargeT=RU.charge.time;if(u.type==='qi'&&foe.type==='nu')quote('speed');}
 u.had=!!foe;
 if(foe){
  if(u.hidden){u.ambushT=RU.hold.ambushTime;u.hidden=false;quote('ambush');}
  const m=meleeMult(u,foe);const ga=G.gap[tileIdx(u.x,u.y)],gb=G.gap[tileIdx(foe.x,foe.y)],gp=ga&&gb?Math.min(ga,gb):(ga||gb);let eff=u.n;if(gp&&eff>frontage(gp)){eff=frontage(gp);quote('ai');}
  let dmg=RU.combat.meleeBase*Math.pow(eff/1000,RU.combat.sizeExp)*m*dt*(u.side===2&&!G.pvp?D.might/100:1);if(u.state==='move'&&!tg)dmg*=RU.combat.moveFight;G.heat=Math.min(3,(G.heat||0)+dt*2);
  foe.atkN++;hurt(foe,dmg,FLK);u.stam-=RU.march.stamFight*dt;u.lastAtk=G.t;
  if(u.state!=='move')u.face=turn(u.face,ang(u,foe),dt*5);
  if(Math.random()<dt*6){splat((u.x+foe.x)/2,(u.y+foe.y)/2);sfx('clash',u.x,u.y);}
 }else if(UT[u.kind].range&&u.state!=='move'){
  u.cd-=dt;
  if(u.cd<=0){let t2=null;
   if(tg&&canSee(u,tg)&&dist(u,tg)<=rangeTo(u,tg))t2=tg;
   else if(!u.ordered||!tg){let bd=1e9;for(const e of G.units){if(e.side===u.side||!e.alive||!canSee(u,e))continue;const d=dist(u,e);if(d<bd&&d<=rangeTo(u,e)){bd=d;t2=e;}}}
   if(t2){if(u.hidden){u.ambushT=RU.hold.ambushTime;u.hidden=false;quote('ambush');}
    u.cd=RU.combat.volleyCd;hurt(t2,RU.combat.volleyBase*RU.combat.volleyCd*Math.pow(u.n/1000,RU.combat.sizeExp)*rangedMult(u,t2)*(u.side===2&&!G.pvp?D.might/100:1),1);volley(u,t2,false);sfx('arrow',u.x,u.y);G.heat=Math.min(3,(G.heat||0)+.3);
    if(u.side===2&&!G.pvp&&D.wit>=3&&u.fireCd<=0&&G.weather!=='rain'){const fi=tileIdx(t2.x,t2.y);if(flam(fi)&&G.own[fi]!==2&&startFire(fi)){u.fireCd=40;volley(u,t2,true);msg(tr('敌军发火箭'+(G.map[fi]===FOREST?'焚林':'烧营')+'！','Enemy fire arrows set the '+(G.map[fi]===FOREST?'forest':'camp')+' ablaze!'),'warn');}}u.face=ang(u,t2);u.lastAtk=G.t;u.stam-=.6;}
   else u.cd=.25;}
 }
 if(u.siege){const g=u.siege;if(g.hp>0){const raw=3*(UT[u.kind].gate||1)*Math.pow(u.n/1000,.7)*(u.type==='nu'?.3:u.type==='qi'?.5:1)*dt;u.lastAtk=G.t;
  if(u.gear==='ram'){if(g.rT!==G.t){g.rT=G.t;g.rr=0;}const dm=Math.min(raw*5,70*dt-g.rr);if(dm>0){g.hp-=dm;g.rr+=dm;}quote('siege');}
  else{if(g.frT!==G.t){g.frT=G.t;g.fr=0;}const dm=Math.min(raw,28*dt-g.fr);if(dm>0){g.hp-=dm;g.fr+=dm;}}
  if(Math.random()<dt*(u.gear==='ram'?7:4)){splat(g.x,g.y);sfx('thud',g.x,g.y);}if(g.hp<=0)breakGate(g);}}
 // 发石车轰击城垣、垒门、箭楼
 if(u.bomb){const i=u.bomb.i,p=cen(i),t=G.map[i],g=G.gateIdx[i];
  if(u.gear!=='cata'||!(t===WALL||(t===GATE&&g&&g.hp>0)||G.tower[i]>0))u.bomb=null;
  else if(!foe&&!u.path.length&&dist(u,p)<=bombR(u)){u.bcd=(u.bcd||0)-dt;u.face=turn(u.face,ang(u,p),dt*4);
   if(u.bcd<=0){u.bcd=3;const dm=70*Math.sqrt(u.n/3000);G.arrows.push({x0:u.x,y0:u.y,x1:p.x+(Math.random()-.5)*14,y1:p.y+(Math.random()-.5)*14,t:0,d:.9,stone:true});fx([5,Math.round(u.x),Math.round(u.y),Math.round(p.x),Math.round(p.y)]);sfx('thud',u.x,u.y);u.lastAtk=G.t;u.stam-=1;
    if(t===GATE){g.hp-=dm;if(g.hp<=0)breakGate(g);}
    else if(t===WALL){const h=(G.shp[i]===undefined?600:G.shp[i])-dm;G.shp[i]=h;if(h<=0)breach(i);}
    else{const k='t'+i,h=(G.shp[k]===undefined?260:G.shp[k])-dm;G.shp[k]=h;if(h<=0){G.tower[i]--;delete G.shp[k];sfx('crash',p.x,p.y);msg(tr('箭楼被砸塌一层','A tower storey collapses'),'good');}}}}}
}
const bombR=u=>300*(1+.05*elevOf(u));
function breach(i){const p=cen(i);G.map[i]=RUBBLE;G.breachL.push(i);delete G.shp[i];G.elev[i]=0;sfx('crash',p.x,p.y);msg(tr('城垣崩塌，缺口已开！','The wall collapses: a breach is open!'),'good');paintRubble(i);computeGap();}
function breakGate(g){sfx('crash',g.x,g.y);g.hp=0;G.map[g.i]=ROAD;msg(g.side===1?tr('我军垒门被攻破！','Our gate has been broken!'):tr('敌垒门已破！','The enemy gate is broken!'),g.side===1?'warn':'good');stain(g.x,g.y,16);}

/* ---------- 行军 ---------- */
function stepUnit(u,dt){
 u.siege=null;const tg=u.target&&u.target.alive?u.target:null;
 if(u.bomb&&u.state!=='rout'&&!tg){const p=cen(u.bomb.i);if(dist(u,p)>bombR(u)*.95){u.repT-=dt;if(u.repT<=0||!u.path.length){u.path=findPath(u,p.x,p.y);u.repT=1.5;}}else{u.path.length=0;return;}}
 if(u.man){const m=u.man,e=m.tg;
  if(!e.alive||u.state==='rout')u.man=null;
  else if(!u.path.length||(m.cur&&(m.hold?u.contact===e||dist(u,m.cur)<8:dist(u,m.cur)<44))){let go=false;
   while(m.pts.length&&!go){const q=m.pts.shift(),R=e.r+u.r+q.R,p=findPath(u,e.x+Math.cos(m.a+q.da)*R,e.y+Math.sin(m.a+q.da)*R);if(p.length){u.path=p;u.state='move';m.cur=p[p.length-1];go=true;}}
   if(!go){u.man=null;u.path=[];u.state='idle';if(m.hold){u.hold=true;u.target=null;u.face=ang(u,e);}else{u.target=e;u.ordered=true;u.repT=0;{quote('qi');if(u.side===ME)ack([u],'杀');}}}}}
 if(u.state!=='rout'&&tg){
  const d=dist(u,tg),rg=UT[u.kind].range&&!u.contact;
  if(u.hold||(rg?d<=rangeTo(u,tg)*.92:(d<=u.r+tg.r+2&&!wallBetween(u,tg)))){u.path.length=0;u.runT=0;return;}
  u.repT-=dt;if(u.repT<=0||!u.path.length){u.path=findPath(u,tg.x,tg.y);u.repT=.8+Math.random()*.4;}
 }
 if(!u.path.length){if(u.state==='move'){u.state='idle';u.march=false;}u.runT=0;return;}
 const wp=u.path[0],dx=wp.x-u.x,dy=wp.y-u.y,d=Math.hypot(dx,dy),t=tAtU(u);
 // 扼隘：敌军镇守于隘口时，不能从其身侧硬闯，只能接战
 {const k=u.contact;if(k&&k.alive&&k.hold&&u.state!=='rout'&&G.gap[tileIdx(k.x,k.y)]&&(k.x-u.x)*dx+(k.y-u.y)*dy>0){u.runT=0;u.face=turn(u.face,ang(u,k),dt*5);if(u.side===2&&u.ai&&!u.target)u.target=k;return;}}
 const fast=u.march&&u.stam>5;if(u.march&&!fast)u.march=false;
 const gpw=G.gap[tileIdx(u.x,u.y)],slow=(u.gear?GS[u.gear]:1)*(gpw&&u.n>frontage(gpw)?RU.terrain.gapSlow:1);
 const de=G.elev[tileIdx(wp.x,wp.y)]-G.elev[tileIdx(u.x,u.y)];
 const sp=slow*(de>0?RU.elevation.upSpeed:de<0?RU.elevation.downSpeed:1)*UT[u.kind].spd*FM[u.fm].spd*spdF(t,u.type)*(u.state==='rout'?1.25:1)*(fast?RU.march.forceSpeed:1)*(u.stam<RU.march.tiredAt?RU.march.tiredSpeed:1),st=sp*dt;
 const nx=d<=st?wp.x:u.x+dx/d*st,ny=d<=st?wp.y:u.y+dy/d*st,ni=tileIdx(nx,ny);
 if(G.map[ni]===GATE){const g=G.gateIdx[ni];if(g&&g.hp>0&&g.side!==u.side){u.siege=g;u.face=Math.atan2(dy,dx);u.runT=0;return;}}
 u.x=nx;u.y=ny;if(d<=st)u.path.shift();
 if(d>1)u.face=turn(u.face,Math.atan2(dy,dx),dt*6);
 u.runT=spdF(t,u.type)>=.9?u.runT+dt:0;
 u.stam-=dt*(fast?RU.march.stamForce:RU.march.stamMarch);
 if(u.type==='qi'&&u.state!=='rout'){const e=G.elev[ni],HS=RU.horse;let k=t===MARSH?HS.marsh:t===FOREST?HS.forest:t===HILL&&e>=2?(e>=3?HS.hill3:HS.hill2):G.weather==='rain'&&fast&&(t===PLAIN||t===BURNT)?HS.rainForce:0;
  if(k){const loss=Math.min(u.n,u.n*k/100*(fast?HS.forceMul:1)*dt);u.n-=loss;if(u.side===1)G.stats.loss+=loss;else G.stats.kill+=loss;u.runT=0;
   if((u.side===1||G.pvp)&&G.t-(u.wornT||-99)>25){u.wornT=G.t;msg(tr(u.name+(t===MARSH?'陷于沮泽':t===FOREST?'穿行密林':t===HILL?'攀行险坡':'雨中疾驰')+'，战马折损',u.name+(t===MARSH?' bogged in marsh':t===FOREST?' pushing through forest':t===HILL?' climbing steep slopes':' galloping in rain')+': horses lost'),'warn',u.side);quote(t===MARSH?'marsh':'terrain');}}}
 // 看护：两息之内几乎未动，则重新寻路并稍作侧移
 u.stT=(u.stT||0)+dt;if(u.stT>2){if(u.path.length&&Math.hypot(u.x-(u.sx||0),u.y-(u.sy||0))<5&&!u.contact){const f=u.path[u.path.length-1];u.path=findPath(u,f.x,f.y);const a=u.face+(Math.random()<.5?1.57:-1.57);tryMove(u,Math.cos(a)*8,Math.sin(a)*8);}u.sx=u.x;u.sy=u.y;u.stT=0;}
}
function tryMove(u,dx,dy){const nx=cl(u.x+dx,6,WW-6),ny=cl(u.y+dy,6,WH-6),i=tileIdx(nx,ny);if(!pass(i,u))return;
 if(G.map[i]===GATE){const g=G.gateIdx[i];if(g&&g.hp>0&&g.side!==u.side)return;}u.x=nx;u.y=ny;}
// 推挤：行军中的军阵只会被侧向挤开，不会被友军顶回去；溃兵可穿行
function slideX(u,px,py){const w=u.path[0],hx=w.x-u.x,hy=w.y-u.y,l=Math.hypot(hx,hy)||1,dot=(px*hx+py*hy)/l;return dot<0?px-dot*hx/l:px;}
function slideY(u,px,py){const w=u.path[0],hx=w.x-u.x,hy=w.y-u.y,l=Math.hypot(hx,hy)||1,dot=(px*hx+py*hy)/l;return dot<0?py-dot*hy/l:py;}
function separate(dt){const U=G.units;for(let i=0;i<U.length;i++){const a=U[i];if(!a.alive)continue;for(let j=i+1;j<U.length;j++){const b=U[j];if(!b.alive)continue;
 const same=a.side===b.side,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),mn=(a.r+b.r)*(same?.8:.92);
 if(d<mn){if(a.state==='rout'||b.state==='rout')continue;
  const p=(mn-d)*Math.min(1,dt*7),ux=d>.01?dx/d:1,uy=d>.01?dy/d:0;
  const am=a.path.length>0,bm=b.path.length>0;
  if(same&&(am||bm)){let ax=-ux*p*.5,ay=-uy*p*.5,bx=ux*p*.5,by=uy*p*.5;
   if(am){const sx=slideX(a,ax,ay),sy=slideY(a,ax,ay);ax=sx;ay=sy;}else{const k=a.hold?0:.3;ax*=k;ay*=k;}
   if(bm){const sx=slideX(b,bx,by),sy=slideY(b,bx,by);bx=sx;by=sy;}else{const k=b.hold?0:.3;bx*=k;by*=k;}
   tryMove(a,ax,ay);tryMove(b,bx,by);}
  else{const wa=a.hold?.25:b.hold?.75:.5;tryMove(a,-ux*p*wa,-uy*p*wa);tryMove(b,ux*p*(1-wa),uy*p*(1-wa));}}}}}

/* ---------- 思虑（自动接战与敌军AI） ---------- */
function think(u){
 if(u.state==='rout'||u.type==='liang')return;
 if(u.target&&!u.target.alive){u.target=null;u.ordered=false;}
 if(u.side===2&&!G.pvp)return aiThink(u);
 if(u.state==='move'||u.bomb||u.man)return;
 if(u.target&&u.ordered){if(!u.target.vis){u.target=null;u.ordered=false;}return;}
 const rg=UT[u.kind].range,R=rg?rangeOf(u)*1.05:(u.hold?u.r+45:150);let b=null,bd=R;
 for(const e of G.units){if(e.side===u.side||!e.alive||!e.vis)continue;const d=dist(u,e)-(rg?0:e.r);if(d<bd){bd=d;b=e;}}
 u.target=b;
}
function aiForm(u,tg){
 if(D.wit<2)return;let f='fang';
 if(u.type==='nu')f=u.contact?'fang':'yan';
 else if(u.type==='qi')f=tg&&!(tg.type==='ji'&&tg.fm!=='feng')?'feng':'fang';
 else if(D.wit>=3&&u.atkP>=2)f='yuan';
 else if(tg&&(tg.type==='nu'||tg.state==='rout'||tg.fm==='yan'))f='feng';
 u.fm=f;}
function aiThink(u){
 const ai=u.ai;if(!ai)return;const wit=D.wit;
 if(wit>=3&&!ai.stay&&!u.death){
  // 侧击途中：到位或遇敌即转入攻击
  if(ai.flank){const t=ai.flank.tg;if(G.t>ai.flank.until||!t.alive||!u.path.length||u.contact){ai.flank=null;if(t.alive){u.target=t;u.state='idle';aiForm(u,t);return;}}else return;}
  // 士气将崩：退回本阵整顿，回稳后再战
  const starve=G.grain[2]!==null&&G.grain[2]<=0;
  if(ai.fall){if(u.morale>60||starve)ai.fall=false;else{u.target=u.contact||null;if(!u.contact&&!u.path.length&&dist(u,u.home)>80){u.path=findPath(u,u.home.x,u.home.y);u.state='move';}return;}}
  else if(u.morale<30&&!starve&&dist(u,u.home)>240&&!u.general){ai.fall=true;u.target=null;u.hold=false;u.path=findPath(u,u.home.x,u.home.y);u.state='move';return;}
 }
 const aggro=(ai.aggro||(UT[u.kind].range?rangeOf(u)+40:240))*(wit===1?.75:wit===3?1.2:1);let best=null,bs=1e9,bd=0;
 for(const p of G.units){if(p.side!==1||!p.alive)continue;const d=dist(u,p);if(d>aggro)continue;if(p.hidden&&d>70)continue;
  if(ai.mode==='guard'&&dist(p,ai.post)>ai.leash)continue;
  if(ai.focus&&ai.mode==='assault'&&p.type!==ai.pref&&p!==u.contact)continue;
  let s=d;if(ai.pref===p.type)s*=.4;
  else if(wit===2){if(u.type==='qi'&&p.type==='nu')s*=.7;}
  else if(wit>=3){if(ctr(u,p)>1.1)s*=.6;if(ctr(p,u)>1.3)s*=1.5;if(p.contact&&p.contact!==u)s*=.75;if(p.morale<35)s*=.8;if(p.general)s*=.85;}
  if(p.state==='rout')s*=1.5;if(s<bs){bs=s;best=p;bd=d;}}
 if(best){
  if(wit>=3&&!ai.stay){
   // 弩手避近战：敌近身则后撤再射
   if(u.type==='nu'&&best.type!=='nu'&&bd<95&&!u.contact&&(ai.kT||0)<G.t){ai.kT=G.t+5;const a=ang(best,u),p=findPath(u,u.x+Math.cos(a)*150,u.y+Math.sin(a)*150);if(p.length){u.target=null;u.path=p;u.state='move';u.hold=false;return;}}
   // 骑兵绕击：目标正与友军交锋时，先绕到其背后
   if(u.type==='qi'&&best.contact&&best.contact!==u&&!u.contact&&bd>90&&(ai.fT||0)<G.t&&Math.abs(angDiff(best.face,ang(best,u)))<2){
    ai.fT=G.t+9;const k=best.r+u.r+30,p=findPath(u,best.x-Math.cos(best.face)*k,best.y-Math.sin(best.face)*k);
    if(p.length){ai.flank={tg:best,until:G.t+3.5};u.target=null;u.path=p;u.state='move';u.hold=false;u.fm='feng';return;}}
  }
  u.target=best;aiForm(u,best);if(!ai.stay){if(u.hidden)u.ambushT=RU.hold.ambushTime;u.hold=false;u.state='idle';}return;}
 u.target=null;if(wit>=2&&u.type!=='nu')u.fm='fang';
 if(ai.stay){u.hold=true;return;}
 if(ai.mode==='guard'){if(dist(u,ai.post)>36){if(!u.path.length){u.path=findPath(u,ai.post.x,ai.post.y);u.state='move';u.hold=false;}}else{u.hold=true;u.state='idle';}}
 else if(ai.mode==='assault'){if(dist(u,ai.goal)>60){if(!u.path.length){u.path=findPath(u,ai.goal.x,ai.goal.y);u.state='move';u.hold=false;
   if(!u.path.length){u.ai={mode:'guard',post:{x:u.x,y:u.y},leash:260};}}}
  else u.ai={mode:'guard',post:ai.goal,leash:280,pref:ai.pref};}
}
const guard=(tx,ty,leash,o)=>Object.assign({mode:'guard',post:{x:(tx+.5)*TS,y:(ty+.5)*TS},leash:leash||220},o);
const aslt=(x,y,o)=>Object.assign({mode:'assault',goal:{x,y}},o);

/* ---------- 士气、体力、溃散 ---------- */
function upkeep(u,dt){
 const calm=G.t-u.lastHit>5&&!u.contact,gr=G.grain[u.side],starve=gr!==null&&gr<=0;
 if(u.state!=='move'&&!u.contact&&!u.path.length)u.stam+=dt*(u.hold?RU.hold.restHold:RU.hold.rest);
 u.stam=cl(u.stam,0,100);
 if(u.hold)u.holdT+=dt;else u.holdT=0;
 if(u.make){if(!u.hold||u.state==='rout')u.make=null;else if(!u.contact){u.make.t+=dt*Math.sqrt(u.n/3000)/GT[u.make.g];if(Math.random()<dt*1.6)sfx('thud',u.x,u.y);
   if(u.make.t>=1){u.gear=u.make.g;u.make=null;sfx('drum',u.x,u.y);if(u.side===1||G.pvp)msg(tr(u.name+'造成'+GN[u.gear]+(u.gear==='cata'?'：右键（或轻点）敌方城垣、垒门、箭楼即可轰击':u.gear==='ladder'?'：可直接翻越城垣':'：撞门如摧枯'),u.name+' has built a '+GN[u.gear]+(u.gear==='cata'?': right-click (or tap) an enemy wall, gate or tower to bombard':u.gear==='ladder'?': can climb straight over walls':': smashes gates with ease')),'good',u.side);}}}
 if(u.build){const bi=u.build.i;if(!u.hold||u.state==='rout'||tileIdx(u.x,u.y)!==bi||G.tower[bi]>=3)u.build=null;
  else if(!u.contact){u.build.t+=dt*Math.sqrt(u.n/3000)/14;if(Math.random()<dt*1.6)sfx('thud',u.x,u.y);
   if(u.build.t>=1){G.tower[bi]++;u.build=G.tower[bi]<3&&u.buildMore?{i:bi,t:0}:null;sfx('drum',u.x,u.y);msg(tr(u.name+'筑成箭楼'+'一二三'[G.tower[bi]-1]+'层，地势 '+elevOf(u),u.name+' raised a tower to storey '+G.tower[bi]+', height '+elevOf(u)),'good',u.side);}}}
 if(u.type==='liang'){if(u.n<300)kill(u);return;}
 if(calm&&!starve)u.morale+=dt*2;
 const gen=G.gen[u.side];if(gen&&gen.alive&&!starve&&dist(u,gen)<280)u.morale+=dt;
 if(starve)u.morale-=dt*(u.side===2?1:.8);
 const fi=tileIdx(u.x,u.y);if(G.fires.has(fi)){hurt(u,(30+u.n*.006)*dt,1.5);}
 u.morale=cl(u.morale,0,100);
 u.hidden=u.hold&&u.holdT>RU.hold.hideTime&&!u.make&&!u.build&&(G.map[fi]===FOREST||(G.map[fi]===HILL&&G.elev[fi]>=2))&&G.t-u.lastHit>4&&G.t-u.lastAtk>4&&!u.contact&&u.ambushT<=0;
 if(u.n<Math.max(120,u.nMax*.08)){kill(u);return;}
 if(starve&&u.morale<15){removeUnit(u);msg(tr((u.side===2?'敌':'我军')+u.name+(u.side===2?'弃甲请降':'粮尽而散'),u.side===2?'Enemy '+u.name+' throws down its arms and surrenders':'Our '+u.name+' starves and scatters'),u.side===2?'good':'warn');if(u.side===2)G.stats.surr+=u.n;return;}
 if(u.state==='rout'){u.routT+=dt;let near=false;for(const e of G.units)if(e.side!==u.side&&e.alive&&dist(e,u)<230){near=true;break;}
  if((u.routT>8&&!near)||u.routT>16){u.state='idle';u.morale=Math.max(u.morale,42);u.path=[];}}
  else if(u.morale<15&&!u.death){if(surrounded(u)){u.death=true;u.morale=50;if(u.side===2)quote('death');msg(tr((u.side===2?'敌':'我军')+u.name+'身陷重围，殊死而战',(u.side===2?'Enemy ':'Our ')+u.name+' is surrounded and fights to the death'),u.side===2?'warn':'');}else rout(u);}
}

/* ---------- 火 ---------- */
const flam=i=>G.map[i]===FOREST||(G.map[i]===CAMP&&!G.burnt[i]);
function startFire(i){if(G.weather==='rain'||G.fires.has(i)||!flam(i))return false;G.fires.set(i,{t:G.map[i]===FOREST?18:10,sp:2.5+Math.random()});const p=cen(i);sfx('fire',p.x,p.y);return true;}
function fires(dt){
 for(const[i,f]of G.fires){f.t-=dt*(G.weather==='rain'?6:1);f.sp-=dt;
  if(f.sp<=0){f.sp=2.6;const x=i%MW,y=i/MW|0;for(let d=0;d<8;d++){const nx=x+DX[d],ny=y+DY[d];if(nx<0||ny<0||nx>=MW||ny>=MH)continue;
   const al=Math.cos(Math.atan2(DY[d],DX[d])-G.wind),p=G.windStr>1?(al>.5?.85:al<-.3?.04:.25):(al>.5?.5:al<-.3?.1:.25);if(Math.random()<p)startFire(ny*MW+nx);}}
  if(f.t<=0){G.fires.delete(i);G.burnt[i]=1;G.burntL.push(i);if(G.map[i]===FOREST)G.map[i]=BURNT;paintBurnt(i);}}
}

/* ---------- 据点 ---------- */
function points(dt){for(const p of G.points){let a=0,d=0;for(const u of G.units){if(!u.alive||u.type==='liang'||u.state==='rout'||dist(u,p)>p.r)continue;if(u.side===p.side)d++;else a++;}
 if(a&&!d){p.prog+=dt/p.time;if(p.prog>=1){p.side=3-p.side;p.prog=0;if(G.M.onPoint)G.M.onPoint(G,p);}}else p.prog=Math.max(0,p.prog-dt/4);}}
function vis(dt){for(const e of G.units){if(e.side===1&&!G.pvp)continue;let v=false;for(const p of G.units){if(p.side===e.side||!p.alive)continue;if(dist(e,p)<(e.hidden?90:visionOf(p))){v=true;break;}}
 e.vis=v;if(e.side!==ME)e.visA=cl(e.visA+(v?dt*3:-dt*2),0,1);}}

function update(dt){
 const g=G;g.t+=dt;
 while(g.evi<g.events.length&&g.events[g.evi].t<=g.t)g.events[g.evi++].f(g);
 const U=g.units;
 for(const u of U){u.r=15+5.2*Math.sqrt(u.n/1000);u.contact=null;u.cd2=1e9;u.atkP=u.atkN;u.atkN=0;}
 for(let i=0;i<U.length;i++){const a=U[i];for(let j=i+1;j<U.length;j++){const b=U[j];if(a.side===b.side)continue;const d=dist(a,b);
  if(d<a.r+b.r+10&&!wallBetween(a,b)){if(d<a.cd2){a.cd2=d;a.contact=b;}if(d<b.cd2){b.cd2=d;b.contact=a;}}}}
 for(const u of U){if(!u.alive)continue;u.thinkT-=dt;if(u.thinkT<=0){u.thinkT=.45;think(u);}stepUnit(u,dt);}
 separate(dt);
 for(const u of U)if(u.alive)fight(u,dt);
 for(const u of U)if(u.alive)upkeep(u,dt);
 fires(dt);points(dt);
 if(g.M.tick)g.M.tick(g,dt);
 if(g.units.some(u=>!u.alive)){g.units=g.units.filter(u=>u.alive);}
 g.sel=g.sel.filter(u=>u.alive&&u.state!=='rout');
 vis(dt);
 for(const a of g.arrows)a.t+=dt;g.arrows=g.arrows.filter(a=>a.t<a.d);
 for(const p of g.parts){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;}g.parts=g.parts.filter(p=>p.l>0);
 for(const r of g.rings)r.t+=dt;g.rings=g.rings.filter(r=>r.t<.6);
 let r=g.M.check(g);
 if(!r&&!g.units.some(u=>u.side===1&&!u.auto))r=['lose','全军覆没'];
 if(r)endGame(r);
}

/* ---------- 号令 ---------- */
const selOK=()=>G.sel.filter(u=>u.alive&&u.state!=='rout');
function pickUnit(wx,wy,side){let b=null,bd=1e9;for(const u of G.units){if(u.side!==side||!u.alive||(side!==ACT&&!u.vis))continue;const d=Math.hypot(u.x-wx,(u.y-wy)*K);if(d<u.r+12&&d<bd){bd=d;b=u;}}return b;}
const use=(...k)=>{if(G&&G.used)for(const x of k)G.used[x]=1;};
function orderSim(wx,wy){
 let s=selOK();if(!s.length)return;for(const u of s)u.man=null;
 const e=pickUnit(wx,wy,3-ACT);
 sfx('move');
 if(e){for(const u of s){u.bomb=null;if(u.hidden)u.ambushT=RU.hold.ambushOrderTime;u.target=e;u.ordered=true;u.hold=false;u.state='idle';u.repT=0;}ring(e.x,e.y,ZHU);ack(s,'杀');use('attack');return;}
 {const ti=tileIdx(wx,wy),tt=G.map[ti],gg=G.gateIdx[ti],cat=s.filter(u=>u.gear==='cata');
  if(cat.length&&(tt===WALL&&G.own[ti]!==ACT||(tt===GATE&&gg&&gg.hp>0&&gg.side!==ACT)||(G.tower[ti]>0&&G.own[ti]===3-ACT))){
   for(const u of cat){u.bomb={i:ti};u.bcd=1;u.target=null;u.ordered=false;u.hold=false;u.state='idle';u.path=[];u.repT=0;}
   const p=cen(ti);ring(p.x,p.y,ZHU);ack(cat,'轰');msg(tr('发石车轰击'+(tt===WALL?'城垣':tt===GATE?'垒门':'箭楼'),'Trebuchets bombard the '+(tt===WALL?'wall':tt===GATE?'gate':'tower')));s=s.filter(u=>u.gear!=='cata');if(!s.length)return;}}
 for(const u of s)u.bomb=null;
 const k=s.length,cols=Math.ceil(Math.sqrt(k)),rows=Math.ceil(k/cols);let bad=0;
 s.forEach((u,i)=>{const ox=((i%cols)-(cols-1)/2)*66,oy=((i/cols|0)-(rows-1)/2)*66;const p=findPath(u,wx+ox,wy+oy);
  if(!p.length){bad++;return;}u.path=p;u.state='move';u.target=null;u.ordered=false;u.hold=false;});
 if(bad===k)msg(tr('此处不可至','Cannot reach that spot'));else{ring(wx,wy,INK);ack(s,'得令');use('move');}
}
function splitOff(u){if(u.n<1600||u.general){msg(u.general?tr('主将亲卫不可分兵','The general’s guard cannot be split'):tr('兵力不足一千六，不可再分','Too few men to split (needs 1,600)'));return null;}
 const h=u.n/2;u.n=h;u.nMax/=2;const a=u.face+PI/2;
 const v=spawn(u.side,u.kind,h,u.x/TS,u.y/TS,{fm:u.fm,morale:u.morale,stam:u.stam,face:u.face,hold:u.hold,gear:u.gear});
 v.nMax=u.nMax;v.r=u.r;v.x=u.x+Math.cos(a)*18;v.y=u.y+Math.sin(a)*18;u.x-=Math.cos(a)*18;u.y-=Math.sin(a)*18;
 if(!pass(tileIdx(v.x,v.y))){v.x=u.x;v.y=u.y;}return v;}
function split(u){const v=splitOff(u);if(v)G.sel.push(v);}
/* ---------- 列阵战术：两翼包抄、绕后夹击、侧翼包抄 ---------- */
const TAC_ZH={wings:'两翼包抄',rear:'绕后夹击',side:'侧翼包抄'},TAC_EN={wings:'Double Envelopment',rear:'Rear Assault',side:'Flanking Attack'},TAC=Object.assign({},TAC_ZH);
function tactic(mode,e){
 let s=selOK().filter(u=>u.type!=='liang');if(!s.length){msg(tr('先点选我军军阵','Select one of your units first'));return;}
 s.sort((a,b)=>dist(a,e)-dist(b,e));let front=null,mv;
 if(s.length===1){const u=s[0],v=splitOff(u);if(!v)return;G.sel.push(v);if(mode==='wings')mv=[u,v];else{front=u;mv=[v];}}
 else if(mode==='wings')mv=s;else{front=s[0];mv=s.slice(1);}
 let cx=0,cy=0;for(const u of mv){cx+=u.x;cy+=u.y;}const a=front?ang(e,front):Math.atan2(cy/mv.length-e.y,cx/mv.length-e.x);
 const okSide=(u,sd)=>{const R=e.r+u.r+90,i=tileIdx(cl(e.x+Math.cos(a+sd*PI/2)*R,0,WW-1),cl(e.y+Math.sin(a+sd*PI/2)*R,0,WH-1));return pass(i,u)&&!G.gap[i];};
 mv.sort((p,q)=>angDiff(a,ang(e,p))-angDiff(a,ang(e,q)));
 mv.forEach((u,j)=>{let sd=mode==='wings'||mv.length>1?(j<mv.length/2?-1:1):(angDiff(a,ang(e,u))<0?-1:1);
  if(mv.length===1&&mode==='wings')sd=1;if(!okSide(u,sd)&&okSide(u,-sd)&&!(mode==='wings'&&mv.length>1))sd=-sd;
  const pts=mode==='rear'?[{da:sd*1.9,R:95},{da:PI,R:42}]:[{da:sd*PI/2,R:42}];
  u.man={tg:e,a,pts,mode};u.hold=false;u.target=null;u.ordered=false;u.bomb=null;u.make=null;u.build=null;u.path=[];u.state='move';if(u.hidden)u.ambushT=RU.hold.ambushOrderTime;});
 if(front){front.path=[];front.target=null;front.ordered=false;front.march=false;front.bomb=null;
  if(dist(front,e)>e.r+front.r+60){front.hold=false;front.state='move';front.man={tg:e,a,pts:[{da:0,R:-10}],hold:true};}else{front.man=null;front.hold=true;front.state='idle';front.face=ang(front,e);}ack([front],'守');}
 ack(mv,mode==='wings'?'包抄':mode==='rear'?'绕后':'侧击');sfx('move');ring(e.x,e.y,ZHU);
 use('tac',mode);msg(tr(TAC[mode]+'：'+(front?front.name+'逼近敌前镇守，':'')+(mode==='wings'?'分兵左右两翼':mode==='rear'?'后军绕出敌后':'后军迂回侧翼')+'，合击敌'+e.name,TAC[mode]+': '+(front?front.name+' pins the enemy front; ':'')+(mode==='wings'?'wings swing out left and right':mode==='rear'?'the rest circle behind':'the rest wheel onto the flank')+' to strike '+e.name));}
function tacAt(w){const mode=G.tacMode;G.tacMode=null;const e=pickUnit(w.x,w.y,3-ME);if(!e){msg(tr('须点选一支看得见的敌军','Pick a visible enemy unit'),'',ME);return;}act('tactic',[mode,e.id]);}
function merge(s){if(s.length<2){msg(tr('合兵需选中两阵以上同种军阵','To merge, select two or more units of the same kind'));return;}const a=s[0];let done=0;
 for(const b of s.slice(1)){if(b.kind!==a.kind||b.general||dist(a,b)>150)continue;const t=a.n+b.n;a.morale=(a.morale*a.n+b.morale*b.n)/t;a.stam=(a.stam*a.n+b.stam*b.n)/t;a.n=t;a.nMax+=b.nMax;b.alive=false;done++;}
 if(!done)msg(tr('需同种军阵且相距不远，方可合兵','Only nearby units of the same kind can merge'));else{G.units=G.units.filter(u=>u.alive);G.sel=[a];}}
function fireSim(w){
 const arch=selOK().filter(u=>u.type==='nu');
 if(!arch.length){msg(tr('火攻需选中弩手','Fire attacks need crossbowmen selected'));return;}
 if(G.weather==='rain'){msg(tr('雨中火不可发','Fire will not catch in the rain'));return;}
 const i=tileIdx(w.x,w.y);if(!flam(i)){msg(tr('此地无草木营帐可燃（林地、敌营可火攻）','Nothing to burn here (target forest or an enemy camp)'));return;}
 for(const u of arch){if(u.fireCd>0||Math.hypot(u.x-w.x,u.y-w.y)>rangeOf(u)*1.3)continue;u.fireCd=25;volley(u,w,true);startFire(i);use('fire');quote(G.windStr>1?'wind':'fire');return;}
 msg(tr('弩手距离太远，或火箭尚未备妥','Crossbowmen out of range, or fire arrows not ready'));
}
function cmdSim(c){
 const s=selOK();if(!s.length)return;
 if(c==='hold'){const on=!s.every(u=>u.hold);for(const u of s){u.man=null;u.hold=on;if(on){u.path=[];u.target=null;u.ordered=false;u.state='idle';u.march=false;}}}
 else if(c==='stop')for(const u of s){u.man=null;u.bomb=null;u.make=null;u.build=null;u.path=[];u.target=null;u.ordered=false;u.state='idle';u.march=false;}
 else if(c==='split')s.forEach(split);
 else if(c==='merge')merge(s);
 else if(c==='march'){const on=!s.every(u=>u.march);for(const u of s)u.march=on&&u.stam>10;if(on)quote('march');}
 else if(c==='ram'||c==='ladder'||c==='cata'){let n=0;for(const u of s){
   if(u.type==='qi'){msg(tr('骑兵不能携攻城器','Cavalry cannot carry siege engines'));continue;}if(c!=='cata'&&u.type==='nu'){msg(tr('弩手只可操发石车','Crossbowmen can only work trebuchets'));continue;}
   u.hold=true;u.path=[];u.target=null;u.ordered=false;u.state='idle';u.march=false;u.build=null;u.bomb=null;u.gear=null;u.make={g:c,t:0};n++;}
  if(n)msg(tr('就地赶造'+GN[c]+'，约'+GT[c]+'息','Building a '+GN[c]+' on the spot, about '+GT[c]+' s'));}
 else if(TAC[c]){G.tacMode=c;G.fireMode=false;msg(tr(TAC[c]+'：'+(touchy?'轻点':'点选')+'要合击的敌军',TAC[c]+': '+(touchy?'tap':'click')+' the enemy to strike'));}
 else if(c==='nogear'){for(const u of s){u.gear=null;u.make=null;u.bomb=null;}}
 else if(c==='build'){for(const u of s){const i=tileIdx(u.x,u.y),t=G.map[i];
   if(u.type==='qi'){msg(tr('骑兵不可筑楼','Cavalry cannot build towers'));continue;}
   if(!(t===PLAIN||t===CAMP||t===BURNT||t===HILL||t===ROAD)){msg(tr(TNAME[t]+'之上不可筑楼','Cannot build a tower on '+TNAME[t]));continue;}
   if(G.tower[i]>=3){msg(tr('此处箭楼已有三层','This tower already has three storeys'));continue;}
   u.hold=true;u.path=[];u.target=null;u.ordered=false;u.state='idle';u.march=false;u.build={i,t:0};}
  if(s.some(u=>u.build))msg(tr('就地筑楼：每层约十四息，遇敌接战则停工','Building a tower: about 14 s per storey; work stops in combat'));}
 else if(c==='fire'){G.fireMode=!G.fireMode;if(G.fireMode)msg(tr('点选林地或敌营，发火箭','Click a forest or enemy camp to loose fire arrows'));}
 else if(FM[c])for(const u of s)u.fm=c;
 if(c!=='fire'&&!TAC[c])use(c);
}

/* ---------- 墨迹特效 ---------- */
function splat(x,y){for(let i=0;i<3;i++){const a=Math.random()*TAU,v=20+Math.random()*50;G.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:.35+Math.random()*.3,r:1+Math.random()*2.4});}}
function volley(u,t,fire){if(NET.role==='host'&&(u.side===2||u.vis||t.side===2))fx([0,Math.round(u.x),Math.round(u.y),Math.round(t.x),Math.round(t.y),fire?1:0]);const n=fire?3:5;for(let i=0;i<n;i++){const j=u.r*.7,k=(t.r||10)*.7;G.arrows.push({x0:u.x+(Math.random()-.5)*j*2,y0:u.y+(Math.random()-.5)*j*2,x1:t.x+(Math.random()-.5)*k*2,y1:t.y+(Math.random()-.5)*k*2,t:-i*.05,d:.45,fire});}}
function ring(x,y,c){if(ACT!==ME)return;G.rings.push({x,y,c,t:0});}
function stain(x,y,r){fx([4,Math.round(x),Math.round(y),Math.round(r)]);const c=G.gctx;if(!c)return;c.save();for(let i=0;i<9;i++){const a=Math.random()*TAU,d=Math.random()*r;c.fillStyle='rgba(30,27,24,'+(.05+Math.random()*.1)+')';c.beginPath();c.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,3+Math.random()*r*.5,0,TAU);c.fill();}
 c.strokeStyle='rgba(30,27,24,.5)';c.lineWidth=1.2;c.beginPath();c.moveTo(x-6,y+4);c.lineTo(x+7,y-3);c.moveTo(x+2,y-8);c.lineTo(x-1,y+6);c.stroke();c.restore();if(G3)G3.touch(x,y,r*2+6);}

/* ---------- 水墨地形 ---------- */
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function paintGround(){
 const cv=G.ground=mkCanvas(WW,WH),x=G.gctx=cv.getContext('2d'),R=rng32(G.M.seed*7+3),m=G.map;
 x.fillStyle=G3?'#e9e2ce':PAPER;x.fillRect(0,0,WW,WH);
 if(G3)for(let i=0;i<120;i++){const px=R()*WW,py=R()*WH,r=90+R()*260,g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,['rgba(140,156,104,.17)','rgba(196,160,104,.15)','rgba(255,250,234,.26)','rgba(118,140,120,.11)'][R()*4|0]);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 else for(let i=0;i<150;i++){const px=R()*WW,py=R()*WH,r=120+R()*320,g=x.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,R()<.5?'rgba(120,104,78,.06)':'rgba(255,251,238,.12)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 x.strokeStyle='rgba(90,78,58,.07)';x.lineWidth=.7;x.beginPath();
 for(let i=0;i<2800;i++){const px=R()*WW,py=R()*WH,a=R()*TAU,l=4+R()*14;x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);}x.stroke();
 const each=(fn)=>{for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++)fn(m[ty*MW+tx],(tx+.5)*TS,(ty+.5)*TS,tx,ty);};
 const trace=p=>{x.beginPath();p.forEach((q,i)=>{const px=(q[0]+.5)*TS,py=(q[1]+.5)*TS;if(i)x.lineTo(px,py);else x.moveTo(px,py);});};
 x.lineJoin='round';x.lineCap='round';
 // 道路：枯笔
 for(const p of G.roadLines){trace(p);x.strokeStyle='rgba(143,106,63,.2)';x.lineWidth=9;x.stroke();
  for(let k=0;k<3;k++){x.save();x.translate((R()-.5)*5,(R()-.5)*5);trace(p);x.strokeStyle='rgba(110,80,46,'+(.22+R()*.2)+')';x.lineWidth=.8+R();x.setLineDash([6+R()*14,3+R()*9]);x.lineDashOffset=R()*30;x.stroke();x.restore();}x.setLineDash([]);}
 // 水：留白
 for(const p of G3?[]:G.riverLines){trace(p);x.strokeStyle='rgba(47,77,102,.10)';x.lineWidth=TS*3.1;x.stroke();x.strokeStyle='rgba(47,77,102,.13)';x.lineWidth=TS*2.6;x.stroke();
  x.strokeStyle='#f2eee1';x.lineWidth=TS*2.2;x.stroke();
  x.strokeStyle='rgba(47,77,102,.4)';x.lineWidth=1;
  for(let i=0;i<p.length-1;i++){const ax=(p[i][0]+.5)*TS,ay=(p[i][1]+.5)*TS,bx=(p[i+1][0]+.5)*TS,by=(p[i+1][1]+.5)*TS,L=Math.hypot(bx-ax,by-ay),ux=(bx-ax)/L,uy=(by-ay)/L,n=L/9|0;
   for(let k=0;k<n;k++){const f=R(),o=(R()-.5)*TS*1.9,l=10+R()*18,px=ax+(bx-ax)*f-uy*o,py=ay+(by-ay)*f+ux*o;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+ux*l/2-uy*3,py+uy*l/2+ux*3,px+ux*l,py+uy*l);x.stroke();}}}
 if(G.tilePaint){const link=pred=>{x.beginPath();for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){if(!pred(m[ty*MW+tx]))continue;const cx=(tx+.5)*TS,cy=(ty+.5)*TS;x.moveTo(cx,cy);x.lineTo(cx+.01,cy);
    for(const[ox,oy]of[[1,0],[0,1],[1,1],[-1,1]]){const nx=tx+ox,ny=ty+oy;if(nx<0||nx>=MW||ny>=MH||!pred(m[ny*MW+nx]))continue;x.moveTo(cx,cy);x.lineTo(cx+ox*TS,cy+oy*TS);}}};
  link(t=>t===ROAD||t===GATE||t===FORD);x.strokeStyle='rgba(143,106,63,.2)';x.lineWidth=9;x.stroke();x.strokeStyle='rgba(110,80,46,.42)';x.lineWidth=1.2;x.setLineDash([7,6]);x.stroke();x.setLineDash([]);
  if(!G3){link(t=>t===RIVER||t===FORD);x.strokeStyle='rgba(47,77,102,.12)';x.lineWidth=TS*1.95;x.stroke();x.strokeStyle='#f2eee1';x.lineWidth=TS*1.4;x.stroke();
  x.strokeStyle='rgba(47,77,102,.4)';x.lineWidth=1;each((t,cx,cy)=>{if(t!==RIVER)return;for(let k=0;k<2;k++){const px=cx+(R()-.5)*30,py=cy+(R()-.5)*30,l=10+R()*14;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+5,py+l/2,px-1,py+l);x.stroke();}});}}
 if(G3){for(const[w,c]of[[1.7,'rgba(120,104,72,.14)'],[1.3,'rgba(96,84,60,.25)']])each((t,cx,cy)=>{if(t!==RIVER&&t!==FORD)return;x.fillStyle=c;x.beginPath();x.arc(cx,cy,TS*w*.42,0,TAU);x.fill();});}
 each((t,cx,cy)=>{if(t!==FORD)return;x.strokeStyle='rgba(143,106,63,.55)';x.lineWidth=1.3;for(let k=0;k<4;k++){const px=cx+(R()-.5)*32,py=cy+(R()-.5)*32;x.beginPath();x.moveTo(px-6,py);x.lineTo(px+6,py+(R()-.5)*2);x.stroke();}
  x.fillStyle='rgba(60,58,54,.5)';for(let k=0;k<3;k++){x.beginPath();x.arc(cx+(R()-.5)*30,cy+(R()-.5)*30,1.5+R()*1.5,0,TAU);x.fill();}});
 // 沮泽
 each((t,cx,cy)=>{if(t!==MARSH)return;x.strokeStyle='rgba(52,74,66,.45)';x.lineWidth=1;for(let k=0;k<6;k++){const px=cx+(R()-.5)*36,py=cy+(R()-.5)*36;x.beginPath();x.moveTo(px-5,py);x.lineTo(px+5,py);x.moveTo(px-1,py);x.lineTo(px-3,py-6);x.moveTo(px+1,py);x.lineTo(px+3,py-5);x.stroke();}});
 // 营垒底色
 each((t,cx,cy)=>{if(t!==CAMP)return;const g=x.createRadialGradient(cx,cy,2,cx,cy,TS*1.2);g.addColorStop(0,'rgba(143,106,63,.07)');g.addColorStop(1,'rgba(143,106,63,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,TS*1.2,0,TAU);x.fill();});
 // 山影、林荫：立体之物另绘，地面只留淡墨
 each((t,cx,cy)=>{if(t!==HILL&&t!==CLIFF&&t!==FOREST)return;const g=x.createRadialGradient(cx,cy,4,cx,cy,TS*1.15);g.addColorStop(0,t===CLIFF?'rgba(34,36,38,.3)':t===FOREST?'rgba(28,44,36,.13)':'rgba(58,60,58,.12)');g.addColorStop(1,'rgba(58,60,58,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,TS*1.15,0,TAU);x.fill();});
 // 小地图：俯视
 const mc=G.mini=mkCanvas(180,114),mx=mc.getContext('2d');mx.drawImage(cv,0,0,180,114);const ms=180/WW;
 if(G3)each((t,cx,cy)=>{if(t!==RIVER&&t!==FORD)return;mx.fillStyle=t===FORD?'#d9d0b4':'#a9bcc0';mx.fillRect((cx-TS/2)*ms,(cy-TS/2)*ms,TS*ms+.5,TS*ms+.5);});
 each((t,cx,cy,tx,ty)=>{const col=t===FOREST?'rgba(28,44,36,.5)':t===HILL?'rgba(60,62,60,'+(.14+.13*G.elev[ty*MW+tx])+')':t===CLIFF?'rgba(24,24,24,.8)':t===WALL||t===GATE?'#22201d':null;if(!col)return;mx.fillStyle=col;mx.fillRect((cx-TS/2)*ms,(cy-TS/2)*ms,TS*ms+.5,TS*ms+.5);});
}
function paintRubble(i){const c=G.gctx;if(!c)return;const p=cen(i);if(G3)G3.touch(p.x,p.y,30);c.fillStyle='rgba(226,219,200,.9)';c.beginPath();c.arc(p.x,p.y,23,0,TAU);c.fill();
 for(let k=0;k<14;k++){c.fillStyle=k%3?'rgba(120,104,80,.8)':'rgba(34,32,29,.8)';const px=p.x+(Math.random()-.5)*36,py=p.y+(Math.random()-.5)*36,r=2+Math.random()*4;c.fillRect(px,py,r*1.4,r);}}
function paintBurnt(i){const c=G.gctx;if(!c)return;const p=cen(i);if(G3)G3.touch(p.x,p.y,32);c.fillStyle='rgba(226,219,200,.82)';c.beginPath();c.arc(p.x,p.y,25,0,TAU);c.fill();
 for(let k=0;k<9;k++){c.fillStyle='rgba(32,29,26,'+(.12+Math.random()*.22)+')';c.beginPath();c.arc(p.x+(Math.random()-.5)*36,p.y+(Math.random()-.5)*36,3+Math.random()*7,0,TAU);c.fill();}
 c.strokeStyle='rgba(30,26,22,.7)';c.lineWidth=1.2;for(let k=0;k<4;k++){const px=p.x+(Math.random()-.5)*30,py=p.y+(Math.random()-.5)*30;c.beginPath();c.moveTo(px,py);c.lineTo(px+(Math.random()-.5)*3,py-6);c.stroke();}}

/* ---------- 2.5D 投影：斜俯视，纵深压缩，地势抬升 ---------- */
const K=.62,HS=15;let NOW=0;
/* 立体画面（src/gl.js）：G3 非空即启用；设备不支持、出错或玩家选“平面”时为空，走下面原有的 2.5D 画法。 */
let G3=null,g3Bad=false;
function g3Off(){G3=null;g3Bad=true;try{$('gl').hidden=true;}catch(e){}if(G){paintGround();buildProps();}}
function g3Init(){const want=D.gfx!==2&&!g3Bad&&typeof ZLGL!=='undefined'&&!(typeof window!=='undefined'&&window.__TEST);
 if(!want){G3=null;try{$('gl').hidden=true;}catch(e){}return;}
 if(!g3Init.inst){try{const cv=$('gl');g3Init.inst=ZLGL.create(cv,{TS,MW,MH,INK,UT,layout,rangeOf,bombR,visionOf,dark,hour:hourOf,me:()=>ME,touch:()=>touchy,
   T:{PLAIN,HILL,FOREST,RIVER,FORD,ROAD,WALL,GATE,CAMP,BURNT,MARSH,CLIFF,RUBBLE}});if(g3Init.inst)cv.addEventListener('webglcontextlost',e=>{e.preventDefault();g3Off();});}catch(e){console.warn('立体画面不可用，改用平面画法：',e);}
  if(!g3Init.inst){g3Bad=true;G3=null;try{$('gl').hidden=true;}catch(e){}return;}}
 G3=g3Init.inst;$('gl').hidden=false;}
function g3Load(){if(!G3)return;try{G3.load(G);}catch(e){console.warn('立体画面出错，改用平面画法：',e);g3Off();}}
// 镜头：cam.x / cam.y / cam.z 含义不变（左上角与缩放），立体画面取其中心为焦点
const focus=()=>({x:cam.x+W/cam.z/2,y:cam.y+H/cam.z/K/2}),lookAt=(x,y)=>{cam.x=x-W/cam.z/2;cam.y=y-H/cam.z/K/2;};
const zMin=()=>G3?Math.max(.36,Math.min(.62,W/WW)):.45,zMax=()=>G3?2.3:1.6;
const plane=(sx,sy)=>G3?G3.plane(sx,sy):{x:cam.x+sx/cam.z,y:cam.y+sy/cam.z/K};
// 以屏幕一点为锚：a 点下的地面移到 b 点，同时缩放 r 倍（双指、滚轮、单指拖动同用）
function grab(ax,ay,bx,by,r){if(G3)setCam();const a=plane(ax,ay);if(r!==1){const f=focus();cam.z=cl(cam.z*r,zMin(),zMax());lookAt(f.x,f.y);}if(G3)setCam();const b=plane(bx,by);cam.x+=cl(a.x-b.x,-600,600);cam.y+=cl(a.y-b.y,-600,600);}
function glide(x,y){GLD={x,y};FLV=null;}
function setCam(){const f=focus(),mx=Math.min(WW/2,W/cam.z*.36),my=Math.min(WH/2,H/cam.z/K*.27);lookAt(cl(f.x,mx,WW-mx),cl(f.y,my,WH-my*.35));const q=focus();G3.camera(W,H,q.x,q.y+VIEWSH/cam.z,cam.z);}
let VIEWSH=0,PANH=0,MOB=false,multi=false,GLD=null,FLV=null;   // 底部命令栏遮住的一半高度：画面中心相应上移
function buildHeights(){const hv=G.hv;for(let i=0;i<MW*MH;i++)hv[i]=G.map[i]===HILL?G.elev[i]:0;}
function hillH(x,y){const fx=x/TS-.5,fy=y/TS-.5,x0=Math.floor(fx),y0=Math.floor(fy),ax=fx-x0,ay=fy-y0,hv=G.hv;
 const a=cl(y0,0,MH-1)*MW,b=cl(y0+1,0,MH-1)*MW,l=cl(x0,0,MW-1),r=cl(x0+1,0,MW-1);
 return((hv[a+l]*(1-ax)+hv[a+r]*ax)*(1-ay)+(hv[b+l]*(1-ax)+hv[b+r]*ax)*ay)*HS;}
function hpx(x,y){if(G3)return G3.h(cl(x,0,WW-1),cl(y,0,WH-1));const h=hillH(x,y),i=tileIdx(x,y);let s=G.map[i]===WALL||G.ramp[i]?2:0;const tw=G.tower[i];if(tw)s=Math.max(s,G.elev[i],1)+tw;return Math.max(h,s*HS);}
const SPR={};
function sprites(){if(SPR.tree)return;const R=rng32(977);
 const mk=(w,h,ox,oy,fn)=>{const cv=mkCanvas(w,h),x=cv.getContext('2d');x.translate(ox,oy);x.lineCap='round';x.lineJoin='round';fn(x);return{cv,ox,oy};};
 // 树：点叶与松
 SPR.tree=[];for(let v=0;v<8;v++)SPR.tree.push(mk(30,36,15,33,x=>{const lean=(R()-.5)*4,ht=16+R()*8;
  x.strokeStyle='rgba(30,26,22,.75)';x.lineWidth=1.3;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(lean*.3,-ht*.5,lean,-ht);x.stroke();
  if(v%3===0){for(let j=0;j<4;j++){const yy=-ht*(.45+j*.2),w=9-j*1.9;x.strokeStyle='rgba(24,40,32,'+(.6+R()*.3)+')';x.lineWidth=2.6-j*.3;x.beginPath();x.moveTo(lean*.6-w,yy+2);x.quadraticCurveTo(lean*.6,yy-3,lean*.6+w,yy+2);x.stroke();}}
  else for(let j=0;j<6;j++){x.fillStyle='rgba(28,44,36,'+(.4+R()*.4)+')';x.beginPath();x.ellipse(lean+(R()-.5)*11,-ht+2-(R()*7)+j*.6,3.5+R()*4,2.6+R()*2.4,0,0,TAU);x.fill();}}));
 // 山：层峦。前三款为天际线（浓墨勾脊），后三款为山腹（淡墨皴擦）
 SPR.mound={};for(let e=1;e<=3;e++){SPR.mound[e]=[];const Hh=e*HS;for(let v=0;v<6;v++){const sky=v<3;SPR.mound[e].push(mk(104,Hh+52,52,Hh+30,x=>{
  const l=-44-R()*4,r=44+R()*4,a=-20-R()*6,b=18+R()*7,pk=sky?4+R()*(3+e*2.5):1+R()*2,px=(R()-.5)*14;
  const path=()=>{x.beginPath();x.moveTo(l,14);x.quadraticCurveTo(l+8,-Hh*.6,a,-Hh);x.quadraticCurveTo(px-6,-Hh-pk*.4,px,-Hh-pk);x.quadraticCurveTo(px+7,-Hh-pk*.3,b,-Hh);x.quadraticCurveTo(r-8,-Hh*.5,r,14);x.lineTo(r,20);x.lineTo(l,20);x.closePath();};
  let g=x.createLinearGradient(0,-Hh-pk,0,20);g.addColorStop(0,'rgba(230,223,204,1)');g.addColorStop(.72,'rgba(230,223,204,1)');g.addColorStop(1,'rgba(230,223,204,0)');path();x.fillStyle=g;x.fill();
  g=x.createLinearGradient(0,-Hh-pk,0,14);g.addColorStop(0,'rgba(44,48,48,'+(sky?.42:.2)+')');g.addColorStop(.55,'rgba(70,74,74,.1)');g.addColorStop(1,'rgba(70,74,74,0)');path();x.fillStyle=g;x.fill();
  g=x.createLinearGradient(l,0,r,0);g.addColorStop(0,'rgba(255,250,236,.1)');g.addColorStop(1,'rgba(36,38,40,.13)');path();x.fillStyle=g;x.fill();
  const ridge=(al,lw)=>{x.strokeStyle='rgba(24,23,21,'+al+')';x.lineWidth=lw;x.beginPath();x.moveTo(l+3,6);x.quadraticCurveTo(l+8,-Hh*.6,a,-Hh);x.quadraticCurveTo(px-6,-Hh-pk*.4,px,-Hh-pk);x.quadraticCurveTo(px+7,-Hh-pk*.3,b,-Hh);x.quadraticCurveTo(r-8,-Hh*.5,r-4,4);x.stroke();};
  if(sky){ridge(.8,1.5+R());x.setLineDash([9,4,3,6]);ridge(.35,2.6);x.setLineDash([]);}else ridge(.22,1);
  x.strokeStyle='rgba(24,23,21,'+(sky?.4:.26)+')';x.lineWidth=.9;for(let j=0;j<4+e;j++){const sx=a+(b-a)*R(),sy=-Hh+3+R()*Hh*.7;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+3+R()*5,sy+5+R()*7);x.stroke();}
  x.fillStyle='rgba(22,34,28,.55)';for(let j=0;j<(sky?2+e:1);j++){x.beginPath();x.ellipse(a+(b-a)*R(),-Hh-1+R()*5,1.6+R()*1.4,1.1,0,0,TAU);x.fill();}}));}}
 // 绝壁：斧劈皴
 SPR.cliff=[];for(let v=0;v<5;v++){const Hh=36+R()*16;SPR.cliff.push(mk(84,Hh+34,42,Hh+22,x=>{
  const w=22+R()*10,p1=-6+(R()-.5)*10,p2=p1+10+R()*8,h2=Hh*(.62+R()*.2);
  const path=()=>{x.beginPath();x.moveTo(-w-8,10);x.lineTo(-w,-Hh*.35);x.lineTo(p1-6,-Hh*.86);x.lineTo(p1,-Hh);x.lineTo(p1+5,-Hh*.8);x.lineTo(p2-3,-h2*.92);x.lineTo(p2,-h2);x.lineTo(p2+6,-h2*.7);x.lineTo(w,-Hh*.25);x.lineTo(w+8,10);x.lineTo(w+6,16);x.lineTo(-w-6,16);x.closePath();};
  let g=x.createLinearGradient(0,-Hh,0,16);g.addColorStop(0,'rgba(226,219,200,1)');g.addColorStop(.8,'rgba(226,219,200,1)');g.addColorStop(1,'rgba(226,219,200,0)');path();x.fillStyle=g;x.fill();
  g=x.createLinearGradient(0,-Hh,0,12);g.addColorStop(0,'rgba(26,28,30,.72)');g.addColorStop(.45,'rgba(50,54,56,.34)');g.addColorStop(1,'rgba(60,64,66,.04)');path();x.fillStyle=g;x.fill();
  x.strokeStyle='rgba(18,18,17,.9)';x.lineWidth=1.8;x.beginPath();x.moveTo(-w-4,2);x.lineTo(-w,-Hh*.35);x.lineTo(p1-6,-Hh*.86);x.lineTo(p1,-Hh);x.lineTo(p1+5,-Hh*.8);x.lineTo(p2-3,-h2*.92);x.lineTo(p2,-h2);x.lineTo(p2+6,-h2*.7);x.lineTo(w,-Hh*.25);x.lineTo(w+5,0);x.stroke();
  x.strokeStyle='rgba(18,18,17,.5)';for(let j=0;j<14;j++){const sx=-w+R()*w*2,sy=-Hh*(.1+R()*.75);if(sy<-Hh+Math.abs(sx-p1)*1.6)continue;x.lineWidth=.7+R()*1.6;x.beginPath();x.moveTo(sx,sy);x.lineTo(sx+1+R()*4,sy+8+R()*10);x.stroke();}
  x.fillStyle='rgba(22,34,28,.6)';for(let j=0;j<3;j++){x.beginPath();x.ellipse(p1+(R()-.5)*20,-Hh*(.5+R()*.4),2.4,1.5,0,0,TAU);x.fill();}}));}
 SPR.tent=[];for(let v=0;v<3;v++)SPR.tent.push(mk(30,24,15,21,x=>{const w=9+R()*3,h=12+R()*3;x.fillStyle='rgba(240,234,218,.96)';x.strokeStyle='rgba(40,34,28,.75)';x.lineWidth=1.1;
  x.beginPath();x.moveTo(-w,0);x.lineTo(-2,-h);x.lineTo(w*.6,-h+1);x.lineTo(w,0);x.closePath();x.fill();x.stroke();x.fillStyle='rgba(60,50,40,.35)';x.beginPath();x.moveTo(-2,-h);x.lineTo(1,0);x.lineTo(-w,0);x.closePath();x.fill();}));
}
function buildProps(){sprites();buildHeights();const R=rng32(G.M.seed*13+5),m=G.map,P=[];
 const wl=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH&&(m[y*MW+x]===WALL||m[y*MW+x]===GATE);
 for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx,t=m[i],cx=(tx+.5)*TS,cy=(ty+.5)*TS;
  if(t===HILL){const e=G.elev[i],sky=ty===0||G.hv[i-MW]<e;P.push({k:ty*TS+R(),type:'s',i,x:cx+(R()-.5)*8,sy:cy*K,s:SPR.mound[e][(sky?0:3)+(R()*3|0)]});}
  else if(t===CLIFF){const n=1+(R()<.55?1:0);for(let j=0;j<n;j++){const py=cy+(R()-.5)*26;P.push({k:py,type:'s',i,x:cx+(R()-.5)*26,sy:py*K,s:SPR.cliff[R()*SPR.cliff.length|0]});}}
  else if(t===FOREST){const n=4+(R()*3|0);for(let j=0;j<n;j++){const px=cx+(R()-.5)*38,py=cy+(R()-.5)*38;P.push({k:py,type:'t',i,x:px,sy:py*K-hillH(px,py),s:SPR.tree[R()*SPR.tree.length|0]});}}
  else if(t===CAMP&&!G.ramp[i]&&!G.tower[i]&&R()<.13){const px=cx+(R()-.5)*14,py=cy+(R()-.5)*14;P.push({k:py,type:'s',i,x:px,sy:py*K,s:SPR.tent[R()*3|0]});}
  if(t===WALL)P.push({k:ty*TS,type:'w',i,tx,ty,L:wl(tx-1,ty),R:wl(tx+1,ty),U:wl(tx,ty-1),D:wl(tx,ty+1)});
  if(G.ramp[i])P.push({k:ty*TS-.5,type:'r',i,tx,ty});}
 P.sort((a,b)=>a.k-b.k);G.props=P;}
// 立方块：顶面 + 朝向观者的立面
function block(c,x0,x1,y0,y1,h,top,face,line){const ty=y0*K-h,fy=y1*K-h;
 c.fillStyle=face;c.fillRect(x0,fy,x1-x0,h);c.fillStyle=top;c.fillRect(x0,ty,x1-x0,fy-ty);
 if(line){c.strokeStyle=line;c.lineWidth=1.2;c.strokeRect(x0,ty,x1-x0,fy-ty);c.beginPath();c.moveTo(x0,fy);c.lineTo(x0,fy+h);c.moveTo(x1,fy);c.lineTo(x1,fy+h);c.stroke();}}
const WT=TS*.56,WALLH=2*HS;
function drawWall(c,p){const x0=p.tx*TS,y0=p.ty*TS,cx=x0+TS/2,cy=y0+TS/2,h=WALLH,top='#c4b491',face='#8c7757';
 const seg=(ax,bx,ay,by)=>{block(c,ax,bx,ay,by,h,top,face,'#22201d');
  c.fillStyle='rgba(34,32,29,.34)';const fy=by*K-h;for(let k=ax+3;k<bx-4;k+=9){c.fillRect(k,fy+5+((k*7)%3)*5,6,1.2);c.fillRect(k+4,fy+16+((k*5)%3)*3,5,1.2);}
  c.fillStyle='#22201d';for(let k=ax+2;k<bx-3;k+=7)c.fillRect(k,fy-3,4,3);};
 if(p.U||p.D||!(p.L||p.R))seg(cx-WT/2,cx+WT/2,p.U?y0:cy-WT/2,p.D?y0+TS:cy+WT/2);
 if(p.L||p.R)seg(p.L?x0:cx-WT/2,p.R?x0+TS:cx+WT/2,cy-WT/2,cy+WT/2);
 const hp=G.shp[p.i];if(hp!==undefined){c.fillStyle='rgba(29,27,25,.3)';c.fillRect(cx-16,cy*K-h-12,32,3);c.fillStyle=ZHU;c.fillRect(cx-16,cy*K-h-12,32*cl(hp/600,0,1),3);}}
function drawRamp(c,p){const x0=p.tx*TS,y0=p.ty*TS;block(c,x0,x0+TS,y0,y0+TS,WALLH,'#d3c6a6','#a9966f',null);
 c.strokeStyle='rgba(60,46,30,.3)';c.lineWidth=.8;c.beginPath();const ty=y0*K-WALLH;for(let k=0;k<4;k++){const o=x0+5+k*10;c.moveTo(o,ty+3);c.lineTo(o+4,ty+TS*K-3);}
 c.moveTo(x0,(y0+TS)*K-WALLH);c.lineTo(x0+TS,(y0+TS)*K-WALLH);c.stroke();}
function drawGate(c,o){const x0=o.tx*TS,y0=o.ty*TS,cx=x0+TS/2,cy=y0+TS/2,hz=(o.tx>0&&G.map[o.i-1]===WALL)||(o.tx<MW-1&&G.map[o.i+1]===WALL),h=WALLH;
 if(o.hp>0){const ax=hz?x0:cx-WT/2,bx=hz?x0+TS:cx+WT/2,ay=hz?cy-WT/2:y0,by=hz?cy+WT/2:y0+TS;
  block(c,ax,bx,ay,by,h,'#6f5a40','#4e3d2b','#1d1b19');const fy=by*K-h;
  if(hz){c.fillStyle='#2a221a';c.fillRect(cx-11,fy+7,22,h-7);c.strokeStyle='#8f6a3f';c.lineWidth=1;c.beginPath();c.moveTo(cx,fy+7);c.lineTo(cx,fy+h);c.stroke();c.fillStyle='#c9a45a';for(const dx of[-6,6])for(const dy of[13,21]){c.fillRect(cx+dx-1,fy+dy,2,2);}}
  // 门楼
  const ty=ay*K-h,my=(ty+fy)/2,rw=(bx-ax)/2+5;c.fillStyle='#8a7353';c.fillRect(cx-rw+6,my-13,rw*2-12,13);c.strokeStyle='#1d1b19';c.lineWidth=1.1;c.strokeRect(cx-rw+6,my-13,rw*2-12,13);
  c.fillStyle='#22201d';c.beginPath();c.moveTo(cx-rw-3,my-12);c.quadraticCurveTo(cx-rw*.5,my-15,cx,my-24);c.quadraticCurveTo(cx+rw*.5,my-15,cx+rw+3,my-12);c.closePath();c.fill();
  if(o.hp<o.max){c.fillStyle='rgba(29,27,25,.3)';c.fillRect(cx-16,my-32,32,3);c.fillStyle=ZHU;c.fillRect(cx-16,my-32,32*o.hp/o.max,3);}}
 else{c.strokeStyle='rgba(60,46,30,.85)';c.lineWidth=3.5;c.beginPath();const gy=cy*K;if(hz){c.moveTo(x0+3,gy);c.lineTo(x0+6,gy-13);c.moveTo(x0+TS-3,gy);c.lineTo(x0+TS-7,gy-10);}else{c.moveTo(cx-6,y0*K+2);c.lineTo(cx-3,y0*K-10);c.moveTo(cx+5,(y0+TS)*K);c.lineTo(cx+2,(y0+TS)*K-12);}c.stroke();}}
function drawTower(c,i){const lv=G.tower[i],p=cen(i),base=Math.max(G.map[i]===WALL||G.ramp[i]?2:0,G.elev[i])*HS,top=(Math.max(G.map[i]===WALL||G.ramp[i]?2:0,G.elev[i],1)+lv)*HS,gy=p.y*K;
 c.strokeStyle='#1d1b19';c.lineWidth=1.3;const n=Math.round((top-base)/HS);
 for(let k=0;k<n;k++){const yb=gy-base-k*HS,w=17-k*1.2;c.fillStyle=k%2?'rgba(179,159,125,.9)':'rgba(156,134,99,.9)';c.fillRect(p.x-w,yb-HS,w*2,HS);c.strokeRect(p.x-w,yb-HS,w*2,HS);
  c.beginPath();c.moveTo(p.x-w,yb);c.lineTo(p.x+w,yb-HS);c.moveTo(p.x+w,yb);c.lineTo(p.x-w,yb-HS);c.stroke();}
 const ty=gy-top;c.fillStyle='#b9a781';c.beginPath();c.moveTo(p.x-20,ty+5);c.lineTo(p.x-15,ty-7);c.lineTo(p.x+15,ty-7);c.lineTo(p.x+20,ty+5);c.closePath();c.fill();c.stroke();
 c.fillStyle='#22201d';for(let k=-18;k<16;k+=7)c.fillRect(p.x+k,ty+2,4,3.5);}

/* ---------- 军阵呼应 ---------- */
function hail(us){if(!us.length||ACT!==ME)return;us.forEach((u,j)=>{u.cheerAt=NOW+Math.min(j,8)*.05;if(j<8)G.floats.push({u,txt:'诺',t0:NOW+Math.min(j,8)*.05});});sfx('hail');if(us.some(u=>u.type==='qi'))sfx('hoof');}
function ack(us,txt){if(ACT!==ME)return;us.forEach((u,j)=>{u.ackAt=NOW;if(j<6)G.floats.push({u,txt,t0:NOW});});}

/* ---------- 绘制 ---------- */
let cvEl,ctx,nc,nctx,miniEl,mctx;
const LAY={};
function layout(fm,k,sp){const key=fm+k+'_'+sp;if(LAY[key])return LAY[key];const o=[];
 if(fm==='fang'){const c=Math.ceil(Math.sqrt(k*1.4)),r=Math.ceil(k/c);for(let i=0;i<k;i++)o.push([((r-1)/2-(i/c|0))*sp,((i%c)-(c-1)/2)*sp]);}
 else if(fm==='feng'){const rows=Math.ceil((Math.sqrt(8*k+1)-1)/2);let row=0,i=0;while(i<k){for(let j=0;j<=row&&i<k;j++,i++)o.push([((rows-1)/2-row)*sp,(j-row/2)*sp*.95]);row++;}}
 else if(fm==='yuan'){let i=0,rg=0;while(i<k){const rr=rg*sp,cnt=Math.min(k-i,rg===0?1:Math.floor(TAU*rr/sp));for(let j=0;j<cnt;j++,i++){const a=j/cnt*TAU+rg*.4;o.push([Math.cos(a)*rr,Math.sin(a)*rr]);}rg++;}}
 else{const off=k/8*.7+.5;for(let i=0;i<k;i++){const s=i%2?1:-1,q=i>>1,rk=q%2,d=(q>>1)+rk*.5;o.push([(off-d*.7-rk)*sp,s*(d+.5)*sp*.85]);}}
 return LAY[key]=o;}
const PX=new Float32Array(64),PY=new Float32Array(64),PH=new Float32Array(64),ORD=new Uint8Array(64),HALO='rgba(232,226,208,.92)';
function drawUnit(u){
 const c=ctx,col=u.side===1?INK:QING,ty=u.type,k=ty==='liang'?3:cl(Math.round(u.n/260),3,42),sp=ty==='qi'?11:ty==='nu'?9:ty==='liang'?14:8;
 const L=layout(ty==='liang'?'fang':u.fm,k,sp),cs=Math.cos(u.face),sn=Math.sin(u.face),mv=u.path.length>0,tt=G.t*9;
 const al=u.visA*(u.state==='rout'?.5:u.hidden?.55:1);if(al<=.01)return;c.globalAlpha=al;
 const ux=u.x,uy=u.y*K-hpx(u.x,u.y),ct=NOW-(u.cheerAt===undefined?-9:u.cheerAt),at=NOW-(u.ackAt===undefined?-9:u.ackAt),sel=G.sel.includes(u);
 c.fillStyle=u.hitT>0?'rgba(179,38,30,.18)':'rgba(40,38,34,.11)';c.beginPath();c.ellipse(ux,uy+1,u.r*1.08,u.r*.95*K,0,0,TAU);c.fill();
 if(sel){c.strokeStyle=ZHU;c.lineWidth=1.8;c.setLineDash([7,5]);c.lineDashOffset=-NOW*14;c.beginPath();c.ellipse(ux,uy+1,u.r*1.2+3,(u.r*1.1+3)*K,0,0,TAU);c.stroke();c.setLineDash([]);}
 if(u.build||u.make){c.strokeStyle=ZHE;c.lineWidth=3;c.beginPath();c.ellipse(ux,uy+1,u.r+7,(u.r+7)*K,0,-PI/2,-PI/2+TAU*(u.build||u.make).t);c.stroke();}
 for(let i=0;i<k;i++){let fx=L[i][0],fy=L[i][1];if(mv)fx+=Math.sin(tt+i*1.7)*.9;const wx=u.x+fx*cs-fy*sn,wy=u.y+fx*sn+fy*cs;
  let hop=0;if(ct>0&&ct<1.6){const ph=ct-Math.hypot(fx,fy)*.013;if(ph>0&&ph<.44)hop=Math.sin(ph/.44*PI)*5.5;}
  if(at>0&&at<.3)hop+=Math.sin(at/.3*PI)*2.6;if(mv)hop+=Math.abs(Math.sin(tt*.8+i*2.1))*1.1;
  PX[i]=wx;PY[i]=wy*K-hpx(wx,wy)-hop;PH[i]=hop;}
 for(let i=0;i<k;i++){let j=i;while(j>0&&PY[ORD[j-1]]>PY[i]){ORD[j]=ORD[j-1];j--;}ORD[j]=i;}
 c.fillStyle=col;c.lineCap='round';
 if(ty==='qi'){const hx=cs*4.6,hy=sn*4.6*K;
  for(let q=0;q<k;q++){const i=ORD[q];c.beginPath();c.moveTo(PX[i]-hx,PY[i]-3.5-hy);c.lineTo(PX[i]+hx,PY[i]-3.5+hy-PH[i]*.5);c.moveTo(PX[i],PY[i]-6.5);c.lineTo(PX[i],PY[i]-11);c.strokeStyle=HALO;c.lineWidth=5.6;c.stroke();
   c.strokeStyle=col;c.lineWidth=3.6;c.beginPath();c.moveTo(PX[i]-hx,PY[i]-3.5-hy);c.lineTo(PX[i]+hx,PY[i]-3.5+hy-PH[i]*.5);c.stroke();}
  c.strokeStyle=col;
  c.lineWidth=1;c.beginPath();for(let i=0;i<k;i++){c.moveTo(PX[i]-hx,PY[i]-3-hy);c.lineTo(PX[i]-hx,PY[i]+.5-hy);c.moveTo(PX[i]+hx,PY[i]-3+hy-PH[i]*.5);c.lineTo(PX[i]+hx+cs,PY[i]+.5+hy-PH[i]);
   c.moveTo(PX[i]+1.6,PY[i]-7);c.lineTo(PX[i]+1.6+cs*4,PY[i]-18-PH[i]);}c.stroke();
  c.lineWidth=2.4;c.beginPath();for(let i=0;i<k;i++){c.moveTo(PX[i],PY[i]-6.5);c.lineTo(PX[i],PY[i]-11.5);}c.stroke();}
 else if(ty==='liang'){c.lineWidth=1;for(let i=0;i<k;i++){c.fillStyle=ZHE;c.fillRect(PX[i]-7,PY[i]-9,14,7);c.strokeStyle=INK;c.strokeRect(PX[i]-7,PY[i]-9,14,7);c.beginPath();c.arc(PX[i]-4,PY[i]-1,2.4,0,TAU);c.moveTo(PX[i]+6.4,PY[i]-1);c.arc(PX[i]+4,PY[i]-1,2.4,0,TAU);c.stroke();}}
 else{const bw=ty==='dun'?3:2.6;for(let q=0;q<k;q++){const i=ORD[q];c.beginPath();c.moveTo(PX[i],PY[i]-1.5);c.lineTo(PX[i],PY[i]-6.5);c.strokeStyle=HALO;c.lineWidth=bw+1.9;c.stroke();c.strokeStyle=col;c.lineWidth=bw;c.stroke();}
  c.beginPath();
  if(ty==='ji'){c.lineWidth=.9;for(let i=0;i<k;i++){const r=PH[i]>.5?0:1;c.moveTo(PX[i]+1.7,PY[i]-1);c.lineTo(PX[i]+1.7+cs*4*r,PY[i]-14-PH[i]);}}
  else if(ty==='dun'){c.lineWidth=1;for(let i=0;i<k;i++){c.moveTo(PX[i]-1.8,PY[i]-5);c.lineTo(PX[i]-2.6-cs,PY[i]-10-PH[i]);}c.stroke();c.beginPath();c.lineCap='butt';c.lineWidth=3.4;
   for(let i=0;i<k;i++){const bx=PX[i]+cs*2.8,by=PY[i]+sn*1.4;c.moveTo(bx,by-.5);c.lineTo(bx,by-6-PH[i]*.3);}}
  else{c.lineWidth=1;for(let i=0;i<k;i++){const y0=PY[i]-5-PH[i]*.8,tx=PX[i]+cs*5.5,t2=y0+sn*3;c.moveTo(PX[i],PY[i]-5);c.lineTo(tx,t2);c.moveTo(tx-sn*2.6,t2+cs*2.6*K-1);c.lineTo(tx+sn*2.6,t2-cs*2.6*K-1);}}
  c.stroke();c.lineCap='round';}
 // 旌旗：点将时翻卷
 const g=u.general,fw=g?20:15,fh=g?26:19,py=uy-(g?48:38),wv=Math.sin(NOW*3+u.id)*1.1+(ct>0&&ct<1.3?Math.sin(ct*20)*4.5*(1-ct/1.3):0);
 c.strokeStyle=INK;c.lineWidth=1.4;c.beginPath();c.moveTo(ux,uy-1);c.lineTo(ux,py-2);c.stroke();
 c.fillStyle=ty==='liang'?ZHE:u.side===1?ZHU:QING;c.beginPath();c.moveTo(ux,py);c.lineTo(ux+fw,py+wv);c.lineTo(ux+fw,py+fh+wv);c.lineTo(ux,py+fh);c.closePath();c.fill();
 if(g){c.strokeStyle='#c9a45a';c.lineWidth=1.6;c.stroke();}
 c.fillStyle='#f4efe2';c.font=(g?17:13)+'px '+BRUSH;c.textAlign='center';c.textBaseline='middle';c.fillText(g?(u.side===1?'帅':'将'):UT[u.kind].ch,ux+fw/2,py+fh/2+1+wv/2);
 const st=u.state==='rout'?'溃':u.death?'死':u.man?'抄':u.make?'造':u.build?'筑':u.hidden?'伏':u.hold?'守':u.march&&mv?'疾':'';
 if(st){c.fillStyle=u.state==='rout'||u.death?ZHU:INK;c.font='13px '+BRUSH;c.fillText(st,ux+fw+9,py+8);}
 if(u.gear||u.make){const gg=u.gear||u.make.g,dir=cs>=0?1:-1;c.save();c.translate(ux+dir*(u.r+13),uy+sn*6);c.scale(dir,1);if(!u.gear)c.globalAlpha=al*.4;c.strokeStyle=INK;c.fillStyle=ZHE;c.lineWidth=1.3;
  if(gg==='ram'){c.fillRect(-11,-10,22,7);c.strokeRect(-11,-10,22,7);c.beginPath();c.moveTo(-13,-10);c.lineTo(0,-17);c.lineTo(13,-10);c.stroke();c.lineWidth=3;c.beginPath();c.moveTo(-8,-6.5);c.lineTo(17,-6.5);c.stroke();c.fillStyle=INK;c.beginPath();c.arc(-6,-1.5,2.8,0,TAU);c.arc(6,-1.5,2.8,0,TAU);c.fill();}
  else if(gg==='ladder'){c.beginPath();c.moveTo(-8,0);c.lineTo(3,-26);c.moveTo(-2,0);c.lineTo(9,-26);for(let q=1;q<6;q++){c.moveTo(-8+q*1.85,-q*4.3);c.lineTo(-2+q*1.85,-q*4.3);}c.stroke();}
  else{c.fillRect(-10,-4,20,4);c.strokeRect(-10,-4,20,4);c.beginPath();c.moveTo(-6,-4);c.lineTo(0,-15);c.lineTo(6,-4);c.stroke();c.lineWidth=2;c.beginPath();c.moveTo(-11,-21);c.lineTo(10,-9);c.stroke();c.fillStyle=INK;c.beginPath();c.arc(-11,-21,3,0,TAU);c.fill();}
  c.restore();c.globalAlpha=al;}
 if(ty!=='liang'){const bw=34,bx=ux-bw/2,by=uy+u.r*.95*K+6;c.fillStyle='rgba(29,27,25,.16)';c.fillRect(bx,by,bw,2.2);c.fillRect(bx,by+3.4,bw,2.2);
  c.fillStyle=INK;c.fillRect(bx,by,bw*cl(u.n/u.nMax,0,1),2.2);c.fillStyle=u.morale<35?ZHU:ZHE;c.fillRect(bx,by+3.4,bw*u.morale/100,2.2);}
 c.globalAlpha=1;
}
function drawPoint(c,p){const gy=p.y*K-hpx(p.x,p.y);
 if(p.prog>0){c.strokeStyle=p.side===1?QING:ZHU;c.lineWidth=3;c.beginPath();c.ellipse(p.x,gy,26,26*K,0,-PI/2,-PI/2+TAU*p.prog);c.stroke();}
 c.strokeStyle=INK;c.lineWidth=2;c.beginPath();c.moveTo(p.x,gy);c.lineTo(p.x,gy-58);c.stroke();
 const wv=Math.sin(NOW*3)*2;c.fillStyle=p.side===1?ZHU:QING;c.beginPath();c.moveTo(p.x,gy-58);c.lineTo(p.x+14+wv,gy-56);c.lineTo(p.x+13-wv,gy-20);c.lineTo(p.x,gy-22);c.closePath();c.fill();
 c.fillStyle='#f4efe2';c.font='12px '+BRUSH;c.textAlign='center';c.textBaseline='middle';[...p.name].forEach((ch,k)=>c.fillText(ch,p.x+7,gy-48+k*13));}
/* ---------- 立体画面之上的 2D 层：旗帜、血条、题字、箭矢、雨丝（始终可见，不被山遮挡） ---------- */
const FLAGS=[];   // 本帧各旗在屏幕上的位置，供点选
function flag3(c,u){const al=u.visA*(u.state==='rout'?.6:u.hidden?.7:1);if(al<=.02)return;const q=G3.project(u.x,u.y,hpx(u.x,u.y)),s=q.s;if(q.x<-60||q.x>W+60||q.y<-40||q.y>H+130)return;
 const k=cl(Math.sqrt(s)*(touchy?1.12:1),.80,1.5),g=u.general,fw=(g?24:18)*k,fh=(g?33:25)*k,x=q.x,y=q.y,py=y-(30*s+fh+4*k),ct=NOW-(u.cheerAt===undefined?-9:u.cheerAt),wv=Math.sin(NOW*3+u.id)*1.6*k+(ct>0&&ct<1.3?Math.sin(ct*20)*5*(1-ct/1.3):0),w2=Math.sin(NOW*3+u.id+1.4)*1.3*k;
 c.globalAlpha=al;c.lineCap='round';c.strokeStyle='rgba(238,230,208,.75)';c.lineWidth=3.4*k;c.beginPath();c.moveTo(x,y-8*s);c.lineTo(x,py-4*k);c.stroke();c.strokeStyle=INK;c.lineWidth=1.7*k;c.stroke();
 c.fillStyle='#c9a45a';c.beginPath();c.moveTo(x-2.2*k,py-4*k);c.lineTo(x,py-10*k);c.lineTo(x+2.2*k,py-4*k);c.closePath();c.fill();
 const col=u.type==='liang'?ZHE:u.side===1?'#b52a20':'#2c5472',path=()=>{c.beginPath();c.moveTo(x,py);c.bezierCurveTo(x+fw*.35,py-wv*.6,x+fw*.7,py+wv,x+fw,py+w2);c.lineTo(x+fw,py+fh+w2);c.lineTo(x+fw*.5,py+fh*.88+wv*.5);c.lineTo(x,py+fh);c.closePath();};
 c.shadowColor='rgba(20,18,16,.35)';c.shadowBlur=5*k;c.shadowOffsetY=1.5*k;path();c.fillStyle=col;c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
 const gr=c.createLinearGradient(x,0,x+fw,0);gr.addColorStop(0,'rgba(0,0,0,.22)');gr.addColorStop(.3,'rgba(255,240,210,.14)');gr.addColorStop(.7,'rgba(0,0,0,.13)');gr.addColorStop(1,'rgba(255,240,210,.08)');c.fillStyle=gr;c.fill();
 c.strokeStyle=g?'#d9b767':'rgba(24,20,18,.75)';c.lineWidth=(g?2:1)*k;c.stroke();
 c.fillStyle='#f8f2e2';c.font=((g?21:16.5)*k).toFixed(1)+'px '+BRUSH;c.textAlign='center';c.textBaseline='middle';c.fillText(g?(u.side===1?'帅':'将'):UT[u.kind].ch,x+fw/2,py+fh*.45+wv*.3);
 const mv=u.path.length>0,st=u.state==='rout'?'溃':u.death?'死':u.man?'抄':u.make?'造':u.build?'筑':u.hidden?'伏':u.hold?'守':u.march&&mv?'疾':'';
 if(st){c.font=(14.5*k).toFixed(1)+'px '+BRUSH;c.lineWidth=3;c.strokeStyle='rgba(240,233,214,.85)';c.strokeText(st,x+fw+9*k,py+9*k);c.fillStyle=u.state==='rout'||u.death?ZHU:INK;c.fillText(st,x+fw+9*k,py+9*k);}
 if(u.gear||u.make){c.font=(12*k).toFixed(1)+'px '+BRUSH;const t={ram:'冲',ladder:'梯',cata:'石'}[u.gear||u.make.g];c.globalAlpha=al*(u.gear?1:.5);c.fillStyle=ZHE;c.beginPath();c.arc(x-9*k,py+9*k,8*k,0,TAU);c.fill();c.fillStyle='#f8f2e2';c.fillText(t,x-9*k,py+9.5*k);c.globalAlpha=al;}
 if(u.type!=='liang'){const bw=36*k,bx=x-bw/2+fw*.18,by=py+fh+4*k,bh=3.2*k;c.fillStyle='rgba(242,235,216,.88)';c.fillRect(bx-1,by-1,bw+2,bh*2+3.4);c.fillStyle='#2b2723';c.fillRect(bx,by,bw*cl(u.n/u.nMax,0,1),bh);c.fillStyle=u.morale<35?ZHU:'#a9803f';c.fillRect(bx,by+bh+1.2,bw*u.morale/100,bh);}
 c.globalAlpha=1;FLAGS.push({u,x0:x-6*k,x1:x+fw+5*k,y0:py-8*k,y1:py+fh+12*k});}
const flagAt=(sx,sy,side)=>{for(let i=FLAGS.length-1;i>=0;i--){const f=FLAGS[i],p=touchy?7:1;if(f.u.alive&&f.u.side===side&&(side===ME||f.u.vis)&&sx>=f.x0-p&&sx<=f.x1+p&&sy>=f.y0-p&&sy<=f.y1+p)return f.u;}return null;};
function render3(){const c=ctx,g=G;cam.z=cl(cam.z,zMin(),zMax());setCam();c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const t0=performance.now();try{G3.draw(g,NOW,dpr);}catch(e){console.warn('立体画面出错，改用平面画法：',e);g3Off();return;}
 const P=(x,y,h)=>G3.project(x,y,h);
 // 题字
 for(const L of g.M.labels||[]){const lx=L.x*TS,ly=L.y*TS,q=P(lx,ly,hpx(lx,ly)+4),s=(L.s||30)*q.s;if(s<9)continue;c.font=s.toFixed(1)+'px '+BRUSH;c.textAlign='center';c.textBaseline='middle';c.lineWidth=s*.12;c.strokeStyle='rgba(240,233,214,.45)';c.fillStyle='rgba(29,27,25,.66)';[...L.t].forEach((ch,k)=>{c.strokeText(ch,q.x,q.y+k*s*1.02-s*.4);c.fillText(ch,q.x,q.y+k*s*1.02-s*.4);});}
 // 箭矢、飞石
 c.lineCap='round';for(const a of g.arrows){if(a.t<0)continue;if(a.h0===undefined){a.h0=hpx(a.x0,a.y0)+11;a.h1=hpx(a.x1,a.y1)+6;}const L=Math.hypot(a.x1-a.x0,a.y1-a.y0),at=f=>P(a.x0+(a.x1-a.x0)*f,a.y0+(a.y1-a.y0)*f,a.h0+(a.h1-a.h0)*f+Math.sin(f*PI)*L*(a.stone?.5:.24)),f=a.t/a.d,p=at(f);
  if(a.stone){const b=at(Math.max(0,f-.12));c.strokeStyle='rgba(40,38,36,.25)';c.lineWidth=5*p.s;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(p.x,p.y);c.stroke();c.fillStyle='#24211e';c.beginPath();c.arc(p.x,p.y,4.4*p.s,0,TAU);c.fill();continue;}
  const q=at(Math.min(1,f+.10));if(a.fire){c.strokeStyle='rgba(226,96,40,.35)';c.lineWidth=5*p.s;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();}c.strokeStyle=a.fire?'#d8421f':'rgba(26,23,20,.85)';c.lineWidth=Math.max(1,(a.fire?2.2:1.35)*p.s);c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();}
 // 据点大旗
 FLAGS.length=0;const us=g.units.slice().sort((a,b)=>a.y-b.y);
 for(const p of g.points){const q=P(p.x,p.y,hpx(p.x,p.y)),k=cl(q.s,.7,1.7),x=q.x,y=q.y,py=y-92*k,fw=22*k,fh=(16+16*[...p.name].length)*k,wv=Math.sin(NOW*2.6)*2*k;c.strokeStyle='rgba(238,230,208,.7)';c.lineWidth=4.6*k;c.beginPath();c.moveTo(x,y);c.lineTo(x,py-5*k);c.stroke();c.strokeStyle='#3a2a1c';c.lineWidth=2.6*k;c.stroke();
  c.fillStyle=p.side===1?'#a8261c':'#274c68';c.beginPath();c.moveTo(x,py);c.quadraticCurveTo(x+fw*.5,py-wv,x+fw+wv*.5,py+wv*.5);c.lineTo(x+fw-wv*.5,py+fh+wv*.4);c.lineTo(x+fw*.5,py+fh-5*k);c.lineTo(x,py+fh);c.closePath();c.fill();c.strokeStyle='#d9b767';c.lineWidth=1.5*k;c.stroke();
  c.fillStyle='#f8f2e2';c.font=(15*k).toFixed(1)+'px '+BRUSH;c.textAlign='center';c.textBaseline='middle';[...p.name].forEach((ch,j)=>c.fillText(ch,x+fw*.5,py+(13+j*16)*k));}
 for(const u of us)flag3(c,u);
 // 应声
 c.textAlign='center';c.textBaseline='middle';for(const f of g.floats){const a=NOW-f.t0;if(a<0||!f.u.alive)continue;const u=f.u,q=P(u.x,u.y,hpx(u.x,u.y)),k=cl(Math.sqrt(q.s),.85,1.4),fy=q.y-30*q.s-54*k-a*22;c.globalAlpha=cl(1.5-a*1.6,0,1);c.font=((24+Math.min(a,.15)*40)*k).toFixed(1)+'px '+BRUSH;c.lineWidth=4;c.strokeStyle='rgba(240,233,214,.9)';c.strokeText(f.txt,q.x+4,fy);c.fillStyle=f.txt==='杀'||f.txt==='轰'?ZHU:INK;c.fillText(f.txt,q.x+4,fy);}
 c.globalAlpha=1;if(g.floats.length)g.floats=g.floats.filter(f=>NOW-f.t0<1&&f.u.alive);
 if(g.weather==='rain'){c.lineWidth=1;for(let l=0;l<2;l++){c.strokeStyle=l?'rgba(235,238,236,.30)':'rgba(29,30,34,.22)';c.beginPath();for(let i=0;i<90;i++){const px=((i*131.7+l*61+g.t*(200+l*90))%(W+80))-40,py=((i*71.3+i*i*3.1+g.t*(760+l*260))%(H+60))-30;c.moveTo(px,py);c.lineTo(px-6-l*2,py+18+l*9);}c.stroke();}}
 if(g.windStr>1){c.strokeStyle='rgba(255,252,240,.28)';c.lineWidth=1.3;c.beginPath();const wx=Math.cos(g.wind),wy=Math.sin(g.wind)*.7;for(let i=0;i<20;i++){const s=(i*97.1+g.t*230)%(W+H),px=((i*173.3)%W)+wx*s-wx*(W+H)/2,py=((i*89.7)%H)+wy*s-wy*(W+H)/2;c.moveTo(px,py);c.quadraticCurveTo(px+wx*26-wy*5,py+wy*26+wx*5,px+wx*58,py+wy*58);}c.stroke();}
 screenHints(c);
 const now=performance.now();if(render3.last&&!g.paused)G3.pace(now-render3.last);render3.last=now;}
function screenHints(c){
 if(drag&&drag.mode==='box'&&drag.moved){c.fillStyle='rgba(179,38,30,.07)';c.fillRect(drag.sx,drag.sy,drag.x-drag.sx,drag.y-drag.sy);c.strokeStyle=ZHU;c.lineWidth=1.4;c.setLineDash([6,4]);c.strokeRect(drag.sx,drag.sy,drag.x-drag.sx,drag.y-drag.sy);c.setLineDash([]);}
 const t=G.tacMode?tr(TAC[G.tacMode]+'：点选敌军',TAC[G.tacMode]+': pick an enemy'):G.fireMode?tr('火攻：点选林地或敌营','Fire attack: pick a forest or enemy camp'):'';
 if(t){c.font='22px '+BRUSH;c.textAlign='center';c.textBaseline='middle';c.lineWidth=5;c.strokeStyle='rgba(240,233,214,.9)';c.strokeText(t,W/2,H-PANH-34);c.fillStyle=ZHU;c.fillText(t,W/2,H-PANH-34);}}
const DYN=[];
function render(){
 if(G3)return render3();
 const zm=Math.max(.5,W/WW,H/(WH*K+260));if(cam.z<zm)cam.z=zm;
 const c=ctx,z=cam.z,g=G,vh=H/z/K;
 cam.x=cl(cam.x,0,Math.max(0,WW-W/z));cam.y=vh>WH+150?(WH-vh)/2-20:cl(cam.y,-130,WH-vh+20+120/z/K);
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=PAPER;c.fillRect(0,0,W,H);
 // 地面：平铺的画纸按纵深压缩
 c.setTransform(dpr*z,0,0,dpr*z*K,-cam.x*z*dpr,-cam.y*K*z*dpr);
 const sx=Math.floor(cam.x),sy=Math.max(0,Math.floor(cam.y)),sw=Math.min(WW-sx,Math.ceil(W/z)+2),sh=Math.min(WH-sy,Math.ceil(vh)+2+Math.min(0,Math.floor(cam.y)));
 if(sh>0)c.drawImage(g.ground,sx,sy,sw,sh,sx,sy,sw,sh);
 c.setTransform(dpr*z,0,0,dpr*z,-cam.x*z*dpr,-cam.y*K*z*dpr);
 {const gy=WH*K;let gr=c.createLinearGradient(0,0,0,60);gr.addColorStop(0,PAPER);gr.addColorStop(1,'rgba(230,223,204,0)');c.fillStyle=gr;c.fillRect(cam.x-2,-1,W/z+4,61);
  gr=c.createLinearGradient(0,gy-60,0,gy);gr.addColorStop(0,'rgba(230,223,204,0)');gr.addColorStop(1,PAPER);c.fillStyle=gr;c.fillRect(cam.x-2,gy-60,W/z+4,61);}
 const x0=cam.x-70,x1=cam.x+W/z+70,k0=cam.y-40,k1=cam.y+vh+190;
 // 立体之物与军阵：由远及近
 DYN.length=0;for(const u of g.units)DYN.push({k:u.y,u});for(const p of g.points)DYN.push({k:p.y,p});for(const o of g.gates)DYN.push({k:o.ty*TS+.2,o});
 for(let i=0;i<MW*MH;i++)if(g.tower[i])DYN.push({k:(i/MW|0)*TS+.4,tw:i});
 DYN.sort((a,b)=>a.k-b.k);
 const P=g.props;let lo=0,hi=P.length;while(lo<hi){const m=(lo+hi)>>1;if(P[m].k<k0)lo=m+1;else hi=m;}
 let di=0;const dyn=d=>{if(d.u)drawUnit(d.u);else if(d.p)drawPoint(c,d.p);else if(d.o)drawGate(c,d.o);else drawTower(c,d.tw);};
 for(let pi=lo;pi<P.length;pi++){const p=P[pi];if(p.k>k1)break;
  while(di<DYN.length&&DYN[di].k<=p.k)dyn(DYN[di++]);
  if(p.type==='w'){if(g.map[p.i]===WALL&&p.tx*TS>x0-TS&&p.tx*TS<x1)drawWall(c,p);}
  else if(p.type==='r'){if(p.tx*TS>x0-TS&&p.tx*TS<x1)drawRamp(c,p);}
  else{if(p.x<x0||p.x>x1||(p.type==='t'&&g.map[p.i]!==FOREST))continue;const s=p.s;c.drawImage(s.cv,p.x-s.ox,p.sy-s.oy);}}
 while(di<DYN.length)dyn(DYN[di++]);
 // 火
 for(const[i]of g.fires){const p=cen(i),gy=p.y*K-hpx(p.x,p.y);for(let k=0;k<4;k++){const fx=p.x+Math.sin(i*3.1+k*2.3)*13,fy=gy+Math.cos(i*1.7+k*1.9)*7-8,r=9+6*Math.sin(g.t*9+k*2+i);
  const gr=c.createRadialGradient(fx,fy,1,fx,fy-4,r+8);gr.addColorStop(0,'rgba(214,74,38,.85)');gr.addColorStop(.6,'rgba(179,38,30,.4)');gr.addColorStop(1,'rgba(179,38,30,0)');c.fillStyle=gr;c.beginPath();c.ellipse(fx,fy-4,r+5,r+10,0,0,TAU);c.fill();}
  const sm=(g.t*22+i*7)%44;c.fillStyle='rgba(40,38,36,'+(.25*(1-sm/44))+')';c.beginPath();c.arc(p.x+Math.cos(g.wind)*sm+4,gy-16-sm*1.2,6+sm*.3,0,TAU);c.fill();}
 // 地面标记
 for(const r of g.rings){const gy=r.y*K-hpx(r.x,r.y),rr=6+r.t*46;c.globalAlpha=1-r.t/.6;c.strokeStyle=r.c;c.lineWidth=2.5;c.beginPath();c.ellipse(r.x,gy,rr,rr*K,0,0,TAU);c.stroke();}c.globalAlpha=1;
 for(const u of g.sel){const uy=u.y*K-hpx(u.x,u.y);
  if(UT[u.kind].range||u.gear==='cata'){const rr=UT[u.kind].range?rangeOf(u):bombR(u);c.strokeStyle='rgba(179,38,30,.3)';c.lineWidth=1;c.setLineDash([3,7]);c.beginPath();c.ellipse(u.x,uy,rr,rr*K,0,0,TAU);c.stroke();c.setLineDash([]);}
  if(u.path.length){c.strokeStyle='rgba(29,27,25,.34)';c.lineWidth=1.2;c.setLineDash([2,6]);c.beginPath();c.moveTo(u.x,uy);for(const p of u.path)c.lineTo(p.x,p.y*K-hpx(p.x,p.y));c.stroke();c.setLineDash([]);}}
 c.lineCap='round';for(const a of g.arrows){if(a.t<0)continue;if(a.h0===undefined){a.h0=hpx(a.x0,a.y0)+7;a.h1=hpx(a.x1,a.y1)+4;}
  const f=a.t/a.d,L=Math.hypot(a.x1-a.x0,a.y1-a.y0),ay0=a.y0*K-a.h0,ay1=a.y1*K-a.h1;
  if(a.stone){const hh=L*.45;c.fillStyle=INK;c.beginPath();c.arc(a.x0+(a.x1-a.x0)*f,ay0+(ay1-ay0)*f-Math.sin(f*PI)*hh,3.6,0,TAU);c.fill();continue;}
  const f2=Math.min(1,f+.09),h=L*.26;
  c.strokeStyle=a.fire?ZHU:'rgba(29,27,25,.78)';c.lineWidth=a.fire?1.8:1;c.beginPath();c.moveTo(a.x0+(a.x1-a.x0)*f,ay0+(ay1-ay0)*f-Math.sin(f*PI)*h);c.lineTo(a.x0+(a.x1-a.x0)*f2,ay0+(ay1-ay0)*f2-Math.sin(f2*PI)*h);c.stroke();}
 c.fillStyle=INK;for(const p of g.parts){c.globalAlpha=Math.min(1,p.l*2.2)*.7;c.beginPath();c.arc(p.x,p.y*K-hpx(p.x,p.y)-4,p.r,0,TAU);c.fill();}c.globalAlpha=1;
 // 题字：立于纸上
 for(const L of g.M.labels||[]){const s=L.s||30,lx=L.x*TS,ly=L.y*TS;c.font=s+'px '+BRUSH;c.textAlign='center';c.textBaseline='middle';c.fillStyle='rgba(29,27,25,.5)';
  const gy=ly*K-hpx(lx,ly);[...L.t].forEach((ch,k)=>c.fillText(ch,lx,gy+k*s*1.02-s*.4));}
 // 应声
 c.textAlign='center';c.textBaseline='middle';for(const f of g.floats){const a=NOW-f.t0;if(a<0||!f.u.alive)continue;const u=f.u,fy=u.y*K-hpx(u.x,u.y)-58-a*20;c.globalAlpha=cl(1.5-a*1.6,0,1);
  c.font=(20+Math.min(a,.15)*40)+'px '+BRUSH;c.lineWidth=3;c.strokeStyle='rgba(230,223,204,.85)';c.strokeText(f.txt,u.x-8,fy);c.fillStyle=f.txt==='杀'||f.txt==='轰'?ZHU:INK;c.fillText(f.txt,u.x-8,fy);}
 c.globalAlpha=1;if(g.floats.length)g.floats=g.floats.filter(f=>NOW-f.t0<1&&f.u.alive);
 // 屏幕层：天气、夜色
 c.setTransform(dpr,0,0,dpr,0,0);
 if(g.weather==='rain'){c.fillStyle='rgba(70,78,84,.13)';c.fillRect(0,0,W,H);c.strokeStyle='rgba(29,27,25,.28)';c.lineWidth=1;c.beginPath();
  for(let i=0;i<130;i++){const px=((i*131.7+g.t*240)%(W+80))-40,py=((i*71.3+i*i*3.1+g.t*830)%(H+60))-30;c.moveTo(px,py);c.lineTo(px-5,py+17);}c.stroke();}
 else if(g.weather==='fog'){c.fillStyle='rgba(236,232,220,.3)';c.fillRect(0,0,W,H);for(let i=0;i<9;i++){const px=((i*217+g.t*11)%(W+560))-280,py=(i*149)%Math.max(1,H),r=230+(i%3)*90;
  const gr=c.createRadialGradient(px,py,10,px,py,r);gr.addColorStop(0,'rgba(240,236,224,.55)');gr.addColorStop(1,'rgba(240,236,224,0)');c.fillStyle=gr;c.fillRect(px-r,py-r,r*2,r*2);}}
 if(g.windStr>1){c.strokeStyle='rgba(29,27,25,.14)';c.lineWidth=1;c.beginPath();const wx=Math.cos(g.wind),wy=Math.sin(g.wind);
  for(let i=0;i<22;i++){const s=(i*97.1+g.t*190)%(W+H),px=((i*173.3)%W)+wx*s-wx*(W+H)/2,py=((i*89.7)%H)+wy*s-wy*(W+H)/2;c.moveTo(px,py);c.quadraticCurveTo(px+wx*20-wy*4,py+wy*20+wx*4,px+wx*42,py+wy*42);}c.stroke();}
 const d=dark();
 if(d>.02){const w=nc.width,h=nc.height,x=nctx,s=w/W;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);x.fillStyle='rgba(16,22,36,'+(.68*d)+')';x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-out';
  const hole=(wx,wy,rr,a)=>{const px=(wx-cam.x)*z*s,py=((wy-cam.y)*K-hpx(wx,wy))*z*s,r=rr*z*s;if(px<-r||py<-r||px>w+r||py>h+r)return;x.save();x.translate(px,py);x.scale(1,K);const gr=x.createRadialGradient(0,0,r*.15,0,0,r);gr.addColorStop(0,'rgba(0,0,0,'+a+')');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.beginPath();x.arc(0,0,r,0,TAU);x.fill();x.restore();};
  for(const u of g.units)if(u.side===ME)hole(u.x,u.y,visionOf(u),.8);for(const[i]of g.fires){const p=cen(i);hole(p.x,p.y,130,.7);}
  c.drawImage(nc,0,0,W,H);}
 screenHints(c);
}
function drawMini(){const c=mctx,g=G;c.clearRect(0,0,180,114);c.drawImage(g.mini,0,0);const s=180/WW;
 for(const p of g.points){c.fillStyle=p.side===1?ZHU:QING;c.fillRect(p.x*s-2,p.y*s-5,4,7);}
 for(const u of g.units){if(u.side!==ME&&!u.vis)continue;c.fillStyle=u.type==='liang'?ZHE:u.side===1?ZHU:QING;c.beginPath();c.arc(u.x*s,u.y*s,u.general?3.2:2.3,0,TAU);c.fill();}
 c.strokeStyle=INK;c.lineWidth=1;
 if(G3){const q=[[0,0],[W,0],[W,H-VIEWSH*2],[0,H-VIEWSH*2]].map(p=>{const a=G3.unproject(p[0],p[1]);return[a.x*s,a.y*s];});c.strokeStyle=ZHU;c.lineWidth=1.4;c.beginPath();q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();c.stroke();return;}
 c.strokeRect(cam.x*s,Math.max(0,cam.y)*s,W/cam.z*s,Math.min(WH,H/cam.z/K)*s);}

/* ---------- 军报、兵法题句、界面 ---------- */
function msg(t,kind,to){if(to===undefined&&CMDCTX)to=CMDCTX;
 if(NET.role==='host'){if(to===undefined)fx([2,swapTxt(t),kind==='warn'?'good':kind==='good'?'warn':kind||'']);else if(to!==ME){fx([2,String(t),kind||'']);return;}}else if(to!==undefined&&to!==ME)return;
 if(typeof window!=='undefined'&&window.__onMsg)window.__onMsg(t,kind);const box=$('log');if(!box)return;const d=document.createElement('div');d.className='ln '+(kind||'');d.textContent=t;box.appendChild(d);if(kind==='warn')sfx('horn');else if(kind==='good')sfx('pluck');G.msgN=(G.msgN||0)+1;
 setTimeout(()=>{try{d.remove();}catch(e){}},6500);}
let qTimer=0;
function quote(k){if(ACT!==ME){fx([3,k]);return;}if(!G||G.t-(G.qt[k]||-999)<75||G.t-G.qLast<8)return;G.qt[k]=G.t;G.qLast=G.t;fx([3,k]);const q=QUOTES[k],el=$('quote');
 sfx('qin');$('qtext').textContent=q[0];$('qsrc').textContent='孙子 '+q[1];try{$('qen').textContent=EN()?q[2]||'':'';}catch(e){}el.classList.add('on');clearTimeout(qTimer);qTimer=setTimeout(()=>el.classList.remove('on'),5200);}
function setWeather(w,wind,str){G.weather=w;if(wind!==undefined)G.wind=wind;G.windStr=str||1;if(w==='rain'){quote('rain');}if(w==='fog')quote('fog');}
const WN_ZH={sun:'晴',rain:'雨',fog:'雾'},WN_EN={sun:'Clear',rain:'Rain',fog:'Fog'},WD_ZH=['西','西北','北','东北','东','东南','南','西南'],WD_EN=['W','NW','N','NE','E','SE','S','SW'];let WN=WN_ZH,WD=WD_ZH;
let hudCache={};
/* 手机：名册条、按需展开的命令栏。#game.mob 触屏布局，.land 横屏，.nosel 未选军阵 */
function layoutMode(){if(window.__TEST)return;MOB=touchy||W<=720;const g=$('game').classList;g.toggle('mob',MOB);g.toggle('land',MOB&&W>H&&H<520);g.toggle('nosel',!(G&&selOK().length));
 const r=$('roster').offsetHeight,c=$('cmd').offsetHeight;PANH=MOB?(g.contains('land')?r:r+c):c;VIEWSH=(MOB?r:c)/2;}
const RCH=new Map();
function roster(){if(window.__TEST||!MOB)return;const box=$('rlist'),us=G.units.filter(u=>u.side===ME&&!u.auto&&u.alive&&u.type!=='liang'),seen=new Set();
 for(const u of us){seen.add(u.id);let r=RCH.get(u.id);
  if(!r){const b=document.createElement('button');b.dataset.id=u.id;b.innerHTML='<b></b><s><i></i></s><s class="m"><i></i></s>';r={b,g:b.children[0],n:b.children[1].children[0],m:b.children[2].children[0],k:''};RCH.set(u.id,r);box.appendChild(b);}
  const n=Math.round(cl(u.n/u.nMax,0,1)*100),m=Math.round(u.morale),st=u.state==='rout'?'rout':G.t-Math.max(u.lastHit||-99,u.lastAtk||-99)<2.5?'fight':'',sel=G.sel.includes(u),k=[n,m,st,sel,u.kind,EN()].join();
  if(k!==r.k){r.k=k;r.g.textContent=u.general?u.side===1?'帅':'将':UT[u.kind].ch;r.n.style.width=n+'%';r.m.style.width=m+'%';r.b.className=(sel?'sel ':'')+st+(u.general?' gen':'')+(m<35?' low':'');r.b.setAttribute('aria-label',u.name+' '+Math.round(u.n));r.b.setAttribute('aria-pressed',sel);}}
 for(const[id,r]of RCH)if(!seen.has(id)){r.b.remove();RCH.delete(id);}
 $('bmulti').classList.toggle('on',multi);}
function rosterTap(id){const u=G&&G.units.find(o=>o.id===id);if(!u||!u.alive||u.state==='rout')return;const had=G.sel.includes(u);
 if(multi){if(had)G.sel=G.sel.filter(o=>o!==u);else G.sel=G.sel.concat(u);}else G.sel=[u];
 if(!had){hail([u]);use('select');if(G.sel.length>1)use('multi');}if(!multi)glide(u.x,u.y);hudT=0;}
const buzz=n=>{try{if(touchy&&navigator.vibrate)navigator.vibrate(n);}catch(e){}};
function setH(id,html){if(hudCache[id]!==html){hudCache[id]=html;$(id).innerHTML=html;}}
function hud(){
 const g=G,h=hourOf(),d=dark();
 setH('clock',EN()?HN[h|0]+' '+HNP[h|0]+'<small>'+(d>.5?'night':d>0?'dusk':'day')+'</small>':HN[h|0]+'时<small>'+(d>.5?'夜':d>0?'昏':'昼')+'</small>');
 const wi=((Math.round(g.wind/(PI/4))%8)+8)%8;
 setH('wx',WN[g.weather]+'<small>'+tr((g.windStr>1?'大':'')+WD[wi]+'风',(g.windStr>1?'gale ':'wind ')+'from '+WD[wi])+'</small>');
 let gr='';if(g.grain[ME]!==null)gr+=tr('军粮 ','Grain ')+Math.ceil(g.grain[ME]);if(g.grain[3-ME]!==null)gr+=(gr?'　':'')+tr('敌粮 ','Enemy grain ')+Math.ceil(g.grain[3-ME]);
 let tot=0;for(const u of g.units)if(u.side===ME&&u.type!=='liang')tot+=u.n;
 setH('force',(gr?gr+'　':'')+tr('我军 '+Math.round(tot/100)/10+' 千','Our army '+Math.round(tot/100)/10+'k'));
 setH('objlist',g.M.obj(g).map(o=>'<li class="'+(o[1]>0?'ok':o[1]<0?'bad':'')+'">'+o[0]+'</li>').join(''));
 const s=selOK();let info;
 if(!s.length)info=tr('点选我军军阵以下令。'+(touchy?'轻点地面行军，轻点敌阵进攻。':'右键行军或进攻，拖框多选。'),'Select a unit to give orders. '+(touchy?'Tap ground to march, tap an enemy to attack.':'Right-click to march or attack; drag a box to select several.'));
 else if(s.length===1){const u=s[0],t=tAtU(u);info='<b>'+u.name+'</b>　'+tr('兵 ','Men ')+Math.round(u.n)+'　'+tr('士气 ','Morale ')+Math.round(u.morale)+'　'+tr('体力 ','Stamina ')+Math.round(u.stam)+'　'+FM[u.fm].name+(UT[u.kind].weapon?'　'+UT[u.kind].weapon:'')+'　'+tr('地势 ','Height ')+elevOf(u)+(u.gear?'　'+GN[u.gear]:'')+(G.gap[tileIdx(u.x,u.y)]?'　<i>'+tr('隘口','Pass')+'</i>':'')+
  (u.hidden?'　<i>'+tr('伏','Ambush')+'</i>':u.hold?(u.holdT>RU.hold.dugTime?'　<i>'+tr('深沟高垒','Entrenched')+'</i>':'　<i>'+tr('镇守','Holding')+'</i>'):'')+(u.death?'　<i>'+tr('死战','Last stand')+'</i>':'')+'<br><small>'+TNAME[t]+(TNOTE[t]?tr('：',': ')+TNOTE[t]:'')+(G.gap[tileIdx(u.x,u.y)]?tr('　隘口：每阵至多 '+frontage(G.gap[tileIdx(u.x,u.y)])+' 人接战，大军施展不开','　Pass: at most '+frontage(G.gap[tileIdx(u.x,u.y)])+' men per unit can fight; large armies are cramped'):'')+'</small>';}
 else{let n=0;for(const u of s)n+=u.n;info=tr('<b>'+s.length+' 阵</b>　共 '+Math.round(n)+' 人','<b>'+s.length+' units</b>　'+Math.round(n)+' men');}
 if(MOB&&s.length===1){const u=s[0];info='<b>'+u.name+'</b> '+tr('兵','')+Math.round(u.n)+' '+tr('气','mor ')+Math.round(u.morale)+' '+tr('力','sta ')+Math.round(u.stam)+' · '+FM[u.fm].name+(u.gear?' · '+GN[u.gear]:'')+' · '+TNAME[tAtU(u)]+(u.hidden?' <i>'+tr('伏','Ambush')+'</i>':u.hold?' <i>'+tr('守','Hold')+'</i>':'')+(u.death?' <i>'+tr('死战','Last stand')+'</i>':'');}
 setH('selinfo',info);if(!s.length&&MOB)closeSub();roster();layoutMode();
 const bs=[...$('btns').children,...($('formmenu').children||[])];for(let i=0;i<bs.length;i++){const b=bs[i],c=b.dataset.c;let on=false;
  if(s.length){if(c==='hold')on=s.every(u=>u.hold);else if(c==='build')on=s.every(u=>u.build);else if(c==='siege')on=s.every(u=>u.gear||u.make);else if(c==='march')on=s.every(u=>u.march);else if(FM[c])on=s.every(u=>u.fm===c);}
  if(c==='fire')on=!!g.fireMode;if(c==='tac')on=!!g.tacMode||(s.length>0&&s.some(u=>u.man));b.classList.toggle('on',on);}
 setH('bsnd',D.snd?tr('有声','Sound'):tr('静音','Muted'));ambient();
 setH('bpause',g.paused?tr('继续','Resume'):tr('暂停','Pause'));setH('bspeed',g.speed===2?tr('缓行','Normal'):tr('快进','Fast'));
}

/* ---------- 战役 ---------- */
const pt=(tx,ty,side,name,time)=>({x:tx*TS,y:ty*TS,side,name,r:85,prog:0,time:time||8});
const MISSIONS=[
{en:{"name": "Hold the Walls", "ord": "I", "role": "Zhao · Supreme General Lian Po", "line": "Hold the ramparts on the Dan River, guard the northeast supply road, and bring the grain trains in.", "brief": "262 BC. The Qin general Wang He has seized Shangdang and drives on Changping. After early defeats, Lian Po has fallen back to the east bank of the Dan River and fortified his camp. Qin has marched far and wants a quick battle. Our grain comes down from the Old Pass in the northeast — when it arrives, the army's heart is steady.", "goals": ["Hold the command banner in the main camp", "Bring at least two of the three supply trains into camp", "Lian Po must survive"], "tips": ["Crossbowmen already man the towers beside the west gate: the higher they stand, the farther and harder they shoot. Order infantry to Build Tower to raise them further.", "Strike the Qin troops while they wade the fords — hit them halfway across.", "Qin cavalry raiding the grain must pass the North Pass (北隘) above the camp. Hold it with a unit of halberdiers and the enemy cannot deploy — few can beat many. The hill east of the pass is a fine hiding place for crossbowmen.", "Rain comes in the afternoon and weakens crossbows; lead with halberds and shields. After nightfall, sight drops sharply."], "win": "Lian Po stayed behind his walls and would not come out; the Qin army stalled beneath them for three years. But the King of Zhao kept rebuking him for cowardice, and in the end replaced him with Zhao Kuo."},name:'坚壁',ord:'其一',role:'赵 上将军廉颇',seed:11,hour0:5,hourLen:40,face:{1:PI,2:0},cam:[36,18],
 line:'守丹水壁垒，护住东北粮道，撑到粮队入营。',
 brief:'周赧王五十三年，秦左庶长王龁夺上党，兵锋直指长平。赵军初战不利，廉颇退守丹水东岸，筑垒坚壁。秦军远来，利在速战；我军粮草自东北故关而来，粮至则军心定。',
 goals:['守住大营帅旗','三支粮队至少两支入营','廉颇不可阵亡'],
 tips:['弩手已登西门两侧箭楼：地势越高，射得越远、杀伤越重。可令步卒“筑楼”再加高。','秦军渡浅滩时出击，半渡而击，事半功倍。','秦骑劫粮必经营北的“北隘”：令一阵戟兵镇守隘口，敌军施展不开，可以少胜多；隘东山丘可伏弩手。','午后有雨，弩矢乏力，当以戟盾当先；入夜后目力所及大减。'],
 labels:[{t:'丹水',x:24.6,y:13,s:34},{t:'故关',x:57,y:6.2,s:26},{t:'赵垒',x:45.5,y:15,s:26},{t:'北隘',x:42,y:10.2,s:22}],
 win:'廉颇坚壁不出，秦军顿兵垒下，三年不得进。然赵王数责其怯战，终以赵括代之。',
 setup(g){const b=build(g);
  b.river([[21,0],[20,8],[23,18],[21,28],[22,37]]);
  b.road([[0,10],[14,9],[28,10],[36,17],[37,18]]);b.road([[0,27],[15,27],[29,26],[36,20],[37,18]]);b.road([[59,3],[52,10],[52,19],[49,19]]);
  b.fort(38,13,48,24,1,[[38,18,1800],[48,19,1000]]);
  b.cliff([[44,0],[44,10]],1);b.blob(30,4,4.5,HILL);b.blob(31,33,4.5,HILL);b.blob(56,26,4,HILL);b.blob(47,6,3,HILL);b.blob(8,18,3,HILL);
  b.blob(28,15,3,FOREST);b.blob(30,22,3,FOREST);b.blob(10,5,3.5,FOREST);b.blob(11,33,3.5,FOREST);b.blob(56,13,3,FOREST);b.blob(14,20,2.5,MARSH);
  g.points.push(pt(43.5,19,1,'帅旗'));g.grain[1]=70;g.convArr=0;g.convLost=0;
  g.gen[1]=spawn(1,'dun',4000,43,18,{general:true,name:'廉颇亲卫',nameEn:"Lian Po's Guard",hold:true});
  spawn(1,'nu',4000,39,17,{hold:true});spawn(1,'nu',4000,39,19,{hold:true});
  spawn(1,'ji',5000,34,17);spawn(1,'ji',5000,34,20);spawn(1,'dun',5000,35,18);spawn(1,'ji',4000,36,22);
  spawn(1,'qi',3000,51,13);spawn(1,'qi',3000,50,16);
  setWeather('sun',0,1);},
 events:[
  {t:4,f:g=>msg(tr('斥候来报：秦军前锋已至丹水西岸',"Scouts report: the Qin vanguard has reached the west bank of the Dan"),'warn')},
  {t:12,f:g=>wave(g,[['ji',5000,1,26],['dun',4000,1,28],['nu',3000,0,27]])},
  {t:55,f:g=>{msg(tr('秦骑自北浅滩渡河，直扑东北粮道！',"Qin cavalry are fording in the north, making straight for the northeast supply road!"),'warn');spawn(2,'qi',3000,1,9,{ai:aslt(53.5*TS,8*TS,{pref:'liang',aggro:300,focus:true})});}},
  {t:95,f:g=>convoy(g)},
  {t:110,f:g=>{setWeather('rain',PI*.25,1);msg(tr('天降大雨，弩弦受潮，道路泥泞',"Heavy rain: bowstrings are damp, roads turn to mud"));}},
  {t:125,f:g=>wave(g,[['ji',5000,1,9],['ji',5000,1,11],['nu',4000,0,10],['qi',3000,2,8]])},
  {t:178,f:g=>{setWeather('sun',0,1);msg(tr('雨歇',"The rain stops"));}},
  {t:185,f:g=>{msg(tr('又一队秦骑绕向粮道',"Another band of Qin cavalry swings toward the supply road"),'warn');spawn(2,'qi',3000,1,8,{ai:aslt(54*TS,7*TS,{pref:'liang',aggro:300,focus:true})});spawn(2,'qi',2500,1,10,{ai:aslt(52.5*TS,15*TS,{pref:'liang',aggro:300,focus:true})});}},
  {t:215,f:g=>convoy(g)},
  {t:235,f:g=>{msg(tr('暮色四合，秦军倾营来攻',"Dusk falls; the whole Qin army attacks"),'warn');wave(g,[['ji',6000,1,26],['dun',5000,1,28],['ji',4000,1,10],['nu',4000,0,27],['qi',3000,2,25]]);}},
  {t:290,f:g=>{msg(tr('夜色中又有秦骑潜向粮道',"Under cover of night, more Qin cavalry creep toward the supply road"),'warn');spawn(2,'qi',3000,1,9,{ai:aslt(54*TS,8*TS,{pref:'liang',aggro:300,focus:true})});}},
  {t:325,f:g=>convoy(g)}],
 tick(g,dt){g.grain[1]=Math.max(0,g.grain[1]-dt*.2*D.pace/100);
  for(const u of g.units)if(u.type==='liang'&&u.alive&&(dist(u,g.points[0])<90||!u.path.length)){if(dist(u,g.points[0])<160){u.alive=false;g.convArr++;g.grain[1]=Math.min(100,g.grain[1]+35);g.flags.st=0;msg(tr('粮队入营，军心大定',"Supply train in camp: the army takes heart"),'good');for(const o of g.units)if(o.side===1)o.morale=Math.min(100,o.morale+12);}else{u.path=findPath(u,g.points[0].x+40,g.points[0].y);}}if(g.grain[1]<=0&&!g.flags.st){g.flags.st=1;msg(tr('军中粮尽，士卒饥疲',"Our grain is gone; the soldiers grow hungry and weak"),'warn');quote('supply');}},
 obj(g){return[[tr('守住大营帅旗','Hold the camp banner'),g.points[0].side===1?0:-1],[tr('粮队入营 '+g.convArr+'/2（已失 '+g.convLost+'）','Supply trains in '+g.convArr+'/2 (lost '+g.convLost+')'),g.convArr>=2?1:g.convLost>=2?-1:0],[tr('廉颇无恙','Lian Po unharmed'),g.gen[1].alive?0:-1]];},
 check(g){if(!g.gen[1].alive)return['lose',tr('廉颇阵亡，赵军无主','Lian Po has fallen; the Zhao army is leaderless')];if(g.points[0].side!==1)return['lose',tr('帅旗被夺，壁垒已破','The command banner is taken; the ramparts have fallen')];if(g.convLost>=2)return['lose',tr('粮道断绝，军无粮食则亡','The supply road is cut, and an army without food is lost')];
  if(g.convArr>=2&&g.convArr+g.convLost>=3)return['win'];return null;}},
{en:{"name": "Storm the Fort", "ord": "II", "role": "Qin · Left Chief Wang He", "line": "Cross the Dan, break the gates, and take the Zhao Western Fort before sunset.", "brief": "The Zhao army stays behind its walls and ignores every challenge. Wang He resolves to storm them, beginning with the Western Fort (西垒壁) on the east bank of the Dan. The fort stands before the hills; its west gate is thick, its south gate new and weak. Crossbowmen hold the high ground at the northern ford, and the southern road runs through deep woods where an ambush may lie.", "goals": ["Take the Western Fort banner before the Hour of Xu (sunset): stand beneath it and clear out the defenders", "Wang He must survive"], "tips": ["Cross while the morning fog lingers — enemy crossbow range is greatly reduced. Towers flank the gate and attacking uphill is costly; let shieldmen soak up the arrows first.", "Have crossbowmen set fire to the dense woods on the southern road to flush out the ambush. A strong west wind rises in the afternoon and carries fire east.", "The walls are thick: have infantry build siege engines — rams for gates, ladders for walls, trebuchets to batter walls and towers from afar.", "The southern road passes the Valley Road (谷道), whose mouth is held by shieldmen; a large army cannot deploy there. Go around, or shoot down on them from high ground.", "Use Tactics: split one unit into a double envelopment, or have the front unit pin the enemy while the rest circle behind. Enemies struck in the flank or rear suffer far heavier losses and morale damage."], "win": "Qin stormed the fort, captured two Zhao commandants, broke their ranks, and took the Western Fort. The Zhao army fell back and dared not come out again."},name:'拔垒',ord:'其二',role:'秦 左庶长王龁',seed:23,hour0:3.7,hourLen:85,paceTime:true,face:{1:0,2:PI},cam:[12,19],
 line:'渡丹水，破垒门，日落前夺下赵军西垒壁。',
 brief:'赵军坚壁不出，秦军屡挑不战。王龁决意强攻，先拔丹水东岸的西垒壁。垒在山前，西门坚厚，南门新筑未固；北渡口有弩手据高而守，南路林深，恐有伏兵。',
 goals:['戌时（日落）之前夺取西垒壁帅旗：驻军旗下，肃清守军','王龁不可阵亡'],
 tips:['晨雾未散时渡河，敌弩射程大减。垒门两侧有箭楼，仰攻吃亏，可先以盾兵当矢。','南路密林可令弩手火攻，逼出伏兵；午后起大西风，火借风势向东蔓延。','垒墙坚厚：令步卒造“攻城器”——冲车撞门，云梯翻墙，发石车远轰城垣与箭楼。','南路须过“谷道”，谷口有盾兵扼守，大军施展不开；可绕行，或以弩手居高射之。','用“战术”：一阵分兵两翼包抄，或前军镇守、后军绕后夹击，侧背受击的敌军伤亡与士气损失大增。'],
 labels:[{t:'丹水',x:18.6,y:15,s:34},{t:'西垒壁',x:49.5,y:14.2,s:26},{t:'谷道',x:36.5,y:25.6,s:22}],
 win:'秦攻其垒，取二尉，败其阵，夺西垒壁。赵军退守，自此不敢出。',
 setup(g){const b=build(g);
  b.river([[16,0],[15,10],[17,20],[15,30],[16,37]]);
  b.road([[0,10],[15,10],[26,12],[38,17],[39,18]]);b.road([[0,29],[15,29],[26,30],[38,30],[46,27],[46,26]]);
  b.fort(40,12,52,25,2,[[40,18,1500],[46,25,650]]);
  b.cliff([[32,28.2],[41,28.2]],1);b.cliff([[32,31.8],[42,31.8]],1);b.blob(20,7,3,HILL);b.blob(46,6,5,HILL);b.blob(57,18,3.5,HILL);b.blob(33,22,2.5,HILL);b.blob(6,5,3,HILL);
  b.blob(25,30,4.5,FOREST);b.blob(31,14,2.5,FOREST);b.blob(7,19,3,FOREST);b.blob(55,32,4,FOREST);b.blob(33,35,2.5,MARSH);
  g.points.push(pt(46.5,18.5,2,'帅旗',9));
  g.gen[1]=spawn(1,'dun',4000,6,19,{general:true,name:'王龁亲卫',nameEn:"Wang He's Guard"});
  spawn(1,'ji',6000,9,16);spawn(1,'ji',6000,9,22);spawn(1,'dun',5000,10,18);spawn(1,'dun',5000,10,20);
  spawn(1,'nu',4000,7,16);spawn(1,'nu',4000,7,22);spawn(1,'qi',4000,5,14);spawn(1,'qi',4000,5,24);
  g.gen[2]=spawn(2,'dun',3500,46,19,{general:true,name:'赵都尉亲卫',nameEn:"Zhao Commandant's Guard",ai:guard(46,19,200)});
  spawn(2,'ji',4000,42,18,{ai:guard(42,18,150)});
  spawn(2,'nu',3000,41,17,{ai:guard(41,17,0,{stay:true}),hold:true});spawn(2,'nu',2500,45,24,{ai:guard(45,24,0,{stay:true}),hold:true});
  spawn(2,'ji',3000,46,23,{ai:guard(46,23,150)});
  spawn(2,'nu',3000,19,8,{ai:guard(19,8,0,{stay:true}),hold:true,fm:'yan'});spawn(2,'ji',3000,19,10,{ai:guard(19,10,170)});
  spawn(2,'ji',3500,24,28,{ai:guard(24,28,220),hold:true,holdT:10});spawn(2,'dun',2500,40,30,{ai:guard(40,30,120),hold:true,holdT:10});
  spawn(2,'qi',3000,55,10,{ai:guard(55,10,200),tag:'sortie'});spawn(2,'qi',3000,55,27,{ai:guard(55,27,200),tag:'sortie'});
  setWeather('fog',0,1);},
 events:[
  {t:3,f:g=>msg(tr('拂晓，晨雾弥漫，正宜渡河',"Dawn, and thick fog: a fine time to cross"))},
  {t:85,f:g=>{setWeather('sun',0,1);msg(tr('雾散日出',"The fog lifts and the sun rises"));}},
  {t:170,f:g=>{setWeather('sun',0,2);msg(tr('大西风起，火攻正当其时',"A strong west wind rises: the time for fire has come"),'good');}},
  {t:180,f:g=>{msg(tr('赵军骑兵出垒逆袭！',"Zhao cavalry sally out to counterattack!"),'warn');const p=g.gen[1];for(const u of g.units)if(u.tag==='sortie')u.ai=aslt(p.x,p.y,{pref:'nu',aggro:300});}},
  {t:330,f:g=>msg(tr('日已西斜，须速破垒',"The sun is sinking; take the fort quickly"),'warn')}],
 obj(g){const left=Math.max(0,(10-g.hour0)*g.hourLen-g.t);return[[tr('夺取西垒壁帅旗','Take the Western Fort banner'),g.points[0].side===1?1:0],[tr('日落之前（尚余 '+(left/g.hourLen).toFixed(1)+' 时辰）','Before sunset ('+(left/g.hourLen).toFixed(1)+' double-hours left)'),left>0?0:-1],[tr('王龁无恙','Wang He unharmed'),g.gen[1].alive?0:-1]];},
 check(g){if(!g.gen[1].alive)return['lose',tr('王龁阵亡','Wang He has fallen')];if(g.points[0].side===1||!g.units.some(u=>u.side===2))return['win'];if(g.t>(10-g.hour0)*g.hourLen)return['lose',tr('日落垒未下，师老兵疲','Sunset, and the fort still stands; the army is spent')];return null;}},
{en:{"name": "The Encirclement", "ord": "III", "role": "Qin · Lord Wu'an, Bai Qi", "line": "Hold the Qin fort with your main force, cut the supply road with raiders, and destroy Zhao Kuo's army.", "brief": "Taken in by a Qin ruse, the King of Zhao has replaced Lian Po with Zhao Kuo, who has thrown his entire army across the Dan. The King of Qin has secretly made Bai Qi supreme commander — death to anyone who reveals it. Bai Qi feigns defeat and falls back into the Qin fort, while raiders slip around behind the Zhao army to cut its supply road.", "goals": ["Hold the Qin fort banner", "Have your raiders seize and hold the northeast Supply Road (粮道) until Zhao runs out of grain", "Kill Zhao Kuo, or force the Zhao army to break and surrender"], "tips": ["Keep the main force inside the walls, holding — let the enemy wear itself out. Crossbowmen already stand on the gate towers, shooting from height.", "Raiders lie hidden in the northern and southern woods (units holding in forest cannot be seen). Follow the mountain paths east to take the supply road; keep cavalry on the paths — forests and steep slopes cost horses.", "Once the road is cut, Zhao will turn back to fight its way out. South of the road is a pass between two hills: hold it with one unit and, however many come, only two or three thousand Zhao troops can engage at once.", "Without grain, Zhao morale falls day by day until they throw down their arms and surrender."], "win": "Cut off from grain for forty-six days, Zhao Kuo led his best troops out in a desperate fight and was shot dead by Qin archers. His army broke, and four hundred thousand men surrendered to Lord Wu'an."},name:'合围',ord:'其三',role:'秦 武安君白起',seed:37,hour0:4,hourLen:50,face:{1:0,2:PI},cam:[16,18],
 line:'正兵守秦壁，奇兵绝粮道，围歼赵括大军。',
 brief:'赵王中反间之计，以赵括代廉颇。赵括尽起大军渡丹水来攻。秦王密令白起为上将军，军中敢泄者斩。白起佯败退入秦壁，另遣奇兵绕出赵军之后，断其营垒粮道。',
 goals:['守住秦壁帅旗','奇兵夺取东北“粮道”并坚守，待赵军粮尽','斩赵括，或迫赵军溃降'],
 tips:['正兵退入垒内镇守，以逸待劳；弩手已登门楼，居高射敌。','南北山林中各伏奇兵（镇守于林，敌不能察），沿山间小径东进，夺粮道；骑兵莫离小径，穿林攀险战马折损。','粮道一断，赵军必回师死战突围：粮道南侧是两山夹峙的隘口，以一阵镇守其中，赵军虽众，每次只能上来两三千人。','赵军粮尽则士气日衰，终将弃甲请降。'],
 labels:[{t:'丹水',x:33.6,y:21,s:34},{t:'秦壁',x:11.5,y:15,s:26},{t:'赵营',x:52.5,y:19.6,s:26},{t:'粮道',x:57.3,y:3.4,s:24},{t:'隘',x:55.2,y:9.2,s:22}],
 win:'赵军绝粮四十六日，赵括出锐卒自搏战，秦军射杀之。括军败，卒四十万人降武安君。',
 setup(g){const b=build(g);
  b.river([[31,0],[30,10],[32,19],[30,28],[31,37]]);
  b.road([[15,18],[30,14],[45,16],[50,18]]);b.road([[15,19],[31,25],[45,22],[50,19]]);b.road([[59,2],[55,7],[51,13],[50,17]]);
  b.road([[24,4],[40,3],[52,4],[55,7]]);b.road([[26,34],[36,35],[48,30],[52,24]]);
  b.fort(5,13,14,24,1,[[14,18,2400]]);b.camp(46,14,54,23,2);
  b.cliff([[43,7],[49,7],[51,10]],1);b.cliff([[59,11],[56,9.6],[54.4,12.6]],1.3);b.blob(20,3,4,HILL);b.blob(36,6,3,HILL);b.blob(46,10,2.5,HILL);b.blob(20,34,4,HILL);b.blob(40,32,3,HILL);b.blob(57,7,2,HILL);b.blob(57,30,3.5,HILL);
  b.blob(27,5,3.5,FOREST);b.blob(28,33,3.5,FOREST);b.blob(42,27,2.6,FOREST);b.blob(40,10,2.5,FOREST);b.blob(22,25,2.5,MARSH);
  g.points.push(pt(10,19,1,'帅旗'));g.points.push(pt(55.5,7.5,2,'粮道',12));g.grain[2]=100;
  g.gen[1]=spawn(1,'dun',5000,9,18,{general:true,name:'白起亲卫',nameEn:"Bai Qi's Guard",hold:true});
  spawn(1,'nu',5000,13,17,{hold:true});spawn(1,'nu',5000,13,19,{hold:true});
  spawn(1,'ji',6000,17,17);spawn(1,'ji',6000,17,20);spawn(1,'dun',5000,16,18);
  spawn(1,'qi',5000,27,6,{hold:true,holdT:10,name:'奇兵骑甲阵',nameEn:"Raider Cavalry A"});spawn(1,'ji',5000,26,6,{hold:true,holdT:10,name:'奇兵戟甲阵',nameEn:"Raider Halberds A"});spawn(1,'nu',3000,28,5,{hold:true,holdT:10,name:'奇兵弩甲阵',nameEn:"Raider Crossbows A"});
  spawn(1,'ji',6000,27,32,{hold:true,holdT:10,name:'奇兵戟乙阵',nameEn:"Raider Halberds B"});spawn(1,'nu',3000,27,31,{hold:true,holdT:10,name:'奇兵弩乙阵',nameEn:"Raider Crossbows B"});spawn(1,'dun',5000,29,32,{hold:true,holdT:10,name:'奇兵盾甲阵',nameEn:"Raider Shields A"});spawn(1,'qi',2500,28,31,{hold:true,holdT:10,name:'奇兵骑乙阵',nameEn:"Raider Cavalry B"});
  const f=g.points[0];
  g.gen[2]=spawn(2,'dun',5000,27,18,{general:true,name:'赵括亲卫',nameEn:"Zhao Kuo's Guard",ai:guard(27,18,200)});
  spawn(2,'ji',6000,22,16,{ai:aslt(f.x,f.y),gear:D.wit>=3?'ram':null});spawn(2,'ji',6000,22,21,{ai:aslt(f.x,f.y)});spawn(2,'dun',5000,23,18,{ai:aslt(f.x,f.y)});spawn(2,'nu',4000,25,17,{ai:aslt(18*TS,18*TS)});
  for(const[t,n,x,y]of[['ji',6000,28,15],['ji',6000,28,22],['dun',5000,29,19],['nu',4000,29,16],['qi',3500,27,13],['qi',3500,27,24]])spawn(2,t,n,x,y,{ai:guard(x,y,160),tag:'second'});
  spawn(2,'ji',4000,50,19,{ai:guard(50,19,220),tag:'camp'});spawn(2,'nu',3000,50,16,{ai:guard(50,16,0,{stay:true}),hold:true});
  spawn(2,'ji',3500,55,8,{ai:guard(55,8,180)});spawn(2,'nu',2500,57,10,{ai:guard(57,10,0,{stay:true}),hold:true,fm:'yan'});
  g.e0=0;for(const u of g.units)if(u.side===2)g.e0+=u.n;
  setWeather('sun',PI,1);},
 events:[
  {t:3,f:g=>msg(tr('赵括全军渡水来攻，前锋已近秦壁',"Zhao Kuo's whole army fords the river; the vanguard nears the Qin fort"),'warn')},
  {t:70,f:g=>{msg(tr('赵军后队压上',"The Zhao rear echelon presses forward"),'warn');const f=g.points[0];for(const u of g.units)if(u.tag==='second'){u.ai=aslt(f.x,f.y,u.type==='qi'?{pref:'nu'}:null);u.hold=false;}}},
  {t:260,f:g=>{setWeather('fog',PI,1);msg(tr('暮霭沉沉，夜雾四起',"Evening haze thickens into night fog"));}},
  {t:400,f:g=>{setWeather('sun',PI,1);}}],
 tick(g,dt){const p=g.points[1];
  if(p.side===1)g.grain[2]=Math.max(0,g.grain[2]-dt*.7*100/D.pace);else g.grain[2]=Math.min(100,g.grain[2]+dt*.08);
  if(g.grain[2]<45&&!g.flags.brk){g.flags.brk=1;msg(tr('赵军乏粮，赵括亲率锐卒回师突围！',"Zhao is short of grain! Zhao Kuo leads his best troops back to break out!"),'warn');quote('supply');
   for(const u of g.units)if(u.side===2&&u.ai&&!u.ai.stay){u.ai=aslt(p.x,p.y);u.hold=false;u.path=[];}}},
 onPoint(g,p){if(p.name!=='粮道')return;
  if(p.side===1){msg(tr('奇兵已断赵军粮道！',"Our raiders have cut the Zhao supply road!"),'good');quote('qi');for(const u of g.units)if(u.side===2&&(u.tag==='camp'||(u.type==='qi'&&u.ai&&u.ai.mode))){u.ai=aslt(p.x,p.y);u.hold=false;u.path=[];}}
  else msg(tr('赵军夺回粮道，粮草复通',"Zhao retakes the supply road; grain flows again"),'warn');},
 obj(g){let e=0;for(const u of g.units)if(u.side===2)e+=u.n;
  return[[tr('守住秦壁帅旗','Hold the Qin fort banner'),g.points[0].side===1?0:-1],[tr('断赵军粮道（敌粮 '+Math.ceil(g.grain[2])+'）','Cut the Zhao supply road (enemy grain '+Math.ceil(g.grain[2])+')'),g.points[1].side===1?1:0],[tr('斩赵括或迫其溃降（敌尚存 '+Math.round(e/g.e0*100)+'%）','Kill Zhao Kuo or force a surrender (enemy at '+Math.round(e/g.e0*100)+'%)'),g.gen[2].alive?0:1],[tr('白起无恙','Bai Qi unharmed'),g.gen[1].alive?0:-1]];},
 check(g){if(!g.gen[1].alive)return['lose',tr('白起阵亡','Bai Qi has fallen')];if(g.points[0].side!==1)return['lose',tr('秦壁失守','The Qin fort has fallen')];
  let e=0;for(const u of g.units)if(u.side===2)e+=u.n;if(!g.gen[2].alive||e<g.e0*.2)return['win'];return null;}}
];
function wave(g,list){sfx('drums');const f=g.points[0];let ram=D.wit>=3;for(const[t,n,x,y]of list)spawn(2,t,n,x,y,{gear:ram&&t==='ji'?(ram=false,'ram'):null,ai:aslt(f.x,f.y,t==='qi'?{pref:'nu'}:null),home:{x:60,y:(y+.5)*TS}});msg(tr('秦军渡水来攻',"Qin troops ford the river to attack"),'warn');}
function convoy(g){const u=spawn(1,'liang',1800,58,3,{auto:true,name:'粮队',nameEn:'Supply Train',morale:100});const f=g.points[0];u.path=findPath(u,f.x+40,f.y);u.state='move';msg(tr('粮队已过故关，正沿东北大道入营',"A supply train has passed the Old Pass and is coming down the northeast road"),'good');}

/* ---------- 流程 ---------- */
let done=[];try{done=JSON.parse(localStorage.getItem('changping-done')||'[]');}catch(e){}
let fromEd=false;const exitName=()=>fromEd?tr('回编辑器','Back to Editor'):tr('回到卷首','Back to Title');
const mt=(M,k)=>EN()&&M.en&&M.en[k]!=null&&M.en[k]!==''?M.en[k]:M[k];
const briefHtml=M=>'<p class="ord">'+mt(M,'ord')+'</p><h2>'+mt(M,'name')+'</h2><p class="role">'+mt(M,'role')+'</p><p>'+mt(M,'brief')+'</p><h3>'+tr('军令','Orders')+'</h3><ul>'+mt(M,'goals').map(x=>'<li>'+x+'</li>').join('')+'</ul><h3>'+tr('帐下献策','Counsel from Your Officers')+'</h3><ul>'+mt(M,'tips').map(x=>'<li>'+x+'</li>').join('')+'</ul>';
function exitGame(){if(!fromEd)return toTitle();closeModal();running=false;G=null;ambient();$('game').hidden=true;$('editor').hidden=false;edResize();}
let running=false,last=0,hudT=0,miniT=0,touchy=false,drag=null;
const keys={};
function newGame(mi){
 const M=typeof mi==='number'?MISSIONS[mi]:mi;installTypes(M.data&&M.data.unitTypes);setMusic(M.data&&M.data.music);
 G={mi:typeof mi==='number'?mi:-1,M,s0:[0,0,0],pvp:!!M.pvp,burntL:[],breachL:[],flag0:[],fortList:[],campList:[],tilePaint:false,t:0,map:new Uint8Array(MW*MH),own:new Uint8Array(MW*MH),burnt:new Uint8Array(MW*MH),units:[],gates:[],gateIdx:{},points:[],elev:new Uint8Array(MW*MH),hv:new Float32Array(MW*MH),props:[],floats:[],gap:new Uint8Array(MW*MH),shp:{},ramp:new Uint8Array(MW*MH),tower:new Uint8Array(MW*MH),riverLines:[],roadLines:[],fires:new Map(),arrows:[],parts:[],rings:[],sel:[],
  weather:'sun',wind:0,windStr:1,grain:[null,null,null],gen:[null,null,null],hour0:M.hour0,hourLen:M.paceTime?M.hourLen*100/D.pace:M.hourLen,heat:0,events:[],evi:0,over:null,speed:1,paused:true,uid:1,
  stats:{kill:0,loss:0,surr:0},flags:{},used:{},rnd:rng32(M.seed),nameIdx:{},qt:{},qLast:-99,fireMode:false,ground:null,gctx:null};
 M.setup(G);G.events=M.events.slice().sort((a,b)=>a.t-b.t);
 multi=false;GLD=FLV=null;computeElev();computeGap();for(const u of G.units)if(u.type!=='liang')G.s0[u.side]+=u.n;
 for(const u of G.units)if(u.ai&&u.ai.mode==='guard'&&u.hold&&G.map[tileIdx(u.x,u.y)]===FOREST){u.holdT=10;u.hidden=true;}
 for(const u of G.units)if(u.side===1&&u.hold&&u.holdT>=10&&G.map[tileIdx(u.x,u.y)]===FOREST)u.hidden=true;
 g3Init();paintGround();buildProps();g3Load();hudCache={};try{$('quote').classList.remove('on');}catch(e){}
 cam.z=W<700?.7:1;cam.x=M.cam[0]*TS-W/cam.z/2;cam.y=M.cam[1]*TS-H/cam.z/K/2;
}
function showBrief(mi,ed){
 fromEd=!!ed;newGame(mi);const M=G.M;$('title').hidden=true;$('game').hidden=false;resize();$('log').innerHTML='';closeSub();if(MOB)$('obj').classList.add('shut');
 cam.x=M.cam[0]*TS-W/cam.z/2;cam.y=M.cam[1]*TS-H/cam.z/K/2;
 modal(briefHtml(M)+'<p class="role">'+tr('难度：'+diffLine()+'。可回卷首调整。','Difficulty: '+diffLine()+'. Adjust it on the title screen.')+'</p>',
  [[tr('开战','To Battle'),()=>{closeModal();G.paused=false;sfx('drums');}],[tr('兵法要览','Art of War Primer'),()=>showCodex(()=>showBriefAgain())],[exitName(),exitGame]]);
 running=true;hud();
}
function showBriefAgain(){const M=G.M;modal(briefHtml(M),
  [[G.t>0?tr('继续','Resume'):tr('开战','To Battle'),()=>{closeModal();G.paused=false;}],[exitName(),exitGame]]);}
function endGame(r){
 if(G.over)return;if(G.pvp){G.over=r;if(!G.pvpEnd)G.pvpEnd={w:r[0]==='win'?ME:3-ME,why:'wiped'};pvpShow();return;}
 G.over=r;const win=r[0]==='win',M=G.M;sfx(win?'win':'lose');
 if(win&&G.mi>=0&&!done.includes(G.mi)){done.push(G.mi);try{localStorage.setItem('changping-done',JSON.stringify(done));}catch(e){}}
 const st=tr('歼敌 ','Enemy slain ')+Math.round(G.stats.kill)+(G.stats.surr?tr('　受降 ','　Surrendered ')+Math.round(G.stats.surr):'')+tr('　折损 ','　Our losses ')+Math.round(G.stats.loss)+tr('　历时 ','　Duration ')+(G.t/G.hourLen).toFixed(1)+tr(' 时辰',' double-hours');
 const btn=[];if(win&&G.mi>=0&&G.mi<MISSIONS.length-1)btn.push([tr('下一战','Next Battle'),()=>showBrief(G.mi+1)]);btn.push([tr('再战此役','Fight Again'),()=>showBrief(G.mi>=0?G.mi:mkMission(G.M.data),fromEd)]);btn.push([exitName(),exitGame]);
 modal('<p class="seal '+(win?'':'lost')+'">'+(win?'捷':'败')+'</p><h2>'+mt(M,'name')+(win?tr('　大捷',' — Victory'):tr('　兵败',' — Defeat'))+'</h2><p>'+(win?mt(M,'win'):r[1]+tr('。','.'))+'</p><p class="role">'+st+'</p>',btn);
}
function toTitle(){netClose();fromEd=false;closeModal();running=false;G=null;ambient();$('game').hidden=true;$('editor').hidden=true;$('title').hidden=false;buildTitle();}
function modal(html,btns){const m=$('modal');$('mbody').innerHTML=html;const f=$('mbtns');f.innerHTML='';
 btns.forEach(([t,fn],i)=>{const b=document.createElement('button');b.textContent=t;if(i===0)b.className='pri';b.addEventListener('click',fn);f.appendChild(b);});m.hidden=false;if(G&&!G.pvp)G.wasPaused=G.paused,G.paused=true;}
function closeModal(){$('modal').hidden=true;}
function showCodex(back){modal($(EN()?'codex-en':'codex').innerHTML,[[tr('合上兵书','Close the Book'),()=>{closeModal();if(back)back();else if(G&&!G.over)G.paused=G.wasP2;}]]);}
function buildTitle(){const box=$('mlist');box.innerHTML='';
 const add=(M,ord,won,play,edit)=>{const li=document.createElement('li');li.innerHTML='<span class="ord">'+mt(M,'ord')+'</span><div><h3>'+mt(M,'name')+(EN()?' <small lang="zh">'+M.name+'</small>':'')+(won?'<em class="seal sm">捷</em>':'')+'</h3><p class="role">'+mt(M,'role')+'</p><p>'+mt(M,'line')+'</p></div>';
  const sp=document.createElement('span');sp.className='acts';const b=document.createElement('button');b.textContent=tr('入阵','Play');b.className='pri';b.addEventListener('click',play);sp.appendChild(b);
  if(edit){const e=document.createElement('button');e.textContent=tr('编辑','Edit');e.addEventListener('click',edit);sp.appendChild(e);}li.appendChild(sp);box.appendChild(li);};
 const embedRow=L=>{const M=mkMission(L);add(M,M.ord,false,()=>showBrief(mkMission(L)),()=>openEditor(Object.assign({},L,{id:'lv'+Date.now().toString(36),name:(L.name||'')+'（改）'})));};
 EMBED.filter(L=>L&&L.first).forEach(embedRow);
 MISSIONS.forEach((M,i)=>add(M,M.ord,done.includes(i),()=>showBrief(i)));
 EMBED.filter(L=>!(L&&(L.first||L.pvp))).forEach(embedRow);
 LOCAL.forEach((L,i)=>{const M=mkMission(L);add(M,M.ord,false,()=>showBrief(mkMission(L)),()=>openEditor(L,i));});
 syncDiff();}
function syncDiff(){try{const b=$('g_3d'),c=$('g_2d');b.classList.toggle('on',D.gfx!==2&&!g3Bad);c.classList.toggle('on',D.gfx===2||g3Bad);b.disabled=g3Bad;}catch(e){}for(const k of['force','might','wit','pace','vol']){$('d_'+k).value=D[k];}
 $('o_force').textContent=D.force+'%';$('o_might').textContent=D.might+'%';$('o_wit').textContent=WIT[D.wit-1];$('o_pace').textContent=paceName(D.pace);$('o_vol').textContent=D.snd?D.vol+'%':tr('静音','muted');
 const bs=$('presets').children;for(let i=0;i<bs.length;i++){const p=PRESET[i];bs[i].classList.toggle('on',p.force===D.force&&p.might===D.might&&p.wit===D.wit&&p.pace===D.pace);}}

function resize(){if(!cvEl)return;const f=G&&W?focus():null,r=cvEl.getBoundingClientRect();W=Math.max(200,r.width);H=Math.max(200,r.height);if(f)lookAt(f.x,f.y);layoutMode();dpr=Math.min(2,window.devicePixelRatio||1);
 cvEl.width=W*dpr|0;cvEl.height=H*dpr|0;nc.width=Math.ceil(W/4);nc.height=Math.ceil(H/4);}
function frame(ts){
 requestAnimationFrame(frame);if(!running||!G)return;
 const el=Math.min(.05,(ts-last)/1000||0);last=ts;
 const ps=520*el/cam.z;if(keys.ArrowLeft||keys.a)cam.x-=ps;if(keys.ArrowRight||keys.d)cam.x+=ps;if(keys.ArrowUp||keys.w)cam.y-=ps/K;if(keys.ArrowDown||keys.s)cam.y+=ps/K;NOW=ts/1000;
 if(GLD){const f=focus(),k=1-Math.exp(-el*9),dx=GLD.x-f.x,dy=GLD.y-f.y;lookAt(f.x+dx*k,f.y+dy*k);if(Math.hypot(dx,dy)<3||(GLD.t=(GLD.t||0)+el)>1.2)GLD=null;}
 if(FLV){cam.x-=FLV.x*el/cam.z;cam.y-=FLV.y*el/cam.z/K;const k=Math.exp(-el*5);FLV.x*=k;FLV.y*=k;if(Math.hypot(FLV.x,FLV.y)<12)FLV=null;}
 if(drag&&drag.mode==='touch'&&!drag.moved&&performance.now()-drag.t0>380){drag.mode='box';drag.long=true;drag.shift=true;buzz(18);}
 NET.frameAt=performance.now();
 if(NET.role==='guest'&&G.pvp)guestTick(el);
 else if(!G.paused&&!G.over)for(let i=0;i<G.speed&&!G.over;i++)update(el);
 if(!G)return;
 netHostTick(el);
 music(el);render();hudT-=el;if(hudT<=0){hudT=.2;hud();}miniT-=el;if(miniT<=0){miniT=.25;drawMini();}
}
const toWorld=(sx,sy)=>{if(G3)return G3.unproject(sx,sy);const x=cl(cam.x+sx/cam.z,0,WW-1),v=cam.y*K+sy/cam.z;let y=v/K;for(let i=0;i<4;i++)y=cl((v+hpx(x,cl(y,0,WH-1)))/K,0,WH-1);return{x,y};};
const scrOf=u=>G3?G3.project(u.x,u.y,hpx(u.x,u.y)):({x:(u.x-cam.x)*cam.z,y:((u.y-cam.y)*K-hpx(u.x,u.y))*cam.z});
function applyLang(){const e=EN();
 for(let i=0;i<TNAME.length;i++){TNAME[i]=e?TNAME_EN[i]:TNAME_ZH[i];TNOTE[i]=e?TNOTE_EN[i]:TNOTE_ZH[i];}
 Object.assign(GN,e?GN_EN:GN_ZH);Object.assign(TAC,e?TAC_EN:TAC_ZH);
 for(const k in UT_ZH)if(UT[k])UT[k].name=e?UT_EN[k]:UT_ZH[k];for(const k in FM)FM[k].name=e?FM_EN[k]:FM_ZH[k];
 BRUSH=e?'"Cormorant Garamond",'+BRUSH_ZH:BRUSH_ZH;WIT=e?WIT_EN:WIT_ZH;WN=e?WN_EN:WN_ZH;WD=e?WD_EN:WD_ZH;GAN=e?'ABCDEFGHIJ':GAN_ZH;
 try{document.documentElement.lang=e?'en':'zh-CN';document.title=e?'ZhuLu · Ink-Wash War Game':'逐鹿 水墨兵戏';
  for(const el of document.querySelectorAll('[data-en]')){if(el.dataset.zh===undefined)el.dataset.zh=el.innerHTML;el.innerHTML=e?el.dataset.en:el.dataset.zh;}
  for(const el of document.querySelectorAll('[data-en-label]')){if(el.dataset.zhLabel===undefined)el.dataset.zhLabel=el.getAttribute('aria-label')||'';el.setAttribute('aria-label',e?el.dataset.enLabel:el.dataset.zhLabel);}
  const b=$('blang');b.textContent=e?'中文':'English';b.lang=e?'zh':'en';}catch(_){}}
function setLang(l){LANG=l==='en'?'en':'zh';try{localStorage.setItem('changping-lang',LANG);}catch(e){}applyLang();buildTitle();}
function init(){
 try{touchy=window.matchMedia('(hover:none)').matches;}catch(e){}
 cvEl=$('cv');ctx=cvEl.getContext('2d');nc=mkCanvas(10,10);nctx=nc.getContext('2d');miniEl=$('mini');mctx=miniEl.getContext('2d');
 loadLevels();try{edInit();}catch(e){}
 applyLang();buildTitle();netInit();window.addEventListener('resize',resize);
 try{$('bedit').addEventListener('click',()=>openEditor());}catch(e){}
 try{document.fonts.load('600 30px "Cormorant Garamond"','Fire Hold');}catch(e){}
 try{document.fonts.load('30px "Ma Shan Zheng"','逐鹿长平丹水故关秦壁赵垒营西粮道戟盾弩骑帅将守伏溃死疾火攻');}catch(e){}
 const ptrs=new Map(),pos=e=>{const r=cvEl.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
 const two=()=>{const a=[...ptrs.values()];return{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.max(20,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y))};};
 // 先认旗，再认阵；触屏未选军阵时放宽到三十余像素
 const pick=(p,w,side)=>{const f=flagAt(p.x,p.y,side)||pickUnit(w.x,w.y,side);if(f||!touchy||(side===ME&&G.sel.length&&!multi))return f;let b=null,bd=34;for(const u of G.units){if(u.side!==side||!u.alive||(side!==ME&&!u.vis))continue;const q=scrOf(u),d=Math.hypot(q.x-p.x,q.y-12-p.y);if(d<bd){bd=d;b=u;}}return b;};
 const mine=(p,w)=>{const u=pick(p,w,ME);return u&&!u.auto&&u.state!=='rout'?u:null;};
 const aim=(p,w)=>{const e=pick(p,w,3-ME);return e?{x:e.x,y:e.y}:w;};
 let lastTap={t:0,u:null};
 const unlong=e=>{const ce=e.getCoalescedEvents?e.getCoalescedEvents()[0]:null;if(drag&&drag.long&&!drag.moved&&(ce||e).timeStamp-drag.ts<360){drag.mode='touch';drag.long=drag.shift=false;drag.t0=Infinity;}};   // 卡顿时帧会迟到，以事件时间戳为准：短按、快拖不算长按
 cvEl.addEventListener('contextmenu',e=>e.preventDefault());
 cvEl.addEventListener('pointerdown',e=>{if(!G||G.over)return;try{cvEl.setPointerCapture(e.pointerId);}catch(_){}const p=pos(e);ptrs.set(e.pointerId,p);touchy=e.pointerType!=='mouse';GLD=FLV=null;
  if(ptrs.size===2){drag=Object.assign({mode:'pinch'},two());return;}if(ptrs.size>2)return;
  drag={mode:e.pointerType==='mouse'?(e.button===0?'box':e.button===2?'order':'pan'):'touch',sx:p.x,sy:p.y,x:p.x,y:p.y,vx:0,vy:0,lt:performance.now(),t0:performance.now(),ts:e.timeStamp,moved:false,shift:e.shiftKey};});
 cvEl.addEventListener('pointermove',e=>{if(!drag||!ptrs.has(e.pointerId))return;const p=pos(e);ptrs.set(e.pointerId,p);
  if(drag.mode==='pinch'){if(ptrs.size===2){const q=two();grab(drag.x,drag.y,q.x,q.y,q.d/drag.d);Object.assign(drag,q);}return;}
  unlong(e);const ox=drag.x,oy=drag.y;drag.x=p.x;drag.y=p.y;if(!drag.moved&&Math.hypot(p.x-drag.sx,p.y-drag.sy)>(touchy?10:7))drag.moved=true;
  if(drag.moved&&(drag.mode==='pan'||drag.mode==='touch')){grab(ox,oy,p.x,p.y,1);const t=performance.now(),dt=Math.max(8,t-drag.lt)/1000,k=.35;drag.vx+=((p.x-ox)/dt-drag.vx)*k;drag.vy+=((p.y-oy)/dt-drag.vy)*k;drag.lt=t;}});
 const up=e=>{if(!ptrs.has(e.pointerId))return;const prevSel=G?G.sel.slice():[];const p=pos(e);ptrs.delete(e.pointerId);if(!drag||!G)return;
  if(drag.mode==='pinch'){if(ptrs.size===1){const q=[...ptrs.values()][0];drag={mode:'touch',moved:true,sx:q.x,sy:q.y,x:q.x,y:q.y,vx:0,vy:0,lt:performance.now(),t0:performance.now()};}else if(!ptrs.size)drag=null;return;}if(ptrs.size)return;unlong(e);const d=drag;drag=null;const w=toWorld(p.x,p.y);
  if(d.mode==='touch'&&d.moved){if(performance.now()-d.lt<60&&Math.hypot(d.vx,d.vy)>120)FLV={x:cl(d.vx,-2600,2600),y:cl(d.vy,-2600,2600)};return;}
  if(d.mode==='box'){if(!d.moved){if(G.tacMode)return tacAt(aim(p,w));if(G.fireMode)return fireAt(w);const u=mine(p,w);
    if(u){if(d.shift){const i=G.sel.indexOf(u);if(i>=0)G.sel.splice(i,1);else G.sel.push(u);}else G.sel=[u];}else if(!d.shift)G.sel=[];}
   else{const ax=Math.min(d.sx,p.x),ay=Math.min(d.sy,p.y),bx=Math.max(d.sx,p.x),by=Math.max(d.sy,p.y);
    const s=G.units.filter(u=>{if(u.side!==ME||u.auto||u.state==='rout')return false;const q=scrOf(u);return q.x>=ax&&q.x<=bx&&q.y>=ay-8&&q.y<=by+8;});G.sel=d.shift?[...new Set(G.sel.concat(s))]:s;}}
  else if(d.mode==='order'){const a=aim(p,w);if(G.tacMode)tacAt(a);else if(G.fireMode)G.fireMode=false;else order(a.x,a.y);}
  else if(d.mode==='touch'){if(G.tacMode){buzz(12);return tacAt(aim(p,w));}if(G.fireMode){buzz(12);return fireAt(w);}
   const foe=G.sel.length?flagAt(p.x,p.y,3-ME):null,u=foe?null:mine(p,w),now=e.timeStamp;
   if(u&&lastTap.u===u&&now-lastTap.t<340){G.sel=G.units.filter(o=>o.side===ME&&!o.auto&&o.kind===u.kind&&o.state!=='rout');lastTap.u=null;}
   else if(u){lastTap={t:now,u};if(multi)G.sel=G.sel.includes(u)?G.sel.filter(o=>o!==u):G.sel.concat(u);else if(G.sel.length===1&&G.sel[0]===u)G.sel=[];else G.sel=[u];}
   else if(G.sel.length){const a=aim(p,w);buzz(12);order(a.x,a.y);}}
  {const nw=G.sel.filter(u=>!prevSel.includes(u));if(nw.length)hail(nw);if(G.sel.length)use('select');if(G.sel.length>1)use('multi');}
  hudT=0;};
 cvEl.addEventListener('pointerup',up);cvEl.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);drag=null;});
 cvEl.addEventListener('dblclick',e=>{if(!G||touchy)return;const p=pos(e),w=toWorld(p.x,p.y),u=pickUnit(w.x,w.y,ME);if(u&&!u.auto){G.sel=G.units.filter(o=>o.side===ME&&!o.auto&&o.kind===u.kind&&o.state!=='rout');hail(G.sel);use('select');if(G.sel.length>1)use('multi');}});
 cvEl.addEventListener('wheel',e=>{e.preventDefault();if(!G)return;const p=pos(e);GLD=FLV=null;grab(p.x,p.y,p.x,p.y,e.deltaY<0?1.1:.91);},{passive:false});
 const mj=e=>{if(!G)return;const r=miniEl.getBoundingClientRect();GLD=FLV=null;lookAt((e.clientX-r.left)/r.width*WW,(e.clientY-r.top)/r.height*WH);};
 miniEl.addEventListener('pointerdown',e=>{try{miniEl.setPointerCapture(e.pointerId);}catch(_){}mj(e);});miniEl.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')mj(e);});
 $('btns').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cmd(b.dataset.c);hudT=0;}});
 $('tacmenu').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cmd(b.dataset.c);$('tacmenu').hidden=true;hudT=0;}});
 $('siegemenu').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cmd(b.dataset.c);$('siegemenu').hidden=true;hudT=0;}});
 $('formmenu').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cmd(b.dataset.c);$('formmenu').hidden=true;hudT=0;}});
 $('roster').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!G||G.over)return;if(b.dataset.id)rosterTap(+b.dataset.id);else if(b.id==='bmulti'){multi=!multi;sfx('tick');if(multi)msg(tr('多选：逐一轻点军阵增减','Multi-select: tap units to add or remove them'),'',ME);}else{const s=selOK(),all=G.units.filter(u=>u.side===ME&&!u.auto&&u.alive&&u.state!=='rout');if(s.length===all.length)cmd('none');else cmd('all');}hudT=0;});
 $('bnone').addEventListener('click',()=>{cmd('none');hudT=0;});
 $('selinfo').addEventListener('click',()=>$('selinfo').classList.toggle('full'));
 $('bmenu').addEventListener('click',()=>$('more').classList.toggle('open'));$('more').addEventListener('click',()=>$('more').classList.remove('open'));
 $('bpause').addEventListener('click',()=>{cmd('pause');hudT=0;});$('bspeed').addEventListener('click',()=>{cmd('speed');hudT=0;});
 $('bhelp').addEventListener('click',()=>{if(!G)return;G.wasP2=G.paused;showCodex();});
 $('bquit').addEventListener('click',()=>{if(!G)return;const was=G.paused;modal(tr('<h2>收兵</h2><p>此役尚未分胜负，确定离开？</p>','<h2>Withdraw</h2><p>The battle is not yet decided. Leave the field?</p>'),[[tr('继续作战','Keep Fighting'),()=>{closeModal();G.paused=was;}],[tr('军令与献策','Orders & Counsel'),showBriefAgain],[exitName(),exitGame]]);});
 $('bcodex').addEventListener('click',()=>showCodex());
 try{$('blang').addEventListener('click',()=>{setLang(EN()?'zh':'en');sfx('tick');});}catch(e){}
 for(const k of['force','might','wit','pace','vol'])$('d_'+k).addEventListener('input',e=>{D[k]=+e.target.value;if(k==='vol'){D.snd=D.vol>0;audio();if(SND.master)SND.master.gain.value=D.vol/100;sfx('pluck');}saveD();syncDiff();});
 try{for(const[id,v]of[['g_3d',3],['g_2d',2]])$(id).addEventListener('click',()=>{D.gfx=v;saveD();syncDiff();sfx('tick');});}catch(e){}
 $('presets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;Object.assign(D,PRESET[+b.dataset.p]);saveD();syncDiff();sfx('tick');});
 $('bsnd').addEventListener('click',()=>{D.snd=!D.snd;if(D.snd&&D.vol===0)D.vol=70;saveD();if(D.snd){audio();if(SND.master)SND.master.gain.value=D.vol/100;sfx('pluck');}else ambient();hudT=0;});
 $('bobj').addEventListener('click',()=>$('obj').classList.toggle('shut'));
 const KM={t:'tac',e:'siege',b:'build',g:'hold',x:'stop',f:'split',c:'merge',r:'march',v:'fire','1':'fang','2':'feng','3':'yuan','4':'yan',q:'all',' ':'pause'};
 window.addEventListener('keydown',e=>{if(!G||!$('modal').hidden)return;const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(k==='Escape'){G.tacMode=null;G.fireMode=false;G.sel=[];return;}
  if(KM[k]){e.preventDefault();cmd(KM[k]);hudT=0;return;}keys[k]=true;if(k.startsWith('Arrow'))e.preventDefault();});
 window.addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=false;});
 requestAnimationFrame(frame);
}
/* ====================================================================
   数据战役：一关就是一个 JSON 对象。格式说明见下方 FORMAT_DOC（编辑器“格式”页同文）。
   ==================================================================== */
const FORMAT_DOC=`【怎样加一关】
三选一：① 在编辑器里画好，点“保存”（存在本机浏览器）；② 在编辑器“导入导出”页粘贴 JSON 再点“载入”；
③ 直接改网页源码：把关卡对象加进 <script type="application/json" id="levels"> 里的数组，卷首就会多出一关。
地图固定 60×38 格，坐标 x 0–59 自西向东，y 0–37 自北向南。时间单位是秒（“息”）。

【关卡对象】
{
 "id":"唯一标识", "name":"战役名", "ord":"序（如 别传）", "role":"我方主帅", "line":"一句话任务",
 "brief":"战前形势", "goals":["军令…"], "tips":["献策…"], "winText":"胜后题记",
 "first":false,                                             // true：卷首排在所有战役之前（如教学关）
 "seed":7, "hour0":5, "hourLen":50, "paceTime":false,      // hour0: 0子 1丑 … 11亥；hourLen: 每时辰多少秒；戌亥子丑寅为夜
 "face":{"1":0,"2":3.1416},                                 // 双方开局朝向（弧度，0 朝东，3.1416 朝西，-1.5708 朝北）
 "cam":[12,19], "weather":{"type":"sun|rain|fog","wind":0,"str":1},   // wind: 风吹去的方向（弧度）；str 2 为大风

 // 地形两种写法，可并用（先 rows 后 draw）：
 "rows":["60 个字符一行，共 38 行"],     // . 平地  ^ 山丘  f 林地  ~ 河流  = 浅滩  - 道路  % 沮泽  A 绝壁
 "draw":[                                  // 矢量画法，写起来快；须先画河、后画路（路过河处自动成浅滩）
  {"op":"river","pts":[[21,0],[20,8],[23,18]]}, {"op":"road","pts":[[0,10],[28,10]]},
  {"op":"hill","x":30,"y":4,"r":4.5}, {"op":"forest","x":28,"y":15,"r":3}, {"op":"marsh","x":14,"y":20,"r":2.5},
  {"op":"cliff","pts":[[44,0],[44,10]],"r":1} ],
 "forts":[{"x0":38,"y0":13,"x1":48,"y1":24,"side":1,"gates":[[38,18,1800]]}],   // 城垒：四周是墙，gates 为 [x,y,耐久]，须在墙上
 "camps":[{"x0":46,"y0":14,"x1":54,"y1":23,"side":2}],                            // 无墙营地
 "points":[{"x":43.5,"y":19,"side":1,"name":"帅旗","time":8}],                    // 据点，序号从 0 起；time 为夺旗所需秒数
 "labels":[{"t":"丹水","x":24.6,"y":13,"s":34}],

 "units":[{"side":1,"type":"ji","n":5000,"x":34,"y":17,
           "name":"可省","general":false,"hold":false,"ambush":false,"fm":"fang|feng|yuan|yan","gear":"ram|ladder|cata","tag":"分组名",
           "ai":{"mode":"guard|stay|assault","leash":220,"point":0,"goal":[9,19],"pref":"nu","focus":false}}],
   // type: ji 戟兵  dun 盾兵  nu 弩手  qi 骑兵，或 unitTypes 里自定的名字。general:true 的一阵即主将。
   // ai 只对敌军（side 2）有效：guard 驻守并追出 leash 远；stay 死守；assault 进攻某据点(point)或坐标(goal)。

 "grain":[{"side":1,"start":70,"drain":0.2},                    // 粮草：每秒消耗 drain，归零后士气日衰直至溃散、请降
          {"side":2,"start":100,"drain":0.7,"regen":0.08,"cutBy":0}],   // cutBy: 只有该序号的据点落入对方手中时才消耗
 "events":[ {"t":10,"do":"msg","text":"军报","kind":"warn|good"},
            {"t":30,"do":"spawn","text":"敌军来攻","units":[ …同 units… ]},
            {"t":90,"do":"convoy","from":[58,3],"to":0,"gain":35,"n":1800},       // 我方粮队走向据点 to，入营加粮 gain
            {"t":120,"do":"weather","type":"rain","wind":0.785,"str":1,"text":"天降大雨"},
            {"t":180,"do":"retask","tag":"后队","ai":{"mode":"assault","point":0},"text":"敌军后队压上"},
            {"t":200,"do":"grain","side":1,"add":20}, {"t":1,"do":"lesson","title":"行军","text":"第一段\\n第二段","ok":"领命"},
            {"do":"flag","name":"一"}, {"t":1,"do":"sfx","name":"drums"}, {"t":300,"do":"lose","text":"…"}, {"t":300,"do":"win"} ],
 "triggers":[{"when":<条件>,"do":[<同 events 的动作，不写 t>]}],                 // 条件首次成立时触发一次
   // lesson：弹出教示并暂停，点按钮后继续（text 里 \\n 分段）；flag：立一个标记，供条件 {"type":"flag"} 判断，用来让教学一步接一步

 "win":[<条件>, …],            // 满足其一即胜。缺省：敌军全灭
 "lose":[{"when":<条件>,"text":"败因"}],    // 缺省：我军主将阵亡。另外“我军全灭”恒为败
 "objectives":[{"text":"断敌粮道（敌粮 {grain2}）","done":<条件>,"fail":<条件>}],  // 左上角军令；缺省用 goals
   // 文本可用 {grain1} {grain2} {conv}入营粮队数 {lost}失粮队数 {enemy}敌军剩余百分比 {hours}已过时辰

 "unitTypes":{"che":{"name":"战车","ch":"车","base":"qi","spd":74,"atk":1.35,"def":1.15,"range":0,"weapon":"驷马战车",
                     "charge":1.25,"shot":1,"arrowDef":1,"gate":1,"counters":{"nu":1.6,"ji":0.75},"weakTo":{"ji":1.7}}},
   // base 决定画法与兵种规则（ji/dun/nu/qi 之一）；counters: 我打谁的倍率；weakTo: 谁打我的倍率；
   // range>0 即远射；shot 箭矢杀伤、arrowDef 受箭倍率、charge 冲锋倍率、gate 撞门倍率；ch 是旗上的字。
 "music":{"scale":"gong|shang|jue|zhi|yu 或 9 个频率","gap":[1.6,4.8],"vol":0.3,"drum":0.28},
 "sfx":{"horn":[["tone",110,116,1.3,"sawtooth",0.08,0],["hiss",0.3,"bandpass",800,400,2,0.2,0],["drum",1,0.2],["pluck",4,1,0.4]]}
   // 同名覆盖内置音效，或新增后用事件 {"do":"sfx","name":…} 播放。
   // tone: 起频,止频,时长,波形,音量,延时   hiss: 时长,滤波,起频,止频,Q,音量,延时   drum: 力度,延时   pluck: 音阶第几音,力度,延时
   // 内置音效名：clash arrow thud crash fall fire gong horn pluck qin tick move drum drums hail hoof win lose
}

【英文版】卷首可切换中文 / English。英文模式下读这些字段，缺省时沿用中文：
 "en":{"name":"…","ord":"…","role":"…","line":"…","brief":"…","goals":["…"],"tips":["…"],"winText":"…"}
 事件与触发器动作：text_en；lesson 另有 title_en、ok_en；军阵与粮队：name_en；unitTypes：name_en、weapon_en；
 objectives 与 lose：text_en。地图题字、据点名、旗上字、孙子语录、士卒呼喝始终用中文；英文里提到据点可括注中文，如 Supply Corridor (甬道)。

【条件】
{"type":"point","i":0,"side":1}        据点 i 归 side 所有
{"type":"dead","side":2}               该方主将已亡（或已降）
{"type":"tagDead","tag":"后队"}        带此标签的军阵已全灭
{"type":"wiped","side":2}              该方已无军阵
{"type":"strength","side":2,"below":25} 该方兵力不足开局（含援军）的百分之几
{"type":"grain","side":2,"below":0}    该方粮草不高于某值
{"type":"convoys","n":2} / {"type":"convoysLost","n":2}   粮队入营数 / 被劫数
{"type":"time","t":300} 或 {"type":"time","hours":6}      开战后已过多久
{"type":"near","x":30,"y":19,"r":2,"n":1}  我方（side 缺省为 1）至少 n 阵进到 (x,y) 周围 r 格内
{"type":"flag","name":"一"}            事件或触发器立过此标记
{"type":"used","c":"feng"}             玩家下过此令；c 可为数组，须全部下过。可用：select 点选 multi 多选 all 全选 move 行军 attack 进攻
                                       fang feng yuan yan 四阵  hold 镇守 stop 止步 march 急行 split 分兵 merge 合兵 build 筑楼
                                       ram ladder cata 攻城器  fire 火攻得手  tac 用过战术 wings rear side 三种战术
{"type":"all","of":[…]}  {"type":"any","of":[…]}  {"type":"not","of":<条件>}

【联机对战】关卡加上 "pvp":true 就会出现在“联机对战”的战图列表里（不再出现在卷首的战役列表）。对战时二号阵营由应战者指挥，
其 ai 设置无效；胜负改为：主将阵亡、开局时属于己方的据点被夺、或全军覆没者负。难度设置不作用于对战。事件、粮草规则照常生效。

【提醒】删掉据点会让后面的据点序号前移，规则里引用的序号要跟着改。敌军兵力与战力还会按卷首的难度设置缩放。`;

const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TCH={'.':PLAIN,'^':HILL,'f':FOREST,'~':RIVER,'=':FORD,'-':ROAD,'%':MARSH,'A':CLIFF},TCHR=[];for(const k in TCH)TCHR[TCH[k]]=k;
let EMBED=[],LOCAL=[];
function loadLevels(){try{const el=$('levels');if(el&&el.textContent)EMBED=JSON.parse(el.textContent);}catch(e){EMBED=[];}
 try{LOCAL=JSON.parse(localStorage.getItem('changping-levels')||'[]')||[];}catch(e){LOCAL=[];}if(!Array.isArray(EMBED))EMBED=[];if(!Array.isArray(LOCAL))LOCAL=[];}
const saveLocal=()=>{try{localStorage.setItem('changping-levels',JSON.stringify(LOCAL));return true;}catch(e){return false;}};

/* 自定兵种 */
let CUSTOM_KINDS=[],CT_ADDED=[];
function installTypes(def){for(const k of CUSTOM_KINDS){delete UT[k];delete CT[k];}for(const[a,b]of CT_ADDED)if(CT[a])delete CT[a][b];CUSTOM_KINDS=[];CT_ADDED=[];
 for(const k in def||{}){if(UT[k])continue;const d=def[k]||{},base=UT[d.base]&&!UT[d.base].base&&d.base!=='liang'?d.base:'ji';
  UT[k]=Object.assign({},UT[base],d,{base,name:esc(tr(d.name||k,d.name_en)),ch:String(d.ch||UT[base].ch).slice(0,1),weapon:d.weapon?esc(tr(d.weapon,d.weapon_en)):''});CT[k]=Object.assign({},CT[base],d.counters);CUSTOM_KINDS.push(k);}
 for(const k of CUSTOM_KINDS){const wk=(def[k]||{}).weakTo||{};for(const o in wk)if(CT[o]&&CT[o][k]===undefined){CT[o][k]=wk[o];CT_ADDED.push([o,k]);}}}

function applyTerrain(g,L,b){
 if(L.rows)for(let y=0;y<MH&&y<L.rows.length;y++){const r=String(L.rows[y]);for(let x=0;x<MW&&x<r.length;x++){const t=TCH[r[x]];if(t!==undefined)g.map[y*MW+x]=t;}}
 for(const o of L.draw||[]){if(o.op==='river')b.river(o.pts);else if(o.op==='road')b.road(o.pts);else if(o.op==='cliff')b.cliff(o.pts,o.r);
  else if(o.op==='hill')b.blob(o.x,o.y,o.r||3,HILL);else if(o.op==='forest')b.blob(o.x,o.y,o.r||3,FOREST);else if(o.op==='marsh')b.blob(o.x,o.y,o.r||2.5,MARSH);}}
function terrainOf(L){const g={map:new Uint8Array(MW*MH),own:new Uint8Array(MW*MH),tower:new Uint8Array(MW*MH),gates:[],gateIdx:{},riverLines:[],roadLines:[],fortList:[],campList:[],rnd:rng32(L.seed||7)};applyTerrain(g,L,build(g));return g.map;}
const rowsOf=grid=>{const rows=[];for(let y=0;y<MH;y++){let s='';for(let x=0;x<MW;x++)s+=TCHR[grid[y*MW+x]]||'.';rows.push(s);}return rows;};
const ci=(v,a,b)=>cl(Math.round(Number(v)||0),a,b);
function aiOf(g,a,tx,ty){if(!a)return null;
 if(a.mode==='assault'){let gx,gy;if(a.point!==undefined&&a.point!==''&&g.points[a.point]){gx=g.points[a.point].x;gy=g.points[a.point].y;}else if(a.goal&&a.goal.length>=2){gx=(a.goal[0]+.5)*TS;gy=(a.goal[1]+.5)*TS;}
  else{const p=g.points.find(p=>p.side===1)||g.gen[1]||{x:WW/2,y:WH/2};gx=p.x;gy=p.y;}
  return aslt(gx,gy,{pref:a.pref||undefined,focus:!!a.focus,aggro:a.aggro});}
 const o={pref:a.pref||undefined};if(a.mode==='stay')o.stay=true;return guard(a.post?a.post[0]:tx,a.post?a.post[1]:ty,a.leash||220,o);}
function mkUnit(g,s){const side=s.side===1?1:2,o={};if(s.name)o.name=esc(s.name);if(s.name_en)o.nameEn=esc(s.name_en);if(s.general)o.general=true;if(s.fm&&FM[s.fm])o.fm=s.fm;if(s.tag)o.tag=String(s.tag);if(s.gear&&GN[s.gear])o.gear=s.gear;
 if(s.hold||s.ambush||(s.ai&&s.ai.mode==='stay'))o.hold=true;if(s.ambush)o.holdT=10;if(typeof s.face==='number')o.face=s.face;
 const x=ci(s.x,0,MW-1),y=ci(s.y,0,MH-1);if(side===2)o.ai=aiOf(g,s.ai||{mode:'guard'},x,y);
 const type=UT[s.type]&&s.type!=='liang'?s.type:'ji',u=spawn(side,type,cl(Number(s.n)||3000,300,30000),x,y,o);if(u.general)g.gen[side]=u;return u;}
const lt=(a,k)=>a[k+'_en']!=null&&EN()?a[k+'_en']:a[k];
function runAct(g,a){if(!a)return;const txt=lt(a,'text');switch(a.do){
 case'msg':msg(txt||'',a.kind);break;
 case'weather':setWeather(a.type||'sun',typeof a.wind==='number'?a.wind:g.wind,a.str||1);if(txt)msg(txt);break;
 case'spawn':{let foe=false;for(const s of a.units||[]){const u=mkUnit(g,s);g.s0[u.side]+=u.n;if(u.side===2)foe=true;}if(foe)sfx('drums');if(txt)msg(txt,a.kind||(foe?'warn':'good'));break;}
 case'convoy':{const f=a.from||[58,3],u=spawn(1,'liang',a.n||1800,ci(f[0],0,MW-1),ci(f[1],0,MH-1),{auto:true,name:esc(lt(a,'name')||tr('粮队','Supply Train')),morale:100});u.dest=a.to|0;u.gain=a.gain===undefined?35:a.gain;
  const p=g.points[u.dest]||g.points[0];if(p){u.path=findPath(u,p.x+40,p.y);u.state='move';}msg(txt||tr('粮队已上路','A supply train is on the road'),'good');break;}
 case'retask':for(const u of g.units)if(u.side===2&&u.tag===a.tag){u.ai=aiOf(g,a.ai||{mode:'assault'},u.x/TS|0,u.y/TS|0);u.hold=false;u.path=[];}if(txt)msg(txt,a.kind||'warn');break;
 case'grain':{const s=a.side===2?2:1;if(a.set!==undefined)g.grain[s]=a.set;if(a.add)g.grain[s]=cl((g.grain[s]||0)+a.add,0,100);break;}
 case'sfx':sfx(String(a.name));break;
 case'flag':g.flags['f_'+String(a.name||'')]=1;break;
 case'lesson':{const pv=g.paused,ti=lt(a,'title');modal((ti?'<p class="ord">'+tr('教示','Lesson')+'</p><h2>'+esc(ti)+'</h2>':'')+String(txt||'').split('\n').map(x=>'<p>'+esc(x)+'</p>').join(''),[[esc(lt(a,'ok')||tr('领命','Understood')),()=>{closeModal();if(G===g)g.paused=pv;}]]);break;}
 case'win':g.flags.forceWin=1;break;
 case'lose':g.flags.forceLose=esc(txt||tr('兵败','Defeated'));break;}}
function strength(g,side){let n=0;for(const u of g.units)if(u.side===side&&u.type!=='liang')n+=u.n;return n;}
function cond(g,c){if(!c)return false;const s=c.side===1?1:2;switch(c.type){
 case'point':return !!g.points[c.i|0]&&g.points[c.i|0].side===(c.side===2?2:1);
 case'dead':{const u=g.gen[s];return !!u&&!u.alive;}
 case'tagDead':return !g.units.some(u=>u.tag===c.tag);
 case'time':return g.t>=(c.hours!==undefined?c.hours*g.hourLen:c.t||0);
 case'convoys':return(g.convArr||0)>=(c.n||1);
 case'convoysLost':return(g.convLost||0)>=(c.n||1);
 case'strength':return g.s0[s]>0&&strength(g,s)/g.s0[s]*100<(c.below||20);
 case'wiped':return !g.units.some(u=>u.side===s&&u.type!=='liang');
 case'grain':{const k=c.side===2?2:1;return g.grain[k]!==null&&g.grain[k]<=(c.below||0);}
 case'used':return [].concat(c.c||[]).every(k=>!!(g.used&&g.used[k]));
 case'flag':return !!g.flags['f_'+String(c.name||'')];
 case'near':{const s=c.side===2?2:1,r=(Number(c.r)||2)*TS,x=(Number(c.x)||0)*TS,y=(Number(c.y)||0)*TS,need=c.n||1;let k=0;for(const u of g.units)if(u.alive&&u.side===s&&u.type!=='liang'&&u.state!=='rout'&&Math.hypot(u.x-x,u.y-y)<=r)k++;return k>=need;}
 case'all':return(c.of||[]).every(x=>cond(g,x));
 case'any':return(c.of||[]).some(x=>cond(g,x));
 case'not':return !cond(g,c.of);}
 return false;}
function fillTxt(g,t){return esc(t).replace(/\{(\w+)\}/g,(m,k)=>{switch(k){case'grain1':return Math.ceil(g.grain[1]||0);case'grain2':return Math.ceil(g.grain[2]||0);case'conv':return g.convArr||0;case'lost':return g.convLost||0;
 case'enemy':return g.s0[2]?Math.round(strength(g,2)/g.s0[2]*100):0;case'hours':return(g.t/g.hourLen).toFixed(1);}return m;});}
function mkMission(L){
 const lines=a=>(Array.isArray(a)?a:[]).map(esc);
 const M={data:L,name:esc(L.name||'无名之战'),ord:esc(L.ord||'自拟'),role:esc(L.role||''),seed:L.seed||7,hour0:typeof L.hour0==='number'?L.hour0:5,hourLen:L.hourLen>5?L.hourLen:50,paceTime:!!L.paceTime,
  face:{1:Number((L.face||{})[1])||0,2:(L.face||{})[2]===undefined?PI:Number(L.face[2])||0},cam:Array.isArray(L.cam)&&L.cam.length>=2?L.cam:[30,19],line:esc(L.line||''),brief:esc(L.brief||''),goals:lines(L.goals),tips:lines(L.tips),
  labels:(L.labels||[]).filter(l=>l&&l.t).map(l=>({t:String(l.t),x:Number(l.x)||0,y:Number(l.y)||0,s:cl(Number(l.s)||26,12,60)})),win:esc(L.winText||'此战告捷。')};
 {const e=L.en&&typeof L.en==='object'?L.en:{};M.en={name:esc(e.name||''),ord:esc(e.ord||''),role:esc(e.role||''),line:esc(e.line||''),brief:esc(e.brief||''),goals:Array.isArray(e.goals)&&e.goals.length?lines(e.goals):null,tips:Array.isArray(e.tips)&&e.tips.length?lines(e.tips):null,win:esc(e.winText||'')};
  if(!M.en.name)M.en.name=M.name;if(!M.en.ord)M.en.ord=L.ord?M.ord:'Custom';if(!M.en.win)M.en.win=L.winText?M.win:'Victory.';}
 M.setup=g=>{const b=build(g);g.tilePaint=!!L.rows;g.convArr=0;g.convLost=0;applyTerrain(g,L,b);
  for(const f of L.forts||[]){const x0=ci(Math.min(f.x0,f.x1),0,MW-3),y0=ci(Math.min(f.y0,f.y1),0,MH-3),x1=ci(Math.max(f.x0,f.x1),x0+2,MW-1),y1=ci(Math.max(f.y0,f.y1),y0+2,MH-1);
   b.fort(x0,y0,x1,y1,f.side===1?1:2,(f.gates||[]).filter(q=>{const x=q[0],y=q[1];return x>=x0&&x<=x1&&y>=y0&&y<=y1&&((x===x0||x===x1)!==(y===y0||y===y1));}).map(q=>[q[0],q[1],cl(Number(q[2])||1500,100,9000)]));}
  for(const c of L.camps||[])b.camp(ci(Math.min(c.x0,c.x1),0,MW-1),ci(Math.min(c.y0,c.y1),0,MH-1),ci(Math.max(c.x0,c.x1),0,MW-1),ci(Math.max(c.y0,c.y1),0,MH-1),c.side===1?1:2);
  for(const p of L.points||[])g.points.push(pt(cl(Number(p.x)||0,1,MW-1),cl(Number(p.y)||0,1,MH-1),p.side===2?2:1,String(p.name||'旗').slice(0,4),p.time));
  for(const r of L.grain||[])g.grain[r.side===2?2:1]=r.start===undefined?100:r.start;
  for(const s of L.units||[])mkUnit(g,s);
  const w=L.weather||{};setWeather(w.type==='rain'||w.type==='fog'?w.type:'sun',Number(w.wind)||0,w.str>1?2:1);};
 M.events=(L.events||[]).map(e=>({t:Number(e.t)||0,f:g=>runAct(g,e)}));
 M.tick=(g,dt)=>{
  for(const r of L.grain||[]){const s=r.side===2?2:1,k=G.pvp?1:s===1?D.pace/100:100/D.pace;if(g.grain[s]===null)continue;
   const cut=r.cutBy===undefined||r.cutBy===null||(g.points[r.cutBy]&&g.points[r.cutBy].side!==s);
   if(cut)g.grain[s]=Math.max(0,g.grain[s]-dt*(r.drain||0)*k);else g.grain[s]=Math.min(100,g.grain[s]+dt*(r.regen||0));
   if(g.grain[s]<=0){if(!g.flags['st'+s]){g.flags['st'+s]=1;msg(s===1?tr('军中粮尽，士卒饥疲','Our grain is gone; the soldiers grow hungry and weak'):tr('敌军粮尽，军心动摇','The enemy is out of grain; their resolve wavers'),s===1?'warn':'good');quote('supply');}}else g.flags['st'+s]=0;}
  for(const u of g.units)if(u.type==='liang'&&u.alive&&u.dest!==undefined){const p=g.points[u.dest]||g.points[0];if(!p)continue;
   if(dist(u,p)<110){u.alive=false;g.convArr++;if(g.grain[1]!==null)g.grain[1]=Math.min(100,g.grain[1]+u.gain);msg(tr('粮队入营，军心大定',"Supply train in camp: the army takes heart"),'good');for(const o of g.units)if(o.side===1)o.morale=Math.min(100,o.morale+12);}
   else if(!u.path.length)u.path=findPath(u,p.x+40,p.y);}
  g.trT=(g.trT||0)-dt;if(g.trT<=0){g.trT=.5;(L.triggers||[]).forEach((tr,i)=>{if(g.flags['tr'+i]||!cond(g,tr.when))return;g.flags['tr'+i]=1;for(const a of tr.do||[])runAct(g,a);});}};
 M.obj=g=>(L.objectives&&L.objectives.length?L.objectives:(EN()&&L.en&&Array.isArray(L.en.goals)&&L.en.goals.length?L.en.goals:L.goals||[]).map(t=>({text:t}))).map(o=>[fillTxt(g,lt(o,'text')),o.fail&&cond(g,o.fail)?-1:o.done&&cond(g,o.done)?1:0]);
 M.check=g=>{if(g.flags.forceLose)return['lose',g.flags.forceLose];
  for(const l of L.lose||[{when:{type:'dead',side:1},text:'主将阵亡',text_en:'Our general has fallen'}])if(cond(g,l.when))return['lose',esc(lt(l,'text')||tr('兵败','Defeated'))];
  if(g.flags.forceWin)return['win'];const w=L.win||{type:'wiped',side:2};if(Array.isArray(w)?w.some(x=>cond(g,x)):cond(g,w))return['win'];return null;};
 return M;}
function checkLevel(L){const w=[],t=terrainOf(L),us=L.units||[];
 if(!us.some(u=>u.side===1))w.push('没有我军军阵');
 if(!us.some(u=>u.side!==1)&&!(L.events||[]).some(e=>e.do==='spawn'))w.push('没有敌军');
 if(!us.some(u=>u.side===1&&u.general))w.push('我军未设主将，默认的落败条件“主将阵亡”不会触发');
 for(const u of us){if(!UT[u.type]&&!(L.unitTypes||{})[u.type])w.push('未知兵种 '+u.type+'（会当作戟兵）');const tt=t[ci(u.y,0,MH-1)*MW+ci(u.x,0,MW-1)];if(tt===RIVER||tt===CLIFF)w.push((u.name||u.type)+' 落在'+TNAME[tt]+'上，开局会被挪到最近的可行处');}
 const np=(L.points||[]).length,chk=c=>{if(!c||typeof c!=='object')return;if(c.type==='point'&&(c.i|0)>=np)w.push('条件引用了不存在的据点 '+c.i);[].concat(c.of||[]).forEach(chk);};
 [].concat(L.win||[]).forEach(chk);(L.lose||[]).forEach(l=>chk(l&&l.when));(L.triggers||[]).forEach(l=>chk(l&&l.when));(L.grain||[]).forEach(r=>{if(r.cutBy!==undefined&&r.cutBy!==null&&r.cutBy>=np)w.push('粮草规则引用了不存在的据点 '+r.cutBy);});
 return w;}

/* ---------- 战役编辑器 ---------- */
const ED={L:null,grid:new Uint8Array(MW*MH),tool:'sel',brush:HILL,size:1,side:2,kind:'ji',n:4000,sel:null,tab:'info',cell:16,idx:-1,drag:null,bind:null,ctx:null,cv:null,dpr:1};
const ETER=[[PLAIN,'平地'],[HILL,'山丘'],[FOREST,'林地'],[RIVER,'河流'],[FORD,'浅滩'],[ROAD,'道路'],[MARSH,'沮泽'],[CLIFF,'绝壁']];
const ECOL={[PLAIN]:'#e9e2cf',[HILL]:'#b3ad9b',[FOREST]:'#5d7a64',[RIVER]:'#9fc0d8',[FORD]:'#d8c79a',[ROAD]:'#c39e6b',[MARSH]:'#93aa94',[CLIFF]:'#2f2d2a'};
const TPL={
 events:{'军报':{t:10,do:'msg',text:'斥候来报……',kind:'warn'},'敌军来攻':{t:30,do:'spawn',text:'敌军来攻',units:[{side:2,type:'ji',n:5000,x:1,y:10,ai:{mode:'assault',point:0}}]},
  '变天':{t:120,do:'weather',type:'rain',wind:0,str:1,text:'天降大雨'},'粮队':{t:90,do:'convoy',from:[58,3],to:0,gain:35},'改令':{t:180,do:'retask',tag:'后队',ai:{mode:'assault',point:0},text:'敌军后队压上'},'教示':{t:1,do:'lesson',title:'行军',text:'点选我军军阵，右键点地面即可行军。',ok:'领命'}},
 triggers:{'夺旗后':{when:{type:'point',i:0,side:1},do:[{do:'msg',text:'已夺敌旗！',kind:'good'}]},'敌粮尽':{when:{type:'grain',side:2,below:0},do:[{do:'msg',text:'敌军粮尽',kind:'good'}]},
  '教学一步':{when:{type:'all',of:[{type:'flag',name:'一'},{type:'used',c:'feng'}]},do:[{do:'flag',name:'二'},{do:'lesson',title:'下一课',text:'……'}]}},
 win:{'斩将':{type:'dead',side:2},'夺旗':{type:'point',i:0,side:1},'击溃':{type:'strength',side:2,below:25},'守到时限':{type:'time',hours:6}},
 lose:{'主将阵亡':{when:{type:'dead',side:1},text:'主将阵亡'},'失旗':{when:{type:'point',i:0,side:2},text:'帅旗被夺'},'超时':{when:{type:'time',hours:6},text:'日落未克'}},
 grain:{'我军耗粮':{side:1,start:70,drain:.2},'断敌粮道':{side:2,start:100,drain:.7,regen:.08,cutBy:0}},
 objectives:{'一条军令':{text:'夺取帅旗',done:{type:'point',i:0,side:1}}},
 unitTypes:{'战车':['che',{name:'战车',ch:'车',base:'qi',spd:74,atk:1.35,def:1.15,weapon:'驷马战车',charge:1.25,counters:{nu:1.6,ji:.75},weakTo:{ji:1.7}}],
  '长弓':['gong',{name:'长弓手',ch:'弓',base:'nu',range:260,atk:.45,def:.6,shot:.85,weapon:'长弓'}],'重甲':['jia',{name:'重甲士',ch:'甲',base:'dun',spd:36,atk:1,def:1.5,arrowDef:.7,weapon:'铁甲长剑'}]},
 sfx:{'号角':['horn',[['tone',110,116,1.3,'sawtooth',.08,0],['tone',165,170,1.3,'sawtooth',.04,.05]]]}};
function blankLevel(){return{id:'lv'+Date.now().toString(36),name:'新战役',ord:'自拟',role:'我军 主将',line:'一句话说明此战要做什么。',brief:'战前形势。',goals:['击破敌军主将'],tips:['敌军主力在东，先稳住阵脚。'],winText:'此战告捷。',
 seed:7,hour0:5,hourLen:50,face:{1:0,2:PI},cam:[12,19],weather:{type:'sun',wind:0,str:1},forts:[],camps:[],labels:[],points:[],
 units:[{side:1,type:'dun',n:4000,x:8,y:19,general:true,name:'主将亲卫'},{side:1,type:'ji',n:5000,x:10,y:17},{side:1,type:'nu',n:4000,x:8,y:21},{side:1,type:'qi',n:3000,x:7,y:15},
  {side:2,type:'dun',n:4000,x:50,y:19,general:true,name:'敌将亲卫',ai:{mode:'guard',leash:220}},{side:2,type:'ji',n:5000,x:46,y:18,ai:{mode:'assault',goal:[9,19]}}],
 grain:[],events:[{t:4,do:'msg',text:'斥候来报：敌军已动',kind:'warn'}],triggers:[],win:[{type:'dead',side:2},{type:'wiped',side:2}],lose:[{when:{type:'dead',side:1},text:'主将阵亡'}],objectives:[],unitTypes:{},music:{scale:'yu'},sfx:{}};}
function captureBuiltin(i){newGame(i);const g=G,M=g.M,grid=new Uint8Array(g.map);for(let k=0;k<grid.length;k++)if(grid[k]===WALL||grid[k]===GATE||grid[k]===CAMP)grid[k]=PLAIN;
 const L=blankLevel();Object.assign(L,{name:M.name+'（改）',role:M.role,line:M.line,brief:M.brief,goals:M.goals.slice(),tips:M.tips.slice(),winText:M.win,seed:M.seed,hour0:M.hour0,hourLen:M.hourLen,face:{1:M.face[1],2:M.face[2]},cam:M.cam.slice(),
  labels:JSON.parse(JSON.stringify(M.labels||[])),weather:{type:g.weather,wind:g.wind,str:g.windStr},
  forts:g.fortList.map(f=>({x0:f.x0,y0:f.y0,x1:f.x1,y1:f.y1,side:f.side,gates:f.gates.map(a=>a.slice())})),camps:g.campList.map(c=>Object.assign({},c)),
  points:g.points.map(p=>({x:p.x/TS,y:p.y/TS,side:p.side,name:p.name,time:p.time})),
  units:g.units.map(u=>{const o={side:u.side,type:u.kind,n:Math.round(u.nMax),x:u.x/TS|0,y:u.y/TS|0,name:u.name};if(u.general)o.general=true;if(u.hold)o.hold=true;if(u.holdT>=10)o.ambush=true;if(u.tag)o.tag=u.tag;if(u.fm!=='fang')o.fm=u.fm;
   if(u.ai)o.ai=u.ai.mode==='assault'?{mode:'assault',goal:[u.ai.goal.x/TS|0,u.ai.goal.y/TS|0],pref:u.ai.pref||'',focus:!!u.ai.focus}:{mode:u.ai.stay?'stay':'guard',leash:u.ai.leash};return o;}),events:[]});
 L.rows=rowsOf(grid);G=null;return L;}
function levelOut(){const L=JSON.parse(JSON.stringify(ED.L));delete L.draw;L.rows=rowsOf(ED.grid);return L;}
function edLoad(L,idx){const B=blankLevel();ED.L=JSON.parse(JSON.stringify(L));const E=ED.L;ED.grid=new Uint8Array(terrainOf(E));delete E.draw;delete E.rows;
 for(const k of['forts','camps','labels','points','units','grain','events','triggers','goals','tips'])if(!Array.isArray(E[k]))E[k]=[];
 for(const k of['unitTypes','sfx'])if(!E[k]||typeof E[k]!=='object')E[k]={};
 if(!E.id)E.id=B.id;if(!E.face)E.face=B.face;if(!Array.isArray(E.cam))E.cam=B.cam;if(!E.weather)E.weather=B.weather;if(E.hour0===undefined)E.hour0=5;if(!E.hourLen)E.hourLen=50;if(!E.seed)E.seed=7;
 for(const f of E.forts)if(!Array.isArray(f.gates))f.gates=[];
 ED.idx=idx===undefined?-1:idx;ED.sel=null;ED.drag=null;if(ED.tab==='obj')ED.tab='info';edPick();edKinds();edTab();edResize();edSay(ED.idx>=0?'正在编辑已保存的战役。':'这是未保存的新稿，点“保存”后才会出现在卷首。');}
function openEditor(L,idx){closeModal();$('title').hidden=true;$('game').hidden=true;$('editor').hidden=false;edLoad(L||blankLevel(),idx);}
function edSay(t){const m=$('emsg');if(m)m.textContent=t||'';}
function edPick(){const p=$('e_pick');if(!p)return;p.innerHTML='<option value="">打开战役…</option>'+LOCAL.map((L,i)=>'<option value="L'+i+'">'+esc(L.name||'无名')+'</option>').join('')+EMBED.map((L,i)=>'<option value="E'+i+'">〔随附〕'+esc(L.name||'无名')+'</option>').join('');}
function edKinds(){const k=$('e_kind');if(!k)return;const ut=ED.L.unitTypes||{};k.innerHTML=['ji','dun','nu','qi'].map(t=>'<option value="'+t+'">'+UT[t].name+'</option>').concat(Object.keys(ut).filter(t=>!UT[t]||UT[t].base).map(t=>'<option value="'+esc(t)+'">'+esc((ut[t]||{}).name||t)+'</option>')).join('');
 k.value=ED.kind;if(k.value!==ED.kind){ED.kind='ji';k.value='ji';}}
const kindOpts=()=>{const ut=ED.L.unitTypes||{};return[['ji','戟兵'],['dun','盾兵'],['nu','弩手'],['qi','骑兵']].concat(Object.keys(ut).filter(t=>!['ji','dun','nu','qi','liang'].includes(t)).map(t=>[t,(ut[t]||{}).name||t]));};
const edObj=s=>s?ED.L[s.k+'s'][s.i]:null;
const onEdge=(f,x,y)=>x>=f.x0&&x<=f.x1&&y>=f.y0&&y<=f.y1&&((x===f.x0||x===f.x1)!==(y===f.y0||y===f.y1));
function edHit(x,y){const L=ED.L;let i;
 if((i=L.units.findIndex(u=>(u.x|0)===x&&(u.y|0)===y))>=0)return{k:'unit',i};
 if((i=L.points.findIndex(p=>Math.abs(p.x-.5-x)<1&&Math.abs(p.y-.5-y)<1))>=0)return{k:'point',i};
 if((i=L.labels.findIndex(p=>Math.abs(p.x-.5-x)<1.2&&Math.abs(p.y-.5-y)<1.2))>=0)return{k:'label',i};
 for(i=L.forts.length-1;i>=0;i--){const f=L.forts[i];if(x>=f.x0&&x<=f.x1&&y>=f.y0&&y<=f.y1)return{k:'fort',i};}
 for(i=L.camps.length-1;i>=0;i--){const f=L.camps[i];if(x>=f.x0&&x<=f.x1&&y>=f.y0&&y<=f.y1)return{k:'camp',i};}
 return null;}
function edPaint(x,y){const r=ED.size-1;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+.5)continue;const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=MW||ny>=MH)continue;ED.grid[ny*MW+nx]=ED.brush;}}
function edSelect(s){ED.sel=s;if(s)ED.tab='obj';edTab();}
function edResize(){const cv=ED.cv;if(!cv)return;const s=ED.cell;ED.dpr=Math.min(2,window.devicePixelRatio||1);cv.width=MW*s*ED.dpr;cv.height=MH*s*ED.dpr;cv.style.width=MW*s+'px';cv.style.height=MH*s+'px';edDraw();}
function edDraw(){const c=ED.ctx,L=ED.L;if(!c||!L)return;const s=ED.cell,g=ED.grid;c.setTransform(ED.dpr,0,0,ED.dpr,0,0);
 for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){c.fillStyle=ECOL[g[y*MW+x]]||ECOL[PLAIN];c.fillRect(x*s,y*s,s,s);}
 c.lineWidth=1;c.strokeStyle='rgba(29,27,25,.07)';c.beginPath();for(let x=0;x<=MW;x++){c.moveTo(x*s+.5,0);c.lineTo(x*s+.5,MH*s);}for(let y=0;y<=MH;y++){c.moveTo(0,y*s+.5);c.lineTo(MW*s,y*s+.5);}c.stroke();
 c.strokeStyle='rgba(29,27,25,.25)';c.beginPath();for(let x=0;x<=MW;x+=10){c.moveTo(x*s+.5,0);c.lineTo(x*s+.5,MH*s);}for(let y=0;y<=MH;y+=10){c.moveTo(0,y*s+.5);c.lineTo(MW*s,y*s+.5);}c.stroke();
 c.fillStyle='rgba(29,27,25,.5)';c.font='10px sans-serif';c.textAlign='left';c.textBaseline='top';for(let x=0;x<MW;x+=10)c.fillText(x,x*s+2,1);for(let y=10;y<MH;y+=10)c.fillText(y,2,y*s+1);
 for(const f of L.camps){const w=(f.x1-f.x0+1)*s,h=(f.y1-f.y0+1)*s;c.fillStyle='rgba(143,106,63,.22)';c.fillRect(f.x0*s,f.y0*s,w,h);c.setLineDash([4,3]);c.strokeStyle=f.side===1?ZHU:QING;c.lineWidth=1.5;c.strokeRect(f.x0*s+1,f.y0*s+1,w-2,h-2);c.setLineDash([]);}
 for(const f of L.forts){c.fillStyle='rgba(224,211,176,.9)';c.fillRect(f.x0*s,f.y0*s,(f.x1-f.x0+1)*s,(f.y1-f.y0+1)*s);c.strokeStyle='#22201d';c.lineWidth=Math.max(3,s*.55);c.strokeRect((f.x0+.5)*s,(f.y0+.5)*s,(f.x1-f.x0)*s,(f.y1-f.y0)*s);
  c.strokeStyle=f.side===1?ZHU:QING;c.lineWidth=1.5;c.strokeRect((f.x0+1)*s+1,(f.y0+1)*s+1,(f.x1-f.x0-1)*s-2,(f.y1-f.y0-1)*s-2);for(const q of f.gates||[]){c.fillStyle='#c8974e';c.fillRect(q[0]*s+1,q[1]*s+1,s-2,s-2);}}
 c.textAlign='center';c.textBaseline='middle';
 for(const p of L.labels){c.fillStyle='rgba(29,27,25,.62)';c.font=Math.max(11,s*.95)+'px '+BRUSH;c.fillText(p.t,p.x*s,p.y*s);}
 L.points.forEach((p,i)=>{const x=p.x*s,y=p.y*s;c.strokeStyle=INK;c.lineWidth=1.5;c.beginPath();c.moveTo(x,y+s*.5);c.lineTo(x,y-s*.95);c.stroke();c.fillStyle=p.side===1?ZHU:QING;c.beginPath();c.moveTo(x,y-s*.95);c.lineTo(x+s*.9,y-s*.58);c.lineTo(x,y-s*.2);c.closePath();c.fill();
  c.fillStyle=INK;c.font='11px sans-serif';c.fillText(i+' '+p.name,x,y+s*1.05);});
 for(const u of L.units){const x=(u.x+.5)*s,y=(u.y+.5)*s,d=(L.unitTypes||{})[u.type]||UT[u.type]||UT.ji;c.fillStyle=u.side===1?ZHU:QING;c.beginPath();c.arc(x,y,s*.62,0,TAU);c.fill();if(u.general){c.strokeStyle='#c9a45a';c.lineWidth=2.5;c.stroke();}
  c.fillStyle='#f6f0e2';c.font=Math.max(9,s*.82)+'px '+BRUSH;c.fillText(u.general?(u.side===1?'帅':'将'):String(d.ch||'兵').slice(0,1),x,y+1);}
 const o=edObj(ED.sel);if(o){c.strokeStyle='#e0a400';c.lineWidth=2.5;c.setLineDash([5,3]);const k=ED.sel.k;
  if(k==='unit'){const x=(o.x+.5)*s,y=(o.y+.5)*s;c.beginPath();c.arc(x,y,s*.95,0,TAU);c.stroke();const a=o.ai;if(a&&a.mode==='assault'){const p=a.point!==undefined&&a.point!==''&&L.points[a.point]?L.points[a.point]:a.goal&&a.goal.length>=2?{x:a.goal[0]+.5,y:a.goal[1]+.5}:null;if(p){c.beginPath();c.moveTo(x,y);c.lineTo(p.x*s,p.y*s);c.stroke();}}
   else if(a&&a.mode==='guard'){c.lineWidth=1;c.beginPath();c.arc(x,y,(a.leash||220)/TS*s,0,TAU);c.stroke();}}
  else if(k==='point'||k==='label')c.strokeRect((o.x-1)*s,(o.y-1)*s,s*2,s*2);else c.strokeRect(o.x0*s,o.y0*s,(o.x1-o.x0+1)*s,(o.y1-o.y0+1)*s);c.setLineDash([]);}
 const d=ED.drag;if(d&&(ED.tool==='fort'||ED.tool==='camp')){c.strokeStyle='#e0a400';c.lineWidth=2;c.strokeRect(Math.min(d.x0,d.x)*s,Math.min(d.y0,d.y)*s,(Math.abs(d.x-d.x0)+1)*s,(Math.abs(d.y-d.y0)+1)*s);}}
const F=(l,h)=>'<label class="fr"><span>'+l+'</span>'+h+'</label>';
const I=(f,v,type,ex)=>'<input data-f="'+f+'" type="'+(type||'text')+'" value="'+esc(v===undefined?'':v)+'" '+(ex||'')+'>';
const TA=(f,v,ex)=>'<textarea data-f="'+f+'" rows="3" '+(ex||'')+'>'+esc(v)+'</textarea>';
const C=(f,v)=>'<input data-f="'+f+'" type="checkbox"'+(v?' checked':'')+'>';
const S=(f,v,opts,num)=>'<select data-f="'+f+'"'+(num?' data-num':'')+'>'+opts.map(o=>'<option value="'+esc(o[0])+'"'+((num&&o[0]!==''&&v!==''&&v!==undefined?Math.abs(Number(o[0])-Number(v))<1e-4:String(o[0])===String(v===undefined?'':v))?' selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>';
const J=(l,f,rows)=>'<div class="jf"><b>'+l+'</b><span class="tp">'+Object.keys(TPL[f]||{}).map(k=>'<button data-tpl="'+f+'|'+k+'">＋'+k+'</button>').join('')+'</span><textarea data-f="'+f+'" data-json rows="'+(rows||6)+'" spellcheck="false">'+esc(JSON.stringify(ED.L[f]===undefined?null:ED.L[f],null,1))+'</textarea></div>';
function edTab(t){if(t)ED.tab=t;const P=$('epane'),L=ED.L;if(!P||!L)return;let h='';ED.bind=L;
 const tb=$('etabs').children;for(let i=0;i<tb.length;i++)tb[i].classList.toggle('on',tb[i].dataset.t===ED.tab);
 if(ED.tab==='obj'){const o=edObj(ED.sel);ED.bind=o;
  if(!o)h='<p class="hint">用左侧“选取移动”点地图上的军阵、据点、题字、城垒，在这里改属性；拖动可挪位置。</p>';
  else if(ED.sel.k==='unit'){const a=o.ai||{};h='<h4>军阵</h4>'+F('归属',S('side',o.side,[[1,'我军'],[2,'敌军']],1))+F('兵种',S('type',o.type,kindOpts()))+F('兵力',I('n',o.n,'number','step="500" min="300"'))+F('名号',I('name',o.name||'','text','placeholder="留空自动取名"'))+
   F('主将',C('general',o.general))+F('开局镇守',C('hold',o.hold))+F('设伏',C('ambush',o.ambush))+F('阵形',S('fm',o.fm||'fang',Object.keys(FM).map(k=>[k,FM[k].name])))+F('攻城器',S('gear',o.gear||'',[['','无'],['ram','冲车'],['ladder','云梯'],['cata','发石车']]))+F('分组标签',I('tag',o.tag||'','text','placeholder="供“改令”事件使用"'))+
   (o.side===2?'<h4>敌军用兵</h4>'+F('方式',S('ai.mode',a.mode||'guard',[['guard','驻守，会追出一段'],['stay','死守不动'],['assault','进攻']]))+F('追击范围',I('ai.leash',a.leash===undefined?220:a.leash,'number','step="20"'))+
    F('进攻据点',S('ai.point',a.point===undefined?'':a.point,[['','不指定']].concat(L.points.map((p,i)=>[i,i+' '+p.name])),1))+F('或进攻坐标',I('ai.goal',(a.goal||[]).join(','),'text','data-csv placeholder="x,y"'))+F('优先打',S('ai.pref',a.pref||'',[['','无']].concat(kindOpts())))+F('只盯目标',C('ai.focus',a.focus)):'')+
   F('位置',I('x',o.x,'number','min="0" max="59"')+I('y',o.y,'number','min="0" max="37"'));}
  else if(ED.sel.k==='point')h='<h4>据点 '+ED.sel.i+'</h4>'+F('名称',I('name',o.name,'text','maxlength="4"'))+F('归属',S('side',o.side,[[1,'我军'],[2,'敌军']],1))+F('夺旗秒数',I('time',o.time||8,'number','min="1"'))+F('位置',I('x',o.x,'number','step="0.5"')+I('y',o.y,'number','step="0.5"'));
  else if(ED.sel.k==='label')h='<h4>题字</h4>'+F('文字',I('t',o.t))+F('字号',I('s',o.s||26,'number','min="12" max="60"'))+F('位置',I('x',o.x,'number','step="0.5"')+I('y',o.y,'number','step="0.5"'));
  else if(ED.sel.k==='fort')h='<h4>城垒</h4>'+F('归属',S('side',o.side,[[1,'我军'],[2,'敌军']],1))+F('范围',I('x0',o.x0,'number')+I('y0',o.y0,'number')+I('x1',o.x1,'number')+I('y1',o.y1,'number'))+'<div class="jf"><b>垒门 [x, y, 耐久]</b><textarea data-f="gates" data-json rows="3" spellcheck="false">'+esc(JSON.stringify(o.gates||[]))+'</textarea></div><p class="hint">用左侧“垒门”工具点墙即可加门、再点一次去掉。门内两侧自带箭楼。</p>';
  else h='<h4>营地</h4>'+F('归属',S('side',o.side,[[1,'我军'],[2,'敌军']],1))+F('范围',I('x0',o.x0,'number')+I('y0',o.y0,'number')+I('x1',o.x1,'number')+I('y1',o.y1,'number'));
  if(o)h+='<p><button data-e="delsel">删除此项</button></p>';}
 else if(ED.tab==='info'){const w=L.weather||{};h=F('战役名',I('name',L.name))+F('序',I('ord',L.ord||''))+F('我方主帅',I('role',L.role||''))+F('一句话任务',I('line',L.line||''))+F('战前形势',TA('brief',L.brief||''))+F('军令，每行一条',TA('goals',(L.goals||[]).join('\n'),'data-lines'))+F('献策，每行一条',TA('tips',(L.tips||[]).join('\n'),'data-lines'))+F('胜后题记',TA('winText',L.winText||''))+
  F('开局时辰',S('hour0',L.hour0,[...HN].map((c,i)=>[i,c+'时']),1))+F('每时辰秒数',I('hourLen',L.hourLen,'number','min="10"'))+F('天气',S('weather.type',w.type||'sun',[['sun','晴'],['rain','雨'],['fog','雾']]))+F('风向',S('weather.wind',w.wind||0,WD.map((n,i)=>[i*PI/4,n+'风']),1))+F('风力',S('weather.str',w.str||1,[[1,'微风'],[2,'大风']],1))+
  F('我军面向',S('_face',L.face[1],[[0,'东'],[PI,'西'],[-PI/2,'北'],[PI/2,'南']],1))+F('开局镜头',I('cam',(L.cam||[]).join(','),'text','data-csv placeholder="x,y"'))+F('难度影响时限',C('paceTime',L.paceTime))+F('联机对战图',C('pvp',L.pvp));}
 else if(ED.tab==='rule')h='<p class="hint">规则用 JSON 写，点“＋”插入样例再改数字；写法见“格式”页。据点序号以地图上旗旁的数字为准。</p>'+J('取胜条件（满足其一）','win',4)+J('落败条件','lose',4)+J('定时事件','events',9)+J('条件触发','triggers',5)+J('粮草','grain',4)+J('左上角军令（可空）','objectives',4);
 else if(ED.tab==='mod')h='<p class="hint">自定兵种写好后，左侧“兵种”下拉里就能选。</p>'+J('自定兵种与兵器','unitTypes',9)+J('配乐','music',3)+'<p><button data-e="mus">试听配乐</button></p>'+J('音效（覆盖内置或新增）','sfx',5)+'<p class="tp">'+Object.keys(L.sfx||{}).map(k=>'<button data-sfx="'+esc(k)+'">试听 '+esc(k)+'</button>').join('')+'</p>';
 else if(ED.tab==='io')h='<p class="hint">整关就是一段 JSON：可以复制给别人或别的 agent，也可以把别处写好的 JSON 粘进来载入。</p><p class="tp"><button data-e="gen">生成当前战役的 JSON</button><button data-e="copy">复制</button><button data-e="load">载入文本框里的 JSON</button></p><textarea id="e_json" rows="14" spellcheck="false" placeholder="在此粘贴关卡 JSON"></textarea>'+
  '<h4>以原有战役为底</h4><p class="tp"><select id="e_base">'+MISSIONS.map((M,i)=>'<option value="'+i+'">'+M.ord+' '+M.name+'</option>').join('')+'</select><button data-e="base">复制其地图与布阵</button></p><p class="hint">只复制地形、城垒、军阵和文字；原战役的敌军增援、天气变化等事件需在“规则”页自己补。</p>';
 else h='<pre class="doc">'+esc(FORMAT_DOC)+'</pre>';
 P.innerHTML=h;edDraw();}
function edApply(el){const f=el.dataset.f,L=ED.L;if(!f||!ED.bind)return;let v;
 if(el.type==='checkbox')v=el.checked;
 else if(el.dataset.json!==undefined){try{v=JSON.parse(el.value.trim()||'null');el.classList.remove('bad');edSay('');}catch(e){el.classList.add('bad');edSay('这段 JSON 有误，尚未生效：'+e.message);return;}}
 else if(el.dataset.lines!==undefined)v=el.value.split('\n').map(s=>s.trim()).filter(Boolean);
 else if(el.dataset.csv!==undefined){const a=el.value.split(/[,，\s]+/).filter(Boolean).map(Number);v=a.length>=2&&a.every(isFinite)?a.slice(0,2):undefined;}
 else if(el.type==='number'||el.dataset.num!==undefined)v=el.value===''?undefined:Number(el.value);
 else v=el.value;
 if(f==='_face'){L.face={1:v,2:v>0?v-PI:v+PI};return;}
 if(f==='cam'&&!v)return;
 const path=f.split('.');let o=ED.bind;for(let i=0;i<path.length-1;i++)o=o[path[i]]=o[path[i]]||{};
 if(v===undefined)delete o[path[path.length-1]];else o[path[path.length-1]]=v;
 if(f==='unitTypes')edKinds();edDraw();}
function edAct(a,el){const L=ED.L;
 if(a==='new')edLoad(blankLevel(),-1);
 else if(a==='save'){const out=levelOut(),w=checkLevel(out);if(ED.idx>=0)LOCAL[ED.idx]=out;else{LOCAL.push(out);ED.idx=LOCAL.length-1;}const ok=saveLocal();edPick();
  edSay((ok?'已保存在本机浏览器，卷首可见。':'浏览器不让存，请到“导入导出”页复制 JSON 自行保管。')+(w.length?' 提醒：'+w.join('；'):''));}
 else if(a==='test'){const out=levelOut(),w=checkLevel(out);if(!out.units.some(u=>u.side===1)){edSay('至少要放一支我军军阵才能试玩。');return;}edSay(w.length?'提醒：'+w.join('；'):'');$('editor').hidden=true;showBrief(mkMission(out),true);}
 else if(a==='del'){if(ED.idx<0){edLoad(blankLevel(),-1);return;}modal('<h2>删除战役</h2><p>确定从本机删除“'+esc(L.name)+'”？此举无法撤回。</p>',[['留着',closeModal],['删除',()=>{LOCAL.splice(ED.idx,1);saveLocal();closeModal();edLoad(blankLevel(),-1);}]]);}
 else if(a==='exit'){$('editor').hidden=true;toTitle();}
 else if(a==='delsel'){if(ED.sel){L[ED.sel.k+'s'].splice(ED.sel.i,1);ED.sel=null;edTab();}}
 else if(a==='gen'){$('e_json').value=JSON.stringify(levelOut(),null,1);}
 else if(a==='copy'){const t=$('e_json');if(!t.value)t.value=JSON.stringify(levelOut(),null,1);try{navigator.clipboard.writeText(t.value).then(()=>edSay('已复制。'),()=>{t.select();edSay('浏览器不让自动复制，已全选，请手动复制。');});}catch(e){t.select();edSay('已全选，请手动复制。');}}
 else if(a==='load'){try{let o=JSON.parse($('e_json').value);if(Array.isArray(o))o=o[0];if(!o||typeof o!=='object')throw new Error('不是关卡对象');edLoad(o,-1);edSay('已载入，尚未保存。');}catch(e){edSay('载入失败：'+e.message);}}
 else if(a==='base'){const i=Number($('e_base').value)|0;edLoad(captureBuiltin(i),-1);edSay('已复制地图与布阵；事件请在“规则”页补上。');}
 else if(a==='mus'){setMusic(L.music);audio();[0,2,4,5,7,8].forEach((n,i)=>pluck(n,1,i*.28));}}
function edInit(){
 ED.cv=$('ecv');if(!ED.cv)return;ED.ctx=ED.cv.getContext('2d');
 $('etools').innerHTML='<h4>地形</h4><div class="tg">'+ETER.map(t=>'<button data-brush="'+t[0]+'"><i style="background:'+ECOL[t[0]]+'"></i>'+t[1]+'</button>').join('')+'</div><label class="fr"><span>笔粗</span><select id="e_size"><option>1</option><option>2</option><option>3</option></select></label>'+
  '<h4>工事</h4><div class="tg"><button data-tool="fort">城垒</button><button data-tool="gate">垒门</button><button data-tool="camp">营地</button></div>'+
  '<h4>布置</h4><div class="tg"><button data-tool="unit">军阵</button><button data-tool="point">据点</button><button data-tool="label">题字</button></div>'+
  '<label class="fr"><span>归属</span><select id="e_side"><option value="1">我军</option><option value="2" selected>敌军</option></select></label><label class="fr"><span>兵种</span><select id="e_kind"></select></label><label class="fr"><span>兵力</span><input id="e_n" type="number" step="500" min="300" value="4000"></label>'+
  '<h4>编辑</h4><div class="tg"><button data-tool="sel" class="on">选取移动</button><button data-tool="erase">删除</button></div><label class="fr"><span>缩放</span><select id="e_zoom"><option value="11">小</option><option value="16" selected>中</option><option value="22">大</option></select></label>';
 const mark=()=>{const bs=$('etools').querySelectorAll('button');for(const b of bs)b.classList.toggle('on',b.dataset.tool?b.dataset.tool===ED.tool:ED.tool==='paint'&&Number(b.dataset.brush)===ED.brush);};
 $('etools').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.brush!==undefined){ED.tool='paint';ED.brush=Number(b.dataset.brush);}else if(b.dataset.tool)ED.tool=b.dataset.tool;mark();
  edSay({paint:'在地图上拖动涂地形。',fort:'拖出一个矩形即成城垒（至少 3×3）。',gate:'点城垒的墙加门，再点一次去掉。',camp:'拖出一个矩形作无墙营地。',unit:'点地图放一支军阵，属性在右侧改。',point:'点地图放一面据点旗。',label:'点地图放题字，文字在右侧改。',sel:'点选或拖动地图上的东西。',erase:'点地图上的东西即删除。'}[ED.tool]);});
 $('etools').addEventListener('change',e=>{const t=e.target;if(t.id==='e_size')ED.size=Number(t.value);else if(t.id==='e_side')ED.side=Number(t.value);else if(t.id==='e_kind')ED.kind=t.value;else if(t.id==='e_n')ED.n=cl(Number(t.value)||4000,300,30000);else if(t.id==='e_zoom'){ED.cell=Number(t.value);edResize();}});
 const tile=e=>{const r=ED.cv.getBoundingClientRect();return{x:cl((e.clientX-r.left)/ED.cell|0,0,MW-1),y:cl((e.clientY-r.top)/ED.cell|0,0,MH-1)};};
 ED.cv.addEventListener('pointerdown',e=>{if(!ED.L)return;try{ED.cv.setPointerCapture(e.pointerId);}catch(_){}const t=tile(e),L=ED.L;ED.drag={x0:t.x,y0:t.y,x:t.x,y:t.y,lx:t.x,ly:t.y,moved:false};
  switch(ED.tool){
   case'paint':edPaint(t.x,t.y);break;
   case'unit':{const u={side:ED.side,type:ED.kind,n:ED.n,x:t.x,y:t.y};if(ED.side===2)u.ai={mode:'guard',leash:220};L.units.push(u);edSelect({k:'unit',i:L.units.length-1});break;}
   case'point':L.points.push({x:t.x+.5,y:t.y+.5,side:ED.side,name:'帅旗',time:8});edSelect({k:'point',i:L.points.length-1});break;
   case'label':L.labels.push({t:'地名',x:t.x+.5,y:t.y+.5,s:26});edSelect({k:'label',i:L.labels.length-1});break;
   case'gate':{const f=L.forts.find(f=>onEdge(f,t.x,t.y));if(!f){edSay('垒门须点在城垒的墙上，四角除外。');break;}const gi=f.gates.findIndex(q=>q[0]===t.x&&q[1]===t.y);if(gi>=0)f.gates.splice(gi,1);else f.gates.push([t.x,t.y,1500]);if(ED.tab==='obj')edTab();break;}
   case'erase':{const h=edHit(t.x,t.y);if(h){L[h.k+'s'].splice(h.i,1);ED.sel=null;edTab();}break;}
   case'sel':edSelect(edHit(t.x,t.y));break;}
  edDraw();});
 ED.cv.addEventListener('pointermove',e=>{if(!ED.L)return;const t=tile(e),d=ED.drag;if(!d){return;}if(t.x===d.x&&t.y===d.y)return;const dx=t.x-d.lx,dy=t.y-d.ly;d.x=t.x;d.y=t.y;
  if(ED.tool==='paint'){const n=Math.max(Math.abs(dx),Math.abs(dy));for(let k=1;k<=n;k++)edPaint(Math.round(d.lx+dx*k/n),Math.round(d.ly+dy*k/n));}
  else if(ED.tool==='sel'&&ED.sel){const o=edObj(ED.sel);if(o){d.moved=true;if(o.x0!==undefined){if(o.x0+dx>=0&&o.x1+dx<MW&&o.y0+dy>=0&&o.y1+dy<MH){o.x0+=dx;o.x1+=dx;o.y0+=dy;o.y1+=dy;for(const q of o.gates||[]){q[0]+=dx;q[1]+=dy;}}}else{o.x=cl(o.x+dx,0,MW-.5);o.y=cl(o.y+dy,0,MH-.5);}}}
  d.lx=t.x;d.ly=t.y;edDraw();});
 const up=()=>{const d=ED.drag;if(!d||!ED.L)return;ED.drag=null;const L=ED.L,x0=Math.min(d.x0,d.x),x1=Math.max(d.x0,d.x),y0=Math.min(d.y0,d.y),y1=Math.max(d.y0,d.y);
  if(ED.tool==='fort'){if(x1-x0>=2&&y1-y0>=2){L.forts.push({x0,y0,x1,y1,side:ED.side,gates:[]});edSelect({k:'fort',i:L.forts.length-1});edSay('城垒已建。用“垒门”工具在墙上开门。');}else edSay('城垒至少 3×3 格，请拖大一些。');}
  else if(ED.tool==='camp'){if(x1>x0||y1>y0){L.camps.push({x0,y0,x1,y1,side:ED.side});edSelect({k:'camp',i:L.camps.length-1});}}
  else if(ED.tool==='sel'&&d.moved)edTab();
  edDraw();};
 ED.cv.addEventListener('pointerup',up);ED.cv.addEventListener('pointercancel',()=>{ED.drag=null;});
 $('etabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b)edTab(b.dataset.t);});
 const P=$('epane');
 P.addEventListener('input',e=>{const t=e.target;if(t.tagName==='SELECT'||t.type==='checkbox')return;edApply(t);});
 P.addEventListener('change',e=>{const t=e.target;if(t.tagName==='SELECT'||t.type==='checkbox'){edApply(t);if(t.dataset.f==='side'||t.dataset.f==='ai.mode')edTab();}else if(t.dataset.json!==undefined&&!t.classList.contains('bad')&&(t.dataset.f==='sfx'||t.dataset.f==='unitTypes'))edTab();});
 P.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tpl){const[f,k]=b.dataset.tpl.split('|'),v=JSON.parse(JSON.stringify(TPL[f][k])),L=ED.L;if(f==='unitTypes'||f==='sfx'){L[f]=L[f]&&typeof L[f]==='object'&&!Array.isArray(L[f])?L[f]:{};L[f][v[0]]=v[1];if(f==='unitTypes')edKinds();}else{if(!Array.isArray(L[f]))L[f]=L[f]?[L[f]]:[];L[f].push(v);}edTab();}
  else if(b.dataset.sfx){audio();const ops=(ED.L.sfx||{})[b.dataset.sfx];if(Array.isArray(ops))playOps(ops,1);}
  else if(b.dataset.e)edAct(b.dataset.e,b);});
 $('etop').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.dataset.e)edAct(b.dataset.e,b);});
 $('e_pick').addEventListener('change',e=>{const v=e.target.value;if(!v)return;const i=Number(v.slice(1));if(v[0]==='L'&&LOCAL[i])edLoad(LOCAL[i],i);else if(EMBED[i])edLoad(Object.assign({},EMBED[i],{id:'lv'+Date.now().toString(36),name:(EMBED[i].name||'')+'（改）'}),-1);});
}

/* ====================================================================
   两人联机对战：主机权威。开局者（主机，一号阵营）运行整场模拟，
   应战者（客机，二号阵营）只发号令、收战况并在本地插值显示。
   通道：claude.ai 页面用 room 能力（单条消息不超过 4KiB，可能丢包，故战况全用绝对值、可重发）；
   没有 room 时退回 BroadcastChannel，只能同一浏览器两个窗口对战。
   ==================================================================== */
let ME=1,ACT=1,CMDCTX=0;
const NET={pc:null,roomState:'none',lobbyOpen:false,role:null,tx:null,code:'',L:null,fx:[],seq:0,uT:0,wT:0,known:{},started:false,last:0,map:{},need:{},needT:0,chunks:null,timer:0,room:null,nr:null,peerId:null,bOff:0,lost:false,lobby:[],sfxT:{},frameAt:0,status:''};
const FMK=['fang','feng','yuan','yan'],GEARK=['','ram','ladder','cata'],RELAY=['thud','crash','fall','fire','gong','drum','drums'];
const swapTxt=t=>String(t).replace(/我军主将|敌将|我军|敌军|敌(?![军将])|\b(?:The enemy|the enemy|Enemy|enemy|Our|our)\b/g,m=>({'我军主将':'敌将','敌将':'我军主将','我军':'敌军','敌军':'我军','敌':'我军','The enemy':'Our','the enemy':'our','Enemy':'Our','enemy':'our','Our':'Enemy','our':'enemy'})[m]);
const num=v=>{v=Number(v);return isFinite(v)?v:0;};
function fx(a){if(NET.role==='host'&&NET.started&&NET.fx.length<90)NET.fx.push(a);}
function netSend(o){if(NET.tx)NET.tx.send(o);}
function pvpMaps(){return EMBED.concat(LOCAL).filter(L=>L&&L.pvp);}
function mkPvp(L){const M=mkMission(L);M.pvp=true;const setup=M.setup;
 M.setup=g=>{setup(g);for(const u of g.units)u.ai=null;g.flag0=g.points.map(p=>p.side);};
 const lost=(g,s)=>{const u=g.gen[s];if(u&&!u.alive)return'gen';if(g.flag0.some((o,i)=>o===s&&g.points[i].side!==s))return'flag';if(!g.units.some(x=>x.side===s&&x.type!=='liang'))return'wiped';return'';};
 M.check=g=>{const a=lost(g,1),b=lost(g,2);if(!a&&!b)return null;g.pvpEnd={w:a&&b?0:a?2:1,why:a&&b?'both':a||b};return g.pvpEnd.w===ME?['win']:['lose',''];};
 M.obj=g=>{const mg=g.gen[ME],fl=(g.flag0||[]).some((o,i)=>o===ME&&g.points[i]&&g.points[i].side!==ME),has=(g.flag0||[]).some(o=>o===ME);
  const fo=(g.flag0||[]).some(x=>x===3-ME),dead=mg&&!mg.alive;const o=[[tr('斩敌军主将'+(fo?'，或夺其帅旗':''),'Kill the enemy general'+(fo?', or take their banner':'')),0],[tr('我军主将'+(dead?'已亡':'无恙'),'Our general '+(dead?'has fallen':'is safe')),dead?-1:0]];if(has)o.push([tr('守住我军帅旗','Hold our banner'),fl?-1:0]);return o;};
 return M;}
function pvpShow(){const e=G.pvpEnd||{w:0,why:'both'},win=e.w===ME,draw=e.w===0;sfx(win?'win':'lose');
 const WHY=EN()?{gen:['The enemy general is slain','Our general has fallen'],flag:['We have taken the enemy banner','Our banner has been taken'],wiped:['The enemy army is destroyed','Our army is destroyed'],left:['Your opponent has left the field','The game was cut off']}:{gen:['敌军主将授首','我军主将阵亡'],flag:['已夺敌军帅旗','我军帅旗被夺'],wiped:['敌军全军覆没','我军全军覆没'],left:['对手已离开战场','战局中断']};
 const st=G.stats,k=ME===1?st.kill:st.loss,l=ME===1?st.loss:st.kill;
 modal('<p class="seal '+(win?'':'lost')+'">'+(draw?'和':win?'捷':'败')+'</p><h2>'+mt(G.M,'name')+(draw?tr('　两败俱伤',' — Mutual Ruin'):win?tr('　大捷',' — Victory'):tr('　兵败',' — Defeat'))+'</h2><p>'+(draw?tr('双方同时失其所守。','Both sides lost what they held at the same moment.'):(WHY[e.why]||WHY.left)[win?0:1]+tr('。','.'))+'</p><p class="role">'+tr('歼敌 ','Enemy slain ')+Math.round(k)+tr('　折损 ','　Our losses ')+Math.round(l)+tr('　历时 ','　Duration ')+(G.t/G.hourLen).toFixed(1)+tr(' 时辰',' double-hours')+'</p>',[[tr('回到卷首','Back to Title'),toTitle]]);}
function startPvp(L,side){closeModal();ME=side;ACT=side;fromEd=false;newGame(mkPvp(L));$('title').hidden=true;$('editor').hidden=true;$('game').hidden=false;resize();try{$('log').innerHTML='';}catch(e){}
 const gen=G.gen[side];if(gen){cam.x=gen.x-W/cam.z/2;cam.y=gen.y-H/cam.z/K/2;}
 NET.map={};NET.need={};NET.seq=0;NET.fx=[];NET.known={};NET.last=Date.now();NET.lost=false;NET.bOff=0;
 if(side===2){G.units=G.units.filter(u=>u.side===2);G.gen[1]=null;for(const u of G.units){u.tx=u.x;u.ty=u.y;u.tf=u.face;u.visA=1;u.seq=0;NET.map[u.id]=u;}}
 G.paused=false;G.speed=1;running=true;hud();sfx('drums');msg(side===1?tr('对手已应战。你执朱旗，居西。','Your opponent has answered. You lead the vermilion banner, in the west.'):tr('已入战局。你执青旗，居东。','You have joined. You lead the azure banner, in the east.'),'good',side);}

/* ---- 号令分发：本机执行，或发给主机 ---- */
const SIM={order:(x,y)=>orderSim(x,y),cmd:c=>cmdSim(c),fire:(x,y)=>fireSim({x,y}),tactic:(m,id)=>{const e=G.units.find(u=>u.id===id&&u.side!==ACT&&u.alive&&u.vis);if(e)tactic(m,e);}};
function execCmd(side,sel,name,args){if(!SIM[name]||!G||G.over)return;const ps=G.sel,pa=ACT,pc=CMDCTX;G.sel=sel;ACT=side;CMDCTX=side;try{SIM[name].apply(null,args);}finally{if(side!==ME)G.sel=ps;ACT=pa;CMDCTX=pc;}}
function act(name,args){if(!G||G.over)return;
 if(NET.role==='guest'){const s=selOK();netSend({k:'c',n:name,a:args,ids:s.map(u=>u.id)});
  if(name==='order'&&s.length){sfx('move');ring(args[0],args[1],INK);ack(s,'得令');}else if(name==='tactic')ack(s,'得令');return;}
 execCmd(ME,G.sel,name,args);}
function order(wx,wy){act('order',[wx,wy]);}
function fireAt(w){G.fireMode=false;act('fire',[w.x,w.y]);}
const closeSub=()=>{for(const k of['tacmenu','siegemenu','formmenu'])$(k).hidden=true;};
function cmd(c){
 if(!G||G.over)return;sfx('tick');if(c==='back')return;
 if(c==='form'){const h=$('formmenu').hidden;closeSub();$('formmenu').hidden=!h;return;}
 if(c==='none'){G.sel=[];G.tacMode=null;G.fireMode=false;closeSub();return;}
 if(c==='all'){const pv=G.sel;G.sel=G.units.filter(u=>u.side===ME&&!u.auto&&u.alive&&u.state!=='rout');hail(G.sel.filter(u=>!pv.includes(u)));use('all');if(G.sel.length>1)use('multi');return;}
 if(c==='pause'){if(G.pvp){msg(tr('联机对战不能暂停','Online games cannot be paused'),'',ME);return;}G.paused=!G.paused;return;}
 if(c==='speed'){if(G.pvp){msg(tr('联机对战不能快进','Online games cannot be sped up'),'',ME);return;}G.speed=G.speed===1?2:1;return;}
 if(c==='siege'){const h=$('siegemenu').hidden;closeSub();$('siegemenu').hidden=!h;return;}
 if(c==='tac'){if(G.tacMode){G.tacMode=null;return;}const h=$('tacmenu').hidden;closeSub();$('tacmenu').hidden=!h;return;}
 if(!selOK().length){msg(tr('先点选我军军阵','Select one of your units first'),'',ME);return;}
 if(TAC[c]){G.tacMode=c;G.fireMode=false;msg(tr(TAC[c]+'：'+(touchy?'轻点':'点选')+'要合击的敌军',TAC[c]+': '+(touchy?'tap':'click')+' the enemy to strike'),'',ME);return;}
 if(c==='fire'){G.fireMode=!G.fireMode;if(G.fireMode)msg(tr('点选林地或敌营，发火箭','Click a forest or enemy camp to loose fire arrows'),'',ME);return;}
 act('cmd',[c]);}

/* ---- 通道 ---- */
function netFail(e){const t=e&&e.code==='not_permitted'?tr('你在此页面只有查看权限，不能联机。请页面主人把你的权限调为“可参与”。','You can only view this page, so you cannot play online. Ask the page owner to give you at least “can participate” access.'):tr('联机通道不可用。','No online channel is available.');NET.status=t;pvpStatus(t);}
function netOpen(code){NET.code=code;NET.peerId=null;
 const recv=d=>{try{netRecv(d);}catch(e){}};
 const useBC=()=>{if(typeof BroadcastChannel==='undefined')return false;const bc=new BroadcastChannel('changping-pvp-'+code);bc.onmessage=e=>recv(e.data);NET.tx={kind:'bc',send:o=>{try{bc.postMessage(o);}catch(e){}},close:()=>{try{bc.close();}catch(e){}}};return true;};
 if(!NET.room)return Promise.resolve(useBC());
 return NET.room.join('cp-'+code).then(nr=>{NET.nr=nr;
  const off=[nr.on('pvp',m=>{if(!m||m.sameTab||!m.data)return;const k=m.data.k,fromGuest=k==='hello'||k==='ready'||k==='c'||k==='need'||k==='hb';if(fromGuest!==(NET.role==='host'))return;
   if(!NET.peerId){if(NET.role==='host'&&k!=='hello')return;NET.peerId=m.peer;}else if(m.peer!==NET.peerId)return;recv(m.data);},netFail),
   nr.onPeers(ch=>{if(NET.peerId&&ch.left.some(p=>p.peer===NET.peerId))netPeerLeft();})];
  NET.tx={kind:'room',send:o=>{nr.emit('pvp',o).catch(e=>{if(e&&e.code==='not_permitted')netFail(e);});},close:()=>{off.forEach(f=>{try{f();}catch(e){}});nr.leave().catch(()=>{});}};return true;},()=>useBC());}
function netClose(){const tx=NET.tx;NET.tx=null;if(tx){try{tx.send({k:'bye'});tx.close();}catch(e){}}NET.pc=null;if(NET.timer)clearInterval(NET.timer);if(NET.room&&NET.role==='host')NET.room.presence({cp:null}).catch(()=>{});
 NET.role=null;NET.nr=null;NET.timer=0;NET.started=false;NET.L=null;NET.chunks=null;NET.peerId=null;NET.fx=[];NET.map={};ME=1;ACT=1;CMDCTX=0;}
function netPeerLeft(){if(G&&G.pvp&&!G.over){G.pvpEnd={w:ME,why:'left'};G.over=['win'];pvpShow();}else if(!NET.started)pvpStatus(tr('对手已离开。','Your opponent has left.'));}
function netHost(L,code){netClose();NET.role='host';NET.L=L;return netOpen(code).then(ok=>{if(!ok){NET.role=null;return false;}if(NET.room)NET.room.presence({cp:{code,map:String(L.name||'').slice(0,16)}}).catch(()=>{});return true;});}
function netRetry(){if(NET.role!=='guest'||NET.started)return;netSend({k:NET.L?'ready':'hello'});}
function netJoin(code){netClose();NET.role='guest';return netOpen(code).then(ok=>{if(!ok){NET.role=null;return false;}netSend({k:'hello'});NET.timer=setInterval(netRetry,1200);return true;});}
function sendLevel(){const s=JSON.stringify(NET.L),n=Math.ceil(s.length/700);for(let i=0;i<n;i++)netSend({k:'lv',i,n,s:s.slice(i*700,i*700+700)});}
const rosOf=u=>[u.id,u.side,u.kind,u.name,Math.round(u.nMax),u.general?1:0,u.auto?1:0];
function netCmd(o){const ids=Array.isArray(o.ids)?o.ids.slice(0,80):[],sel=G.units.filter(u=>u.side===2&&u.alive&&u.state!=='rout'&&!u.auto&&ids.includes(u.id)),a=Array.isArray(o.a)?o.a:[];
 const okc=['hold','stop','split','merge','march','ram','ladder','cata','nogear','build'].concat(FMK);
 if(o.n==='order'&&isFinite(a[0])&&isFinite(a[1]))execCmd(2,sel,'order',[cl(+a[0],0,WW),cl(+a[1],0,WH)]);
 else if(o.n==='cmd'&&okc.includes(a[0]))execCmd(2,sel,'cmd',[a[0]]);
 else if(o.n==='fire'&&isFinite(a[0])&&isFinite(a[1]))execCmd(2,sel,'fire',[cl(+a[0],0,WW),cl(+a[1],0,WH)]);
 else if(o.n==='tactic'&&TAC[a[0]]&&isFinite(a[1]))execCmd(2,sel,'tactic',[a[0],a[1]|0]);}
function netRecv(o){if(!o||typeof o!=='object')return;
 if(NET.role==='host'){
  NET.lastG=Date.now();if(NET.lostG&&NET.started){NET.lostG=false;msg(tr('对手已恢复联络','Contact with your opponent is restored'),'good',ME);}
  if(o.k==='hb')return;
  if(o.k==='hello'){if(!NET.started)sendLevel();}
  else if(o.k==='ready'){if(!NET.started){NET.started=true;NET.lastG=Date.now();NET.lostG=false;if(NET.room)NET.room.presence({cp:null}).catch(()=>{});startPvp(NET.L,1);}netSend({k:'go'});}
  else if(o.k==='c'){if(NET.started&&G&&G.pvp&&!G.over)netCmd(o);}
  else if(o.k==='need'){if(NET.started&&G&&Array.isArray(o.a)){const want=o.a.slice(0,60),ros=G.units.filter(u=>want.includes(u.id)&&(u.side===2||u.vis)).map(rosOf);if(ros.length)netSend({k:'r',a:ros});}}
  else if(o.k==='bye')netPeerLeft();
  return;}
 if(NET.role!=='guest')return;
 if(o.k==='lv'){if(NET.L)return;const n=o.n|0,i=o.i|0;if(n<1||n>60||i<0||i>=n)return;if(!NET.chunks||NET.chunks.length!==n)NET.chunks=new Array(n).fill(null);NET.chunks[i]=String(o.s);
  if(NET.chunks.every(c=>c!==null)){try{const L=JSON.parse(NET.chunks.join(''));if(L&&typeof L==='object'){NET.L=L;netSend({k:'ready'});pvpStatus(tr('已收到战图，等待开局…','Map received; waiting for the battle to begin…'));}}catch(e){NET.chunks=null;}}return;}
 if(o.k==='bye'){netPeerLeft();return;}
 if(!NET.L)return;
 if(!NET.started&&(o.k==='go'||o.k==='u'||o.k==='w')){NET.started=true;startPvp(NET.L,2);}
 if(!NET.started||!G||!G.pvp)return;
 NET.last=Date.now();if(NET.lost){NET.lost=false;msg(tr('已与主机恢复联络','Contact with the host is restored'),'good',ME);}
 if(o.k==='u')applyUnits(o);else if(o.k==='w')applyWorld(o);else if(o.k==='r')applyRoster(o);}

/* ---- 主机：广播战况 ---- */
function takeFx(){const out=[];let b=0;while(NET.fx.length){const s=JSON.stringify(NET.fx[0]),n=/[^\x00-\x7f]/.test(s)?s.length*3:s.length;if(out.length&&b+n>1400)break;b+=n;out.push(NET.fx.shift());}return out;}
function netHostTick(dt){if(NET.role!=='host'||!NET.started||!G)return;NET.uT-=dt;NET.wT-=dt;
 if(!G.over){const q=Date.now()-NET.lastG;if(q>30000){netPeerLeft();return;}if(q>8000&&!NET.lostG){NET.lostG=true;msg(tr('与对手失去联络：对方可能断网，或把页面切到了后台','Lost contact with your opponent: they may be offline or have put the page in the background'),'warn',ME);}}
 if(NET.uT<=0){NET.uT=.2;const q=++NET.seq,rec=[],ros=[];
  for(const u of G.units){if(!(u.side===2||u.vis)){u.gv=false;continue;}if(!u.gv||!NET.known[u.id]){NET.known[u.id]=1;ros.push(rosOf(u));}u.gv=true;
   const pg=u.make||u.build,ext=GEARK.indexOf(u.gear||'')|(u.make?GEARK.indexOf(u.make.g)<<2:0)|(pg?cl(Math.round(pg.t*100),0,100)<<4:0)|(u.build?1<<11:0);
   rec.push([u.id,Math.round(u.x),Math.round(u.y),Math.round(u.face*100),Math.round(u.n),Math.round(u.morale),Math.round(u.stam),
    (u.hold?1:0)|(u.holdT>8?2:0)|(u.hidden?4:0)|(u.death?8:0)|(u.march?16:0)|(u.state==='rout'?32:0)|(u.path.length?64:0)|(u.contact?128:0)|(u.man?256:0),Math.max(0,FMK.indexOf(u.fm)),ext]);}
  for(let i=0;i<ros.length;i+=20)netSend({k:'r',a:ros.slice(i,i+20)});
  const n=Math.max(1,Math.ceil(rec.length/40));for(let i=0;i<n;i++){const o={k:'u',q,t:Math.round(G.t*10)/10,a:rec.slice(i*40,i*40+40),e:i===n-1?1:0};if(i===0&&NET.fx.length)o.f=takeFx();netSend(o);}}
 if(NET.wT<=0){NET.wT=1;const tw=[];for(let i=0;i<MW*MH;i++)if(G.tower[i])tw.push([i,G.tower[i]]);
  const bl=G.burntL,b=bl.slice(-120).concat(bl.slice(NET.bOff,NET.bOff+120));NET.bOff=NET.bOff+120>=bl.length?0:NET.bOff+120;
  netSend({k:'w',t:Math.round(G.t*10)/10,wx:[G.weather,Math.round(G.wind*100)/100,G.windStr],gr:[G.grain[1],G.grain[2]].map(v=>v===null?null:Math.round(v)),p:G.points.map(p=>[p.side,Math.round(p.prog*100)]),g:G.gates.map(x=>Math.max(0,Math.round(x.hp))),
   tw:tw.slice(0,80),sh:Object.keys(G.shp).slice(0,50).map(k=>[k,Math.round(G.shp[k])]),f:[...G.fires.keys()].slice(0,200),b,br:G.breachL.slice(-80),st:[Math.round(G.stats.kill),Math.round(G.stats.loss)],o:G.over&&G.pvpEnd?[G.pvpEnd.w,G.pvpEnd.why]:null});}}

/* ---- 客机：收战况、插值 ---- */
function applyRoster(o){for(const r of Array.isArray(o.a)?o.a:[]){if(!Array.isArray(r))continue;const id=r[0]|0,side=r[1]===1?1:2,kind=UT[r[2]]?r[2]:'ji';let u=NET.map[id];
  if(!u){u=spawn(side,kind,Math.max(300,num(r[4])),0,0,{name:esc(String(r[3]).slice(0,12)),general:!!r[5],auto:!!r[6]});u.id=id;u.fresh=true;u.vis=true;u.visA=0;u.seq=NET.seq;u.tx=u.x;u.ty=u.y;u.tf=u.face;NET.map[id]=u;}
  u.nMax=Math.max(300,num(r[4]));delete NET.need[id];if(u.general)G.gen[side]=u;}}
function applyUnits(o){const q=o.q|0;if(q<NET.seq-1)return;NET.seq=Math.max(NET.seq,q);
 for(const r of Array.isArray(o.a)?o.a:[]){if(!Array.isArray(r))continue;const id=r[0]|0,u=NET.map[id];if(!u){NET.need[id]=1;continue;}
  u.tx=cl(num(r[1]),0,WW);u.ty=cl(num(r[2]),0,WH);u.tf=num(r[3])/100;const n=cl(num(r[4]),1,99999);if(n<u.n-u.nMax*.004)u.hitT=.2;u.n=n;if(n>u.nMax)u.nMax=n;u.morale=cl(num(r[5]),0,100);u.stam=cl(num(r[6]),0,100);
  const f=r[7]|0;u.hold=!!(f&1);u.holdT=f&2?9:u.hold?1:0;u.hidden=!!(f&4);u.death=!!(f&8);u.march=!!(f&16);u.state=f&32?'rout':f&64?'move':'idle';u.path=f&64?[{x:u.tx,y:u.ty}]:[];u.melee=!!(f&128);u.man=f&256?{}:null;
  u.fm=FMK[r[8]|0]||'fang';const x=r[9]|0,mk=GEARK[(x>>2)&3],pr=((x>>4)&127)/100;u.gear=GEARK[x&3]||null;u.make=mk?{g:mk,t:pr}:null;u.build=(x>>11)&1?{t:pr,i:0}:null;
  u.seq=q;if(u.fresh){u.x=u.tx;u.y=u.ty;u.face=u.tf;u.fresh=false;}}
 if(o.e){let gone=false;for(const u of G.units)if((u.seq||0)<q-1){u.alive=false;delete NET.map[u.id];gone=true;}if(gone)G.units=G.units.filter(u=>u.alive);}
 if(Array.isArray(o.f))for(const e of o.f.slice(0,60))applyFx(e);
 if(typeof o.t==='number'&&Math.abs(o.t-G.t)>.6)G.t=o.t;}
function applyFx(e){if(!Array.isArray(e))return;const k=e[0];
 if(k===0||k===5){const x0=num(e[1]),y0=num(e[2]),x1=num(e[3]),y1=num(e[4]);if(k===5){G.arrows.push({x0,y0,x1,y1,t:0,d:.9,stone:true});sfx('thud',x0,y0);}
  else{const fire=!!e[5];for(let i=0;i<(fire?3:5);i++)G.arrows.push({x0:x0+(Math.random()-.5)*28,y0:y0+(Math.random()-.5)*28,x1:x1+(Math.random()-.5)*28,y1:y1+(Math.random()-.5)*28,t:-i*.05,d:.45,fire});sfx('arrow',x0,y0);G.heat=Math.min(3,(G.heat||0)+.3);}}
 else if(k===1){const nm=RELAY[e[1]|0];if(nm){if(e[2]===null||e[2]===undefined)sfx(nm);else sfx(nm,num(e[2]),num(e[3]));}}
 else if(k===2)msg(String(e[1]).slice(0,90),e[2]==='warn'||e[2]==='good'?e[2]:'',ME);
 else if(k===3){if(QUOTES[e[1]])quote(e[1]);}
 else if(k===4)stain(num(e[1]),num(e[2]),cl(num(e[3]),4,40));}
function applyWorld(o){const g=G;if(typeof o.t==='number'&&Math.abs(o.t-g.t)>.6)g.t=o.t;
 if(Array.isArray(o.wx)){const w=o.wx[0]==='rain'||o.wx[0]==='fog'?o.wx[0]:'sun',s=o.wx[2]>1?2:1;if(w!==g.weather||s!==g.windStr)setWeather(w,num(o.wx[1]),s);else g.wind=num(o.wx[1]);}
 if(Array.isArray(o.gr)){g.grain[1]=o.gr[0]===null?null:num(o.gr[0]);g.grain[2]=o.gr[1]===null?null:num(o.gr[1]);}
 if(Array.isArray(o.p))o.p.forEach((r,i)=>{const p=g.points[i];if(p&&Array.isArray(r)){p.side=r[0]===1?1:2;p.prog=cl(num(r[1])/100,0,1);}});
 if(Array.isArray(o.g))o.g.forEach((hp,i)=>{const x=g.gates[i];if(!x)return;hp=num(hp);if(hp<=0&&x.hp>0){x.hp=0;if(g.map[x.i]===GATE)g.map[x.i]=ROAD;}else if(hp>0)x.hp=hp;});
 if(Array.isArray(o.tw)){g.tower.fill(0);for(const r of o.tw)if(Array.isArray(r)&&r[0]>=0&&r[0]<MW*MH)g.tower[r[0]|0]=cl(r[1]|0,0,3);}
 if(Array.isArray(o.sh)){g.shp={};for(const r of o.sh)if(Array.isArray(r)&&/^t?\d{1,4}$/.test(String(r[0])))g.shp[String(r[0])]=num(r[1]);}
 if(Array.isArray(o.b))for(let i of o.b){i|=0;if(i<0||i>=MW*MH||g.burnt[i])continue;g.burnt[i]=1;g.fires.delete(i);if(g.map[i]===FOREST)g.map[i]=BURNT;paintBurnt(i);}
 if(Array.isArray(o.f)){const fs=new Set(o.f.map(i=>i|0));for(const i of[...g.fires.keys()])if(!fs.has(i))g.fires.delete(i);for(const i of fs)if(i>=0&&i<MW*MH&&!g.fires.has(i)&&!g.burnt[i])g.fires.set(i,{t:9,sp:9});}
 if(Array.isArray(o.br)){let ch=false;for(let i of o.br){i|=0;if(i>=0&&i<MW*MH&&g.map[i]===WALL){g.map[i]=RUBBLE;g.elev[i]=0;paintRubble(i);ch=true;}}if(ch)computeGap();}
 if(Array.isArray(o.st)){g.stats.kill=num(o.st[0]);g.stats.loss=num(o.st[1]);}
 if(Array.isArray(o.o)&&!g.over){g.pvpEnd={w:o.o[0]===1?1:o.o[0]===2?2:0,why:String(o.o[1])};g.over=[g.pvpEnd.w===ME?'win':'lose'];pvpShow();}}
function guestTick(dt){const g=G;if(!g.over)g.t+=dt;const k=Math.min(1,dt*9);
 for(const u of g.units){u.r=15+5.2*Math.sqrt(u.n/1000);if(u.fresh)continue;u.x+=(u.tx-u.x)*k;u.y+=(u.ty-u.y)*k;u.face=turn(u.face,u.tf,dt*6);if(u.hitT>0)u.hitT-=dt;u.visA=Math.min(1,u.visA+dt*3);
  if(u.melee&&Math.random()<dt*5){splat(u.x+(Math.random()-.5)*u.r,u.y+(Math.random()-.5)*u.r);sfx('clash',u.x,u.y);g.heat=Math.min(3,(g.heat||0)+.25);}}
 g.sel=g.sel.filter(u=>u.alive&&u.state!=='rout');
 for(const a of g.arrows)a.t+=dt;g.arrows=g.arrows.filter(a=>a.t<a.d);
 for(const p of g.parts){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;}g.parts=g.parts.filter(p=>p.l>0);
 for(const r of g.rings)r.t+=dt;g.rings=g.rings.filter(r=>r.t<.6);
 NET.needT-=dt;if(NET.needT<=0){NET.needT=.5;const ids=Object.keys(NET.need).map(Number).slice(0,40);if(ids.length)netSend({k:'need',a:ids});}
 NET.hbT=(NET.hbT||0)-dt;if(NET.hbT<=0){NET.hbT=2;netSend({k:'hb'});}
 if(!g.over&&Date.now()-NET.last>30000){netPeerLeft();return;}
 if(!NET.lost&&!g.over&&Date.now()-NET.last>8000){NET.lost=true;msg(tr('与主机失去联络：对方可能把页面切到了后台，或已离开','Lost contact with the host: they may have put the page in the background, or left'),'warn',ME);}}

/* ---- 战局大厅 ---- */
function pvpStatus(t){NET.status=t;try{const s=$('pv_status');if(s)s.textContent=t;}catch(e){}}
function pvpList(){let box;try{box=$('pv_list');}catch(e){}if(!box||!box.appendChild)return;box.innerHTML='';
 for(const o of NET.lobby){const b=document.createElement('button');b.textContent=tr('应战 ','Answer ')+o.code.toUpperCase()+'　'+o.map;b.addEventListener('click',()=>pvpJoin(o.code));box.appendChild(b);}}
function pvpJoin(code){code=String(code||'').trim().toLowerCase();if(!/^[a-z0-9]{4}$/.test(code)){pvpStatus(tr('战局号是四位字母或数字。','A game code is four letters or digits.'));return;}
 pvpStatus(tr('正在寻找战局 ','Looking for game ')+code.toUpperCase()+'…');netJoin(code).then(ok=>{if(!ok){pvpStatus(tr('这里没有可用的联机通道。','No online channel is available here.'));return;}
  setTimeout(()=>{if(NET.role==='guest'&&!NET.L)pvpStatus(tr('还没找到战局 '+code.toUpperCase()+'：请确认号码，且对方仍开着“等待应战”的窗口。','Game '+code.toUpperCase()+' not found yet: check the code, and that the host still has the waiting window open.'));},9000);});}
/* ---- 直连通道（WebRTC）：互换一次邀请码与回执码，两台电脑跨网络直接相连，不经游戏服务器 ----
   ICE_SERVERS 只用于让双方查到自己的公网地址（STUN）；如需在严格的公司或手机网络下也能连上，
   可在此加一台 TURN 中继，如 {urls:'turn:example.com:3478',username:'u',credential:'p'}。 */
const ICE_SERVERS=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}];
const rtcOK=()=>typeof RTCPeerConnection!=='undefined';
const b64u=bytes=>{let b='';for(let i=0;i<bytes.length;i++)b+=String.fromCharCode(bytes[i]);return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
async function zipBytes(bytes,dir){const C=dir?CompressionStream:DecompressionStream;const st=new C('deflate-raw'),w=st.writable.getWriter();w.write(bytes);w.close();return new Uint8Array(await new Response(st.readable).arrayBuffer());}
async function packSdp(d){const raw=new TextEncoder().encode(JSON.stringify({t:d.type,s:d.sdp}));
 if(typeof CompressionStream!=='undefined'){try{return'CP1.'+b64u(await zipBytes(raw,1));}catch(e){}}return'CP0.'+b64u(raw);}
async function unpackSdp(code){const m=/^CP([01])\.([A-Za-z0-9_-]+)$/.exec(String(code||'').replace(/\s+/g,''));if(!m)throw new Error('format');
 let bytes=Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));if(m[1]==='1')bytes=await zipBytes(bytes,0);
 const o=JSON.parse(new TextDecoder().decode(bytes));if(!o||(o.t!=='offer'&&o.t!=='answer')||typeof o.s!=='string'||o.s.length>20000)throw new Error('format');return{type:o.t,sdp:o.s};}
function iceDone(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();const t=setTimeout(res,3500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);res();}});});}
const RTC_FAIL_ZH='直连没有打通：双方中可能有一方在公司、校园或部分手机网络后面，路由器不让直连。可换一个网络（如手机热点）再试，或在 claude.ai 的页面里对战。',rtcFail=()=>EN()?RTC_FAIL_EN:RTC_FAIL_ZH,RTC_FAIL_EN='The direct connection did not get through: one of you may be behind a company, campus or mobile network that blocks it. Try another network (a phone hotspot, say), or play on the claude.ai page.';
function rtcWire(dc,pc){const tx={kind:'rtc',send:o=>{if(dc.readyState==='open'){try{dc.send(JSON.stringify(o));}catch(e){}}},close:()=>{try{dc.close();}catch(e){}try{pc.close();}catch(e){}}};
 NET.tx=tx;NET.pc=pc;
 dc.onmessage=e=>{if(NET.tx!==tx)return;let o;try{o=JSON.parse(e.data);}catch(_){return;}try{netRecv(o);}catch(_){}};
 dc.onopen=()=>{if(NET.tx!==tx)return;pvpStatus(tr('已与对手直连，正在交换战图…','Connected directly; exchanging the map…'));if(NET.role==='guest'){netSend({k:'hello'});if(!NET.timer)NET.timer=setInterval(netRetry,1200);}};
 dc.onclose=()=>{if(NET.tx===tx)netPeerLeft();};
 pc.onconnectionstatechange=()=>{if(NET.tx!==tx)return;const st=pc.connectionState;if(st==='failed'){if(NET.started)netPeerLeft();else pvpStatus(rtcFail());}else if(st==='disconnected'&&!NET.started)pvpStatus(tr('连接中断，正在重试…','Connection dropped; retrying…'));};}
async function rtcHost(L){netClose();NET.role='host';NET.L=L;const pc=new RTCPeerConnection({iceServers:ICE_SERVERS});rtcWire(pc.createDataChannel('pvp',{ordered:true}),pc);
 await pc.setLocalDescription(await pc.createOffer());await iceDone(pc);return packSdp(pc.localDescription);}
async function rtcAccept(code){const d=await unpackSdp(code);if(d.type!=='answer')throw new Error('kind');if(!NET.pc||NET.role!=='host')throw new Error('state');await NET.pc.setRemoteDescription(d);}
async function rtcJoin(code){const d=await unpackSdp(code);if(d.type!=='offer')throw new Error('kind');netClose();NET.role='guest';const pc=new RTCPeerConnection({iceServers:ICE_SERVERS});NET.pc=pc;
 pc.ondatachannel=e=>rtcWire(e.channel,pc);await pc.setRemoteDescription(d);await pc.setLocalDescription(await pc.createAnswer());await iceDone(pc);return packSdp(pc.localDescription);}
function copyText(id){const t=$(id);if(!t||!t.value)return;const done=()=>pvpStatus(tr('已复制，发给对手即可。','Copied. Send it to your opponent.'));
 try{navigator.clipboard.writeText(t.value).then(done,()=>{t.focus();t.select();pvpStatus(tr('浏览器不让自动复制，已全选，请手动复制。','The browser blocked copying; the text is selected, please copy it yourself.'));});}catch(e){t.focus();t.select();pvpStatus(tr('已全选，请手动复制。','Selected; please copy it yourself.'));}}

/* ---- 战局大厅 ---- */
const lobbyHead=()=>tr('<h2>联机对战</h2><p>两人各执一军。开局者执朱旗，应战者执青旗；斩敌主将或夺其帅旗者胜。</p>','<h2>Online Battle</h2><p>Two players, one army each. The host leads the vermilion banner, the guest the azure. Kill the enemy general or take their banner to win.</p>');
const mapSel=maps=>'<select id="pv_map" aria-label="'+tr('战图','Map')+'">'+maps.map((L,i)=>'<option value="'+i+'">'+esc(mt(mkMission(L),'name')||tr('无名','Untitled'))+'</option>').join('')+'</select>';
const lobbyClose=()=>[[tr('关闭','Close'),()=>{if(!NET.started)netClose();NET.lobbyOpen=false;closeModal();}]];
function pvpLobby(){NET.lobbyOpen=true;
 if(NET.roomState==='pending'){modal(lobbyHead()+'<p id="pv_status" aria-live="polite">'+tr('正在接通平台的联机通道…','Connecting to the platform’s online channel…')+'</p>',lobbyClose());return;}
 if(NET.room)pvpLobbyRoom();else pvpLobbyRTC();}
function pvpLobbyRoom(){const maps=pvpMaps();
 modal(lobbyHead()+
  '<h3>'+tr('开局邀战','Host a Game')+'</h3><p class="pv">'+mapSel(maps)+'<button id="pv_host" class="pri">'+tr('开局','Host')+'</button></p>'+
  '<h3>'+tr('应战','Answer a Game')+'</h3><div id="pv_list" class="pv"></div><p class="pv"><input id="pv_code" maxlength="4" placeholder="'+tr('战局号','Code')+'" autocapitalize="off" autocomplete="off" aria-label="'+tr('战局号','Game code')+'"><button id="pv_join">'+tr('应战','Answer')+'</button></p>'+
  '<p id="pv_status" aria-live="polite"></p><p class="role">'+tr('经由平台转发，双方在不同网络也能对战。对手须能打开此页面，且有“可参与”以上权限。开局者请把窗口留在前台，否则战局会变慢。','Relayed by the platform, so you can play across different networks. Your opponent must be able to open this page with at least “can participate” access. Host, keep your window in front or the battle will slow down.')+'</p>'+
  (rtcOK()?'<p class="role">'+tr('对手只有查看权限、连不进来？','Opponent has view-only access and can’t get in? ')+'<button id="pv_rtc" class="lk">'+tr('改用邀请码直连','Connect directly with an invite code')+'</button></p>':''),lobbyClose());
 pvpList();
 $('pv_host').addEventListener('click',()=>{const L=maps[Number($('pv_map').value)|0];if(!L){pvpStatus(tr('没有可用的对战图。可在编辑器里把一张图勾选为“联机对战图”。','No online maps available. In the editor, tick “Online battle map” on a map.'));return;}
  let code='';const ab='abcdefghjkmnpqrstuvwxyz23456789';for(let i=0;i<4;i++)code+=ab[Math.random()*ab.length|0];
  netHost(L,code).then(ok=>pvpStatus(ok?tr('战局号 '+code.toUpperCase()+'：等待对手应战…（对手在同一页面点“联机对战”，从列表选择或输入此号）','Game code '+code.toUpperCase()+': waiting for an opponent… (they press “Online Battle” on this same page, then pick it from the list or enter the code)'):tr('联机通道不可用。','No online channel is available.')));});
 $('pv_join').addEventListener('click',()=>pvpJoin($('pv_code').value));
 if(rtcOK())$('pv_rtc').addEventListener('click',()=>{netClose();pvpLobbyRTC();});}
function pvpLobbyRTC(){const maps=pvpMaps();
 if(!rtcOK()){modal(lobbyHead()+'<p>'+tr('这个浏览器不支持直连（WebRTC），无法联机。请换用新版 Chrome、Edge、Firefox 或 Safari。','This browser does not support direct connections (WebRTC). Please use a current Chrome, Edge, Firefox or Safari.')+'</p>',lobbyClose());return;}
 modal(lobbyHead()+
  '<h3>'+tr('开局邀战','Host a Game')+'</h3><p class="pv">'+mapSel(maps)+'<button id="pv_host" class="pri">'+tr('生成邀请码','Make Invite Code')+'</button></p>'+
  '<div id="pv_hbox" hidden><p class="st">'+tr('① 把邀请码发给对手（微信、邮件、短信均可）：','① Send the invite code to your opponent (any chat app, email or text will do):')+'</p><textarea id="pv_offer" rows="3" readonly spellcheck="false" aria-label="'+tr('邀请码','Invite code')+'"></textarea><p class="pv"><button id="pv_copyo">'+tr('复制邀请码','Copy Invite Code')+'</button></p>'+
   '<p class="st">'+tr('② 对手会回你一段回执码，粘贴到这里：','② Your opponent will send back a reply code. Paste it here:')+'</p><textarea id="pv_ans" rows="3" spellcheck="false" placeholder="'+tr('粘贴对手的回执码','Paste your opponent’s reply code')+'" aria-label="'+tr('回执码','Reply code')+'"></textarea><p class="pv"><button id="pv_conn" class="pri">'+tr('连接开战','Connect and Fight')+'</button></p></div>'+
  '<h3>'+tr('应战','Answer a Game')+'</h3><textarea id="pv_inv" rows="3" spellcheck="false" placeholder="'+tr('粘贴对手发来的邀请码','Paste the invite code you received')+'" aria-label="'+tr('邀请码','Invite code')+'"></textarea><p class="pv"><button id="pv_join">'+tr('生成回执码','Make Reply Code')+'</button></p>'+
  '<div id="pv_gbox" hidden><p class="st">'+tr('把回执码发回给对手，对方点“连接开战”后即开战：','Send the reply code back. The battle starts once they press “Connect and Fight”:')+'</p><textarea id="pv_reply" rows="3" readonly spellcheck="false" aria-label="'+tr('回执码','Reply code')+'"></textarea><p class="pv"><button id="pv_copyr">'+tr('复制回执码','Copy Reply Code')+'</button></p></div>'+
  '<p id="pv_status" aria-live="polite"></p>'+
  '<p class="role">'+tr('两台电脑跨网络直接相连，不经游戏服务器。邀请码只能用一次，对局结束或关掉此窗口后要重新生成。开局者请把窗口留在前台。少数公司、校园网络或手机网络不让直连，届时会提示。','The two computers connect directly across the internet, with no game server in between. An invite code works once; make a new one after a game ends or this window closes. Host, keep your window in front. A few company, campus or mobile networks block direct connections; you will be told if that happens.')+'</p>',lobbyClose());
 const busy=(id,on,txt)=>{const b=$(id);b.disabled=on;if(txt)b.textContent=txt;};
 $('pv_host').addEventListener('click',()=>{const L=maps[Number($('pv_map').value)|0];if(!L){pvpStatus(tr('没有可用的对战图。可在编辑器里把一张图勾选为“联机对战图”。','No online maps available. In the editor, tick “Online battle map” on a map.'));return;}
  busy('pv_host',true,tr('正在生成…','Generating…'));pvpStatus(tr('正在查询本机的网络地址，约需三秒…','Looking up this computer’s network address, about three seconds…'));$('pv_gbox').hidden=true;
  rtcHost(L).then(code=>{$('pv_offer').value=code;$('pv_hbox').hidden=false;busy('pv_host',false,tr('重新生成','Make a New One'));pvpStatus(tr('邀请码已生成。发给对手，再把对手的回执码粘贴到下方。','Invite code ready. Send it to your opponent, then paste their reply code below.'));},
   e=>{busy('pv_host',false,tr('生成邀请码','Make Invite Code'));pvpStatus(tr('生成邀请码失败：','Could not make an invite code: ')+(e&&e.message||tr('未知原因','unknown reason')));});});
 $('pv_copyo').addEventListener('click',()=>copyText('pv_offer'));
 $('pv_conn').addEventListener('click',()=>{busy('pv_conn',true);pvpStatus(tr('正在连接对手…','Connecting to your opponent…'));
  rtcAccept($('pv_ans').value).then(()=>{setTimeout(()=>{if(NET.role==='host'&&!NET.started&&NET.pc&&NET.pc.connectionState!=='connected')pvpStatus(rtcFail());},15000);},
   e=>{busy('pv_conn',false);pvpStatus(e&&e.message==='kind'?tr('这是一段邀请码，不是回执码：请让对手在“应战”里粘贴你的邀请码，再把他生成的回执码贴到这里。','That is an invite code, not a reply code. Have your opponent paste your invite code under “Answer a Game”, then paste the reply code they make here.'):e&&e.message==='state'?tr('请先生成邀请码。','Make an invite code first.'):tr('回执码不完整或有误，请让对手重新复制一遍。','The reply code is incomplete or wrong; ask your opponent to copy it again.'));});});
 $('pv_join').addEventListener('click',()=>{busy('pv_join',true,tr('正在生成…','Generating…'));pvpStatus(tr('正在查询本机的网络地址，约需三秒…','Looking up this computer’s network address, about three seconds…'));$('pv_hbox').hidden=true;
  rtcJoin($('pv_inv').value).then(code=>{$('pv_reply').value=code;$('pv_gbox').hidden=false;busy('pv_join',false,tr('生成回执码','Make Reply Code'));pvpStatus(tr('回执码已生成，发回给对手。对方点“连接开战”后即自动入阵。','Reply code ready. Send it back; you join the battle as soon as they press “Connect and Fight”.'));
    setTimeout(()=>{if(NET.role==='guest'&&!NET.started&&NET.pc&&NET.pc.connectionState!=='connected')pvpStatus(tr('还没连上：请确认对手已粘贴你的回执码并点了“连接开战”。若对方已点，','Not connected yet: check that your opponent pasted your reply code and pressed “Connect and Fight”. If they did: ')+rtcFail());},40000);},
   e=>{busy('pv_join',false,tr('生成回执码','Make Reply Code'));pvpStatus(e&&e.message==='kind'?tr('这是一段回执码，不是邀请码：应战要粘贴开局者发来的邀请码。','That is a reply code, not an invite code. To answer, paste the invite code the host sent you.'):tr('邀请码不完整或有误，请让对手重新复制一遍。','The invite code is incomplete or wrong; ask your opponent to copy it again.'));});});
 $('pv_copyr').addEventListener('click',()=>copyText('pv_reply'));}
function netInit(){
 try{$('bpvp').addEventListener('click',pvpLobby);}catch(e){}
 NET.roomState='none';
 try{if(window.claude&&window.claude.use){NET.roomState='pending';const settle=()=>{NET.roomState=NET.room?'ok':'none';try{if(NET.lobbyOpen&&!NET.role&&!$('modal').hidden)pvpLobby();}catch(e){}};
  window.claude.use('room').then(r=>{if(!r){settle();return;}NET.room=r;
   r.onPeers(ch=>{const seen={};NET.lobby=[];for(const p of ch.peers){const c=p&&p.presence&&p.presence.cp;if(!c||p.sameTab||typeof c.code!=='string'||!/^[a-z0-9]{4}$/.test(c.code)||seen[c.code])continue;seen[c.code]=1;NET.lobby.push({code:c.code,map:String(c.map||'').slice(0,16)});}pvpList();});settle();},settle);}}catch(e){NET.roomState='none';}
 try{setInterval(()=>{if(NET.role!=='host'||!NET.started||!G||G.over)return;const now=performance.now(),gap=now-NET.frameAt;if(gap<600)return;NET.frameAt=now;let n=Math.min(20,Math.round(gap/50));while(n-->0&&!G.over)update(.05);netHostTick(1);},500);}catch(e){}}

if(typeof window!=='undefined'&&window.__TEST)window.__CP={RT:{FM,FMC,SPD,setRules,RULES0,get RU(){return RU;},TNAME_ZH,UT_ZH,frontage,meleeMult,rangedMult,rangeOf,rangeTo,spdF,findPath,spawn,elevOf,visionOf,setWeather,get FLK(){return FLK;}},setLang,briefHtml,mt,endGame,buildTitle,applyLang,get LANG(){return LANG;},newGame,update,render,hud,drawMini,MISSIONS,fireAt,get G(){return G;},init,cmd,order,tactic,netHost,netJoin,rtcHost,rtcJoin,rtcAccept,packSdp,unpackSdp,netHostTick,guestTick,netRetry,NET,act,pvpMaps,mkPvp,startPvp,get ME(){return ME;},mkMission,checkLevel,captureBuiltin,levelOut,edLoad,blankLevel,terrainOf,UT,CT,setRun(){running=true;}};
else init();
if(typeof location!=='undefined'&&location.hash==='#dbg')window.__ZL={get G(){return G;},cam,plane,scr:scrOf,lookAt,hail,render,volley,setWeather,startFire,get G3(){return G3;}};
})();
