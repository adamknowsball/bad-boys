// Boxing: F puts the gloves on. Click is a quick punch, a held click is a hard one, right mouse or Q blocks.
// You can box your friends, grown men in the street who square up, officers, and three fighters in the ring at the school.
// No blood: who runs out of energy goes down, sees stars and gets up again. Children, women and grandpa only run away.
import * as THREE from 'three';
import {clamp,damp,angDiff,height,collide} from './core.js';import {Person} from './people.js';import {ground,CH} from './vehicle.js';import {S} from './sites.js';import {In,down,hit,hud,panel,$} from './hud.js';import {sfx} from './audio.js';import {net} from './net.js';import {Shop} from './shop.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),H=Math.hypot,R=Math.random,REACH=1.32;
const RING=[{n:'Matúš',k:'teen',c:{top:'#2a6a5a',bottom:'#2c3648',hair:'#17120f'},hp:110,hit:7,gap:1.5,guard:.25,pay:10,rep:60},{n:'Boris',k:'teacherM',c:{top:'#5a2630',bottom:'#202328',hair:'#3a2a1c'},hp:170,hit:10,gap:1.15,guard:.42,pay:25,rep:120},{n:'Juro the champion',k:'teacherM',c:{top:'#111316',bottom:'#8a1620',hair:'#0f0d0c'},hp:230,hit:13,gap:.85,guard:.58,pay:60,rep:250,sc:1.07}];
let GG=null,GM={};
/** boxing gloves on the hand bones, hidden until somebody fights */
function gloves(b,col='#c8101c'){if(b.gl)return b.gl;if(!GG){const s=new THREE.SphereGeometry(1,16,12);GG=[s.clone().scale(.072,.088,.068).translate(0,-.085,.012),s.clone().scale(.026,.046,.030).translate(0,-.065,.072),new THREE.CylinderGeometry(.047,.052,.07,16).translate(0,.005,0)]}
  const m=GM[col]??=new THREE.MeshStandardMaterial({color:col,roughness:.38}),w=GM.w??=new THREE.MeshStandardMaterial({color:0xf0ede4,roughness:.7});b.gl=[];const i=n=>b.d.bones.findIndex(q=>q[0]===n);for(const s of'LR'){const h=i('hand'+s),f=i('fore'+s),G=new THREE.Group(),dir=b.rest[h].clone().sub(b.rest[f]).normalize();G.quaternion.setFromUnitVectors(V(0,-1,0),dir);GG.forEach((q,k)=>{const e=new THREE.Mesh(q,k===2?w:m);e.castShadow=true;G.add(e)});b.bones[h].add(G);G.visible=false;b.gl.push(G)}return b.gl}
