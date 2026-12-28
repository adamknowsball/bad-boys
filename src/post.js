import * as THREE from 'three';import {Q} from './core.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
const Final={uniforms:{tDiffuse:{value:null},exposure:{value:1.22},t:{value:0},speed:{value:0},hurt:{value:0},fade:{value:0},px:{value:new THREE.Vector2()}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
uniform sampler2D tDiffuse;uniform float exposure,t,speed,hurt,fade;uniform vec2 px;varying vec2 vUv;
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
void main(){vec2 d=vUv-.5;vec3 c=texture2D(tDiffuse,vUv).rgb;
if(speed>.02){float s=speed*.035*dot(d,d)*2.;for(int i=1;i<6;i++)c+=texture2D(tDiffuse,vUv-d*s*float(i)/5.).rgb;c/=6.;}
else{vec3 n=texture2D(tDiffuse,vUv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,px.y)).rgb;c=max(c+(c-n*.25)*.22,c*.7);}
c*=exposure;c=aces(c*1.12);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.04);c=mix(c,c*vec3(1.03,1.,.94),smoothstep(.3,1.,l));c=mix(c,c*vec3(.98,1.,1.02),smoothstep(.35,0.,l));
c*=1.-dot(d,d)*.42;c=mix(c,vec3(.5,.02,.01)*(l+.2),hurt*dot(d,d)*2.2);c*=1.-fade;
c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));float g=fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(c+g*.016,1.);}`};
export function makePost(R,S,cam){const sz=R.getDrawingBufferSize(new THREE.Vector2()),rt=new THREE.WebGLRenderTarget(sz.x,sz.y,{type:THREE.HalfFloatType,samples:[0,2,4,4][Q.level]}),C=new EffectComposer(R,rt);C.addPass(new RenderPass(S,cam));
  if(Q.level>=1)C.addPass(new UnrealBloomPass(new THREE.Vector2(sz.x/2,sz.y/2),.16,.7,1.15));const f=new ShaderPass(Final);f.uniforms.px.value.set(1/sz.x,1/sz.y);C.addPass(f);return{C,u:f.uniforms,size(w,h){C.setPixelRatio(R.getPixelRatio());C.setSize(w,h);const s=R.getDrawingBufferSize(sz);f.uniforms.px.value.set(1/s.x,1/s.y)},render(dt){C.render(dt)}}}
