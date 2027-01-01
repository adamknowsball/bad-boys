// Two-wheeler dynamics: sprung chassis in the pitch plane, two spring/damper wheels, lean + steer, surface grip.
import * as THREE from 'three';
import {addDash,MODE_V,MODE_F} from './dash.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {W,keep,inMap,height,surface,collide,collideTrees,clamp,lerp,damp,floors} from './core.js';
import {WRIST,loadHelmet} from './people.js';
const G=9.81,H=1/240;
/** every bike and scooter in the game. kind picks the riding style: 'beta' = petrol, sitting; 'scooter' = electric, standing.
 *  bal: wheelie balance point in radians. p: price in the shops. hp, top: what the shop card says. */
export const SPEC={
 beta:{kind:'beta',p:300,hp:'50 cc, 2-stroke',top:75,bal:.70,tx:'The one the whole village can hear coming.',name:'Beta RR 50',m:158,I:27,a:.735,b:.70,h:.74,Rf:.297,Rr:.307,sagF:.085,sagR:.080,trF:.27,trR:.26,z:.34,vmax:21.5,F:760,brake:1250,steer:.62,rake:.4625,roll:.055,air:.34,width:.30,seat:true},
 kawa:{kind:'beta',p:300,hp:'125 cc, 4-stroke',top:75,bal:.68,four:1,tx:'As strong as the Beta, with a deep four-stroke sound.',name:'Kawasaki KLX 125',m:162,I:27,a:.675,b:.625,h:.72,Rf:.296,Rr:.280,sagF:.080,sagR:.075,trF:.25,trR:.24,z:.34,vmax:21.5,F:775,brake:1250,steer:.62,rake:.4538,roll:.055,air:.34,width:.30,seat:true},
 ktm:{kind:'beta',p:420,hp:'125 cc, 2-stroke',top:112,bal:.70,tx:'Light, angry and very orange.',name:'KTM 125',m:163,I:28,a:.755,b:.715,h:.80,Rf:.347,Rr:.335,sagF:.090,sagR:.090,trF:.30,trR:.30,z:.36,vmax:31,F:1250,brake:1450,steer:.62,rake:.4625,roll:.055,air:.33,width:.30,seat:true},
 kx:{kind:'beta',p:690,hp:'250 cc, 4-stroke',top:130,bal:.70,four:1.25,tx:'A real motocross bike. The front wheel is optional.',name:'Kawasaki KX 250',m:172,I:30,a:.755,b:.725,h:.81,Rf:.347,Rr:.338,sagF:.090,sagR:.090,trF:.31,trR:.31,z:.37,vmax:36,F:1750,brake:1600,steer:.62,rake:.4712,roll:.055,air:.34,width:.30,seat:true},
 g2max:{kind:'scooter',p:190,hp:'1000 W',top:55,bal:.56,kx:1.06,ky:1.01,tx:'The big brother of your G2.',name:'KuKirin G2 Max',m:98,I:14,a:.483,b:.484,h:.80,Rf:.135,Rr:.135,sagF:.028,sagR:.030,trF:.09,trR:.095,z:.31,vmax:16,F:430,brake:640,steer:.70,rake:.246,roll:.05,air:.40,width:.24},
 g3pro:{kind:'scooter',p:330,hp:'2 motors, 2400 W',top:65,bal:.55,kx:1.10,ky:1.02,tx:'Two motors, one in each wheel.',name:'KuKirin G3 Pro',m:111,I:16,a:.502,b:.503,h:.81,Rf:.142,Rr:.142,sagF:.030,sagR:.032,trF:.10,trR:.105,z:.32,vmax:18.8,F:620,brake:760,steer:.70,rake:.251,roll:.05,air:.40,width:.25},
 g4max:{kind:'scooter',p:520,hp:'2 motors, 3200 W',top:86,bal:.55,kx:1.20,ky:1.04,tx:'Faster than most cars in town, and silent.',name:'KuKirin G4 Max',m:132,I:20,a:.547,b:.548,h:.83,Rf:.165,Rr:.165,sagF:.034,sagR:.036,trF:.12,trR:.125,z:.33,vmax:25,F:860,brake:950,steer:.68,rake:.267,roll:.05,air:.40,width:.26},
 scooter:{kind:'scooter',p:120,hp:'600 W',top:48,bal:.56,tx:'Folds, charges on any plug, fits in the garage.',name:'KuKirin G2',m:92,I:13,a:.456,b:.457,h:.80,Rf:.127,Rr:.127,sagF:.026,sagR:.028,trF:.085,trR:.09,z:.30,vmax:13.4,F:330,brake:560,steer:.70,rake:.236,roll:.05,air:.40,width:.24}};