const wear=(b,on,col)=>{if(!on&&!b.gl)return;for(const q of gloves(b,col))q.visible=on};
/** stars that circle a dizzy head */
let SP=null;function stars(g,p,t){SP??=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.font='54px sans-serif';x.textAlign='center';x.fillStyle='#ffd21f';x.fillText('★',32,50);const m=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,fog:false});return Array.from({length:10},()=>{const s=new THREE.Sprite(m);s.scale.setScalar(.14);s.visible=false;g.scene.add(s);return s})})();for(let i=0;i<5;i++){const s=SP[box.si++];if(!s)return;const a=t*4+i*1.257;s.visible=true;s.position.set(p.x+Math.sin(a)*.27,p.y+Math.sin(a*2)*.03,p.z+Math.cos(a)*.27)}}
/** one fighter's fists: which one is out, how far */
class Fists{
  constructor(){this.L=this.R=0;this.g=0;this.hv=0;this.hurt=0;this.w=0;this.n=0}
  swing(hand,heavy){this.h=hand;this.t=0;this.heavy=heavy;this.d=heavy?.46:.27;this.hitAt=heavy?.20:.10;this.done=false;this.on=true}
  step(dt){this.hurt=Math.max(0,this.hurt-dt*4);if(!this.on){this.L=damp(this.L,0,16,dt);this.R=damp(this.R,0,16,dt);return false}const o=this.t;this.t+=dt;const k=this.t/this.hitAt,a=this.heavy?(k<.55?-k*.6:k<1?-.33+(k-.55)/.45*1.33:Math.max(0,1-(k-1)*.85)):k<1?k:Math.max(0,1-(k-1)*.65);this[this.h]=a;if(this.t>this.d)this.on=false;const now=o<this.hitAt&&this.t>=this.hitAt&&!this.done;if(now)this.done=true;return now}
}
function pose(b,f,block){b.boxing({L:f.L,R:f.R,g:block?1:0,hurt:f.hurt,heavy:f.on&&f.heavy?1:0})}
export const box={wear:(b,on)=>wear(b,on,'#1f4f9a'),pose,fists:()=>new Fists(),up:false,hp:100,st:100,f:new Fists(),foes:[],ko:0,wins:0,si:0,bt:null,hold:0,
  init(g){this.g=g;this.ring=RING.map(o=>{const p=new Person(o.k,o.c);if(o.sc)p.root.scale.setScalar(o.sc);p.root.visible=false;g.scene.add(p.root);p.p=V();p.yaw=0;return p})},
  /** may I fight now? */
  can(){const g=this.g,P=g.pl;return P.mode==='foot'&&!P.fly&&!g.fd&&!['wake','dress','breakfast','ride','menu','in','lesson1','lesson2'].includes(g.stage)&&!(g.co&&(g.co.sat||g.co.bed))},
  reset(){this.up=false;this.hp=this.st=100;for(const o of[...this.foes])this.release(o);this.endBout();In.fist=false;wear(this.g.pl.body,false);this.bars()},
  toggle(on=!this.up){this.up=on;In.fist=on;sfx.paper();if(on&&!this.told){this.told=1;hud.say('','Click: punch. Hold click: hard punch. Right mouse or Q: block. F: gloves off.',6)}},
  // ---- every frame, after the player moved
  update(dt){const g=this.g,P=g.pl,f=this.f;this.si=0;if(SP)for(const s of SP)s.visible=false;if(!this.can()){if(this.up&&P.mode!=='fall'){this.up=In.fist=false;wear(P.body,false)}if(P.mode!=='fall')this.block=false}
    else{if(hit('KeyF')&&!g.paused)this.toggle()}
    const on=this.up&&P.mode==='foot';P.boxing=on;this.block=on&&!g.paused&&(down('KeyQ','Block'))&&!f.on;wear(P.body,this.up&&P.mode!=='ride');
    if(on){P.yaw=P.cy;if(P.sp>2.4)P.sp=Math.max(2.4,P.sp-dt*20);this.cd=(this.cd||0)-dt;
      if(!g.paused){const held=down('MouseL');if(hit('Mouse')&&!this.hold)this.hold=.001;if(this.hold){if(held)this.hold+=dt;if(!held||this.hold>.30){const hv=this.hold>.25;this.hold=held?-1:0;if(this.cd<=0&&!f.on&&!this.block)this.punch(hv)}}if(this.hold===-1&&!held)this.hold=0}
      this.lock(dt);if(f.step(dt))this.land(f.heavy);pose(P.body,f,this.block);P.body.root.rotation.y=P.yaw;this.calm=0}
    else{f.step(dt);this.hold=0;this.calm=(this.calm||0)+dt}
    this.st=Math.min(100,this.st+dt*(this.block?8:24));this.q=(this.q||0)+dt;if(this.q>4)this.hp=Math.min(100,this.hp+dt*9);if(P.mode==='fall'&&this.dz>0)stars(g,P.p.clone().add(V(0,.5,0)),performance.now()/1000);this.dz=Math.max(0,(this.dz||0)-dt);
    for(const o of[...this.foes])this.foe(o,dt);this.bout(dt);for(const r of net.L.values())if(r.bx){r.bx.step(dt);if(r.dz>0){r.dz-=dt;stars(g,r.p.clone().add(V(0,r.S.at(-1)?.m==='fall'?.5:1.95,0)),performance.now()/1000)}}this.bars()},
  punch(hv){const f=this.f,cost=hv?24:9;if(this.st<cost){this.cd=.3;return}this.st-=cost;this.nh=this.nh==='L'?'R':'L';const h=hv?'R':this.nh;f.swing(h,hv);this.cd=hv?.62:.31;sfx.swish(hv);this.q=0;net.cast({t:'b',a:'p',h:h==='L'?0:1,v:hv?1:0})},
  /** the view turns gently to whoever I am boxing, unless the mouse is moving */
  lock(dt){const P=this.g.pl;let q=null,b=3.2;for(const o of this.foes)if(!(o.down>0)){const d=H(o.p.x-P.p.x,o.p.z-P.p.z);if(d<b){b=d;q=o.p}}for(const r of net.L.values())if(r.hpT&&performance.now()-r.hpT<6000&&!(r.dz>0)){const d=H(r.p.x-P.p.x,r.p.z-P.p.z);if(d<b){b=d;q=r.p}}if(!q||b<.3||performance.now()-In.last<250)return;const e=angDiff(P.cy,Math.atan2(q.x-P.p.x,q.z-P.p.z));if(Math.abs(e)<1.3)P.cy+=e*(1-Math.exp(-5*dt))},
  /** who is in front of my fist */
  aim(){const P=this.g.pl,g=this.g;let b=null,bd=REACH;const see=(p,o)=>{const dx=p.x-P.p.x,dz=p.z-P.p.z,d=H(dx,dz);if(d<bd&&Math.abs(p.y-P.p.y)<1.2&&(d<.5||Math.abs(angDiff(P.cy,Math.atan2(dx,dz)))<.75)){bd=d;b=o}};
    for(const r of net.L.values()){const s=r.S.at(-1);if(s?.m==='foot')see(r.p,{r})}for(const o of this.foes)if(!(o.down>0))see(o.p,{o});if(!this.bt)for(const p of g.town.folk)if(p.path&&!p.box)see(p.p,{w:p});if(g.town.pol.on)for(const o of g.town.pol.O)if(o.on&&!(o.dizzy>0))see(o.p,{c:o});return b},
  land(hv){const g=this.g,P=g.pl,t=this.aim();if(!t)return;const d=(hv?19:8)*(CH.god?1.6:1),at=P.p.clone().add(V(Math.sin(P.cy)*.8,1.45,Math.cos(P.cy)*.8));
    if(t.r){net.cast({t:'b',a:'h',s:t.r.slot,d:hv?1:0});sfx.punch(hv);P.shake=Math.max(P.shake,hv?.22:.1);return}
    sfx.punch(hv);P.shake=Math.max(P.shake,hv?.25:.11);for(let i=0;i<(hv?7:3);i++)g.fx.emit('puff',at,V(0,.4,0),.9);
    if(t.c){t.c.dizzy=hv?4:2;t.c.yaw+=.5;g.addHeat(hv?.9:.5);return}
    if(t.w){const w=t.w;g.addHeat(.35);if(w.kind!=='teacherM'){w.flee=5;w.fx=P.p.x;w.fz=P.p.z;hud.chat(w.kind==='teacherF'?'box_f':'box_r',w.dp,4);return}this.take(w);this.strike(w.box,d,hv);return}
    this.strike(t.o,d,hv)},
  // ---- street and ring fighters
  take(w){const o=w.box={b:w,p:w.p,hp:70,max:70,hit:7,gap:1.35,guard:.28,f:new Fists(),w,n:'Neighbour',t:.5,sw:1,lose:0};this.foes.push(o);wear(w,true,'#1f4f9a');hud.chat('box_m',2,3)},
  release(o){this.foes=this.foes.filter(q=>q!==o);wear(o.b,false);o.b.root.rotation.x=0;if(o.w)o.w.box=null},
  strike(o,d,hv){const g=this.g;if(o.down>0)return;const bl=o.blk>0;if(bl)d*=.25;o.hp-=d;o.f.hurt=bl?.3:1;o.q=0;if(!bl){o.t=Math.max(o.t,hv?.55:.22);if(hv)o.f.on=false}const P=g.pl,k=hv?.35:.12;this.shove(o.p,Math.sin(P.cy)*k,Math.cos(P.cy)*k);if(o.hp<=0){o.down=.001;o.hp=0;o.f.on=false;this.ko++;sfx.thud(.8);P.shake=.35;if(o.w){g.addHeat(.5);g.rep+=25;hud.toast('Knocked out!  +25',2)}}},
  shove(p,x,z){const q={x:p.x+x,z:p.z+z};collide(q,.28,p.y+.3,p.y+1.5);p.x=q.x;p.z=q.z},
  foe(o,dt){const g=this.g,P=g.pl,b=o.b,f=o.f,dx=P.p.x-o.p.x,dz=P.p.z-o.p.z,d=H(dx,dz),t=performance.now()/1000;const floor=()=>o.w?height(o.p.x,o.p.z):ground(o.p.x,o.p.z,o.p.y+.4);
    if(o.down>0){o.down+=dt;o.p.y=floor();b.root.position.copy(o.p);const k=clamp(o.down/.45,0,1);b.root.rotation.set(0,b.yaw,0);if(k<1){b.move(dt,0);b.root.rotation.set(-k*k*1.45,b.yaw,0,'YXZ')}else{b.lie(dt);const h=b.root.localToWorld(V(0,.55,-.7));stars(g,h,t)}if(o.w&&o.down>5){const w=o.w;this.release(o);w.flee=3;w.fx=P.p.x;w.fz=P.p.z}return}
    o.t-=dt;o.blk=(o.blk||0)-dt;o.q=(o.q||0)+dt;let v=0,y=Math.atan2(dx,dz);const fight=P.mode==='foot'&&d<14&&!(o.w&&(d>9||P.v));
    if(o.w&&!fight){o.lose+=dt;if(o.lose>2){this.release(o);return}}else o.lose=0;b.yaw+=angDiff(b.yaw,y)*(1-Math.exp(-9*dt));
    if(fight&&!o.wait){o.sT=(o.sT||0)-dt;if(o.sT<=0){o.sT=1+R()*1.4;o.sw=R()<.5?-1:1;o.far=R()<.3?1.6:1.02}const e=d-o.far,fw=clamp(e*3,-1.1,o.w?2.6:2.1),sd=o.sw*.55*(d<2?1:0);if(!(f.on||f.hurt>.6)){this.shove(o.p,(Math.sin(y)*fw+Math.cos(y)*sd)*dt,(Math.cos(y)*fw-Math.sin(y)*sd)*dt);v=H(fw,sd)}
      if(d<.55)this.shove(o.p,-dx/d*dt*2,-dz/d*dt*2);if(this.f.on&&this.f.t<.05&&!f.on&&!(o.blk>0)&&!o.bk){o.bk=1;if(R()<o.guard)o.blk=.5}if(!this.f.on)o.bk=0;
      if(o.t<=0&&d<1.3&&!f.on){const hv=R()<.25;f.swing(hv?'R':R()<.5?'L':'R',hv);if(hv)f.hitAt=.34,f.d=.62;o.t=o.gap*(.65+R()*.8)}if(o.t<=0&&d>=1.3)o.far=1.0}
    if(f.step(dt)&&d<REACH&&Math.abs(angDiff(b.yaw,y))<.8)this.hurt(o.hit*(f.heavy?1.9:1),f.heavy,b.yaw,o.n);
    if(this.bt&&!o.w)this.keep(o.p);o.p.y=floor();b.root.position.copy(o.p);b.root.rotation.set(0,b.yaw,0);b.move(dt,v);pose(b,f,o.blk>0)},
  /** somebody hit me. yaw: which way the blow goes */
  hurt(d,hv,yaw,who,r){const g=this.g,P=g.pl;if(P.mode!=='foot'||P.fly||this.dz>0||g.fd)return'miss';if(CH.god)d=0;const front=Math.cos(angDiff(P.cy,yaw+Math.PI))>.25,bl=this.block&&front&&this.st>4;if(bl){d*=.2;this.st=Math.max(0,this.st-(hv?28:12))}this.q=0;this.hp-=d;this.f.hurt=bl?.3:1;bl?sfx.guard():sfx.punch(hv);P.shake=Math.max(P.shake,bl?.12:hv?.55:.3);if(!bl){g.post.u.hurt.value=Math.max(g.post.u.hurt.value,hv?.55:.3);this.shove(P.p,Math.sin(yaw)*(hv?.35:.12),Math.cos(yaw)*(hv?.35:.12))}
    if(this.hp<=0){this.hp=45;this.dz=3.2;P.mode='fall';P.ft=-1.4;P.fv=V(Math.sin(yaw)*2.6,2.2,Math.cos(yaw)*2.6);P.p.y+=.5;P.shake=.8;sfx.thud(1);sfx.ears(.35);hud.toast('Knocked out by '+who,2.6);if(this.bt&&!r)this.bt.lost=1;return'ko'}return bl?'block':'hit'},
  // ---- friends
  on(r,m,relay){if(m.a==='p'){const f=r.bx??=new Fists();f.swing(m.h?'R':'L',!!m.v);if(r.d<25)sfx.swish(m.v)}
    else if(m.a==='h'){if((m.s|0)!==net.slot)return;const s=r.S.at(-1);if(!s||s.m!=='foot'||H(s.x-this.g.pl.p.x,s.z-this.g.pl.p.z)>2.6)return;const t=performance.now();if(t-(r.lh||0)<200)return;r.lh=t;const q=this.hurt(m.d?19:8,!!m.d,Math.atan2(this.g.pl.p.x-s.x,this.g.pl.p.z-s.z),r.name,r);net.cast({t:'b',a:'r',s:r.slot,q,hp:Math.round(this.hp)})}
    else if(m.a==='r'){const mine=(m.s|0)===net.slot;(r.bx??=new Fists()).hurt=m.q==='block'?.3:m.q==='miss'?0:1;r.hp=clamp(+m.hp||0,0,100);r.hpT=performance.now();if(m.q==='ko'){r.hp=0;r.dz=3}if(mine){if(m.q==='ko'){this.wins++;this.g.rep+=30;hud.toast(`You knocked out ${r.name}!  ${this.wins} won`,2.6);sfx.good()}else if(m.q==='block')sfx.guard()}}},
  // ---- the ring
  keep(p){const c=S.spots.ring,a=S.ringA,dx=p.x-c.x,dz=p.z-c.z,u=clamp(dx*Math.cos(a)+dz*Math.sin(a),-2.35,2.35),v=clamp(-dx*Math.sin(a)+dz*Math.cos(a),-2.35,2.35);p.x=c.x+u*Math.cos(a)-v*Math.sin(a);p.z=c.z+u*Math.sin(a)+v*Math.cos(a)},
  /** at the ring: pick somebody to box */
  offer(go){const c=S.spots.ring,P=this.g.pl;if(!c||this.bt||P.mode!=='foot'||H(c.x-P.p.x,c.z-P.p.z)>4.4)return;go('Box a match in the ring',()=>{this.o.freeze();const fr=[...net.L.values()].map(r=>r.name);panel(`<h2>Boxing ring</h2><p>Knock the other one out, or have more energy left after 90 seconds.</p><div class="row">${RING.map((r,i)=>`<button class="pb" data-a="${i}">${r.n}, ${r.pay} €</button>`).join('')}</div>${fr.length?`<p>To box ${fr[0].replace(/[<>&]/g,'')}, just put your gloves on with F. That works everywhere, not only in the ring.</p>`:''}<button class="tx" data-a="x">Not now</button>`,a=>{this.o.resume();if(a!=='x')this.start(+a)})})},
  start(i){const g=this.g,P=g.pl,c=S.spots.ring,a=S.ringA,o=RING[i],b=this.ring[i],at=(u)=>V(c.x+u*Math.cos(a),c.y,c.z+u*Math.sin(a));for(const q of[...this.foes])this.release(q);P.place(at(-1.7),Math.atan2(Math.cos(a),Math.sin(a)));b.p.copy(at(1.7));b.yaw=P.yaw+Math.PI;b.root.visible=true;const e={b,p:b.p,hp:o.hp,max:o.hp,hit:o.hit,gap:o.gap,guard:o.guard,f:new Fists(),n:o.n,t:1,sw:1,lose:0,wait:true,far:1};this.foes.push(e);wear(b,true,'#1f4f9a');this.hp=this.st=100;this.bt={i,o,e,t:90,c:3.2,n:4};this.toggle(true);g.heat=Math.min(g.heat,.9)},
  bout(dt){const B=this.bt;if(!B)return;const g=this.g,P=g.pl;if(P.mode==='foot')this.keep(P.p);if(B.c>0){B.c-=dt;const n=Math.ceil(B.c);if(n!==B.n){B.n=n;if(n>0&&n<4){hud.toast(n+'',.7);sfx.blip(n)}else if(n<=0){hud.toast('FIGHT!',1);sfx.gong();B.e.wait=false}}return}
    if(B.over){B.over-=dt;if(B.over<=0)this.endBout();return}B.t-=dt;let w=null;if(B.e.down>0)w=true;else if(B.lost)w=false;else if(B.t<=0)w=this.hp/100>=B.e.hp/B.e.max;if(w===null)return;B.over=3.4;B.e.wait=true;sfx.gong();if(w){sfx.cheer();g.rep+=B.o.rep;hud.toast(`You beat ${B.o.n}!  +${B.o.rep}`,3);Shop.earn(B.o.pay,'prize money');g.save()}else hud.toast(B.o.n+' wins. Try again!',3)},
  endBout(){const B=this.bt;if(!B)return;this.bt=null;this.release(B.e);B.e.b.root.visible=false},
  // ---- energy bars
  bars(){let e=this._e;const P=this.g.pl,B=this.bt,o=B?B.e:this.foes[0],r=o?null:[...net.L.values()].filter(r=>r.hpT&&performance.now()-r.hpT<9000&&r.d<14).sort((a,b)=>a.d-b.d)[0],show=this.g.playing&&!$('#hud').hidden&&(this.up||this.hp<99)&&P.mode!=='ride';if(!e){if(!show)return;e=this._e=document.createElement('div');e.id='box';e.innerHTML='<div class="me"><b>You</b><i><u></u></i><s><u></u></s></div><div class="tm"></div><div class="op"><b></b><i><u></u></i></div>';$('#hud').append(e)}
    e.hidden=!show;$('#items').style.visibility=show&&this.up?'hidden':'';if(!show)return;const u=e.querySelectorAll('u');u[0].style.width=clamp(this.hp,0,100)+'%';u[1].style.width=this.st+'%';const op=e.querySelector('.op'),n=o?o.n:r?.name;op.style.visibility=n?'':'hidden';if(n){op.firstChild.textContent=n;u[2].style.width=(o?o.hp/o.max*100:r.hp)+'%'}e.querySelector('.tm').textContent=B&&B.c<=0?Math.max(0,Math.ceil(B.t)):''}
};
