// Paved roads as their own fine mesh: smooth profiles, crisp edges, markings, posts and guard rails.
// The 2 m terrain is lowered a little underneath, and height() reads the same triangles that are drawn.
import * as THREE from 'three';
import {W,Q,MAIN,inMap,inTown,cull,tex,clamp,lerp,sstep,baseHeight,pavedMap,setPatch,setPaved,paved,waterD,addBox,rng} from './core.js';
import {fogUniforms} from './env.js';
import {TU} from './terrain.js';
// the town has eight times the road length, so its grid is coarser; the shader keeps the edges crisp
const CH=96,cellAt=x0=>inTown(x0)?1.2:.6,REACH=1.0,ORDER={primary:0,trunk:0,secondary:0,tertiary:0,primary_link:1,trunk_link:1,secondary_link:1,tertiary_link:1,living_street:2,pedestrian:3,cycleway:4,unclassified:1,residential:2,service:3,unknown:4};
export const R={roads:[]};
const key=(x,z)=>Math.round(x*2)+','+Math.round(z*2);

/** join road pieces that continue each other, so profiles and dashes run through */
function chain(list){const out=[];const L=list.map(r=>({c:r.c,w:r.w,p:r.pts.map(q=>[...q])}));
  // candidate joins between road ends, straightest first; each end is used once
  const ends=new Map(),C=[];L.forEach((q,i)=>{for(const e of[0,1]){const p=e?q.p[q.p.length-1]:q.p[0];for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(const[j,f]of ends.get((Math.round(p[0])+u)+','+(Math.round(p[1])+v))||[]){const o=L[j];if(j===i||o.c!==q.c||Math.abs(o.w-q.w)>.5||o.p.length<2||q.p.length<2)continue;const s=f?o.p[o.p.length-1]:o.p[0];if(Math.hypot(p[0]-s[0],p[1]-s[1])>.6)continue;const a=e?q.p[q.p.length-2]:q.p[1],b=f?o.p[o.p.length-2]:o.p[1],l1=Math.hypot(p[0]-a[0],p[1]-a[1]),l2=Math.hypot(b[0]-s[0],b[1]-s[1]),d=((p[0]-a[0])*(b[0]-s[0])+(p[1]-a[1])*(b[1]-s[1]))/(l1*l2||1);if(d>.72)C.push([d,i,e,j,f])}
    const k=Math.round(p[0])+','+Math.round(p[1]);(ends.get(k)||ends.set(k,[]).get(k)).push([i,e])}});
  const lk=L.map(()=>[null,null]),up=L.map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i};
  for(const[,i,e,j,f]of C.sort((a,b)=>b[0]-a[0])){if(lk[i][e]||lk[j][f]||root(i)===root(j))continue;lk[i][e]=[j,f];lk[j][f]=[i,e];up[root(i)]=root(j)}
  const seen=new Set();for(let i=0;i<L.length;i++){if(seen.has(i)||lk[i][0]&&lk[i][1])continue;let k=i,inn=lk[i][0]?1:0;const p=[];for(;;){seen.add(k);const q=inn?[...L[k].p].reverse():L[k].p;p.push(...(p.length?q.slice(1):q));const n=lk[k][inn?0:1];if(!n)break;[k,inn]=n}out.push({c:L[i].c,w:L[i].w,p})}
  return out}
function resample(P,st){const o=[P[0]];let acc=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;let t=st-acc;while(t<=l){o.push([a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l]);t+=st}acc=(l-(t-st))}const e=P[P.length-1],q=o[o.length-1];if(Math.hypot(e[0]-q[0],e[1]-q[1])>.3)o.push([...e]);else if(o.length>1)o[o.length-1]=[...e];return o}

