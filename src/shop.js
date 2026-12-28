// Money, stock at home, the bumweb shop on the PC, and bike upgrades.
import {SPEC} from './vehicle.js';
import {$,panel,hud} from './hud.js';
import {sfx} from './audio.js';
// bang: 0..1 loudness and force. p: price of one pack of c pieces. max: how many fit in the backpack.
export const ITEMS={
  nano:{n:'Dumbum Nano',i:'🧨',tag:'NANO',col:'#e8c51c',bang:.18,c:20,p:2,max:20,d:'Tiny pop. Good for scaring pigeons.'},
  micro:{n:'Dumbum Micro',i:'🧨',tag:'MICRO',col:'#d8232a',bang:.34,c:12,p:3,max:24,d:'The classic. Sends a bin lid flying.'},
  g2:{n:'Dumbum 2G',i:'🧨',tag:'2G',col:'#1d6fd0',bang:.58,c:6,p:5,max:12,d:'Proper bang. Bins do not survive.'},
  g5:{n:'Dumbum 5G',i:'🧨',tag:'5G',col:'#1f9a46',bang:.80,c:4,p:8,max:8,d:'Car alarms three streets away.'},
  g10:{n:'Dumbum 10G',i:'🧨',tag:'10G',col:'#17181c',bang:1,c:2,p:10,max:4,d:'Stand far away. No, further.'},
  rocket:{n:'Rocket Tatra',i:'🚀',tag:'SKY',col:'#8a3bd0',bang:.62,c:3,p:6,max:6,d:'Goes up, opens over the village.'},
  roll:{n:'Toilet paper',i:'🧻',c:12,p:3,max:12,d:'Redecorates buildings.'},
  egg:{n:'Eggs',i:'🥚',c:10,p:3,max:20,d:'Free range, soon airborne.'},
  gas:{n:'Gasoline canister',i:'⛽',c:1,p:5,max:3,d:'Refuels the Beta, or a friend who ran dry.'},
  battery:{n:'Battery pack',i:'🔋',c:1,p:7,max:3,d:'Charges the G2 or runs a big speaker.'},
  torch:{n:'Torch',i:'🔦',c:1,p:8,max:1,d:'For dark forest trails.'},
  snack:{n:'Horalky',i:'🍫',c:3,p:2,max:6,d:'Bribe for grumpy neighbours. Cools things down.'}};
export const CRACK=['g10','g5','g2','micro','nano'];
export const UPS={
  beta:{pipe:{n:'Racing exhaust',i:'💨',p:45,d:'+10% power and a lot more noise'},kit:{n:'70 cc cylinder kit',i:'🔥',p:120,d:'+35% power, tops out near 90 km/h'},tyre:{n:'Sticky tyres',i:'🛞',p:40,d:'+18% grip everywhere'},susp:{n:'Race suspension',i:'🪛',p:70,d:'More travel, softer landings'},brake:{n:'Big front brake',i:'🛑',p:35,d:'+30% braking'},led:{n:'LED headlight',i:'💡',p:20,d:'Twice as bright'}},
  scooter:{ctrl:{n:'Unlocked controller',i:'⚡',p:40,d:'Top speed near 60 km/h'},dual:{n:'Second motor',i:'🔩',p:110,d:'+70% pull, easy wheelies'},batt:{n:'Big battery',i:'🔋',p:60,d:'Twice the range'},tyre:{n:'Off-road tyres',i:'🛞',p:35,d:'+18% grip everywhere'},susp:{n:'Hydraulic suspension',i:'🪛',p:55,d:'More travel, softer landings'},glow:{n:'Blue underglow',i:'🟦',p:25,d:'For the night crew'}}};
export function applyUps(v,L){const b=SPEC[v.kind],s={...b},h=k=>L.includes(k);let F=1;
  if(h('pipe'))F*=1.10;if(h('kit')){F*=1.35;s.vmax*=1.2}if(h('ctrl'))s.vmax*=1.25;if(h('dual'))F*=1.7;s.F=b.F*F;s.grip=h('tyre')?1.18:1;if(h('susp')){s.trF*=1.25;s.trR*=1.25;s.z*=1.35;s.soft=1}if(h('brake'))s.brake*=1.3;s.range=h('batt')?2:1;s.led=h('led')?2:1;s.loud=h('pipe')?1.45:1;v.s=s;v.glow?.(h('glow'))}
