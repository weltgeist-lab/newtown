/* ============================================================
   engine.js — WebGL2 描画エンジン
   頂点形式 32byte: pos f32x3 / normal i8x4 / color u8x4 / uv f32x2 / (layer,flags,gloss,sway) u8x4
   ============================================================ */
const FL={IN:1,EMI:2,NIGHT:4,LEAF:8,ROOM:16,SIGN:32,WET:64,INST:128};
let gl;
const GFX={q:1,scale:1,shadow:2048,reflect:true,maxDist:900,errs:[],gr:52,gd:1,ss:22,ms:4,lv:3};
/* 画質の段階: 0 最軽量 1 軽い 2 標準 3 きれい */
const GLV=[{dpr:.8,q:.6,ms:0,ao:0,reflect:false,gr:15,gd:.32,ss:6,maxDist:300},{dpr:1.05,q:.6,ms:2,ao:0,reflect:false,gr:24,gd:.48,ss:9,maxDist:440},{dpr:1.45,q:.8,ms:2,ao:1,reflect:true,gr:34,gd:.62,ss:13,maxDist:680},{dpr:2,q:1,ms:4,ao:1,reflect:true,gr:52,gd:1,ss:22,maxDist:900}];
const setLv=n=>{n=clamp(n,0,3);const l=GLV[n];Object.assign(GFX,l,{lv:n});E.aoOn=l.ao};

const COMMON=`
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
uniform vec3 uSun,uSunC,uAmbS,uAmbG,uZen,uHor,uCam;uniform float uNight,uTime,uFog,uCloud,uHz;uniform vec4 uAq,uAp,uAf,uLo,uLp,uLg,uLn,uWs,uWd,uWc;
uniform mat4 uSM;uniform vec4 uLamp[8];uniform vec3 uLampC;
uniform sampler2DShadow uSh;uniform sampler2DArray uMat;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform vec4 uWx;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.2));
 float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,700.)*3.+pow(s,24.)*.16+pow(s,4.)*.07);return c;}
vec3 fogc(vec3 d){float s=max(dot(d,uSun),0.);return uHor+uSunC*(pow(s,6.)*.15+pow(s,24.)*.12+uHz*(pow(s,2.)*.07+pow(s,5.)*.20));}
float cshade(vec2 p){if(uHz<.02)return 1.;vec2 q=(p-uSun.xz/max(uSun.y,.12)*60.)*.0062+uTime*vec2(.0022,.0009);float n=vn(q)*.62+vn(q*2.1+7.)*.28+vn(q*4.7+3.)*.10;return mix(1.,.16+.84*smoothstep(.36,.50,n),min(uHz*1.1,1.)*uCloud);}
float shadow(vec3 p,vec3 n,float ind){vec4 q=uSM*vec4(p+n*.09,1.);vec3 c=q.xyz*.5+.5;
 vec2 e=abs(q.xy);float m=max(e.x,e.y);if(m>.98||c.z>1.)return 1.-ind;
 float t=1./float(textureSize(uSh,0).x),s=0.;
 s+=texture(uSh,vec3(c.xy+vec2(-.7,-.35)*t,c.z-.0009));s+=texture(uSh,vec3(c.xy+vec2(.7,.35)*t,c.z-.0009));
 s+=texture(uSh,vec3(c.xy+vec2(-.35,.7)*t,c.z-.0009));s+=texture(uSh,vec3(c.xy+vec2(.35,-.7)*t,c.z-.0009));
 return mix(s*.25,1.-ind,smoothstep(.86,.98,m));}
vec3 lamps(vec3 p,vec3 n){vec3 s=vec3(0);for(int i=0;i<8;i++){if(uLamp[i].w<=0.)continue;vec3 d=uLamp[i].xyz-p;float r=dot(d,d);s+=uLampC*uLamp[i].w*max(dot(n,d)/sqrt(r)*.7+.3,0.)/(1.+r*.055)*(1.-smoothstep(200.,900.,r));}return s;}
vec3 tone(vec3 c){c*=.70;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec4 enc(vec3 c){c=max(c,vec3(0.));if(!(c.r+c.g+c.b<1e6))c=vec3(.5);float m=max(c.r,max(c.g,c.b))*.70;return vec4(tone(c),clamp((m-.92)*.45,0.,1.));} // a=白飛び量(光のにじみに使う)
float caus(vec2 q){float tm=uTime*.42+23.;vec2 p=mod((q+vec2(vn(q*.31),vn(q*.31+5.))*.5)*2.2,6.28318)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float t=tm*(1.-(3.5/float(n+1)));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}c=1.17-pow(c/4.,1.4);return min(pow(abs(c),8.),1.6);}
/* 天井の灯りを水面や床に映す(灯りの並びを式で与える) */
vec3 ceilL(vec3 p,vec3 R,float bl){if(uLo.w<=0.||R.y<.03)return vec3(0);float t=(uLo.z-p.y)/R.y;if(t<0.||t>70.)return vec3(0);vec2 w=p.xz+R.xz*t-uLg.xy;vec2 l=vec2(w.x*uLg.z-w.y*uLg.w,w.x*uLg.w+w.y*uLg.z);if(abs(l.x)<uLn.z)return vec3(0);
 vec2 q=(l-uLo.xy)/uLp.xy;if(q.x<0.||q.y<0.||q.x>uLn.x||q.y>uLn.y)return vec3(0);vec2 f=abs(fract(q)-.5)*uLp.xy;float b=bl*(.4+t*.06);vec2 e=1.-smoothstep(uLp.zw-b*.4,uLp.zw+b,f);float hu=floor(q.x);
 return mix(vec3(1.),vec3(1.0+.25*sin(hu*2.1+l.y*.09),.95,1.0+.25*cos(hu*1.7+l.y*.07)),uLn.w)*e.x*e.y*uLo.w;}
/* 窓の列から差す日: 壁 x=uWs.x に周期 uWs.y の開口。p から d の向きに進んで開口を抜ければ明るい */
vec2 rotL(vec2 w){return vec2(w.x*uLg.z-w.y*uLg.w,w.x*uLg.w+w.y*uLg.z);}
float winL(vec3 p,vec3 d,float bl){vec2 q=rotL(p.xz-uLg.xy),e=rotL(d.xz);if(e.x<.02)return 0.;float t=(uWs.x-q.x)/e.x;if(t<0.)return 0.;float h=p.y-uWs.w+d.y*t,z=q.y+e.y*t,b=.03+bl*t;return(1.-smoothstep(uWs.z-b,uWs.z+b,abs(fract(z/uWs.y)-.5)*uWs.y))*(1.-smoothstep(uWc.w-b,uWc.w+b,h))*smoothstep(.0,.1,h);}
vec3 fogged(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);
 if(uAp.x>0.){vec3 fc=uAf.rgb;if(uAp.w>.5){vec3 u=v/d;float s=0.;float m=min(d,22.);for(int i=0;i<6;i++){vec3 q=uCam+u*m*(float(i)+.5)/6.;s+=smoothstep(.30,.95,caus((q.xz+(uAp.z-q.y)*vec2(.42,.22))*.42))*exp(-(uAp.z-q.y)*.10);}fc*=.55+.75*clamp(u.y*.8+.4,0.,1.)+s*.42;}return mix(c,fc,1.-exp(-d*uAp.x));}float f=1.-exp(-pow(d*uFog,1.5));v/=d;float s=max(dot(v,uSun),0.);float k=uHz*(.0008+.0024*pow(s,3.))*exp(-max(p.y-24.,0.)*.016);f=1.-(1.-f)*exp(-min(d,420.)*k);return mix(c,fogc(v),f);}
`;
const UV=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec2 aU;layout(location=4)in uvec4 aM;
layout(location=5)in vec4 iP;layout(location=6)in vec4 iR;
uniform mat4 uVP,uModel;uniform float uTime;
out vec3 vP,vN;out vec4 vC;out vec2 vU;flat out uvec4 vM;out float vH;flat out float vMe;
void main(){vH=abs(aN.w)*12.7-.1;vMe=aN.w<0.?1.:0.;vec3 p=aP,n=aN.xyz;float c=cos(iR.x),s=sin(iR.x);p*=iP.w;
 p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);p+=iP.xyz;
 vec4 w=uModel*vec4(p,1.);vN=mat3(uModel)*n;
 float sw=float(aM.w)/255.;if(sw>0.){w.x+=sin(uTime*1.3+w.x*.35+w.z*.2)*.09*sw;w.z+=cos(uTime*1.1+w.z*.4)*.07*sw;w.y+=sin(uTime*2.1+w.x*.9)*.02*sw;}
 vP=w.xyz;vC=aC;if((aM.y&128u)!=0u)vC.rgb*=iR.yzw;vU=aU;vM=aM;gl_Position=uVP*w;}`;
const UF=`#version 300 es
${COMMON}
precision highp sampler2DArray;uniform sampler2DArray uSign;uniform float uGlass,uClip;
in vec3 vP,vN;in vec4 vC;in vec2 vU;flat in uvec4 vM;in float vH;flat in float vMe;out vec4 o;
/* 素材ごとの凹凸の深さ(m)と粗さ */
const float HS[29]=float[29](.00016,.0026,.0020,.0006,.0014,.0014,.030,.012,.0045,.010,0.,0.,0.,.0036,0.,.002,.010,.003,0.,.030,.022,.006,.003,.006,0.,.022,.010,.0,.0026);
const float RG[29]=float[29](.52,.20,.86,.36,.50,.92,.55,.42,.94,.60,.7,.7,.7,.80,.5,.82,.45,.42,.7,.95,.50,.70,.97,.88,.6,.80,.10,.5,.12);
float hgt(vec4 t){return t.a<.998?t.a:dot(t.rgb,vec3(.3,.59,.11));}
vec3 bump(vec3 N,float l,vec4 t,float k){vec2 dx=dFdx(vU),dy=dFdy(vU);float h=hgt(t),hx=hgt(texture(uMat,vec3(vU+dx,l)))-h,hy=hgt(texture(uMat,vec3(vU+dy,l)))-h;vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,N),r2=cross(N,sx);float d=dot(sx,r1);if(!(abs(d)>1e-11))return N;vec3 g=sign(d)*(hx*r1+hy*r2)*k;vec3 q=abs(d)*N-g;float ql=dot(q,q);return ql>1e-30?q/sqrt(ql):N;}
vec3 room(vec3 V,vec3 N,out float lit){ // 窓の奥の部屋をレイで求める(視差のある奥行き)
 vec3 T=normalize(cross(vec3(0,1,0),N));vec2 hw=vec2(vC.r*8.,vC.g*4.);float seed=vC.b,cl=vC.a;
 vec3 d=vec3(dot(V,T),V.y,-dot(V,N));d.z=max(d.z,.02);
 vec2 hr=hw+vec2(.5,.45);float D=3.4;
 vec3 q=vec3(vU,0.);vec2 tw=(sign(d.xy)*hr-q.xy)/(abs(d.xy)+1e-4)*sign(d.xy)*sign(d.xy);tw=abs(tw);
 float t=min(min(tw.x,tw.y),D/d.z);vec3 h=q+d*t;
 float s1=fract(seed*17.3),s2=fract(seed*31.7),s3=fract(seed*57.1);
 lit=step(s3,.42)*uNight;
 vec3 wall=mix(vec3(.78,.76,.68),vec3(.66,.74,.74),s1);vec3 c;
 if(t==tw.y)c=d.y>0.?vec3(.85):mix(vec3(.45,.34,.24),vec3(.52,.56,.46),s2);else c=wall*(t==tw.x?.82:1.);
 if(t<tw.x&&t<tw.y){vec2 b=h.xy/hr; // 奥の壁の家具
  if(b.y<.25-s1*.5&&abs(b.x-(s2-.5))<.42)c=mix(vec3(.38,.28,.2),vec3(.7,.72,.7),step(.5,s1))*(.8+.2*step(.06,fract(b.y*4.)));
  else if(b.y>.0&&b.y<.5&&abs(b.x+s2*.7-.1)<.16)c=mix(vec3(.4,.6,.6),vec3(.75,.55,.4),s3);
  if(abs(b.x)>.62&&s2>.5)c=vec3(.42,.36,.3);}
 c*=mix(1.,.42,h.z/D);
 float ds=1.2+s1;vec3 g=q+d*(ds/d.z); // 手前の家具
 if(ds/d.z<t&&g.y<-hr.y*.42&&abs(g.x-(s2-.5)*hr.x)<hr.x*.45)c=mix(vec3(.5,.4,.3),vec3(.3,.42,.44),s3)*.7;
 vec3 e=q+d*(.16/d.z);float open=mix(1.05,-.05,cl);
 if(abs(e.x)/hw.x>open-.0){float f=.82+.18*sin(e.x*34.);vec3 cc=mix(vec3(.88,.86,.78),mix(vec3(.6,.76,.72),vec3(.86,.72,.62),s1),s2);c=cc*f*mix(.62,.95,lit);lit*=.8;}
 return c;}
