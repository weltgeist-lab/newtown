/* ============================================================
   water.js — 水面: 波・屈折・深さによる色・画面空間の映り込み
   ============================================================ */
const WLIB=`
uniform sampler2D uScn,uDep;uniform mat4 uVPw;uniform vec4 uScr;uniform vec2 uPr;uniform vec4 uRip[8];
vec3 unt(vec3 s){vec3 y=pow(min(s,vec3(.985)),vec3(2.2));vec3 a=2.51-2.43*y,b=.03-.59*y;return(-b+sqrt(b*b+4.*a*.14*y))/(2.*a)/.70;}
float lin(vec2 u){return uPr.y/(texture(uDep,u).r*2.-1.+uPr.x);}
/* 尖った山と広い谷をもつ波の重ね合わせ。戻り値は傾き */
vec2 waves(vec2 p,float t,float f0,float D){vec2 g=vec2(0);float a=1.,f=f0,sp=1.25,s=0.,it=0.;for(int i=0;i<11;i++){vec2 d=vec2(sin(it),cos(it));float x=dot(d,p)*f+t*sp,w=exp(sin(x)-1.),dx=w*cos(x);p-=d*dx*a*.30/f0*.6;float k=a/(1.+D*f*.022);g+=d*dx*k;s+=a;a*=.80;f*=1.22;sp*=1.07;it+=1232.399963;}return g/s;}
vec2 rings(vec2 p){vec2 g=vec2(0);for(int i=0;i<8;i++){float a=uTime-uRip[i].z;if(uRip[i].w<=0.||a<0.||a>3.2)continue;vec2 d=p-uRip[i].xy;float r=length(d)+1e-3,e=r-a*.95;g+=d/r*sin(e*19.)*exp(-e*e*14.)*exp(-a*1.5)*uRip[i].w*smoothstep(0.,.25,a);}return g;}
vec4 ssr(vec3 p,vec3 R){float st=.16,t=.05+.16*h21(gl_FragCoord.xy*.37+fract(uTime)*0.);vec3 q=p;int n=int(uScr.z);for(int i=0;i<24;i++){if(i>=n)break;float t0=t;t+=st;st*=uScr.w;q=p+R*t;vec4 c=uVPw*vec4(q,1.);if(c.w<.06)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float dz=c.w-lin(u);
  if(dz>0.&&dz<st*1.3+.12){float a=t0,b=t;for(int j=0;j<5;j++){float m=(a+b)*.5;c=uVPw*vec4(p+R*m,1.);u=c.xy/c.w*.5+.5;if(c.w>lin(u))b=m;else a=m;}vec2 e=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(0.),vec2(.10),1.-u);return vec4(unt(texture(uScn,u).rgb),e.x*e.y);}}return vec4(0.);}
`;
const VF=`#version 300 es
${COMMON}
${WLIB}
in vec3 vP,vN;in vec4 vC;in vec2 vU;flat in uvec4 vM;out vec4 o;
void main(){vec3 p=vP,V=p-uCam;float D=length(V);V/=D;vec3 N=normalize(vN);float ind=(vM.y&1u)!=0u?1.:0.;vec2 s0=gl_FragCoord.xy/uScr.xy;float wd=uPr.y/(gl_FragCoord.z*2.-1.+uPr.x),z0=lin(s0);
 bool aq=ind>.5&&uAq.a>.01;vec3 amb=ind>.5?(aq?uAq.rgb:vec3(.75,.82,.82)*(1.-.4*uNight)):uAmbS+uSunC*.25;
 if(abs(N.y)<.6){ /* 落ちる水 */
  vec3 T=normalize(cross(vec3(0,1,0),N));float x=dot(p,T),y=p.y;float a=vn(vec2(x*7.+vn(vec2(x*2.,y*.8+uTime*2.))*1.2,y*1.1+uTime*4.2)),b=vn(vec2(x*21.,y*2.3+uTime*6.5)),st=smoothstep(.52,.90,a*.62+b*.48);
  vec2 u=clamp(s0+(vec2(a,b)-.5)*.045/(1.+D*.12),.002,.998);if(lin(u)<wd)u=s0;vec3 c=unt(texture(uScn,u).rgb)*vec3(.88,.95,.95)+amb*.05;float F=.03+.6*pow(1.-abs(dot(V,N)),4.);vec3 R=reflect(V,normalize(N+T*(a-.5)*.6));c=mix(c,ind>.5?amb*.7:sky(vec3(R.x,abs(R.y),R.z)),F);c=mix(c,amb*1.05,st*.55);o=vec4(tone(ind>.5?c:fogged(c,p)),0.);return;}
 vec2 g=waves(p.xz+vec2(3.7,1.3),uTime*(ind>.5?.75:1.),ind>.5?1.35:1.1,D)*(ind>.5?.115:.17)+rings(p.xz)*.10;
 if(uCam.y<p.y){ /* 水中から見上げる: 臨界角の内側だけ外が見える */
  vec3 n=normalize(vec3(g.x*1.6,1.,g.y*1.6));float k=abs(dot(V,n)),w=smoothstep(.60,.74,k);vec2 u=clamp(s0+g*.22,.002,.998);vec3 c=mix((aq?uAf.rgb:amb*vec3(.1,.35,.4))*.8,unt(texture(uScn,u).rgb)*vec3(.85,1.05,1.03),w)+amb*caus(p.xz*.42+g*2.)*(.12+.9*w);o=vec4(tone(fogged(c,p)),0.);return;}
 vec3 n=normalize(vec3(-g.x,1.,-g.y));float cs=max(dot(-V,n),0.),F=.02+.98*pow(1.-cs,5.);
 /* 屈折 */float th0=max(z0-wd,0.)*D/wd;vec2 of=vec2(dot(g,normalize(vec2(-V.z,V.x)+1e-4)),dot(g,normalize(V.xz+1e-4)))*min(th0*1.4,1.)*.62/(1.+D*.42);vec2 u=clamp(s0+of,.002,.998);float z1=lin(u);if(z1<wd){u=s0;z1=z0;}float th=min(max(z1-wd,0.)*D/wd,40.);
 vec3 rf=unt(texture(uScn,u).rgb);float dk=aq?uAf.w:0.;vec3 ext=ind>.5?mix(vec3(.55,.10,.13),vec3(1.5,.34,.36),dk):vec3(.62,.15,.17);vec3 sc=aq?uAq.rgb*mix(vec3(.10,.40,.38),vec3(.02,.26,.29),dk):amb*vec3(.10,.36,.40);
 vec3 tr=exp(-ext*th);rf=rf*tr+sc*(1.-tr)*(ind>.5?1.:.8);
 /* 反射 */vec3 R=reflect(V,n);R.y=max(abs(R.y),.004);R=normalize(R);vec3 en;if(ind>.5){en=amb*mix(vec3(.40,.44,.46),vec3(.66,.70,.71),smoothstep(0.,.7,R.y));if(aq){en+=ceilL(p,R,.35)*1.6;if(uWd.w>0.)en+=uWc.rgb*winL(p,R,.03)*1.3;}}else en=sky(R);
 vec4 h=ssr(p,R);en=mix(en,h.rgb,h.a);
 vec3 c=mix(rf,en,F);
 if(ind<.5){float sh=shadow(p,vec3(0,1,0),0.)*cshade(p.xz);c+=uSunC*pow(max(dot(R,uSun),0.),420.)*4.*sh;for(int i=0;i<8;i++){if(uLamp[i].w<=0.)continue;c+=uLampC*uLamp[i].w*pow(max(dot(R,normalize(uLamp[i].xyz-p)),0.),220.)*1.2;}}
 else if(uWd.w>0.)c+=uWc.rgb*winL(p,vec3(uWd.xyz),.02)*pow(max(dot(R,normalize(uWd.xyz)),0.),160.)*2.;
 c+=amb*.10*(1.-smoothstep(.0,.05,th0))*step(.0005,th0);
 o=enc(ind>.5&&uAp.x<=0.?c:fogged(c,p));}`;
