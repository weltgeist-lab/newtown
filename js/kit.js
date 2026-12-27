/* ============================================================
   kit.js — 建築部材・家具キット
   施設ローカル座標(+z=正面, +x=正面を背にして…右手系の横, +y=上)で書いたものを世界座標の頂点に変換する。
   壁・床・階段は描画と同時に当たり判定も登録するので、見た目と歩行可能範囲がずれない。
   ============================================================ */
const mt=(l,c,s=1,g=0,f=0,sw=0)=>({l,c,s,g,f,sw});
const hx=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
const MT={ // 都市共通の色彩設計(公社 色見本帳より)
  tile:mt(TL.TILE,hx('#e9ebe2'),1,.12),tileM:mt(TL.TILE,hx('#c3dcd0'),1,.14),tileB:mt(TL.TILE,hx('#a9bfcd'),1,.14),tileG:mt(TL.TILE,hx('#c9cfd0'),1,.12),tileT:mt(TL.TILE,hx('#cfc8b8'),1,.1),
  conc:mt(TL.CONC,hx('#d3d5cf'),2.4),concD:mt(TL.CONC,hx('#aeb3b0'),2.4),concL:mt(TL.CONC,hx('#e2e4dd'),2.4),block:mt(TL.BLOCK,hx('#cfd0c6'),1.6),
  white:mt(TL.W,hx('#f4f5f0'),2),paint:mt(TL.W,hx('#e9ece6'),2),mint:mt(TL.W,hx('#b9dccd'),2),mintD:mt(TL.W,hx('#6fae9c'),2),teal:mt(TL.W,hx('#2f7f86'),2,.1),blue:mt(TL.W,hx('#2f5f8f'),2,.1),sky:mt(TL.W,hx('#a9cde0'),2),
  steel:mt(TL.W,hx('#c4ccce'),2,.55),steelD:mt(TL.W,hx('#6f7b80'),2,.4),dark:mt(TL.W,hx('#33393c'),2,.2),frame:mt(TL.W,hx('#aeb9bc'),2,.4),frameW:mt(TL.W,hx('#eef0ee'),2,.2),
  wood:mt(TL.WOOD,hx('#c99f6d'),1.6,.06),woodD:mt(TL.WOOD,hx('#8a5f3e'),1.6,.08),woodL:mt(TL.WOOD,hx('#e2c79c'),1.6,.06),plank:mt(TL.PLANK,hx('#b99a78'),1.6),
  pvc:mt(TL.PVC,hx('#d9ddd2'),2.4,.16),pvcM:mt(TL.PVC,hx('#b9d3c6'),2.4,.16),pvcB:mt(TL.PVC,hx('#b4c8d4'),2.4,.16),pvcT:mt(TL.PVC,hx('#dccdb4'),2.4,.12),terr:mt(TL.PAVE,hx('#e6e6df'),2.4,.22),pave:mt(TL.PAVE,hx('#bcc1ba'),2),
  ceil:mt(TL.CEIL,hx('#eef0ec'),1.8),carpB:mt(TL.CARP,hx('#5f7f98'),1.4),carpG:mt(TL.CARP,hx('#6f9484'),1.4),carpR:mt(TL.CARP,hx('#66808f'),1.4),carpS:mt(TL.CARP,hx('#a9a798'),1.4),tata:mt(TL.TATA,hx('#dbd9a4'),.95),
  roof:mt(TL.ROOF,hx('#5e6d76'),1.6,.08),roofB:mt(TL.ROOF,hx('#6f7c84'),1.6,.08),roofG:mt(TL.ROOF,hx('#5d7a70'),1.6,.08),corr:mt(TL.CORR,hx('#c8d3d3'),2,.2),louv:mt(TL.LOUV,hx('#d9dedc'),.9),
  red:mt(TL.W,hx('#4f8797'),2,.1),yel:mt(TL.W,hx('#e6bf52'),2,.1),org:mt(TL.W,hx('#7fa6b5'),2,.1),grn:mt(TL.W,hx('#4f8f66'),2,.1),pink:mt(TL.W,hx('#e2a9a6'),2),cream:mt(TL.W,hx('#efe6cd'),2),
  rubber:mt(TL.W,hx('#454b4c'),2),soil:mt(TL.ASPH,hx('#6b543e'),1.5),gold:mt(TL.W,hx('#b9a066'),2,.5),
  lit:mt(TL.W,hx('#fbfdf6'),2,0,FL.EMI),litW:mt(TL.W,hx('#fff0d0'),2,0,FL.EMI),litN:mt(TL.W,hx('#f3ead0'),2,0,FL.NIGHT),litB:mt(TL.W,hx('#9fdcf0'),2,0,FL.EMI),scr:mt(TL.W,hx('#2f7f6a'),2,.3,FL.EMI),
  glass:mt(TL.W,hx('#b8dcd8'),2),water:mt(TL.W,hx('#5fb2bf'),2),panel:mt(TL.PANEL,[1,1,1],1.2,.1),mesh:mt(TL.MESH,hx('#c9d1d0'),1,0,FL.LEAF),curt:mt(TL.CURT,hx('#e9e2cf'),1.2)
};
for(const k of['steel','steelD','frame','gold'])MT[k].m=1;
const col=(m,h)=>({...m,c:hx(h)});
/* 施設ごとの内壁色(公社 色見本帳) */
const WALLIN=Object.fromEntries(Object.entries({B01:'#e6ece2',B02:'#f1e4d0',B03:'#ead9bd',B10:'#eceee9',B07:'#d5e0e4',B08:'#e6d3bd',C04:'#eee8d2',C05:'#f4e6c8',C06:'#efe6d2',C07:'#e2ebe0',C08:'#e8dfc8',D01:'#efe6d3',D02:'#dbe6ea',D05:'#ebe2d2',D06:'#e2c9a4',D07:'#e4eae6',D08:'#e2dccb',E02:'#86a6b8',E03:'#d6ebe8',F01:'#ece8da',F02:'#dcebe0',F03:'#cfdadb',F04:'#dfe9e2',F05:'#dfe7e6',F06:'#cdd3cd',G02:'#e3e4d6'}).map(([k,v])=>[k,{l:0,c:hx(v),s:2,g:0,f:0,sw:0}]));
class Kit{
  constructor(f){this.f=f;this.m=new Mesh();this.g=new Mesh(64);this.w=new Mesh(16);this.tf=[];this.cols=[];this.floors=[];this.ramps=[];this.acts=[];this.lifts=[];this.lamps=[];this.seats=[];this.rec=[];
    this.T={x:0,y:0,z:0,c:1,s:0};this.inside=0;this.R=rng(((f.x||0)*13+(f.z||0)*7+77)|0)}
  at(x,y,z,a,fn){const o=this.T,c=Math.cos(a),s=Math.sin(a);this.T={x:o.x+x*o.c+z*o.s,y:o.y+y,z:o.z-x*o.s+z*o.c,c:o.c*c-o.s*s,s:o.s*c+o.c*s};fn(this);this.T=o;return this}
  loc(x,z){const t=this.T;return[t.x+x*t.c+z*t.s,t.z-x*t.s+z*t.c]}
  put(m,p,n,cr,a,u,v,M,fl){const t=this.T,f=this.f,S=this.S||1;const lx=(t.x+p[0]*t.c+p[2]*t.s)*S,lz=(t.z-p[0]*t.s+p[2]*t.c)*S,nx=n[0]*t.c+n[2]*t.s,nz=-n[0]*t.s+n[2]*t.c;
    m.v(f.x+lx*f.c+lz*f.s,f.y+(t.y+p[1])*S,f.z-lx*f.s+lz*f.c,nx*f.c+nz*f.s,n[1],-nx*f.s+nz*f.c,cr[0],cr[1],cr[2],a,u,v,M.l,fl,M.g,M.sw,clamp(Math.round((t.y+p[1]+.1)*10),1,127)*(M.m?-1:1))}
  /* 任意四角形 uv=[[u,v]x4] */
  quad(a,b,c,d,M,o={}){const n=o.n||nrm(crs([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[d[0]-a[0],d[1]-a[1],d[2]-a[2]]));const fl=M.f|(o.i??this.inside?1:0)|(o.fl||0),m=o.glass?(M.f&FL.WET&&!(M.f&FL.EMI)?this.w:this.g):this.m,P=[a,b,c,d];let uv=o.uv;
    if(!uv){if(Math.abs(n[1])>.7)uv=P.map(p=>[p[0]/M.s,p[2]/M.s]);else{const h=Math.hypot(n[0],n[2]),tx=n[2]/h,tz=-n[0]/h;uv=P.map(p=>[(p[0]*tx+p[2]*tz)/M.s,-p[1]/M.s])}}
    for(let i=0;i<4;i++){const k=o.ao?o.ao[i]:1;this.put(m,P[i],o.ns?o.ns[i]:n,[M.c[0]*k,M.c[1]*k,M.c[2]*k],o.al??1,uv[i][0],uv[i][1],M,fl)}}
  /* 直方体 faces: f+z b-z l-x r+x t+y d-y */
  box(x0,y0,z0,x1,y1,z1,M,o={}){
    const sk=o.skip||'',inn=o.in||'',B=o.ao===0?1:.84,g=o.glass,al=o.al;const F=(k,a,b,c,d,ao)=>{if(sk.includes(k))return;const i=o.i!==undefined?o.i:(inn?(inn.includes(k)?1:0):this.inside);this.quad(a,b,c,d,M,{ao,i,glass:g,al})};
    const v=[B,B,1,1];
    F('f',[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],v);F('b',[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],v);
    F('r',[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],v);F('l',[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],v);
    F('t',[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]);if(!(y0<=.01&&this.T.y<=.01)||o.bot)F('d',[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
    if(o.col)this.col(x0,y0,z0,x1,y1,z1,o.rec)}
  col(x0,y0,z0,x1,y1,z1,rec){const a=this.loc(x0,z0),b=this.loc(x1,z0),c=this.loc(x1,z1),d=this.loc(x0,z1),y=this.T.y;const X=[a[0],b[0],c[0],d[0]],Z=[a[1],b[1],c[1],d[1]];
    const k={x0:Math.min(...X),x1:Math.max(...X),z0:Math.min(...Z),z1:Math.max(...Z),y0:y+y0,y1:y+y1};this.cols.push(k);this.rec.push({...k,q:[a,b,c,d],k:rec||'f'});return this}
  sb(x0,y0,z0,x1,y1,z1,M,o={}){this.box(x0,y0,z0,x1,y1,z1,M,{...o,col:1})}   // 当たり判定つき
  cb(x,y,z,w,h,d,M,o){this.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,M,o)}            // 中心指定
  scb(x,y,z,w,h,d,M,o={}){this.cb(x,y,z,w,h,d,M,{...o,col:1})}
  floor(x0,z0,x1,z1,y){const a=this.loc(x0,z0),b=this.loc(x1,z1);this.floors.push({x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),z0:Math.min(a[1],b[1]),z1:Math.max(a[1],b[1]),y:this.T.y+y})}
  /* 円柱・円錐台 */
  cyl(x,y,z,r,h,M,n=12,o={}){const r2=o.r2??r,ci=o.i;for(let i=0;i<n;i++){const a=i/n*6.28318,b=(i+1)/n*6.28318,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b),ny=(r-r2)/h;const fl=o.flip?-1:1;const N=[nrm([sa,ny,ca]),nrm([sb,ny,cb])].map(v=>v.map(q=>q*fl));
      const p=[[x+sa*r,y,z+ca*r],[x+sb*r,y,z+cb*r],[x+sb*r2,y+h,z+cb*r2],[x+sa*r2,y+h,z+ca*r2]],u=r*6.283/M.s,uv=[[i/n*u,-y/M.s],[(i+1)/n*u,-y/M.s],[(i+1)/n*u,-(y+h)/M.s],[i/n*u,-(y+h)/M.s]],ns=[N[0],N[1],N[1],N[0]];
      if(o.flip)this.quad(p[1],p[0],p[3],p[2],M,{ns:[N[1],N[0],N[0],N[1]],uv:[uv[1],uv[0],uv[3],uv[2]],i:ci,glass:o.glass,al:o.al});else this.quad(...p,M,{ns,uv,i:ci,glass:o.glass,al:o.al,ao:o.ao===0?null:[.86,.86,1,1]});
      if(!o.open&&i%2==0&&r2>0){const c=(i+2)/n*6.28318;this.quad([x,y+h,z],[x+sa*r2,y+h,z+ca*r2],[x+sb*r2,y+h,z+cb*r2],[x+Math.sin(c)*r2,y+h,z+Math.cos(c)*r2],M,{n:[0,1,0],i:ci,glass:o.glass,al:o.al})}}
    if(o.col)this.col(x-r*.88,y,z-r*.88,x+r*.88,y+h,z+r*.88,'c')}
  scyl(x,y,z,r,h,M,n,o={}){this.cyl(x,y,z,r,h,M,n,{...o,col:1})}
  /* 回転体 prof=[[r,y]...] 下から上へ */
  lathe(x,z,prof,M,n=24,o={}){const a0=o.a0||0,a1=o.a1??6.28318;for(let k=0;k<prof.length-1;k++){const[r0,y0]=prof[k],[r1,y1]=prof[k+1];const dn=nrm([y1-y0,r0-r1,0]),fl=o.flip?-1:1;for(let i=0;i<n;i++){const a=lerp(a0,a1,i/n),b=lerp(a0,a1,(i+1)/n),sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
      const P=[[x+sa*r0,y0,z+ca*r0],[x+sb*r0,y0,z+cb*r0],[x+sb*r1,y1,z+cb*r1],[x+sa*r1,y1,z+ca*r1]],Na=[sa*dn[0]*fl,dn[1]*fl,ca*dn[0]*fl],Nb=[sb*dn[0]*fl,dn[1]*fl,cb*dn[0]*fl];const L=Math.max(r0,r1)*(a1-a0)/M.s,uv=[[i/n*L,-y0/M.s],[(i+1)/n*L,-y0/M.s],[(i+1)/n*L,-y1/M.s-(y1==y0?(r0-r1)/M.s:0)],[i/n*L,-y1/M.s-(y1==y0?(r0-r1)/M.s:0)]];
      if(o.flip)this.quad(P[1],P[0],P[3],P[2],M,{ns:[Nb,Na,Na,Nb],uv:[uv[1],uv[0],uv[3],uv[2]],i:o.i,glass:o.glass,al:o.al});else this.quad(...P,M,{ns:[Na,Nb,Nb,Na],uv,i:o.i,glass:o.glass,al:o.al})}}}
  dome(x,y,z,r,M,n=24,m=8,o={}){const p=[];const e=o.end??1;for(let i=0;i<=m;i++){const a=i/m*Math.PI/2*e;p.push([Math.cos(a)*r,y+Math.sin(a)*r*(o.sy||1)])}this.lathe(x,z,p,M,n,o)}
  tube(pts,r,M,n=6,o={}){for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1],d=nrm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),u=nrm(crs(Math.abs(d[1])>.9?[1,0,0]:[0,1,0],d)),w=crs(d,u);for(let i=0;i<n;i++){const t0=i/n*6.2832,t1=(i+1)/n*6.2832,q=t=>[0,1,2].map(j=>u[j]*Math.cos(t)+w[j]*Math.sin(t)),n0=q(t0),n1=q(t1),ad=(p,m)=>[p[0]+m[0]*r,p[1]+m[1]*r,p[2]+m[2]*r];this.quad(ad(a,n0),ad(a,n1),ad(b,n1),ad(b,n0),M,{ns:[n0,n1,n1,n0],i:o.i,uv:[[0,0],[.1,0],[.1,1],[0,1]]})}}}
  pane(ax,c,a0,a1,y0,y1,M=MT.glass,al=.18,o={}){const t=.02;const q=ax==='x'?[a0,y0,c-t,a1,y1,c+t]:[c-t,y0,a0,c+t,y1,a1];this.box(...q,M,{glass:1,al,ao:0,skip:ax==='x'?'lrtdb':'fbtdl',...o});if(o.col!==0)this.col(...q,'g')}
  /* 開口部つきの壁  ax:'x'|'z' 方向, c:中心線, ins:+1/-1=室内側, 0=両面室内, 2=両面屋外 */
  wall(ax,c,a0,a1,y0,y1,t,M,ops=[],ins=0,Mi){
    const X=ax==='x',h=t/2;const inn=ins===0?'fblrtd':ins===2?'':(X?(ins>0?'f':'b'):(ins>0?'r':'l'));
    const bx=(p,q,b,e,m=M)=>{if(q-p<.005||e-b<.005)return;if(Mi&&ins&&ins!==2){const sk=inn;X?this.box(p,b,c-h,q,e,c+h,m,{in:'-',skip:sk}):this.box(c-h,b,p,c+h,e,q,m,{in:'-',skip:sk});const ot='fblrtd'.replace(inn,'');X?this.box(p,b,c-h,q,e,c+h,Mi,{in:inn,skip:ot}):this.box(c-h,b,p,c+h,e,q,Mi,{in:inn,skip:ot});X?this.col(p,b,c-h,q,e,c+h,'w'):this.col(c-h,b,p,c+h,e,q,'w')}
      else X?this.sb(p,b,c-h,q,e,c+h,m,{in:inn||'-',rec:'w'}):this.sb(c-h,b,p,c+h,e,q,m,{in:inn||'-',rec:'w'})};
    const S=ops.map(o=>({s:0,h:2.3,...o})).sort((p,q)=>p.a-q.a);let cur=a0;const FM=MT.frame;
    for(const o of S){const l=o.a-o.w/2,r=o.a+o.w/2,yb=y0+o.s,yt=Math.min(y0+o.h,y1);bx(cur,l,y0,y1);if(o.s>0)bx(l,r,y0,yb);if(yt<y1)bx(l,r,yt,y1);cur=r;
      const fr=o.fm||FM,ft=.05,fd=Math.min(.12,t);const fb=(p,q,b,e)=>X?this.box(p,b,c-fd/2,q,e,c+fd/2,fr,{i:ins===0?1:0}):this.box(c-fd/2,b,p,c+fd/2,e,q,fr,{i:ins===0?1:0});
      if(o.k==='open')continue;
      fb(l,l+ft,yb,yt);fb(r-ft,r,yb,yt);fb(l+ft,r-ft,yt-ft,yt);
      if((o.k==='win'||o.k===undefined)&&this.sash&&(ins===1||ins===-1)&&yt-yb<3.1&&!o.mh){fb(l+ft,r-ft,yb,yb+ft);this.sash(X,c,l,r,yb,yt,h,ins,o.m||Math.max(1,Math.round(o.w/1.6)),fr);X?this.col(l,yb,c-.03,r,yt,c+.03,'g'):this.col(c-.03,yb,l,c+.03,yt,r,'g')}else if(o.k==='win'||o.k===undefined){fb(l+ft,r-ft,yb,yb+ft);const n=o.m||Math.max(1,Math.round(o.w/1.6));for(let i=1;i<n;i++){const p=lerp(l,r,i/n);fb(p-ft/2,p+ft/2,yb+ft,yt-ft)}const nh=o.mh||(yt-yb>3?Math.round((yt-yb)/2.2):1);for(let i=1;i<nh;i++){const p=lerp(yb,yt,i/nh);fb(l+ft,r-ft,p-ft/2,p+ft/2)}
        this.pane(ax,c,l,r,yb,yt,o.gm||MT.glass,o.al??.16,{i:ins===0?1:0});if(o.cur){const z=c+(ins||1)*(h+.08);const q=(p,s)=>X?this.box(p,yb-.1,z-.04,s,yt+.1,z+.04,col(MT.curt,o.cur),{i:1}):this.box(z-.04,yb-.1,p,z+.04,yt+.1,s,col(MT.curt,o.cur),{i:1});q(l-.1,l+o.w*.2);q(r-o.w*.2,r+.1)}}
      else if(o.k==='auto'){ // 自動扉(開放位置): 両脇が硝子、中央が通れる
        const g=Math.min(o.w*.5,2.4),p=(l+r)/2;const td=yb+2.25;fb(l+ft,r-ft,td,td+.12);if(yt-td>.4)this.pane(ax,c,l,r,td+.12,yt,MT.glass,.16,{i:0});for(const[u,v]of[[l,p-g/2],[p+g/2,r]]){this.pane(ax,c,u,v,yb,td,MT.glass,.2,{i:0});fb(u===l?v-.05:u,u===l?v:u+.05,yb,td)}}
      else if(o.k==='door'){const d=o.dm||MT.woodL,sg=o.sw||1;const px=sg>0?l+.03:r-.03,ang=o.shut?0:1.35; // 開いた扉
        const w=o.w-.08;const at=X?[px,yb,c]:[c,yb,px];this.at(at[0],at[1],at[2],(X?0:-Math.PI/2)+(sg>0?-ang:Math.PI+ang)*(1)*(ins===-1?-1:1)*(1),k=>{k.box(0,0,-.022,w,yt-yb-.06,.022,d,{i:1});k.box(w-.14,.95,-.07,w-.06,1.05,.07,MT.steel,{i:1})});if(o.shut)X?this.col(l,yb,c-.05,r,yt,c+.05,'g'):this.col(c-.05,yb,l,c+.05,yt,r,'g')}
    }bx(cur,a1,y0,y1)}
  /* 孔あき床版 */
  plate(x0,z0,x1,z1,y,th,Mt,Mb,vo=[],o={}){const xs=[...new Set([x0,x1,...vo.flatMap(v=>[clamp(v[0],x0,x1),clamp(v[2],x0,x1)])])].sort((a,b)=>a-b),zs=[...new Set([z0,z1,...vo.flatMap(v=>[clamp(v[1],z0,z1),clamp(v[3],z0,z1)])])].sort((a,b)=>a-b);
    for(let j=0;j<zs.length-1;j++){let run=null;const fl=()=>{if(!run)return;const[a,b]=run;this.box(a,y-th,zs[j],b,y,zs[j+1],Mt,{skip:'d',in:(o.it??1)?'tfblr':'-',ao:0});if(Mb)this.box(a,y-th,zs[j],b,y,zs[j+1],Mb,{skip:'tfblr',i:1,bot:1});if(o.walk!==0)this.floor(a,zs[j],b,zs[j+1],y);run=null};
      for(let i=0;i<xs.length-1;i++){const cx=(xs[i]+xs[i+1])/2,cz=(zs[j]+zs[j+1])/2;if(vo.some(v=>cx>v[0]&&cx<v[2]&&cz>v[1]&&cz<v[3]))fl();else run=run?[run[0],xs[i+1]]:[xs[i],xs[i+1]]}fl()}}
  /* 建物の殻: 壁(開口)・床・天井・屋根・パラペット */
  shell(o){const{x0,z0,x1,z1,fh,M}=o,t=o.t||.3,Mi=o.Mi||WALLIN[this.f.id]||MT.white,y=[o.y0??.15];fh.forEach(h=>y.push(y[y.length-1]+h));const n=fh.length,ops=o.ops||{},vo=o.voids||[];if(this.T.x===0&&this.T.z===0&&!this.f.sh)this.f.sh={x0,z0,x1,z1,y:y.map(v=>v+this.T.y),n};const g=(s,i)=>{const p=ops[s];if(!p)return[];const q=Array.isArray(p[0])||p.some(e=>Array.isArray(e)||e===null)?p[i]:p;return q||[]};
    for(let i=0;i<n;i++){const a=y[i],b=y[i+1],m=(o.Ms&&o.Ms[i])||M;
      this.wall('x',z1-t/2,x0,x1,a,b,t,m,g('f',i),-1,Mi);this.wall('x',z0+t/2,x0,x1,a,b,t,m,g('b',i),1,Mi);
      this.wall('z',x0+t/2,z0+t,z1-t,a,b,t,m,g('l',i),1,Mi);this.wall('z',x1-t/2,z0+t,z1-t,a,b,t,m,g('r',i),-1,Mi);
      const fm=Array.isArray(o.Mf)?o.Mf[i]:o.Mf||MT.pvc;this.plate(x0+.01,z0+.01,x1-.01,z1-.01,a,i?.35:.9,fm,i?(o.Mc||MT.ceil):null,vo[i]||[])}
    this.y=this.y||y;if(o.roof!==0){this.plate(x0,z0,x1,z1,y[n]+.02,.4,o.Mr||MT.concD,o.Mc||MT.ceil,vo[n]||[],{it:0});const p=o.par??.7;if(p){const e=y[n]+.02;for(const q of[[x0,z0,x1,z0+.25],[x0,z1-.25,x1,z1],[x0,z0+.25,x0+.25,z1-.25],[x1-.25,z0+.25,x1,z1-.25]]){this.sb(q[0],e,q[1],q[2],e+p,q[3],M,{i:0});this.box(q[0]-.05,e+p,q[1]-.05,q[2]+.05,e+p+.08,q[3]+.05,MT.steel,{i:0})}}}
    this.box(x0-.06,-.6,z0-.06,x1+.06,.14,z1+.06,MT.concD,{i:0,skip:'d'});this.floor(x0-.06,z0-.06,x1+.06,z1+.06,.14);if(this.fit&&this.f.id&&!this.inside&&this.T.x===0&&this.T.z===0&&!wetSkip[this.f.id]&&!this.fitd){this.fitd=1;this.fit(o,y,g)}return y}
  /* 階段: (x,z)=下端中央, dir 0:+z 1:+x 2:-z 3:-x へ上る */
  stairs(x,z,dir,w,run,y0,y1,M=MT.terr,o={}){const n=Math.max(2,Math.round((y1-y0)/.175)),rh=(y1-y0)/n,rd=run/n,i=o.i??this.inside;
    this.at(x,0,z,dir*Math.PI/2,k=>{for(let s=0;s<n;s++){const za=s*rd,ya=y0+s*rh;k.box(-w/2,o.solid?y0:Math.max(y0,ya-.28),za,w/2,ya+rh,za+rd+.02,M,{i,skip:o.solid?'d':'',ao:0,bot:1});k.quad([-w/2,ya+rh+.004,za+.07],[w/2,ya+rh+.004,za+.07],[w/2,ya+rh+.004,za+.01],[-w/2,ya+rh+.004,za+.01],MT.yel,{i,n:[0,1,0]})}
      if(o.rail!==0)for(const sx of[-w/2-.03,w/2+.03]){k.tube([[sx,y0+.95,0],[sx,y1+.95,run]],.028,MT.steel,5,{i});for(let q=0;q<=4;q++){const f=q/4;k.tube([[sx,lerp(y0,y1,f),run*f],[sx,lerp(y0,y1,f)+.95,run*f]],.02,MT.steel,4,{i})}
        k.quad([sx,y0+.12,0],[sx,y1+.12,run],[sx,y1+.85,run],[sx,y0+.85,0],MT.glass,{glass:1,al:.16,i})}
      for(let q=0;q<6;q++){const a=run*q/6,b=run*(q+1)/6,ha=lerp(y0,y1,q/6),hb=lerp(y0,y1,(q+1)/6);if(o.rail!==0){k.cols.push(k.cbx(-w/2-.08,ha,a,-w/2,hb+.95,b),k.cbx(w/2,ha,a,w/2+.08,hb+.95,b))}if(ha-.35>y0)k.cols.push(k.cbx(-w/2,o.solid?y0:Math.max(y0,ha-1.9),a+.05,w/2,ha-.35,b))}
      const p=k.loc(-w/2,0),q=k.loc(w/2,run);const R={x0:Math.min(p[0],q[0]),x1:Math.max(p[0],q[0]),z0:Math.min(p[1],q[1]),z1:Math.max(p[1],q[1])};const A=k.loc(0,0),B=k.loc(0,run),X=Math.abs(A[0]-B[0])>Math.abs(A[1]-B[1]);R.ax=X?'x':'z';const up=X?B[0]>A[0]:B[1]>A[1];R.h0=(up?y0:y1)+k.T.y;R.h1=(up?y1:y0)+k.T.y;k.ramps.push(R);
      this.rec.push({...R,q:[k.loc(-w/2,0),k.loc(w/2,0),k.loc(w/2,run),k.loc(-w/2,run)],y0:y0+this.T.y,y1:y1+this.T.y,k:'s',n})})}
  cbx(x0,y0,z0,x1,y1,z1){const a=this.loc(x0,z0),b=this.loc(x1,z1),y=this.T.y;return{x0:Math.min(a[0],b[0]),x1:Math.max(a[0],b[0]),z0:Math.min(a[1],b[1]),z1:Math.max(a[1],b[1]),y0:y+y0,y1:y+y1}}
  /* 手すり(硝子) */
  rail(x0,z0,x1,z1,y,o={}){const X=Math.abs(x1-x0)>Math.abs(z1-z0),L=Math.max(Math.abs(x1-x0),Math.abs(z1-z0)),n=Math.max(1,Math.round(L/1.8)),i=o.i??this.inside,h=o.h||1.05;this.tube([[x0,y+h,z0],[x1,y+h,z1]],.03,o.M||MT.steel,5,{i});for(let k=0;k<=n;k++){const a=lerp(x0,x1,k/n),b=lerp(z0,z1,k/n);this.cb(a,y,b,.05,h,.05,o.M||MT.steel,{i,ao:0})}
    this.quad([x0,y+.1,z0],[x1,y+.1,z1],[x1,y+h-.08,z1],[x0,y+h-.08,z0],MT.glass,{glass:1,al:.15,i});X?this.col(Math.min(x0,x1),y,z0-.05,Math.max(x0,x1),y+1.2,z0+.05,'g'):this.col(x0-.05,y,Math.min(z0,z1),x0+.05,y+1.2,Math.max(z0,z1),'g')}
  /* 昇降機: 1.9m角の昇降路, dir=扉の向き */
  lift(x,z,dir,ys,o={}){const g=o.glass,top=ys[ys.length-1]+2.9,b=Math.min(ys[0],0)-.1;const i=o.i??this.inside;this.at(x,0,z,dir*Math.PI/2,k=>{
      if(!g){k.sb(-1.05,b,-1.05,1.05,top,-.95,MT.steel,{i,rec:'w'});k.sb(-1.05,b,-.95,-.95,top,1.05,MT.steel,{i,rec:'w'});k.sb(.95,b,-.95,1.05,top,1.05,MT.steel,{i,rec:'w'})}
      else{for(const[X,Z]of[[-1,-1],[1,-1],[-1,1],[1,1]])k.cb(X,b,Z,.12,top-b,.12,MT.frameW,{i});for(let y=Math.max(b,0);y<top;y+=3)for(const q of[[-1,y,-1.04,1,y+.1,-.96],[-1.04,y,-1,-.96,y+.1,1],[.96,y,-1,1.04,y+.1,1]])k.box(...q,MT.frameW,{i});k.pane('x',-1,-1,1,b,top,MT.glass,.12,{i});k.pane('z',-1,-1,1,b,top,MT.glass,.12,{i});k.pane('z',1,-1,1,b,top,MT.glass,.12,{i})}
      ys.forEach((y,j)=>{const nx=j<ys.length-1?ys[j+1]:top;k.sb(-1.05,y,1,-.5,y+2.2,1.1,MT.steel,{i});k.sb(.5,y,1,1.05,y+2.2,1.1,MT.steel,{i});if(!g||nx-y<5)k.sb(-1.05,y+2.2,1,1.05,nx,1.1,MT.steel,{i,rec:'x'});else{k.sb(-1.05,y+2.2,1,1.05,y+2.7,1.1,MT.steel,{i,rec:'x'});k.pane('x',1.05,-1.05,1.05,y+2.7,nx,MT.glass,.12,{i})}
        k.cb(.72,y+1.05,1.12,.1,.22,.04,MT.dark,{i});k.cb(.72,y+1.12,1.145,.05,.05,.01,MT.lit,{i:1});k.cb(0,y+2.28,1.12,.4,.16,.03,MT.dark,{i});k.cb(0,y+2.32,1.14,.1,.08,.01,mt(TL.W,hx('#d8c98a'),1,0,FL.EMI),{i:1});k.floors.push({...k.cbx(-1,0,.93,1,0,1.12),y:k.T.y+y})});
      const p=k.loc(0,0),a=k.T;k.lifts.push({x:p[0],z:p[1],yaw:Math.atan2(a.s,a.c),ys:ys.map(y=>y+k.T.y),names:o.names||ys.map((_,j)=>(j+1)+'階'),glass:g,cur:0,y:ys[0]+k.T.y})})}
  /* 天井照明 */
  lights(x0,z0,x1,z1,y,nx,nz,w=1.2,d=.3){(this.lg||(this.lg=[])).push([x0,z0,x1,z1,y+this.T.y,nx,nz,w,d,this.T]);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=lerp(x0,x1,(i+.5)/nx),z=lerp(z0,z1,(j+.5)/nz);this.box(x-w/2-.05,y-.05,z-d/2-.05,x+w/2+.05,y,z+d/2+.05,MT.frameW,{i:1,skip:'t'});this.quad([x-w/2,y-.055,z-d/2],[x+w/2,y-.055,z-d/2],[x+w/2,y-.055,z+d/2],[x-w/2,y-.055,z+d/2],MT.lit,{i:1})}}
  /* 掲示: 中心(x,y,z), 向きa(+zが表) */
  sign(id,x,y,z,a=0,w,h,o={}){const s=SIGN.get(id);if(!s)return;w=w||s.w;h=h||s.h;const fl=FL.SIGN|(o.e?FL.EMI:0)|(o.n?FL.NIGHT:0);this.at(x,y,z,a,k=>{const M={l:s.l,c:[1,1,1],s:1,g:o.g||0,f:fl,sw:0};k.quad([-w/2,-h/2,.012],[w/2,-h/2,.012],[w/2,h/2,.012],[-w/2,h/2,.012],M,{uv:[[s.u0,s.v1],[s.u1,s.v1],[s.u1,s.v0],[s.u0,s.v0]],i:o.i});if(o.bk!==0)k.box(-w/2-.025,-h/2-.025,-.03,w/2+.025,h/2+.025,.008,o.fm||MT.frame,{i:o.i,bot:1,ao:0});
      const d=o.doc||s.doc;if(d){const p=k.loc(0,.5);k.acts.push({x:p[0],z:p[1],y:k.T.y,r:o.r||2.6,doc:d,label:o.label||'掲示を読む'})}})}
  act(x,y,z,label,doc,r=2.4,o={}){const p=this.loc(x,z);this.acts.push({x:p[0],z:p[1],y:this.T.y+y,r,doc,label,...o})}
  /* 葉群 */
  leaf(x,y,z,s,l=TL.LEAF,c='#5f8f4a',n=3,h=s,o={}){if(l===TL.GRASS){const t=this.T,f=this.f,X=t.x+x*t.c+z*t.s,Z=t.z-x*t.s+z*t.c;this.tf.push(f.x+X*f.c+Z*f.s,f.y+t.y+y,f.z-X*f.s+Z*f.c,h,(o.a||0)*2+x*7+z*3,...hx(c));return}const M=mt(l,hx(c),1,0,FL.LEAF,o.sw??.5);for(let i=0;i<n;i++){const a=i/n*Math.PI+(o.a||0),dx=Math.cos(a)*s/2,dz=Math.sin(a)*s/2;this.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],M,{uv:[[0,1],[1,1],[1,0],[0,0]],n:[0,.9,.3],ao:[.6,.6,1,1],i:o.i})}}
  blob(x,y,z,rx,ry,rz,c,n=18,s=1.6,l=TL.LEAF,o={}){const M0=hx(c);for(let i=0;i<n;i++){const u=(i+.5)/n,t=Math.acos(1-2*u),p=i*2.39996+this.R();const d=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];const q=[x+d[0]*rx,y+d[1]*ry,z+d[2]*rz];const a=this.R()*3.14,b=(this.R()-.5)*1.2;const U=[Math.cos(a),0,Math.sin(a)],V=nrm([Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b)]);const k=(.62+.38*(d[1]*.5+.5))*(.88+.24*this.R());const M=mt(l,[M0[0]*k,M0[1]*k,M0[2]*k],1,0,FL.LEAF|(o.fl||0),.6),f=s*(.8+.5*this.R())/2;const c4=(a1,b1)=>[q[0]+U[0]*a1*f+V[0]*b1*f,q[1]+V[1]*b1*f,q[2]+U[2]*a1*f+V[2]*b1*f];this.quad(c4(-1,-1),c4(1,-1),c4(1,1),c4(-1,1),M,{n:nrm([d[0],d[1]+.35,d[2]]),uv:[[0,1],[1,1],[1,0],[0,0]],i:o.i})}}

  /* ── 家具 (x,z,向きa: +zが正面) ── */
  table(x,z,w=1.2,d=.75,h=.72,M=MT.woodL,a=0){this.at(x,0,z,a,k=>{k.cb(0,h-.04,0,w,.04,d,M);for(const[i,j]of[[-1,-1],[1,-1],[-1,1],[1,1]])k.cb(i*(w/2-.06),0,j*(d/2-.06),.05,h-.04,.05,MT.steelD);k.col(-w/2,0,-d/2,w/2,h,d/2)})}
  chair(x,z,a=0,M=MT.teal,o={}){this.at(x,0,z,a,k=>{k.cb(0,.42,0,.42,.05,.42,M);k.box(-.2,.58,-.22,.2,.92,-.18,M);for(const[i,j]of[[-1,-1],[1,-1],[-1,1],[1,1]])k.cb(i*.18,0,j*.18,.03,j<0?.6:.42,.03,MT.steel);if(o.col)k.col(-.2,0,-.2,.2,.9,.2)})}
  stool(x,z,h=.45,M=MT.red){this.cyl(x,h-.06,z,.18,.06,M,10);this.cyl(x,0,z,.03,h-.06,MT.steel,6);this.cyl(x,0,z,.15,.02,MT.steel,10)}
  desk(x,z,a=0,o={}){this.at(x,0,z,a,k=>{const w=o.w||1.2;k.cb(0,.68,0,w,.04,.7,o.M||MT.paint);k.cb(-w/2+.22,0,0,.4,.68,.64,MT.tileG.l?MT.steel:MT.steel);k.cb(w/2-.03,0,0,.04,.68,.64,MT.steel);k.col(-w/2,0,-.35,w/2,.75,.35);if(o.crt)k.crt(.05,.72,-.05);if(o.pap){k.cb(-.3,.72,.1,.21,.03,.3,MT.white);k.cb(.42,.72,.12,.15,.1,.1,MT.mint)}if(o.ch!==0)k.chair(0,.62,Math.PI,o.cm||MT.steelD)})}
  crt(x,y,z,a=0){this.at(x,y,z,a,k=>{k.cb(0,0,0,.36,.06,.34,MT.cream);k.cb(0,.06,.02,.4,.34,.3,MT.cream);k.box(-.13,.12,-.32,.13,.36,-.13,MT.cream);k.quad([-.15,.11,.172],[.15,.11,.172],[.15,.35,.172],[-.15,.35,.172],MT.scr);for(let i=0;i<4;i++)k.quad([-.12,.3-i*.045,.175],[-.12+.08+k.R()*.15,.3-i*.045,.175],[-.12+.08+.1,.315-i*.045,.175],[-.12,.315-i*.045,.175],MT.lit);k.cb(0,0,.33,.42,.03,.16,MT.cream)})}
  /* 書架: 片面 or 両面 */
  shelf(x,z,a,L=2,h=2.1,o={}){const d=o.both?.6:.32,l=o.l??TL.BOOK,M=o.M||MT.woodL;this.at(x,0,z,a,k=>{k.box(-L/2,0,-d/2,-L/2+.04,h,d/2,M);k.box(L/2-.04,0,-d/2,L/2,h,d/2,M);k.box(-L/2,h-.04,-d/2,L/2,h,d/2,M);k.box(-L/2,0,-d/2,L/2,.1,d/2,M);const n=Math.max(2,Math.round((h-.14)/.36)),ph=(h-.14)/n;const B={l,c:[1,1,1],s:1,g:0,f:0,sw:0};
      const face=(s)=>{for(let i=0;i<n;i++){const y=.1+i*ph,z=s*(d/2-.07),r=(k.R()*4|0)/4,u0=k.R(),u1=u0+L/1.5;const A=[-L/2+.04,y+.02,z],C=[L/2-.04,y+ph-.02,z];const uv=[[u0,r+.25],[u1,r+.25],[u1,r],[u0,r]];if(s>0)k.quad([A[0],A[1],z],[C[0],A[1],z],[C[0],C[1],z],[A[0],C[1],z],B,{uv});else k.quad([C[0],A[1],z],[A[0],A[1],z],[A[0],C[1],z],[C[0],C[1],z],B,{uv});k.box(-L/2+.04,y,s>0?0:-d/2,L/2-.04,y+.02,s>0?d/2:0,M,{skip:'lr',bot:1})}};
      face(1);if(o.both)face(-1);else k.quad([L/2,0,-d/2],[-L/2,0,-d/2],[-L/2,h,-d/2],[L/2,h,-d/2],M);k.col(-L/2,0,-d/2,L/2,h,d/2)})}
  sofa(x,z,a=0,w=1.8,M=MT.carpG){this.at(x,0,z,a,k=>{k.cb(0,.08,0,w,.32,.75,M);k.box(-w/2,.4,-.38,w/2,.8,-.2,M);k.box(-w/2-.1,.08,-.38,-w/2,.58,.36,M);k.box(w/2,.08,-.38,w/2+.1,.58,.36,M);k.col(-w/2-.1,0,-.38,w/2+.1,.8,.38)})}
  bench(x,z,a=0,w=1.8,M=MT.wood){this.at(x,0,z,a,k=>{for(let i=0;i<4;i++)k.cb(0,.4,-.18+i*.12,w,.035,.1,M);for(const s of[-1,1])k.cb(s*(w/2-.25),0,0,.06,.4,.42,MT.steelD);k.col(-w/2,0,-.24,w/2,.45,.24)})}
  counter(x,z,a=0,L=3,o={}){this.at(x,0,z,a,k=>{const h=o.h||.95;k.cb(0,0,0,L,h-.05,.55,o.M||MT.woodL);k.cb(0,h-.05,.03,L+.08,.05,.7,o.T||MT.white);k.box(-L/2,.0,.275,L/2,.08,.28,MT.dark);k.col(-L/2,0,-.3,L/2,h,.36)})}
  plant(x,z,h=1.4,o={}){this.cyl(x,0,z,.17,.32,o.M||MT.white,10,{r2:.22});this.cyl(x,.3,z,.19,.02,MT.soil,10);this.tube([[x,.3,z],[x+.03,h*.62,z]],.03,MT.woodD,5);this.blob(x,h*.78,z,h*.2,h*.3,h*.2,o.c||'#6f9f5a',16,h*.36);this.col(x-.2,0,z-.2,x+.2,h*.8,z+.2,'p')}
  vend(x,z,a=0,c='#d6e3e6'){this.at(x,0,z,a,k=>{k.scb(0,.06,0,1,1.8,.7,col(MT.white,c));k.cb(0,0,0,.94,.06,.6,MT.dark);k.quad([-.42,.95,.352],[.3,.95,.352],[.3,1.75,.352],[-.42,1.75,.352],{l:TL.GOODS,c:[1,1,1],s:1,g:.1,f:FL.EMI,sw:0},{uv:[[0,.75],[1,.75],[1,0],[0,0]]});k.cb(.4,1.1,.355,.1,.3,.02,MT.dark);k.cb(-.05,.3,.355,.7,.22,.02,MT.dark)})}
  locker(x,z,a=0,n=6,c='#b9cfcf'){this.at(x,0,z,a,k=>{const w=n*.32;k.scb(0,0,0,w,1.8,.45,col(MT.steel,c));for(let i=0;i<n;i++)for(const y of[.1,1]){k.cb(-w/2+.16+i*.32,y,.226,.29,.82,.012,col(MT.steel,c));k.cb(-w/2+.26+i*.32,y+.4,.235,.03,.1,.02,MT.dark)}})}
  bed(x,z,a=0,o={}){this.at(x,0,z,a,k=>{k.cb(0,.3,0,.95,.08,2,o.F||MT.frameW);k.cb(0,.38,0,.9,.16,1.95,MT.white);k.cb(0,.54,-.75,.55,.1,.35,MT.white);k.cb(0,.54,.3,.94,.05,1.35,o.M||MT.mint);k.cb(0,.2,-1,.95,.75,.04,o.F||MT.frameW);k.cb(0,.2,1,.95,.45,.04,o.F||MT.frameW);k.col(-.48,0,-1,.48,.6,1)})}
  tank(x,z,w,d,h,o={}){const y=o.y??.7;this.at(x,0,z,o.a||0,k=>{if(y>0)k.cb(0,0,0,w,y,d,o.M||MT.steelD);k.cb(0,y,0,w,.05,d,MT.dark);k.cb(0,y+.05,0,w-.06,.08,d-.06,mt(TL.ASPH,hx('#c9b893'),.8));k.box(-w/2+.02,y+.1,-d/2+.02,w/2-.02,y+h-.08,d/2-.02,MT.water,{glass:1,al:.30,i:1});k.cb(0,y+h-.05,0,w,.06,d,MT.dark);k.quad([-w/2+.05,y+h-.06,-d/2+.05],[w/2-.05,y+h-.06,-d/2+.05],[w/2-.05,y+h-.06,d/2-.05],[-w/2+.05,y+h-.06,d/2-.05],MT.litB);
      for(const[i,j]of[[-1,-1],[1,-1],[-1,1],[1,1]])k.cb(i*(w/2-.02),y,j*(d/2-.02),.04,h,.04,MT.dark);const n=Math.min(26,Math.ceil(w*d*4));for(let i=0;i<n;i++)k.leaf((k.R()-.5)*(w-.3),y+.12,(k.R()-.5)*(d-.3),.35+.3*k.R(),TL.REED,k.R()>.5?'#4f9a56':'#8fae4a',2,(h-.3)*(.3+.6*k.R()),{sw:1,i:1});
      const nf=o.fish??Math.ceil(w*2.4);for(let i=0;i<nf;i++)k.fish((k.R()-.5)*(w-.5),y+.3+k.R()*(h-.6),(k.R()-.5)*(d-.4),o.fs||.16+.12*k.R(),k.R()*6.3,o.fc);k.col(-w/2,0,-d/2,w/2,y+h,d/2)})}
  fish(x,y,z,s,a,c){const M=mt(TL.W,hx(c||['#d9c9a0','#8fa9b8','#7f97a0','#e6e2d4'][this.R()*4|0]),1,.4,FL.LEAF,1);this.at(x,y,z,a,k=>{k.quad([-s,0,0],[0,-s*.32,0],[s*.75,0,0],[0,s*.32,0],M,{i:1});k.quad([-s*.75,0,0],[-s*1.35,-s*.28,0],[-s*1.2,0,0],[-s*1.35,s*.28,0],M,{i:1});k.quad([0,s*.2,-s*.12],[s*.5,0,0],[0,s*.2,s*.12],[-s*.6,.0,0],M,{i:1})})}
  vitrine(x,z,w=1.2,d=.7,a=0,fn){this.at(x,0,z,a,k=>{k.cb(0,0,0,w,.8,d,MT.paint);k.cb(0,.8,0,w+.03,.03,d+.03,MT.steel);k.box(-w/2,.83,-d/2,w/2,1.35,d/2,MT.glass,{glass:1,al:.08,i:1});if(fn)k.at(0,.83,0,0,fn);k.col(-w/2,0,-d/2,w/2,1.35,d/2)})}
  console(x,z,a=0,w=1.8){this.at(x,0,z,a,k=>{k.cb(0,0,-.1,w,.7,.55,MT.cream);k.quad([-w/2,.7,.3],[w/2,.7,.3],[w/2,.95,-.1],[-w/2,.95,-.1],MT.panel,{uv:[[0,.5],[w/1.2,.5],[w/1.2,.1],[0,.1]]});k.box(-w/2,.7,-.1,w/2,1.35,-.38,MT.cream);for(let i=0;i<Math.floor(w/.6);i++){const X=-w/2+.3+i*.6;k.quad([X-.22,.98,-.095],[X+.22,.98,-.095],[X+.22,1.3,-.095],[X-.22,1.3,-.095],i%3==1?mt(TL.W,hx('#1f5f86'),1,.2,FL.EMI):MT.scr);for(let j=0;j<5;j++)k.cb(X-.12+j*.05,1.04,-.09,.03,.04+.16*k.R(),.004,MT.lit)}k.col(-w/2,0,-.4,w/2,1.3,.3)})}
  rack(x,z,a=0,n=1,h=2){this.at(x,0,z,a,k=>{k.scb(0,0,0,n*.7,h,.7,MT.steel);k.quad([-n*.35+.04,.15,.353],[n*.35-.04,.15,.353],[n*.35-.04,h-.1,.353],[-n*.35+.04,h-.1,.353],MT.panel)})}
  column(x,z,r,y0,y1,M=MT.white,n=14){this.cyl(x,y0,z,r,y1-y0,M,n,{open:1});this.col(x-r*.85,y0,z-r*.85,x+r*.85,y1,z+r*.85,'c')}
  clock(x,y,z,a=0,r=.3,o={}){this.at(x,y,z,a,k=>{const n=20;k.cyl2(r,.05,o.M||MT.steelD);k.sign('clock',0,0,.045,0,r*2*.92,r*2*.92,{bk:0,n:o.n,i:o.i})})}
  cyl2(r,d,M){const n=20;for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,p=[Math.cos(a)*r,Math.sin(a)*r],q=[Math.cos(b)*r,Math.sin(b)*r];this.quad([p[0],p[1],-d],[q[0],q[1],-d],[q[0],q[1],d],[p[0],p[1],d],M,{n:[p[0]/r,p[1]/r,0],uv:[[0,0],[1,0],[1,1],[0,1]]});if(i%2==0){const c=(i+2)/n*6.2832;this.quad([0,0,d],[p[0],p[1],d],[q[0],q[1],d],[Math.cos(c)*r,Math.sin(c)*r,d],M,{n:[0,0,1]})}}}
  bike(x,z,a=0,c='#5c86a0'){this.at(x,0,z,a,k=>{const M=col(MT.steel,c);for(const X of[-.5,.5]){for(let i=0;i<12;i++){const t=i/12*6.283,u=(i+1)/12*6.283;k.tube([[X+Math.cos(t)*.32,.33+Math.sin(t)*.32,0],[X+Math.cos(u)*.32,.33+Math.sin(u)*.32,0]],.018,MT.rubber,4)}}
      k.tube([[-.5,.33,0],[-.12,.3,0],[.34,.72,0],[-.2,.62,0],[-.5,.33,0]],.018,M,4);k.tube([[-.12,.3,0],[-.24,.85,0]],.016,M,4);k.tube([[.5,.33,0],[.33,.95,0]],.018,M,4);k.tube([[.33,.95,-.25],[.33,.95,.25]],.014,MT.steel,4);k.cb(-.25,.85,0,.24,.05,.14,MT.dark);k.cb(.56,.62,0,.28,.2,.3,MT.mesh)})}
  /* 外観窓割: 壁面に等間隔の窓を開け、奥行きのある室内を見せる */
  facade(ax,c,a0,a1,y0,fl,fh,dir,o={}){const M=o.M||MT.tile,X=ax==='x',n=o.n||Math.max(1,Math.round((a1-a0)/(o.p||3.6))),p=(a1-a0)/n,w=o.w||p*.62,s=o.s??.85,h=o.h??1.45,dp=o.dp??.22,fr=o.fm||MT.frame;
    const Q=(a,b,ya,yb,off,m,ex={})=>{const k=c+dir*off;let P=X?(dir>0?[[a,ya,k],[b,ya,k],[b,yb,k],[a,yb,k]]:[[b,ya,k],[a,ya,k],[a,yb,k],[b,yb,k]]):(dir>0?[[k,ya,b],[k,ya,a],[k,yb,a],[k,yb,b]]:[[k,ya,a],[k,ya,b],[k,yb,b],[k,yb,a]]);this.quad(...P,m,ex)};
    for(let f=0;f<fl;f++){const y=y0+f*fh,ys=y+s,yt=ys+h;Q(a0,a1,y,ys,0,(o.Mb&&o.Mb(f))||M);Q(a0,a1,yt,y+fh,0,M);let e=a0;for(let i=0;i<n;i++){const m=a0+(i+.5)*p,l=m-w/2,r=m+w/2;Q(e,l,ys,yt,0,M);e=r;
        const sd=this.R(),cu=o.open?.05+.2*this.R():this.R()<.25?.98:.25+this.R()*.4,hw=w/2,hh=h/2;const k=c-dir*dp;const RM={l:0,c:[hw/8,hh/4,sd],s:1,g:0,f:FL.ROOM,sw:0},uv=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]];Q(l,r,ys,yt,-dp,RM,{uv,al:cu});
        const d0=Math.min(c,k),d1=Math.max(c,k);if(X){this.quad([l,ys,d1],[r,ys,d1],[r,ys,d0],[l,ys,d0],MT.steel);this.quad([l,yt,d0],[r,yt,d0],[r,yt,d1],[l,yt,d1],M);this.quad([l,ys,d0],[l,ys,d1],[l,yt,d1],[l,yt,d0],M,{n:[1,0,0]});this.quad([r,ys,d1],[r,ys,d0],[r,yt,d0],[r,yt,d1],M,{n:[-1,0,0]})}else{this.quad([d0,ys,r],[d1,ys,r],[d1,ys,l],[d0,ys,l],MT.steel);this.quad([d0,yt,l],[d1,yt,l],[d1,yt,r],[d0,yt,r],M);this.quad([d0,ys,l],[d1,ys,l],[d1,yt,l],[d0,yt,l],M,{n:[0,0,1]});this.quad([d1,ys,r],[d0,ys,r],[d0,yt,r],[d1,yt,r],M,{n:[0,0,-1]})}
        const o2=-dp+.04;Q(l,l+.05,ys,yt,o2,fr);Q(r-.05,r,ys,yt,o2,fr);Q(l,r,ys,ys+.05,o2,fr);Q(l,r,yt-.05,yt,o2,fr);const nm=o.mul||Math.max(1,Math.round(w/1.1));for(let q=1;q<nm;q++){const t=lerp(l,r,q/nm);Q(t-.025,t+.025,ys,yt,o2,fr)}if(o.each)o.each(m,ys,f,i)}
      Q(e,a1,ys,yt,0,M)}}
  done(){return{m:this.m,g:this.g,w:this.w,tf:this.tf,cols:this.cols,floors:this.floors,ramps:this.ramps,acts:this.acts,lifts:this.lifts,lamps:this.lamps,rec:this.rec}}
}
const rep=(a0,a1,n,o)=>Array.from({length:n},(_,i)=>({a:lerp(a0,a1,(i+.5)/n),...o}));
const cur=(a0,a1,s,h,o={})=>[{a:(a0+a1)/2,w:a1-a0,s,h,k:'win',...o}];
/* ============================================================ 追加部材: 椰子・曲線の水盤・動く階段・照明 */
MT.water={...MT.water,f:FL.WET};MT.terr={...MT.terr,g:.5};MT.stone=mt(TL.STONE,hx('#e6d6c4'),1.7);MT.gblk=mt(TL.GBLK,[1,1,1],.8,.3,FL.EMI);MT.coral=mt(TL.W,hx('#a9b8d6'),2,.25);MT.pearl=mt(TL.W,hx('#eef0ea'),2,.35);MT.chrome=mt(TL.W,hx('#dfe6e8'),2,.95);
MT.chrome.m=1;MT.shop=mt(TL.SHOP,[1,1,1],1,.1,FL.EMI);
/* 葉柄: 根元(x,y,z)から向きaへ。up=立上り, L=長さ */
Kit.prototype.leafstalk=function(x,y,z,a,L,up,c,o={}){const n=4,w=(o.w||.34)*L,M0=hx(c),s=Math.sin(a),k=Math.cos(a);let p=[x,y,z],e=up;const P=[p];for(let i=0;i<n;i++){const d=L/n;p=[p[0]+s*Math.cos(e)*d,p[1]+Math.sin(e)*d,p[2]+k*Math.cos(e)*d];P.push(p);e-=(o.bend??.62)}
  for(let i=0;i<n;i++){const A=P[i],B=P[i+1],g=.72+.32*i/n,M=mt(TL.PALM,[M0[0]*g,M0[1]*g,M0[2]*g],1,0,FL.LEAF|(o.fl||0),.25+.2*i),v0=1-i/n,v1=1-(i+1)/n;this.quad([A[0]-k*w/2,A[1],A[2]+s*w/2],[A[0]+k*w/2,A[1],A[2]-s*w/2],[B[0]+k*w/2,B[1],B[2]-s*w/2],[B[0]-k*w/2,B[1],B[2]+s*w/2],M,{uv:[[0,v0],[1,v0],[1,v1],[0,v1]],n:nrm([s*.25,.9,k*.25]),i:o.i})}};
