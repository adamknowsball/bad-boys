// Real recordings (public/snd, see CREDITS.txt) mixed with WebAudio. A few cartoon noises are synthesised.
import {clamp,lerp} from './core.js';
const B={},LOOPS='eng_idle eng_mid eng_high car wind birds birds2 crickets fire stream siren typing'.split(' '),SHOTS='bang_s0 bang_s1 bang_s2 bang_m bang_l bang_xl step_road0 step_road1 step_road2 step_road3 step_gravel0 step_gravel1 step_gravel2 step_wood0 step_wood1 step_wood2 step_floor0 step_floor1 step_floor2 step_floor3 laugh0 laugh1 laugh2 laugh3 laugh4 bark0 bark1 rooster cow sheep bells horn hornbike alarm bell door knock0 knock1 pour splash glass click0 click1 can cheer'.split(' ');
async function load(n){const r=await fetch(`snd/${n}.mp3`);if(!r.ok)throw Error(n);return C.decodeAudioData(await r.arrayBuffer())}
/** trim codec padding and overlap the ends so the recording loops without a click */
function seamless(b,x=.18){const d=b.getChannelData(0),r=b.sampleRate;let a=0,e=d.length-1;while(a<e&&Math.abs(d[a])<.01)a++;while(e>a&&Math.abs(d[e])<.01)e--;a+=r*.01|0;e-=r*.02|0;const n=e-a,f=Math.min(x*r|0,n/3|0),o=C.createBuffer(1,n-f,r),q=o.getChannelData(0);for(let i=0;i<n-f;i++)q[i]=d[a+i];for(let i=0;i<f;i++){const t=i/f;q[i]=d[a+i]*Math.sqrt(t)+d[a+n-f+i]*Math.sqrt(1-t)}return o}
function loadAll(){for(const n of LOOPS)load(n).then(b=>{B[n]=seamless(b,n.startsWith('eng')?.12:.3);wire(n)}).catch(e=>console.warn('sound',e.message));for(const n of SHOTS)load(n).then(b=>B[n]=b).catch(e=>console.warn('sound',e.message))}
/** one recording: v volume, r speed, to output node, dl delay */
function shot(n,v=1,r=1,to=out,dl=0){if(!C||!B[n])return null;const s=C.createBufferSource(),k=g(v,to);s.buffer=B[n];s.playbackRate.value=r;s.connect(k);s.start(C.currentTime+dl);return s}
const pick=(n,k)=>n+(Math.random()*k|0),vary=(k=.06)=>1+(Math.random()*2-1)*k;
// speech has its own way to the speakers, louder than the rest; while somebody talks, engine, wind and birds step back
let vs=null,vT=0,vb=null,duck=null;const VC=new Map();
function vload(id){let p=VC.get(id);if(p)VC.delete(id);else p=load('v/'+id);VC.set(id,p);p.catch(()=>VC.delete(id));if(VC.size>30)VC.delete(VC.keys().next().value);return p}
export async function voice(id,d=0){if(!C)return;const t=++vT;try{vs?.stop()}catch{}vs=null;let b;try{b=await vload(id)}catch(e){console.warn('voice',id,e.message);return}if(t!==vT)return;const k=clamp(1/(1+d*.022),.3,1),n=g(k,vb);if(d>16)n.connect(rev);const s=vs=C.createBufferSource();s.buffer=b;s.connect(n);s.start();set(duck.gain,lerp(.75,.38,k),.05);s.onended=()=>{if(t===vT)set(duck.gain,1,.25)}}
export const hush=()=>{vT++;try{vs?.stop()}catch{}if(duck)set(duck.gain,1,.2)};
let C,out,noiseB,rev,revG;const N={};
export const Au={on:false,vol:.8,voc:1};
const rnd=()=>Math.random()*2-1;
function buf(sec,fn,ch=1){const b=C.createBuffer(ch,Math.ceil(sec*C.sampleRate),C.sampleRate);for(let c=0;c<ch;c++){const d=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=fn(i/C.sampleRate,i,c)}return b}
const g=(v,to=out)=>{const n=C.createGain();n.gain.value=v;n.connect(to);return n};
const filt=(type,f,q,to)=>{const n=C.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n};
const loop=(b,to,rate=1)=>{const s=C.createBufferSource();s.buffer=b;s.loop=true;s.playbackRate.value=rate;s.connect(to);s.start();return s};
const set=(p,v,t=.05)=>p.setTargetAtTime(v,C.currentTime,t);
export function initAudio(){if(C){C.resume();return}C=new (window.AudioContext||window.webkitAudioContext)();const lim=C.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;lim.connect(C.destination);out=C.createGain();out.gain.value=Au.vol;duck=C.createGain();out.connect(duck);duck.connect(lim);{const c=C.createDynamicsCompressor();c.threshold.value=-9;c.ratio.value=6;c.attack.value=.004;c.release.value=.12;c.connect(C.destination);vb=C.createGain();vb.gain.value=VG();vb.connect(c)}noiseB=buf(3,rnd);
  // valley echo: a handful of wall reflections with a diffuse tail
  const taps=[.31,.47,.72,.95,1.32,1.7,2.2];rev=C.createConvolver();rev.buffer=buf(3.6,(t,i,c)=>{let v=rnd()*Math.exp(-t*2.1)*.05*(t>.12?1:0);for(const k of taps){const d=t-k*(c?1.04:1);if(d>0&&d<.12)v+=rnd()*Math.exp(-d*46)*Math.exp(-k*1.15)*.55}return v},2);revG=g(.35);rev.connect(revG);
  // two-stroke single: idle, mid and full-throttle recordings blended by engine speed
  const e=N.eng={g:g(0)};e.lp=filt('lowpass',3000,.5,e.g);e.rv=g(.10,rev);e.g.connect(e.rv);for(const k of['eng_idle','eng_mid','eng_high'])N[k]={g:g(0,e.lp)};
  N.car={g:g(0)};N.birds={g:g(0)};N.birds2={g:g(0)};N.crickets={g:g(0)};N.siren={g:g(0)};N.siren.g.connect(rev);loadAll();
  // hub motor: one steady hum with a soft whine on top, no recording, so there is nothing to loop
  const m=N.mot={g:g(0),o:[]};m.lp=filt('lowpass',900,.3,m.g);for(const[h,a,ty]of[[1,.55,'triangle'],[2,.30,'sine'],[3.01,.12,'sine'],[7,.07,'sine']]){const o=C.createOscillator();o.type=ty;o.frequency.value=100;o.connect(g(a,m.lp));o.start();m.o.push([o,h])}
  N.wind={g:g(0)};N.wind.f=filt('lowpass',900,.4,N.wind.g);N.tyre={g:g(0)};N.tyre.f=filt('lowpass',700,.7,N.tyre.g);loop(noiseB,N.tyre.f,.6);N.skid={g:g(0)};N.skid.f=filt('bandpass',1150,5,N.skid.g);loop(noiseB,N.skid.f,1.3);
N.stream={g:g(0)};N.stream.f=filt('lowpass',4200,.4,N.stream.g);N.fire={g:g(0)};Au.on=true;Au.ctx=C}
function wire(n){const k=N[n];if(k)k.s=loop(B[n],k.f||k.g)}
const VG=()=>2.2*Au.voc*Math.min(1,Au.vol*1.25);
export const setVol=(v,voc=Au.voc)=>{Au.vol=v;Au.voc=voc;if(out){set(out.gain,v);set(vb.gain,VG())}};
const sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function engine(kind,rpm,thr,on,shift,loud=1,four=0){if(!C)return;const e=N.eng,m=N.mot;thump(kind==='beta'&&on&&four,rpm,thr,shift,loud);if(kind==='beta'&&on){const hz=four?lerp(17,98,rpm)/four:lerp(30,178,rpm),a=1-sst(42,66,hz),c=sst(112,150,hz),b=(1-a)*(1-c);const L=[['eng_idle',a*.9,hz/32],['eng_mid',b,hz/132],['eng_high',c*1.05,hz/170]];for(const[n,v,r]of L){set(N[n].g.gain,v,.05);if(N[n].s)set(N[n].s.playbackRate,clamp(r,.35,2.4),.04)}set(e.lp.frequency,(four?.42:1)*lerp(1100,9000,clamp(thr*.75+rpm*.35,0,1)),.05);set(e.g.gain,lerp(.20,.62,clamp(thr*.65+rpm*.35,0,1))*(shift?.45:1)*loud,.045)}else set(e.g.gain,0,.08);
  if(kind==='scooter'&&on){for(const[o,h]of m.o)set(o.frequency,(55+rpm*300)*h,.12);set(m.lp.frequency,700+rpm*1500,.2);/* speed sets the level; the throttle only leans on it, slowly, so tapping W does not switch the sound on and off */set(m.g.gain,clamp(rpm*4,0,1)*(.040+rpm*.022+thr*.016),.28)}else set(m.g.gain,0,.18)}