const WF2=`#version 300 es
${COMMON}
${WLIB}
uniform sampler2D uRef;uniform float uPlanar;in vec4 vP;out vec4 o;
void main(){vec3 p=vP.xyz,V=p-uCam;float D=length(V);V/=D;vec2 q=p.xz,s0=gl_FragCoord.xy/uScr.xy;float wd=uPr.y/(gl_FragCoord.z*2.-1.+uPr.x),z0=lin(s0);float dp=vP.w;
 float gust=smoothstep(.32,.72,fbm(q*.017+uTime*vec2(.022,.012))),am=mix(.35,1.,gust)*mix(.45,1.,smoothstep(0.,.5,dp));
 vec2 g=waves(q,uTime*1.05,.62,D)*.20*am;g+=(vec2(vn(q*5.3+uTime*.9),vn(q*5.3+31.-uTime*.8))-.5)*.10*am/(1.+D*.05);g+=rings(q)*.1;
 vec3 n=normalize(vec3(-g.x,1.,-g.y));float cs=max(dot(-V,n),0.);cs=max(cs,.035+.05*am*smoothstep(20.,160.,D));float F=.02+.98*pow(1.-cs,5.);
 float th0=max(z0-wd,0.)*D/wd;vec2 of=vec2(dot(g,normalize(vec2(-V.z,V.x)+1e-4)),dot(g,normalize(V.xz+1e-4)))*min(th0,1.)*.5/(1.+D*.35);vec2 u=clamp(s0+of,.002,.998);float z1=lin(u);if(z1<wd){u=s0;z1=z0;}float th=min(max(z1-wd,0.)*D/wd,60.);
 float li=.35+.65*cshade(q);vec3 sc=mix(vec3(.035,.17,.185),vec3(.012,.080,.125),dp)*(uAmbS+uSunC*.42*li);vec3 tr=exp(-vec3(.75,.26,.24)*th);vec3 rf=unt(texture(uScn,u).rgb)*tr+sc*(1.-tr);
 /* 逆光で波の背が透ける */rf+=uSunC*vec3(.02,.10,.09)*pow(max(dot(V,uSun),0.),4.)*clamp(length(g)*5.,0.,1.)*li*.6*dp;
 vec3 R=reflect(V,n);R.y=abs(R.y)+.01;R=normalize(R);vec3 en=sky(R);
 if(uPlanar>.5){vec2 s=s0+vec2(of.x*0.,0.)+vec2(dot(g,normalize(vec2(-V.z,V.x)+1e-4))*.055,(g.y*V.z+g.x*V.x)*.13);vec3 a=unt(texture(uRef,clamp(s,.002,.998)).rgb),b=unt(texture(uRef,clamp(s+vec2(.0,.012+.02*am),.002,.998)).rgb);en=mix(mix(a,b,.42),en,.06);}else{vec4 h=ssr(p,R);en=mix(en,h.rgb,h.a);}
 vec3 c=mix(rf,en,F);float sh=shadow(p,vec3(0,1,0),0.)*cshade(q);float e=mix(700.,140.,smoothstep(10.,220.,D));c+=uSunC*pow(max(dot(R,uSun),0.),e)*mix(6.,1.5,smoothstep(10.,220.,D))*sh;
 for(int i=0;i<8;i++){if(uLamp[i].w<=0.)continue;vec3 l=normalize(uLamp[i].xyz-p);c+=uLampC*uLamp[i].w*pow(max(dot(R,l),0.),90.)*.7;}
 /* 岸に寄せる薄い泡 */float fo=(1.-smoothstep(.0,.35,th0))*smoothstep(.45,.75,vn(q*3.1+uTime*.3)*.6+vn(q*9.-uTime*.5)*.5+.12*sin(uTime*.9+th0*14.));c=mix(c,(uAmbS+uSunC*.4*sh)*.75,fo*.35);
 o=enc(fogged(c,p));o.a*=.8;}`;
