/* ============================================================
   grass.js — 一本ずつの葉。屋外は地面から自動で生え、室内は株ごとに置く
   ============================================================ */
const GRV=`#version 300 es
${COMMON}
layout(location=0)in vec4 aB;layout(location=1)in vec2 aS; /* aB: 区画内の位置と乱数, aS: 左右と高さ */
layout(location=5)in vec4 iP;layout(location=6)in vec4 iR;
uniform mat4 uVP;uniform vec4 uMk;uniform float uInd,uOut,uFar;uniform highp sampler2D uGA,uGB;
out vec3 vP,vN,vC;out vec4 vL;
vec3 mk(vec2 w){ /* 高さ・草の濃さ・物の下か */
 float n=float(textureSize(uGA,0).x);vec2 q=(w-uMk.xy)/uMk.z*n-.5;ivec2 i=ivec2(floor(q));vec2 f=fract(q);if(i.x<1||i.y<1||i.x>int(n)-3||i.y>int(n)-3)return vec3(0);
 vec4 a=texelFetch(uGA,i,0),b=texelFetch(uGA,i+ivec2(1,0),0),c=texelFetch(uGA,i+ivec2(0,1),0),d=texelFetch(uGA,i+ivec2(1,1),0);vec4 h=vec4(a.r+a.g/255.,b.r+b.g/255.,c.r+c.g/255.,d.r+d.g/255.)*(255./256.*1.00392)*90.-10.;
 return vec3(mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y),min(min(a.b,b.b),min(c.b,d.b)),max(max(texelFetch(uGB,i,0).r,texelFetch(uGB,i+ivec2(1,1),0).r),max(texelFetch(uGB,i+ivec2(1,0),0).r,texelFetch(uGB,i+ivec2(0,1),0).r)));}
void main(){vec3 b;float h,w,yaw;vec3 col;float r=aB.z,r2=aB.w;gl_Position=vec4(2.,2.,2.,1.);vP=vN=vC=vec3(0);vL=vec4(0);
 if(uOut>.5){float s=iP.w,c4=iR.x;vec2 l=aB.xy-.5;l=c4<1.?l:c4<2.?vec2(-l.y,l.x):c4<3.?-l:vec2(l.y,-l.x);vec2 q=iP.xz+(l+.5)*s;vec3 m=mk(q);float D=length(vec3(q.x,m.x,q.y)-uCam);
  if(m.y<.25+r2*.5||m.z>.5||D>uFar)return;
  float n1=fbm(q*.05),pt=smoothstep(.50,.72,vn(q*.21+3.)*.65+vn(q*.9)*.35);
  h=mix(.055,.20,pt)*(.55+.9*r)*(.75+.5*vn(q*2.3));h*=1.-smoothstep(uFar*.72,uFar,D);h*=1.+step(.975,r2)*.9;
  w=mix(.0030,.0052,r2)*(1.+D*.17);b=vec3(q.x,m.x-.012,q.y);yaw=r*40.+r2*17.;
  col=mix(vec3(.150,.235,.050),vec3(.275,.330,.095),clamp(n1*1.25-.1+.35*(r2-.5),0.,1.));col=mix(col,vec3(.42,.38,.17),step(.90,fract(r*13.7))*.65);
 }else{float a=iR.x+aB.x*6.2832,rr=sqrt(aB.y)*(iP.w*.55+.10);b=iP.xyz+vec3(sin(a)*rr,-.01,cos(a)*rr);float D=length(b-uCam);h=iP.w*(.42+.72*r);w=mix(.0032,.0068,r2)*(.75+min(iP.w,1.6)*.9)*(1.+D*.10);yaw=r*40.+r2*17.;
  vec3 c=iR.yzw;c=c*c;col=c*mix(vec3(.62,.78,.42),vec3(1.12,1.02,.72),r2)*.92;}
 float t=aS.y;vec2 d=vec2(sin(yaw),cos(yaw)),sd=vec2(d.y,-d.x);
 /* 風: ゆっくり渡るうねりと細かなふるえ */float gu=vn(b.xz*.11-uTime*vec2(.55,.32)),wi=(uInd>.5?.10:.22+.75*smoothstep(.35,.8,gu))+.10*sin(uTime*(3.+r*2.)+b.x*3.+r2*9.);
 float ln=.28+.62*r2;vec2 of=d*ln*h*t*t+vec2(.86,.50)*wi*h*t*t*.75;
 /* 踏み分け */vec2 fv=b.xz-uCam.xz;float fd=length(fv);if(abs(uCam.y-1.6-b.y)<1.2){float ps=1.-smoothstep(.12,.55,fd);of+=fv/(fd+.01)*ps*h*t*.9;h*=1.-ps*.45;}
 float ln2=min(dot(of,of)/(h*h+1e-5),.8);vec3 p=b+vec3(of.x,h*t*sqrt(1.-ln2*.75),of.y);
 vec3 V=normalize(p-uCam);vec2 vs=normalize(vec2(-V.z,V.x)+1e-4);if(dot(vs,sd)<0.)vs=-vs;sd=normalize(mix(sd,vs,.55)); /* 薄い側を向けた葉も線になって消えないようにする */
 float ww=w*(1.-pow(t,1.7));p.xz+=sd*aS.x*ww;vec3 N=normalize(vec3(-d.x*.55*0.+sd.x*aS.x*.55-d.x*t*.5,1.,sd.y*aS.x*.55-d.y*t*.5));
 vP=p;vN=N;vC=mix(col*mix(.55,1.18,t)*(uOut>.5||uInd<.5?mix(vec3(1.),vec3(.80,1.34,.50),uWx.z):vec3(1.)),vec3(.85,.88,.92),uWx.y*smoothstep(.25,.9,t)*(uOut>.5||uInd<.5||uWx.w>.5?1.:0.));float ao=mix(uOut>.5?.38:.30,1.,smoothstep(0.,.75,t));float sh=1.;if(uInd<.5)sh=shadow(p,vec3(0,.6,0),0.)*cshade(p.xz);vL=vec4(ao,sh,t,r2);gl_Position=uVP*vec4(p,1.);}`;
