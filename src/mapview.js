// The big map: wheel to zoom, drag to move, click to pick.
import {W,clamp} from './core.js';
export class MapView{
  /** o.pins() and o.dots() give what to draw on top, o.pick(x,z,r) gets a click, r is a few pixels in metres */
  constructor(c,pic,o={}){this.c=c;this.pic=pic;this.o=o;const fit=()=>Math.min(c.width/W.sx,c.height/W.sz);const r=c.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);c.width=Math.max(2,Math.round(r.width*d));c.height=Math.max(2,Math.round(r.height*d));this.d=d;this.min=fit();this.k=o.at?Math.max(this.min,(o.span?c.width/o.span:this.min)):this.min;this.x=o.at?.x??W.cx;this.z=o.at?.z??W.cz;
    const pos=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*d,(e.clientY-r.top)*d]},P=new Map();let mv=0,pd=0;
    c.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-Math.sign(e.deltaY)*.25),...pos(e))},{passive:false});
    c.addEventListener('pointerdown',e=>{try{c.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,pos(e));if(P.size===1)mv=0;pd=0});
    c.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const b=pos(e);if(P.size===1){mv+=Math.hypot(b[0]-a[0],b[1]-a[1]);this.x-=(b[0]-a[0])/this.k;this.z-=(b[1]-a[1])/this.k}P.set(e.pointerId,b);if(P.size===2){mv=99;const[u,v]=[...P.values()],q=Math.hypot(u[0]-v[0],u[1]-v[1]);if(pd)this.zoom(q/pd,(u[0]+v[0])/2,(u[1]+v[1])/2);pd=q}this.draw()});
    const up=e=>{const a=P.get(e.pointerId);if(!a)return;P.delete(e.pointerId);pd=0;if(e.type==='pointerup'&&mv<6*d){const[x,z]=this.world(...a);this.o.pick?.(x,z,16*d/this.k)}};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);this.draw()}
  world(u,v){return[(u-this.c.width/2)/this.k+this.x,(v-this.c.height/2)/this.k+this.z]}
  to(x,z){return[(x-this.x)*this.k+this.c.width/2,(z-this.z)*this.k+this.c.height/2]}
  zoom(f,u=this.c.width/2,v=this.c.height/2){const[x,z]=this.world(u,v);this.k=clamp(this.k*f,this.min,4*this.d);this.x=x-(u-this.c.width/2)/this.k;this.z=z-(v-this.c.height/2)/this.k;this.draw()}
  go(x,z,span){this.x=x;this.z=z;if(span)this.k=clamp(this.c.width/span,this.min,4*this.d);this.draw()}
  draw(){const c=this.c,x=c.getContext('2d'),k=this.k,hw=c.width/2/k,hh=c.height/2/k;this.x=hw*2>=W.sx?W.cx:clamp(this.x,W.x0+hw,W.x1-hw);this.z=hh*2>=W.sz?W.cz:clamp(this.z,W.z0+hh,W.z1-hh);x.fillStyle='#4d6b3c';x.fillRect(0,0,c.width,c.height);const[a,b]=this.to(W.x0,W.z0);x.imageSmoothingQuality='high';x.drawImage(this.pic,a,b,W.sx*k,W.sz*k);
    for(const q of this.o.dots?.()||[]){const[u,v]=this.to(q.x,q.z);if(u<-9||v<-9||u>c.width+9||v>c.height+9)continue;const r=clamp(6*k,2*this.d,9*this.d)*(q.big?1.8:1);x.fillStyle=q.c;x.beginPath();x.arc(u,v,r,0,7);x.fill();if(q.big){x.strokeStyle='#111';x.lineWidth=2;x.stroke()}}
    for(const n of[['Záskalie',277,-79],['Kostolec',1204,1073],['Považská Teplá',-2928,-1000],['Považské Podhradie',-4300,-700],['Považská Bystrica',-5000,1450],['Udiča',-7650,-3420],['Plevník-Drienové',-1232,-3950],['Sverepec',-7810,5908],['Prečín',411,5802],['Moštenec',-4700,6200]]){const[u,v]=this.to(n[1],n[2]);x.font=`800 ${Math.round(15*this.d)}px 'Barlow Condensed'`;x.textAlign='center';x.lineWidth=4*this.d;x.strokeStyle='#fffdf4d0';x.lineJoin='round';x.strokeText(n[0],u,v);x.fillStyle='#1b1d22';x.fillText(n[0],u,v)}
    for(const q of this.o.pins?.()||[]){const[u,v]=this.to(q.x,q.z),r=(q.r||11)*this.d;x.fillStyle=q.c;x.strokeStyle='#111';x.lineWidth=2*this.d;x.beginPath();x.arc(u,v,r,0,7);x.fill();x.stroke();if(q.t){x.fillStyle='#111';x.font=`800 ${Math.round(r*1.3)}px 'Barlow Condensed'`;x.textAlign='center';x.fillText(q.t,u,v+r*.46)}if(q.n){x.font=`800 ${13*this.d}px 'Barlow Condensed'`;x.lineWidth=3*this.d;x.strokeStyle='#fff';x.strokeText(q.n,u,v-r-5);x.fillStyle='#111';x.fillText(q.n,u,v-r-5)}}}
}