Kit.prototype.palm=function(x,z,h,o={}){const T=[];for(let i=0;i<=5;i++)T.push([x+Math.sin(i*.5)*.05*h*.2,(o.y||0)+h*i/5,z]);for(let i=0;i<5;i++)this.tube([T[i],T[i+1]],(o.r||.17)*(1-.08*i),col(MT.woodD,i%2?'#8a7460':'#7a6552'),8,{i:o.i});const t=T[5],n=o.n||13,L=o.L||2.4;for(let i=0;i<n;i++)this.leafstalk(t[0],t[1]-.1,t[2],i*2.4,L*(.85+.3*this.R()),.95-(i/n)*1.25,o.c||['#6f9a56','#5b8a50','#83a65c'][i%3],{i:o.i,fl:o.fl});this.col(x-.2,o.y||0,z-.2,x+.2,(o.y||0)+h,z+.2,'p')};
Kit.prototype.areca=function(x,z,h=1.8,o={}){const y=o.y||0;this.cyl(x,y,z,.2,.42,o.M||MT.pearl,12,{r2:.27});this.cyl(x,y+.4,z,.24,.02,MT.soil,10);for(let i=0;i<13;i++)this.leafstalk(x+Math.sin(i*2.4)*.05,y+.4,z+Math.cos(i*2.4)*.05,i*2.4,h*(.55+.4*(1-i/13)),1.45-.5*(i/13),['#6f9a50','#86a858','#557f46'][i%3],{bend:.34,w:.36,i:o.i});this.col(x-.22,y,z-.22,x+.22,y+h*.7,z+.22,'p')};
Kit.prototype.plant=function(x,z,h=1.4,o={}){if(o.l||o.c)return this.blob(x,h*.7,z,h*.22,h*.3,h*.22,o.c||'#6f9f5a',18,h*.36),this.cyl(x,0,z,.2,.36,o.M||MT.pearl,12,{r2:.27}),this.cyl(x,.3,z,.04,h*.4,MT.woodD,5),this.col(x-.2,0,z-.2,x+.2,h,z+.2,'p');this.areca(x,z,h*1.15,o)};
/* 花鉢の列(手すり際): 垂れる蔦 */
Kit.prototype.trough=function(x0,z0,x1,z1,y){const X=Math.abs(x1-x0)>Math.abs(z1-z0),L=X?x1-x0:z1-z0,n=Math.max(2,Math.round(L/.55));X?this.box(x0,y,z0-.16,x1,y+.34,z0+.16,MT.pearl):this.box(x0-.16,y,z0,x0+.16,y+.34,z1,MT.pearl);for(let i=0;i<n;i++){const t=(i+.5)/n,a=lerp(x0,x1,t),b=lerp(z0,z1,t);this.blob(a,y+.5,b,.3,.18,.3,['#5f9458','#79a85c','#4f8350'][i%3],5,.55);if(i%2)this.blob(a,y+.12,b,X?.2:.34,.26,X?.34:.2,'#88a878',4,.4)}X?this.col(x0,y,z0-.18,x1,y+.6,z0+.18,'p'):this.col(x0-.18,y,z0,x0+.18,y+.6,z1,'p')};
/* 曲線の水盤: 外形は半径関数 r(θ)。縁に腰掛けられる */
Kit.prototype.basin=function(x,z,rf,h=.42,o={}){const n=o.n||56,rw=o.rim||.5,M=o.M||MT.pearl,P=(i,d)=>{const a=i/n*6.28318,r=rf(a)+d;return[x+Math.sin(a)*r,z+Math.cos(a)*r]};const wl=h-.12;for(let i=0;i<n;i++){const a=P(i,rw),b=P(i+1,rw),c=P(i+1,0),d=P(i,0);this.quad([a[0],0,a[1]],[b[0],0,b[1]],[b[0],h,b[1]],[a[0],h,a[1]],M,{ao:[.8,.8,1,1]});this.quad([a[0],h,a[1]],[b[0],h,b[1]],[c[0],h,c[1]],[d[0],h,d[1]],M,{n:[0,1,0]});this.quad([c[0],.02,c[1]],[d[0],.02,d[1]],[d[0],h,d[1]],[c[0],h,c[1]],o.Mi||MT.tileB);this.quad([x,.03,z],[d[0],.03,d[1]],[c[0],.03,c[1]],[x,.03,z],o.Mb||mt(TL.TILE,hx('#bfe2e6'),1),{n:[0,1,0]});this.quad([x,wl,z],[d[0],wl,d[1]],[c[0],wl,c[1]],[x,wl,z],{...MT.water,g:.8},{n:[0,1,0],glass:1,al:o.al??.38});if(o.col!==0&&i%2===0){const e=P(i,rw*.5),f=P(i+2,rw*.5);this.col(Math.min(e[0],f[0])-.2,0,Math.min(e[1],f[1])-.2,Math.max(e[0],f[0])+.2,h+.1,Math.max(e[1],f[1])+.2,'c')}}};
/* 動く階段。belt=進む向き(ローカル) */
Kit.prototype.escal=function(x,z,dir,run,y0,y1,down){const w=1.05;this.stairs(x,z,dir,w,run,y0,y1,MT.steelD,{rail:0});const R=this.ramps[this.ramps.length-1],a=this.loc(0,0);this.at(x,0,z,dir*Math.PI/2,k=>{const p=k.loc(0,0),q=k.loc(0,1),s=down?-1:1;R.belt=[(q[0]-p[0])*s,(q[1]-p[1])*s];for(const e of[-1,1]){const X=e*(w/2+.1);const P=(z,y)=>[X,y,z];for(const f of[-1,1]){const o=f*.09;const A=[X+o,y0-.45,-.7],B=[X+o,y1-.45,run+.7];const Q=[[X+o,y0-.0,-.7],[X+o,y0-.0,0],[X+o,y1-.0,run],[X+o,y1-.0,run+.7]];const lo=[[X+o,Math.max(y0-.3,y0),-.7],[X+o,y0-.35,0],[X+o,y1-.5,run],[X+o,y1-.35,run+.7]];for(let i=0;i<3;i++){const u=[lo[i],lo[i+1],[Q[i+1][0],Q[i+1][1]+.3,Q[i+1][2]],[Q[i][0],Q[i][1]+.3,Q[i][2]]];k.quad(...(f>0?u:[u[1],u[0],u[3],u[2]]),MT.pearl,{n:[f,0,0]})}}
    k.quad(P(-.5,y0+.3),P(0,y0+.3),P(0,y0+.95),P(-.5,y0+.95),MT.glass,{glass:1,al:.2});k.quad(P(0,y0+.3),P(run,y1+.3),P(run,y1+.95),P(0,y0+.95),MT.glass,{glass:1,al:.2});k.tube([P(-.7,y0+.35),P(-.85,y0+.65),P(-.6,y0+1),P(0,y0+1),P(run,y1+1),P(run+.6,y1+1),P(run+.85,y1+.65),P(run+.7,y1+.35)],.05,MT.teal,7);for(let i=0;i<6;i++)k.cols.push(k.cbx(X-.1,lerp(y0,y1,i/6)-.3,run*i/6,X+.1,lerp(y0,y1,(i+1)/6)+.95,run*(i+1)/6))}})};