const GRF=`#version 300 es
${COMMON}
uniform float uInd;in vec3 vP,vN,vC;in vec4 vL;out vec4 o;
void main(){vec3 V=normalize(vP-uCam),N=normalize(vN);vec3 a=vC;float bk=pow(max(dot(V,uSun),0.),3.);vec3 L;
 if(uInd<.5){float nl=max(dot(N,uSun)*.75+.25,0.);L=a*(mix(uAmbG,uAmbS,.80)*vL.x+uSunC*nl*vL.y*mix(.55,1.,vL.x)+lamps(vP,vec3(0,1,0)));L+=a*vec3(1.25,1.15,.45)*uSunC*(.16+1.05*bk)*vL.y*vL.x;
  vec3 R=reflect(V,normalize(N+vec3(0,.2,0)));L+=uSunC*pow(max(dot(R,uSun),0.),22.)*.07*vL.y*vL.z;L+=uAmbS*.035*vL.z*pow(1.-max(-dot(V,N),0.),3.);}
 else{vec3 inl=mix(vec3(.60,.69,.84),vec3(1.0,.88,.70),uNight)*.80;if(uAq.a>0.)inl=mix(inl,uAq.rgb*.88,uAq.a);L=a*inl*vL.x*1.12;if(uWd.w>0.){float w=winL(vP,uWd.xyz,.02);L+=a*uWc.rgb*uWd.w*w*(.95+vec3(1.2,1.1,.5)*1.1*pow(max(dot(V,uWd.xyz),0.),2.))*vL.x;}if(vP.y<uAp.z)L+=a*uAq.rgb*caus(vP.xz*.6)*uAp.y*.5;}
 o=enc(fogged(L,vP));}`;
