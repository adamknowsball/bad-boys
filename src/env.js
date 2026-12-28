// Sky, sun, clouds, image based light, fog.
import * as THREE from 'three';
import {Q,clamp,lerp,sstep} from './core.js';
export const sunDir=new THREE.Vector3(.5,.6,.3),U={sunDir:{value:sunDir},sunCol:{value:new THREE.Color()},fogCol:{value:new THREE.Color()},time:{value:0},wind:{value:1},night:{value:0},camPos:{value:new THREE.Vector3()},indoor:{value:new THREE.Color(.1,.1,.1)}};
// one fog for every material: height falloff + sun in-scatter
THREE.ShaderChunk.fog_pars_vertex=`#ifdef USE_FOG
varying vec3 vFogW;
#endif`;
THREE.ShaderChunk.fog_vertex=`#ifdef USE_FOG
{ vec4 fw=vec4(transformed,1.);
#ifdef USE_BATCHING
fw=batchingMatrix*fw;
#endif
#ifdef USE_INSTANCING
fw=instanceMatrix*fw;
#endif
vFogW=(modelMatrix*fw).xyz; }
#endif`;
THREE.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG
uniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;uniform vec3 uFogSun;uniform vec3 uFogDir;
#endif`;
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{ vec3 r=vFogW-cameraPosition;float d=length(r);vec3 rd=r/max(d,1e-3);float b=.0045;float k=rd.y*b;
float od=fogDensity*exp(-max(cameraPosition.y-60.,0.)*b)*(abs(k)<1e-5?d:(1.-exp(-clamp(k*d,-20.,20.)))/k);
float f=1.-exp(-od);float s=pow(max(dot(rd,uFogDir),0.),6.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+uFogSun*s,clamp(f,0.,1.)); }
#endif`;
const fogSun={value:new THREE.Color()};
THREE.UniformsLib.fog.uFogSun=fogSun;THREE.UniformsLib.fog.uFogDir=U.sunDir;
export function fogUniforms(sh){sh.uniforms.uFogSun=fogSun;sh.uniforms.uFogDir=U.sunDir}
const skyFrag=`
uniform vec3 uSun;uniform float uTime,uNight,uCloud;uniform vec3 uZen,uHor,uSunC,uGlow;varying vec3 vD;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float mu=dot(d,uSun);
vec3 c=mix(uHor,uZen,1.-exp(-y*3.6));c+=uGlow*(pow(max(mu,0.),5.)*.35*exp(-y*3.)+pow(max(mu,0.),48.)*.35+pow(max(mu,0.),600.)*1.6);
float disk=smoothstep(.99990,.99996,mu);
#ifndef ENVPASS
c+=uSunC*disk*60.*step(0.,d.y);
#endif
if(uNight>.01&&d.y>0.){vec2 g=vec2(atan(d.z,d.x)*90.,asin(d.y)*90.);vec2 i=floor(g);float s=h(i);float st=smoothstep(.985,1.,s)*smoothstep(.45,.0,length(fract(g)-.5-.3*(vec2(h(i+7.),h(i+3.))-.5)));c+=st*uNight*vec3(.8,.9,1.)*(.6+.4*sin(uTime*3.+s*900.))*smoothstep(0.,.25,d.y);}
if(d.y>.015){vec2 p=d.xz/(d.y+.12)*1.15+uTime*.0035;float w=fbm(p*.9+2.);float q=fbm(p*1.9+w*1.4);float cov=smoothstep(uCloud,uCloud+.30,q);
 float q2=fbm(p*1.9+w*1.4+uSun.xz*.16);float lit=clamp(.62+(q-q2)*3.2,.12,1.25);
 vec3 cl=mix(uZen*.75+uHor*.35,uSunC*.95+uHor*.35,lit);cl+=uGlow*pow(max(mu,0.),10.)*1.1*(1.-cov*.6);c=mix(c,cl,cov*smoothstep(.015,.16,d.y)*.94);}
if(d.y<0.)c=mix(c,uHor*.55,clamp(-d.y*6.,0.,1.));
#ifdef ENVPASS
c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.42)*vec3(1.05,1.,.93);
#endif
gl_FragColor=vec4(c,1.);
#ifndef ENVPASS
#include <tonemapping_fragment>
#include <colorspace_fragment>
#endif
}`;
export class Env{
  constructor(R,scene){this.R=R;this.scene=scene;const un=this.u={uSun:{value:sunDir},uTime:U.time,uNight:U.night,uCloud:{value:.52},uZen:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uSunC:{value:new THREE.Color()},uGlow:{value:new THREE.Color()}};
    const mk=e=>new THREE.ShaderMaterial({uniforms:un,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:skyFrag,side:THREE.BackSide,depthWrite:false,defines:e?{ENVPASS:1}:{},fog:false});
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),mk(false));this.sky.frustumCulled=false;this.sky.renderOrder=-10;scene.add(this.sky);
    this.es=new THREE.Scene();const m=new THREE.Mesh(new THREE.SphereGeometry(5,32,24),mk(true));m.material.vertexShader='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';this.es.add(m);
    this.gnd=new THREE.Mesh(new THREE.CircleGeometry(4.9,32).rotateX(-Math.PI/2).translate(0,-.6,0),new THREE.MeshBasicMaterial({color:0x445522,side:2,fog:false}));this.es.add(this.gnd);
    this.pm=new THREE.PMREMGenerator(R);this.sun=new THREE.DirectionalLight(0xffffff,3);this.sun.castShadow=true;const s=this.sun.shadow;s.mapSize.set(...[[1024,1024],[2048,2048],[4096,4096],[4096,4096]][Q.level]);this.ext=[45,60,75,90][Q.level];Object.assign(s.camera,{left:-this.ext,right:this.ext,top:this.ext,bottom:-this.ext,near:1,far:520});s.bias=-.00018;s.normalBias=.045;s.radius=2.2;
    scene.add(this.sun,this.sun.target);this.hemi=new THREE.HemisphereLight(0xffffff,0x3b4425,.0);scene.add(this.hemi);scene.fog=new THREE.FogExp2(0xffffff,.0002);this.last=-99}
  /** hour 0..24 -> sun position for ~49N in late May */
  set(hour,force){const dec=.37,lat=.858,ha=(hour-13)/12*Math.PI,sy=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha),e=Math.cos(dec)*Math.sin(ha),nn=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(ha);
    this.alt=sy;const day=sstep(-.10,.16,sy),gold=sstep(-.12,.05,sy)*(1-sstep(.10,.42,sy)),nt=1-sstep(-.16,.02,sy);U.night.value=nt;this.day=day;U.indoor.value.setRGB(lerp(.03,.13,day),lerp(.026,.122,day),lerp(.023,.11,day));
    if(sy>-.05)sunDir.set(-e,Math.max(sy,.045),-nn).normalize();else sunDir.set(.45,.62,-.5).normalize(); // moon
    const C=(o,a,b,g,n)=>{o.setRGB(...[0,1,2].map(i=>lerp(lerp(n[i],a[i],day),b[i],gold)))};
    C(this.u.uZen.value,[.085,.215,.52],[.10,.17,.36],0,[.0025,.0045,.012]);C(this.u.uHor.value,[.50,.64,.80],[.88,.52,.30],0,[.010,.015,.030]);C(this.u.uSunC.value,[1.55,1.48,1.36],[1.75,.95,.48],0,[.03,.04,.065]);C(this.u.uGlow.value,[.50,.45,.36],[1.35,.62,.22],0,[.012,.016,.026]);
    const I=sy>-.05?lerp(1.2,4.6,sstep(0,.45,sy))*sstep(-.05,.06,sy):.55;this.sun.intensity=I;this.sun.color.setRGB(...(sy>-.05?[1,lerp(.60,.955,sstep(0,.5,sy)),lerp(.30,.875,sstep(0,.55,sy))]:[.55,.68,1]));U.sunCol.value.copy(this.sun.color).multiplyScalar(I);
    this.scene.fog.color.copy(this.u.uHor.value).multiplyScalar(.86).lerp(this.u.uZen.value,.22);this.scene.fog.density=lerp(.00030,.00019,day)+gold*.00016;fogSun.value.copy(this.u.uGlow.value).multiplyScalar(.55);U.fogCol.value.copy(this.scene.fog.color);
    if(force||Math.abs(hour-this.last)>.12){this.last=hour;this.gnd.material.color.setRGB(.10,.13,.055).multiplyScalar(lerp(.02,1.25,day));const t=this.pm.fromScene(this.es,.02,.1,20);if(this.rt)this.rt.dispose();this.rt=t;this.scene.environment=t.texture}
    this.scene.environmentIntensity=lerp(3.6,1.12,day)}
  follow(p,dir){const s=this.sun,e=this.ext,ts=2*e/s.shadow.mapSize.x,cx=p.x+dir.x*e*.55,cz=p.z+dir.z*e*.55;const l=s.shadow.camera;s.position.set(cx,p.y,cz).addScaledVector(sunDir,260);s.target.position.set(cx,p.y,cz);
    s.updateMatrixWorld();s.target.updateMatrixWorld();const m=new THREE.Matrix4().lookAt(s.position,s.target.position,new THREE.Vector3(0,1,0)),q=new THREE.Vector3(cx,p.y,cz).applyMatrix4(m.clone().invert()),d=new THREE.Vector3(Math.round(q.x/ts)*ts-q.x,Math.round(q.y/ts)*ts-q.y,0).applyMatrix4(m.setPosition(0,0,0));s.position.add(d);s.target.position.add(d)}
}