const eur=n=>n.toFixed(n%1?2:0).replace('.',',')+' €';
export const Shop={
  g:null,tab:'bang',
  has(k){const g=this.g;return(g.inv[k]||0)+(g.bag.find(b=>b.id===k)?.n||0)},
  earn(n,why){const g=this.g;g.money=Math.round((g.money+n)*100)/100;hud.cash(n,why)},
  buy(kind,k){const g=this.g,o=kind==='item'?ITEMS[k]:UPS[kind][k];if(g.money<o.p){sfx.bad();return'Not enough money. Do some jobs first.'}
    if(kind==='item'){g.money-=o.p;g.inv[k]=(g.inv[k]||0)+o.c}else{if(g.ups[kind].includes(k))return'Already fitted.';g.money-=o.p;g.ups[kind].push(k);applyUps(g.v[kind],g.ups[kind])}
    sfx.cash();g.bought=true;g.save();return kind==='item'?`${o.n} ×${o.c}: waiting on the garage shelf.`:`${o.n} fitted.`},
  open(done){const g=this.g;let msg='Free delivery to your garage. Pay with pocket money.';const T=[['bang','Firecrackers'],['stuff','Supplies'],['beta','Beta RR 50'],['scooter','KuKirin G2']];
    const card=(kind,k,o)=>{const own=kind!=='item'&&g.ups[kind].includes(k),have=kind==='item'?this.has(k):0,poor=g.money<o.p;const pic=o.tag?`<span class="cr" style="--c:${o.col};--h:${(.55+o.bang*.45).toFixed(2)}"><b>${o.tag}</b></span>`:`<span class="em">${o.i}</span>`;
      return`<div class="it ${own?'own':''}">${pic}<div class="tt"><b>${o.n}${kind==='item'&&o.c>1?` <i>${o.c} pcs</i>`:''}</b><small>${o.d}</small>${o.bang?`<u class="pw" title="Power"><i style="width:${o.bang*100}%"></i></u>`:''}</div><div class="by">${own?'<em>Fitted</em>':`<strong>${eur(o.p)}</strong><button data-a="buy:${kind}:${k}" ${poor?'class="no"':''}>Buy</button>`}${have?`<small>You have ${have}</small>`:''}</div></div>`};
    const draw=()=>{const t=this.tab,L=t==='bang'?Object.entries(ITEMS).filter(([,o])=>o.bang):t==='stuff'?Object.entries(ITEMS).filter(([,o])=>!o.bang):Object.entries(UPS[t]);
      panel(`<div class="url"><i></i><i></i><i></i><span>www.bumweb.sk</span><button data-a="x" aria-label="Switch off the PC">✕</button></div><header><h2>bum<em>web</em></h2><span class="wal">${eur(g.money)}</span></header><nav>${T.map(([k,n])=>`<button data-a="tab:${k}" class="${k===t?'on':''}">${n}</button>`).join('')}</nav><div class="shop">${L.map(([k,o])=>card(t==='bang'||t==='stuff'?'item':t,k,o)).join('')}</div><footer>${msg}</footer>`,a=>{if(a==='x')return done();const[c,k,i]=a.split(':');if(c==='tab')this.tab=k;else if(c==='buy')msg=this.buy(k,i);const y=$('.shop')?.scrollTop||0;draw();if(c==='buy')$('.shop').scrollTop=y},'pc')};draw()},
  pack(done){const g=this.g;for(const b of g.bag)g.inv[b.id]=(g.inv[b.id]||0)+b.n;const on=new Set(g.bag.map(b=>b.id));g.bag=[];const own=()=>Object.keys(ITEMS).filter(k=>g.inv[k]>0);
    const draw=()=>{const L=own();panel(`<h2>What goes in the backpack?</h2><p>${L.length?`Room for five kinds. ${on.size} packed.`:'The shelf is empty. Order something on the PC in your room first.'}</p><div class="pack">${L.map(k=>{const v=ITEMS[k];return`<button data-a="${k}" class="${on.has(k)?'on':''}">${v.tag?`<span class="cr" style="--c:${v.col};--h:${(.55+v.bang*.45).toFixed(2)}"><b>${v.tag}</b></span>`:`<span>${v.i}</span>`}${v.n} ×${Math.min(v.max,g.inv[k])}<small>${v.d} ${g.inv[k]>v.max?`(${g.inv[k]} at home)`:''}</small></button>`}).join('')}</div><button class="pb" data-a="done">${L.length?'Zip it up':'Close'}</button>`,a=>{if(a==='done'){g.bag=[...on].filter(k=>g.inv[k]>0).map(id=>{const n=Math.min(ITEMS[id].max,g.inv[id]);g.inv[id]-=n;return{id,n}});g.sel=0;sfx.clunk(.3);done()}else{on.has(a)?on.delete(a):on.size<5&&on.add(a);draw()}})};draw()}};
