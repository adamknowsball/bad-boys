// Both job lists on the one map: the village pranks and the paid jobs and friends in town.
import {inTown} from './core.js';import {Missions} from './missions.js';import {Jobs} from './jobs.js';import {ITEMS} from './shop.js';
export class Work{
  constructor(g,proto){this.v=new Missions(g,proto);this.t=new Jobs(g);this.g=g;this.cur=this.v;this.L=[...this.v.L,...this.t.L];this.by={...this.v.by,...this.t.by}}
  of(m){return this.t.L.includes(m)?this.t:this.v}
  get town(){return this.cur===this.t}
  get act(){return this.t.act}
  get sel(){return this.cur.sel}
  set sel(m){this.cur=this.of(m);if(this.cur===this.v)this.t.sel=null;this.cur.sel=m}
  /** the bins of both lists, because the valley between them has some of each */
  B={near:(...a)=>this.t.B.near(...a)||this.v.B.near(...a),aim:(...a)=>this.t.B.aim(...a)||this.v.B.aim(...a),blast:(...a)=>this.t.B.blast(...a)+this.v.B.blast(...a)};
  get fd(){return this.v.fd}
  set lit(v){this.v.lit=v}
  reset(){this.v.B.reset();this.t.B.reset()}
  on(){return this.t.on()}
  open(m){return this.of(m).on()}
  setCar(c){this.t.setCar(c)}
  goal(){return this.town?this.t.goal():null}
  pos(m,p){return m?this.of(m).pos(m,p):null}
  boom(p,id){const o=inTown(p.x)?[this.t,this.v]:[this.v,this.t];o[0].boom(p,id);if(id!=='rocket')o[1].B.blast(p,ITEMS[id].bang,p.distanceTo(this.g.cam.position))}
  hitWall(...a){(inTown(this.g.pl.p.x)?this.t:this.v).hitWall(...a)}
  targets(k){return this.v.targets(k)}
  offer(P){return this.t.offer(P)}
  ride(v){this.v.ride(v)}
  arrived(){const m=this.v.by.town;if(m.done||!this.on())return;m.c=1;m.done=true;if(this.v.sel===m)this.v.sel=this.v.L.find(q=>!q.done)||this.v.L[0]}
  update(dt){this.v.update(dt);this.t.update(dt);if(this.t.act)this.cur=this.t}
  save(){return{zas:this.v.L.map(m=>[m.c,m.done]),pov:this.t.L.map(m=>[m.c,m.done])}}
  load(o){for(const[k,w]of[['zas',this.v],['pov',this.t]])w.L.forEach((m,i)=>{[m.c,m.done]=o?.[k]?.[i]||[0,false]})}
}
