// Puts the player's house on the plot of any family house: takes the old one away, levels the ground, lays a drive.
import {W,clamp,sstep,baseHeight} from './core.js';
const HW=12.5,HD=6.5;
/** the plot the game was made with, at the east edge of Záskalie */
export const FIRST={x:425,z:82,a:.2,drive:[[416.6,75.6],[418.4,66],[419.2,57]],w:4.2};
const local=(p,x,z)=>{const c=Math.cos(p.a),s=Math.sin(p.a),dx=x-p.x,dz=z-p.z;return[dx*c+dz*s,-dx*s+dz*c]};
const toRect=(p,hw,hd,x,z)=>{const[u,v]=local(p,x,z);return Math.hypot(Math.max(0,Math.abs(u)-hw),Math.max(0,Math.abs(v)-hd))};
const toLine=(L,x,z)=>{let d=1e9;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);d=Math.min(d,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return d};
/** homes.json rows: [house x, house z] alone means that the house does not fit there */
export const homes={L:[],at(key){return key&&this.L.find(h=>h[0]===key[0]&&h[1]===key[1]&&h.length>2)}};
/** the bike shop in town, on a free plot beside a side street near the centre */
export const SHOP={x:-4721.5,z:1787,a:-2.984};
export async function loadHomes(){homes.L=(await fetch('world/homes.json').then(r=>r.json())).map(h=>h.length>2&&Math.hypot(h[2]-SHOP.x,h[3]-SHOP.z)<34?h.slice(0,2):h)}
/** levels the shop's plot and paves the yard between its front and the street */
export function placeShop(){const p={...SHOP},at=(u,v)=>[p.x+u*Math.cos(p.a)-v*Math.sin(p.a),p.z+u*Math.sin(p.a)+v*Math.cos(p.a)],v=[];for(let u=-9;u<=9;u+=3)for(let w=-12;w<=6;w+=3)v.push(baseHeight(...at(u,w)));p.y=v.sort((a,b)=>a-b)[v.length>>1];
  const n=W.nx,st=W.step;for(let j=Math.floor((p.z-28-W.z0)/st);j<=(p.z+28-W.z0)/st;j++)for(let i=Math.floor((p.x-28-W.x0)/st);i<=(p.x+28-W.x0)/st;i++){const x=i*st+W.x0,z=j*st+W.z0,[,w]=local(p,x,z),d=Math.max(0,toRect(p,9.5,6.5,...(w<0?at(local(p,x,z)[0],Math.min(0,w+5)):[x,z]))-1.2),q=j*n+i;W.h[q]+=(p.y-W.h[q])*(1-sstep(0,6,d))}
  const px=W.px;for(let j=Math.floor((p.z-22-W.z0)/px);j<=(p.z+22-W.z0)/px;j++)for(let i=Math.floor((p.x-22-W.x0)/px);i<=(p.x+22-W.x0)/px;i++){const q=(j*W.mw+i)*4,[u,w]=local(p,(i+.5)*px+W.x0,(j+.5)*px+W.z0),a=Math.max(Math.abs(u)-9.5,Math.abs(w+10.2)-4.2);W.sdf[q]=Math.min(W.sdf[q],clamp(128+a*14,0,255));if(Math.abs(u)<10.7&&Math.abs(w)<7.7)W.mask2[q+2]=255;if(Math.abs(u)<13&&Math.abs(w+2)<13)W.mask[q]=0}
  W.pads.push({name:'shop',r:[p.x,p.z,19,13,p.a],y:p.y});const old=W.noTree;W.noTree=(x,z)=>old(x,z)||Math.abs(x-p.x)<30&&Math.abs(z-p.z)<30&&(()=>{const[u,w]=local(p,x,z);return Math.abs(u)<12&&w>-15&&w<9})()}
