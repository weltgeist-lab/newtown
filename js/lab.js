/* ============================================================
   lab.js — 環境実験棟(F09)。窓のない棟の中に、街の部分を原寸で置いた七つの室。
   光: 1m升の空間図(開口・天井高・台の高さ)に対し、面光源の直接光+遮蔽+一回の
   照り返しを頂点ごとに計算して焼き付ける。床は半透明にして、上下反転した
   同じ部屋を下に描くことで、濡れた床の映り込みをつくる。
   ============================================================ */
const LAB={X:30,Z:22,W:60,D:44,
  rooms:[ // x0,z0,x1,z1,高さ,室番号
    [-3,14,3,22,3,1],[-28,10,28,14,6,1],
    [12,-6,28,8,8,2],[18,8,20,10,3,2],
    [-8,-8,8,8,7,3],[-1,8,1,10,3,3],
    [-14,-21,14,-10,5,4],[3,-10,5,-8,3,4],
    [-28,-6,-12,8,4,5],[-22,8,-20,10,3,5],
    [-28,-21,-18,-10,7,6],[-24,-10,-22,-6,3,6],[-18,-16,-14,-14,3,6],
    [18,-21,28,-10,5,7],[26,-10,28,-6,3,7],[14,-16,18,-14,3,7]],
  sky:[ // 天窓: x0,z0,x1,z1,強さ,格子
    [-27,10,27,11,3.0,1],[27,-5,28,7,2.3,1],[-4,-18,4,-13,1.35,0],[-28,-5,-27,7,2.4,1],[-13,-5,-12,5,1.6,1],[-28,-20,-26,-12,2.6,1],[19,-20,27,-11,.95,0]],
  low:[ // 台: x0,z0,x1,z1,高さ
    [-5,-20,5,-11,1],[-25,-4,-24,6,2],[-21,-4,-20,6,2],[-17,-4,-16,4,2],[-8,3,8,4,.15],[-8,-4,8,-3,.15],[-20,-21,-18,-10,.3],[-28,-11,-18,-10,.3]],
  tint:{1:[.86,.97,.91],2:[.66,.82,1.0],3:[.80,.93,.78],4:[.84,.95,.98],5:[.99,.96,.84],6:[.66,.93,.93],7:[.90,.99,.94]},
  build(){if(this.h)return;const n=this.W*this.D;this.h=new Float32Array(n);this.l=new Float32Array(n);this.s=new Float32Array(n);this.id=new Uint8Array(n);const fill=(A,[a,b,c,d],v)=>{for(let x=a;x<c;x++)for(let z=b;z<d;z++)A[(z+this.Z)*this.W+x+this.X]=v};for(const r of this.rooms){fill(this.h,r,r[4]);fill(this.id,r,r[5])}for(const r of this.sky)fill(this.s,r,r[4]);for(const r of this.low)fill(this.l,r,r[4])},
  c(x,z){x=Math.floor(x)+this.X;z=Math.floor(z)+this.Z;return x<0||z<0||x>=this.W||z>=this.D?-1:z*this.W+x},
  room(x,z){this.build();const i=this.c(x,z);return i<0?0:this.id[i]},
  vis(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,d=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(d/.42));for(let i=1;i<n;i++){const t=i/n,c=this.c(ax+dx*t,az+dz*t),y=ay+dy*t;if(c<0||!this.h[c]||y>this.h[c]+.02||y<this.l[c]-.02)return 0}return 1},
  sun:nrm([.62,1.0,.36])};
/* 部屋ごとの色調。街全体に「記録の色調」をかけることもできる */
function labTone(p,snap){const f=FACI.F09,[a,b]=f.toL(p[0],p[2]);let T=[1,1,1,0],g=0;const y=p[1]-f.y;if(Math.abs(a)<30&&Math.abs(b)<22.6&&y<9){const r=LAB.room(a,Math.min(b,21.9));if(r){const t=LAB.tint[r],k=clamp((22.6-b)/5,0,1);T=[...t,.9*k];g=.085*k}}if(!T[3]&&typeof ST!=='undefined'&&ST.tone){T=[.80,.95,.93,.88];g=.075}
  if(snap||!E.gr){E.gr=T;E.gn=g;return}const k=.07;if(E.gr[3]<.02&&T[3])E.gr=[T[0],T[1],T[2],E.gr[3]];else if(!T[3])T=[E.gr[0],E.gr[1],E.gr[2],0];E.gr=E.gr.map((v,i)=>lerp(v,T[i],k));E.gn=lerp(E.gn||0,g,k)}

