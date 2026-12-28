// Two-wheeler dynamics: sprung chassis in the pitch plane, two spring/damper wheels, lean + steer, surface grip.
import * as THREE from 'three';
import {addDash,MODE_V,MODE_F} from './dash.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {W,keep,inMap,height,surface,collide,collideTrees,clamp,lerp,damp,floors} from './core.js';
import {WRIST,loadHelmet} from './people.js';
const G=9.81,H=1/240;
export const SPEC={
 beta:{name:'Beta RR 50',m:158,I:27,a:.735,b:.70,h:.74,Rf:.297,Rr:.307,sagF:.085,sagR:.080,trF:.27,trR:.26,z:.34,vmax:21.5,F:760,brake:1250,steer:.62,rake:.4625,roll:.055,air:.34,width:.30,seat:true},
 scooter:{name:'KuKirin G2',m:92,I:13,a:.456,b:.457,h:.80,Rf:.127,Rr:.127,sagF:.026,sagR:.028,trF:.085,trR:.09,z:.30,vmax:13.4,F:330,brake:560,steer:.70,rake:.236,roll:.05,air:.40,width:.24}};
export function ground(x,z,y){let g=height(x,z);for(const f of floors)if(f.in(x,z)){if(y===undefined||y>f.y-1.2)return f.y;break}for(const r of ramps){const dx=x-r.x,dz=z-r.z,u=dx*r.c+dz*r.s,v=-dx*r.s+dz*r.c;if(Math.abs(v)<r.w/2&&u>0&&u<r.l){const h=r.y+r.h*Math.pow(u/r.l,1.25);if(y===undefined||y>h-.9)g=Math.max(g,h)}}return g}
export const ramps=[];
const n1=x=>{const i=Math.floor(x),f=x-i,h=k=>{const s=Math.sin(k*127.1)*43758.5453;return s-Math.floor(s)};return lerp(h(i),h(i+1),f*f*(3-2*f))*2-1};
export class Vehicle{
  constructor(kind,gltf){this.kind=kind;this.s=SPEC[kind];this.root=new THREE.Group();const m=gltf.scene;this.model=m;this.root.add(m);this.n={};m.traverse(o=>{if(o.name)this.n[o.name]=o;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const q=o.material;q.envMapIntensity=.95;if(q.name.startsWith('headlight')){this.hl=q;q.emissiveIntensity=.2}if(q.name.startsWith('tail')){this.tl=q;q.emissiveIntensity=.4}if(q.normalMap)q.normalMap.anisotropy=4}});
    this.rest={};for(const k in this.n){const o=this.n[k];this.rest[k]={p:o.position.clone(),q:o.quaternion.clone()}}
    this.p=new THREE.Vector3();this.yaw=0;this.v=0;this.vs=0;this.vy=0;this.pitch=0;this.w=0;this.lean=0;this.lv=0;this.yr=0;this.steer=0;this.cF=0;this.cR=0;this.dF=0;this.dR=0;this.spinF=0;this.spinR=0;this.gF=this.gR=true;this.airT=0;this.fuel=1;this.rpm=0;this.gear=1;this.thr=0;this.slip=0;this.parked=true;this.fallen=0;this.ev=[];this.rider=false;this.odo=0;this.wheelie=0;
    this.light=new THREE.SpotLight(0xfff1d6,0,55,.55,.6,1.3);const hd=this.n.head;hd.add(this.light,this.light.target);this.light.target.position.set(10,-1.4,0);this.surf=surface(0,0);this.md=2;if(kind==='scooter')addDash(this)}
  place(x,z,yaw,y){this.p.set(x,ground(x,z,y),z);this.lv=this.yr=this.slip=this.airT=this.wheelie=this.cF=this.cR=this.dF=this.dR=0;this.gF=this.gR=true;this.yaw=yaw;this.v=this.vs=this.vy=this.w=this.lean=this.steer=0;this.fallen=0;const f=this.fwd();this.pitch=Math.atan2(ground(x+f.x*this.s.a,z+f.z*this.s.a,y)-ground(x-f.x*this.s.b,z-f.z*this.s.b,y),this.s.a+this.s.b);this.visual(0)}
  fwd(){return{x:Math.cos(this.yaw),z:-Math.sin(this.yaw)}}
  get kmh(){return Math.abs(this.v)*3.6}
  /** c: throttle 0..1, brake 0..1, steer -1..1 (left +), lean back 1 / forward -1, hand 0/1 */
  update(dt,c){const s=this.s;let n=Math.ceil(dt/H);n=Math.min(n,24);const h=dt/n;this.surf=surface(this.p.x,this.p.z);this.thr=damp(this.thr,c.throttle,14,dt);const powered=this.fuel>0;
    const sp=Math.abs(this.v),str=lerp(s.steer,.050,Math.min(1,Math.pow(sp/18,.55)));this.steer=damp(this.steer,c.steer*str,sp>6?3.4:5.5,dt);
    const wasAir=!this.gF&&!this.gR;for(let i=0;i<n;i++)this.step(h,c,powered);
    // horizontal collisions, hull approximated by two circles
    const f=this.fwd();for(const o of[s.a*.8,-s.b*.8]){const q={x:this.p.x+f.x*o,z:this.p.z+f.z*o},x0=q.x,z0=q.z;const a=collide(q,s.width,this.p.y+.25,this.p.y+1.2),b=collideTrees(q,s.width*.7),k=a||b;if(k){this.p.x+=q.x-x0;this.p.z+=q.z-z0;const vn=-(this.v*(f.x*k.nx+f.z*k.nz));if(vn>0){this.ev.push(['hit',vn]);const g=Math.max(0,1-vn*.09);this.v*=(1-Math.abs(f.x*k.nx+f.z*k.nz)*1.15)*g;this.vs*=.3;const cr=f.x*k.nz-f.z*k.nx;this.yaw+=clamp(cr*-.02*vn,-.1,.1);this.w-=vn*.12}}}
    if(!inMap(this.p.x,this.p.z,14)){keep(this.p,14);this.v*=.9;this.ev.push(['edge',0])}
    const air=!this.gF&&!this.gR;if(air)this.airT+=dt;else{if(wasAir&&this.airT>.35)this.ev.push(['land',this.airT]);this.airT=0}
    this.wheelie=!this.gF&&this.gR&&this.v>2?this.wheelie+dt:0;this.odo+=Math.abs(this.v)*dt;
    if(c.throttle>.05&&powered)this.fuel=Math.max(0,this.fuel-dt*c.throttle*(this.kind==='beta'?.0011:.0016/(s.range||1)));
    // drivetrain sound model
    if(this.kind==='beta'){const r=[0,5.2,8.2,11.4,14.8,18.2,23];const k=Math.max(sp,this.slip*6);if(k>r[this.gear]*.97&&this.gear<6){this.gear++;this.shift=.12}else if(this.gear>1&&k<r[this.gear-1]*.62)this.gear--;this.shift=Math.max(0,(this.shift||0)-dt);const t=this.parked&&!this.rider?0:Math.max(.17+this.thr*(sp<1?.45:.10),k/r[this.gear]*.93)*(this.shift>0?.75:1);this.rpm=damp(this.rpm,this.rider?t:0,12,dt)}else this.rpm=damp(this.rpm,sp/s.vmax,20,dt);this.visual(dt)}
  step(h,c,pw){const s=this.s,f=this.fwd(),cy=Math.cos(this.pitch),sy=Math.sin(this.pitch),sf=this.surf;const xf=s.a*cy,xr=-s.b*cy,rough=sf.rough*clamp(Math.abs(this.v)/5,0,1);
    const gf=ground(this.p.x+f.x*xf,this.p.z+f.z*xf,this.p.y+s.a*sy)+(rough?rough*n1((this.odo+s.a)*2.1):0),gr=ground(this.p.x+f.x*xr,this.p.z+f.z*xr,this.p.y-s.b*sy)+(rough?rough*n1((this.odo-s.b)*2.1+40):0);
    const W1=s.m*G*s.b/(s.a+s.b),W2=s.m*G-W1,kF=W1/s.sagF,kR=W2/s.sagR,dc=2*s.z*Math.sqrt((kF+kR)*s.m)*.5;
    const susp=(g,y,cp,sag,tr,k,wt)=>{let q=g-y;const on=q>-sag;q=on?q:-sag;let r=clamp((q-cp)/h,-5,5),F=0;if(on){F=k*(q+sag)*(1+.55*Math.max(0,q)/tr)+(r>0?dc*.75:dc*1.35)*r;const b=q-(tr-sag);if(b>0)F+=b*k*9;F=clamp(F,0,s.m*G*6)}return[q,F,on,r]};
    const yF=this.p.y+s.a*sy,yR=this.p.y-s.b*sy;const[a,Ff,onF,rF]=susp(gf,yF,this.cF,s.sagF,s.trF,kF),[b,Fr,onR,rR]=susp(gr,yR,this.cR,s.sagR,s.trR,kR);if(rF>1.6&&onF&&!this.gF)this.dF=rF;this.cF=a;this.cR=b;this.gF=onF&&Ff>1;this.gR=onR&&Fr>1;const on=this.gF||this.gR;
    // hard bottom-out: never let the frame go under the ground
    const mx=Math.max(gf-yF-(s.trF-s.sagF)*1.25,gr-yR-(s.trR-s.sagR)*1.25);if(mx>0){this.p.y+=mx;if(this.vy<0)this.vy*=.4}
    const slope=clamp((gf-gr)/(s.a+s.b),-1.6,1.6),sl=Math.atan(slope);
    // longitudinal
    let Fx=0;const mu=sf.mu*(s.grip||1),v=this.v,av=Math.abs(v);let drive=0;if(pw&&c.throttle>0){const e=this.kind==='scooter',t=av/(s.vmax*(e?MODE_V[this.md]:1));drive=c.throttle*s.F*(e?MODE_F[this.md]:1)*(1-Math.pow(clamp(t,0,1),2.6))*(this.shift>0?.25:1)*(c.lean>0?1.25:1)}
    let br=0;if(c.brake>0){if(v>.25)br=-c.brake*s.brake;else if(v>-1.6)br=-s.m*1.4*c.brake}
    if(c.hand&&av>.2)br-=Math.sign(v)*s.brake*.45;const cap=mu*Fr*1.05;this.slip=damp(this.slip,drive>cap*.98&&this.gR?1:0,8,h);drive=this.gR?Math.min(drive,cap):0;const bc=mu*(Ff+Fr)*.95;br=on?clamp(br,-bc,bc):0;Fx=drive+br;
    const load=clamp((Ff+Fr)/(s.m*G),0,1.5);let ax=Fx/s.m-(on?G*Math.sin(sl)*Math.min(1,load):0)-Math.sign(v)*(on?sf.drag*G*.5*Math.min(1,load)+s.roll*.6:0)-s.air*v*av/s.m;if(!c.throttle&&!c.brake&&on&&av<.4&&Math.abs(slope)<.12){ax=0;this.v*=.96}this.v+=ax*h;
    // lateral
    const L=s.a+s.b,gripF=on?mu*G*clamp(load,.2,1.3):0;let yr=v*Math.tan(this.steer)/L;const ym=gripF/Math.max(1.5,av)*(c.hand?1.5:.92);yr=clamp(yr,-ym,ym);if(on){this.yr=damp(this.yr,yr,this.gF?16:3,h)}else this.yr*=1-.6*h;this.yaw+=this.yr*h;this.vs+=this.v*Math.sin(this.yr*h)*1;const lat=(c.hand?.42:1)*(this.slip>.5?.7:1)*gripF*h*1.05;this.vs=on?(Math.abs(this.vs)<=lat?0:this.vs-Math.sign(this.vs)*lat):this.vs;
    // body
    const Fy=(Ff+Fr)*cy;this.vy+=(Fy/s.m-G)*h;this.p.y+=this.vy*h;let T=s.a*Ff*cy-s.b*Fr*cy+Fx*s.h*.80;const lb=c.lean||0;T+=lb*(on?s.m*G*(lb>0?.14+.30*c.throttle:.13):s.I*7.5);
    if(on&&!this.gF&&lb>0){const tg=(this.kind==='beta'?.60:.36)+sl;T+=clamp((tg-this.pitch)*s.m*9-this.w*s.m*2.6,-s.m*8,s.m*8)}else if(on&&!this.gF&&this.pitch-sl>.25)T-=s.m*3.2+this.w*s.m*1.2;if(on&&!this.gR&&this.pitch-sl<-.35)T+=s.m*4;
    if(!on){T-=this.w*s.I*1.7;const vh=Math.max(3,av);if(!lb)T+=(Math.atan2(this.vy,vh)*.55-this.pitch)*s.I*3.2}this.w+=T/s.I*h;this.w=clamp(this.w,-7,7);this.pitch+=this.w*h;
    const cs=on?Math.cos(sl):1;this.p.x+=(this.v*cs*f.x-this.vs*f.z)*h;this.p.z+=(this.v*cs*f.z+this.vs*f.x)*h;
    if(this.vs&&on){const loss=Math.abs(this.vs)*.02*h;this.v*=1-loss}
    // lean follows the turn but softly, and never past about 32 degrees
    const tl=-.56*Math.tanh(Math.atan(this.v*this.yr/G)*.80/.56);const kk=on?34:8;this.lv+=((tl-this.lean)*kk-this.lv*(on?11.5:3))*h;this.lean+=this.lv*h}
  visual(dt){const s=this.s,n=this.n,r=this.rest;this.root.position.copy(this.p);const lay=this.fallen?this.fallen*1.32:0,pk=!this.rider&&!this.fallen?(this.kind==='beta'?-.17:-.09):0;this.root.rotation.set(this.lean+lay+pk,this.yaw,this.pitch,'YZX');if(this.fallen)this.root.position.y+=this.fallen*(this.kind==='beta'?.16:.09);
    this.spinF-=this.v*dt/s.Rf;this.spinR-=(this.v+(this.slip>.3?this.thr*9*this.slip:0))*dt/s.Rr;n.wheelF.rotation.set(0,0,this.spinF);n.wheelR.rotation.set(0,0,this.spinR);const ax=new THREE.Vector3(-Math.sin(s.rake),Math.cos(s.rake),0);const st=this.rider?this.steer*(1.2-.5*Math.min(1,this.v/10)):.38;n.steer.quaternion.setFromAxisAngle(ax,st);this.dash?.();
    const cF=clamp(this.cF,-s.sagF,s.trF),cR=clamp(this.cR,-s.sagR,s.trR);if(this.kind==='beta'){n.forkLower.position.copy(r.forkLower.p).addScaledVector(ax,cF/Math.cos(s.rake));n.swingR.rotation.z=Math.asin(clamp(cR/(r.wheelR.p.x),-.7,.7))}else{n.swingF.rotation.z=Math.asin(clamp(cF/r.wheelF.p.x,-.7,.7));n.swingR.rotation.z=Math.asin(clamp(cR/r.wheelR.p.x,-.7,.7))}
    if(n.stand)n.stand.visible=!this.rider&&!this.fallen;if(this.tl)this.tl.emissiveIntensity=this.rider?(this.brk?3.2:1.1):.15}
  glow(on){if(on&&!this.gl){this.gl=new THREE.PointLight(0x2a6bff,5,5.5,1.6);this.gl.position.set(0,.10,0);const m=new THREE.Mesh(new THREE.BoxGeometry(.62,.012,.13),new THREE.MeshStandardMaterial({color:0x0a1a40,emissive:0x2a6bff,emissiveIntensity:5}));m.position.set(0,.135,0);this.root.add(this.gl,m)}}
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
export function remoteVehicle(k){const m=proto[k].clone(true);m.traverse(o=>{if(o.isMesh&&/^(headlight|tail)/.test(o.material.name))o.material=o.material.clone()});const v=new Vehicle(k,{scene:m});v.light.removeFromParent();return v}
export async function loadVehicles(){const L=new GLTFLoader();await loadHelmet(L);const[a,b,c]=await Promise.all(['beta','scooter','car'].map(n=>L.loadAsync(`models/${n}.glb`)));proto.beta=a.scene.clone(true);proto.scooter=b.scene.clone(true);return{beta:new Vehicle('beta',a),scooter:new Vehicle('scooter',b),car:c.scene}}
