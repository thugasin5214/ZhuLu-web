/* ====================================================================
   水墨立体画面（WebGL2，无第三方库）：3D 地形、城垒、水面、日影 + 2D 水墨立绘的兵马树木。
   坐标：x 向东，y 向南（朝观者），h 向上；单位与引擎一致（一格 = 40）。
   只管画，不碰规则：引擎每帧把 G 传进来。引擎里 hpx / toWorld / scrOf 在立体画面下改用这里的 h / unproject / project。
   用法：const g=ZLGL.create(canvas,env); g.load(G); 每帧 g.camera(...); g.draw(G,now);
   ==================================================================== */
const ZLGL=(()=>{'use strict';
const cl=(v,a,b)=>v<a?a:v>b?b:v,ss=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const PI=Math.PI,TAU=PI*2;
const WALL_H=34,TOWER_H=21,WATER=-4,FOV=26*PI/180;

/* ---------- 着色器 ---------- */
const COMMON=`#version 300 es
precision highp float;precision highp sampler2DShadow;
uniform sampler2D uNoise,uLight;uniform sampler2DShadow uShadow;
uniform mat4 uSM;uniform vec3 uSun,uSunC,uAmb,uPaper;uniform vec2 uMap;uniform float uTime,uDark,uMist,uRain;
vec4 N(vec2 p){return texture(uNoise,p);}
float shade(vec3 p,vec3 n){vec4 q=uSM*vec4(p+n*2.2,1.);vec3 s=q.xyz*.5+.5;if(s.x<.0||s.y<.0||s.x>1.||s.y>1.)return 1.;
 float r=0.;vec2 e=vec2(1./2048.);float j=N(p.xy*.013).g-.5;
 for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;r+=texture(uShadow,vec3(s.xy+(o*(1.1+j*1.6))*e,s.z-.0012));}return r*.25;}
vec3 night(vec3 c,vec2 p){if(uDark<.02)return c;vec4 L=texture(uLight,clamp(p/uMap,0.,1.));vec3 n=c*vec3(.20,.25,.40)+vec3(.012,.02,.045);
 float v=clamp(L.b*1.15,0.,1.);vec3 lit=c*mix(vec3(.46,.52,.68),vec3(.98,.80,.56),clamp(L.r,0.,1.));return mix(c,mix(n,lit,v),uDark);}
`;
const TER_VS=COMMON+`in vec3 aP;in vec3 aN;in vec4 aT;uniform mat4 uVP;out vec3 vP,vN;out vec4 vT;void main(){vP=aP;vN=aN;vT=aT;gl_Position=uVP*vec4(aP,1.);}`;
const TER_FS=COMMON+`in vec3 vP,vN;in vec4 vT;uniform sampler2D uGround;out vec4 o;
void main(){vec3 n=normalize(vN);vec2 uv=vP.xy/uMap;float out_=vT.w,hw=vT.y,cw=vT.z;
 vec3 far=mix(vec3(.875,.845,.755),vec3(.80,.80,.70),N(vP.xy*.0011).r);
 vec3 g=mix(texture(uGround,uv).rgb,far,smoothstep(0.,.10,out_));
 float slope=1.-n.z,m=max(hw,cw);
 // 细部：干笔、草点
 vec4 a=N(vP.xy*.0083),b=N(vP.xy*.031);
 float dry=smoothstep(.56,.80,b.g*.6+a.r*.4);g*=1.-.10*dry*(1.-m);
 float tuft=smoothstep(.70,.80,N(vP.xy*vec2(.045,.021)).g)*smoothstep(.45,.62,a.a);
 g=mix(g,g*vec3(.66,.74,.58),tuft*.55*(1.-cw));
 // 浅绛设色：山脚赭石，山腰石绿，山头花青
 float hh=clamp(vP.z/82.,0.,1.6)+ (a.r-.5)*.35;
 vec3 wash=mix(vec3(.97,.90,.78),vec3(.76,.83,.70),smoothstep(.05,.50,hh));wash=mix(wash,vec3(.58,.69,.71),smoothstep(.45,1.05,hh));
 g=mix(g,g*wash,clamp(m*1.05,0.,1.)*.92);
 // 皴：顺坡而下的披麻、斧劈
 float cx=vP.x+vP.y*.22+(a.a-.5)*34.;
 float s1=N(vec2(cx*.017,vP.z*.0042+vP.y*.0021)).g,s2=N(vec2(cx*.046+.3,vP.z*.010+vP.y*.004)).g;
 float cun=smoothstep(.50,.74,s1)*.75+smoothstep(.55,.72,s2)*.55;
 float steep=smoothstep(.05,.42,slope);
 float ink=cun*steep*mix(.46,.84,cw)+cw*.12;
 ink+=smoothstep(.10,.75,slope)*mix(.10,.26,cw);
 ink+=clamp(vT.x,0.,1.)*.36*m*(.55+s1*.8);           // 脊线积墨
 ink+=clamp(-vT.x,0.,1.)*.20*m;                        // 谷中淡墨
 float moss=smoothstep(.66,.76,N(vP.xy*vec2(.052,.047)+vP.z*.01).g)*m*smoothstep(.62,.2,slope);
 vec3 c=mix(g,vec3(.115,.115,.125),clamp(ink,0.,.90));
 c=mix(c,vec3(.17,.26,.21),moss*.60);
 // 日影
 float nl=clamp(dot(n,uSun),0.,1.),sh=mix(1.,shade(vP,n),1.-smoothstep(.02,.3,out_));
 float lit=smoothstep(.12,.78,nl)*sh;
 c*=uAmb+uSunC*lit;
 // 雨天地面湿润
 c*=1.-.16*uRain;
 c=night(c,vP.xy);
 // 云气留白：山腰与画外
 float cloud=N(vP.xy*.0016+vec2(uTime*.0035,uTime*.001)).r;
 vec3 pap=mix(uPaper,uPaper*vec3(.17,.20,.30),uDark);
 float mist=smoothstep(.10,.95,out_+ (cloud-.5)*.35);
 mist=max(mist,smoothstep(.02,.16,out_)*smoothstep(70.,8.,vP.z+(cloud-.5)*60.)*.72);
 mist=max(mist,uMist*(.30+.55*smoothstep(.36,.68,cloud))*smoothstep(95.,0.,vP.z-10.));
 c=mix(c,pap,clamp(mist,0.,1.));
 o=vec4(c,1.-clamp(mist*1.15,0.,1.));}`;
const WAT_VS=COMMON+`in vec2 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=vec3(aP,${WATER.toFixed(1)});gl_Position=uVP*vec4(vP,1.);}`;
const WAT_FS=COMMON+`in vec3 vP;uniform sampler2D uInfo;out vec4 o;
float lic(vec2 p,vec2 f,float ph){float s=0.;vec2 q=p*.0088;for(int i=-6;i<=6;i++)s+=N(q+f*(float(i)*.0150-ph)).g;return s/13.;}
void main(){vec2 uv=clamp(vP.xy/uMap,0.,1.);vec4 I=texture(uInfo,uv);float dep=(.5-I.r)*32.+${WATER.toFixed(1)};if(dep<-.6)discard;
 vec2 f=I.gb*2.-1.;f/=max(length(f),.2);
 float t=uTime*.16,p0=fract(t),p1=fract(t+.5),w=abs(p0*2.-1.);
 float L=mix(lic(vP.xy,f,p0*.09),lic(vP.xy+31.,f,p1*.09),w);
 float dp=smoothstep(.2,9.,dep);
 vec3 c=mix(vec3(.905,.900,.850),vec3(.60,.70,.715),dp*.88);
 float br=N(vP.xy*.004).r;c=mix(c,vec3(.38,.50,.56),dp*smoothstep(.42,.75,br)*.42);
 c=mix(c,vec3(.17,.27,.34),smoothstep(.512,.565,L)*.36*(.35+.65*dp));                 // 水纹：墨线
 c=mix(c,vec3(.97,.965,.92),smoothstep(.485,.430,L)*.34);                               // 水光：留白
 float edge=smoothstep(2.2,.3,dep)*(.6+.4*sin(uTime*1.3+N(vP.xy*.01).r*22.));c=mix(c,vec3(.97,.96,.91),clamp(edge,0.,1.)*.65);
 if(uRain>.02){vec2 q=vP.xy/15.;vec2 id=floor(q),r=fract(q)-.5;vec4 h=N((id+.5)/256.);float a=fract(uTime*1.1+h.r*7.+h.g*3.),d=length(r-(h.ba-.5)*.5);
  c=mix(c,vec3(.98),smoothstep(.05,.0,abs(d-a*.42))*(1.-a)*.8*uRain);}
 float sh=shade(vP,vec3(0,0,1));c*=uAmb+uSunC*mix(.55,.95,sh);
 c=night(c,vP.xy);
 vec2 ov=max(max(-vP.xy,vP.xy-uMap),0.);float od=length(ov)/900.;
 vec3 pap=mix(uPaper,uPaper*vec3(.17,.20,.30),uDark);float cloud=N(vP.xy*.0016+vec2(uTime*.0035,uTime*.001)).r;
 float mist=max(smoothstep(.10,.8,od+(cloud-.5)*.3),uMist*(.30+.55*smoothstep(.36,.68,cloud)));c=mix(c,pap,clamp(mist,0.,1.));
 o=vec4(c,mix(.20,.95,smoothstep(-.4,5.5,dep)));}`;
const STR_VS=COMMON+`in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP;out vec3 vP,vN;out vec4 vC;void main(){vP=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1.);}`;
const STR_FS=COMMON+`in vec3 vP,vN;in vec4 vC;out vec4 o;
void main(){vec3 n=normalize(vN);vec3 c=vC.rgb;float k=vC.a*8.;vec4 a=N(vP.xy*.012+vP.z*.007);
 float u=abs(n.x)>abs(n.y)?vP.y:vP.x;
 if(k>.5&&k<1.5){if(n.z<.5){float r=vP.z/5.6;float row=floor(r);vec2 q=vec2(u/11.+mod(row,2.)*.5,r);vec2 f=abs(fract(q)-.5);
   float ln=max(smoothstep(.44,.49,f.x)*step(.3,N(floor(q)/64.).r),smoothstep(.40,.48,f.y));c*=1.-.34*ln*(.4+a.g);c*=.90+.24*N(floor(q)*.0371).g;}
  else c*=.93+.14*a.g;}
 else if(k>1.5&&k<2.5){c*=.72+.5*smoothstep(.1,.5,abs(fract(u/4.2)-.5));}
 else if(k>2.5){c*=.82+.3*N(vec2(u*.05,vP.z*.012)).g;}
 float nl=clamp(dot(n,uSun),0.,1.),sh=shade(vP,n);c=mix(c,c*vec3(.55,.56,.60),smoothstep(.55,.75,a.r)*.4);
 c*=uAmb+uSunC*smoothstep(.05,.8,nl)*sh;c*=1.-.14*uRain;c=night(c,vP.xy);
 vec3 pap=mix(uPaper,uPaper*vec3(.17,.20,.30),uDark);float cloud=N(vP.xy*.0016+vec2(uTime*.0035,uTime*.001)).r;
 float mist=uMist*(.30+.55*smoothstep(.36,.68,cloud))*smoothstep(95.,0.,vP.z-10.);c=mix(c,pap,mist*.8);o=vec4(c,1.-mist);}`;
/* 立绘：直立贴片，脚踩地；uMode 0 立绘 1 地上投影 2 被遮挡时的淡影 */
const SPR_VS=COMMON+`in vec2 aQ;in vec4 aA;in vec4 aB;in vec4 aD;uniform mat4 uVP;uniform vec4 uCell;uniform vec2 uSz;uniform vec3 uUp;uniform float uMode,uWind;out vec2 vU;out vec4 vD;out vec3 vP;
void main(){float sz=aA.w;vec2 q=vec2(aQ.x*uSz.x,aQ.y*uSz.y)*sz;vec3 p=aA.xyz;float sway=uWind*aQ.y*aQ.y*sz*(sin(uTime*1.7+aA.x*.05+aA.y*.03)+.5*sin(uTime*3.1+aA.x*.11))*1.7;
 if(uMode>.5&&uMode<1.5){vec2 d=-uSun.xy/max(uSun.z,.42);p.xy+=vec2(q.x*.92+sway,0.)+d*max(q.y-uSz.y*sz*.06,0.)*.82;p.z+=.9;}
 else{p+=vec3(q.x+sway,0.,0.)+uUp*(q.y-uSz.y*sz*uCell.z);}
 vP=aA.xyz;vD=aD;vec2 t=vec2(aB.z>0.?aQ.x+.5:.5-aQ.x,1.-aQ.y);vU=(aB.xy+t)*uCell.xy;vD.a=aB.w;gl_Position=uVP*vec4(p,1.);}`;
const SPR_FS=COMMON+`in vec2 vU;in vec4 vD;in vec3 vP;uniform sampler2D uTex;uniform float uMode,uCut;out vec4 o;
void main(){vec4 t=texture(uTex,vU);float a=t.a*vD.a;
 if(uMode>.5&&uMode<1.5){if(t.a<.35)discard;o=vec4(vec3(.13,.14,.19),.34*vD.a*(1.-uDark*.6)*(1.-uRain*.5)*(1.-uMist*.7));return;}
 if(uMode>1.5){if(t.a<.45)discard;o=vec4(vD.r>.5?vec3(.62,.16,.11):vec3(.14,.27,.40),.40*vD.a);return;}
 if(t.a<uCut)discard;vec3 c=t.rgb/max(t.a,.001);c*=.86+.28*vD.b;c=mix(c,vec3(.78,.16,.10),vD.g*.55);
 float sh=shade(vP+vec3(0,0,8),vec3(0,0,1));c*=uAmb*1.02+uSunC*mix(.45,.92,sh);c=night(c,vP.xy);
 vec2 ov=max(max(-vP.xy,vP.xy-uMap),0.);float od=length(ov)/900.;vec3 pap=mix(uPaper,uPaper*vec3(.17,.20,.30),uDark);
 float cloud=N(vP.xy*.0016+vec2(uTime*.0035,uTime*.001)).r;float mist=max(smoothstep(.06,.62,od),uMist*(.22+.45*smoothstep(.36,.68,cloud)));c=mix(c,pap,clamp(mist,0.,1.));
 o=vec4(c,smoothstep(uCut,min(uCut+.35,.95),t.a)*vD.a);}`;
const PUF_VS=COMMON+`in vec2 aQ;in vec4 aA;in vec4 aB;in vec4 aD;uniform mat4 uVP;uniform vec3 uUp;out vec2 vU;out vec4 vC;out vec2 vW;out float vE;
void main(){float r=aB.z,c=cos(r),s=sin(r);vec2 q=mat2(c,s,-s,c)*aQ;q.x*=aB.y;vec3 p=aA.xyz+vec3(q.x,0,0)*aA.w+uUp*q.y*aA.w;vU=vec2((aB.x+aQ.x+.5)*.25,.5-aQ.y);vC=aD;vW=aA.xy;vE=aB.w;gl_Position=uVP*vec4(p,1.);if(vE>.5){vec4 f=uVP*vec4(p+vec3(0.,34.,42.),1.);gl_Position.z=f.z/f.w*gl_Position.w;}}`;   // 火焰深度前移：不被树冠全遮
const PUF_FS=COMMON+`in vec2 vU;in vec4 vC;in vec2 vW;in float vE;uniform sampler2D uTex;out vec4 o;void main(){float a=texture(uTex,vU).a*vC.a;if(a<.004)discard;vec3 c=vC.rgb;if(vE<.5)c=night(c*(uAmb+uSunC*.8),vW);o=vec4(c,a);}`;
const RIB_VS=COMMON+`in vec3 aP;in vec4 aU;in vec4 aC;uniform mat4 uVP;out vec4 vU,vC;void main(){vU=aU;vC=aC;gl_Position=uVP*vec4(aP,1.);gl_Position.z-=.0006*gl_Position.w;}`;
const RIB_FS=COMMON+`in vec4 vU,vC;out vec4 o;void main(){float e=1.-abs(vU.y),n=N(vec2(vU.x*.012,vU.y*.05+.3)).g;float a=smoothstep(0.,.45,e-(n-.45)*.55);
 if(vU.z>0.){float d=fract((vU.x-vU.w*uTime)/vU.z);a*=smoothstep(.0,.05,d)*smoothstep(.62,.55,d);}o=vec4(vC.rgb,vC.a*a);}`;
const DEP_VS=`#version 300 es
in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1.);}`;
const DEP_FS=`#version 300 es
precision mediump float;void main(){}`;
const POST_VS=`#version 300 es
in vec2 aQ;out vec2 vU;void main(){vU=aQ+.5;gl_Position=vec4(aQ*2.,0.,1.);}`;
const POST_FS=`#version 300 es
precision highp float;in vec2 vU;uniform sampler2D uCol,uDep,uNoise;uniform vec2 uPx,uNF;uniform float uW,uDark,uTime,uSc;out vec4 o;
float D(vec2 u){float z=texture(uDep,u).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
void main(){vec4 s=texture(uCol,vU);vec3 c=s.rgb;vec2 px=vU/uPx;
 vec4 w=texture(uNoise,px*.0021/uSc);
 // 勾勒：景深断处落墨，笔意粗细不匀
 vec2 e=uPx*uW*(.55+w.r*1.1);float d=D(vU),l=D(vU-vec2(e.x,0)),r=D(vU+vec2(e.x,0)),u=D(vU+vec2(0,e.y)),b=D(vU-vec2(0,e.y));
 float k=max(max(l+r-2.*d,u+b-2.*d),0.);float ln=smoothstep(9.,30.,k)*s.a*(.45+.75*smoothstep(.32,.62,w.g));
 c=mix(c,mix(vec3(.085,.08,.08),vec3(.02,.03,.06),uDark),clamp(ln,0.,1.)*.82);
 // 设色：略提饱和与反差
 float y=dot(c,vec3(.3,.59,.11));c=mix(vec3(y),c,1.04);c=mix(c,c*c*(3.-2.*c),.30);
 // 宣纸
 vec4 f=texture(uNoise,px*.0047/uSc),h=texture(uNoise,px*vec2(.0019,.0068)/uSc+.37);
 c*=.955+.075*f.g+.030*h.b;
 // 画幅四缘渐淡
 vec2 q=abs(vU-.5)*2.;float v=smoothstep(.72,1.12,max(q.x*.98,q.y*.96)+(w.r-.5)*.22);
 c=mix(c,mix(vec3(.915,.885,.80),vec3(.05,.06,.10),uDark),v*.62);
 o=vec4(c,1.);}`;

/* ---------- 立绘：用画布画出贴图 ---------- */
const mkc=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const CW=102,CH=112;
const TEAM=[{r:'#b0402f',d:'#7d261b',l:'#d9765c',p:'#c8402c'},{r:'#46708f',d:'#294a63',l:'#86abc2',p:'#2f6288'}];
function man(c,x,y,s,dx,dz,pose,wp,T,mounted){c.save();c.translate(x,y);c.scale(s,s);c.lineCap='round';c.lineJoin='round';
 const ink='#1c1a18',st=pose===1?1:pose===2?-1:0,back=dz<-.3,side=Math.abs(dx),lean=dx*2.2+(pose===3?dx*3:0);
 const line=(pts,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();};
 const shaft=()=>{if(wp!=='ji'&&wp!=='lance')return;const hx=dx*4+(back?-9:9)*(1-side*.5),thr=pose===3;let ax,ay,bx,by;
  if(thr){const vx=dx*.9||.12,vy=dz*.32-.30;ax=hx-vx*26;ay=-30-vy*26;bx=hx+vx*46;by=-34+vy*46;}else{ax=hx-1;ay=mounted?-18:-1;bx=hx+dx*3+2;by=-96;}
  line([[ax,ay],[bx,by]],3.4,'#efe6d0');line([[ax,ay],[bx,by]],2.2,'#4a3322');const a=Math.atan2(by-ay,bx-ax);c.save();c.translate(bx,by);c.rotate(a);
  c.fillStyle='#e9e6dc';c.strokeStyle=ink;c.lineWidth=1.2;c.beginPath();c.moveTo(-2,-2.6);c.lineTo(14,0);c.lineTo(-2,2.6);c.closePath();c.fill();c.stroke();
  if(wp==='ji'){c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-3,-10,5,-12);c.lineTo(1,-2);c.closePath();c.fill();c.stroke();}
  c.fillStyle=T.p;c.beginPath();c.ellipse(-8,0,4,3,0,0,TAU);c.fill();c.restore();};
 const shield=()=>{if(wp!=='dun')return;const sx=dx*10+(back?-7:side<.5?-3:0),w=11-side*5.5;c.fillStyle=T.r;c.strokeStyle=ink;c.lineWidth=2;c.beginPath();
  c.moveTo(sx-w,-44);c.quadraticCurveTo(sx,-50,sx+w,-44);c.lineTo(sx+w,-15);c.quadraticCurveTo(sx,-7,sx-w,-15);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#e8d6a8';c.lineWidth=1.3;c.beginPath();c.moveTo(sx,-46);c.lineTo(sx,-12);c.moveTo(sx-w+1,-30);c.lineTo(sx+w-1,-30);c.stroke();c.fillStyle='#d8b767';c.beginPath();c.ellipse(sx,-30,3.4*(1-side*.4),3.4,0,0,TAU);c.fill();};
 if(back){shield();shaft();}
 if(!mounted){for(const k of[-1,1]){const f=k*st,lx=k*4*(1-side*.6);line([[lx,-18],[lx+dx*f*8,-9+(f>0?-2:0)],[lx+dx*f*9,-1-(f>0?3:0)*(1-side)]],6.4,'#ded2b4');line([[lx+dx*f*9-1,-1-(f>0?3:0)*(1-side)],[lx+dx*f*9+dx*3+1,-1-(f>0?3:0)*(1-side)]],5,ink);}}
 // 袍
 const w1=10-side*2.6,w2=(mounted?12:14)-side*2;const g=c.createLinearGradient(-w2,0,w2,0);g.addColorStop(0,T.l);g.addColorStop(.35,T.r);g.addColorStop(1,T.d);
 c.fillStyle=g;c.strokeStyle=ink;c.lineWidth=1.7;c.beginPath();c.moveTo(lean-w1,-46);c.quadraticCurveTo(lean,-50,lean+w1,-46);c.quadraticCurveTo(lean+w1+1,-28,w2+st*dx*2,-13);c.quadraticCurveTo(0,-9,-w2+st*dx*2,-13);c.quadraticCurveTo(lean-w1-1,-28,lean-w1,-46);c.closePath();c.fill();c.stroke();
 // 札甲
 c.fillStyle='#3a3632';c.beginPath();c.moveTo(lean-w1+.5,-46);c.quadraticCurveTo(lean,-49,lean+w1-.5,-46);c.lineTo(lean*.7+w1+.6,-26);c.quadraticCurveTo(lean*.7,-23.5,lean*.7-w1-.6,-26);c.closePath();c.fill();
 c.strokeStyle='rgba(222,206,170,.55)';c.lineWidth=.9;c.beginPath();for(let k=0;k<4;k++){c.moveTo(lean-w1+1,-42+k*4.6);c.quadraticCurveTo(lean,-40+k*4.6,lean+w1-1,-42+k*4.6);}c.stroke();
 line([[lean*.6-w1-.5,-25],[lean*.6+w1+.5,-25]],2.6,'#d9bf86');
 // 臂
 const arm=(hx,hy)=>{line([[lean+(hx>lean?w1-2:-w1+2),-43],[(hx+lean)/2+(hx>lean?4:-4)*(1-side),-34],[hx,hy]],6.8,ink);line([[lean+(hx>lean?w1-2:-w1+2),-43],[(hx+lean)/2+(hx>lean?4:-4)*(1-side),-34],[hx,hy]],4.9,T.r);c.fillStyle='#dcb48c';c.beginPath();c.arc(hx,hy,2.6,0,TAU);c.fill();};
 if(wp==='ji'||wp==='lance')arm(dx*4+(back?-9:9)*(1-side*.5),pose===3?-34:-36);
 else if(wp==='dun'){const hx=(back?-1:1)*(10-side*4)+dx*(pose===3?12:4),hy=pose===3?-50:-30;arm(hx,hy);const a=pose===3?-1.1:-1.9;const tx=hx+Math.cos(a)*22*(dx<0?-1:1),ty=hy+Math.sin(a)*22;line([[hx,hy],[tx,ty]],4,ink);line([[hx,hy],[tx,ty]],2.4,'#eceae0');}
 else if(wp==='nu'){const by=pose===3?-40:-35,ex=lean+dx*20,ey=by+dz*3;arm(lean+dx*9+(1-side)*5,by+2);line([[lean-dx*2,by+1],[ex,ey]],4.2,ink);line([[lean-dx*2,by+1],[ex,ey]],2.6,'#7a5330');const px=-dz,py=side*.75;c.strokeStyle=ink;c.lineWidth=2.6;c.beginPath();c.moveTo(ex-px*13-dx*4,ey-py*13);c.quadraticCurveTo(ex+dx*4,ey+(dz>0?4:-3)*(1-side),ex+px*13-dx*4,ey+py*13);c.stroke();
  c.lineWidth=.8;c.beginPath();c.moveTo(ex-px*13-dx*4,ey-py*13);c.lineTo(lean+dx*(pose===3?15:8),by+dz);c.lineTo(ex+px*13-dx*4,ey+py*13);c.stroke();
  if(back||side>.4){c.fillStyle='#6b4a2c';c.strokeStyle=ink;c.lineWidth=1;c.save();c.translate(lean-dx*8+(back?4:0),-38);c.rotate(.35);c.fillRect(-3,-9,6,17);c.strokeRect(-3,-9,6,17);line([[-1.6,-9],[-1.6,-14]],1,'#e9dfc6');line([[1.4,-9],[1.4,-15]],1,'#e9dfc6');c.restore();}}
 // 首
 const hx=lean*1.35,hy=-55;c.fillStyle='#e0b991';c.strokeStyle=ink;c.lineWidth=1.4;c.beginPath();c.ellipse(hx+dx*1.2,hy+1,6.4,7.4,0,0,TAU);c.fill();c.stroke();
 c.fillStyle='#24211e';c.beginPath();if(back)c.ellipse(hx,hy,7.4,8,0,0,TAU);else{c.moveTo(hx-7.6,hy+1.5-dx);c.quadraticCurveTo(hx-7.6,hy-9.6,hx,hy-9.8);c.quadraticCurveTo(hx+7.6,hy-9.6,hx+7.6,hy+1.5+dx);c.quadraticCurveTo(hx+dx*3,hy-3.2,hx-7.6,hy+1.5-dx);if(side>.4)c.ellipse(hx-dx*4.4,hy+1.5,3.6,6,0,0,TAU);}c.fill();
 if(!back){c.fillStyle=ink;if(side<.5){c.fillRect(hx-3.4,hy+1,1.8,1.8);c.fillRect(hx+1.8,hy+1,1.8,1.8);}else c.fillRect(hx+dx*3.6-1,hy+1,1.8,1.8);line([[hx+dx*2.4-1.6,hy+5.4],[hx+dx*2.4+1.6,hy+5.4]],1.2,'#5b3a2c');}
 line([[hx,hy-9],[hx-dx*2,hy-13]],3,'#24211e');line([[hx-dx*2,hy-13],[hx-dx*7-2*(1-side),hy-15],[hx-dx*10-3*(1-side),hy-10]],2.8,T.p);
 if(!back){shaft();shield();}c.restore();}
function horse(c,x,y,dx,dz,pose,T,cap){const a=Math.abs(dx),ink='#1c1a18';c.save();c.translate(x,y);c.lineCap='round';c.lineJoin='round';const g=pose===1?1:pose===2?-1:pose===3?.6:0,coat=cap?'#e7dfcd':T===TEAM[0]?'#5b3e2b':'#4a4743',dk=cap?'#a99e86':'#2b211a';
 const L=(p,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.stroke();};
 const bx=11*a+6,s=dx<0?-1:1;
 const legs=[[-bx+2,1],[-bx+7,-1],[bx-6,-1],[bx-1,1]];for(const[lx,k]of legs){const f=g*k*9*Math.max(a,.25)*s,ly=a<.4?(k>0?0:-2):0;const p=[[lx,-24],[lx+f*.5,-12],[lx+f,-1+ly-(g*k>0?3:0)]];L(p,5.4,ink);L(p,3.6,coat);}
 L([[-s*(bx+2)*a,-32],[-s*(bx+9)*a+ (1-a)*2,-26],[-s*(bx+10)*a+(1-a)*2,-14]],5,ink);
 c.fillStyle=coat;c.strokeStyle=ink;c.lineWidth=1.8;c.beginPath();c.ellipse(0,-29,12+15*a,10.5,0,0,TAU);c.fill();c.stroke();
 c.fillStyle=T.r;c.beginPath();c.ellipse(-dx*2,-33,9+4*a,7.5,0,0,TAU);c.fill();c.strokeStyle='#e2c98c';c.lineWidth=1.1;c.stroke();
 const head=()=>{const nx=dx*(14*a+6),ny=-36,hx=dx*(25*a+4),hy=dz>.3?-47:-56;L([[nx,ny],[(nx+hx)/2,ny-8],[hx,hy]],12,ink);L([[nx,ny],[(nx+hx)/2,ny-8],[hx,hy]],9,coat);
  c.fillStyle=coat;c.strokeStyle=ink;c.lineWidth=1.5;c.save();c.translate(hx+dx*4,hy+(a>.4?2:5));c.rotate(a>.4?dx*.55:0);c.beginPath();c.ellipse(0,0,a>.4?8.6:4.8,a>.4?4.6:9,0,0,TAU);c.fill();c.stroke();c.restore();
  L([[hx-dx*3-1,hy-4],[hx-dx*4-2,hy-10]],2.4,ink);L([[hx-dx*1+2,hy-4],[hx-dx*1+2,hy-10]],2.4,ink);L([[hx-dx*4,hy-5],[(nx+hx)/2-dx*6,ny-12],[nx-dx*7,ny-3]],3.6,dk);};
 if(dz<-.3)head();man(c,-dx*2,-19,.88,dx,dz,pose===3?3:0,'lance',T,true);
 if(dz>=-.3)head();c.restore();}
function cart(c,x,y,T){const ink='#1c1a18';c.save();c.translate(x,y);c.lineCap='round';c.strokeStyle=ink;c.lineWidth=1.8;c.fillStyle='#8f6a3f';c.fillRect(-30,-30,50,13);c.strokeRect(-30,-30,50,13);c.fillStyle='#e2d2a6';for(const[a,b]of[[-22,-34],[-10,-35],[2,-34],[12,-34],[-15,-43],[-3,-44],[7,-43]]){c.beginPath();c.ellipse(a,b,7.5,5.6,.2,0,TAU);c.fill();c.stroke();}
 for(const a of[-18,8]){c.fillStyle='#6b4a2c';c.beginPath();c.arc(a,-10,10,0,TAU);c.fill();c.stroke();c.beginPath();for(let k=0;k<4;k++){const r=k*PI/4;c.moveTo(a+Math.cos(r)*9,-10+Math.sin(r)*9);c.lineTo(a-Math.cos(r)*9,-10-Math.sin(r)*9);}c.lineWidth=1.2;c.stroke();c.lineWidth=1.8;}
 c.beginPath();c.moveTo(20,-22);c.lineTo(36,-24);c.stroke();man(c,38,0,.8,1,0,1,'none',T);c.restore();}
const DIRS=[[0,1],[.72,.7],[1,0],[.72,-.7],[0,-1]],ROW={ji:0,dun:1,nu:2,qi:3};
function soldierAtlas(){const cv=mkc(2048,1024),c=cv.getContext('2d');
 for(let t=0;t<2;t++)for(const ty in ROW)for(let d=0;d<5;d++)for(let p=0;p<4;p++){const x=(d*4+p)*CW+CW/2,y=(t*4+ROW[ty])*CH+CH-6;c.save();c.beginPath();c.rect(x-CW/2+1,y-CH+7,CW-2,CH-2);c.clip();
  if(ty==='qi')horse(c,x,y,DIRS[d][0],DIRS[d][1],p,TEAM[t]);else man(c,x,y,1,DIRS[d][0],DIRS[d][1],p,ty,TEAM[t]);c.restore();}
 for(let t=0;t<2;t++){cart(c,(t)*CW+CW/2-8,8*CH+CH-6,TEAM[t]);for(let d=0;d<5;d++){const x=(4+t*5+d)*CW+CW/2;c.save();c.beginPath();c.rect(x-CW/2+1,8*CH+1,CW-2,CH-2);c.clip();horse(c,x,8*CH+CH-6,DIRS[d][0],DIRS[d][1],0,TEAM[t],1);c.restore();}}
 return cv;}
function treeAtlas(){const w=160,h=200,cv=mkc(w*12,h),c=cv.getContext('2d'),R=rng(4021);c.lineCap='round';c.lineJoin='round';
 const L=(p,lw,col)=>{c.strokeStyle=col;c.lineWidth=lw;c.beginPath();p.forEach((q,i)=>i?c.quadraticCurveTo(q[0],q[1],q[2],q[3]):c.moveTo(q[0],q[1]));c.stroke();};
 for(let v=0;v<8;v++){c.save();c.translate(v*w+w/2,h-8);c.beginPath();c.rect(-w/2+1,-h+9,w-2,h-2);c.clip();
  if(v<3){ // 松：层层平展的针叶
   const b=(R()-.5)*26,ht=150+R()*22;L([[0,0],[b*.9,-ht*.45,b,-ht*.92]],11,'#2a221c');L([[-2,0],[b*.9-2,-ht*.45,b-1,-ht*.9]],4,'#8a6c50');
   for(let k=0;k<6;k++){const q=.34+k*.125,cy=-ht*q,cx=b*Math.min(1,q*1.2)+(k%2?1:-1)*(26-k*3.4)*(.5+R()*.5),rw=36-k*4.2+R()*7;L([[b*q,cy+12],[cx,cy+8,cx,cy+3]],3.6,'#2a221c');
    c.fillStyle='rgba(24,38,34,.90)';c.beginPath();c.ellipse(cx,cy,rw,8.5-k*.4,(R()-.5)*.14,0,TAU);c.fill();
    c.fillStyle='rgba(56,84,74,.85)';c.beginPath();c.ellipse(cx-3,cy-3.4,rw*.84,5,(R()-.5)*.1,0,TAU);c.fill();c.fillStyle='rgba(122,142,118,.45)';c.beginPath();c.ellipse(cx-7,cy-5.2,rw*.5,2.6,0,0,TAU);c.fill();
    c.strokeStyle='rgba(16,24,21,.85)';c.lineWidth=1.3;c.beginPath();for(let j=0;j<rw*1.15;j++){const x=cx+(R()*2-1)*rw,y=cy+(R()-.4)*6,a=-PI/2+(x-cx)/rw*.95+(R()-.5)*.4;c.moveTo(x,y);c.lineTo(x+Math.cos(a)*9,y+Math.sin(a)*9);}c.stroke();}}
  else if(v<6){ // 杂树：点叶
   const ht=112+R()*26;L([[0,0],[4,-ht*.4,(R()-.5)*14,-ht*.72]],9,'#2a221c');for(let k=0;k<5;k++){const s=k%2?1:-1;L([[1,-ht*(.36+k*.07)],[s*14,-ht*(.52+k*.06),s*(20+R()*16),-ht*(.66+k*.06)]],3,'#2a221c');}
   const pal=v===5?[[74,48,38],[136,86,62],[176,134,98]]:[[28,42,38],[70,92,76],[134,146,116]];
   for(let l=0;l<3;l++)for(let k=0;k<[86,80,44][l];k++){const a=R()*TAU,r=Math.sqrt(R()),x=Math.cos(a)*r*48-l*4,y=-ht*.82+Math.sin(a)*r*38-l*7;c.fillStyle='rgba('+pal[l].join()+','+(.55+R()*.4)+')';c.beginPath();c.ellipse(x,y,5+R()*5-l,3.6+R()*3.4-l*.6,R()*PI,0,TAU);c.fill();}}
  else{ // 焦木
   const ht=104+R()*24;L([[0,0],[-6,-ht*.5,4,-ht]],8,'#191614');for(let k=0;k<5;k++){const s=k%2?1:-1,q=.4+k*.12;L([[-2,-ht*q],[s*12,-ht*(q+.1),s*(18+R()*12),-ht*(q+.2)]],3.2-k*.3,'#191614');}}
  c.restore();}
 for(let v=8;v<12;v++){c.save();c.translate(v*w+w/2,h-8);
  if(v===8||v===9){const n=v===8?26:30;for(let k=0;k<n;k++){const x=(R()-.5)*(v===8?70:56),l=v===8?26+R()*34:70+R()*62,b=x*.35+(R()-.5)*24;L([[x,0],[x+b*.3,-l*.6,x+b,-l]],v===8?3.2:2.6,['#3f4c3a','#66745a','#8c9072','#2c3529'][R()*4|0]);if(v===9&&R()<.5){c.strokeStyle='#b8a684';c.lineWidth=7;c.beginPath();c.moveTo(x+b,-l);c.quadraticCurveTo(x+b*1.15,-l-14,x+b*1.5+4,-l-20);c.stroke();}}}
  else if(v===10){for(const[x,y,a,b]of[[-20,0,30,30],[18,0,36,46],[2,4,22,17]]){c.fillStyle='#8f8b7d';c.strokeStyle='#23211e';c.lineWidth=3;c.beginPath();c.moveTo(x-a,y);c.lineTo(x-a*.8,y-b*.6);c.lineTo(x-a*.25,y-b);c.lineTo(x+a*.45,y-b*.86);c.lineTo(x+a,y-b*.3);c.lineTo(x+a*.96,y);c.closePath();c.fill();c.fillStyle='#c6c0ad';c.beginPath();c.moveTo(x-a*.8,y-b*.6);c.lineTo(x-a*.25,y-b);c.lineTo(x+a*.1,y-b*.6);c.lineTo(x-a*.4,y-b*.35);c.closePath();c.fill();c.beginPath();c.moveTo(x-a,y);c.lineTo(x-a*.8,y-b*.6);c.lineTo(x-a*.25,y-b);c.lineTo(x+a*.45,y-b*.86);c.lineTo(x+a,y-b*.3);c.lineTo(x+a*.96,y);c.stroke();c.lineWidth=1.8;c.beginPath();c.moveTo(x+a*.45,y-b*.86);c.lineTo(x+a*.2,y-b*.3);c.moveTo(x+a*.1,y-b*.6);c.lineTo(x+a*.2,y-b*.3);c.lineTo(x-a*.1,y);c.stroke();}}
  else for(let l=0;l<3;l++)for(let k=0;k<36;k++){const a=R()*TAU,r=Math.sqrt(R());c.fillStyle=['rgba(32,42,36,.8)','rgba(78,94,72,.8)','rgba(142,148,112,.6)'][l];c.beginPath();c.ellipse(Math.cos(a)*r*44-l*3,-26+Math.sin(a)*r*22-l*5,6-l,4.4-l*.7,R()*PI,0,TAU);c.fill();}
  c.restore();}
 return cv;}
function fxAtlas(){const cv=mkc(512,128),c=cv.getContext('2d'),R=rng(77);let g=c.createRadialGradient(64,64,2,64,64,62);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,128,128);
 for(let k=0;k<46;k++){const a=R()*TAU,r=Math.sqrt(R())*32,x=192+Math.cos(a)*r*1.15,y=64+Math.sin(a)*r*.8,q=10+R()*17;g=c.createRadialGradient(x,y,1,x,y,q);g.addColorStop(0,'rgba(255,255,255,.30)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x-q,y-q,q*2,q*2);}
 for(let k=0;k<3;k++){c.fillStyle='rgba(255,255,255,'+[.35,.55,1][k]+')';const s=1-k*.24;c.beginPath();c.moveTo(320,118);c.bezierCurveTo(320-46*s,112,320-40*s,64,320-10*s,64-34*s);c.bezierCurveTo(320-6*s,64-20*s,320+6*s,64-24*s,320+8*s,64-50*s);c.bezierCurveTo(320+34*s,58,320+48*s,110,320,118);c.fill();}
 c.fillStyle='#fff';c.beginPath();c.ellipse(448,64,30,26,.3,0,TAU);c.fill();for(let k=0;k<9;k++){const a=R()*TAU;c.beginPath();c.arc(448+Math.cos(a)*42,64+Math.sin(a)*38,2+R()*5,0,TAU);c.fill();}
 return cv;}
function noiseData(){const S=256,out=new Uint8Array(S*S*4),R=rng(911);
 const oct=n=>{const g=new Float32Array(n*n);for(let i=0;i<n*n;i++)g[i]=R();return(x,y)=>{const fx=x/S*n,fy=y/S*n,x0=fx|0,y0=fy|0;let a=fx-x0,b=fy-y0;a=a*a*(3-2*a);b=b*b*(3-2*b);const x1=(x0+1)%n,y1=(y0+1)%n;return mix(mix(g[y0*n+x0],g[y0*n+x1],a),mix(g[y1*n+x0],g[y1*n+x1],a),b);};};
 const f=(ns)=>{const o=ns.map(oct);let w=0;for(let i=0;i<o.length;i++)w+=.5**i;return(x,y)=>{let s=0;for(let i=0;i<o.length;i++)s+=o[i](x,y)*.5**i;return s/w;};};
 const A=f([4,8,16,32]),B=f([32,64,128]),C=oct(128),D=f([6,12,24,48]);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=(y*S+x)*4;out[i]=cl((A(x,y)-.5)*1.5+.5,0,1)*255;out[i+1]=cl((B(x,y)-.5)*1.35+.5,0,1)*255;out[i+2]=(C(x,y)*.5+R()*.5)*255;out[i+3]=cl((D(x,y)-.5)*1.5+.5,0,1)*255;}
 return out;}

/* ==================================================================== */
function create(canvas,env){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)return null;
 const{TS,MW,MH,T}=env,WW=MW*TS,WH=MH*TS;
 const prog=(vs,fs)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
  ['aP','aN','aT','aC','aU','aQ','aA','aB','aD'].forEach((n,i)=>gl.bindAttribLocation(p,ATT[n],n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));
  const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name);}return{p,u};};
 const ATT={aP:0,aN:1,aT:2,aC:2,aU:1,aQ:0,aA:1,aB:2,aD:3};
 const P={ter:prog(TER_VS,TER_FS),wat:prog(WAT_VS,WAT_FS),str:prog(STR_VS,STR_FS),spr:prog(SPR_VS,SPR_FS),puf:prog(PUF_VS,PUF_FS),rib:prog(RIB_VS,RIB_FS),dep:prog(DEP_VS,DEP_FS),post:prog(POST_VS,POST_FS)};
 const tex=(o={})=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const w=o.repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:o.near?gl.NEAREST:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,o.near?gl.NEAREST:gl.LINEAR);return t;};
 const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
 const upload=(cv,o)=>{const t=tex(o);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!(o&&o.pre));gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);if(o&&o.mip)gl.generateMipmap(gl.TEXTURE_2D);
  if(aniso&&o&&o.mip)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);return t;};
 const tNoise=tex({repeat:1,mip:1});gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noiseData());gl.generateMipmap(gl.TEXTURE_2D);
 const tSol=upload(soldierAtlas(),{mip:1,pre:1}),tTree=upload(treeAtlas(),{mip:1,pre:1}),tFx=upload(fxAtlas(),{mip:1});
 const SMN=2048,tShadow=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SMN,SMN,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 const fShadow=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fShadow);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tShadow,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 const LW=150,LH=95,lCv=mkc(LW,LH),lx=lCv.getContext('2d'),tLight=tex();let lightT=-9;
 const tmp=mkc(8,8),tmpx=tmp.getContext('2d');

 /* 缓冲与 VAO */
 const vb=(data,use)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);if(data)gl.bufferData(gl.ARRAY_BUFFER,data,use||gl.STATIC_DRAW);return b;};
 const vao=(attrs,ib)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);for(const[b,loc,n,st,off,div]of attrs){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,st,off);if(div)gl.vertexAttribDivisor(loc,1);}if(ib)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bindVertexArray(null);return v;};
 const qSpr=vb(new Float32Array([-.5,0,.5,0,-.5,1,.5,1])),qCen=vb(new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]));
 const inst=(q,max)=>{const data=new Float32Array(max*12),b=vb(data.byteLength,gl.DYNAMIC_DRAW);return{data,b,n:0,max,v:vao([[q,0,2,0,0],[b,1,4,48,0,1],[b,2,4,48,16,1],[b,3,4,48,32,1]])};};
 const sol=inst(qSpr,6000),tre=inst(qSpr,8000),puf=inst(qCen,2600);
 const push=(B,a,b,c,d,e,f,g,h,i,j,k,l)=>{if(B.n>=B.max)return;const o=B.n++*12,D=B.data;D[o]=a;D[o+1]=b;D[o+2]=c;D[o+3]=d;D[o+4]=e;D[o+5]=f;D[o+6]=g;D[o+7]=h;D[o+8]=i;D[o+9]=j;D[o+10]=k;D[o+11]=l;};
 const flush=B=>{gl.bindBuffer(gl.ARRAY_BUFFER,B.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,B.data,0,B.n*12);};
 const RMAX=60000,rib={data:new Float32Array(RMAX*11),b:null,n:0};rib.b=vb(rib.data.byteLength,gl.DYNAMIC_DRAW);rib.v=vao([[rib.b,0,3,44,0],[rib.b,1,4,44,12],[rib.b,2,4,44,28]]);
 let terB=null,terI=null,terV=null,terN=0,terDepV=null,watV=null,watB=null,strB=null,strV=null,strN=0,strDepV=null,tGround=null,tInfo=null;

 /* ---------- 高度场 ---------- */
 const GS=10,GX=MW*TS/GS,GY=MH*TS/GS;let HF=new Float32Array((GX+1)*(GY+1)),fld=null,NZ=null,map=null,Gm=null;
 const nz=(x,y,f)=>{x=x*f+1000;y=y*f+1000;const x0=Math.floor(x),y0=Math.floor(y);let a=x-x0,b=y-y0;a=a*a*(3-2*a);b=b*b*(3-2*b);const h=(i,j)=>NZ[((j&63)<<6)|(i&63)];return mix(mix(h(x0,y0),h(x0+1,y0),a),mix(h(x0,y0+1),h(x0+1,y0+1),a),b);};
 const fbm=(x,y,f)=>nz(x,y,f)*.56+nz(x+91,y+37,f*2.1)*.28+nz(x+13,y+77,f*4.3)*.16;
 const ridge=(x,y,f)=>{const a=1-Math.abs(nz(x,y,f)*2-1),b=1-Math.abs(nz(x+51,y+19,f*2.2)*2-1),c=1-Math.abs(nz(x+7,y+83,f*4.6)*2-1);return a*a*.6+a*b*.28+c*b*.12;};
 function smp(F,x,y){const fx=x/TS-.5,fy=y/TS-.5,x0=Math.floor(fx),y0=Math.floor(fy),a=fx-x0,b=fy-y0;const w=t=>[(1-t)**3/6,(3*t*t*t-6*t*t+4)/6,(-3*t*t*t+3*t*t+3*t+1)/6,t*t*t/6],wx=w(a),wy=w(b);let s=0;
  for(let j=0;j<4;j++){const yy=cl(y0-1+j,0,MH-1)*MW;for(let i=0;i<4;i++)s+=F[yy+cl(x0-1+i,0,MW-1)]*wx[i]*wy[j];}return s;}
 function height(x,y,o){const hl=smp(fld.hill,x,y),cf=smp(fld.cliff,x,y),rv=smp(fld.river,x,y),fd=smp(fld.ford,x,y),ft=smp(fld.flat,x,y);
  const calm=1-cl(ft*1.5,0,1),cw=ss(.22,.60,cf),rw=ss(.16,.62,rv),dx=x<0?-x:x>WW?x-WW:0,dy=y<0?-y:y>WH?y-WH:0,od=Math.hypot(dx,dy);
  let h=(fbm(x,y,1/190)-.45)*5*calm;h=Math.max(h,-1.6);
  const hs=Math.max(0,hl);h+=(Math.pow(hs,1.12)*25+ridge(x,y,1/92)*17*Math.min(hs,1.9)-4*Math.min(hs,1))*(1-rw);
  h+=cw*(16+ridge(x,y,1/58)*76+nz(x,y,1/17)*12)*(1-rw);
  if(od>0){const north=y<0?1:0,south=y>WH?1:0,amp=south?.10:north?1:.62;const up=ss(60,460,od)*amp*(1-rw)*(1-ss(.0,.3,rv));h+=up*(24+ridge(x,y,1/250)*230+ridge(x,y,1/88)*46);}
  h=mix(h,-15,rw);const fw=ss(.10,.5,fd);h=mix(h,-5.2,fw*rw);
  return{h,hw:cl(hs*.9+(od>0&&y<=WH?ss(60,300,od)*(1-rw):0),0,1),cw,out:od/900};}
 const structH=(i)=>{const t=map[i];let s=0;if(t===T.WALL||Gm.ramp[i])s=WALL_H;const tw=Gm.tower[i];if(tw)s=Math.max(s,Gm.elev[i]===2&&Gm.ramp[i]?WALL_H:0)+ (s?0:4)+tw*TOWER_H;return s;};
 function terH(x,y){const fx=cl(x/GS,0,GX-1e-3),fy=cl(y/GS,0,GY-1e-3),x0=fx|0,y0=fy|0,a=fx-x0,b=fy-y0,w=GX+1,i=y0*w+x0;return mix(mix(HF[i],HF[i+1],a),mix(HF[i+w],HF[i+w+1],a),b);}
 function h(x,y){const t=terH(x,y),i=cl(y/TS|0,0,MH-1)*MW+cl(x/TS|0,0,MW-1),s=structH(i);if(s)return(Gm.tower[i]&&!Gm.ramp[i]?t:0)+s;return map[i]===T.FORD?Math.max(t,WATER-1.5):t;}

 function buildTerrain(){const xs=[],ys=[];const OUT=[900,820,740,660,580,510,440,380,320,265,215,170,130,95,65,40,20];
  for(const o of OUT)xs.push(-o);for(let i=0;i<=GX;i++)xs.push(i*GS);for(let k=OUT.length-1;k>=0;k--)xs.push(WW+OUT[k]);
  for(const o of OUT)ys.push(-o*1.15);for(let i=0;i<=GY;i++)ys.push(i*GS);for(let k=OUT.length-1;k>=0;k--)ys.push(WH+OUT[k]*.8);
  const nx=xs.length,ny=ys.length,hh=new Float32Array(nx*ny),V=new Float32Array(nx*ny*10),off=OUT.length;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const q=height(xs[i],ys[j]),k=j*nx+i,o=k*10;hh[k]=q.h;V[o]=xs[i];V[o+1]=ys[j];V[o+2]=q.h;V[o+7]=q.hw;V[o+8]=q.cw;V[o+9]=q.out;
   const gi=i-off,gj=j-off;if(gi>=0&&gj>=0&&gi<=GX&&gj<=GY)HF[gj*(GX+1)+gi]=q.h;}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,o=k*10,il=Math.max(0,i-1),ir=Math.min(nx-1,i+1),ju=Math.max(0,j-1),jd=Math.min(ny-1,j+1);
   const dx=(hh[j*nx+ir]-hh[j*nx+il])/(xs[ir]-xs[il]),dy=(hh[jd*nx+i]-hh[ju*nx+i])/(ys[jd]-ys[ju]),l=Math.hypot(dx,dy,1);V[o+3]=-dx/l;V[o+4]=-dy/l;V[o+5]=1/l;
   const i2=Math.max(0,i-2),i3=Math.min(nx-1,i+2),j2=Math.max(0,j-2),j3=Math.min(ny-1,j+2);V[o+6]=cl((hh[k]-(hh[j*nx+i2]+hh[j*nx+i3]+hh[j2*nx+i]+hh[j3*nx+i])/4)/9,-1,1);}
  const I=new Uint32Array((nx-1)*(ny-1)*6);let n=0;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;if((i+j)&1){I[n++]=a;I[n++]=c;I[n++]=b;I[n++]=b;I[n++]=c;I[n++]=d;}else{I[n++]=a;I[n++]=c;I[n++]=d;I[n++]=a;I[n++]=d;I[n++]=b;}}
  for(const b of[terB,terI,watB])if(b)gl.deleteBuffer(b);for(const v of[terV,terDepV,watV])if(v)gl.deleteVertexArray(v);
  gl.bindVertexArray(null);terB=vb(V);terI=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,terI);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);terN=n;
  terV=vao([[terB,0,3,40,0],[terB,1,3,40,12],[terB,2,4,40,24]],terI);terDepV=vao([[terB,0,3,40,0]],terI);
  const a=-900,b=-1035,c=WW+900,d=WH+720;watB=vb(new Float32Array([a,b,c,b,a,d,c,d]));watV=vao([[watB,0,2,0,0]]);
  // 水情图：深浅与流向（流向取附近河格的主轴）
  const IW=MW*4,IH=MH*4,inf=new Uint8Array(IW*IH*4),dir=new Float32Array(MW*MH*2);const wet=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH&&(map[y*MW+x]===T.RIVER||map[y*MW+x]===T.FORD);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){let sx=0,sy=0,n=0;const pt=[];for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)if(wet(x+i,y+j)){pt.push([i,j]);sx+=i;sy+=j;n++;}if(!n)continue;sx/=n;sy/=n;let xx=0,yy=0,xy=0;for(const[i,j]of pt){xx+=(i-sx)**2;yy+=(j-sy)**2;xy+=(i-sx)*(j-sy);}let a=.5*Math.atan2(2*xy,xx-yy),cx=Math.cos(a),cy=Math.sin(a);if(cy<-.05||(Math.abs(cy)<=.05&&cx<0)){cx=-cx;cy=-cy;}dir[(y*MW+x)*2]=cx;dir[(y*MW+x)*2+1]=cy;}
  const dA=new Float32Array(MW*MH),dB=new Float32Array(MW*MH);for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){let a=0,b=0;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const X=cl(x+i,0,MW-1),Y=cl(y+j,0,MH-1),w=1/(1+i*i+j*j),k=(Y*MW+X)*2;a+=dir[k]*w;b+=dir[k+1]*w;}const l=Math.hypot(a,b);if(l>1e-4){dA[y*MW+x]=a/l;dB[y*MW+x]=b/l;}}
  for(let y=0;y<IH;y++)for(let x=0;x<IW;x++){const px=(x+.5)*TS/4,py=(y+.5)*TS/4,o=(y*IW+x)*4;inf[o]=cl(terH(px,py)/32+.5,0,1)*255;inf[o+1]=(smp(dA,px,py)*.5+.5)*255;inf[o+2]=(smp(dB,px,py)*.5+.5)*255;inf[o+3]=255;}
  if(tInfo)gl.deleteTexture(tInfo);tInfo=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,IW,IH,0,gl.RGBA,gl.UNSIGNED_BYTE,inf);
  hasWater=map.some(t=>t===T.RIVER||t===T.FORD);}
 let hasWater=false;

 /* ---------- 城垒、箭楼、营帐 ---------- */
 let S=[];
 const quad=(a,b,c,d,col,k)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz_=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz_)||1;nx/=l;ny/=l;nz_/=l;for(const p of[a,b,c,a,c,d])S.push(p[0],p[1],p[2],nx,ny,nz_,col[0],col[1],col[2],k/8);};
 // 外向法线：侧面按逆时针给点（自外看）
 const box=(x0,x1,y0,y1,z0,z1,col,k,top)=>{const t=top||col;quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],t,k);quad([x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],col,k);quad([x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y0,z0],col,k);quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,k);quad([x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[x1,y0,z0],col,k);};
  // 占位：法线方向在着色时取绝对朝向无关，见 normalFix
 const C={brick:[.70,.63,.50],brickT:[.82,.75,.60],pack:[.80,.71,.54],wood:[.47,.33,.21],woodL:[.66,.50,.32],dark:[.16,.13,.11],tile:[.27,.29,.31],red:[.62,.22,.16],stone:[.62,.60,.54],cloth:[.93,.90,.81]};
 function roof(cx,cy,w,d,z0,z1,over){const R=6,N=8,pt=(t,s,k)=>{const f=1-t*.93,a=(w/2+over)*f,b=(d/2+over)*Math.max(f,w<d?0:.02),e=s*2-1,lift=(1-t)**3*Math.abs(e)**3*over*.62;const z=z0+(z1-z0)*Math.pow(t,1.55)+lift;return k===0?[cx+a*e,cy+b,z]:k===1?[cx+a,cy-b*e,z]:k===2?[cx-a*e,cy-b,z]:[cx-a,cy+b*e,z];};
  for(let k=0;k<4;k++)for(let r=0;r<R;r++)for(let n=0;n<N;n++){const a=pt(r/R,n/N,k),b=pt(r/R,(n+1)/N,k),c=pt((r+1)/R,(n+1)/N,k),e=pt((r+1)/R,n/N,k);quad(a,e,c,b,C.tile,2);}
  const l=Math.max(3,w*.07+2);box(cx-l,cx+l,cy-1.6,cy+1.6,z1-3,z1+3,C.dark,0);}
 const crenel=(x0,x1,y,z,alongY)=>{for(let p=x0+1.5;p<x1-4;p+=10){if(alongY)box(y-1.8,y+1.8,p,p+6,z,z+6,C.brick,1,C.brickT);else box(p,p+6,y-1.8,y+1.8,z,z+6,C.brick,1,C.brickT);}};
 function buildStruct(G){S=[];const m=G.map,R=rng(G.M.seed*31+7);const at=(x,y)=>x<0||y<0||x>=MW||y>=MH?-1:m[y*MW+x],wl=(x,y)=>{const t=at(x,y);return t===T.WALL||t===T.GATE;};const ww=TS*.60;
  for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx,t=m[i],x0=tx*TS,y0=ty*TS,cx=x0+TS/2,cy=y0+TS/2;
   if(t===T.WALL){const L=wl(tx-1,ty),Rr=wl(tx+1,ty),U=wl(tx,ty-1),D=wl(tx,ty+1);
    if(U||D||!(L||Rr)){const a=U?y0:cy-ww/2,b=D?y0+TS:cy+ww/2;box(cx-ww/2,cx+ww/2,a,b,-6,WALL_H,C.brick,1,C.brickT);const o=G.ramp[i+1]?-1:G.ramp[i-1]?1:0;crenel(a,b,o>0?cx+ww/2-2:cx-ww/2+2,WALL_H,1);}
    if(L||Rr){const a=L?x0:cx-ww/2,b=Rr?x0+TS:cx+ww/2;box(a,b,cy-ww/2,cy+ww/2,-6,WALL_H+.2,C.brick,1,C.brickT);const o=i+MW<MW*MH&&G.ramp[i+MW]?-1:1;crenel(a,b,cy+o*(ww/2-2),WALL_H,0);}
    if((U||D)&&(L||Rr)&&!(U&&D)&&!(L&&Rr)){const q=ww*.72;box(cx-q,cx+q,cy-q,cy+q,-6,WALL_H+13,C.brick,1,C.brickT);box(cx-q*.72,cx+q*.72,cy-q*.72,cy+q*.72,WALL_H+13,WALL_H+27,C.red,3);roof(cx,cy,q*1.45,q*1.45,WALL_H+26,WALL_H+45,8);}}
   else if(t===T.RUBBLE){for(let k=0;k<15;k++){const px=x0+4+R()*32,py=y0+4+R()*32,s=2.5+R()*5;box(px-s,px+s,py-s*.7,py+s*.7,-3,2+R()*10*(1-Math.abs(px-cx)/26),R()<.3?C.stone:C.brick,1,C.brickT);}}
   if(G.ramp[i]&&t!==T.WALL)box(x0,x0+TS,y0,y0+TS,-6,WALL_H-1.2,C.pack,3,C.brickT);
   const lv=G.tower[i];if(lv){const b=G.ramp[i]?WALL_H:terH(cx,cy)+4,z=b+lv*TOWER_H,r=15;for(const[a,c]of[[-1,-1],[1,-1],[-1,1],[1,1]])box(cx+a*r-1.8,cx+a*r+1.8,cy+c*r-1.8,cy+c*r+1.8,b-8,z,C.wood,3);
    for(let k=0;k<lv;k++){const q=b+k*TOWER_H;box(cx-r,cx+r,cy+r-1,cy+r+.6,q+7,q+10,C.wood,3);box(cx-r-.6,cx-r+1,cy-r,cy+r,q+12,q+15,C.wood,3);box(cx+r-1,cx+r+.6,cy-r,cy+r,q+12,q+15,C.wood,3);}
    box(cx-r-4,cx+r+4,cy-r-4,cy+r+4,z-2.6,z-.3,C.woodL,3);for(const[a,b2,c,d]of[[-r-4,r+4,r+2.6,r+4],[-r-4,-r-2.6,-r-4,r+4],[r+2.6,r+4,-r-4,r+4]])box(cx+a,cx+b2,cy+c,cy+d,z,z+5.5,C.woodL,3);}
   if(t===T.CAMP&&!G.ramp[i]&&!lv&&((tx*7+ty*13+G.M.seed)%9===0)){const w=15+R()*4,d=12+R()*3,hh=21+R()*5,ox=cx+(R()-.5)*10,oy=cy+(R()-.5)*10,z=terH(ox,oy)-1,A=[ox-w,oy+d,z],B=[ox+w,oy+d,z],E=[ox+w,oy-d,z],Fv=[ox-w,oy-d,z],g=[ox-w*.8,oy,z+hh],k=[ox+w*.8,oy,z+hh];const tc=G.own[i]===2?[.80,.86,.90]:[.95,.88,.78];quad(A,g,k,B,tc,0);quad(E,k,g,Fv,tc,0);quad(Fv,g,A,A,C.woodL,0);quad(B,k,E,E,[.62,.52,.40],0);quad([ox-4.5,oy+d+.4,z],[ox,oy+d*.42+.6,z+hh*.60],[ox,oy+d*.42+.6,z+hh*.60],[ox+4.5,oy+d+.4,z],C.dark,0);box(ox-w*.8-1,ox+w*.8+1,oy-1,oy+1,z+hh-1.2,z+hh+1.2,C.wood,3);const fc=G.own[i]===2?[.17,.32,.45]:[.68,.17,.12];box(ox+w*.8,ox+w*.8+1.2,oy-.6,oy+.6,z+hh,z+hh+15,C.dark,0);quad([ox+w*.8+1,oy,z+hh+15],[ox+w*.8+1,oy,z+hh+8],[ox+w*.8+10,oy+1,z+hh+9],[ox+w*.8+10,oy+1,z+hh+13],fc,0);}}
  for(const o of G.gates){const x0=o.tx*TS,y0=o.ty*TS,cx=x0+TS/2,cy=y0+TS/2,hz=at(o.tx-1,o.ty)===T.WALL||at(o.tx+1,o.ty)===T.WALL||at(o.tx-1,o.ty)===T.RUBBLE,w=ww*.62,zt=WALL_H+4,bx=(a,b,z0,z1,col,k,top,q)=>{q=q||w;if(hz)box(x0+a,x0+b,cy-q,cy+q,z0,z1,col,k,top);else box(cx-q,cx+q,y0+a,y0+b,z0,z1,col,k,top);};
   bx(-3,9,-6,zt,C.brick,1,C.brickT);bx(TS-9,TS+3,-6,zt,C.brick,1,C.brickT);
   if(o.hp>0){bx(9,TS-9,zt-9,zt,C.brick,1,C.brickT);bx(9,TS-9,-4,zt-9,C.wood,3,null,3);for(const a of[14,19.2,24.4])bx(a,a+1.6,2,zt-12,C.dark,0,null,3.6);
    const W=hz?TS*1.02:w*1.75,Dd=hz?w*1.75:TS*1.02;box(cx-W/2,cx+W/2,cy-Dd/2,cy+Dd/2,zt,zt+3,C.woodL,3);for(const a of[-1,1])for(const b of[-1,1])box(cx+a*W*.40-1.5,cx+a*W*.40+1.5,cy+b*Dd*.40-1.5,cy+b*Dd*.40+1.5,zt+3,zt+18,C.red,3);
    box(cx-W*.34,cx+W*.34,cy-Dd*.34,cy+Dd*.34,zt+3,zt+17,C.red,3);roof(cx,cy,W,Dd,zt+16,zt+27,9);box(cx-W*.26,cx+W*.26,cy-Dd*.26,cy+Dd*.26,zt+22,zt+32,C.red,3);roof(cx,cy,W*.62,Dd*.62,zt+31,zt+47,8);}
   else for(let k=0;k<9;k++){const a=6+R()*28,b=(R()-.5)*22,px=hz?x0+a:cx+b,py=hz?cy+b:y0+a,s=2+R()*4;box(px-s*1.8,px+s*1.8,py-s*.5,py+s*.5,-2,1+R()*4,R()<.5?C.wood:C.dark,3);}}
  const a=new Float32Array(S);S=[];strN=a.length/10;if(!strB){gl.bindVertexArray(null);strB=vb(a);strV=vao([[strB,0,3,40,0],[strB,1,3,40,12],[strB,2,4,40,24]]);strDepV=vao([[strB,0,3,40,0]]);}else{gl.bindBuffer(gl.ARRAY_BUFFER,strB);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);}
  shadowKey='';}

 /* ---------- 林木 ---------- */
 let trees=[];
 function buildTrees(G){const R=rng(G.M.seed*13+5);trees=[];const m=G.map,add=(x,y,z,s,v,i)=>trees.push([x,y,z,s,v,R()<.5?-1:1,R(),i]);
  for(let ty=0;ty<MH;ty++)for(let tx=0;tx<MW;tx++){const i=ty*MW+tx,t=m[i];if(t===T.FOREST){const n=5+(R()*3|0),pine=nz(tx*40,ty*40,1/170)>.5;for(let k=0;k<n;k++){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,terH(x,y)-1,.78+R()*.42,(R()<.78?pine:!pine)?R()*3|0:3+(R()<.05?2:R()*2|0),i);}}
   else if((t===T.CLIFF&&R()<.75)||(t===T.HILL&&R()<.13)){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,terH(x,y)-2,.44+R()*.24,R()*3|0,-1);}
   else if(t===T.MARSH)for(let k=0;k<3;k++){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,terH(x,y)-1,.34+R()*.18,R()<.6?9:8,-1);}
   if(t===T.PLAIN||t===T.BURNT){const f=fbm(tx*TS,ty*TS,1/260);for(let k=0;k<3;k++)if(R()<(f-.36)*1.5){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,terH(x,y)-1,.17+R()*.13,R()<.86?8:11,-1);}if(R()<.035){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,terH(x,y)-1.5,.16+R()*.2,10,-1);}
    let near=false;for(let j=-1;j<=1&&!near;j++)for(let q=-1;q<=1;q++){const X=tx+q,Y=ty+j;if(X>=0&&Y>=0&&X<MW&&Y<MH&&m[Y*MW+X]===T.RIVER){near=true;break;}}if(near)for(let k=0;k<4;k++)if(R()<.62){const x=(tx+R())*TS,y=(ty+R())*TS;add(x,y,Math.max(WATER,terH(x,y))-1,.30+R()*.22,R()<.7?9:8,-1);}}
   if(t===T.PLAIN&&R()<.012&&!G.units.some(u=>Math.hypot(u.x-tx*TS,u.y-ty*TS)<120))add((tx+.5)*TS,(ty+.5)*TS,terH((tx+.5)*TS,(ty+.5)*TS)-1,.7+R()*.25,3+(R()*3|0),-1);}
  for(let k=0;k<1500;k++){const x=-760+R()*(WW+1520),y=-820+R()*(WH+1150);if(x>-30&&x<WW+30&&y>-30&&y<WH+30)continue;if(smp(fld.river,x,y)>.1||fbm(x,y,1/210)<.47)continue;const q=height(x,y);if(q.h>120)continue;add(x,y,q.h-2,.6+R()*.45,R()<.7?R()*3|0:3+(R()*3|0),-1);}
  trees.sort((a,b)=>a[1]-b[1]);fillTrees(G);}
 let treeKey=-1;
 function fillTrees(G){tre.n=0;for(const t of trees){let v=t[4];if(t[7]>=0&&G.map[t[7]]!==T.FOREST){if(t[6]<.45)continue;v=6+(t[6]>.72?1:0);}push(tre,t[0],t[1],t[2],t[3],v,0,t[5],1,0,0,t[6],0);}flush(tre);treeKey=G.burntL.length;}

 /* ---------- 相机 ---------- */
 const cam={W:800,H:600,x:0,y:0,z:1,f:1,D:1,sn:1,cs:0,ey:0,eh:0,near:1,far:2,vp:new Float32Array(16)};
 function camera(W,H,fx,fy,z){const t=ss(.42,1.9,z),el=mix(51,35,t)*PI/180,c=cam;c.W=W;c.H=H;c.x=fx;c.y=fy;c.z=z;c.sn=Math.sin(el);c.cs=Math.cos(el);c.f=(Math.max(H,420)/2)/Math.tan(FOV/2);c.D=c.f/z;c.ey=fy+c.D*c.cs;c.eh=c.D*c.sn;c.near=c.D*.35;c.far=c.D*2.2+900;
  const a=2*c.f/W,b=2*c.f/H,A=(c.far+c.near)/(c.far-c.near),B=-2*c.far*c.near/(c.far-c.near),s=c.sn,k=c.cs,v=c.vp;
  // 前向 (0,-k,-s)，上向 (0,-s,k)
  const wy=-k,wz=-s,w0=k*c.ey+s*c.eh;v.fill(0);v[0]=a;v[12]=-a*fx;v[5]=-b*s;v[9]=b*k;v[13]=b*(s*c.ey-k*c.eh);v[6]=A*wy;v[10]=A*wz;v[14]=A*w0+B;v[7]=wy;v[11]=wz;v[15]=w0;}
 function project(x,y,z){const c=cam,dy=y-c.ey,dz=z-c.eh,w=-c.cs*dy-c.sn*dz,s=c.f/w;return{x:c.W/2+(x-c.x)*s,y:c.H/2-(-c.sn*dy+c.cs*dz)*s,s};}
 function unproject(sx,sy){const c=cam,a=(sx-c.W/2)/c.f,b=-(sy-c.H/2)/c.f,dx=a,dy=-c.cs-b*c.sn,dz=-c.sn+b*c.cs;const at=t=>[c.x+dx*t,c.ey+dy*t,c.eh+dz*t];
  if(dz>-1e-3)return{x:cl(c.x,0,WW-1),y:0};let t0=(170-c.eh)/dz,t1=(-16-c.eh)/dz,n=70,pt=t0,hit=t1;
  for(let i=1;i<=n;i++){const t=mix(t0,t1,i/n),p=at(t);if(p[0]>=0&&p[0]<WW&&p[1]>=0&&p[1]<WH&&p[2]<=h(p[0],p[1])){let lo=pt,hi=t;for(let k=0;k<9;k++){const m=(lo+hi)/2,q=at(m);if(q[2]<=h(cl(q[0],0,WW-1),cl(q[1],0,WH-1)))hi=m;else lo=m;}hit=hi;break;}pt=t;if(i===n)hit=-c.eh/dz;}
  const p=at(hit);return{x:cl(p[0],0,WW-1),y:cl(p[1],0,WH-1)};}

 // 与海拔 0 的平面求交：平移、缩放时锚定手指，不受山势起伏干扰
 function plane(sx,sy){const c=cam,a=(sx-c.W/2)/c.f,b=-(sy-c.H/2)/c.f,t=-c.eh/Math.min(-.12,-c.sn+b*c.cs);return{x:c.x+a*t,y:c.ey+(-c.cs-b*c.sn)*t};}

 /* ---------- 缎带：贴地的圈、路线、射程 ---------- */
 const rv=(x,y,z,u,v,d,s,c)=>{if(rib.n>=RMAX)return;const o=rib.n++*11,D=rib.data;D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=u;D[o+4]=v;D[o+5]=d;D[o+6]=s;D[o+7]=c[0];D[o+8]=c[1];D[o+9]=c[2];D[o+10]=c[3];};
 function ribbon(pts,w,col,dash,sp){let L=0;const n=pts.length;const nor=i=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;return[-dy/l*w,dx/l*w];};let pn=nor(0);
  const hz=(x,y)=>h(cl(x,0,WW-1),cl(y,0,WH-1))+1.6;
  for(let i=1;i<n;i++){const a=pts[i-1],b=pts[i],q=nor(i),l=Math.hypot(b[0]-a[0],b[1]-a[1]),L2=L+l;const p=[[a[0]-pn[0],a[1]-pn[1],L,-1],[a[0]+pn[0],a[1]+pn[1],L,1],[b[0]-q[0],b[1]-q[1],L2,-1],[b[0]+q[0],b[1]+q[1],L2,1]];for(const k of[0,1,2,2,1,3]){const v=p[k];rv(v[0],v[1],hz(v[0],v[1]),v[2],v[3],dash||0,sp||0,col);}L=L2;pn=q;}}
 const circle=(x,y,r,n)=>{const p=[];for(let i=0;i<=n;i++){const a=i/n*TAU;p.push([x+Math.cos(a)*r,y+Math.sin(a)*r]);}return p;};

 /* ---------- 载入一局 ---------- */
 let shadowKey='',strKey='',dirty=[],parts=[],lastNow=0;
 function load(G){Gm=G;map=G.map;const R=rng(G.M.seed*101+17);NZ=new Float32Array(4096);for(let i=0;i<4096;i++)NZ[i]=R();const F=()=>new Float32Array(MW*MH);fld={hill:F(),cliff:F(),river:F(),ford:F(),flat:F()};
  for(let i=0;i<MW*MH;i++){const t=map[i];if(t===T.HILL)fld.hill[i]=G.elev[i]*1.12;if(t===T.CLIFF)fld.cliff[i]=1;if(t===T.RIVER||t===T.FORD)fld.river[i]=1;if(t===T.FORD)fld.ford[i]=1.4;if(t===T.WALL||t===T.CAMP||t===T.GATE||t===T.RUBBLE||t===T.ROAD)fld.flat[i]=1;}
  buildTerrain();if(tGround)gl.deleteTexture(tGround);tGround=upload(G.ground,{mip:1});buildStruct(G);strKey=sKey(G);buildTrees(G);dirty=[];parts=[];lightT=-9;clouds=[];
  const Q=rng(G.M.seed+3);for(let k=0;k<54;k++){const e=Q();let x,y;if(e<.62){x=-300+Q()*(WW+600);y=-90-Q()*430;}else{x=Q()<.5?-100-Q()*420:WW+100+Q()*420;y=Q()*WH;}clouds.push([x,y,24+Q()*70,170+Q()*210,Q()*TAU,.20+Q()*.26,3+Q()*5]);}
  for(let i=0;i<MW*MH;i++)if(map[i]===T.CLIFF&&Q()<.16)clouds.push([(i%MW+.5)*TS,((i/MW|0)+.2)*TS,34+Q()*22,58+Q()*50,Q()*TAU,.16+Q()*.12,1.2]);}
 let clouds=[];
 const sKey=G=>{let k=0;for(let i=0;i<MW*MH;i++)if(G.tower[i])k=(k*31+i*4+G.tower[i])|0;return k+'|'+G.breachL.length+'|'+G.gates.map(g=>g.hp>0?1:0).join('');};
 const touch=(x,y,r)=>{if(dirty.length<40)dirty.push([x,y,r]);};
 function patchGround(G){if(!dirty.length||!G.ground)return;gl.bindTexture(gl.TEXTURE_2D,tGround);for(const[x,y,r]of dirty.splice(0,6)){const x0=cl(Math.floor(x-r),0,WW-2),y0=cl(Math.floor(y-r),0,WH-2),w=Math.min(WW-x0,Math.ceil(r*2)),hh=Math.min(WH-y0,Math.ceil(r*2));tmp.width=w;tmp.height=hh;tmpx.drawImage(G.ground,x0,y0,w,hh,0,0,w,hh);gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,gl.RGBA,gl.UNSIGNED_BYTE,tmp);}gl.generateMipmap(gl.TEXTURE_2D);}

 /* ---------- 画面缓冲（多重采样） ---------- */
 let fb=null,rw=0,rh=0,scale=1,msaa=4,slow=0,acc=0,nf=0;
 function buffers(w,h_){if(fb&&rw===w&&rh===h_&&fb.ms===msaa)return;if(fb){for(const t of[fb.tc,fb.td])gl.deleteTexture(t);for(const f of[fb.f,fb.m])if(f)gl.deleteFramebuffer(f);for(const r of[fb.rc,fb.rd])if(r)gl.deleteRenderbuffer(r);}
  rw=w;rh=h_;const q={ms:msaa};q.tc=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h_,0,gl.RGBA,gl.UNSIGNED_BYTE,null);q.td=tex({near:1});gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH24_STENCIL8,w,h_,0,gl.DEPTH_STENCIL,gl.UNSIGNED_INT_24_8,null);
  q.f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,q.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,q.tc,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,q.td,0);
  if(msaa){const n=Math.min(msaa,gl.getParameter(gl.MAX_SAMPLES));q.rc=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,q.rc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA8,w,h_);q.rd=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,q.rd);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH24_STENCIL8,w,h_);
   q.m=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,q.m);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,q.rc);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,q.rd);}
  fb=q;}

 /* ---------- 日影 ---------- */
 const SM=new Float32Array(16);
 function sunMat(s){let rx=-s[1],ry=s[0],l=Math.hypot(rx,ry)||1;rx/=l;ry/=l;const ux=-s[2]*ry,uy=s[2]*rx,uz=s[0]*ry-s[1]*rx;let a=1e9,b=-1e9,c=1e9,d=-1e9,e=1e9,f=-1e9;for(const x of[-60,WW+60])for(const y of[-60,WH+60])for(const z of[-16,130]){const p=x*rx+y*ry,q=x*ux+y*uy+z*uz,r=-(x*s[0]+y*s[1]+z*s[2]);a=Math.min(a,p);b=Math.max(b,p);c=Math.min(c,q);d=Math.max(d,q);e=Math.min(e,r);f=Math.max(f,r);}
  const A=2/(b-a),B=2/(d-c),Cz=2/(f-e),M=SM;M.fill(0);M[0]=rx*A;M[4]=ry*A;M[12]=-(a+b)/(b-a);M[1]=ux*B;M[5]=uy*B;M[9]=uz*B;M[13]=-(c+d)/(d-c);M[2]=-s[0]*Cz;M[6]=-s[1]*Cz;M[10]=-s[2]*Cz;M[14]=-(e+f)/(f-e);M[15]=1;}
 function drawShadow(){gl.bindFramebuffer(gl.FRAMEBUFFER,fShadow);gl.viewport(0,0,SMN,SMN);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(P.dep.p);gl.uniformMatrix4fv(P.dep.u.uVP,false,SM);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);
  gl.bindVertexArray(terDepV);gl.drawElements(gl.TRIANGLES,terN,gl.UNSIGNED_INT,0);if(strN){gl.bindVertexArray(strDepV);gl.drawArrays(gl.TRIANGLES,0,strN);}gl.disable(gl.POLYGON_OFFSET_FILL);}

 function light(G,now){if(now-lightT<.12&&now>=lightT)return;lightT=now;const dk=env.dark();lx.globalCompositeOperation='source-over';lx.fillStyle='#000';lx.fillRect(0,0,LW,LH);if(dk>.02){lx.globalCompositeOperation='lighter';const s=LW/WW;const sp=(x,y,r,a,col)=>{const g=lx.createRadialGradient(x*s,y*s,r*s*.12,x*s,y*s,r*s);g.addColorStop(0,'rgba('+col+','+a+')');g.addColorStop(1,'rgba('+col+',0)');lx.fillStyle=g;lx.fillRect((x-r)*s,(y-r)*s,2*r*s,2*r*s);};
   for(const u of G.units)if(u.side===env.me()){sp(u.x,u.y,env.visionOf(u),.92,'0,0,255');sp(u.x,u.y,95,.62+.06*Math.sin(now*9+u.id),'255,0,90');}
   for(const g of G.gates)if(g.hp>0)sp(g.x,g.y,110,.5,'255,0,90');for(const[i]of G.fires)sp((i%MW+.5)*TS,((i/MW|0)+.5)*TS,190,.75+.2*Math.sin(now*11+i),'255,0,255');}
  gl.bindTexture(gl.TEXTURE_2D,tLight);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lCv);}

 /* ---------- 兵马 ---------- */
 const uh=u=>h(u.x,u.y);
 function army(G,now){sol.n=0;const L=[];
  for(const u of G.units){const ty=u.type,al=u.visA*(u.state==='rout'?.62:u.hidden?.6:1);if(al<=.02)continue;const cart_=ty==='liang',cav=ty==='qi',k=cart_?3:cl(Math.round(u.n/(cav?150:105)),4,60),r=u.r,cs=Math.cos(u.face),sn=Math.sin(u.face);
   const lay=env.layout(cart_?'fang':u.fm,k,1);let mx=1;for(const p of lay)mx=Math.max(mx,Math.hypot(p[0],p[1]));const sp=cart_?17:Math.min(cav?12.5:9.6,Math.max(cav?9:6.8,r*1.08/mx));
   const mv=u.path.length>0||u.state==='rout',atk=!mv&&(!!u.contact||u.melee||G.t-u.lastAtk<.7),fc=u.state==='rout'?u.face:u.face,c2=Math.cos(fc),s2=Math.sin(fc);
   let d=Math.round(Math.acos(cl(s2,-1,1))/(PI/4));const flip=c2<-.02?-1:1,tm=u.side===1?0:1,row=ROW[ty]===undefined?0:ROW[ty],ct=now-(u.cheerAt===undefined?-9:u.cheerAt),at=now-(u.ackAt===undefined?-9:u.ackAt),spd=cav?10:7.5,hit=u.hitT>0?1:0;
   for(let i=0;i<k;i++){const j=((u.id*37+i*17)%23)/23-.5,j2=((u.id*13+i*29)%19)/19-.5;let fx=lay[i][0]*sp+j*2,fy=lay[i][1]*sp+j2*2;if(atk&&!env.UT[u.kind].range)fx+=Math.max(0,Math.sin(now*5+i*2.3))*3;
    const x=u.x+fx*cs-fy*sn,y=u.y+fx*sn+fy*cs;let hop=0;if(ct>0&&ct<1.6){const ph=ct-Math.hypot(fx,fy)*.013;if(ph>0&&ph<.44)hop=Math.sin(ph/.44*PI)*7;}if(at>0&&at<.3)hop+=Math.sin(at/.3*PI)*3;if(mv)hop+=Math.abs(Math.sin(now*spd+i*2.1))*(cav?2:1);
    let pose=0;if(hop>3&&!mv)pose=3;else if(mv)pose=Math.sin(now*spd+i*2.1)>0?1:2;else if(atk)pose=Math.sin(now*(env.UT[u.kind].range?2.6:6)+i*1.9)>.15?3:0;
    const cx=cl(x,1,WW-2),cy=cl(y,1,WH-2);
    if(cart_)L.push([y,x,y,h(cx,cy)+hop,.98,tm,8,flip,al,tm?0:1,hit,.5+j]);else L.push([y,x,y,h(cx,cy)+hop,(cav?1.12:.90)*(1+j*.07),d*4+pose,tm*4+row,flip,al,tm?0:1,hit,.5+j]);}
   if(u.general){const x=u.x+cs*(r*.25),y=u.y+sn*(r*.25);L.push([y+1,x,y,uh(u)+(mv?Math.abs(Math.sin(now*8))*1.5:0),1.42,4+tm*5+d,8,flip,al,tm?0:1,hit,.6]);}}
  L.sort((a,b)=>a[0]-b[0]);for(const a of L)push(sol,a[1],a[2],a[3],a[4],a[5],a[6],a[7],a[8],a[9],a[10],a[11],0);flush(sol);}

 /* ---------- 烟尘火 ---------- */
 function smoke(G,now){const dt=cl(now-lastNow,0,.05);lastNow=now;const R=Math.random,wx=Math.cos(G.wind)*(8+G.windStr*9),wy=Math.sin(G.wind)*(8+G.windStr*9),run=!G.paused;puf.n=0;
  if(run){for(const[i]of G.fires){const x=(i%MW+R())*TS,y=((i/MW|0)+R())*TS;if(R()<dt*13)parts.push({k:0,x,y:y+6,z:terH(x,y)+6+R()*(map[i]===T.FOREST?40:8),vx:wx*.25,vy:wy*.25,vz:24+R()*22,l:.55+R()*.35,L:.85,s:24+R()*20,r:0});if(R()<dt*3.4)parts.push({k:1,x,y,z:terH(x,y)+26,vx:wx,vy:wy,vz:20+R()*14,l:2.8,L:2.8,s:24+R()*18,r:R()*6});}
   if(G.weather!=='rain')for(const u of G.units)if(u.path.length&&u.visA>.4&&R()<dt*(u.type==='qi'?8:2.2)*(u.march?1.8:1)){const a=R()*TAU,x=u.x-Math.cos(u.face)*u.r*.7+Math.cos(a)*u.r*.5,y=u.y-Math.sin(u.face)*u.r*.7+Math.sin(a)*u.r*.4;parts.push({k:2,x,y,z:h(cl(x,1,WW-2),cl(y,1,WH-2))+3,vx:wx*.3,vy:wy*.3,vz:5,l:1.3,L:1.3,s:12+R()*9,r:R()*6});}
   for(const p of parts){p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;}parts=parts.filter(p=>p.l>0);if(parts.length>1500)parts.splice(0,parts.length-1500);}
  for(const c of clouds){const x=((c[0]+now*c[6]+900)%(WW+1800)+WW+1800)%(WW+1800)-900;const cliffC=c[6]<2;push(puf,cliffC?c[0]+Math.sin(now*.12+c[4])*16:x,c[1],c[2],c[3],1,2.1,Math.sin(c[4])*.1,0,.955,.93,.86,c[5]);}
  for(const p of parts){const t=p.l/p.L;if(p.k===0)push(puf,p.x,p.y,p.z,p.s*(.55+.6*t),2,.75,Math.sin(now*7+p.s)*.16,1,.93,.30+.34*t,.12,.85*Math.min(1,t*2));else if(p.k===1)push(puf,p.x,p.y,p.z,p.s*(2.1-t*1.2),1,1,p.r,0,.17,.165,.17,.40*t);else push(puf,p.x,p.y,p.z,p.s*(1.9-t),1,1.2,p.r,0,.74,.65,.50,.26*t);}
  for(const p of G.parts)push(puf,p.x,p.y,h(cl(p.x,1,WW-2),cl(p.y,1,WH-2))+7,p.r*2.5,3,1,p.x,0,.10,.09,.09,Math.min(1,p.l*2.2)*.75);
  flush(puf);}

 /* ---------- 贴地标记 ---------- */
 const RED=[.75,.15,.10],BLK=[.10,.09,.08],BLU=[.18,.33,.45],OCH=[.62,.44,.22];
 function marks(G,now){rib.n=0;
  for(const p of G.points){const c=p.side===1?RED:BLU;ribbon(circle(p.x,p.y,30,30),2,[...c,.5]);if(p.prog>0){const q=circle(p.x,p.y,37,40);ribbon(q.slice(0,Math.max(2,Math.round(41*p.prog))),3.6,[...(p.side===1?BLU:RED),.95]);}}
  for(const u of G.sel){ribbon(circle(u.x,u.y,u.r*1.16+7,44),2.5,[...RED,.95],15,11);const R=env.UT[u.kind].range?env.rangeOf(u):u.gear==='cata'?env.bombR(u):0;if(R)ribbon(circle(u.x,u.y,R,90),1.6,[...RED,.5],13,0);
   if(u.path.length){const pts=[[u.x,u.y]];let a=pts[0];for(const p of u.path){const l=Math.hypot(p.x-a[0],p.y-a[1]),n=Math.max(1,Math.ceil(l/16));for(let k=1;k<=n;k++)pts.push([mix(a[0],p.x,k/n),mix(a[1],p.y,k/n)]);a=[p.x,p.y];}ribbon(pts,1.9,[...BLK,.62],13,18);const e=u.path[u.path.length-1];ribbon(circle(e.x,e.y,8,14),1.8,[...RED,.8]);}}
  for(const u of G.units){const q=u.build||u.make;if(q&&u.visA>.2){const c=circle(u.x,u.y,u.r+13,44);ribbon(c.slice(0,Math.max(2,Math.round(45*q.t))),3.2,[...OCH,.95]);}}
  for(const r of G.rings){const c=r.c===env.INK?BLK:RED;ribbon(circle(r.x,r.y,6+r.t*52,36),3.2*(1-r.t/.6)+.6,[...c,1-r.t/.6]);}
  if(rib.n){gl.bindBuffer(gl.ARRAY_BUFFER,rib.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,rib.data,0,rib.n*11);}}

 /* ---------- 每帧 ---------- */
 let mist=0,rain=0;
 function draw(G,now,dpr){if(gl.isContextLost())return;Gm=G;map=G.map;const t0=performance.now(),dt=cl(now-lastNow,0,.1);
  const mxp=env.touch()?1.7e6:2.6e6,ps=Math.min(1,Math.sqrt(mxp/(cam.W*cam.H*dpr*dpr)))*scale,w=Math.max(2,Math.round(cam.W*dpr*ps)),hh=Math.max(2,Math.round(cam.H*dpr*ps));if(canvas.width!==w||canvas.height!==hh){canvas.width=w;canvas.height=hh;}
  const k=sKey(G);if(k!==strKey){strKey=k;buildStruct(G);}if(treeKey!==G.burntL.length)fillTrees(G);patchGround(G);
  const hr=env.hour(),dk=env.dark(),day=cl((hr-2.6)/6.8,0,1),az=mix(.98,-.98,day),up=.52+.62*Math.sin(day*PI);let s=dk>.6?[-.45,-.28,.85]:[az,-.34,up];const sl=Math.hypot(...s);s=s.map(v=>v/sl);
  const warm=1-Math.sin(day*PI);mist+=((G.weather==='fog'?1:0)-mist)*Math.min(1,dt*.9);rain+=((G.weather==='rain'?1:0)-rain)*Math.min(1,dt*.9);const dull=Math.max(mist*.8,rain*.75);
  const amb=[mix(.625,.60,warm)+dull*.17,mix(.65,.61,warm)+dull*.17,mix(.70,.67,warm)+dull*.15],sc=[mix(.42,.53,warm)*(1-dull*.62),mix(.395,.41,warm)*(1-dull*.62),mix(.345,.25,warm)*(1-dull*.6)];
  const sk=s.map(v=>v.toFixed(2)).join();if(sk!==shadowKey){shadowKey=sk;const q=s.map(v=>+v.toFixed(2));sunMat(q);drawShadow();}
  light(G,now);marks(G,now);army(G,now);smoke(G,now);
  buffers(w,hh);gl.bindFramebuffer(gl.FRAMEBUFFER,fb.m||fb.f);gl.viewport(0,0,w,hh);const pap=[.925,.90,.82],nm=mix(1,.2,dk);gl.clearColor(pap[0]*nm,pap[1]*nm,pap[2]*mix(1,.3,dk),0);gl.colorMask(true,true,true,true);gl.depthMask(true);gl.stencilMask(255);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  const bind=(u,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);};bind(0,tNoise);bind(1,tLight);bind(2,tShadow);
  const upv=[0,-.34*cam.sn/.7,.94];{const l=Math.hypot(...upv);upv[1]/=l;upv[2]/=l;}
  const use=(p)=>{const u=p.u;gl.useProgram(p.p);const f=(n,v)=>{if(u[n]!==undefined)gl.uniform1f(u[n],v);},i=(n,v)=>{if(u[n]!==undefined)gl.uniform1i(u[n],v);},v3=(n,v)=>{if(u[n]!==undefined)gl.uniform3f(u[n],v[0],v[1],v[2]);};
   if(u.uVP!==undefined)gl.uniformMatrix4fv(u.uVP,false,cam.vp);if(u.uSM!==undefined)gl.uniformMatrix4fv(u.uSM,false,SM);i('uNoise',0);i('uLight',1);i('uShadow',2);i('uGround',3);i('uInfo',3);i('uTex',3);v3('uSun',s);v3('uSunC',sc);v3('uAmb',amb);v3('uPaper',pap);v3('uUp',upv);if(u.uMap!==undefined)gl.uniform2f(u.uMap,WW,WH);f('uTime',now%3600);f('uDark',dk);f('uMist',mist);f('uRain',rain);return{f,u};};
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  use(P.ter);bind(3,tGround);gl.bindVertexArray(terV);gl.drawElements(gl.TRIANGLES,terN,gl.UNSIGNED_INT,0);
  if(strN){use(P.str);gl.bindVertexArray(strV);gl.drawArrays(gl.TRIANGLES,0,strN);}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.colorMask(true,true,true,false);
  if(hasWater){use(P.wat);bind(3,tInfo);gl.depthMask(false);gl.bindVertexArray(watV);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
  // 投影（模板防叠加）
  const spr=(B,tx,mode,cell,sz,wind,cut)=>{const q=use(P.spr);bind(3,tx);gl.uniform4f(q.u.uCell,cell[0],cell[1],cell[2],0);gl.uniform2f(q.u.uSz,sz[0],sz[1]);q.f('uMode',mode);q.f('uWind',wind);q.f('uCut',cut);gl.bindVertexArray(B.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,B.n);};
  const cS=[CW/2048,CH/1024,6/CH],zS=[23.5,25.8],cT=[1/12,1,8/200],zT=[52,65],wd=.5*G.windStr;
  gl.depthMask(false);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);spr(tre,tTree,1,cT,zT,wd,.4);spr(sol,tSol,1,cS,zS,0,.4);gl.disable(gl.STENCIL_TEST);
  if(rib.n){use(P.rib);gl.bindVertexArray(rib.v);gl.drawArrays(gl.TRIANGLES,0,rib.n);}
  gl.depthMask(true);if(msaa)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);spr(tre,tTree,0,cT,zT,wd,.30);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  gl.clear(gl.STENCIL_BUFFER_BIT);gl.enable(gl.STENCIL_TEST);gl.depthMask(false);gl.depthFunc(gl.GREATER);spr(sol,tSol,2,cS,zS,0,.45);gl.depthFunc(gl.LEQUAL);gl.disable(gl.STENCIL_TEST);
  gl.depthMask(true);spr(sol,tSol,0,cS,zS,0,.30);
  gl.depthMask(false);use(P.puf);bind(3,tFx);gl.bindVertexArray(puf.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,puf.n);
  gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.depthMask(true);
  if(fb.m){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb.m);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb.f);gl.blitFramebuffer(0,0,w,hh,0,0,w,hh,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.blitFramebuffer(0,0,w,hh,0,0,w,hh,gl.DEPTH_BUFFER_BIT,gl.NEAREST);}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,hh);gl.disable(gl.DEPTH_TEST);gl.useProgram(P.post.p);const pu=P.post.u;bind(0,fb.tc);bind(1,fb.td);bind(2,tNoise);gl.uniform1i(pu.uCol,0);gl.uniform1i(pu.uDep,1);gl.uniform1i(pu.uNoise,2);gl.uniform2f(pu.uPx,1/w,1/hh);gl.uniform2f(pu.uNF,cam.near,cam.far);const res=w/cam.W;gl.uniform1f(pu.uW,cl(.95*res*Math.sqrt(cam.z),.8,2.6));gl.uniform1f(pu.uSc,res);gl.uniform1f(pu.uDark,dk);if(pu.uTime!==undefined)gl.uniform1f(pu.uTime,now);
  if(!qPost)qPost=vao([[qCen,0,2,0,0]]);gl.bindVertexArray(qPost);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindVertexArray(null);gl.activeTexture(gl.TEXTURE0);}
 let qPost=null;
 /* 自动降档：连续掉帧时先关多重采样，再降分辨率 */
 function pace(ms){if(ms>500)return;acc+=ms;nf++;if(nf<45)return;const a=acc/nf;acc=0;nf=0;if(a>36){if(++slow>=2){slow=0;if(msaa)msaa=0;else if(scale>.55)scale=Math.max(.5,scale*.8);}}else slow=0;}
 return{load,camera,project,unproject,plane,h,draw,touch,pace,cam,gl,get level(){return{msaa,scale};},lost:()=>gl.isContextLost()};
}
return{create};
})();