W3.rip=[];
W3.ripple=function(x,z,a){this.rip.push([x,z,ST.clock,a]);if(this.rip.length>8)this.rip.shift()};
/* 描いた景色を写し取り、屈折と映り込みの元にする */
E.depTex=function(P){if(!P.dt){P.dt=gl.createTexture();gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,P.dt);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,P.w,P.h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,P.res.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,P.dt,0);P.tx.push({t:P.dt,f:null})}};
E.grab=function(P){this.depTex(P);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,P.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.res.f);gl.blitFramebuffer(0,0,P.w,P.h,0,0,P.w,P.h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,P.f);
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,P.res.t);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,P.dt)};
R3.wuni=function(u,VP,PJ,w,h){gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uVPw,false,VP);gl.uniform1i(u.uScn,9);gl.uniform1i(u.uDep,10);const n=GFX.ss;gl.uniform4f(u.uScr,w,h,n,n<8?1.9:n<11?1.62:n<16?1.42:1.22);gl.uniform2f(u.uPr,PJ[10],PJ[14]);const a=new Float32Array(32);W3.rip.forEach((r,i)=>a.set(r,i*4));gl.uniform4fv(u.uRip,a)};
R3.water=function(VP,PJ,S,FR,cam,w,h,refl,under,PO){const wet=[];for(const g of W3.fac){if((g.f.y<-30)!==(cam.p[1]<-30))continue;for(const m of[g.iw,g.w])if(m&&inFr(FR,m.c,m.r)&&Math.hypot(m.c[0]-cam.p[0],m.c[2]-cam.p[2])-m.r<(GFX.q<1?260:520))wet.push(m)}const lake=!under&&cam.p[1]>-30&&(inFr(FR,[0,0,0],155)||inFr(FR,W3.streamC,W3.streamR));if(!wet.length&&!lake)return;
  if(!E.pV){E.pV=E.prog(UV,VF);E.pW=E.prog(WV,WF2)}E.grab(PO);gl.disable(gl.BLEND);
  if(lake){const u=E.use(E.pW,S);this.wuni(u,VP,PJ,w,h);gl.uniform1f(u.uPlanar,refl?1:0);gl.bindVertexArray(W3.lake.v);gl.drawElements(gl.TRIANGLES,W3.lake.n,gl.UNSIGNED_INT,0);gl.uniform1f(u.uPlanar,0);gl.bindVertexArray(W3.stream.v);gl.drawElements(gl.TRIANGLES,W3.stream.n,gl.UNSIGNED_INT,0)}
  if(wet.length){const u=E.use(E.pV,S);this.wuni(u,VP,PJ,w,h);gl.uniformMatrix4fv(u.uModel,false,M4.id);for(const m of wet){gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)}}
  gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,null);gl.enable(gl.BLEND)};