export function shapeRoads(){
  const roads=chain(W.roads.filter(r=>r.p)).sort((a,b)=>(ORDER[a.c]??5)-(ORDER[b.c]??5)||b.p.length-a.p.length);
  // segment hash
  const hc=16,H=new Map(),put=(x,z,ri,k)=>{const c=Math.floor(x/hc)*4096+Math.floor(z/hc);let l=H.get(c);if(!l)H.set(c,l=[]);l.push(ri,k)};
  const hits=[],mark=new Int32Array(roads.length),slot=new Int32Array(roads.length);let turn=0;
  /** nearest point on every road close to (x,z), for roads with index < lim. Runs a few million times while loading */
  const query=(x,z,lim,reach)=>{hits.length=0;turn++;const r=Math.ceil(reach/hc),ci=Math.floor(x/hc),cj=Math.floor(z/hc),far=(reach+3)*(reach+3);for(let i=ci-r;i<=ci+r;i++){const gx=x<i*hc?i*hc-x:x>(i+1)*hc?x-(i+1)*hc:0;for(let j=cj-r;j<=cj+r;j++){const gz=z<j*hc?j*hc-z:z>(j+1)*hc?z-(j+1)*hc:0;if(gx*gx+gz*gz>far)continue;const l=H.get(i*4096+j);if(!l)continue;for(let n=0;n<l.length;n+=2){const ri=l[n];if(ri>=lim)continue;const k=l[n+1],p=roads[ri].p,a=p[k],ax=x-a[0],az=z-a[1];if(ax*ax+az*az>far)continue;const b=p[k+1],dx=b[0]-a[0],dz=b[1]-a[1];let t=(ax*dx+az*dz)/(dx*dx+dz*dz);t=t<0?0:t>1?1:t;const ex=ax-dx*t,ez=az-dz*t,d=ex*ex+ez*ez;let h;if(mark[ri]!==turn){mark[ri]=turn;slot[ri]=hits.length;hits.push(h={r:ri,d:1e9,k:0,t:0,side:1})}else h=hits[slot[ri]];if(d<h.d){h.d=d;h.k=k;h.t=t;h.side=dx*ez-dz*ex>0?1:-1}}}}for(const h of hits)h.d=Math.sqrt(h.d);return hits};
  const surf=(x,z,lim=1e9)=>{let sw=0,y=0;for(const h of query(x,z,lim,13)){const q=roads[h.r],yy=lerp(q.y[h.k],q.y[h.k+1],h.t),e=Math.max(0,h.d-q.w*.42),f=Math.max(0,1-h.d/14);const w=f*f*(MAIN.has(q.c)?6:1)/((e*e+.06)*(1+e));sw+=w;y+=yy*w}return sw>0?y/sw:null};
  const pads=W.pads||[];
  roads.forEach((q,ri)=>{let p=resample(q.p,2);for(let it=0;it<6;it++){const o=p.map(a=>a);for(let i=1;i<p.length-1;i++)o[i]=[(p[i-1][0]+2*p[i][0]+p[i+1][0])/4,(p[i-1][1]+2*p[i][1]+p[i+1][1])/4];p=o}q.p=p;const n=p.length,y=p.map(a=>baseHeight(a[0],a[1])),pin=new Uint8Array(n);
    // side roads meet the bigger road at its own height
    p.forEach((a,i)=>{for(const h of query(a[0],a[1],ri,8))if(h.d<roads[h.r].w/2+.6){y[i]=surf(a[0],a[1],ri);pin[i]=1;break}for(const c of pads)if(Math.abs(a[0]-c.r[0])<c.r[2]/2+9&&Math.abs(a[1]-c.r[1])<c.r[3]/2+9)pin[i]=1});
    const its=MAIN.has(q.c)?150:60;let Y=Float64Array.from(y);for(let it=0;it<its;it++){const o=Float64Array.from(Y);for(let i=0;i<n;i++)if(!pin[i])o[i]=(Y[Math.max(0,i-1)]+2*Y[i]+Y[Math.min(n-1,i+1)])/4;Y=o}
    q.y=Y;q.s=new Float32Array(n);for(let i=1;i<n;i++)q.s[i]=q.s[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);for(let i=0;i<n-1;i++)put((p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2,ri,i)});
  R.roads=roads;
  /** distance to the paved edge with rounded corners where roads join */
  const edge=(x,z)=>{let e=99;for(const h of hits){const d=h.d-roads[h.r].w/2;const k=1.7,f=Math.max(0,k*2-Math.abs(e-d));e=e>90?d:Math.min(e,d)-f*f/(k*8)}return e};
  /** a strip of kerb or gravel squeezed between a road and a paved yard is paved over */
  const gap=(x,z,e)=>{if(e<-.3||e>1.6)return false;let o=null;for(const h of hits)if(!o||h.d-roads[h.r].w/2<o.d-roads[o.r].w/2)o=h;const q=roads[o.r],a=q.p[o.k],b=q.p[o.k+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])*o.side,s=2-e,X=x-(b[1]-a[1])/l*s,Z=z+(b[0]-a[0])/l*s;return pavedMap(X,Z)<-.6};
  const farOff=(x,z)=>W.sdf[(clamp((z-W.z0)/W.px|0,0,W.mh-1)*W.mw+clamp((x-W.x0)/W.px|0,0,W.mw-1))*4]===255;
  // lower + smooth the terrain under and beside the roads
  const n=W.nx,old=W.h.slice();for(let j=0;j<W.nz;j++)for(let i=0;i<n;i++){const x=i*W.step+W.x0,z=j*W.step+W.z0;if(farOff(x,z))continue;const g=paved(x,z);if(g>8.8)continue;query(x,z,1e9,13);if(!hits.length)continue;const e=edge(x,z);if(e>7)continue;const y=surf(x,z)-.13;const t=sstep(inTown(x)?2.4:1.6,6.5,e);W.h[j*n+i]=lerp(y,old[j*n+i]+(e<1.6?0:0),t)}
  // fine mesh chunks
  const ncx=W.sx/CH,ncz=W.sz/CH,chunks=[];
  for(let cj=0;cj<ncz;cj++)for(let ci=0;ci<ncx;ci++){const x0=ci*CH+W.x0,z0=cj*CH+W.z0,CELL=cellAt(x0),TW=inTown(x0),S0=TW?.95:.25,S1=TW?2.2:REACH,K=Math.round(CH/CELL),P=K+1;let any=false;for(let a=0;a<=12&&!any;a++)for(let b=0;b<=12;b++)if(paved(x0+a*8,z0+b*8)<6.5){any=true;break}if(!any)continue;
    const E=new Float32Array(P*P).fill(9),Yy=new Float32Array(P*P),A=new Float32Array(P*P*4);let cnt=0;
    for(let j=0;j<P;j++)for(let i=0;i<P;i++){const x=x0+i*CELL,z=z0+j*CELL,k=j*P+i;if(farOff(x,z))continue;const g=paved(x,z);if(g>(TW?4.6:3.2))continue;query(x,z,1e9,13);let e=hits.length?edge(x,z):9;const pad=g<e-.7;if(pad)e=g;if(hits.length&&gap(x,z,e))e=Math.min(e,-.6);if(e>S1+CELL*1.5)continue;
      let m=null,o=null,es=9;for(const h of hits){const q=roads[h.r];if(!o||h.d-q.w/2<o.d-roads[o.r].w/2)o=h;if(MAIN.has(q.c)&&(!m||h.d<m.d))m=h}for(const h of hits)if(h!==m)es=Math.min(es,h.d-roads[h.r].w/2);
      const T=baseHeight(x,z);let y=surf(x,z);if(pad)y=y===null?T+.035:lerp(y,T+.035,sstep(.2,3,hits.length?edge(x,z):9));
      if(e>S0)y=lerp(y,Math.min(y,T)-.10,sstep(S0,S1,e));
      E[k]=e;Yy[k]=y;const h=m&&m.d<roads[m.r].w/2+2?m:o;let mk=0,s=0,lat=0;if(h){const q=roads[h.r];s=lerp(q.s[h.k],q.s[h.k+1],h.t);lat=h.side*h.d;if(h===m){const L=q.s[q.s.length-1];mk=sstep(4,14,Math.min(s,L-s))*sstep(.1,1.0,es)}}
      A.set([e,lat,s,mk],k*4);cnt++}
    if(cnt)chunks.push({x0,z0,ci,cj,CELL,K,E,Y:Yy,A})}
  const grid=new Map();for(const c of chunks)grid.set(c.cj*256+c.ci,c);
  setPatch((x,z)=>{const u=(x-W.x0)/CH,v=(z-W.z0)/CH,ci=Math.floor(u),cj=Math.floor(v),c=grid.get(cj*256+ci);if(!c)return null;const{CELL,K}=c,P=K+1,a=(x-c.x0)/CELL,b=(z-c.z0)/CELL,i=Math.min(K-1,a|0),j=Math.min(K-1,b|0),k=j*P+i,f=a-i,g=b-j,E=c.E,Y=c.Y;if(E[k]>8||E[k+1]>8||E[k+P]>8||E[k+P+1]>8)return null;const y=f+g<1?Y[k]+(Y[k+1]-Y[k])*f+(Y[k+P]-Y[k])*g:Y[k+P+1]+(Y[k+P]-Y[k+P+1])*(1-f)+(Y[k+1]-Y[k+P+1])*(1-g);return CELL>1&&Math.max(E[k],E[k+1],E[k+P],E[k+P+1])>1?Math.max(y,baseHeight(x,z)):y});
  setPaved((x,z,img)=>{if(img>4.5)return img;query(x,z,1e9,13);if(!hits.length)return img;const e=edge(x,z);return img<e-.7?img:gap(x,z,e)?Math.min(e,-.6):e});
  R.chunks=chunks;R.query=(x,z,r=13)=>query(x,z,1e9,r);R.surf=surf;R.edge=(x,z)=>{query(x,z,1e9,13);return hits.length?edge(x,z):99};
}