/* 物の下を抜くための写し */
const GOF=`#version 300 es
precision highp float;precision highp int;uniform highp sampler2D uGA;in vec3 vP;flat in uvec4 vM;out vec4 o;
void main(){if((vM.y&8u)!=0u)discard;vec4 a=texelFetch(uGA,ivec2(gl_FragCoord.xy),0);float h=(a.r+a.g/255.)*90.-10.;if(vP.y<h-.05||vP.y>h+1.5)discard;o=vec4(1);}`;
W3.bladeMesh=function(n,seg,tuft,seed){const R=rng(seed),v=[],ix=[];let q=0;const g=Math.ceil(Math.sqrt(n));const cells=[];for(let i=0;i<n;i++)cells.push([(i%g+R())/g,((i/g|0)+R())/g]);for(let i=n-1;i>0;i--){const j=R()*(i+1)|0;[cells[i],cells[j]]=[cells[j],cells[i]]}
  for(let i=0;i<n;i++){const a=tuft?R():cells[i][0],b=tuft?R():cells[i][1],r=R(),r2=R();for(let s=0;s<seg;s++){const t=s/seg;v.push(a,b,r,r2,-1,t,a,b,r,r2,1,t)}v.push(a,b,r,r2,0,1);for(let s=0;s<seg;s++){const k=q+s*2;if(s<seg-1)ix.push(k,k+1,k+2,k+2,k+1,k+3);else ix.push(k,k+1,k+2)}q+=seg*2+1}
  const vb=gl.createBuffer();gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);const eb=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.STATIC_DRAW);return{vb,eb,n:ix.length,per:ix.length/n}};
const grVAO=(m,b)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16);gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of[[5,0],[6,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.eb);gl.bindVertexArray(null);return v};
W3.grInit=function(){if(this.gr)return this.gr;const G=this.gr={};G.p=E.prog(GRV,GRF);G.o=E.prog(UV,GOF);const L=[[1750,3],[3000,2],[3400,1]];G.lod=L.map(([n,s],i)=>{const m=this.bladeMesh(n,s,0,11+i),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,160*32,gl.DYNAMIC_DRAW);return{m,b,v:grVAO(m,b),a:new Float32Array(160*8),k:0}});G.tn=this.bladeMesh(14,3,1,31);G.tf=this.bladeMesh(9,2,1,33);
  const N=G.N=GFX.q<1?768:1024;const mk=()=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f}};G.A=mk();G.B=mk();G.C=mk();return G};
/* 株の並びを 9m 区画に分けて送る */
W3.tuft=function(a){if(!a||!a.length)return null;const G=this.grInit(),M=new Map();for(let i=0;i<a.length;i+=8){const k=Math.floor(a[i]/9)+':'+Math.floor(a[i+2]/9);let c=M.get(k);if(!c)M.set(k,c=[]);for(let j=0;j<8;j++)c.push(a[i+j])}
  return[...M.values()].map(c=>{const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<c.length;i+=8)for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],c[i+j]);mx[j]=Math.max(mx[j],c[i+j]+(j===1?c[i+3]:0))}const b=gl.createBuffer();gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(c),gl.STATIC_DRAW);const C=[0,1,2].map(j=>(mn[j]+mx[j])/2);return{b,near:grVAO(G.tn,b),far:grVAO(G.tf,b),k:c.length/8,c:C,r:Math.hypot(...[0,1,2].map(j=>mx[j]-C[j]))+.6}})};
W3.tuftFree=function(l){for(const t of l||[]){gl.deleteVertexArray(t.near);gl.deleteVertexArray(t.far);gl.deleteBuffer(t.b)}};
const GRR=()=>GFX.gr;
/* 足もと一帯の地面を真上から写す */
R3.grassMask=function(S,p){if(p[1]<-30||!W3.ready)return;const G=W3.grInit(),R=GRR()+9,x=Math.round(p[0]/8)*8,z=Math.round(p[2]/8)*8,key=R+','+x+','+z+','+W3.fac.reduce((a,g)=>a+(g.io?g.f.x|0:0),0);if(p[1]>H(p[0],p[2])+45){G.off=1;return}G.off=0;if(G.key===key)return;G.key=key;G.mk=[x-R,z-R,2*R,0];
  const VP=new Float32Array([1/R,0,0,0, 0,0,1/300,0, 0,1/R,0,0, -x/R,-z/R,0,1]);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,G.N,G.N);gl.clearColor(0,0,0,0);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,G.A.f);gl.clear(gl.COLOR_BUFFER_BIT);let u=E.use(E.pT,S);this.tuni(u,VP,0,2);for(const t of W3.ter)if(Math.abs(t.c[0]-x)<R+t.r&&Math.abs(t.c[2]-z)<R+t.r&&t.r<1000){gl.bindVertexArray(t.v);gl.drawElements(gl.TRIANGLES,t.n,gl.UNSIGNED_INT,0)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,G.B.f);gl.clear(gl.COLOR_BUFFER_BIT);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,G.A.t);u=E.use(G.o,S);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uModel,false,M4.id);gl.uniform1i(u.uGA,7);for(const g of W3.fac)if(g.f.y>-30)for(const m of[g.o,g.io,g.w])if(m&&Math.abs(m.c[0]-x)<R+m.r&&Math.abs(m.c[2]-z)<R+m.r){gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)}
  /* 屋根の高さ(雨と雪をさえぎる) */gl.bindFramebuffer(gl.FRAMEBUFFER,G.C.f);gl.clear(gl.COLOR_BUFFER_BIT);if(!G.r)G.r=E.prog(UV,GOF.replace('if(vP.y<h-.05||vP.y>h+1.5)discard;o=vec4(1);','if(vP.y<h+1.9)discard;o=vec4(clamp((vP.y+10.)/90.,0.,1.));'));u=E.use(G.r,S);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uModel,false,M4.id);gl.uniform1i(u.uGA,7);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);for(const g of W3.fac)if(g.f.y>-30)for(const m of[g.o])if(m&&Math.abs(m.c[0]-x)<R+m.r&&Math.abs(m.c[2]-z)<R+m.r){gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)}gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST)};
