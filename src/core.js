// Loading, world data, height queries and collision.
import * as THREE from 'three';
export const Q={level:2};                     // 0 low .. 3 ultra, set in main.js
export const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let done=0,total=1,cb=()=>{};
export const progress={on(f){cb=f},add(n){total+=n},tick(l){done++;cb(Math.min(1,done/total),l)}};
export async function bin(url){const r=await fetch(url);if(!r.ok)throw Error(url);const b=await r.arrayBuffer(),h=new Uint8Array(b,0,2);
  if(h[0]!==0x1f||h[1]!==0x8b){progress.tick(url);return b}
  const o=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();progress.tick(url);return o}
export async function img(url){const r=await fetch(url);if(!r.ok)throw Error(url);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});progress.tick(url);return b}
export function pixels(bm){const c=new OffscreenCanvas(bm.width,bm.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bm,0,0);return x.getImageData(0,0,bm.width,bm.height).data}
const tc=new Map();
export async function tex(name,{srgb=true,repeat=true,aniso=8,flip=true}={}){const k=name+srgb+repeat+flip;if(tc.has(k))return tc.get(k);
  const p=(async()=>{const r=await fetch(`tex/${name}.webp`);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:flip?'flipY':'none'});const t=new THREE.Texture(b);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;progress.tick(name);return t})();tc.set(k,p);return p}
export const MAIN=new Set(['tertiary','secondary','primary','trunk']);
// One map: Záskalie around 0,0, the gorge and the town to the west of W.tx.
export const W={};
export const inTown=x=>x<W.tx,inMap=(x,z,m=12)=>x>W.x0+m&&x<W.x1-m&&z>W.z0+m&&z<W.z1-m,keep=(p,m)=>{p.x=clamp(p.x,W.x0+m,W.x1-m);p.z=clamp(p.z,W.z0+m,W.z1-m);return p};
export async function loadWorld(){
  progress.add(9);const d='world/';
  const [j,hb,sdf,mk,mk2,trees,far]=await Promise.all([fetch(d+'world.json').then(r=>r.json()),bin(d+'height.bin'),img(d+'sdf.png'),img(d+'mask.png'),img(d+'mask2.png'),bin(d+'trees.bin'),bin(d+'far.bin')]);
  Object.assign(W,j);const n=W.nx,N=n*W.nz,u=new Uint8Array(hb),h=new Float32Array(N);let lineStart=0;
  for(let y=0;y<W.nz;y++){let v=0;for(let x=0;x<n;x++){const i=y*n+x;let d=u[i]|u[N+i]<<8;if(d>32767)d-=65536;if(x===0){lineStart=(lineStart+d)&0xffff;v=lineStart}else v=(v+d)&0xffff;h[i]=v/100}}
  W.h=h;W.x1=W.x0+W.sx;W.z1=W.z0+W.sz;W.cx=W.x0+W.sx/2;W.cz=W.z0+W.sz/2;W.mw=sdf.width;W.mh=sdf.height;W.px=W.sx/W.mw;W.sdf=pixels(sdf);W.mask=pixels(mk);W.mask2=pixels(mk2);for(const b of[sdf,mk,mk2])b.close();W.trees=new DataView(trees);W.nTrees=trees.byteLength/6;W.far=new Int16Array(far);return W}
// identical triangle split to the GPU grid
let patch=null,pavedFn=null,mxH=null,mxS=null;export const setMx=(h,s)=>{mxH=h;mxS=s};export const setPatch=f=>{patch=f},setPaved=f=>{pavedFn=f};
/** ground height: terrain, or the paved road mesh where it lies on top */
export function height(x,z){let t=baseHeight(x,z);if(mxH){const m=mxH(x,z);if(m!==null&&m>t)t=m}if(!patch)return t;const p=patch(x,z);return p!==null&&p>t?p:t}
export function baseHeight(x,z){const n=W.nx;let u=(x-W.x0)/W.step,v=(z-W.z0)/W.step;u=clamp(u,0,n-1.001);v=clamp(v,0,W.nz-1.001);const i=u|0,j=v|0,a=u-i,b=v-j,h=W.h,k=j*n+i,h00=h[k],h10=h[k+1],h01=h[k+n],h11=h[k+n+1];
  return a+b<1?h00+(h10-h00)*a+(h01-h00)*b:h11+(h01-h11)*(1-a)+(h10-h11)*(1-b)}
