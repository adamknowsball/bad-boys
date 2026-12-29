// BUM BIKE, a made-up motorbike and scooter shop in town: walk in, look around, buy at the counter.
// Built in the pad's local frame: u = along, v = depth, the front faces the street at -v.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {W,cull,rng} from './core.js';
import {Geo,C,board} from './geo.js';
import {S,wall,wn,room,floorArea,plate,table} from './sites.js';
import {remoteVehicle} from './vehicle.js';
import {helmet,Person} from './people.js';
import {paintable,sprayed,setPaint} from './paint.js';
const DK=C('#1d1e21'),OR=C('#ff7a1c'),ST=[.62,.63,.65],H=3.7;
/** many standing bikes as one mesh per material. list: [kind, paint, matrix] */
function display(par,list){const by=new Map();for(const[kind,pt,mx]of list){const v=remoteVehicle(kind).still();v.root.updateWorldMatrix(true,true);v.root.traverse(o=>{if(!o.isMesh||!o.visible)return;const m=o.material,k=m.name+kind+(paintable(m.name)?pt:'');let e=by.get(k);if(!e){let q=m;if(pt&&paintable(m.name)){q=sprayed(m);setPaint(q,pt)}by.set(k,e={m:q,L:[]})}
      let g=o.geometry.clone();for(const a in g.attributes)if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));if(g.index)g=g.toNonIndexed();for(const a in g.attributes){const t=g.attributes[a];if(!(t.array instanceof Float32Array)||t.isInterleavedBufferAttribute){const f=new Float32Array(t.count*t.itemSize);for(let i=0;i<t.count;i++)for(let j=0;j<t.itemSize;j++)f[i*t.itemSize+j]=t.getComponent(i,j);g.setAttribute(a,new THREE.BufferAttribute(f,t.itemSize))}}
      e.L.push(g.applyMatrix4(o.matrixWorld).applyMatrix4(mx))})}
  for(const{m,L}of by.values()){const o=new THREE.Mesh(mergeGeometries(L),m);o.receiveShadow=true;par.add(o)}}
