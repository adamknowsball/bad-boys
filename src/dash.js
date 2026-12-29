// The KuKirin G2 display: wide dark glass under an angular hood, drawn live from the scooter's state.
import * as THREE from 'three';
import {clamp} from './core.js';
export const MODES=['ECO','SPORT','RACE'],MODE_V=[.5,.78,1],MODE_F=[.65,.85,1];
// seven segments: a b c d e f g
const SEG=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
function digit(x,ch,X,Y,w,h,on,off){const t=h*.13,g=t*.18,H=h/2,bar=(a,b,hor,L)=>{x.beginPath();if(hor){x.moveTo(a+g,b);x.lineTo(a+t/2+g,b-t/2);x.lineTo(a+L-t/2-g,b-t/2);x.lineTo(a+L-g,b);x.lineTo(a+L-t/2-g,b+t/2);x.lineTo(a+t/2+g,b+t/2)}else{x.moveTo(a,b+g);x.lineTo(a+t/2,b+t/2+g);x.lineTo(a+t/2,b+L-t/2-g);x.lineTo(a,b+L-g);x.lineTo(a-t/2,b+L-t/2-g);x.lineTo(a-t/2,b+t/2+g)}x.closePath();x.fill()},P={a:[0,0,1,w],b:[w,0,0,H],c:[w,H,0,H],d:[0,h,1,w],e:[0,H,0,H],f:[0,0,0,H],g:[0,H,1,w]},s=ch>=0?SEG[ch]:'';for(const pass of[0,1])for(const k in P){const lit=s.includes(k);if(+lit!==pass)continue;const c=lit?on:off;if(!c)continue;x.fillStyle=c;x.shadowBlur=lit?h*.12:0;x.shadowColor='#b66cff';const p=P[k];bar(X+p[0],Y+p[1],p[2],p[3])}x.shadowBlur=0}
/** draws the lit display into w x h pixels */
export function drawDash(x,v,w,h){const k=w/480;x.save();x.scale(k,h/160);x.fillStyle='#07070b';x.fillRect(0,0,480,160);const W='#f6eaff',V='#9b6be8',off='#ffffff0c',on=v.rider||v.kmh>.5,F="'Barlow Condensed'";
  if(on){const m=v.md??2;
    x.textAlign='center';x.font='800 15px '+F;MODES.forEach((n,i)=>{const y=34+i*22,l=i===m,c=['#38ff6a','#ffc53a','#ff4d5e'][i];x.shadowBlur=l?10:0;x.shadowColor=c;x.fillStyle=l?c:'#ffffff14';x.fillRect(84,y,40,16);if(l)x.fillRect(38,y+5,46,6);x.shadowBlur=0;x.fillStyle=l?'#07120a':'#ffffff30';x.fillText(n,104,y+13)});
    const n=Math.min(99,Math.round(v.kmh));digit(x,n>9?n/10|0:-1,192,28,34,74,W,off);digit(x,n%10,243,28,34,74,W,off);x.textAlign='left';x.fillStyle='#cdb6ee';x.font='600 17px '+F;x.fillText('kmh',288,104);
    // battery, distance and the three touch buttons
    x.fillStyle=V;x.beginPath();x.arc(18,133,8,0,7);x.fill();x.fillStyle='#07070b';x.beginPath();x.moveTo(20,126);x.lineTo(13,134);x.lineTo(18,134);x.lineTo(16,140);x.lineTo(23,132);x.lineTo(18,132);x.fill();const b=Math.ceil(v.fuel*10-.001);for(let i=0;i<10;i++){const l=i<b;x.fillStyle=l?(b<3?'#ff4d5e':W):'#ffffff12';x.shadowBlur=l?6:0;x.shadowColor=V;x.fillRect(32+i*11,126,9,14)}x.shadowBlur=0;
    const km=Math.floor(123+(v.odo||0)/1000)%1000;String(km).padStart(3,' ').split('').forEach((c,i)=>digit(x,c===' '?-1:+c,164+i*15,125,9,16,W,off));x.fillStyle='#cdb6ee';x.font='600 13px '+F;x.fillText('km',209,141);
    x.textAlign='center';x.lineWidth=2;x.font='700 14px '+F;['light','mode','set'].forEach((t,i)=>{const X=236+i*78;x.strokeStyle=V;x.shadowBlur=6;x.shadowColor=V;x.beginPath();x.roundRect(X,125,66,16,8);x.stroke();x.shadowBlur=0;x.fillStyle=i===0&&v.light?.intensity>0?'#fff':'#b795ee';x.fillText(t,X+33,138)});
    // icons and the little blue window
    x.fillStyle=v.light?.intensity>0?'#35b8ff':'#35b8ff40';x.beginPath();x.arc(346,29,4,0,7);x.fill();x.fillStyle=W;x.shadowBlur=6;x.shadowColor=V;x.fillRect(375,26,13,10);x.strokeStyle=W;x.beginPath();x.arc(381.5,26,4,Math.PI,0);x.stroke();x.shadowBlur=0;x.fillStyle='#0c2026';x.fillRect(322,44,122,60);x.fillStyle='#5fe9ff';x.shadowBlur=10;x.shadowColor='#1cc4e8';x.font='italic 800 29px '+F;x.fillText('KuKirin',383,84);x.shadowBlur=0}
  x.restore()}