export function ground(x,z,y){let g=height(x,z);for(const f of floors)if(f.in(x,z)){if(y===undefined||y>f.y-1.2)return f.y;break}for(const r of ramps){const dx=x-r.x,dz=z-r.z,u=dx*r.c+dz*r.s,v=-dx*r.s+dz*r.c;if(Math.abs(v)<r.w/2&&u>0&&u<r.l){const h=r.y+r.h*Math.pow(u/r.l,1.25);if(y===undefined||y>h-.9)g=Math.max(g,h)}}return g}
export const ramps=[];
/** cheats from the admin menu, only for your own bike */
export const CH={pow:1,top:1,grav:1,god:false};
const n1=x=>{const i=Math.floor(x),f=x-i,h=k=>{const s=Math.sin(k*127.1)*43758.5453;return s-Math.floor(s)};return lerp(h(i),h(i+1),f*f*(3-2*f))*2-1};
export class Vehicle{
  constructor(id,gltf){this.kind=SPEC[id].kind;this.root=new THREE.Group();
    this.p=new THREE.Vector3();this.yaw=0;this.v=0;this.vs=0;this.vy=0;this.pitch=0;this.w=0;this.lean=0;this.lv=0;this.yr=0;this.steer=0;this.cF=0;this.cR=0;this.dF=0;this.dR=0;this.spinF=0;this.spinR=0;this.gF=this.gR=true;this.airT=0;this.fuel=1;this.rpm=0;this.gear=1;this.thr=0;this.slip=0;this.parked=true;this.fallen=0;this.ev=[];this.rider=false;this.odo=0;this.wheelie=0;this.gs=0;this.wh=false;this.md=2;
    this.light=new THREE.SpotLight(0xfff1d6,0,55,.55,.6,1.3);this.light.target.position.set(10,-1.4,0);this.surf=surface(0,0);this.dress(id,gltf.scene)}
  /** put another model on this place: same slot, light and fuel, new frame, wheels and numbers */
  dress(id,m){if(this.id===id)return;this.id=id;this.s=SPEC[id];this.model?.removeFromParent();if(!m)m=copy(id);this.model=m;this.root.add(m);this.n={};this.pm=null;this.pk=null;this.lk=undefined;this.nos=1;this.dash=null;this.hl=this.tl=null;m.traverse(o=>{if(o.name)this.n[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const q=o.material;q.envMapIntensity=.95;if(q.name.startsWith('headlight')){this.hl=q;q.emissiveIntensity=.2}if(q.name.startsWith('tail')){this.tl=q;q.emissiveIntensity=.4}if(q.normalMap)q.normalMap.anisotropy=4}});
    this.rest={};for(const k in this.n){const o=this.n[k];this.rest[k]={p:o.position.clone(),q:o.quaternion.clone()}}
    if(this.light)this.n.head.add(this.light,this.light.target);if(this.kind==='scooter')addDash(this)}
  place(x,z,yaw,y){this.p.set(x,ground(x,z,y),z);this.lv=this.yr=this.slip=this.airT=this.gs=this.wheelie=this.cF=this.cR=this.dF=this.dR=0;this.gF=this.gR=true;this.yaw=yaw;this.v=this.vs=this.vy=this.w=this.lean=this.steer=0;this.fallen=0;this.wh=false;const f=this.fwd();this.pitch=Math.atan2(ground(x+f.x*this.s.a,z+f.z*this.s.a,y)-ground(x-f.x*this.s.b,z-f.z*this.s.b,y),this.s.a+this.s.b);this.visual(0)}
  fwd(){return{x:Math.cos(this.yaw),z:-Math.sin(this.yaw)}}
  get kmh(){return Math.abs(this.v)*3.6}
  /** c: throttle 0..1, brake 0..1, steer -1..1 (left +), lean back 1 / forward -1, hand 0/1 */
  update(dt,c){const s=this.s;let n=Math.ceil(dt/H);n=Math.min(n,24);const h=dt/n;this.surf=surface(this.p.x,this.p.z);this.thr=damp(this.thr,c.throttle,14,dt);const powered=this.fuel>0;
    const sp=Math.abs(this.v),str=lerp(s.steer,.050,Math.min(1,Math.pow(sp/18,.55)));this.steer=damp(this.steer,c.steer*str,sp>6?3.4:5.5,dt);
    if(this.flat>0)this.flat-=dt;{const was=this.nb;this.nb=!!(c.nos&&s.nos&&powered&&this.nos>(was?0:.12));this.nos=this.nb?Math.max(0,this.nos-dt/3.2):Math.min(1,this.nos+dt/13)}const wasAir=!this.gF&&!this.gR;this.jump=this.surf.mx||this.jump&&wasAir;for(let i=0;i<n;i++)this.step(h,c,powered);
    // horizontal collisions, hull approximated by two circles
    const f=this.fwd();for(const o of[s.a*.8,-s.b*.8]){const q={x:this.p.x+f.x*o,z:this.p.z+f.z*o},x0=q.x,z0=q.z;const a=collide(q,s.width,this.p.y+.25,this.p.y+1.2),b=collideTrees(q,s.width*.7),k=a||b;if(k){this.p.x+=q.x-x0;this.p.z+=q.z-z0;const vn=-(this.v*(f.x*k.nx+f.z*k.nz));if(vn>0){this.ev.push(['hit',vn]);const g=Math.max(0,1-vn*.09);this.v*=(1-Math.abs(f.x*k.nx+f.z*k.nz)*1.15)*g;this.vs*=.3;const cr=f.x*k.nz-f.z*k.nx;this.yaw+=clamp(cr*-.02*vn,-.1,.1);this.w-=vn*.12}}}
    if(!inMap(this.p.x,this.p.z,14)){keep(this.p,14);this.v*=.9;this.ev.push(['edge',0])}
    const air=!this.gF&&!this.gR;if(air)this.airT+=dt;else{if(wasAir&&this.airT>.35)this.ev.push(['land',this.airT]);this.airT=0}
    {const up=this.wh&&this.v>1.2;if(this.wheelie&&!up){if(this.wheelie>.8)this.ev.push(['wheelie',this.wheelie]);this.wheelie=0}else if(up&&(this.gR||this.wheelie))this.wheelie+=dt}this.odo+=Math.abs(this.v)*dt;
    if(c.throttle>.05&&powered)this.fuel=Math.max(0,this.fuel-dt*c.throttle*(this.kind==='beta'?.0011:.0016)/(s.range||1));if(s.regen&&c.brake>0&&sp>2&&!air)this.fuel=Math.min(1,this.fuel+dt*c.brake*.004);
    // drivetrain sound model
    if(this.kind==='beta'){const r=[0,5.2,8.2,11.4,14.8,18.2,23];const k=Math.max(sp,this.slip*6)*21.5/s.vmax;if(k>r[this.gear]*.97&&this.gear<6){this.gear++;this.shift=.12}else if(this.gear>1&&k<r[this.gear-1]*.62)this.gear--;this.shift=Math.max(0,(this.shift||0)-dt);const t=this.parked&&!this.rider?0:Math.max(.17+this.thr*(sp<1?.45:.10),k/r[this.gear]*.93)*(this.shift>0?.75:1);this.rpm=damp(this.rpm,this.rider?t:0,12,dt)}else this.rpm=damp(this.rpm,sp/s.vmax,20,dt);this.visual(dt)}
  step(h,c,pw){const s=this.s,f=this.fwd(),cy=Math.cos(this.pitch),sy=Math.sin(this.pitch),sf=this.surf;const xf=s.a*cy,xr=-s.b*cy,rough=sf.rough*clamp(Math.abs(this.v)/5,0,1);
    const gf=ground(this.p.x+f.x*xf,this.p.z+f.z*xf,this.p.y+s.a*sy)+(rough?rough*n1((this.odo+s.a)*2.1):0),gr=ground(this.p.x+f.x*xr,this.p.z+f.z*xr,this.p.y-s.b*sy)+(rough?rough*n1((this.odo-s.b)*2.1+40):0);
    const W1=s.m*G*s.b/(s.a+s.b),W2=s.m*G-W1,kF=W1/s.sagF,kR=W2/s.sagR,dc=2*s.z*Math.sqrt((kF+kR)*s.m)*.5;
    const susp=(g,y,cp,sag,tr,k,wt)=>{let q=g-y;const on=q>-sag;q=on?q:-sag;let r=clamp((q-cp)/h,-5,5),F=0;if(on){F=k*(q+sag)*(1+.55*Math.max(0,q)/tr)+(r>0?dc*.75:dc*1.35)*r;const b=q-(tr-sag);if(b>0)F+=b*k*9;F=clamp(F,0,s.m*G*6)}return[q,F,on,r]};
    const yF=this.p.y+s.a*sy,yR=this.p.y-s.b*sy;const[a,Ff,onF,rF]=susp(gf,yF,this.cF,s.sagF,s.trF,kF),[b,Fr,onR,rR]=susp(gr,yR,this.cR,s.sagR,s.trR,kR);if(rF>1.6&&onF&&!this.gF)this.dF=rF;this.cF=a;this.cR=b;this.gF=onF&&Ff>1;this.gR=onR&&Fr>1;const on=this.gF||this.gR;
    // hard bottom-out: never let the frame go under the ground
    const mx=Math.max(gf-yF-(s.trF-s.sagF)*1.25,gr-yR-(s.trR-s.sagR)*1.25);if(mx>0){this.p.y+=mx;if(this.vy<0)this.vy*=.4}
    const slope=clamp((gf-gr)/(s.a+s.b),-1.6,1.6),sl=Math.atan(slope);
    // longitudinal
    let Fx=0;const mu=sf.mu*(s.grip||1)*(this.flat>0?.72:1),v=this.v,av=Math.abs(v);let drive=0;const VM=s.vmax*(this.nb?1.22:1)*CH.top*(this.flat>0?.42:1);if(pw&&c.throttle>0){const e=this.kind==='scooter',t=av/(VM*(e?MODE_V[this.md]:1));drive=c.throttle*s.F*(this.nb?1.8:1)*CH.pow*(e?MODE_F[this.md]:1)*(1-Math.pow(clamp(t,0,1),2.6))*(this.shift>0?.25:1)*(c.lean>0?1.25:1)}
    let br=0;if(c.brake>0){if(v>.25)br=-c.brake*s.brake;else if(v>-1.6)br=-s.m*1.4*c.brake}
    const hd=c.hand&&!this.wh;if(hd&&av>.2)br-=Math.sign(v)*s.brake*.45;const cap=mu*Fr*1.05*CH.pow;this.slip=damp(this.slip,drive>cap*.98&&this.gR?1:0,8,h);drive=this.gR?Math.min(drive,cap):0;const bc=mu*(Ff+Fr)*.95;br=on?clamp(br,-bc,bc):0;Fx=drive+br;
    const load=clamp((Ff+Fr)/(s.m*G),0,1.5);let ax=Fx/s.m-(on?G*Math.sin(sl)*Math.min(1,load):0)-Math.sign(v)*(on?sf.drag*G*.5*Math.min(1,load)+s.roll*.6:0)-s.air*v*av/s.m;if(!c.throttle&&!c.brake&&on&&av<.4&&Math.abs(slope)<.12){ax=0;this.v*=.96}this.v+=ax*h;
    // lateral
    const L=s.a+s.b,gripF=on?mu*G*clamp(load,.2,1.3):0;let yr=v*Math.tan(this.steer)/L;const ym=gripF/Math.max(1.5,av)*(hd?1.5:.92);yr=clamp(yr,-ym,ym);if(on){this.yr=damp(this.yr,yr,this.gF?16:3,h)}else if(this.jump)this.yr=damp(this.yr,clamp(c.steer*.55,-.55,.55),2.2,h);else this.yr*=1-.6*h;this.yaw+=this.yr*h;this.vs+=this.v*Math.sin(this.yr*h)*1;const lat=(hd?.42:1)*(this.slip>.5?.7:1)*gripF*h*1.05;this.vs=on?(Math.abs(this.vs)<=lat?0:this.vs-Math.sign(this.vs)*lat):this.vs;
    // body
    const Fy=(Ff+Fr)*cy;this.vy+=(Fy/s.m-(on?G:G*CH.grav))*h;this.p.y+=this.vy*h;const lb=c.lean||0;/* a relaxed rider keeps the front down: only leaning back lets the engine lift it */const dT=Fx*s.h*.80;let T=s.a*Ff*cy-s.b*Fr*cy+(lb>0?Math.min(dT,s.m*G*.42):Math.min(dT,W1*s.a*.72));T+=lb*(on?s.m*G*(lb>0?.14+.30*c.throttle:.13):s.I*7.5);
    // wheelie: an upside-down pendulum on the back wheel. Below the balance point it wants down, past it it wants over.
    // Throttle lifts, closing it drops, the rear brake drops fast, leaning back or forward helps a little.
    this.gs=damp(this.gs,this.wh?Math.atan((ground(this.p.x+f.x*(xr+.45),this.p.z+f.z*(xr+.45),this.p.y+.2)-ground(this.p.x+f.x*(xr-.25),this.p.z+f.z*(xr-.25),this.p.y+.2))/.7):sl,6,h);const wp=this.pitch-this.gs;
    if(!this.wh){if(this.gR&&!this.gF&&lb>0&&v>1&&wp>.05){this.wh=true;this.w=Math.min(this.w,.75)}}else if(this.gF||wp<.01||v<.6||this.airT>.35)this.wh=false;
    if(this.wh){const e=this.pitch-this.gs*.6-s.bal,pull=this.thr*Math.min(1,1.6*(1-Math.pow(clamp(av/VM,0,1),2.6)))*(pw?1:0),bk=Math.max(c.hand?1:0,c.brake*.8);T=s.I*(4.2*Math.sin(e)*1.05+5*(pull-.45)-13*bk+(lb>0?.9:lb<0?-2.6:e<-.3?-.4:0)-3.3*this.w+(this.gR?clamp(Fr/(s.m*G)-1,-1,1)*.9:0));if(bk)this.v-=Math.min(Math.max(0,v),bk*2.4*h)}
    else if(on&&!this.gF&&this.pitch-sl>.25)T-=s.m*3.2+this.w*s.m*1.2;if(!this.wh&&on&&!this.gR&&this.pitch-sl<-.35)T+=s.m*4;
    if(!on&&this.jump){/* the track's own help: the rider keeps the bike level with where it is flying, leaning still tips it */this.wh=false;const q=clamp(Math.atan2(this.vy,Math.max(5,av))*.8+lb*.38,-.75,.6);T=s.I*(26*(q-this.pitch)-8.5*this.w)}
    else if(!on&&!this.wh){T-=this.w*s.I*1.7;const vh=Math.max(3,av);if(!lb)T+=(Math.atan2(this.vy,vh)*.55-this.pitch)*s.I*3.2}this.w+=T/s.I*h;this.w=clamp(this.w,-7,7);this.pitch+=this.w*h;
    const cs=on?Math.cos(sl):1;this.p.x+=(this.v*cs*f.x-this.vs*f.z)*h;this.p.z+=(this.v*cs*f.z+this.vs*f.x)*h;
    if(this.vs&&on){const loss=Math.abs(this.vs)*.02*h;this.v*=1-loss}
    // lean follows the turn but softly, and never past about 32 degrees
    const tl=-.56*Math.tanh(Math.atan(this.v*this.yr/G)*.80/.56);const kk=on?34:8;this.lv+=((tl-this.lean)*kk-this.lv*(on?11.5:3))*h;this.lean+=this.lv*h}
  visual(dt){const s=this.s,n=this.n,r=this.rest;this.root.position.copy(this.p);const lay=this.fallen?this.fallen*1.32:0,pk=!this.rider&&!this.fallen?(this.kind==='beta'?-.17:-.09):0;this.root.rotation.set(this.lean+lay+pk,this.yaw,this.pitch,'YZX');if(this.fallen)this.root.position.y+=this.fallen*(this.kind==='beta'?.16:.09);
    this.spinF-=this.v*dt/s.Rf;this.spinR-=(this.v+(this.slip>.3?this.thr*9*this.slip:0))*dt/s.Rr;n.wheelF.rotation.set(0,0,this.spinF);n.wheelR.rotation.set(0,0,this.spinR);const ax=new THREE.Vector3(-Math.sin(s.rake),Math.cos(s.rake),0);const st=this.rider?this.steer*(1.2-.5*Math.min(1,this.v/10)):.38;n.steer.quaternion.setFromAxisAngle(ax,st);this.dash?.();if(this.look?.neon==='rgb'&&this.gm){const q=this.gm.material.emissive.setHSL(performance.now()/2600%1,1,.5);this.gl?.color.copy(q)}
    const cF=clamp(this.cF,-s.sagF,s.trF),cR=clamp(this.cR,-s.sagR,s.trR);if(this.kind==='beta'){n.forkLower.position.copy(r.forkLower.p).addScaledVector(ax,cF/Math.cos(s.rake));n.swingR.rotation.z=Math.asin(clamp(cR/(r.wheelR.p.x),-.7,.7))}else{n.swingF.rotation.z=Math.asin(clamp(cF/r.wheelF.p.x,-.7,.7));n.swingR.rotation.z=Math.asin(clamp(cR/r.wheelR.p.x,-.7,.7))}
    if(n.stand)n.stand.visible=!this.rider&&!this.fallen;if(this.tl)this.tl.emissiveIntensity=this.rider?(this.brk?3.2:1.1):.15}
  /** light under the bike: a colour, 'rgb' to cycle, or nothing */
  neon(c){if(!c){this.gl?.removeFromParent();this.gm?.removeFromParent();this.gl=this.gm=null;return}const y=this.kind==='beta'?.23:.12;if(!this.gm){const m=this.gm=new THREE.Mesh(new THREE.BoxGeometry(this.kind==='beta'?.42:.62,.014,this.kind==='beta'?.09:.13),new THREE.MeshStandardMaterial({color:0x101014,emissiveIntensity:5}));m.position.set(0,y+.015,0);this.root.add(m);if(this.light){this.gl=new THREE.PointLight(0xffffff,6,5.5,1.6);this.gl.position.set(0,y-.02,0);this.root.add(this.gl)}}const k=c==='rgb'?'#ff2a2a':c;this.gm.material.emissive.set(k);this.gl?.color.set(k)}
  lampCol(c){if(this.light)this.light.color.set(c||0xfff1d6);if(this.hl){this.hl.userData.e??=this.hl.emissive.clone();c?this.hl.emissive.set(c):this.hl.emissive.copy(this.hl.userData.e)}}
  lights(on){this.light.intensity=on?210*(this.s.led||1):0;if(this.hl)this.hl.emissiveIntensity=on?7:.25}
  point(name,o=new THREE.Vector3()){return this.n[name].getWorldPosition(o)}
  /** turn everything to its place for a still copy of the model */
  still(){this.rider=false;this.fallen=0;this.visual(0);return this}
  /** pose the rider, whose root is parented to our root (rotated so +z faces +x) */
  poseRider(P,dt,lookYaw=0){const inv=(nm)=>{const q=this.point(nm);this.root.updateWorldMatrix(true,true);return P.root.worldToLocal(q)};this.root.updateWorldMatrix(true,true);const gL=inv('gripL'),gR=inv('gripR'),fL=inv('footL'),fR=inv('footR'),A=.075;const air=!this.gF&&!this.gR,V3=THREE.Vector3;this.stand=damp(this.stand||0,(this.kind==='scooter')?1:(air||this.surf.rough>.028&&this.v>9||this.wheelie>.2)?1:0,3.5,dt);this.sq=damp(this.sq||0,clamp((this.cF+this.cR)*(this.kind==='beta'?1.1:3.2),-.12,.28),16,dt);const c=this.sq,lb=this.lb||0,ln=this.lean;
    if(this.kind==='beta'){const S=inv('seatPos'),st=this.stand;const hip=new V3(ln*.05,lerp(S.y+.085,S.y+.27-c*.7,st),lerp(S.z+.02,S.z+.02,st)-lb*.22-this.thr*.02);P.ride({hip,lean:lerp(.24,.46,st)+clamp(this.v/110,0,.14)-lb*.14,roll:-ln*.38,handL:gL.add(WRIST),handR:gR.add(WRIST),footL:fL.add(new V3(.0,A,-.035)),footR:fR.add(new V3(0,A,-.035)),kneeOut:.22,elbowUp:.35,headYaw:lookYaw*.6+this.steer*.5,headPitch:.02,toeOut:.08})}
    else{const y=fL.y;const back=.085,hip=new V3(ln*.06,y+P.hipRest.y-.055-c*.5-clamp(this.v/250,0,.035),-.285-lb*.12);P.ride({hip,lean:.05+clamp(this.v/90,0,.11)-lb*.10+c*.35,roll:-ln*.40,handL:gL.add(WRIST),handR:gR.add(WRIST),footL:fL.add(new V3(0,A,-.03-back)),footR:fR.add(new V3(0,A,-.03-back)),kneeOut:.3,elbowUp:-.45,headYaw:lookYaw*.6+this.steer*.5,headPitch:.03,toeOut:.35})}}
}
const proto={};
/** a friend's bike: same model without its own headlamp light, lamps glow on their own */
export function remoteVehicle(k){const v=new Vehicle(k,{scene:copy(k)});v.light.removeFromParent();v.light=null;return v}
function copy(k){const m=proto[k].clone(true);m.traverse(o=>{if(o.isMesh&&/^(headlight|tail)/.test(o.material.name))o.material=o.material.clone()});return m}
export async function loadVehicles(){const L=new GLTFLoader();await loadHelmet(L);const ids=Object.keys(SPEC),[c,...m]=await Promise.all(['car',...ids].map(n=>L.loadAsync(`models/${n}.glb`)));ids.forEach((k,i)=>proto[k]=m[i].scene);return{beta:new Vehicle('beta',{scene:copy('beta')}),scooter:new Vehicle('scooter',{scene:copy('scooter')}),car:c.scene}}