export async function makeRoads(scene){
  const [a,nr,d,g4]=await Promise.all([tex('road',{aniso:16}),tex('road_n',{srgb:false,aniso:16}),tex('road_d',{srgb:false,aniso:8}),tex('g4',{aniso:8})]);
  const mat=new THREE.MeshStandardMaterial({roughness:.9});mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{tA:{value:a},tRn:{value:nr},tD:{value:d},tG:{value:g4},tNoise:TU.tNoise,tMask2:TU.tMask2,uSize:TU.uSize,uOrg:TU.uOrg});fogUniforms(s);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aR;varying vec4 vR;varying vec3 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aR;vP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D tA,tRn,tD,tG,tNoise,tMask2;uniform vec2 uSize,uOrg;varying vec4 vR;varying vec3 vP;vec3 rN;float rR;`).replace('#include <map_fragment>',`
vec2 w=vP.xz;float dist=length(vFogW-cameraPosition),far=smoothstep(12.,70.,dist);
vec3 nA=texture2D(tNoise,w*.0061).rgb,nB=texture2D(tNoise,w*.043).rgb,nC=texture2D(tNoise,w*.31).rgb,nD=texture2D(tNoise,w*1.7).rgb;
float e=vR.x+(nC.r-.5)*.10+(nD.g-.5)*.05,al=abs(vR.y);
vec2 u=w/1.6,u2=mat2(.8,.6,-.6,.8)*w/2.3+.37;float bl=smoothstep(.42,.58,nB.b);
vec3 A=mix(texture2D(tA,u).rgb,texture2D(tA,u2).rgb,bl);vec3 rt=mix(texture2D(tRn,u).rgb,texture2D(tRn,u2).rgb,bl);
vec3 dt=texture2D(tD,w/12.).rgb,dt2=texture2D(tD,mat2(.6,-.8,.8,.6)*w/17.+.21).rgb;
A=pow(A,vec3(.92));A*=mix(.80,1.16,nA.r)*mix(.92,1.07,nB.g);
float main_=smoothstep(.2,.8,vR.w);
float wheel=exp(-pow((al-1.35)/.42,2.));A*=1.-.13*wheel*main_;A*=1.+.05*exp(-pow((al-2.45)/.3,2.))*main_;
float patch_=smoothstep(.25,.55,dt.g)*step(.52,nA.g);float rim=smoothstep(.3,.42,dt.g)*smoothstep(.56,.44,dt.g)*step(.52,nA.g);A=mix(A,A*vec3(.60,.61,.64),patch_);
float wear=smoothstep(.35,.65,nB.r+(1.-main_)*.16);float ck=max(dt.r*wear,dt2.r*.8*smoothstep(.5,.7,nA.b+.1));
float seam=smoothstep(.028,.006,abs(al-.04+(nC.b-.5)*.05))*main_*.7;ck=max(ck,seam*smoothstep(.40,.55,nB.b));
float ekc=smoothstep(.035,.008,abs(e+.34+(nC.g-.5)*.22))*smoothstep(.45,.6,nB.g);ck=max(ck,ekc*.8);
A*=1.-.72*ck;A*=mix(1.,.72,smoothstep(.62,.88,dt.b)*.8);A*=1.-rim*.45;
float dust=smoothstep(-.75,.0,e+(nC.b-.5)*.5);A=mix(A,A*.55+vec3(.115,.098,.072),dust*.55);
float rgh=.90-.12*wheel*main_-.10*patch_-.14*smoothstep(.6,.9,dt.b);
// worn paint: edge lines and a dashed centre line on the main road
float chip=smoothstep(.30,.52,rt.b*.35+nD.r*.4+nC.g*.45)*(1.-ck);float aw=fwidth(vR.y)*.75+.004;
float lnE=smoothstep(.055+aw,.055-aw,abs(vR.x+.28))*(vR.x<-.05?1.:0.);float dash=step(fract(vR.z/9.),.334)*smoothstep(.055+aw,.055-aw,al);
float pn=max(lnE,dash)*smoothstep(.86,1.,vR.w)*chip*.86*step(vR.x,.1);A=mix(A,vec3(.62,.61,.57)*mix(.8,1.05,nB.r),pn);rgh=mix(rgh,.62,pn);
// gravel shoulder
vec3 G=texture2D(tG,w*.42).rgb*mix(vec3(.74,.70,.64),vec3(1.,.96,.88),nB.r);float gr=smoothstep(-.035,.035,e);if(w.x<${W.tx.toFixed(1)}){if(e>1.0+(nC.b-.5)*.2)discard;float yd=smoothstep(.45,.55,texture2D(tMask2,(w-uOrg)/uSize).g);vec3 GG=G;vec2 sl=abs(fract(w*.8)-.5);G=(texture2D(tA,w*.5).rgb*.7+.075)*vec3(1.35,1.31,1.24)*mix(.85,1.08,nB.r)*mix(1.-.28*smoothstep(.485,.497,max(sl.x,sl.y)),1.,far);G=mix(vec3(.46,.455,.44)*mix(.8,1.05,nC.g),G,smoothstep(.15,.17,vR.x));G=mix(GG,G,yd);}
float lip=smoothstep(-.06,.0,e)*smoothstep(.10,.02,e);A*=1.-lip*.35;
diffuseColor.rgb=mix(A,G,gr);rR=mix(rgh,.95,gr);
rN=vec3(rt.xy*2.-1.,0.)*mix(.85,.12,far)*(1.-gr*.4);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=rR;').replace('#include <normal_fragment_begin>','vec3 bN=normalize(vNormal);vec3 normal=normalize(bN+(viewMatrix*vec4(rN.x,0.,rN.y,0.)).xyz);vec3 nonPerturbedNormal=bN;').replace('#include <normal_fragment_maps>','')};
  mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2;R.mat=mat;
  for(const c of R.chunks){const{CELL,K}=c,P=K+1;const id=new Int32Array(P*P).fill(-1),p=[],nn=[],ar=[],ix=[];const at=(i,j)=>{const k=j*P+i;if(id[k]<0){id[k]=p.length/3;const x=c.x0+i*CELL,z=c.z0+j*CELL,y=c.Y[k];p.push(x,y,z);const h=(a,b,s)=>{const q=(j+b)*P+i+a;return i+a>=0&&i+a<P&&j+b>=0&&j+b<P&&c.E[q]<8?c.Y[q]:null};const l=h(-1,0),r=h(1,0),u=h(0,-1),d=h(0,1);const gx=l!==null&&r!==null?(l-r)/2:l!==null?l-y:r!==null?y-r:0,gz=u!==null&&d!==null?(u-d)/2:u!==null?u-y:d!==null?y-d:0,L=Math.hypot(gx,CELL,gz);nn.push(gx/L,CELL/L,gz/L);ar.push(c.A[k*4],c.A[k*4+1],c.A[k*4+2],c.A[k*4+3])}return id[k]};
    for(let j=0;j<K;j++)for(let i=0;i<K;i++){const k=j*P+i,E=c.E;if(E[k]>8||E[k+1]>8||E[k+P]>8||E[k+P+1]>8)continue;const A=at(i,j),B=at(i+1,j),C=at(i,j+1),D=at(i+1,j+1);ix.push(A,C,B,B,C,D)}
    if(!ix.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nn,3));g.setAttribute('aR',new THREE.Float32BufferAttribute(ar,4));g.setIndex(ix);c.A=null;g.computeBoundingSphere();const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);cull(m,c.x0+48,c.z0+48,2600)}
  furniture(scene)}