export function normal(x,z,o=new THREE.Vector3(),e=.8){return o.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize()}
function smp(d,c,x,z){const m=W.mw;let u=clamp((x-W.x0)/W.px-.5,0,m-1.001),v=clamp((z-W.z0)/W.px-.5,0,W.mh-1.001);const i=u|0,j=v|0,a=u-i,b=v-j,k=(j*m+i)*4+c,w=m*4;return lerp(lerp(d[k],d[k+4],a),lerp(d[k+w],d[k+w+4],a),b)}
const dec=v=>(v-128)/14;
export const pavedMap=(x,z)=>dec(smp(W.sdf,0,x,z));
export const paved=(x,z)=>{const i=dec(smp(W.sdf,0,x,z));return pavedFn?pavedFn(x,z,i):i},track=(x,z)=>dec(smp(W.sdf,1,x,z)),path=(x,z)=>dec(smp(W.sdf,2,x,z)),waterD=(x,z)=>dec(smp(W.mask2,0,x,z));
export const forest=(x,z)=>smp(W.mask,0,x,z)/255,rock=(x,z)=>smp(W.mask,1,x,z)/255,farm=(x,z)=>smp(W.mask,2,x,z)/255,yard=(x,z)=>smp(W.mask2,1,x,z)/255;
const SURF={asphalt:{n:'asphalt',mu:1.05,rough:.004,drag:.012,dust:0},track:{n:'track',mu:.72,rough:.030,drag:.028,dust:1},path:{n:'path',mu:.68,rough:.034,drag:.032,dust:.7},grass:{n:'grass',mu:.62,rough:.026,drag:.050,dust:.25},forest:{n:'forest',mu:.60,rough:.045,drag:.055,dust:.5},rock:{n:'rock',mu:.8,rough:.06,drag:.03,dust:.3},mx:{n:'track',mx:1,mu:1.16,rough:.012,drag:.020,dust:1.3},water:{n:'water',mu:.5,rough:.05,drag:.16,dust:0},floor:{n:'floor',mu:.95,rough:0,drag:.012,dust:0}};
export function surface(x,z){for(const f of floors)if(f.in(x,z))return SURF.floor;if(mxS&&mxS(x,z))return SURF.mx;if(paved(x,z)<0)return SURF.asphalt;if(track(x,z)<.1)return SURF.track;if(path(x,z)<.1)return SURF.path;if(waterD(x,z)<-.2)return SURF.water;if(rock(x,z)>.5)return SURF.rock;return forest(x,z)>.5?SURF.forest:SURF.grass}
// things far from the camera are switched off, checked every few metres
const far_=[];let cx_=1e9,cz_=1e9;export const cull=(o,x,z,max)=>{far_.push({o,x,z,max});return o};
export function updateCull(p){if(Math.hypot(p.x-cx_,p.z-cz_)<30)return;cx_=p.x;cz_=p.z;for(const f of far_)f.o.visible=Math.hypot(f.x-p.x,f.z-p.z)<f.max}
// ---- collision: oriented boxes in a hash grid. {x,z,hx,hz,c,s,y0,y1,tag}
const cell=16,grid=new Map();export const floors=[];
export function addBox(x,z,w,d,a,y0=-1e3,y1=1e3,tag=null){const b={x,z,hx:w/2,hz:d/2,c:Math.cos(a),s:Math.sin(a),y0,y1,tag,on:true};const r=Math.hypot(w,d)/2+.1;for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){const k=i*4096+j;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(b)}return b}
export function boxesNear(x,z){return grid.get(Math.floor(x/cell)*4096+Math.floor(z/cell))||[]}
/** push a circle out of every box; returns hit info for the strongest contact */
export function collide(p,r,y0,y1){let hit=null;for(let it=0;it<2;it++)for(const b of boxesNear(p.x,p.z)){if(!b.on||y1<b.y0||y0>b.y1)continue;const dx=p.x-b.x,dz=p.z-b.z,u=dx*b.c+dz*b.s,v=-dx*b.s+dz*b.c,cu=clamp(u,-b.hx,b.hx),cv=clamp(v,-b.hz,b.hz);let nu=u-cu,nv=v-cv,d=Math.hypot(nu,nv);if(d>=r)continue;let pen;
    if(d>1e-5){nu/=d;nv/=d;pen=r-d}else{const a=b.hx-Math.abs(u),e=b.hz-Math.abs(v);if(a<e){nu=Math.sign(u)||1;nv=0;pen=a+r}else{nu=0;nv=Math.sign(v)||1;pen=e+r}}
    const nx=nu*b.c-nv*b.s,nz=nu*b.s+nv*b.c;p.x+=nx*pen;p.z+=nz*pen;if(!hit||pen>hit.pen)hit={nx,nz,pen,box:b}}return hit}
/** distance along a segment to the first box (for camera + sight), 1 = clear */
export function castBoxes(ax,ay,az,bx,by,bz,pad=.12){let best=1;const L=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(L/6)),seen=new Set();for(let i=0;i<=n;i++){const t=i/n;for(const b of boxesNear(lerp(ax,bx,t),lerp(az,bz,t))){if(seen.has(b)||!b.on||b.tag==='low')continue;seen.add(b);const f=(x,z)=>{const dx=x-b.x,dz=z-b.z;return[dx*b.c+dz*b.s,-dx*b.s+dz*b.c]},[u0,v0]=f(ax,az),[u1,v1]=f(bx,bz);let t0=0,t1=1;for(const[o,d,h]of[[u0,u1-u0,b.hx+pad],[v0,v1-v0,b.hz+pad],[ay-(b.y0+b.y1)/2,by-ay,(b.y1-b.y0)/2+pad]]){if(Math.abs(d)<1e-6){if(Math.abs(o)>h){t0=2;break}continue}let a=(-h-o)/d,c=(h-o)/d;if(a>c)[a,c]=[c,a];t0=Math.max(t0,a);t1=Math.min(t1,c)}if(t0<=t1&&t0<best&&t0>=0)best=t0}}return best}
// trees as thin colliders
const tg=new Map(),tcell=8;
export function addTree(x,z,r){const k=Math.floor(x/tcell)*4096+Math.floor(z/tcell);let l=tg.get(k);if(!l)tg.set(k,l=[]);l.push(x,z,r)}
export function collideTrees(p,r){let hit=null;const i=Math.floor(p.x/tcell),j=Math.floor(p.z/tcell);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const l=tg.get(a*4096+b);if(!l)continue;for(let k=0;k<l.length;k+=3){const dx=p.x-l[k],dz=p.z-l[k+1],R=r+l[k+2],d=dx*dx+dz*dz;if(d<R*R&&d>1e-6){const q=Math.sqrt(d);p.x+=dx/q*(R-q);p.z+=dz/q*(R-q);hit={nx:dx/q,nz:dz/q,pen:R-q,tree:true}}}}return hit}