export function placeHome(key){const h=homes.at(key),p=h?{x:h[2],z:h[3],a:h[4],y:h[5],drive:h[6],w:3.4}:{...FIRST};W.house=h?key:null;
  const gone=h?new Set(h[7].map(i=>W.buildings[i])):new Set(W.buildings.filter(b=>toRect(p,HW+4,HD+4,b.x,b.z)<=0));
  if(p.y===undefined){const v=[];for(let u=-12;u<=12;u+=3)for(let w=-6;w<=6;w+=3)v.push(baseHeight(p.x+u*Math.cos(p.a)-w*Math.sin(p.a),p.z+u*Math.sin(p.a)+w*Math.cos(p.a)));p.y=v.sort((a,b)=>a-b)[v.length>>1]}
  W.buildings=W.buildings.filter(b=>!gone.has(b));const by=W.buildings.filter(b=>Math.hypot(b.x-p.x,b.z-p.z)<60);
  // level the plot; the ground next to a neighbour stays as it is
  const n=W.nx,st=W.step,R=30;for(let j=Math.max(0,Math.floor((p.z-R-W.z0)/st));j<=Math.min(W.nz-1,(p.z+R-W.z0)/st);j++)for(let i=Math.max(0,Math.floor((p.x-R-W.x0)/st));i<=Math.min(n-1,(p.x+R-W.x0)/st);i++){const x=i*st+W.x0,z=j*st+W.z0,d=Math.max(0,toRect(p,HW,HD,x,z)-1.4);if(d>7)continue;let dn=1e9;for(const b of by)dn=Math.min(dn,Math.max(0,toRect(b,b.w/2,b.d/2,x,z)-.8));let k=1-sstep(0,7,d);if(dn<8)k*=d?sstep(0,1,dn/(dn+d)):1;const q=j*n+i;W.h[q]+=(p.y-W.h[q])*k}
  // the picture layers: old house off, new house, lawn and drive on
  const px=W.px,each=(x0,z0,r,fn)=>{for(let j=Math.max(0,Math.floor((z0-r-W.z0)/px));j<=Math.min(W.mh-1,(z0+r-W.z0)/px);j++)for(let i=Math.max(0,Math.floor((x0-r-W.x0)/px));i<=Math.min(W.mw-1,(x0+r-W.x0)/px);i++)fn((j*W.mw+i)*4,(i+.5)*px+W.x0,(j+.5)*px+W.z0)};
  for(const b of gone)each(b.x,b.z,Math.hypot(b.w,b.d)/2+2,(q,x,z)=>{if(toRect(b,b.w/2,b.d/2,x,z)<1.6)W.mask2[q+2]=0});
  each(p.x,p.z,32,(q,x,z)=>{const d=toRect(p,HW,HD,x,z);if(d<.6)W.mask2[q+2]=255;if(d<14)W.mask2[q+1]=255;if(d<8)W.mask[q]=0});
  const M=p.drive.reduce((a,b)=>[a[0]+b[0]/p.drive.length,a[1]+b[1]/p.drive.length],[0,0]);each(M[0],M[1],70,(q,x,z)=>{const d=toLine(p.drive,x,z)-p.w/2;if(d<9)W.sdf[q]=Math.min(W.sdf[q],clamp(128+d*14,0,255))});
  const drive={c:'service',w:p.w,p:1,pts:p.drive};W.roads.push(drive);W.pads.unshift({name:'home',r:[p.x,p.z,25,13,p.a],y:p.y});
  W.noTree=(x,z)=>Math.abs(x-p.x)<90&&Math.abs(z-p.z)<90&&(toRect(p,HW,HD,x,z)<4.5||toLine(p.drive,x,z)<p.w/2+1.6);W.home=p}
const AREA=[['Záskalie',100,-50,700],['Kostolec',1100,900,800],['Podmanín',-1704,2700,900],['Považská Teplá',-2928,-714,1000],['Považské Podhradie',-4078,-700,900],['Orlové',-6000,850,560],['Rozkvet',-5095,2900,500],['Stred',-4768,1929,500],['Dedovec',-3535,2900,700],['Udiča',-8233,-3300,950],['Prosné',-8900,-3950,400],['Klapy',-6300,-2080,600],['Horný Milochov',-7800,-1423,600],['Jasenica',-4500,-4200,900],['Podvažie',-3960,-2900,650],['Šebešťanová',-3300,-1850,500],['Plevník-Drienové',-1232,-3576,900],['Sverepec',-7810,6050,1000],['Sverepec motocross',-8010,7330,330],['Kunovec',-7638,4446,500],['Dolný Moštenec',-5198,5424,800],['Horný Moštenec',-4241,6996,800],['Zakvášov',-2400,4320,700],['SNP',-3290,3950,420],['Zemiansky Kvašov',-2823,5570,700],['Praznov',-909,3318,700],['Prečín',411,5802,1000],['Počarová',-3,7399,700],['Horný Lieskov',-5967,7906,700]];
/** the name of the quarter or village around a point */
export function area(x,z){let b=null,bd=1;for(const[n,X,Z,r]of AREA){const d=Math.hypot(x-X,z-Z)/r;if(d<bd){bd=d;b=n}}return b||(x>-2500?'Záskalie valley':'Považská Bystrica')}