/** four-stroke: one fat bang every second turn, so a slow, deep pulse under the recording */
let TH=null;function thump(k,rpm,thr,shift,loud){if(!k){if(TH)set(TH.g.gain,0,.08);return}if(!TH){const n=24,re=new Float32Array(n),im=new Float32Array(n);for(let i=1;i<n;i++){im[i]=(i%2?1:.75)/Math.pow(i,.85);re[i]=.35*Math.cos(i*1.7)/i}const o=C.createOscillator(),q=C.createOscillator(),G=g(0,out),lp=filt('lowpass',300,1.1,G);o.setPeriodicWave(C.createPeriodicWave(re,im));q.setPeriodicWave(C.createPeriodicWave(re,im));const h=g(.45,lp);q.connect(h);o.connect(lp);o.start();q.start();TH={o,q,g:G,lp}}const hz=lerp(17,98,rpm)/k;set(TH.o.frequency,hz,.04);set(TH.q.frequency,hz*.503,.04);set(TH.lp.frequency,lerp(170,900,clamp(thr*.7+rpm*.4,0,1)),.06);set(TH.g.gain,lerp(.10,.26,clamp(thr*.6+rpm*.3,0,1))*(shift?.4:1)*loud,.05)}
let rideW=0,calm=1;
/** nearest traffic: distance and speed */
export function traffic(d,v,cop,cd){if(!C)return;set(N.car.g.gain,d<70?.5*Math.pow(at(d),1.6)*(1-d/70):0,.12);if(N.car.s)set(N.car.s.playbackRate,.9+v*.055,.15);set(N.siren.g.gain,cop&&cd<260?.42*at(cd)*(1-cd/260):0,.12)}
export function ride(speed,surf,slide,air){if(!C)return;rideW=clamp(speed/22,0,1)**2*.75;set(N.wind.f.frequency,500+speed*90);const r={asphalt:.05,track:.20,path:.17,grass:.12,forest:.18,rock:.15,floor:.03,water:.25}[surf]||.1;set(N.tyre.g.gain,air?0:clamp(speed/10,0,1)*r);set(N.tyre.f.frequency,surf==='asphalt'?420+speed*25:900+speed*30);set(N.skid.g.gain,air||surf!=='asphalt'?0:slide*.10,.03)}
export function ambient({night=0,water=0,wind=.5,fire=0,indoor=0,hour=12}){if(!C)return;const k=indoor?.10:1,day=1-night;set(N.wind.g.gain,Math.max(rideW,.07*k),.15);set(N.stream.g.gain,water*water*.16*k,.3);set(N.crickets.g.gain,night*.30*k,.6);set(N.birds.g.gain,day*.20*k,.8);set(N.birds2.g.gain,day*.13*k*sst(5,7,hour),.8);set(N.fire.g.gain,fire*.9,.2);
  // village life, far away
  if(Math.random()<.0011*k){const p=pan(rnd()*.8),q=Math.random();const n=night>.5?pick('bark',2):q<.35?'cow':q<.6?'sheep':q<.75&&hour<11?'rooster':pick('bark',2);const v=.05+Math.random()*.07;p.connect(rev);shot(n,v,vary(.08),p);if(n.startsWith('bark'))shot(n,v*.9,vary(.04),p,.35)}
  const h=Math.floor(hour);if(h!==lastH){if(lastH!==null&&(h===lastH+1)&&h>6&&h<22){const p=pan(-.3);p.connect(rev);shot('bells',.13*k,1,p)}lastH=h}}
