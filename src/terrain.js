// GPU displaced, chunked terrain with a layered photo-textured splat shader.
import * as THREE from 'three';
import {W,Q,img,progress,clamp,height} from './core.js';
import {fogUniforms} from './env.js';
export const TU={};
async function layers(names,srgb){progress.add(names.length);const B=await Promise.all(names.map(n=>img(`tex/${n}.webp`)));const S=Q.level?1024:512,d=new Uint8Array(S*S*4*names.length),c=new OffscreenCanvas(S,S),x=c.getContext('2d',{willReadFrequently:true});B.forEach((b,i)=>{x.drawImage(b,0,0,S,S);d.set(x.getImageData(0,0,S,S).data,i*S*S*4)});const t=new THREE.DataArrayTexture(d,S,S,names.length);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=[2,4,8,16][Q.level];t.needsUpdate=true;return t}
const dt=(b,w,h)=>{const t=w?new THREE.DataTexture(new Uint8Array(b.buffer),w,h):new THREE.Texture(b);t.magFilter=THREE.LinearFilter;t.flipY=false;t.colorSpace=THREE.NoColorSpace;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t};
export async function makeTerrain(scene){
  const [alb,nrm,noise]=await Promise.all([layers(['g0','g1','g2','g3','g4','g5'],true),layers(['g0n','g1n','g2n','g3n','g4n','g5n'],false),img('tex/noise.webp')]);
  const n=W.nx,nz_=W.nz,ht=new THREE.DataTexture(W.h,n,nz_,THREE.RedFormat,THREE.FloatType);ht.minFilter=ht.magFilter=THREE.NearestFilter;ht.needsUpdate=true;
  // normals precomputed at 2 m so lighting is stable across LODs
  const nd=new Uint8Array(n*nz_*4);for(let j=0;j<nz_;j++)for(let i=0;i<n;i++){const a=W.h[j*n+Math.max(0,i-1)],b=W.h[j*n+Math.min(n-1,i+1)],c=W.h[Math.max(0,j-1)*n+i],d=W.h[Math.min(nz_-1,j+1)*n+i];let x=(a-b)/4,z=(c-d)/4,l=1/Math.hypot(x,1,z),k=(j*n+i)*4;nd[k]=(x*l*.5+.5)*255;nd[k+1]=l*255;nd[k+2]=(z*l*.5+.5)*255;nd[k+3]=255}
  const nt=new THREE.DataTexture(nd,n,nz_);nt.minFilter=nt.magFilter=THREE.LinearFilter;nt.needsUpdate=true;nt.onUpdate=()=>{nt.image={data:null,width:n,height:nz_}};const nz=dt(noise);nz.wrapS=nz.wrapT=THREE.RepeatWrapping;nz.generateMipmaps=true;nz.minFilter=THREE.LinearMipmapLinearFilter;
  Object.assign(TU,{tH:{value:ht},tN:{value:nt},tSdf:{value:dt(W.sdf,W.mw,W.mh)},tMask:{value:dt(W.mask,W.mw,W.mh)},tMask2:{value:dt(W.mask2,W.mw,W.mh)},tAlb:{value:alb},tNrm:{value:nrm},tNoise:{value:nz},uSize:{value:new THREE.Vector2(W.sx,W.sz)},uOrg:{value:new THREE.Vector2(W.x0,W.z0)},uStep:{value:W.step}});
  const mat=new THREE.MeshStandardMaterial({roughness:.95,metalness:0});mat.onBeforeCompile=s=>{Object.assign(s.uniforms,TU);fogUniforms(s);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 aOff;uniform sampler2D tH;uniform vec2 uOrg;uniform float uStep;varying vec2 vW;varying float vY;
float hh(ivec2 p){return texelFetch(tH,clamp(p,ivec2(0),ivec2(${n-1},${nz_-1})),0).r;}`).replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>',`vec2 w=position.xz*aOff.z+aOff.xy;ivec2 ip=ivec2(floor((w-uOrg)/uStep+.5));
vec3 transformed=vec3(w.x,hh(ip)-position.y*aOff.z*.35,w.y);vW=w;vY=transformed.y;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;uniform sampler2D tN,tSdf,tMask,tMask2,tNoise;uniform sampler2DArray tAlb,tNrm;uniform vec2 uOrg,uSize;varying vec2 vW;varying float vY;vec3 gN;float gR;float gAO;
vec3 blendN(vec3 n,vec3 t){return normalize(vec3(n.x+t.x,n.y,n.z+t.y));}`).replace('#include <map_fragment>',`
vec2 uvw=(vW-uOrg)/uSize;vec3 bn=normalize(texture2D(tN,((vW-uOrg)/${W.step.toFixed(1)}+.5)/vec2(${n}.,${nz_}.)).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.));
vec3 sd=(texture2D(tSdf,uvw).rgb*255.-128.)/14.;vec3 mk=texture2D(tMask,uvw).rgb;vec3 m2=texture2D(tMask2,uvw).rgb;float wd=(m2.r*255.-128.)/14.;
vec3 nA=texture2D(tNoise,vW*.0043).rgb,nB=texture2D(tNoise,vW*.031).rgb,nC=texture2D(tNoise,vW*.23).rgb;
float dist=length(vFogW-cameraPosition);float far=smoothstep(40.,220.,dist);
vec2 u1=vW*.31,u2=mat2(.8,.6,-.6,.8)*vW*.071;
#define LAY(L,s) mix(texture(tAlb,vec3(u1*s,L)).rgb,texture(tAlb,vec3(u2*s,L)).rgb,.35+.5*far)
vec3 lawn=LAY(0.,1.),mead=LAY(1.,.8);
float dry=smoothstep(.35,.75,nA.r*.6+nB.g*.4);vec3 G=mix(lawn*vec3(.80,.80,.66),mead*vec3(.80,.74,.56),clamp(.35+.6*dry-m2.g*.45,0.,1.));
G*=mix(.80,1.16,nA.g)*mix(.9,1.1,nB.r);G=mix(G,G*vec3(1.22,1.05,.62),smoothstep(.55,.8,nA.b)*.55*(1.-m2.g));G=mix(G,G*vec3(1.10,.98,.62)*1.06,mk.b*.8);
vec3 F=LAY(2.,1.);F=mix(F,lawn*.62,smoothstep(.5,.72,nB.b)*.55);
float fe=smoothstep(.25,.62,mk.r+(nC.r-.5)*.35+(nB.r-.5)*.25);
vec3 C=mix(G,F*mix(.62,.9,nB.g),fe);gR=mix(.93,.97,fe);gAO=mix(1.,.62,fe*smoothstep(60.,160.,dist));
vec3 tn=mix(texture(tNrm,vec3(u1,1.)).xyz,texture(tNrm,vec3(u1,2.)).xyz,fe)*2.-1.;
float slope=1.-bn.y;float rk=smoothstep(.42,.62,max(mk.g*1.0,smoothstep(.30,.42,slope))+(nC.g-.5)*.5+(nB.r-.5)*.4);
vec3 rnW=vec3(0.);if(rk>.01){vec3 p=vec3(vW.x,vY,vW.y);vec3 an=pow(abs(bn),vec3(5.));an/=an.x+an.y+an.z;float s=.115;
 vec3 rx=texture(tAlb,vec3(p.zy*s,3.)).rgb,ry=texture(tAlb,vec3(p.xz*s,3.)).rgb,rz=texture(tAlb,vec3(p.xy*s,3.)).rgb;vec3 R=rx*an.x+ry*an.y+rz*an.z;vec3 R2=texture(tAlb,vec3((p.xy*an.z+p.zy*an.x+p.xz*an.y)*.023,3.)).rgb;R=R*(.45+R2*1.25);
 float st=texture2D(tNoise,vec2(p.x+p.z,p.y*.12)*.05).r;R*=mix(vec3(.62,.60,.58),vec3(1.10,1.07,1.0),smoothstep(.25,.65,st));R=mix(R,vec3(.20,.24,.10)*(.6+nC.g),smoothstep(.62,.88,bn.y+(nB.g-.5)*.5)*.75);
 vec3 a=texture(tNrm,vec3(p.zy*s,3.)).xyz*2.-1.,b=texture(tNrm,vec3(p.xz*s,3.)).xyz*2.-1.,c=texture(tNrm,vec3(p.xy*s,3.)).xyz*2.-1.;rnW=vec3(b.x*an.y+c.x*an.z,a.y*an.x+c.y*an.z,a.x*an.x+b.y*an.y)*1.35;C=mix(C,R*1.18,rk);gR=mix(gR,.86,rk);tn*=1.-rk;}
// dirt: tracks (two ruts, grass crown), paths, road verge, stream bed
float jt=(nC.r-.5)*.8+(nB.g-.5)*.5;float half_=1.35;float tc=sd.y+half_;float rut=smoothstep(.62,.18,abs(tc-.78)+jt*.35);float trk=smoothstep(.35,-.25,sd.y+jt*.7);float dir=max(trk*max(rut,.28+.3*nB.b),smoothstep(.25,-.2,sd.z+jt*.6)*.85);
float verge=smoothstep(.95,.05,sd.x+jt*.7)*.85;float bed=smoothstep(1.1,-.3,wd+jt);float di=max(max(dir,verge),bed);
if(di>.01){vec3 D=LAY(4.,1.3)*mix(vec3(.80,.70,.58),vec3(1.0,.95,.86),nB.r);D=mix(D,D*.52,bed);C=mix(C,D,di);tn=mix(tn,(texture(tNrm,vec3(u1*1.3,4.)).xyz*2.-1.)*1.1,di);gR=mix(gR,.9-.5*bed,di);}
// town pavements
float pvm=step(vW.x,${W.tx.toFixed(1)})*max(smoothstep(.12,-.12,sd.z+jt*.12)*(1.-smoothstep(.2,.5,mk.r)),smoothstep(2.45,2.35,sd.x)*smoothstep(.45,.55,m2.g));if(pvm>.01){vec2 sl=abs(fract(vW*.8)-.5);float jn=mix(1.-.28*smoothstep(.485,.497,max(sl.x,sl.y)),1.,far);vec3 P=(texture(tAlb,vec3(u1*1.6,5.)).rgb*.7+.075)*vec3(1.55,1.50,1.42)*mix(.85,1.08,nB.r)*jn;C=mix(C,P,pvm);tn=mix(tn,vec3(0.,0.,1.),pvm*.7);gR=mix(gR,.9,pvm);}
// asphalt: soft broken edge, worn wheel paths, patches
float rd=smoothstep(.10,-.06,sd.x+(nC.b-.5)*.32);if(rd>.0){vec3 A=mix(texture(tAlb,vec3(u1*1.6,5.)).rgb,texture(tAlb,vec3(u2*1.3,5.)).rgb,.4)*mix(.82,1.22,nA.r)*vec3(1.02,1.,.97);float ec=-sd.x;A*=1.+.10*smoothstep(.5,.0,abs(ec-1.1))-.0;A=mix(A*vec3(.86,.80,.70),A,smoothstep(.0,.55,ec+jt*.2));C=mix(C,A*1.12,rd);tn=mix(tn,(texture(tNrm,vec3(u1*1.6,5.)).xyz*2.-1.)*.8,rd);gR=mix(gR,.88-.10*nB.b,rd);rnW*=1.-rd;}
C*=mix(1.,.80,smoothstep(.6,.3,nC.b)*.35);gN=normalize(blendN(bn,vec3(tn.x,-tn.y,0.)*mix(.85,.25,far))+rnW*rk*mix(1.,.6,far));
diffuseColor.rgb=C;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz);vec3 nonPerturbedNormal=normalize((viewMatrix*vec4(bn,0.)).xyz);').replace('#include <normal_fragment_maps>','').replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*.5;')};
  // LOD grids: position.xz in cells, y = skirt depth flag
  const K=48,mk=k=>{const p=[],ix=[],c=k+3,id=(i,j)=>j*c+i;for(let j=-1;j<=k+1;j++)for(let i=-1;i<=k+1;i++){const e=i<0||j<0||i>k||j>k;p.push(clamp(i,0,k),e?1:0,clamp(j,0,k))}for(let j=0;j<c-1;j++)for(let i=0;i<c-1;i++){const a=id(i,j),b=id(i+1,j),d=id(i,j+1),e=id(i+1,j+1);ix.push(a,d,b,b,d,e)}const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g};
  const ch=96,ncx=W.sx/ch,ncz=W.sz/ch,meshes=[0,1,2,3].map(l=>{const g=mk(K>>l),a=new THREE.InstancedBufferAttribute(new Float32Array(ncx*ncz*3),3);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aOff',a);g.instanceCount=0;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.receiveShadow=true;m.castShadow=false;scene.add(m);return m});
  const bb=[];for(let j=0;j<ncz;j++)for(let i=0;i<ncx;i++){let lo=1e9,hi=-1e9;for(let y=0;y<=K;y+=2)for(let x=0;x<=K;x+=2){const h=W.h[(j*K+y)*n+i*K+x];lo=Math.min(lo,h);hi=Math.max(hi,h)}const x=i*ch+W.x0,z=j*ch+W.z0;bb.push({x,z,box:new THREE.Box3(new THREE.Vector3(x,lo-4,z),new THREE.Vector3(x+ch,hi+4,z+ch))})}
  const D=[[110,220,500],[150,330,800],[200,450,1100],[300,700,1600]][Q.level];
  // distant mountains from real terrain tiles
  const R=14000,k=161,g=new THREE.PlaneGeometry(2*R,2*R,k-1,k-1).rotateX(-Math.PI/2),pa=g.attributes.position;for(let i=0;i<k*k;i++){const x=pa.getX(i),z=pa.getZ(i);let y=W.far[i]/10;if(Math.abs(x)<W.sx/2+90&&Math.abs(z)<W.sz/2+90)y-=60;pa.setY(i,y)}const id=g.index.array,o=[];for(let i=0;i<id.length;i+=3){let q=0;for(let t=0;t<3;t++)if(Math.abs(pa.getX(id[i+t]))<W.sx/2-30&&Math.abs(pa.getZ(id[i+t]))<W.sz/2-30)q++;if(q<3)o.push(id[i],id[i+1],id[i+2])}g.setIndex(o);g.computeVertexNormals();
  const fm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});fm.onBeforeCompile=s=>{fogUniforms(s);s.uniforms.tNoise=TU.tNoise;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tNoise;').replace('#include <map_fragment>','vec3 nn=texture2D(tNoise,vFogW.xz*.00022).rgb,n2=texture2D(tNoise,vFogW.xz*.004).rgb;float f=smoothstep(.40,.52,nn.r+(vFogW.y-120.)*.0011);diffuseColor.rgb=mix(vec3(.16,.21,.07),vec3(.030,.055,.018),f)*(.65+.7*n2.g);')};const fo=new THREE.Mesh(g,fm);fo.position.set(W.cx,0,W.cz);scene.add(fo);
  // coarse copy of the hills that only throws shadows, so ridges and the gorge walls shade the valley
  if(Q.level>0){const sm=new THREE.MeshStandardMaterial({colorWrite:false,depthWrite:false,shadowSide:2}),st=4,Nx=(n-1)/st,Nz=(nz_-1)/st,ck=64;for(let cj=0;cj<Nz;cj+=ck)for(let ci=0;ci<Nx;ci+=ck){const p=[],ix=[],nx=Math.min(ck,Nx-ci),nz=Math.min(ck,Nz-cj);for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const a=(ci+i)*st,b=(cj+j)*st;let lo=1e9;for(let v=-st;v<=st;v+=2)for(let u=-st;u<=st;u+=2)lo=Math.min(lo,W.h[clamp(b+v,0,nz_-1)*n+clamp(a+u,0,n-1)]);p.push(a*W.step+W.x0,lo-.5,b*W.step+W.z0);if(i&&j){const k=j*(nx+1)+i;ix.push(k-nx-2,k-1,k-nx-1,k-nx-1,k-1,k)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_,i)=>i%3===1?1:0),3));g.setIndex(ix);g.computeBoundingSphere();const m=new THREE.Mesh(g,sm);m.castShadow=true;m.renderOrder=20;scene.add(m)}}
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4();
  return{mat,update(cam){pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm);const c=[0,0,0,0],p=cam.position;for(const b of bb){if(!fr.intersectsBox(b.box))continue;const d=b.box.distanceToPoint(p),l=d<D[0]?0:d<D[1]?1:d<D[2]?2:3,a=meshes[l].geometry.attributes.aOff;a.setXYZ(c[l]++,b.x,b.z,W.step*(1<<l))}meshes.forEach((m,l)=>{m.geometry.instanceCount=c[l];m.visible=c[l]>0;m.geometry.attributes.aOff.needsUpdate=true})}}}