/* 埋込照明 */
Kit.prototype.downs=function(x0,z0,x1,z1,y,nx,nz,r=.17){for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=lerp(x0,x1,(i+.5)/nx),z=lerp(z0,z1,(j+.5)/nz);this.cyl(x,y-.03,z,r+.04,.03,MT.frameW,10,{open:1});for(let q=0;q<10;q+=2){const a=q/10*6.283,b=(q+1)/10*6.283,c=(q+2)/10*6.283;this.quad([x,y-.032,z],[x+Math.sin(c)*r,y-.032,z+Math.cos(c)*r],[x+Math.sin(b)*r,y-.032,z+Math.cos(b)*r],[x+Math.sin(a)*r,y-.032,z+Math.cos(a)*r],MT.litW,{n:[0,-1,0],i:1})}}};
/* 真珠灯: 高さの違う三つの乳白球 */
Kit.prototype.pearls=function(x,z){this.cyl(x,-.1,z,.2,.5,MT.concL,12,{r2:.13});this.cyl(x,.4,z,.07,2.5,MT.mintD,9);for(const[a,h,r]of[[0,3.5,.23],[2.1,3.1,.19],[4.2,2.75,.16]]){const X=x+Math.sin(a)*.42,Z=z+Math.cos(a)*.42;this.tube([[x,2.55,z],[X,h-.45,Z],[X,h-.2,Z]],.028,MT.chrome,6);this.lathe(X,Z,[[.03,h-r],[r*.7,h-r*.7],[r,h],[r*.7,h+r*.7],[.01,h+r]],MT.litW,12)}this.lathe(x,z,[[.3,2.4],[.34,2.44],[.3,2.48]],MT.chrome,18);this.col(x-.15,0,z-.15,x+.15,3,z+.15);this.lamps.push([x,3.2,z,1.6])};
/* 日除けの卓 */
Kit.prototype.parasol=function(x,z,c='#eef0ea'){this.cyl(x,0,z,.04,2.5,MT.chrome,7);for(let i=0;i<8;i++){const a=i/8*6.283,b=(i+1)/8*6.283;this.quad([x+Math.sin(a)*1.5,2.15,z+Math.cos(a)*1.5],[x+Math.sin(b)*1.5,2.15,z+Math.cos(b)*1.5],[x,2.65,z],[x,2.65,z],i%2?col(MT.pearl,c):MT.pearl)}this.cyl(x,.68,z,.48,.04,MT.pearl,16);this.cyl(x,0,z,.25,.05,MT.steel,12);for(const a of[.6,2.7,4.8])this.chair(x+Math.sin(a)*.85,z+Math.cos(a)*.85,a+Math.PI,MT.pearl);this.col(x-.5,0,z-.5,x+.5,.8,z+.5)};
Kit.prototype.lounger=function(x,z,a){this.at(x,0,z,a,k=>{const F=MT.pearl;for(const s of[-1,1])k.tube([[s*.3,.32,.95],[s*.3,.32,-.25],[s*.3,.85,-.85]],.025,MT.steel,5),k.tube([[s*.3,.32,.7],[s*.3,0,.8]],.02,MT.steel,4),k.tube([[s*.3,.32,-.3],[s*.3,0,-.5]],.02,MT.steel,4);for(let i=0;i<9;i++)k.cb(0,.33,.88-i*.135,.58,.025,.09,F);for(let i=0;i<6;i++)k.cb(0,.38+i*.088,-.32-i*.1,.58,.06,.02,F);k.col(-.32,0,-.9,.32,.5,.95)})};
