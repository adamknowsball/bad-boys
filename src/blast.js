// Explosions: fireball, smoke cloud, dust ring, burning bits and the force that hits everything around.
// The fire and smoke are a real 3D simulation, baked to a flipbook by tools/bake_blast.py with the light from six sides,
// so the cloud is lit by the sun wherever it stands.
import * as THREE from 'three';import {CH} from './vehicle.js';
import {Q,W,clamp,lerp,castBoxes,height,forest,surface,img,pixels,progress} from './core.js';
import {U} from './env.js';import {ground} from './vehicle.js';import {sfx} from './audio.js';
const gray=new THREE.Color(),F=6,S=256,MAXP=[260,420,640,800],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),R=()=>Math.random()-.5,rnd=(a,b)=>a+Math.random()*(b-a);
/** size of the fireball in metres for a firecracker of power 0..1 */
export const fireR=pw=>.35+3.5*Math.pow(pw,2.1);
/** how far the blast wave reaches people, bikes and cars */
export const reach=pw=>1.4+Math.pow(pw,1.5)*10.5;
const VS=`attribute vec4 iP,iA,iC,iV;varying vec2 vQ;varying vec4 vA,vC;varying vec3 vW;varying float vK,vG,vS;
void main(){vA=iA;vC=iC;vK=iV.w;vQ=position.xy;vS=iP.w;vec3 c=iP.xyz,p;
if(vK<1.5&&vK>.5){vec4 a=viewMatrix*vec4(c,1.),b=viewMatrix*vec4(c-iV.xyz,1.);vec2 d=a.xy/-a.z-b.xy/-b.z;d=length(d)<1e-5?vec2(0.,1.):normalize(d);vec4 m=mix(b,a,position.y+.5);m.xy+=vec2(d.y,-d.x)*position.x*iP.w;vW=c;vG=9.;gl_Position=projectionMatrix*m;return;}
float s=sin(iA.y),o=cos(iA.y);vec2 q=mat2(o,s,-s,o)*position.xy*iP.w;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p=c+r*q.x+u*q.y;vW=p;vG=p.y-iV.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FS=`uniform sampler2D tA,tB;uniform vec3 sunD,sunC,sky,fogC;uniform float fogD;varying vec2 vQ;varying vec4 vA,vC;varying vec3 vW;varying float vK,vG,vS;
vec2 cell(vec2 q,float f){vec2 u=clamp(q,.004,.996);return vec2((mod(f,6.)+u.x)/6.,(5.-floor(f/6.)+u.y)/6.);}
void main(){if(vK>1.5){float r=length(vQ)*2.;float a=max(0.,1.-r);a=a*a*(.35+a);gl_FragColor=vec4(vC.rgb*a*vA.w,0.);return;}
if(vK>.5){float a=smoothstep(.5,.0,abs(vQ.x))*(vQ.y+.5);gl_FragColor=vec4(vC.rgb*a*vA.w,0.);return;}
vec2 q=vQ;if(vA.z<0.)q.x=-q.x;q+=.5;float f=clamp(vA.x,0.,34.99),i=floor(f),t=f-i;vec4 A=mix(texture2D(tA,cell(q,i)),texture2D(tA,cell(q,i+1.)),t),B=mix(texture2D(tB,cell(q,i)),texture2D(tB,cell(q,i+1.)),t);
float d=length(vW-cameraPosition),a=B.b*vA.w*smoothstep(-.02,.10+vS*.10,vG)*smoothstep(.35,1.6+vS*.12,d);if(a<.003)discard;
vec3 l=(viewMatrix*vec4(sunD,0.)).xyz;float s=sin(-vA.y),o=cos(vA.y);l.xy=mat2(o,s,-s,o)*l.xy;if(vA.z<0.)l.x=-l.x;vec3 w=l*l;
float k=w.x*(l.x>0.?A.r:A.g)+w.y*(l.y>0.?A.b:A.a)+w.z*(l.z>0.?B.r:B.g);k+=pow(max(-l.z,0.),4.)*(1.-B.b)*.5;
vec3 c=vC.rgb*(sunC*k*k*.42+sky*(.16+.85*A.b+.25*B.r));
c=mix(c,fogC,1.-exp(-d*fogD));
float h=clamp(B.a*vC.a,0.,1.6);c*=1.-min(h,1.)*.6;c+=h*h*vec3(9.,2.5,.32)+pow(h,5.)*vec3(16.,11.,5.);gl_FragColor=vec4(c*a,a);}`;
export class Blast{
  static async load(){progress.add(3);const[a,b,c]=(await Promise.all(['a','b','c'].map(n=>img(`fx/blast_${n}.webp`)))).map(pixels),n=F*S,A=new Uint8Array(n*n*4),B=new Uint8Array(n*n*4),o=n*n*4;
    // three grey pictures below each other in every file. Rows are turned round because textures start at the bottom
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const s=(y*n+x)*4,d=((n-1-y)*n+x)*4;A[d]=a[s];A[d+1]=a[s+o];A[d+2]=a[s+2*o];A[d+3]=b[s];B[d]=b[s+o];B[d+1]=b[s+2*o];B[d+2]=c[s];B[d+3]=c[s+o]}
    Blast.tex=[A,B].map(d=>{const t=new THREE.DataTexture(d,n,n);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})}
  constructor(scene){this.scene=scene;this.max=MAXP[Q.level];this.q=[.5,.75,1,1.15][Q.level];this.P=[];this.J=[];this.M=[];this.ring=null;
    const g=this.geo=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));g.setIndex([0,1,2,0,2,3]);this.a={};for(const n of['iP','iA','iC','iV']){const a=new THREE.InstancedBufferAttribute(new Float32Array(this.max*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);this.a[n]=a}g.instanceCount=0;
    this.u={tA:{value:Blast.tex[0]},tB:{value:Blast.tex[1]},sunD:U.sunDir,sunC:U.sunCol,sky:{value:new THREE.Color()},fogC:U.fogCol,fogD:{value:.0002}};
    const m=this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:this.u,vertexShader:VS,fragmentShader:FS,transparent:true,depthWrite:false,premultipliedAlpha:true,side:2,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}));m.frustumCulled=false;m.renderOrder=6;m.visible=false;scene.add(m);
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),k=x.createRadialGradient(128,128,4,128,128,120);k.addColorStop(0,'rgba(9,8,7,.96)');k.addColorStop(.35,'rgba(14,12,10,.8)');k.addColorStop(1,'rgba(22,18,14,0)');x.fillStyle=k;x.fillRect(0,0,256,256);for(let i=0;i<70;i++){const a=Math.random()*6.283,l=50+Math.random()*72;x.strokeStyle=`rgba(10,8,7,${.12+Math.random()*.3})`;x.lineWidth=1+Math.random()*7;x.beginPath();x.moveTo(128,128);x.lineTo(128+Math.cos(a)*l,128+Math.sin(a)*l);x.stroke()}
    this.sm=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});this.sg=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)}
  /** kind 0 smoke or fire, 1 streak, 2 glow */
  add(o){if(this.P.length>=this.max){const i=this.P.findIndex(p=>p.kind===1||p.trail);this.P.splice(i<0?0:i,1)}this.P.push({kind:0,a:0,life:1,delay:0,vx:0,vy:0,vz:0,drag:1,g:0,s0:1,s1:1,f0:0,f1:35,fp:1,rot:0,flip:Math.random()<.5?-1:1,al:1,c:[.4,.4,.4],heat:0,gy:-1e4,...o})}
  explode(p,pw){const r=fireR(pw),q=this.q,gy=ground(p.x,p.z,p.y+.3),low=p.y-gy<r*1.2,n=k=>Math.max(1,Math.round(k*q)),sf=surface(p.x,p.z).n,dirt=sf==='asphalt'||sf==='floor'?[.36,.35,.33]:sf==='water'?[.62,.66,.68]:[.40,.31,.21],soot=lerp(.62,.20,clamp(pw*1.15,0,1)),y=Math.max(p.y,gy+r*.42);
    // flash
    this.add({kind:2,x:p.x,y,z:p.z,s0:r*4,s1:r*7,life:.075+pw*.05,c:[34,29,21]});this.add({kind:2,x:p.x,y,z:p.z,s0:r*3.2,s1:r*2.4,life:.30+pw*.5,c:[5,2.0,.5],al:.6});
    // fireball that turns into black smoke
    for(let i=0,m=n(1+pw*6);i<m;i++){const a=Math.random()*6.283,o=i?r*rnd(.15,.62):0,s=r*(i?rnd(1.3,2.0):2.4);this.add({x:p.x+Math.cos(a)*o,y:y+(i?rnd(-.1,.55)*r:0),z:p.z+Math.sin(a)*o,vx:Math.cos(a)*o*3.2,vy:rnd(1.2,2.4)*(.5+pw),vz:Math.sin(a)*o*3.2,drag:2.6,g:.5,s0:s,s1:s*1.35,life:rnd(1.1,1.7)*(.55+pw*1.1),f0:2,f1:34,fp:.62,rot:R()*.9,c:[soot,soot*.96,soot*.92],heat:1.25,ht:.9+pw*1.6,gy,al:1,out:.45})}
    // the cloud: rolls up, slows down, drifts with the wind
    const cl=n(2+pw*13),wind=.35+.5*U.wind.value;for(let i=0;i<cl;i++){const up=i/cl,a=Math.random()*6.283,o=r*rnd(.1,.75)*(1-up*.35),s=r*rnd(1.35,1.9),g0=lerp(soot*1.25,soot*1.9,Math.random()),life=(3.2+pw*9)*rnd(.75,1.2);this.add({x:p.x+Math.cos(a)*o,y:y+up*r*.7,z:p.z+Math.sin(a)*o,vx:Math.cos(a)*o*1.5,vy:(1.0+up*3.4)*(.45+pw*.9),vz:Math.sin(a)*o*1.5,drag:.75,g:.28,wind,s0:s*.8,s1:s*(2.1+pw*.7),sp:.5,life,f0:rnd(11,16),f1:35,fp:.6,rot:R()*1.6,spin:R()*.12,c:[g0,g0*.985,g0*.965],heat:.6,ht:.7+pw*1.1,delay:.05+Math.random()*.16*(1+pw),gy,al:.95,out:.62,in:.12})}
    if(low&&pw>.25){
      // dust pushed out along the ground
      const m=n(5+pw*19);for(let i=0;i<m;i++){const a=(i+Math.random())/m*6.283,v=(3+pw*17)*rnd(.7,1.15),s=r*rnd(.55,.9);this.add({x:p.x+Math.cos(a)*r*.3,y:gy+s*.22,z:p.z+Math.sin(a)*r*.3,vx:Math.cos(a)*v,vy:rnd(.1,.7),vz:Math.sin(a)*v,drag:3.1,wind:wind*.5,s0:s*.7,s1:s*2.3,sp:.6,life:rnd(1.4,2.6)*(.6+pw),f0:rnd(14,22),f1:35,fp:.8,rot:R()*3,c:dirt,gy:gy-.05,al:.62,out:.75,hug:1})}
      // a spray of earth straight up
      for(let i=0,m=n(pw*9);i<m;i++){const a=Math.random()*6.283,s=r*rnd(.4,.7);this.add({x:p.x,y:gy+.2,z:p.z,vx:Math.cos(a)*rnd(.5,3)*pw,vy:rnd(5,11)*pw,vz:Math.sin(a)*rnd(.5,3)*pw,drag:1.7,g:-5,s0:s*.5,s1:s*1.9,life:rnd(.9,1.6),f0:rnd(16,24),f1:35,rot:R()*3,c:dirt.map(k=>k*.75),gy,al:.75,out:.7})}
      this.scorch(p,gy,r)}
    // sparks and burning bits that drag smoke behind them
    for(let i=0,m=n(16+pw*110);i<m;i++){const a=Math.random()*6.283,u=rnd(-.15,1),h=Math.sqrt(1-u*u),v=(5+pw*24)*rnd(.35,1.1);this.J.push({x:p.x,y,z:p.z,vx:Math.cos(a)*h*v,vy:u*v+1.5,vz:Math.sin(a)*h*v,a:0,life:rnd(.25,.9)*(.6+pw*.8),w:.018+pw*.02,d:1.5,hot:1})}
    if(pw>.5)for(let i=0,m=n(3+pw*8);i<m;i++){const a=Math.random()*6.283,v=rnd(6,15)*(.35+pw*.75);this.J.push({x:p.x,y,z:p.z,vx:Math.cos(a)*v*.75,vy:rnd(.6,1.1)*v*.8,vz:Math.sin(a)*v*.75,a:0,life:rnd(1.1,2.1),w:.05,d:.25,hot:1.4,tr:0,trS:r*.16,soot})}
    this.fl={x:p.x,y:y+r*.4,z:p.z,k:210*r*r+150,t:0,l:.12+pw*.75};this.ring={x:p.x,y,z:p.z,t:0,pw}}
  scorch(p,gy,r){const e=.5,m=new THREE.Mesh(this.sg,this.sm),nn=V(height(p.x-e,p.z)-height(p.x+e,p.z),2*e,height(p.x,p.z-e)-height(p.x,p.z+e)).normalize();if(gy>height(p.x,p.z)+.15)nn.set(0,1,0);m.position.set(p.x,gy,p.z).addScaledVector(nn,.035);m.quaternion.setFromUnitVectors(V(0,1,0),nn).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),Math.random()*6.283));m.scale.setScalar(r*1.7);this.scene.add(m);this.M.push(m);if(this.M.length>30)this.scene.remove(this.M.shift())}
  update(dt,cam,light,post){const P=this.P,c=cam.position,wx=.8,wz=.45;
    if(this.fl){const f=this.fl;f.t+=dt;if(f.t<f.l*3){light.position.set(f.x,f.y,f.z);light.distance=70;light.intensity=f.k*(f.t<.05?1:.42*Math.exp(-(f.t-.05)/f.l*1.6)*(.85+.3*Math.random()))}else{light.intensity=0;light.distance=40;this.fl=null}}
    if(post){const s=post.u.shk.value;s.w=0;if(this.ring){const r=this.ring;r.t+=dt;const T=.16+r.pw*.24,v=V(r.x,r.y,r.z),d=v.distanceTo(c);if(r.t>T||r.pw<.45)this.ring=null;else{const f=cam.getWorldDirection(V()).dot(v.clone().sub(c));if(f>1){const w=v.project(cam),R0=(2+r.pw*24)*Math.pow(r.t/T,.8);s.set(w.x*.5+.5,w.y*.5+.5,R0/d*cam.projectionMatrix.elements[5]*.5,.030*r.pw*(1-r.t/T)*clamp(22/d,0,1))}}}}
    for(let i=this.J.length-1;i>=0;i--){const j=this.J[i];j.a+=dt;if(j.a>j.life){this.J.splice(i,1);continue}const k=Math.exp(-j.d*dt);j.vx*=k;j.vz*=k;j.vy=j.vy*k-9.8*dt;j.x+=j.vx*dt;j.y+=j.vy*dt;j.z+=j.vz*dt;if(j.vy<0){const g=ground(j.x,j.z,j.y+.3)+.03;if(j.y<g){j.y=g;j.vy*=-.35;j.vx*=.6;j.vz*=.6}}if(j.tr!==undefined&&(j.tr-=dt)<0){j.tr=.035/this.q;const g=j.soot*1.5;this.add({trail:1,x:j.x,y:j.y,z:j.z,vx:j.vx*.08,vy:j.vy*.08+.2,vz:j.vz*.08,drag:1.5,g:.2,s0:j.trS,s1:j.trS*3.4,life:rnd(1,1.9),f0:14,f1:35,rot:R()*6,c:[g,g,g],heat:Math.max(0,.9-j.a),gy:-1e4,al:.6*(1-j.a/j.life*.6),out:.85})}}
    let n=0;for(let i=P.length-1;i>=0;i--){const q=P[i];if(q.delay>0){q.delay-=dt;continue}q.a+=dt;if(q.a>=q.life){P.splice(i,1);continue}const k=Math.exp(-q.drag*dt);q.vx*=k;q.vz*=k;q.vy=(q.vy+q.g*dt)*k;if(q.wind){const w=q.wind*(1-Math.exp(-q.a*.6));q.x+=wx*w*dt;q.z+=wz*w*dt}q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.rot+=(q.spin||0)*dt;if(q.hug)q.y=Math.max(q.y,height(q.x,q.z)+.15)}
    const L=[];for(const q of P)if(!(q.delay>0)){q.d=(q.x-c.x)**2+(q.y-c.y)**2+(q.z-c.z)**2-(q.kind===2?1e3:0);L.push(q)}L.sort((a,b)=>b.d-a.d);const{iP,iA,iC,iV}=this.a;
    for(const q of L){if(n>=this.max)break;const f=q.a/q.life,s=lerp(q.s0,q.s1,q.sp?Math.pow(f,q.sp):Math.sqrt(f)),o=q.kind===2?(1-f)*(1-f)*q.al:q.al*Math.min(1,q.in?q.a/q.in:1)*(1-clamp((f-(1-(q.out||.5)))/(q.out||.5),0,1)**1.4);iP.array.set([q.x,q.y,q.z,s],n*4);iA.array.set([lerp(q.f0,q.f1,Math.pow(f,q.fp)),q.rot,q.flip,o],n*4);iC.array.set([q.c[0],q.c[1],q.c[2],q.heat*Math.max(0,1-q.a/(q.ht||9))],n*4);iV.array.set([q.gy,0,0,q.kind],n*4);n++}
    for(const j of this.J){if(n>=this.max)break;const f=1-j.a/j.life,h=j.hot*f,t=.022;iP.array.set([j.x,j.y,j.z,j.w],n*4);iA.array.set([0,0,1,Math.min(1,f*2)],n*4);iC.array.set([14*h+2,6*h*h+.4,1.6*h*h*h,0],n*4);iV.array.set([j.vx*t,j.vy*t,j.vz*t,1],n*4);n++}
    this.geo.instanceCount=n;this.mesh.visible=n>0;if(n){for(const k in this.a){this.a[k].clearUpdateRanges();this.a[k].addUpdateRange(0,n*4);this.a[k].needsUpdate=true}const nt=U.night.value;this.u.sky.value.copy(U.fogCol.value).lerp(gray.setScalar(U.fogCol.value.g),.6).multiplyScalar(lerp(1.15,1.6,nt));this.u.fogD.value=this.scene.fog.density}}
}
/** what the blast wave does to the player, the bikes, the traffic and people walking by. Returns how hard it hit the player, 0..1 */
export function impact(g,p,pw,o={}){const P=g.pl,d=p.distanceTo(g.cam.position),pd=p.distanceTo(V(P.p.x,P.p.y+.8,P.p.z)),A=reach(pw),r=V(1,0,0).applyQuaternion(g.cam.quaternion),q=p.clone().sub(g.cam.position).normalize();sfx.bang(d,q.dot(r),o.echo||0,pw);
  const far=16+pw*pw*70;if(d<far)P.shake=Math.max(P.shake,Math.min(2,(1-d/far)*(.55+pw*1.5)));let f=clamp(1-pd/A,0,1);if(f>0&&castBoxes(p.x,p.y+.4,p.z,P.p.x,P.p.y+1,P.p.z,.02)<.98)f*=.25;if(P.room||CH.god||P.fly)f=0;
  if(o.sky)return 0;if(!o.friend)g.town.pol?.bang(p,pw,g);
  if(f>.08&&P.mode!=='sit'){g.post.u.hurt.value=Math.max(g.post.u.hurt.value,Math.min(1,.3+f*pw*1.4));if(pw>.5)sfx.ears(f*pw)}
  if(pw>.5&&(P.mode==='foot'||P.mode==='ride')){const k=V(P.p.x-p.x,0,P.p.z-p.z);if(k.lengthSq()<.01)k.set(1,0,0);k.normalize();const hard=f*(.35+pw);
    if(P.mode==='foot'&&hard>.12){k.multiplyScalar(2+hard*8);P.mode='fall';P.ft=0;P.fv=V(k.x,2.4+hard*5.2,k.z);P.p.y+=.6;o.say?.()}
    else if(P.mode==='ride'){if(hard>.34){const v=P.v;P.crash();P.fv.addScaledVector(k,3+hard*8);P.fv.y+=1+hard*4;v.yaw+=R();o.say?.()}else if(hard>.05){P.v.lv+=(R()>0?1:-1)*hard*9;P.v.w+=hard*2.5}}}
  if(pw>.5){for(const n of['beta','scooter']){const v=g.v[n];if(v===P.v||v.fallen)continue;const e=1-v.p.distanceTo(p)/A;if(e*(.35+pw)>.24){const a=Math.atan2(-(v.p.z-p.z),v.p.x-p.x);v.fallen=1;v.v=Math.cos(a-v.yaw)*(3+e*8)*pw;sfx.clunk(.5)}}
    let al=1e9;for(const c of[...g.town.cars,...(g.town.pol?.cars()||[]),g.ms.v?.mayor||g.ms.mayor]){if(!c||!c.root.visible)continue;const e=c.p.distanceTo(p),j=clamp(1-e/(A*1.5),0,1)*pw;if(j>.03){c.jolt=Math.max(c.jolt||0,j);c.jt=0;c.js=(c.p.x-p.x)*Math.sin(c.yaw)+(c.p.z-p.z)*Math.cos(c.yaw)>0?1:-1;c.halt=2.5+j*3;c.v*=.3}if(e<8+pw*26)al=Math.min(al,c.p.distanceTo(P.p))}
    for(const s of g.park?.S||[]){if(Math.abs(s.x-p.x)<40&&Math.hypot(s.x-p.x,s.z-p.z)<8+pw*30)al=Math.min(al,Math.hypot(s.x-P.p.x,s.z-P.p.z))}
    if(al<1e8&&!(g.alarmT>performance.now())){g.alarmT=performance.now()+6000;setTimeout(()=>sfx.caralarm(al),500)}}
  for(const n of g.town.folk)if(n.path){const e=Math.hypot(n.p.x-p.x,n.p.z-p.z);if(e<4+A*1.6&&pw>.5){n.flee=4+Math.random()*3;n.fx=p.x;n.fz=p.z}}
  if(forest(p.x,p.z)>.3&&pw>.3)for(let i=0;i<50*pw;i++)g.fx.emit('conf',V(p.x+R()*A,p.y+3+Math.random()*4,p.z+R()*A),null,1.2,[[.10,.24,.05],[.16,.30,.07],[.22,.26,.06]][i%3]);
  return f}
