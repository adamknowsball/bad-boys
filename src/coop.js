// The story together: everyone in the room lives in the same house, has the same day and clock, sits in the same class
// and goes to sleep together. Money, bikes and street cred stay your own. One player "leads" a lesson (the lowest seat
// number that still answers) and sends its state, the others follow it and send what they do.
import * as THREE from 'three';
import {clamp,W} from './core.js';import {S} from './sites.js';import {hud,hit} from './hud.js';import {net} from './net.js';
const now=()=>performance.now(),num=(v,a,b,d=0)=>Number.isFinite(v)?clamp(v,a,b):d,V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const ST=['wake','dress','breakfast','ride','school','in','lesson1','hall','lesson2','out','home','shop','pack','free'],WAIT=45,SILENT=4000;
export const phase=s=>{const i=ST.indexOf(s);return i<7?0:i<9?1:2};
export const co={wid:0,slot:0,P:new Set(),sat:0,bed:false,
  init(g,o){this.g=g;this.o=o},
  /** peers in this world, with what they last told about themselves */
  peers(){return[...net.L.values()].filter(r=>r.co)},
  start(wid,slot){this.wid=wid;this.slot=slot;this.P.clear();this.sat=0;this.bed=false;this.back=0;this.last=0;this.g.co=this;this.stT=0;
    if(!this.mat){const b=(w,h,d,c)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c,roughness:.95}));this.mat=[1,2,3].map(n=>{const G=new THREE.Group(),m=b(.86,.16,1.95,'#d9d5c8'),q=b(.88,.07,1.2,['#3b5f86','#8a3b3b','#4a7a4e'][n-1]),k=b(.6,.1,.34,'#f0eee6');m.position.y=.08;q.position.set(0,.19,.36);k.position.set(0,.2,-.76);G.add(m,q,k);G.traverse(e=>{e.castShadow=e.receiveShadow=true});this.g.scene.add(G);return G})}
    const y=Math.PI-S.home.a;this.mat.forEach((G,i)=>{G.position.copy(this.bedSpot(i+1)).y-=.2;G.rotation.y=y;G.visible=false})},
  stop(){this.g.co=null;this.P.clear();this.sat=0;this.bed=false;this.mat?.forEach(m=>m.visible=false)},
  // ---- the house: guests sleep on mattresses and park in front of the garage
  bedSpot(n=this.slot){if(!n)return S.spots.bedLie.clone();const q=S.home.g.w([[9.35,8.2,7.05][(n-1)%3],.22,4.0-(n===3?.6:0)]);return V3(...q)},
  bedStand(){if(!this.slot)return S.spots.bed;const q=S.home.g.w([[9.35,8.2,7.05][(this.slot-1)%3],0,2.0]);return V3(q[0],q[1]+.02,q[2])},
  cam(){if(!this.slot)return null;const u=[9.35,8.2,7.05][(this.slot-1)%3],w=S.home.g;return[w.w([u-1.5,1.7,1.75]),w.w([u+.1,.35,3.9])]},
  park(k){const n=this.slot;return S.home.g.w([k==='beta'?-8.2:-10.8,0,-10-1.5*((n-1)%4)])},
  // ---- lead and events
  up(r){return r.co&&now()-r.co.t<SILENT},
  crew(){return this.peers().filter(r=>this.P.has(r.slot)&&this.up(r))},
  /** do I run the class? */
  lead(){const c=this.crew();if(!c.length)return true;if(now()-this.back<1300)return false;return!c.some(r=>r.slot<this.slot)},
  hallLead(){return!this.peers().some(r=>this.up(r)&&r.co.d===this.g.day&&r.co.s==='hall'&&r.slot<this.slot)},
  ev(a,o={}){net.cast({t:'k',a,...o})},
  name(s){for(const r of net.L.values())if(r.slot===s)return r.name;return s===this.slot?'You':'Your friend'},
  gone(){this.ev('go');this.P.clear()},
  sendSt(){this.stT=1;this.ev('st',{s:ST.indexOf(this.g.stage),d:this.g.day,w:this.sat,b:this.bed?1:0,h:this.g.cls.on&&!this.g.cls.over?1:0})},
  world(){return{wid:this.wid,d:this.g.day,h:this.g.hour,s:ST.indexOf(this.g.stage)}},
  // ---- lessons begin together
  /** who should be waited for before lesson i */
  need(i){const top=i===1?6:8;return this.peers().filter(r=>this.up(r)&&r.co.d===this.g.day&&ST.indexOf(r.co.s)<=top)},
  sit(i){const run=this.peers().filter(r=>this.up(r)&&r.co.d===this.g.day&&r.co.s==='lesson'+i&&r.co.h);if(run.length){this.begin(i,[this.slot,...run.map(r=>r.slot)]);this.ev('jn',{i});return}
    this.sat=i;this.satT=now();const P=this.g.pl;if(!(i===2&&this.g.cls.kind==='pe')){P.mode='sit';P.seat={p:this.g.cls.seat(i).p.clone(),yaw:S.classYaw};P.cy=S.classYaw;P.cp=.05;P.snap=true}this.sendSt()},
  begin(i,slots){this.sat=0;this.P=new Set(slots.filter(s=>s!==this.slot));this.g.setStage('lesson'+i);this.g.cls.start(i);if(i===2)hud.goal({sneak:'Prank Mr Hudák',pe:'Dodgeball',chem:'Build the volcano'}[this.g.cls.kind],'Together with '+(slots.filter(s=>s!==this.slot).map(s=>this.name(s)).join(', ')||'nobody yet'));this.sendSt()},
  waiting(){const i=this.sat,g=this.g,P=g.pl,L=this.need(i),off=L.filter(r=>r.co.w!==i),el=(now()-Math.min(this.satT,...L.filter(r=>r.co.w===i).map(r=>r.satT||now())))/1000;
    const max=off.some(r=>!['in','hall','lesson1'].includes(r.co.s))?180:WAIT,skip=hit('KeyF')&&el>1;if(!off.length||el>max||skip){const on=L.filter(r=>r.co.w===i),low=!on.some(r=>r.slot<this.slot);if(low||skip||el>max+4){const w=[this.slot,...on.map(r=>r.slot)];this.ev('ls',{i,w});return this.begin(i,w)}}
    hud.goal('Waiting for '+(off.map(r=>r.name).join(', ')||'the bell'),`The lesson starts when everyone is here, or in ${Math.max(0,Math.ceil(max-el))} s. F: start without them, they can still sit down later`);g.target=null;
    if(P.mode==='sit'){g.prompt='Stand up again';if(hit('KeyE')&&now()-this.satT>400){this.sat=0;P.mode='foot';P.place(P.seat.p.clone().add(V3(-Math.sin(S.classYaw)*.45,0,-Math.cos(S.classYaw)*.45)),S.classYaw);this.sendSt()}}},
  // ---- the night
  lie(){this.bed=true;this.bedT=now();const P=this.g.pl;P.mode='lie';P.v=null;P.seat={p:this.bedSpot(),yaw:Math.PI-S.home.a};P.p.copy(P.seat.p);this.sendSt()},
  night(){const g=this.g,off=this.peers().filter(r=>!r.co.b);hud.goal(off.length?'Waiting for '+off.map(r=>r.name).join(', '):'Good night','The next day starts when everyone in the room is in bed');g.target=null;g.prompt='Get up again';if(hit('KeyE')&&!g.fd&&now()-this.bedT>400){this.bed=false;g.pl.mode='foot';g.pl.place(this.bedStand().clone(),Math.PI-S.home.a+Math.PI/2);this.sendSt();return}
    if(net.host&&!off.length&&!g.fd){this.ev('day',{d:g.day+1});this.day(g.day+1)}},
  day(d){const g=this.g;const f=()=>{if(g.fd)return setTimeout(f,200);g.fadeTo(()=>{if(g.pl.v)g.pl.dismount();this.bed=false;this.sat=0;this.P.clear();g.cls.clear();g.day=d;g.heat=0;this.o.garage();this.o.wake();this.sendSt()})};f()},
  // ---- every frame
  pre(){const t=now();if(this.last&&t-this.last>1500)this.back=t;this.last=t},
  update(dt){const g=this.g,c=g.cls,ps=this.peers();this.mat.forEach((m,i)=>m.visible=this.slot===i+1||ps.some(r=>r.slot===i+1));
    for(const s of this.P)if(!ps.some(r=>r.slot===s))this.P.delete(s);
    this.stT-=dt;if((this.stT<=0||g.stage!==this.stS)&&now()-this.back>1300){this.stS=g.stage;this.sendSt()}
    if(this.sat)this.waiting();else if(this.bed)this.night();
    this.snT=(this.snT||0)-dt;if(this.snT<=0){this.snT=c.pe?.12:.22;if(c.on&&!c.over&&this.P.size&&this.lead())this.ev('cs',{q:c.snap()});else if(c.br&&this.hallLead()&&ps.length){const j=c.jan;this.ev('jn2',{q:[j.u,j.dir,j.wt>0?1:0,j.mad>0?1:0].map(v=>Math.round(v*100)/100)})}
      const u=g.town.pol.U.filter(k=>k.on).slice(0,5);if(u.length||this.cps){this.cps=u.length;this.ev('cp',{q:u.map(k=>[k.p.x,k.p.z,k.yaw].map(v=>Math.round(v*100)/100))})}}
    let gd=1e9;const L=[];for(const r of ps)if(r.cops&&now()-r.copT<2500)for(const q of r.cops){L.push(q);gd=Math.min(gd,Math.hypot(q[0]-g.pl.p.x,q[1]-g.pl.p.z))}g.town.ghostD=gd;if(L.length||this.gh)g.town.pol.ghosts(L,dt);this.gh=L.length},
  /** something a friend's game says; everything is checked */
  on(r,m){const g=this.g,c=g.cls,a=m.a,crew=this.P.has(r.slot);
    if(a==='st'){const o={s:ST[m.s]||'free',d:num(m.d,1,9999,1)|0,w:num(m.w,0,2)|0,b:m.b?1:0,h:m.h?1:0,t:now()},old=r.co;if(o.w&&old?.w!==o.w)r.satT=now();r.co=o;if(o.b&&!old?.b&&!this.bed)hud.toast(r.name+' is in bed. Go to bed too to start the next day',3.4);if(old&&old.w!==o.w&&o.w&&!this.sat&&!c.on)hud.toast(r.name+' is waiting in class',2.4);return}
    if(!r.co)return;r.co.t=now();
    if(a==='cp'){r.copT=now();r.cops=(Array.isArray(m.q)?m.q:[]).slice(0,5).filter(Array.isArray).map(q=>[num(q[0],-2e4,2e4),num(q[1],-2e4,2e4),num(q[2],-1e4,1e4)]);return}
    if(a==='day'){if(r.host)this.day(num(m.d,1,9999,g.day+1)|0);return}
    if(a==='ls'){const i=m.i===2?2:1,w=Array.isArray(m.w)?m.w.filter(Number.isInteger).slice(0,8):[];if(this.sat===i&&w.includes(this.slot))this.begin(i,w);return}
    if(a==='jn'){if(c.on&&g.stage==='lesson'+(m.i===2?2:1)&&r.co.d===g.day){this.P.add(r.slot);hud.toast(r.name+' sits down',1.6)}return}
    if(a==='jn2'){if(c.br&&!this.hallLead()&&Array.isArray(m.q)){const j=c.jan;j.nu=num(m.q[0],-20,20);j.dir=m.q[1]<0?-1:1;j.wt=m.q[2]?1:0;if(m.q[3]&&!(j.mad>0))j.mad=1;j.net=now()}return}
    if(a==='bk'){if(r.co.d===g.day)c.brDone(m.i|0,r.name);return}
    if(!crew||!c.on)return;
    if(a==='go'){this.P.delete(r.slot);hud.toast(r.name+' got kicked out',2)}
    else if(a==='cs'){if(!this.lead())c.apply(m.q)}
    else c.peer(a,m,r)}
};