/** the housing and the glass, fixed to the handlebar */
export function addDash(v){const st=v.n.steer;if(!st)return;const old=v.n.steer_screen;if(old)old.visible=false;
  const c=document.createElement('canvas');c.width=480;c.height=160;const x=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  const g=new THREE.Group(),hs=new THREE.Shape(),pts=[[-.094,-.030],[.094,-.030],[.103,.012],[.098,.026],[.05,.036],[0,.045],[-.05,.036],[-.098,.026],[-.103,.012]];pts.forEach((p,i)=>i?hs.lineTo(...p):hs.moveTo(...p));
  const body=new THREE.Mesh(new THREE.ExtrudeGeometry(hs,{depth:.022,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2}).translate(0,0,-.027),new THREE.MeshStandardMaterial({color:0x17181b,roughness:.5,metalness:.2}));
  // hood: a folded brow that stands over the glass
  const top=[[-.105,.012],[-.098,.029],[-.05,.039],[0,.048],[.05,.039],[.098,.029],[.105,.012]],P=[],I=[];for(const[a,b]of top)P.push(a,b,-.026,a*.985,b+.002,.022,a*.96,b-.004,.021,a*.96,b-.005,-.002);for(let i=0;i<top.length-1;i++)for(let j=0;j<3;j++){const a=i*4+j,b=a+4;I.push(a,a+1,b,b,a+1,b+1)}const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));hg.setIndex(I);const hn=hg.toNonIndexed();hn.computeVertexNormals();const hood=new THREE.Mesh(hn,new THREE.MeshStandardMaterial({color:0x25272b,roughness:.42,metalness:.35,side:2}));
  const mt=new THREE.MeshStandardMaterial({color:0x050507,roughness:.12,metalness:0,emissive:0xffffff,emissiveMap:t,emissiveIntensity:1.5}),glass=new THREE.Mesh(new THREE.PlaneGeometry(.186,.062),mt);glass.position.set(0,-.0005,.0005);
  const clamp_=new THREE.Mesh(new THREE.BoxGeometry(.034,.03,.03),body.material);clamp_.position.set(0,-.04,-.014);
  for(const m of[body,hood,clamp_])m.castShadow=true;g.add(body,hood,glass,clamp_);
  // the glass faces the rider: backwards and well up
  const f=new THREE.Vector3(-Math.cos(.82),Math.sin(.82),0),r=new THREE.Vector3(0,0,1),u=new THREE.Vector3().crossVectors(f,r);g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r,u,f));g.position.set(-.165*(v.s.kx||1),.775*(v.s.ky||1),0);g.scale.z=1;st.add(g);
  let last='';v.dash=()=>{const k=[Math.round(v.kmh),Math.ceil(v.fuel*10),v.md,v.rider,v.light?.intensity>0,(v.odo||0)/1000|0].join();if(k===last)return;last=k;drawDash(x,v,480,160);t.needsUpdate=true};v.dash()}
