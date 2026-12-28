// Respray: turns the factory colour of a bike into another one and leaves black, metal and white parts alone.
import * as THREE from 'three';
export const PAINTS=[['Factory colours',null],['Racing red','#c8101c'],['Lime green','#4fbf12'],['Sky blue','#1a86e0'],['Sun yellow','#f2b705'],['Hot pink','#e8268c'],['Purple','#6a25c9'],['Turquoise','#0fb5a5'],['Matt black','#17181b'],['White','#d9dbdd']];
const SURF=/^(blue|redframe|livery|liveryL|fplate|guard|seat|orange|deckL|deckR|stemlab|arm)$/;
export const paintable=n=>SURF.test(n);
export function sprayed(mat){const m=mat.clone(),u={uPaint:{value:new THREE.Color()},uOn:{value:0}};m.userData.paint=u;m.customProgramCacheKey=()=>'paint';m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uPaint;uniform float uOn;').replace('#include <color_fragment>',`#include <color_fragment>
{vec3 c=diffuseColor.rgb;float a=max(c.r,max(c.g,c.b)),b=min(c.r,min(c.g,c.b)),t=smoothstep(.45,.75,(a-b)/(a+.002))*smoothstep(.015,.06,a);diffuseColor.rgb=mix(c,uPaint*mix(.55,1.1,clamp(a*1.3,0.,1.))+b*.6,t*uOn);}`)};return m}
export function setPaint(mat,i){const u=mat.userData.paint,c=PAINTS[i]?.[1];u.uOn.value=c?1:0;if(c)u.uPaint.value.set(c)}
/** i: number of the paint in PAINTS */
export function paint(v,i=0){if(v.pnt===i||!i&&!v.pm)return;v.pnt=i;if(!v.pm){v.pm=[];const M=new Map();v.model.traverse(o=>{if(!o.isMesh||!SURF.test(o.material.name))return;const n=o.material;if(!M.has(n)){M.set(n,sprayed(n));v.pm.push(M.get(n))}o.material=M.get(n)})}for(const m of v.pm)setPaint(m,i)}