BUILD.F09={
  ext(k){const M=mt(TL.GRID,hx('#e8ebe4'),1,.1);k.wall('x',23.6,-32,32,0,9.6,.8,M,[{a:0,w:2.8,h:2.8,k:'auto'}]);k.box(-32,-.6,-24,-31.2,9.6,23.3,M);k.box(31.2,-.6,-24,32,9.6,23.3,M);k.box(-32,-.6,-24,32,9.6,-23.2,M);k.col(-32,0,-24,-31.2,9.6,23.3,'w');k.col(31.2,0,-24,32,9.6,23.3,'w');k.col(-32,0,-24,32,9.6,-23.2,'w');k.box(-32,9.2,-24,32,9.6,24,MT.roof||M);k.box(-32.1,9.6,-24.1,32.1,10,24.1,MT.pearl);
    k.floor(-2,21.8,2,25.6,.15);k.box(-2.4,-.3,21.9,2.4,.15,25.4,MT.concL);k.box(-2.6,3.4,24,2.6,3.55,26,MT.pearl,{bot:1});for(const s of[-1,1])k.box(s>0?1.5:-1.9,.15,21.95,s>0?1.9:-1.5,3.2,23.2,M),k.col(s>0?1.5:-3,0,21.9,s>0?3:-1.5,3.2,23.3,'w');k.box(-1.6,2.95,21.95,1.6,3.2,23.2,M,{bot:1});
    for(const[a,b,c,d]of LAB.sky){k.box(a-.3,10,b-.3,c+.3,10.9,d+.3,MT.pearl);k.box(a-.1,10.3,b-.4,c+.1,10.75,d+.4,{...MT.gblk,c:[.8,.9,.86],f:FL.NIGHT})}for(let i=0;i<7;i++)k.box(-28+i*3.2,1.2,23.98,-27.4+i*3.2,1.35,24.06,MT.dark);
    k.at(5.4,0,26,0,q=>{q.sign('n:F09',0,1.2,0,0,2.6,.585,{n:1});for(const e of[-1,1])q.cb(e*1.1,0,-.05,.06,1,.06,MT.steel);q.col(-1.3,0,-.1,1.3,1.5,.1)});k.at(-5.2,0,26,0,q=>{q.sign('g:F09',0,1.3,0,0,.82,1.1,{n:1,doc:'lab',label:'使用簿を読む'});for(const e of[-1,1])q.cb(e*.38,0,-.05,.05,1.85,.05,MT.steel);q.col(-.4,0,-.1,.4,1.8,.05)});k.lamps.push([0,3,25.4,1.1])},

  int(k){LAB.build();const L=LAB,{h,l,s}=L,FY=.15,fast=window.LABFAST;const B=66,MB={...mt(TL.GRID,[.96,.98,.96],1),f:B},Q=k.quad;
    const RX=(x,y,z)=>[x,y+FY,z];
    /* 当たり: 閉じた升を帯にまとめる */k.floor(-30,-22,30,22,FY);const solid=(x,z)=>{const c=L.c(x+.5,z+.5);return c<0||!h[c]},touch=(x,z)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(!solid(x+a,z+b))return 1;return 0};for(let z=-22;z<22;z++){let a=null;for(let x=-30;x<=30;x++){const on=x<30&&solid(x,z)&&touch(x,z);if(on&&a===null)a=x;if(!on&&a!==null){k.col(a,FY,z,x,9,z+1,'w');a=null}}}
    for(const[a,b,c,d,y]of L.low){k.floor(a,b,c,d,FY+y);if(y>.6)k.col(a,FY,b,c,FY+y,d,'f')}
    if(fast){const n=k.quad;k.quad=()=>{};props();k.quad=n;return}
    /* 光源の標本 */const S=[];for(const[a,b,c,d,I]of L.sky){const nx=Math.max(1,Math.round((c-a)/2.2)),nz=Math.max(1,Math.round((d-b)/2.2)),A=(c-a)*(d-b)/nx/nz;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=lerp(a,c,(i+.5)/nx),z=lerp(b,d,(j+.5)/nz);S.push([x,h[L.c(x,z)]-.03,z,0,-1,0,I*A*.42])}}
    S.push([20,3.75,-3.9,0,0,1,17]);S.push([-3.2,4.1,-1,0,0,0,7.5]);S.push([6.55,1.2,-6.6,0,0,1,2.6]);S.push([-14.5,1.2,6.2,0,0,0,2.6]);S.push([-26.8,2.75,-17.1,0,0,0,1.6]);
    const direct=(x,y,z,a,b,c)=>{let e=0;for(const q of S){const dx=q[0]-x,dy=q[1]-y,dz=q[2]-z,d2=dx*dx+dy*dy+dz*dz;if(d2>900)continue;const d=Math.sqrt(d2)+1e-4;let w=(dx*a+dy*b+dz*c)/d;if(w<=0)continue;const nl=q[3]||q[4]||q[5]?-(dx*q[3]+dy*q[4]+dz*q[5])/d:1;if(nl<=0)continue;w*=nl*q[6]/(d2+.5);if(w<.0012||!L.vis(x,y,z,q[0],q[1],q[2]))continue;e+=w}
      /* 斜めに差す光 */const n=a*L.sun[0]+b*L.sun[1]+c*L.sun[2];if(n>0){for(let t=.15;t<14;t+=.12){const X=x+L.sun[0]*t,Y=y+L.sun[1]*t,Z=z+L.sun[2]*t,i=L.c(X,Z);if(i<0||!h[i]||Y<l[i])break;if(Y>h[i]){if(s[i]>1.7&&((X+Z*0)%1.0+1)%1.0>.09)e+=n*.62;break}}}return e};
    /* 一回の照り返し: 4m升ごとに床と壁の明るさを集める */const C=[];const probe=(x,y,z,n)=>{const e=direct(x+n[0]*.1,y+n[1]*.1,z+n[2]*.1,...n);if(e>.004)C.push([x+n[0]*.3,y+n[1]*.3,z+n[2]*.3,...n,e])};for(let x=-29;x<30;x+=2)for(let z=-21;z<22;z+=2){const i=L.c(x,z);if(!h[i])continue;probe(x,l[i],z,[0,1,0]);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])for(const r of[1,2]){const j=L.c(x+a*r,z+b*r);if(j<0||!h[j]){const X=a?Math.floor(x+a*r)+(a<0?1:0):x,Z=b?Math.floor(z+b*r)+(b<0?1:0):z;for(const y of[1.2,h[i]-1])probe(X,y,Z,[-a,0,-b]);break}}}
    const memo=new Map();const light=(x,y,z,a,b,c)=>{const key=`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)},${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)}`;let v=memo.get(key);if(v!==undefined)return v;let e=direct(x,y,z,a,b,c),g=0;for(const q of C){const dx=q[0]-x,dy=q[1]-y,dz=q[2]-z,d2=dx*dx+dy*dy+dz*dz;if(d2>196)continue;const d=Math.sqrt(d2)+1e-4,w=(dx*a+dy*b+dz*c)/d,m=-(dx*q[3]+dy*q[4]+dz*q[5])/d;if(w<=0||m<=0)continue;const t=w*m*q[6]*1.45/(d2+1.6);if(t<.0006||!L.vis(x,y,z,q[0],q[1],q[2]))continue;g+=t}v=Math.min(1,Math.sqrt(Math.min(1,(e+g+.006)*.52)));memo.set(key,v);return v};
    /* 面を一枚置く(上下反転した写しも) */const put=(P,n,uv,M,ao,o={})=>{Q.call(k,...P.map(p=>RX(...p)),M,{n,uv,ao,...o});if(!o.nm)Q.call(k,...P.map(p=>RX(p[0],-p[1],p[2])).reverse(),M,{n:[n[0],-n[1],n[2]],uv:uv&&[...uv].reverse(),ao:ao&&[...ao].reverse(),...o})};
    const face=(P,n,uv,o)=>{const cx=(P[0][0]+P[2][0])/2,cy=(P[0][1]+P[2][1])/2,cz=(P[0][2]+P[2][2])/2;const ao=P.map(p=>{const x=lerp(p[0],cx,.10)+n[0]*.06,y=lerp(p[1],cy,.10)+n[1]*.06,z=lerp(p[2],cz,.10)+n[2]*.06;return light(x,y,z,...n)});put(P,n,uv,MB,ao,o)};
    const fine=id=>id===1||id===6||id===5||id===3;
    for(let z=-22;z<22;z++)for(let x=-30;x<30;x++){const i=L.c(x+.5,z+.5);if(!h[i])continue;const t=fine(L.id[i])?2:1,d=1/t,H0=h[i],Lo=l[i];for(let a=0;a<t;a++)for(let b=0;b<t;b++){const X=x+a*d,Z=z+b*d,X1=X+d,Z1=Z+d,uv=[[X,Z1],[X1,Z1],[X1,Z],[X,Z]];
        /* 床 */{const P=[[X,Lo,Z1],[X1,Lo,Z1],[X1,Lo,Z],[X,Lo,Z]];if(Lo>0)face(P,[0,1,0],uv);else{const ao=P.map(p=>light(lerp(p[0],X+d/2,.1),.06,lerp(p[2],Z+d/2,.1),0,1,0));const wet=L.id[i]===6;put(P,[0,1,0],uv,{...MB,g:wet?1:0,c:wet?[.62,.72,.74]:MB.c},ao,{glass:1,al:1,nm:1})}}
        /* 天井 */if(s[i])put([[X,H0,Z],[X1,H0,Z],[X1,H0,Z1],[X,H0,Z1]],[0,-1,0],uv,{...MT.litW,c:[.93,.98,.97]});else face([[X,H0,Z],[X1,H0,Z],[X1,H0,Z1],[X,H0,Z1]],[0,-1,0],[[X,Z],[X1,Z],[X1,Z1],[X,Z1]])}
      /* 壁 */for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const j=L.c(x+.5+a,z+.5+b),nh=j<0?0:h[j],nl=j<0?0:l[j];const seg=(y0,y1)=>{for(let u=0;u<t;u++)for(let y=y0;y<y1-.01;){const Y=Math.min(y1,(Math.floor(y/d+1e-6)+1)*d);const A=a?(a>0?x+1:x):x+u*d,B0=a?z+u*d:(b>0?z+1:z);let P;if(a>0)P=[[A,y,B0],[A,y,B0+d],[A,Y,B0+d],[A,Y,B0]];else if(a<0)P=[[A,y,B0+d],[A,y,B0],[A,Y,B0],[A,Y,B0+d]];else if(b>0)P=[[A+d,y,B0],[A,y,B0],[A,Y,B0],[A+d,Y,B0]];else P=[[A,y,B0],[A+d,y,B0],[A+d,Y,B0],[A,Y,B0]];face(P,[-a,0,-b],P.map(p=>[a?p[2]:p[0],-p[1]]));y=Y}};
        if(!nh){if(b>0&&z===21&&x>=-2&&x<2)seg(3,H0);else seg(Lo,H0)}else{if(nl>Lo)seg(Lo,Math.min(H0,nl));if(nh<H0)seg(Math.max(Lo,nh),H0)}}}
    /* 天窓の桟 */const bar=mt(TL.W,[.22,.27,.27],1);for(const[a,b,c,d,I,g]of L.sky){const y=h[L.c(a+.5,b+.5)]-.02,lx=c-a>d-b,n=Math.round((lx?c-a:d-b)/(g?1:2));for(let i=0;i<=n;i++){const t=lerp(lx?a:b,lx?c:d,i/n),w=g?.045:.02;const P=lx?[[t-w,y,b],[t+w,y,b],[t+w,y,d],[t-w,y,d]]:[[a,y,t-w],[c,y,t-w],[c,y,t+w],[a,y,t+w]];put(P,[0,-1,0],null,{...bar,f:B},[1,1,1,1])}}
    /* 置かれたもの: 通常の部品を焼付光で受け、床下に写しをつくる */
    k.quad=function(a,b,c,d,M,o={}){const T=this.T,W=p=>[T.x+p[0]*T.c+p[2]*T.s,T.y+p[1]-FY,T.z-p[0]*T.s+p[2]*T.c],P=[a,b,c,d].map(W);let n=o.n||nrm(crs([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-a[0],d[1]-a[1],d[2]-a[2]]));n=[n[0]*T.c+n[2]*T.s,n[1],-n[0]*T.s+n[2]*T.c];const t0=this.T;this.T={x:0,y:0,z:0,c:1,s:0};const em=(M.f&(FL.EMI|FL.NIGHT))&&!(M.f&FL.SIGN);let m,ao;if(em)m={...M,f:FL.EMI};else{m={...M,g:0,f:(M.f&(FL.SIGN|FL.LEAF))|B};if(M.f&FL.ROOM)m={...bar,f:B};ao=P.map(p=>light(p[0]+n[0]*.07,Math.max(.03,p[1]+n[1]*.07),p[2]+n[2]*.07,...n));if(o.ao)ao=ao.map((v,i)=>v*(o.ao[i]??1))}
      const uv=o.uv||[[a[0]+a[2],-a[1]],[b[0]+b[2],-b[1]],[c[0]+c[2],-c[1]],[d[0]+d[2],-d[1]]].map(q=>[q[0]/(M.s||1),q[1]/(M.s||1)]);if(o.glass&&!em){this.T=t0;return}put(P,n,uv,m,ao);this.T=t0};
    props();k.quad=Q;

    function props(){k.at(0,FY,0,0,q=>{const E1=mt(TL.W,[.96,.97,.90],1);E1.f=FL.EMI;const WH=MT.pearl,DK=mt(TL.W,[.30,.34,.34],1),MD=mt(TL.W,[.62,.66,.64],1);
      /* 室札 */for(const[n,x,z,a]of[[1,2.97,18.6,-1.571],[2,21,10.03,0],[3,2,10.03,0],[4,2.2,-7.97,0],[5,-19,10.03,0],[6,-21,-5.97,0],[7,27.97,-4.6,-1.571]])q.sign('lab'+n,x,1.7,z,a,undefined,undefined,{bk:0,doc:'lab',label:'使用簿を読む',r:1.6});
      /* 第一室: 長い腰掛がひとつ */q.box(-11,0,13.1,-3.4,.42,13.7,MD);q.col(-11,0,13.1,-3.4,.45,13.7);q.box(8,0,13.1,15.6,.42,13.7,MD);q.col(8,0,13.1,15.6,.45,13.7);
      /* 第二室: 住棟の断片 三層。二階の窓だけ灯る */{const z=-4.4;for(let f=0;f<3;f++){const y=f*2.45;for(let i=0;i<3;i++){const x=14+i*4,on=f===1&&i===1;const y1=y+2.45;q.box(x,y,z-1.2,x+.7,y1,z,WH);q.box(x+3.3,y,z-1.2,x+4,y1,z,WH);q.box(x+.7,y+2.05,z-1.2,x+3.3,y1,z,WH);q.box(x+.7,y,z-1.2,x+3.3,y+.15,z,WH);q.quad([x+.7,y+.15,z-.16],[x+3.3,y+.15,z-.16],[x+3.3,y+2.05,z-.16],[x+.7,y+2.05,z-.16],on?E1:DK);for(const e of[.7,1.97,3.24])q.box(x+e,y+.15,z-.15,x+e+.06,y+2.05,z-.08,on?MD:DK);if(on)for(let c=0;c<9;c++)q.box(x+.76+c*.1,y+.2,z-.15,x+.82+c*.1,y+2.02,z-.12,MD);
          if(f){q.box(x+.06,y-.12,z,x+3.94,y+.03,z+1.1,WH,{bot:1});q.box(x+.06,y,z+1.04,x+3.94,y+.95,z+1.1,WH);for(const e of[.06,3.88])q.box(x+e,y,z,x+e+.06,y+.95,z+1.1,WH);if(i!==1)q.tube([[x+.3,y+1.75,z+.7],[x+3.7,y+1.75,z+.7]],.018,DK,5)}}}q.box(14,7.35,z-1.2,26,7.5,z+.3,WH,{bot:1});q.col(14,0,z-1.6,26,7.5,z,'w');for(let i=0;i<7;i++)q.tube([[14.6+i*1.8,7.5,z-1],[14.6+i*1.8,1,-5.95]],.03,DK,4)}
      q.chair(20,4.2,Math.PI,MD);
      /* 第三室: 帰り道 十四メートル */{q.cyl(-3.2,.0,-1,.07,4.0,DK,10);q.lathe(-3.2,-1,[[.02,3.96],[.24,4.06],[.30,4.28],[.22,4.5],[.01,4.58]],E1,18);q.col(-3.3,0,-1.1,-3.1,3,-.9);for(let i=0;i<7;i++)q.quad([-1.3,.012,-2.6+i*.82],[1.3,.012,-2.6+i*.82],[1.3,.012,-3.02+i*.82],[-1.3,.012,-3.02+i*.82],MT.white,{n:[0,1,0]});q.at(-6,.15,5.4,Math.PI,p=>{p.scyl(0,0,0,.05,2.4,DK,8);p.sign('bs:B7',0,2.0,.06,0,.62,.86,{bk:1})});q.at(-4.2,.15,6.6,Math.PI,p=>p.bench(0,0,0,2,MD));
        q.at(6.5,0,-7.2,0,p=>{p.box(-.5,.0,-.36,.5,1.85,.36,WH);p.quad([-.43,.95,.365],[.43,.95,.365],[.43,1.72,.365],[-.43,1.72,.365],{...MT.shop,f:FL.EMI},{uv:[[0,.9],[.8,.9],[.8,.1],[0,.1]]});for(let i=0;i<8;i++)p.box(-.4+i*.1,.84,.36,-.34+i*.1,.9,.38,DK);p.box(-.28,.2,.36,.28,.42,.375,DK);p.col(-.5,0,-.36,.5,1.85,.36)});q.box(3.5,.15,5.6,7.6,1.35,5.8,WH);q.col(3.5,.15,5.6,7.6,1.35,5.8);q.box(5,.15,5.52,5.9,1.35,5.6,DK)}
      /* 第四室: ニュータウン 百五十分の一 */{const K=1/152,cz=-15.5,P=(x,z)=>[x*K,z*K+cz],Y=1.0;q.lathe(0,cz,[[4.28,Y+.012],[.01,Y+.012]],mt(TL.W,[.80,.84,.82],1),48);q.lathe(0,cz,[[150*K,Y+.02],[.01,Y+.02]],mt(TL.W,[.16,.24,.28],1),40);for(const R of RINGS)q.lathe(0,cz,[[(R.r+4)*K,Y+.018],[(R.r-4)*K,Y+.018]],mt(TL.W,[.45,.5,.5],1),64);
        for(const R of RADIALS){const d=polar(R.b,1),w=3.4*K,a=P(d[0]*R.r0,d[1]*R.r0),b=P(d[0]*R.r1,d[1]*R.r1),nx=-d[1]*w,nz=d[0]*w;q.quad([a[0]-nx,Y+.017,a[1]-nz],[a[0]+nx,Y+.017,a[1]+nz],[b[0]+nx,Y+.017,b[1]+nz],[b[0]-nx,Y+.017,b[1]-nz],mt(TL.W,[.45,.5,.5],1),{n:[0,1,0]})}
        for(const f of[...FAC,...FILL,...HOUSES,...HILLB]){if(f.water||f.open||f.under||f.nofoot)continue;const[x,z]=P(f.x,f.z),hh=Math.max(.02,Math.min(60,(f.h||6)*(FILL.includes(f)?3.4/1.6:1))*K*(FILL.includes(f)?.75:1));q.at(x,Y+.01,z,f.yaw||0,p=>p.box(-f.w*K/2,0,-f.d2*K/2,f.w*K/2,hh*1.25,f.d2*K/2,f.id==='F09'?mt(TL.W,[.9,.5,.4],1):WH))}
        q.tube(Array.from({length:49},(_,i)=>{const a=i/48*6.2832;return[Math.sin(a)*222*K,Y+.075,cz-Math.cos(a)*222*K]}),.007,DK,4);{const[x,z]=P(FACI.F09.x,FACI.F09.z);q.box(x-.012,Y+.1,z-.012,x+.012,Y+.24,z+.012,{...MT.litW,c:[1,.42,.25]})}for(const s of[-1,1])q.chair(s*7.4,-15.5,-s*Math.PI/2,MD);q.act(0,.8,-10.4,'模型を見る','lab',2.4)}
      /* 第五室: 記録の棚 */for(const[x0,z0,z1]of[[-25,-4,6],[-21,-4,6],[-17,-4,4]])for(const s of[0,1]){const X=x0+s+(s?.006:-.006);for(let j=0;j<6;j++)for(let z=z0+.166;z<z1;z+=.3333){const y=.166+j*.3333;const P=[[X,y-.035,z+.07],[X,y-.035,z-.07],[X,y+.035,z-.07],[X,y+.035,z+.07]];q.quad(...(s?P:[P[1],P[0],P[3],P[2]]),(Math.round(z*3)*7+j*5)%11?mt(TL.W,[.40,.43,.40],1):E1,{n:[s?1:-1,0,0]})}}
      q.table(-14,6.2,1.7,.8,.72,MD);q.chair(-14,7.1,Math.PI,MD);q.cyl(-14.5,.72,6.2,.1,.03,DK,12);q.cyl(-14.5,.75,6.2,.015,.4,DK,6);q.lathe(-14.5,6.2,[[.17,1.12],[.10,1.24],[.02,1.27]],E1,14);q.box(-14.05,.725,6.0,-13.6,.74,6.35,MT.white);q.act(-13.8,.7,6.2,'机の上の記録を見る',null,2,{obs:-1});
      /* 第六室: 水位。戸建の玄関だけが水に立つ */{q.at(-26.8,0,-18.6,.5,p=>{p.box(-1.3,0,-.8,1.3,.34,1.1,WH);p.box(-1.3,.34,-.8,-.55,3.1,-.5,WH);p.box(.55,.34,-.8,1.3,3.1,-.5,WH);p.box(-.55,2.45,-.8,.55,3.1,-.5,WH);p.box(-.55,.34,-.72,.55,2.45,-.62,MD);p.box(.36,1.3,-.62,.42,1.5,-.55,DK);p.box(-1.5,3.1,-1,1.5,3.2,.7,WH,{bot:1});p.box(-1.02,1.5,-.5,-.78,1.72,-.47,DK);p.lathe(.0,1.0,[[.01,2.62],[.13,2.7],[.13,2.84],[.02,2.92]],E1,12);p.tube([[0,2.9,1.0],[0,3.1,.6]],.012,DK,4);p.col(-1.3,0,-.8,1.3,3.1,-.4);p.floor(-1.3,-.8,1.3,1.1,.34)});q.sign('gauge',-27.97,2.6,-14,Math.PI/2,.42,4.2,{bk:0});q.chair(-19,-19.6,-Math.PI/2,MD)}
      /* 第七室: 供試体なし */q.act(23,1,-15.5,'何もない','lab',3)})}}
};