void main(){
 if(uClip>.5&&vP.y<-.1)discard;
 uint fl=vM.y;float layer=float(vM.x),gloss=float(vM.z)/255.;vec3 V=normalize(vP-uCam);vec3 N=normalize(vN);
 if((fl&16u)!=0u){float lit;N=normalize(vN);if(dot(N,V)>0.){o=vec4(.3,.3,.3,1);return;}vec3 c=room(V,N,lit);c*=c;
  vec3 amb=(uAmbS+uAmbG)*.36+uSunC*.06;vec3 L=c*mix(amb,vec3(1.5,1.22,.84),lit);
  vec3 R=reflect(V,N);float f=.05+.75*pow(1.-max(-dot(V,N),0.),4.);R.y=abs(R.y);L=mix(L,sky(R)*.9,f);o=enc(fogged(L,vP));if(lit>.5)o.a=max(o.a,.10*uNight);return;}
 vec4 t;if((fl&32u)!=0u)t=texture(uSign,vec3(vU,layer));else t=texture(uMat,vec3(vU,layer));
 if((fl&8u)!=0u){if(t.a<.45)discard;}
 if((fl&8u)==0u){vec3 G=cross(dFdx(vP),dFdy(vP));if(dot(G,V)>0.)G=-G;if(dot(G,N)<0.)N=-N;}
 vec3 a=t.rgb*vC.rgb;float ly=min(layer,28.),ro=(fl&32u)!=0u?.42:RG[int(ly)];vec3 Ng=N;
 if((fl&42u)==0u&&uGlass<.5){float ft=length(fwidth(vP));if(ft<.05)N=normalize(mix(bump(N,layer,t,HS[int(ly)]*1.6),N,smoothstep(.015,.05,ft)));}
 if((fl&43u)==0u&&uGlass<.5){ /* 雨だれ・すそのはね・ゆるい色むら */
  float mv=vn(vP.xz*.45+vP.y*.31);a*=.95+.08*mv;
  if(abs(Ng.y)<.35){float al=dot(vP.xz,normalize(vec2(-Ng.z,Ng.x)+1e-4));float st=smoothstep(.62,.95,vn(vec2(al*9.,vP.y*.20))*.62+vn(vec2(al*31.,vP.y*.7))*.48);a*=mix(vec3(1.),vec3(.84,.85,.83),st*.34);float sp=smoothstep(.55,.0,vH+.25*vn(vec2(al*3.,2.)));a*=mix(vec3(1.),vec3(.72,.70,.64),sp*.55);ro=min(1.,ro+st*.15);}
  else if(Ng.y>.6){float bl=fbm(vP.xz*.55);a*=.88+.20*bl;ro=clamp(ro+(vn(vP.xz*2.3)-.5)*.22,.05,1.);}}
 else if((fl&43u)==1u&&uGlass<.5&&Ng.y>.7)ro=clamp(ro+(vn(vP.xz*1.7)-.5)*.16,.04,1.);
 if(((fl&43u)==0u||uWx.w>.5&&(fl&42u)==0u)&&uGlass<.5&&Ng.y>.45){float sn=uWx.y*smoothstep(.45,.75,Ng.y)*smoothstep(.12,.42,uWx.y*.75+fbm(vP.xz*.9)*.5-.25);a=mix(a*(1.-.30*uWx.x),vec3(.93,.95,.98),sn);ro=mix(mix(ro,.10,uWx.x*.85),.8,sn);}
 a*=a;if((fl&66u)==66u){ // 焼き付けた光をそのまま出す
  vec3 L=a*1.9;if(uGlass>.5){float c=1.-abs(dot(V,N));float al=mix(.94,.20,smoothstep(.45,1.,c));if(gloss>.5){vec2 q=vP.xz*vec2(1.6,2.1);float w=vn(q+uTime*.35)+vn(q*2.7-uTime*.5)*.5+vn(q*6.1+uTime*.8)*.22;al=clamp(al+(w-.86)*.85*smoothstep(.35,.9,c),.12,.97);}o=vec4(tone(L),al);return;}
  o=enc(L);return;}
 float ind=(fl&1u)!=0u?1.:0.;
 float leaf=(fl&8u)!=0u?1.:0.;
 float nl=dot(N,uSun);if(leaf>.5)nl=nl*.6+.4;nl=max(nl,0.);float sh=nl>0.?shadow(vP,leaf>.5?vec3(0):N,ind):0.;if(ind<.5)sh*=cshade(vP.xz);
 float hemi=N.y*.5+.5;vec3 amb=mix(uAmbG,uAmbS,hemi);
 vec3 inl=mix(vec3(.86,.89,.88),vec3(1.0,.90,.74),uNight)*(.74+.14*N.y+.10*N.x*N.x+.04*N.z);
 if(ind>.5&&uAq.a>0.){inl=mix(inl,uAq.rgb*(.71+.15*N.y+.08*N.x*N.x),uAq.a);if(vP.y<uAp.z)inl=inl*vec3(.72,.95,.96)+uAq.rgb*caus((vP.xz+(uAp.z-vP.y)*vec2(.42,.22))*.62)*uAp.y*max(N.y*.75+.25,0.);}
 vec3 L=a*(mix(amb,inl,ind)+uSunC*nl*sh+(ind<.5?lamps(vP,N):vec3(0)));
 if(leaf>.5)L+=a*uSunC*pow(max(dot(V,uSun),0.),3.)*.35*sh;
 if(ind>.5&&uWd.w>0.){float w=winL(vP+N*.03,uWd.xyz,.014);if(w>0.){float dl=leaf>.5?.75+.5*pow(max(dot(V,uWd.xyz),0.),2.):max(dot(N,uWd.xyz),0.);L+=a*uWc.rgb*uWd.w*w*dl;}}
 if(ind>.5&&uLo.w>0.&&N.y>.9&&leaf<.5&&(fl&2u)==0u&&vP.y>uAp.z-.05){vec3 R=reflect(V,normalize(N+vec3(vn(vP.xz*3.)-.5,0.,vn(vP.xz*3.+7.)-.5)*.035));L+=ceilL(vP,R,1.5)*(.05+.75*pow(1.-max(-V.y,0.),2.6));}
 if((fl&2u)!=0u)L=a*1.25*((fl&32u)!=0u&&uWx.w>.5?mix(1.,.09,uWx.w-1.):1.);if((fl&4u)!=0u)L=mix(L,a*((fl&32u)!=0u?1.02:1.9),uNight);
 if((fl&10u)==0u&&uGlass<.5){ /* 鏡面: 粗さと金属で反射を変える */
  ro=mix(ro,.06,smoothstep(0.,1.,gloss));float nv=clamp(-dot(V,N),0.,1.);vec3 F0=mix(vec3(.04),a*1.15,vMe),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);vec3 R=reflect(V,N);vec3 env;
  if(ind>.5){vec3 ib=uAq.a>0.?mix(vec3(.62,.72,.86),uAq.rgb,uAq.a):mix(vec3(.62,.72,.86),vec3(.9,.82,.68),uNight);env=ib*mix(vec3(.34,.36,.40),vec3(.92),smoothstep(-.35,.8,R.y));}
  else{vec3 he=mix(uAmbG,uAmbS,R.y*.5+.5),sk=mix(uAmbG*.75,sky(vec3(R.x,abs(R.y),R.z)),smoothstep(-.12,.12,R.y));env=mix(sk,he,smoothstep(.08,.65,ro));}
  L=mix(L,L*(1.-.88*vMe),1.)*(1.-F*.6)+env*F;
  if(sh>0.){float al=ro*ro+.002;vec3 H2=normalize(uSun-V+1e-4);float nh=clamp(dot(N,H2),0.,1.),d=nh*nh*(al*al-1.)+1.;L+=uSunC*min(al*al/(3.1416*d*d)*.25/max(.12,nv*.7+.3),24.)*F*max(dot(N,uSun),0.)*sh*3.1416*.8;}}
 if(uGlass>.5&&ind>.5&&(fl&64u)!=0u&&uAq.a>.01&&abs(N.y)>.6&&abs(vP.y-uAp.z)<.03){vec2 q=vP.xz*1.5;float tt=uTime*.6;vec2 g=vec2(vn(q+tt)-vn(q+vec2(.5,0)+tt),vn(q+tt)-vn(q+vec2(0,.5)+tt))*1.3+vec2(vn(q*2.9-tt*1.3)-.5,vn(q*2.9+9.-tt)-.5)*.5;vec3 n=normalize(vec3(g.x*.20,1.,g.y*.20));
  if(uCam.y>vP.y){vec3 R=reflect(V,n);R.y=abs(R.y);float F=.05+.95*pow(1.-max(-dot(V,n),0.),3.6);vec3 lg=ceilL(vP,R,.5);if(uWd.w>0.)lg+=uWc.rgb*winL(vP,R,.03)*1.1;vec3 c=uAq.rgb*vec3(.10,.24,.23)*(1.+.8*caus(q*.5))+uAq.rgb*F*.42+lg*(.25+F*1.6);float al=clamp(.30+uAf.w*.34+F*.62+dot(lg,vec3(.3))*.7,0.,.98);c=mix(c,vec3(.010,.21,.235)*(1.+.9*caus(q*.5))+uAq.rgb*F*.40+lg*(.25+F*1.6),uAf.w);o=vec4(tone(c),al);return;}
  float k=abs(dot(V,n));vec3 c=mix(uAf.rgb*.75,vec3(.80,1.05,1.02)*uAq.rgb*1.5,smoothstep(.52,.86,k))+uAq.rgb*caus(q*.42+n.xz*1.5)*(.25+1.3*smoothstep(.35,.9,k));o=vec4(tone(fogged(c,vP)),.95);return;}
 if(uGlass>.5){float gl2=0.;if((fl&64u)!=0u&&N.y>.6){vec2 q=vP.xz*1.5;float tt=uTime*.55;vec2 g=vec2(vn(q+tt)-vn(q+vec2(.5,0)+tt),vn(q+tt)-vn(q+vec2(0,.5)+tt))*1.5+vec2(vn(q*2.7-tt*1.3)-.5,vn(q*2.7+9.-tt)-.5)*.55;N=normalize(vec3(g.x*.32,1.,g.y*.32));
   float ca=1.-abs(vn(q*1.6+g*1.4+tt*.6)*2.-1.);gl2=pow(ca,9.)*sh*.55+pow(max(dot(reflect(V,N),uSun),0.),180.)*sh*3.;a=mix(a,a*vec3(.55,.80,.92),ca*.5);}
  float f=.04+.8*pow(1.-abs(dot(V,N)),3.5);vec3 R=reflect(V,N);R.y=abs(R.y);float D=length(vP-uCam);
  vec3 env=ind>.5?vec3(.55,.62,.62)*(1.-.6*uNight):sky(R);float al=vC.a;al=mix(al,.86,smoothstep(120.,200.,D)*(1.-ind));
  vec3 body=a*(uAmbS*.8+uSunC*.15+ind*.35+uNight*(1.-ind)*vec3(.5,.42,.28)*smoothstep(110.,190.,D));
  if((fl&2u)!=0u)body=a*1.2;
  o=vec4(tone(fogged(mix(body,env,f/(f+al+.001)),vP)),clamp(al+f,0.,1.));o.rgb=min(o.rgb+uSunC*gl2*.30,vec3(1.));o.a=min(1.,o.a+gl2*.4);return;}
 o=enc(fogged(L,vP));if((fl&2u)!=0u&&(fl&32u)==0u)o.a=max(o.a,.42);if((fl&4u)!=0u)o.a=max(o.a,((fl&32u)!=0u?.10:.5)*uNight);}`;
const SF=`#version 300 es
precision mediump float;precision mediump sampler2DArray;uniform sampler2DArray uMat;in vec3 vP,vN;in vec4 vC;in vec2 vU;flat in uvec4 vM;
void main(){if((vM.y&8u)!=0u&&texture(uMat,vec3(vU,float(vM.x))).a<.45)discard;}`;
/* 地表: 道路・白線・横断歩道を解析的に描く */
const NR=RINGS.length,ND=RADIALS.length;
const TV=`#version 300 es
layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;uniform mat4 uVP;out vec3 vP,vN;void main(){vP=aP;vN=aN.xyz;gl_Position=uVP*vec4(aP,1.);}`;
const TF=`#version 300 es
${COMMON}
uniform vec4 uRing[${NR}],uRad[${ND}],uRad2[${ND}],uHole[${HOLES.length}],uHole2[${HOLES.length}];uniform sampler2D uSplat;uniform float uClip,uDepth;
in vec3 vP,vN;out vec4 o;
void main(){vec2 p=vP.xz;
 for(int i=0;i<${HOLES.length};i++){vec2 q=p-uHole[i].xy;q=vec2(q.x*uHole[i].z-q.y*uHole[i].w,q.x*uHole[i].w+q.y*uHole[i].z);if(q.x>uHole2[i].x&&q.x<uHole2[i].z&&q.y>uHole2[i].y&&q.y<uHole2[i].w)discard;}
 if(uClip>.5&&vP.y<-.1)discard;
 if(uDepth>.5&&uDepth<1.5){o=vec4(1);return;}
 float r=length(p),aa=max(fwidth(p.x),fwidth(p.y))*.7+.004,D=length(vP-uCam);
 float car=0.,walk=0.,line=0.,zeb=0.,bl=0.;float inR=0.;
 float ringIn=0.;
 for(int i=0;i<${NR};i++){float d=abs(r-uRing[i].x);ringIn=max(ringIn,1.-smoothstep(uRing[i].y-aa,uRing[i].y+aa,d));}
 float radIn=0.,nearRad=0.;
 for(int i=0;i<${ND};i++){vec2 e=uRad[i].xy;float al=dot(p,e),pe=abs(p.x*e.y-p.y*e.x);if(al<uRad2[i].x||al>uRad2[i].y)continue;
  float hc=uRad[i].z,hw=uRad[i].w;float c=hc>0.?1.-smoothstep(hc-aa,hc+aa,pe):0.;radIn=max(radIn,c);
  walk=max(walk,1.-smoothstep(hw-aa,hw+aa,pe));
  float mr=1e3;for(int k=0;k<${NR};k++)mr=min(mr,abs(r-uRing[k].x)-uRing[k].y);
  if(hc>0.){float cr=smoothstep(1.1,1.2,mr)*(1.-smoothstep(4.0,4.1,mr));zeb=max(zeb,cr*c*step(.5,fract(pe*1.05+.25)));
   if(mr>4.6){line=max(line,(1.-smoothstep(.07,.07+aa,pe))*step(.5,fract(al/8.)));line=max(line,1.-smoothstep(.06,.06+aa,abs(pe-hc+.35)));}
   else if(mr>4.2)line=max(line,c*1.);}
  else walk=max(walk,0.);
  // 環状道路側の横断歩道
  float cw=hc>0.?hc+1.2:1.5;if(pe>cw&&pe<cw+3.4)for(int k=0;k<${NR};k++){float d=abs(r-uRing[k].x);if(d<uRing[k].y)zeb=max(zeb,step(.5,fract(d*1.05+.25)));}
  if(pe<cw+4.6&&hc>0.)nearRad=1.; if(hc<=0.&&pe<6.)nearRad=1.;}
 for(int i=0;i<${NR};i++){float d=abs(r-uRing[i].x);walk=max(walk,1.-smoothstep(uRing[i].w-aa,uRing[i].w+aa,d));
  if(nearRad<.5&&d<uRing[i].y){float an=atan(p.x,-p.y)*uRing[i].x;line=max(line,(1.-smoothstep(.07,.07+aa,d))*step(.5,fract(an/8.)));line=max(line,1.-smoothstep(.06,.06+aa,abs(d-uRing[i].y+.35)));}}
 walk=max(walk,(1.-smoothstep(4.-aa,4.+aa,abs(r-${PROM_R}.)))); 
 car=max(ringIn,radIn);zeb*=car;line*=car;
 vec4 sp=texture(uSplat,(p+640.)/1280.);float e=clamp(fwidth(sp.r)+.04,.04,.5);
 float sw=smoothstep(.5-e,.5+e,sp.r),sa=smoothstep(.5-e,.5+e,sp.g),sd=smoothstep(.35,.65,sp.b+.25*(vn(p*1.7)-.5));
 float hil=0.;if(p.x<0.&&r>584.&&r<830.){float be=mod(degrees(atan(p.x,-p.y))+360.,360.);
  const vec4 HS=vec4(${HILL.st.join('.,')}.);const vec3 HR=vec3(${HILL.ramps.join(',')});hil=smoothstep(210.,212.,be)*(1.-smoothstep(283.,285.,be))*(1.-smoothstep(812.,826.,r));
  if(hil>0.){float hc=0.,hw=0.,pk=0.;vec3 dr=abs(be-HR)*r*.0174533;float ax=(be-${HILL.ax}.)*r*.0174533,rp=min(dr.x,min(dr.y,dr.z));
   if(be>HR.x-.35&&be<HR.z+.35)for(int i=0;i<4;i++){float d=r-HS[i],ad=abs(d);hc=max(hc,1.-smoothstep(3.-aa,3.+aa,ad));hw=max(hw,1.-smoothstep(4.6-aa,4.6+aa,ad));
    if(be<HR.y&&dr.x>13.&&dr.y>13.){pk=max(pk,smoothstep(2.9-aa,2.9+aa,d)*(1.-smoothstep(9.8-aa,9.8+aa,d)));if(d>4.8&&d<9.7)line=max(line,(1.-smoothstep(.05,.05+aa,abs(mod(be*r*.0174533,2.6)-1.3)))*clamp(.12/aa,0.,1.));}
    if(be>HR.y&&abs(ax)>11.&&dr.y>12.&&dr.z>12.){float q=mod(abs(ax)*HS[i]/r-11.,12.4)-6.2;if(ad>4.4&&ad<9.6){hw=max(hw,1.-smoothstep(1.35-aa,1.35+aa,abs(q-3.05)));hw=max(hw,1.-smoothstep(.62-aa,.62+aa,abs(q)));}}
    if(ad<3.&&rp>8.&&abs(ax)>8.)line=max(line,(1.-smoothstep(.06,.06+aa,abs(ad-2.7))));}
   if(r<${HILL.st[3]}.){hc=max(hc,1.-smoothstep(3.2-aa,3.2+aa,rp));hw=max(hw,1.-smoothstep(4.8-aa,4.8+aa,rp));}else if(r<${HILL.crest}.)hw=max(hw,1.-smoothstep(2.4-aa,2.4+aa,rp));
   if(r<${HILL.crest}.)hw=max(hw,1.-smoothstep(5.6-aa,5.6+aa,abs(ax)));if(be>HR.x-.17&&be<HR.z+.17)hw=max(hw,1.-smoothstep(2.4-aa,2.4+aa,abs(r-${HILL.crest}.)));
   if(abs(ax)<6.&&r>590.){float axw=0.;for(int i=0;i<4;i++)if(abs(r-HS[i])<3.)axw=1.;if(axw>.5)zeb=max(zeb,step(.5,fract(ax*1.05+.25))*step(abs(ax),4.2));}
   walk=max(walk,max(hw,pk)*hil);ringIn=max(hc,pk*.99)*hil;car=max(car,ringIn);line*=car;zeb*=car;}}
 float n1=fbm(p*.05),n2=vn(p*.9),n3=mix(vn(p*7.),vn(mat2(.80,.60,-.60,.80)*p*23.+vn(p*3.)*2.),.5*(1.-smoothstep(4.,26.,D)));
 vec3 grass=mix(vec3(.285,.335,.185),vec3(.415,.435,.255),n1)*(.74+.2*n2+.34*n3);
 float far=smoothstep(600.,680.,r)*(1.-hil*.75);grass=mix(grass,vec3(.30,.385,.245)*(.8+.4*n1),far);
 grass*=mix(vec3(1),texture(uMat,vec3(p*.25,12.)).rgb*1.6,.0);
 vec3 dirt=mix(vec3(.60,.52,.40),vec3(.52,.44,.33),n2)*(.85+.25*n3);
 vec3 asp=texture(uMat,vec3(p*.35,8.)).rgb*vec3(.47,.49,.51)*(.92+.14*n1);
 vec3 pav=texture(uMat,vec3(p*.5,13.)).rgb*vec3(.69,.72,.70);
 {vec2 cl=floor(p*2.);float hh=h21(floor(cl*vec2(.5,1.))+3.);pav*=mix(vec3(1.),vec3(.88,.91,.95),step(.958,hh)*step(D,200.));pav*=.93+.14*h21(cl);}
 // 歩道の帯状の色タイル
 float bd=step(.86,fract(r/4.));pav*=mix(vec3(1.),vec3(.88,.95,.93),bd*step(D,260.));
 if(uDepth>1.5&&uDepth<2.5){float h=clamp((vP.y+10.)/90.,0.,1.)*255.;float g0=(1.-max(max(sw,walk),max(sa,car)))*(1.-sd)*smoothstep(.12,.45,vP.y)*(1.-smoothstep(620.,650.,r)*(1.-hil));o=vec4(floor(h)/255.,fract(h),g0,1.);return;}
 grass*=mix(.62,1.,smoothstep(8.,46.,D));
 vec3 a=grass;a=mix(a,dirt,sd);a=mix(a,asp,sa);a=mix(a,pav,max(sw,walk));a=mix(a,asp,car);
 a=mix(a,vec3(.88,.89,.86),max(zeb,line)*.86);
 if(vP.y<1.){a=mix(vec3(.36,.42,.34),a,smoothstep(.2,1.,vP.y));}
 if(uDepth>2.5){o=vec4(clamp(a,0.,1.),1.);return;}
 a*=a;vec3 N=normalize(vN);float g=1.-max(max(sw,walk),max(sa,car));
 N=normalize(N+vec3(n3-.5,0,vn(p*7.+9.)-.5)*.35*g);
 float nl=max(dot(N,uSun),0.),sh=shadow(vP,N,0.)*cshade(vP.xz);
 vec3 L=a*(mix(uAmbG,uAmbS,N.y*.5+.5)+uSunC*nl*sh+lamps(vP,N));
 {vec3 VV=normalize(vP-uCam);float hs=max(dot(reflect(VV,normalize(N+vec3(n3-.5,0.,n2-.5)*.06)),uSun),0.);float hrd=max(car,max(sa,max(sw,walk)));L+=uSunC*(pow(hs,7.)*.20+pow(hs,40.)*.55)*pow(1.-max(-dot(VV,N),0.),2.)*sh*hrd*(.35+.65*uHz);}
 if(vP.y<0.)L=L*mix(1.,.72,clamp(-vP.y*.9,0.,1.))+a*uSunC*sh*nl*caus(p*.55)*.9*smoothstep(0.,-.15,vP.y);
  if(uDepth<.5&&uWx.z>.01)L*=mix(vec3(1.),vec3(.80,1.30,.52),uWx.z*(1.-max(max(walk,sa),max(car,sw))));
  if(uDepth<.5&&uWx.x+uWx.y>.01){float pv=max(max(walk,sa),max(car,sw));float pd=uWx.x*smoothstep(.0,.12,fbm(vP.xz*.21)+.10*pv-.60)*smoothstep(.9,.98,normalize(vN).y)*step(.4,vP.y);vec2 rp=vec2(0);for(int i=0;i<3;i++){vec2 c=vP.xz*2.6+float(i)*7.3,ic=floor(c);float h=h21(ic+float(i)*3.1),t=fract(uTime*1.3+h);vec2 dd=fract(c)-.5-(vec2(h21(ic+4.),h21(ic+9.))-.5)*.5;float rr=length(dd);rp+=dd/(rr+.01)*sin((rr-t*.45)*42.)*smoothstep(.09,.0,abs(rr-t*.45))*(1.-t);}
  vec3 W=normalize(vP-uCam),nn=normalize(vec3(rp.x*.22,1.,rp.y*.22)),R=reflect(W,nn);float F=.03+.97*pow(1.-max(dot(-W,nn),0.),5.);L*=1.-.30*uWx.x;L=mix(L,mix(L*.7,sky(vec3(R.x,abs(R.y),R.z)),clamp(F+.05,0.,1.)),max(pd*mix(.6,1.,pv),.22*uWx.x*pv));
  float sn=uWx.y*smoothstep(.1,.4,vP.y)*smoothstep(.12,.42,uWx.y*.75+fbm(vP.xz*.35)*.5-.25);L=mix(L,vec3(.92,.94,.98)*(uAmbS*.95+uSunC*.8*shadow(vP,vec3(0,1,0),0.)),sn*(1.-.35*car));}
 o=enc(fogged(L,vP));}`;
const WV=`#version 300 es
layout(location=0)in vec4 aP;uniform mat4 uVP;out vec4 vP;void main(){vP=aP;gl_Position=uVP*vec4(aP.xyz,1.);}`;
const WF=`#version 300 es
${COMMON}
uniform sampler2D uRef;uniform vec2 uRes;uniform float uPlanar;in vec4 vP;out vec4 o;
void main(){vec3 p=vP.xyz;vec3 V=p-uCam;float D=length(V);V/=D;float t=uTime;
 vec2 q=p.xz;float fd=1./(1.+D*.012);
 vec2 g=vec2(vn(q*.55+t*vec2(.35,.2))-vn(q*.55+vec2(.6,0)+t*vec2(.35,.2)),vn(q*.55+t*vec2(.35,.2))-vn(q*.55+vec2(0,.6)+t*vec2(.35,.2)))*.8;
 g+=vec2(vn(q*1.9-t*vec2(.5,.3))-.5,vn(q*1.9+7.-t*vec2(.3,.6))-.5)*.28*fd;g+=vec2(vn(q*.09+t*.05)-.5,vn(q*.09+5.-t*.04)-.5)*.35;
 float gust=smoothstep(.35,.75,fbm(q*.018+t*.02));g*=mix(.35,1.,gust);
 vec3 N=normalize(vec3(g.x*.16,1.,g.y*.16));float cs=max(dot(-V,N),0.);float F=.03+.97*pow(1.-cs,5.);
 vec3 R=reflect(V,N);R.y=abs(R.y);vec3 rf=sky(R);
 if(uPlanar>.5){vec2 s=gl_FragCoord.xy/uRes+g*.03*vec2(1.,1.6);vec3 c=texture(uRef,clamp(s,.002,.998)).rgb;rf=pow(c,vec3(2.2))*1.05;rf=mix(rf,sky(R),.08);}
 float dp=vP.w;vec3 deep=mix(vec3(.02,.13,.17),vec3(.010,.055,.12),dp)*(uAmbS+uSunC*.35);
 vec3 c=mix(deep,rf,clamp(F*1.0+.10,0.,1.));float sp=pow(max(dot(R,uSun),0.),260.);c+=uSunC*sp*2.4*shadow(p,vec3(0,1,0),0.);
 vec3 lm=vec3(0);for(int i=0;i<8;i++){if(uLamp[i].w<=0.)continue;vec3 l=normalize(uLamp[i].xyz-p);lm+=uLampC*uLamp[i].w*pow(max(dot(R,l),0.),60.)*.5;}c+=lm;
 float a=mix(.42,.97,dp);a=max(a,F);o=vec4(tone(fogged(c,p)),a);}`;
const KV=`#version 300 es
layout(location=0)in vec2 aP;out vec2 vQ;void main(){vQ=aP;gl_Position=vec4(aP,.99999,1.);}`;
const KF=`#version 300 es
${COMMON}
uniform mat4 uIV;uniform vec4 uBow,uHalo;in vec2 vQ;out vec4 o;
vec3 spec(float t){return clamp(vec3(1.-abs(t-.12)*2.3+smoothstep(.82,1.,t)*.45,1.-abs(t-.42)*2.4,1.-abs(t-.76)*2.5),0.,1.)*smoothstep(0.,.16,t)*smoothstep(1.,.84,t);}
void main(){vec4 q=uIV*vec4(vQ,1.,1.);vec3 d=normalize(q.xyz/q.w-uCam);vec3 c=sky(d);
 if(d.y>.0){vec2 u=d.xz/(d.y+.16)*1.05;vec2 w=vec2(fbm(u*1.1+1.7),fbm(u*1.1+8.3))-.5;vec2 b=u*1.25+w*.9+uTime*.0035;
  float n=fbm(b+3.),f1=fbm(b*3.3-uTime*.004),f2=vn(b*19.)*.5+vn(b*41.)*.25;float den=n*.86+f1*.30+f2*.07;float m=smoothstep(.535,.80,den)*smoothstep(.0,.10,d.y)*uCloud;
  float l2=fbm(b+uSun.xz*.30+3.);float lit=clamp(.58+(n-l2)*2.6+(f1-.5)*.35,0.,1.);vec3 cc=mix(uAmbS*.72+uHor*.34,uHor*.30+uSunC*.50+uAmbS*.40,lit);c=mix(c,cc,m*.9);
  if(uNight>.05){vec2 g=d.xz/(1.+d.y)*160.;vec2 i=floor(g);float h=h21(i);vec2 f=fract(g)-.5;float s=step(.985,h)*(1.-smoothstep(.0,.3,length(f-(vec2(h21(i+3.),h21(i+9.))-.5)*.5)));c+=s*uNight*(1.-m)*vec3(.8,.9,1.)*(.4+.6*h21(i+1.))*smoothstep(0.,.3,d.y);}
 }
 if(uBow.w>.004&&d.y>-.02){float a=degrees(acos(clamp(dot(d,uBow.xyz),-1.,1.)));vec3 b=spec((42.6-a)/2.6)*.34+spec((a-50.4)/3.6)*.13;c+=b*uBow.w*(uHor*.7+.25)*smoothstep(-.01,.05,d.y);c*=1.+.05*uBow.w*smoothstep(40.5,34.,a);}
 if(uHalo.w>.004&&d.y>.01){vec2 q=d.xz/d.y*uHalo.y-uHalo.xz;float r=length(q),e=r-26.,k=exp(-length(q-vec2(0))*.0);vec3 h=vec3(exp(-pow((e+1.3)/1.5,2.)),exp(-pow(e/1.5,2.)),exp(-pow((e-1.4)/1.7,2.)))*1.25+vec3(.12,.34,.40)*exp(-abs(e)*.16);c+=h*uHalo.w*k;}
 o=enc(c);}`;
const PV=`#version 300 es
layout(location=0)in vec2 aP;out vec2 q;void main(){q=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`;
const PF=`#version 300 es
precision highp float;uniform sampler2D uA,uB;uniform vec2 uPx;uniform sampler2D uC;uniform float uMode,uN,uGn,uSd,uBl,uDr,uAo;uniform vec4 uGr,uFl;uniform vec3 uFc;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uSd)*43758.5453);}
in vec2 q;out vec4 o;
void main(){
 if(uMode<.5){vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx*.5;vec4 c=texture(uA,q+d);float m=max(c.r,max(c.g,c.b));s+=c.rgb*(smoothstep(.80,1.02,m)*.62+c.a*1.7);}o=vec4(s*.25,1.);return;}
 if(uMode<1.5){vec3 s=texture(uA,q).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx;s+=texture(uA,q+d).rgb;}o=vec4(s/8.,1.);return;}
 if(uMode<2.5){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){float w=float((2-abs(x))*(2-abs(y)));s+=texture(uB,q+vec2(x,y)*uPx).rgb*w;}o=vec4(texture(uA,q).rgb*.62+s/16.*.92,1.);return;}
 vec4 c4=texture(uA,q);vec3 c=c4.rgb,b=texture(uB,q).rgb;float ao=1.;if(uAo>.0){vec4 t=texture(uC,q);ao=mix(1.,t.x,uAo*(1.-smoothstep(.25,.8,t.y))*(1.-min(c4.a*6.,1.)));}vec3 soft=c;for(int i=0;i<4;i++){vec2 d=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx*1.6;soft+=texture(uA,q+d).rgb;}soft/=5.;c=mix(c,soft,.10);if(uDr>.001){vec2 e=(q-.5);float r2=dot(e,e);vec2 ch=e*r2*.020*uDr;vec3 w=vec3(texture(uA,q+ch).r,c.g,texture(uA,q-ch).b);c=mix(c,w,uDr*.8);vec3 bb=texture(uB,q).rgb;}
 c*=ao*ao*.3+ao*.7;b*=mix(.72,1.05,uN)*(1.+.55*uBl);c=1.-(1.-c)*(1.-clamp(b,0.,1.));float l=dot(c,vec3(.3,.59,.11));
 if(uFl.w>.001){vec2 e=(q-uFl.xy)*vec2(uFl.z,1.);float g=exp(-dot(e,e)*1.1)*.30+exp(-length(e)*4.2)*.30;vec3 vl=uFc*g*uFl.w;c=1.-(1.-c)*(1.-clamp(vl,0.,.92));l=dot(c,vec3(.3,.59,.11));}
 c=mix(vec3(l),c,.90);c+=vec3(.010,.018,.040)*(1.-l)*(1.-.6*uN);c*=mix(vec3(.955,.985,1.045),vec3(1.022,1.0,.965),smoothstep(.25,.9,l));
 if(uGr.a>.001){float g=dot(c,vec3(.3,.59,.11));vec3 m=mix(uGr.rgb*uGr.rgb*g*1.04,vec3(g),smoothstep(.62,1.,g)*.55)+uGr.rgb*vec3(.018,.024,.030)*(1.-g);c=mix(c,m,uGr.a);}
 if(uDr>.001){float g=dot(c,vec3(.3,.59,.11));vec3 d=mix(vec3(g),c,.90);d=d*.93+vec3(.030,.052,.066)*(1.-g);d*=mix(vec3(.90,1.035,1.05),vec3(1.012,.998,1.004),smoothstep(.25,.85,g));d+=vec3(.012,.004,.016)*smoothstep(.55,1.,g);c=mix(c,d,uDr);}
 {vec2 gp=floor(gl_FragCoord.xy);float n1=hh(gp)+hh(floor(gp*.5)+31.)*.7-.85;c+=n1*uGn*(.42+.58*(1.-dot(c,vec3(.33))));}
 vec2 v=q-.5;c*=1.-dot(v,v)*.22;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/105.;o=vec4(c,1.);}`;
const AF=`#version 300 es
precision highp float;precision highp int;uniform highp sampler2D uDep;uniform sampler2D uA;uniform vec4 uK;uniform vec2 uPr,uPx;uniform float uMode;in vec2 q;out vec4 o;
float ld(vec2 u){return uPr.y/(texture(uDep,u).r*2.-1.+uPr.x);}vec3 vp(vec2 u){vec2 sz=vec2(textureSize(uDep,0));u=(floor(u*sz)+.5)/sz;float d=ld(u);return vec3((u*2.-1.)*uK.xy*d,-d);}
void main(){if(uMode<.5){vec3 p=vp(q);if(-p.z>90.){o=vec4(1.,1.,0.,1.);return;}vec3 l=p-vp(q-vec2(uPx.x,0.)),r=vp(q+vec2(uPx.x,0.))-p,b=p-vp(q-vec2(0.,uPx.y)),t=vp(q+vec2(0.,uPx.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.,R=.55,w=0.;int N=int(uK.w);for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N),rr=R*f,an=a+float(i)*2.39996;vec2 u=q+vec2(cos(an),sin(an))*clamp(rr/(-p.z)/uK.xy*.5,uPx*1.2,vec2(.12));vec3 v=vp(u)-p;float d2=dot(v,v),d=sqrt(d2)+1e-4;s+=max(dot(v,n)/d-.06-.0012*(-p.z),0.)*max(0.,1.-d2/(R*R));w+=1.;}
  o=vec4(clamp(1.-s/w*1.35,0.,1.),clamp(-p.z/90.,0.,1.),0.,1.);return;}
 vec4 c=texture(uA,q);float s=0.,w=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec4 t=texture(uA,q+(vec2(x,y)+.5)*uPx);float k=exp(-abs(t.y-c.y)*900./(1.+c.y*30.));s+=t.x*k;w+=k;}o=vec4(w<.05?1.:s/w,c.y,0.,1.);}`;
const GV=`#version 300 es
layout(location=0)in vec2 aP;layout(location=5)in vec4 iP;layout(location=6)in vec4 iR;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vQ;out vec3 vC;
void main(){vQ=aP;vC=iR.yzw;gl_Position=uVP*vec4(iP.xyz+(uR*aP.x+uU*aP.y)*iP.w,1.);}`;
const GF=`#version 300 es
precision mediump float;in vec2 vQ;in vec3 vC;uniform float uI;out vec4 o;void main(){float d=length(vQ);float a=pow(max(1.-d,0.),2.6);o=vec4(vC*a*uI,0.);}`;

/* ---- 行列 ---- */
const M4={
  persp(f,a,n,r){const t=1/Math.tan(f/2),k=1/(n-r);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(r+n)*k,-1,0,0,2*r*n*k,0])},
  ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])},
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  look(e,f,u){const z=[-f[0],-f[1],-f[2]],x=nrm(crs(u,z)),y=crs(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dt(x,e),-dt(y,e),-dt(z,e),1])},
  inv(m){const a=Array.from(m),n=4,r=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];const g=(A,c,w)=>A[c*4+w];
    for(let i=0;i<4;i++){let p=i;for(let k=i;k<4;k++)if(Math.abs(a[i*4+k])>Math.abs(a[i*4+p]))p=k;
      if(p!==i)for(let c=0;c<4;c++){[a[c*4+i],a[c*4+p]]=[a[c*4+p],a[c*4+i]];[r[c*4+i],r[c*4+p]]=[r[c*4+p],r[c*4+i]]}
      const d=a[i*4+i];for(let c=0;c<4;c++){a[c*4+i]/=d;r[c*4+i]/=d}
      for(let k=0;k<4;k++)if(k!==i){const f=a[i*4+k];for(let c=0;c<4;c++){a[c*4+k]-=f*a[c*4+i];r[c*4+k]-=f*r[c*4+i]}}}
    return new Float32Array(r)},
  trs(x,y,z,yaw){const c=Math.cos(yaw),s=Math.sin(yaw);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1])},
  id:new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
};
const dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};

/* ---- 頂点ライター ---- */
class Mesh{
  constructor(q=512){this.cap=q*4;this.n=0;this._a(new ArrayBuffer(this.cap*32));this.min=[1e9,1e9,1e9];this.max=[-1e9,-1e9,-1e9]}
  _a(b){this.b=b;this.f=new Float32Array(b);this.i8=new Int8Array(b);this.u8=new Uint8Array(b)}
  v(x,y,z,nx,ny,nz,r,g,b,a,u,w,l,fl,gs,sw,wh){
    if(this.n>=this.cap){this.cap*=2;const o=this.u8;this._a(new ArrayBuffer(this.cap*32));this.u8.set(o)}
    const i=this.n*8,j=this.n*32,f=this.f,k=this.u8;f[i]=x;f[i+1]=y;f[i+2]=z;this.i8[j+12]=nx*127;this.i8[j+13]=ny*127;this.i8[j+14]=nz*127;this.i8[j+15]=wh||0;
    k[j+16]=r*255;k[j+17]=g*255;k[j+18]=b*255;k[j+19]=a*255;f[i+5]=u;f[i+6]=w;k[j+28]=l;k[j+29]=fl;k[j+30]=gs*255;k[j+31]=sw*255;this.n++;
    const m=this.min,M=this.max;if(x<m[0])m[0]=x;if(x>M[0])M[0]=x;if(y<m[1])m[1]=y;if(y>M[1])M[1]=y;if(z<m[2])m[2]=z;if(z>M[2])M[2]=z}
  data(){return new Uint8Array(this.b,0,this.n*32)}
}
const Z4=[0,0,0,0];
const E={
  prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);
      if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p));
    const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]=gl.getUniformLocation(p,a.name)}return{p,u}},
  init(cv){
    gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)return false;
    this.cv=cv;this.pU=this.prog(UV,UF);this.pS=this.prog(UV,SF);this.pT=this.prog(TV,TF);this.pK=this.prog(KV,KF);this.pG=this.prog(GV,GF);this.pP=this.prog(PV,PF);
    this.maxQ=0;this.ib=gl.createBuffer();this.growIB(4096);
    this.kv=gl.createVertexArray();gl.bindVertexArray(this.kv);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(this.pK.p,'aP');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
    this.mkShadow();this.ref=null;this.u={};this.aniso=gl.getExtension('EXT_texture_filter_anisotropic');return true},
  growIB(q){if(q<=this.maxQ)return;while(this.maxQ<q)this.maxQ=Math.max(4096,this.maxQ*2);const n=this.maxQ,a=new Uint32Array(n*6);for(let i=0;i<n;i++){const v=i*4,k=i*6;a[k]=v;a[k+1]=v+1;a[k+2]=v+2;a[k+3]=v;a[k+4]=v+2;a[k+5]=v+3}
    gl.bindVertexArray(null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a,gl.STATIC_DRAW)},
  mkShadow(){const s=GFX.shadow;if(this.st)gl.deleteTexture(this.st);this.st=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.st);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,s,s,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    this.sf=this.sf||gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.st,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null)},
  mkRef(w,h){if(this.ref&&this.ref.w===w&&this.ref.h===h)return;if(this.ref){gl.deleteTexture(this.ref.t);gl.deleteRenderbuffer(this.ref.d);gl.deleteFramebuffer(this.ref.f)}
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer(),d=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.bindFramebuffer(gl.FRAMEBUFFER,null);this.ref={t,f,d,w,h}},
  /* 後処理: MSAA描画先 → 解決 → 光のにじみ(縮小・拡大) → 階調 */
  mkPost(w,h){const P=this.post;if(P&&P.w===w&&P.h===h&&P.ms===GFX.ms)return P;if(P){for(const t of P.tx){gl.deleteTexture(t.t);gl.deleteFramebuffer(t.f)}for(const r of P.rb)gl.deleteRenderbuffer(r);gl.deleteFramebuffer(P.f)}
    const tx=(w,h)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}};
    const sm=Math.min(GFX.ms,gl.getParameter(gl.MAX_SAMPLES)),f=gl.createFramebuffer(),c=gl.createRenderbuffer(),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,sm,gl.RGBA8,w,h);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,sm,gl.DEPTH_COMPONENT24,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);
    const res=tx(w,h),dn=[],up=[];let a=w>>1,b=h>>1;const all=[res];for(let i=0;i<6&&a>4&&b>4;i++){dn.push(tx(a,b));if(i)up.push(tx(dn[i-1].w,dn[i-1].h));a>>=1;b>>=1}all.push(...dn,...up);return this.post={ms:GFX.ms,mk:tx,w,h,f,rb:[c,d],res,dn,up,tx:all}},
  finish(P,out,night){let ao=null;if(this.aoOn!==0&&this.pj){if(!this.pA)this.pA=this.prog(PV,AF);this.depTex(P);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.res.f);gl.blitFramebuffer(0,0,P.w,P.h,0,0,P.w,P.h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
      if(!P.ao){P.ao=[P.mk(P.w>>1,P.h>>1),P.mk(P.w>>1,P.h>>1)];P.tx.push(...P.ao)}gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(this.pA.p);const u=this.pA.u,J=this.pj;gl.uniform1i(u.uDep,10);gl.uniform1i(u.uA,5);gl.uniform4f(u.uK,1/J[0],1/J[5],0,GFX.q<1?8:14);gl.uniform2f(u.uPr,J[10],J[14]);gl.uniform2f(u.uPx,1/P.ao[0].w,1/P.ao[0].h);gl.bindVertexArray(this.kv);gl.viewport(0,0,P.ao[0].w,P.ao[0].h);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,P.dt);
      gl.uniform1f(u.uMode,0);gl.bindFramebuffer(gl.FRAMEBUFFER,P.ao[0].f);gl.drawArrays(gl.TRIANGLES,0,3);gl.uniform1f(u.uMode,1);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,P.ao[0].t);gl.bindFramebuffer(gl.FRAMEBUFFER,P.ao[1].f);gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,null);ao=P.ao[1]}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.res.f);gl.blitFramebuffer(0,0,P.w,P.h,0,0,P.w,P.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(this.pP.p);const u=this.pP.u;gl.uniform1i(u.uA,5);gl.uniform1i(u.uB,6);gl.uniform1i(u.uC,7);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,ao?ao.t:null);gl.uniform1f(u.uAo,ao?1:0);gl.uniform1f(u.uN,night);const gr=this.gr||[1,1,1,0];gl.uniform4f(u.uGr,gr[0],gr[1],gr[2],gr[3]);gl.uniform1f(u.uGn,this.gn||0);gl.uniform1f(u.uBl,this.bl||0);gl.uniform1f(u.uDr,this.dr||0);const fl=this.fl||[0,0,1,0],fc=this.fc||[1,1,1];gl.uniform4f(u.uFl,fl[0],fl[1],fl[2],fl[3]);gl.uniform3f(u.uFc,fc[0],fc[1],fc[2]);gl.uniform1f(u.uSd,(this.sd=((this.sd||0)+1.37)%97));gl.bindVertexArray(this.kv);
    const go=(m,a,b,t,s)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.f:out);gl.viewport(0,0,t?t.w:P.w,t?t.h:P.h);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,a.t);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,b?b.t:a.t===P.res.t?P.dn[0]!==t?P.dn[0].t:null:null);gl.uniform1f(u.uMode,m);gl.uniform2f(u.uPx,1/s.w,1/s.h);gl.drawArrays(gl.TRIANGLES,0,3)};
    go(0,P.res,null,P.dn[0],P.res);for(let i=1;i<P.dn.length;i++)go(1,P.dn[i-1],null,P.dn[i],P.dn[i-1]);let last=P.dn[P.dn.length-1];for(let i=P.dn.length-2;i>=0;i--){go(2,P.dn[i],last,P.up[i],last);last=P.up[i]}go(3,P.res,last,null,P.res);gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,null);gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(null)},
  texArray(unit,size,canvases){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);const lv=Math.floor(Math.log2(size))+1;gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,gl.RGBA8,size,size,canvases.length);
    canvases.forEach((c,i)=>{if(c.length)return gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,c);const d=c.getContext('2d').getImageData(0,0,size,size);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(d.data.buffer))});
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(this.aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return t},
  tex2d(unit,c){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t},
  attribs(){gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,32,12);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,32,16);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,20);gl.enableVertexAttribArray(4);gl.vertexAttribIPointer(4,4,gl.UNSIGNED_BYTE,32,28)},
  upload(m){if(!m.n)return null;this.growIB(m.n/4);const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,m.data(),gl.STATIC_DRAW);this.attribs();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ib);gl.bindVertexArray(null);
    const c=[0,1,2].map(i=>(m.min[i]+m.max[i])/2),r=Math.hypot(...[0,1,2].map(i=>m.max[i]-c[i]));return{v,b,n:m.n/4*6,c,r}},
  free(g){if(g){gl.deleteVertexArray(g.v);gl.deleteBuffer(g.b)}},
  /* インスタンス: base=upload済みMesh, arr=[x,y,z,s, a,r,g,b]* */
  inst(base,arr){const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,base.b);this.attribs();const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
    for(const[l,o]of[[5,0],[6,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ib);gl.bindVertexArray(null);return{v,n:base.n,k:arr.length/8}},
  use(p,s){gl.useProgram(p.p);const u=p.u;const set=(k,f,...a)=>{if(u[k])gl[f](u[k],...a)};
    for(const k of['uSun','uSunC','uAmbS','uAmbG','uZen','uHor','uCam','uLampC'])set(k,'uniform3fv',s[k]);for(const k of['uNight','uTime','uFog','uCloud','uHz'])set(k,'uniform1f',s[k]);
    for(const k of['uBow','uHalo','uWx','uAq','uAp','uAf','uLo','uLp','uLg','uLn','uWs','uWd','uWc'])set(k,'uniform4fv',s[k]||Z4);set('uSM','uniformMatrix4fv',false,s.uSM);set('uLamp','uniform4fv',s.uLamp);set('uSh','uniform1i',0);set('uMat','uniform1i',1);set('uSign','uniform1i',2);set('uSplat','uniform1i',3);set('uRef','uniform1i',4);
    gl.vertexAttrib4f(5,0,0,0,1);gl.vertexAttrib4f(6,0,1,1,1);return u}
};
const frustum=m=>{const p=[];for(const[i,s]of[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){const a=m[3]+s*m[i],b=m[7]+s*m[4+i],c=m[11]+s*m[8+i],d=m[15]+s*m[12+i],l=Math.hypot(a,b,c);p.push([a/l,b/l,c/l,d/l])}return p};
const inFr=(P,c,r)=>{for(const p of P)if(p[0]*c[0]+p[1]*c[1]+p[2]*c[2]+p[3]<-r)return false;return true};