function furniture(scene){const r=rng(77),posts=[],rail=[],man=[];
  const hs=new Set();for(const b of W.buildings)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)hs.add((Math.floor(b.x/26)+i)+','+(Math.floor(b.z/26)+j));const nearHouse=(x,z)=>hs.has(Math.floor(x/26)+','+Math.floor(z/26));
  for(const q of R.roads){if(!MAIN.has(q.c))continue;const n=q.p.length;let next=12,mh=30,runs={1:[],'-1':[]};const flush=s=>{if(runs[s].length>=8)rail.push(runs[s]);runs[s]=[]};
    for(let i=1;i<n-1;i++){const a=q.p[i-1],b=q.p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,[x,z]=q.p[i];if(!inMap(x,z,14))continue;const town=nearHouse(x,z,38);
      for(const s of[1,-1]){const ox=-tz*s,oz=tx*s,X=x+ox*(q.w/2+.95),Z=z+oz*(q.w/2+.95);const drop=q.y[i]-Math.min(baseHeight(x+ox*7,z+oz*7),baseHeight(x+ox*9.5,z+oz*9.5));const clear=R.edge(X,Z)>.6&&paved(X,Z)>.6;if(drop>1.5&&clear&&waterD(x,z)>2.2)runs[s].push([X,Z,q.y[i]]);else flush(s)}
      if(q.s[i]>next&&!town){next=q.s[i]+30;for(const s of[1,-1]){const X=x-tz*s*(q.w/2+.80),Z=z+tx*s*(q.w/2+.80);if(R.edge(X,Z)>.55&&waterD(X,Z)>1.2)posts.push([X,Z,Math.atan2(tz,tx)+(s>0?0:Math.PI)])}}
      if(q.s[i]>mh&&town){mh=q.s[i]+38+r()*20;const o=(r()<.5?-1:1)*(1.25+r()*.2);man.push([x-tz*o,z+tx*o])}}
    flush(1);flush(-1)}
  const M4=new THREE.Matrix4(),qt=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1),V=new THREE.Vector3();
  const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
  // white marker posts with a black band and orange reflector
  if(posts.length){const g=new THREE.CylinderGeometry(.055,.065,1.25,10).translate(0,.45,0),t=cv(64,256,(x,w,h)=>{x.fillStyle='#e9e8e2';x.fillRect(0,0,w,h);x.fillStyle='#151515';x.fillRect(0,h*.10,w,h*.17);x.fillStyle='#ff8a1c';x.fillRect(w*.10,h*.13,w*.3,h*.11);x.fillStyle='#ff8a1c';x.fillRect(w*.6,h*.13,w*.3,h*.11);const k=x.createLinearGradient(0,h*.55,0,h);k.addColorStop(0,'rgba(90,75,50,0)');k.addColorStop(1,'rgba(90,75,50,.75)');x.fillStyle=k;x.fillRect(0,h*.5,w,h*.5)});const m=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({map:t,roughness:.55}),posts.length);posts.forEach((p,i)=>m.setMatrixAt(i,M4.compose(V.set(p[0],baseHeight(p[0],p[1]),p[1]),qt.setFromAxisAngle(up,-p[2]),one)));m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
  // steel W-beam rails where the ground falls away
  if(rail.length){const pr=[[-.16,.0],[-.115,.075],[-.045,.075],[0,.015],[.045,.075],[.115,.075],[.16,0]],p=[],n=[],ix=[],sp=[];for(const run of rail){const N=run.length;let base=p.length/3;run.forEach((c,i)=>{const a=run[Math.max(0,i-1)],b=run[Math.min(N-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;R.query(c[0],c[1]);const h=R.query(c[0],c[1]).sort((u,v)=>u.d-v.d)[0],q=R.roads[h.r],A=q.p[h.k];if((A[0]-c[0])*nx+(A[1]-c[1])*nz<0){nx=-nx;nz=-nz}const end=Math.min(i,N-1-i),yy=c[2]+.60-(end===0?.42:0);
        pr.forEach((o,k)=>{p.push(c[0]+nx*o[1],yy+o[0],c[1]+nz*o[1]);const o0=pr[Math.max(0,k-1)],o1=pr[Math.min(6,k+1)],dy=o1[0]-o0[0],dn=o1[1]-o0[1],L=Math.hypot(dy,dn);n.push(nx*dy/L,-dn/L,nz*dy/L);if(i&&k){const e=base+i*7+k;ix.push(e-8,e-7,e-1,e-1,e-7,e)}});
        if(i%2===0)sp.push([c[0]-nx*.06,c[2],c[1]-nz*.06,Math.atan2(nz,nx)]);if(i){const L=Math.hypot(c[0]-run[i-1][0],c[1]-run[i-1][1]);addBox((c[0]+run[i-1][0])/2,(c[1]+run[i-1][1])/2,L,.16,Math.atan2(c[1]-run[i-1][1],c[0]-run[i-1][0]),c[2]-1.5,c[2]+.78,'low')}})}
    const st=new THREE.MeshStandardMaterial({color:0xa9adb0,roughness:.42,metalness:.75,side:2}),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);const m=new THREE.Mesh(g,st);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
    const pm=new THREE.InstancedMesh(new THREE.BoxGeometry(.07,1.6,.11).translate(0,-.06,0),st,sp.length);sp.forEach((s,i)=>pm.setMatrixAt(i,M4.compose(V.set(s[0],s[1],s[2]),qt.setFromAxisAngle(up,-s[3]),one)));pm.castShadow=true;pm.frustumCulled=false;scene.add(pm)}
  // manhole covers
  if(man.length){const t=cv(256,256,(x,w)=>{x.fillStyle='#4b4844';x.fillRect(0,0,w,w);x.fillStyle='#2b2927';x.beginPath();x.arc(128,128,116,0,7);x.fill();x.fillStyle='#5b5752';x.beginPath();x.arc(128,128,108,0,7);x.fill();x.fillStyle='#35322f';for(let i=-6;i<7;i++)for(let j=-6;j<7;j++)if(Math.hypot(i,j)<6.1)x.fillRect(128+i*16-5+(j&1)*8,128+j*16-5,10,10)});const g=new THREE.CircleGeometry(.36,28).rotateX(-Math.PI/2),m=new THREE.MeshStandardMaterial({map:t,roughness:.5,metalness:.55,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});const im=new THREE.InstancedMesh(g,m,man.length),nn=new THREE.Vector3();man.forEach((c,i)=>{const y=(a,b)=>R.surf(c[0]+a,c[1]+b);nn.set(y(-.4,0)-y(.4,0),.8,y(0,-.4)-y(0,.4)).normalize();im.setMatrixAt(i,M4.compose(V.set(c[0],y(0,0)+.006,c[1]),qt.setFromUnitVectors(up,nn),one))});im.receiveShadow=true;im.frustumCulled=false;scene.add(im)}
  R.stats={posts:posts.length,rail:rail.length,man:man.length}}
