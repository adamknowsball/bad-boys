import {W} from '../../src/core.js';import {Vehicle,SPEC,ramps} from '../../src/vehicle.js';import * as T from '../../node_modules/three/build/three.module.js';
W.n=513;W.size=3072;W.half=1536;W.step=6;W.h=new Float32Array(513*513);W.m=4;W.sdf=new Uint8Array(64).fill(0);W.mask=new Uint8Array(64);W.mask2=new Uint8Array(64).fill(255);
const names=['wheelF','wheelR','steer','forkLower','swingR','swingF','head'];
const mk=k=>{const g=new T.Group();for(const n of names){const o=new T.Group();o.name=n;if(n=='wheelF')o.position.x=.2;if(n=='wheelR')o.position.x=k=='beta'?-.54:-.2;g.add(o)}return new Vehicle(k,{scene:g})};
const run=(v,t,c,cb)=>{for(let i=0;i<t*60;i++){v.update(1/60,{throttle:0,brake:0,steer:0,lean:0,hand:0,...(typeof c=='function'?c(v,i/60):c)});cb&&cb(i/60)}};
const f=(...a)=>console.log(...a.map(x=>typeof x=='number'?x.toFixed(3):x));
for(const k of['beta','scooter']){const v=mk(k);v.rider=true;v.place(0,0,0);run(v,2,{});f(k,'rest y',v.p.y,'cF',v.cF,'cR',v.cR,'pitch',v.pitch);let mxp=0,t50=0;run(v,14,{throttle:1},t=>{mxp=Math.max(mxp,v.pitch);if(!t50&&v.kmh>25)t50=t});f(' top',v.kmh,'t25',t50,'maxpitch',mxp,'cF',v.cF);
let mn=0,x=v.p.x,t0=0;run(v,5,{brake:1},t=>{mn=Math.min(mn,v.pitch);if(!t0&&v.v<.3)t0=t});f(' brake dist',v.p.x-x,'t',t0,'minpitch',mn,'cF',v.cF,'v',v.v);
v.place(0,0,0);run(v,5,{throttle:1});let z0=v.p.z,ml=0;run(v,2,{throttle:.5,steer:1},t=>ml=Math.min(ml,v.lean));f(' turn: yaw',v.yaw,'lean',v.lean,'maxl',ml,'vs',v.vs,'kmh',v.kmh,'dz',v.p.z);
v.place(0,0,0);run(v,1.5,{throttle:.8});let mw=0;run(v,4,{throttle:.7,lean:1},t=>{mw=Math.max(mw,v.pitch)});f(' wheelie pitch max',mw,'now',v.pitch,'gF',v.gF);
ramps.length=0;ramps.push({x:40,z:0,c:1,s:0,w:4,l:5,h:1.4,y:0});v.place(0,0,0);let my=0,cm=0,ev=[],pm=9,px=-9;run(v,9,{throttle:1},t=>{my=Math.max(my,v.p.y);cm=Math.max(cm,v.cR);if(v.p.x>45&&v.p.x<70){pm=Math.min(pm,v.pitch);px=Math.max(px,v.pitch)}ev.push(...v.ev);v.ev.length=0});f(' jump maxy',my,'comp',cm,'pitch',pm,px,JSON.stringify(ev),v.kmh);ramps.length=0;
// slope
for(let j=0;j<513;j++)for(let i=0;i<513;i++)W.h[j*513+i]=(i*6-1536)*.2;v.place(0,0,0);run(v,8,{throttle:1});f(' uphill20%',v.kmh,'pitch',v.pitch);v.place(0,0,Math.PI);run(v,6,{});f(' roll down',v.kmh);v.place(0,0,0);run(v,1,{brake:1});f(' hold',v.v,v.p.x);W.h.fill(0)}