R3.grass=function(VP,S,FR,p,under){const G=W3.grInit(),q=GFX.gd<1?Math.max(.45,GFX.gd):1;let n=0;const u=E.use(G.p,S);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform1i(u.uGA,7);gl.uniform1i(u.uGB,8);
  /* 室内・植え込みの株 */gl.uniform1f(u.uOut,0);const deep=p[1]<-30;const tuft=(l,ind)=>{for(const t of l||[]){const d=Math.hypot(t.c[0]-p[0],t.c[1]-p[1],t.c[2]-p[2])-t.r;if(d>(ind?46:90)*q||!inFr(FR,t.c,t.r))continue;const far=d>9*q,m=far?G.tf:G.tn;gl.uniform1f(u.uInd,ind);const k=m.per*Math.max(3,Math.round((far?9:14)*(q<1?.75:1)*(d>26?.6:1)));gl.bindVertexArray(far?t.far:t.near);gl.drawElementsInstanced(gl.TRIANGLES,Math.round(k),gl.UNSIGNED_INT,0,t.k);n+=k/3*t.k}};
  for(const g of W3.fac){if((g.f.y<-30)!==deep)continue;if(g.tf)tuft(g.tf,0);if(g.itf)tuft(g.itf,1)}if(!deep&&!under)tuft(W3.wild,0);
  if(deep||under||G.off||!G.mk){gl.bindVertexArray(null);return n}
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,G.A.t);gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,G.B.t);gl.uniform4fv(u.uMk,G.mk);gl.uniform1f(u.uOut,1);gl.uniform1f(u.uInd,0);const F=GRR();gl.uniform1f(u.uFar,F);for(const l of G.lod)l.k=0;
  const tile=(x,z,s,lv)=>{const dx=Math.max(x-p[0],0,p[0]-x-s),dz=Math.max(z-p[2],0,p[2]-z-s),d=Math.hypot(dx,dz);if(d>F)return;const h=H(x+s/2,z+s/2);if(!inFr(FR,[x+s/2,h,z+s/2],s*.75+.8))return;const dd=Math.hypot(d,Math.max(0,p[1]-h-1.6));if(lv===2&&dd<22*q||lv===1&&dd<8.5*q){const t=s/2;for(let i=0;i<4;i++)tile(x+(i&1)*t,z+(i>>1)*t,t,lv-1);return}const l=G.lod[lv];if(l.k>=160)return;const r=(Math.imul(x*7+13,z*13+7)>>>4)&3;l.a.set([x,0,z,s,r+.5,0,0,0],l.k*8);l.k++};
  const x0=Math.floor((p[0]-F)/16)*16,z0=Math.floor((p[2]-F)/16)*16;for(let x=x0;x<p[0]+F;x+=16)for(let z=z0;z<p[2]+F;z+=16)tile(x,z,16,2);
  for(const l of G.lod)if(l.k){gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,l.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,l.a.subarray(0,l.k*8));gl.bindVertexArray(l.v);const c=Math.round(l.m.n/l.m.per*GFX.gd)*l.m.per;gl.drawElementsInstanced(gl.TRIANGLES,c,gl.UNSIGNED_INT,0,l.k);n+=c/3*l.k}
  gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindVertexArray(null);return n};