export function makeBikeShop(scene){const p=W.pads.find(q=>q.name==='shop'),[X,Z,,,A]=p.r,g=new Geo(X,Z,p.y+.07,A),far=new THREE.Group(),near=new THREE.Group();scene.add(far,near);cull(far,X,Z,1500);cull(near,X,Z,75);
  const out=['plaster',C('#3b3e43'),3],inn=['plasterI',C('#e4e2dc')],T=.3,big=(at,w)=>wn(at,w,{y0:.4,y1:3.05,fr:DK});
  g.box('concrete',0,-2.5,0,19.3,2.51,13.3,[.5,.5,.49],2,'u');floorArea(g,-9.5,-6.5,9.5,6.5,.02);
  wall(g,9.5,-6.5,-9.5,-6.5,0,H,T,[big(4,5.6),{at:9.5,w:2.4,y0:0,y1:2.6,fr:OR},big(15,5.6)],out,inn,{curt:false});wall(g,-9.5,6.5,9.5,6.5,0,H,T,[wn(15.5,1.6,{y0:1.6,y1:2.6})],out,inn,{curt:false});wall(g,9.5,6.5,9.5,-6.5,0,H,T,[],out,inn);wall(g,-9.5,-6.5,-9.5,6.5,0,H,T,[],out,inn);
  room(g,'bikeshop',-9.5,-6.5,9.5,6.5,H,'concreteI',[.70,.70,.69],2.2,[1,.95,.88],1.9);
  // flat roof with a parapet, orange band and the name over the door
  g.box('concrete',0,H+.04,0,19.5,.22,13.5,[.5,.5,.5],2,'u');for(const[u,v,w,d]of[[0,-6.6,19.7,.28],[0,6.6,19.7,.28],[-9.7,0,.28,13.4],[9.7,0,.28,13.4]])g.box('plaster',u,H-.02,v,w,1.05,d,out[1],3);g.box('flat',0,H-.16,-6.79,19.8,.14,.12,OR);
  const sign=board(8.4,.95,(x,w,h)=>{x.fillStyle='#17181b';x.fillRect(0,0,w,h);x.textBaseline='middle';x.fillStyle='#fff';x.font=`900 ${h*.86}px "Barlow Condensed",Arial`;x.fillText('BUM',w*.03,h*.54);const a=x.measureText('BUM ').width;x.fillStyle='#ff7a1c';x.fillText('BIKE',w*.03+a,h*.54);x.fillStyle='#e8e6e0';x.font=`700 ${h*.27}px "Barlow Condensed",Arial`;x.textAlign='right';x.fillText('MOTORKY · KOLOBEŽKY · SERVIS',w*.97,h*.55)},{res:140,emissive:.55});plate(far,g,sign,0,H+.44,-6.76,Math.PI);
  // two low stages with the bikes for sale
  for(const s of[-1,1]){g.box('woodI',s*6,0,-3.9,5.6,.12,3.0,[.42,.36,.30],1.6);g.box('flatI',s*6,.12,-5.42,5.6,.012,.05,OR);g.solid(s*6,-3.9,5.4,2.6,-.2,1.05,'low')}
  g.box('woodI',-8.2,0,2.2,2.2,.12,5.0,[.42,.36,.30],1.6);g.solid(-8.2,2.2,2,4.8,-.2,1.05,'low');
  // counter, till and the workshop corner behind it
  g.box('woodI',3.6,0,2.6,4.4,1.02,.7,[.33,.27,.22],1.5);g.box('flatI',3.6,1.02,2.6,4.6,.05,.86,DK);g.box('flatI',3.6,.2,2.24,4.2,.05,.02,OR);g.solid(3.6,2.6,4.5,.8,-.2,1.1,'low');g.round('flatI',4.9,1.07,2.7,.38,.05,.3,.02,DK);g.round('flatI',4.9,1.12,2.62,.42,.30,.035,.012,DK);
  table(g,7.6,5.5,3.2,.75,.9,[.50,.38,.27],DK);g.solid(7.6,5.5,3.2,.75,-.2,.95,'low');g.box('planksI',3.2,1.25,6.31,3.6,1.5,.04,[.48,.40,.32],1);const r=rng(12);for(let i=0;i<15;i++)g.box('metalI',1.65+i*.22,1.55+.55*(i%2),6.27,.03,.22+r()*.2,.03,ST);g.round('metalI',8.7,0,3.9,.75,1.0,.45,.03,[.70,.10,.06]);for(let i=0;i<4;i++)g.box('flatI',8.32,.2+i*.2,3.9,.01,.015,.6,DK);g.solid(8.7,3.9,.8,.5,-.2,1.05,'low');
  // tyres on the back wall, shelf for helmets, oil and boxes
  for(let i=0;i<5;i++){const u=-7.8+i*.78;g.cyl('softI',[u,2.55,6.05],[u,2.55,6.27],.31,[.045,.045,.05],22);g.cyl('metalI',[u,2.55,6.03],[u,2.55,6.06],.19,[.25,.25,.27],18)}for(const y of[1.0,1.62])g.box('woodI',-3.6,y,6.12,3.6,.04,.42,[.42,.36,.30]);for(const u of[-5.35,-1.85])g.box('metalI',u,0,6.12,.05,1.65,.4,DK);g.solid(-3.6,6.1,3.6,.45,-.2,1.7);for(let i=0;i<12;i++)i%3?g.cyl('flatI',[-5+i*.27,.4,6.1],[-5+i*.27,.66,6.1],.07,[[.75,.1,.08],[.1,.25,.6],[.85,.65,.05]][i%3],10):g.box('flatI',-5+i*.27,.38,6.1,.2,.3,.25,[.5,.36,.22]);g.box('woodI',-3.6,.34,6.12,3.5,.04,.42,[.42,.36,.30]);
  for(const[u,t1,t2,c]of[[-6.4,'MOTORKY','','#c8101c'],[6.4,'KUKIRIN','','#ff7a1c']]){const k=board(2.6,.7,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);x.fillStyle='#fff';x.textBaseline='middle';x.font=`900 ${h*.72}px "Barlow Condensed",Arial`;x.fillText(t1,w*.05,h*.54);x.textAlign='right';x.font=`700 ${h*.30}px "Barlow Condensed",Arial`;x.fillText(t2,w*.96,h*.55)});plate(near,g,k,u<0?-9.33:9.33,2.7,-3.9,u<0?-Math.PI/2+Math.PI:-Math.PI/2)}
  for(const u of[-6,0,6])for(const v of[-3.6,2.6])g.box('flatI',u,H-.08,v,1.5,.05,.22,[1.9,1.95,2]);
  const at=(u,v,y=0)=>{const q=g.w([u,y,v]);return new THREE.Vector3(q[0],q[1]+.02,q[2])};g.build(far);
  // vehicles stand with the nose turned to the window; their wheels touch y=0 of the model
  const L=[],m4=(u,v,a,y=.12)=>new THREE.Matrix4().compose(at(u,v,y),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),a-A),new THREE.Vector3(1,1,1));
  [[0,-4.4],[2,-5.8],[8,-7.2]].forEach(([c,u])=>L.push([['beta','kawa','kx'][[-4.4,-5.8,-7.2].indexOf(u)],0,m4(u-.3,-3.8,Math.PI/2+.35)]));[[0,.9,'ktm'],[4,2.4,'beta'],[6,3.9,'kawa']].forEach(([c,v,id])=>L.push([id,c,m4(-8.2,v-.4,.25)]));[[0,3.9,'scooter'],[0,5,'g2max'],[0,6.1,'g3pro'],[0,7.2,'g4max'],[7,8.2,'scooter']].forEach(([c,u,id])=>L.push([id,c,m4(u,-3.8,Math.PI/2-.3)]));display(near,L);
  for(let i=0;i<5;i++){const h=helmet();h.position.copy(at(-5+i*.7,6.08,i%2?1.62+.16:1.62+.16));h.rotation.y=Math.PI-A;near.add(h)}
  const man=new Person('teacherM',{top:'#c4561a',bottom:'#39414b',hair:'#3a2a1c'});man.root.position.copy(at(3.4,3.7));man.root.rotation.y=Math.PI-A;scene.add(man.root);man.root.visible=false;
  Object.assign(S.spots,{bikeIn:at(3.4,1.75),bikeDoor:at(0,-8.4),bikeRoom:at(0,0)});
  return{man,update(dt,P){const d=man.root.position.distanceTo(P);man.root.visible=d<60;if(d<20){const y=Math.atan2(P.x-man.root.position.x,P.z-man.root.position.z)-man.root.rotation.y;man.talk=(this.t=(this.t||0)-dt)>0;man.move(dt,0,{headYaw:Math.max(-1,Math.min(1,Math.atan2(Math.sin(y),Math.cos(y))))})}}}}