let lastH=null;
const env=(node,a,d,v)=>{const t=C.currentTime;node.gain.setValueAtTime(0,t);node.gain.linearRampToValueAtTime(v,t+a);node.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
const pan=(p)=>{const n=C.createStereoPanner();n.pan.value=clamp(p,-1,1);n.connect(out);return n};
function burst(dur,v,type,f,q=.7,to=out,rate=1,delay=0){const n=g(0,to),fl=filt(type,f,q,n),s=C.createBufferSource();s.buffer=noiseB;s.playbackRate.value=rate;s.connect(fl);const t=C.currentTime+delay;n.gain.setValueAtTime(v,t);n.gain.exponentialRampToValueAtTime(.0001,t+dur);s.start(t,Math.random()*2);s.stop(t+dur+.02);return fl}
function tone(f,dur,v,type='sine',to=out,delay=0,f2=f){const o=C.createOscillator(),n=g(0,to),t=C.currentTime+delay;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dur);n.gain.setValueAtTime(.0001,t);n.gain.linearRampToValueAtTime(v,t+.006);n.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(n);o.start(t);o.stop(t+dur+.02)}
const at=(d)=>clamp(1/(1+d*.055),.02,1);
export const sfx={
  /** pw 0..1 size of the firecracker */
  bang(d=0,p=0,gorge=0,pw=.5){if(!C)return;const k=at(d/(.6+pw)),dl=Math.min(d/340,1.5),o=pan(p),w=g(1,o),f=filt('lowpass',clamp(20000/(1+d*.05),900,20000),.4,w);w.connect(rev);set(revG.gain,.35+gorge*1.7+pw*.25,.01);const v=(.35+pw*.85)*k;
    if(pw<.25)shot(pick('bang_s',3),v*.8,1.25*vary(),f,dl);else if(pw<.5)shot(pick('bang_s',3),v,.95*vary(),f,dl);else if(pw<.75){shot('bang_m',v*1.2,vary(),f,dl);shot('bang_xl',v*.45,1.05,f,dl)}else{shot('bang_l',v*1.35,(pw>.9?.72:.9)*vary(),f,dl);shot('bang_xl',v*1.1,pw>.9?.55:.72,f,dl);shot('bang_m',v*.9,.6*vary(),f,dl)}
    if(pw>.3)tone(120,.35,1.1*pw*k,'sine',w,dl,32);
    // big ones: a crack, a push of air you feel in the chest, a long rumble and falling dirt
    if(pw>.5){const b=(pw-.4)*1.7*k;burst(.05,1.6*b,'highpass',2200,.5,f,1,dl);tone(82,.9+pw*.7,2.0*b,'sine',w,dl,23);burst(.5+pw*.4,2.2*b,'lowpass',260,.8,w,.7,dl);const r=burst(1.4+pw*1.8,1.1*b,'lowpass',420,.5,w,.45,dl+.05);r.frequency.exponentialRampToValueAtTime(70,C.currentTime+dl+1.4+pw*1.8);if(d<45)for(let i=0;i<pw*12;i++)shot(pick('step_gravel',3),.22*k*Math.random(),vary(.35),o,dl+.55+Math.random()*1.5)}},
  /** ears ringing after standing too close */
  ears(k){if(!C)return;k=clamp(k,0,1);const t=C.currentTime+.25;out.gain.cancelScheduledValues(t);out.gain.setTargetAtTime(Au.vol*(1-.72*k),t,.05);out.gain.setTargetAtTime(Au.vol,t+.8+k*1.4,.7);const o=C.createOscillator(),n=g(0,C.destination);o.frequency.value=3900;n.gain.setValueAtTime(0,t);n.gain.linearRampToValueAtTime(.035*k*Au.vol,t+.08);n.gain.exponentialRampToValueAtTime(.0001,t+1.5+k*2.5);o.connect(n);o.start(t);o.stop(t+4.2)},
  pop(v=.3){shot(pick('click',2),v*1.5,.7)},step(s){const n={asphalt:['step_road',4,.20],floor:['step_floor',4,.20],track:['step_gravel',3,.24],path:['step_gravel',3,.20],rock:['step_gravel',3,.20],forest:['step_wood',3,.24],grass:['step_wood',3,.14]}[s]||['step_road',4,.2];if(s==='water')shot('splash',.4,vary(.15));else shot(pick(n[0],n[1]),n[2]*vary(.25),vary(.10))},
  thud(v=.5){shot(pick('knock',2),v*1.2,.55*vary());if(C)tone(95,.16,v*.6,'sine',out,0,42)},clunk(v=.3){shot(pick('knock',2),v*1.1,1.1*vary())},door(v=.6){shot('door',v,vary())},crash(){shot('glass',.35,.8);shot('door',.9,.75);shot('can',.5,.6,out,.12);shot(pick('knock',2),.9,.5,out,.3)},
  bin(d=0){const k=at(d);shot('door',.8*k,.62);shot('can',.7*k,.55,out,.05);shot('glass',.35*k,.9,out,.12);shot(pick('knock',2),.8*k,.45,out,.9);shot(pick('knock',2),.5*k,.6,out,1.25)},
  cash(){shot('click0',.7);shot('can',.18,1.7,out,.08);if(C)for(const[f,t]of[[1318,.10],[1760,.19]])tone(f,.35,.07,'sine',out,t)},typing(){shot('typing',.35)},rocket(){shot('pour',.5,1.9);if(C){const f=burst(1.1,.25,'bandpass',900,2);f.frequency.exponentialRampToValueAtTime(4200,C.currentTime+1)}},caralarm(d){for(let i=0;i<9;i++)shot('horn',.30*at(d),1.25,out,i*.52)},
  splat(){shot('splash',.7,1.3*vary());if(C)burst(.09,.25,'lowpass',1400,2)},paper(){if(!C)return;for(let i=0;i<4;i++)burst(.05,.10,'highpass',3500,1,out,1.4,i*.05)},whoosh(){if(!C)return;const f=burst(.28,.18,'bandpass',600,1.4);f.frequency.exponentialRampToValueAtTime(2400,C.currentTime+.2)},
  bell(){shot('bell',.35)},doorbell(){if(!C)return;tone(660,.7,.16,'sine',out,0);tone(520,.9,.16,'sine',out,.42)},alarm(){shot('alarm',.35)},phone(){if(!C)return;[784,988,1175,1568,1175,988].forEach((f,i)=>tone(f,.13,.08,'square',out,i*.12))},
  fart(){if(!C)return;const o=C.createOscillator(),n=g(0),f=filt('lowpass',620,3,n),t=C.currentTime,L=.95;o.type='sawtooth';for(let i=0;i<22;i++)o.frequency.setValueAtTime(72+Math.random()*46-(i*.9),t+i*L/22);n.gain.setValueAtTime(.5,t);for(let i=0;i<22;i++)n.gain.linearRampToValueAtTime(.2+Math.random()*.45,t+i*L/22);n.gain.linearRampToValueAtTime(0,t+L);o.connect(f);o.start();o.stop(t+L)},
  squeak(){if(!C)return;tone(900,.3,.10,'sawtooth',out,0,1500);tone(1500,.25,.08,'sawtooth',out,.3,800)},ui(){shot('click0',.5)},good(){if(!C)return;[523,659,784,1047].forEach((f,i)=>tone(f,.25,.10,'triangle',out,i*.08))},bad(){if(!C)return;[330,247].forEach((f,i)=>tone(f,.35,.12,'sawtooth',out,i*.18))},pour(){shot('pour',.8,.85)},
  laugh(n=4,v=.10){for(let k=0;k<Math.min(n,5);k++){if(!C)return;shot('laugh'+((k+(Math.random()*5|0))%5),v*4.2*vary(.3),vary(.10),pan(rnd()*.8),Math.random()*.45)}},
  cheer(){shot('cheer',.4)},
  siren(){},horn(k){k==='beta'?shot('hornbike',.5,1.12):C&&[0,.16].forEach(t=>tone(1900,.14,.10,'sine',out,t))},horncar(d){shot('horn',.7*at(d),vary(.05))}};
// speaker for the party: four-on-the-floor with a dumb catchy riff
let mt=null,mg=null;export function music(on,d=0){if(!C)return;if(!on){if(mt){clearInterval(mt);mt=null}return}if(!mt){mg=g(.8);let s=0,nx=C.currentTime+.05;const R=[0,0,7,0,10,0,7,5,0,0,7,0,12,10,7,5];mt=setInterval(()=>{while(nx<C.currentTime+.15){const dl=nx-C.currentTime,b=C.currentTime;if(s%4===0)tone(130,.22,.8,'sine',mg,dl,40);if(s%4===2)burst(.05,.22,'highpass',7000,.7,mg,1.5,dl);if(s%8===4)burst(.14,.35,'bandpass',1800,.8,mg,1,dl);const f=55*2**((R[s%16]+(s%64>=32?3:0))/12);tone(f,.12,.35,'sawtooth',filt('lowpass',700,6,mg),dl);if(s%32>=16||s%2===0)tone(f*8,.10,.07,'square',mg,dl);nx+=60/136/4;s++}},40)}set(mg.gain,.75*at(d),.1)}
