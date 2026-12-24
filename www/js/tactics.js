// Shared deterministic tactical calculations. No rendering, RNG or device dependencies.
import { CFG } from './data.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function zoneRoute(sim) {
  const x=sim.mine.x,y=sim.mine.y;
  // Only choose symmetrical flanks that have space at the objective and a reachable-looking approach.
  const openness=(cx)=>{let n=0,all=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    if(dx*dx+dy*dy>CFG.zoneR**2)continue; all++;if(sim.walkable(cx+dx,y+dy))n++;
  }return n/all;};
  let best=null,score=-Infinity;
  for(const off of [5,4,6,3]) {
    const a=x-off,b=x+off;if(a<2.5||b>sim.W-2.5||!sim.walkable(a,y)||!sim.walkable(b,y))continue;
    const sc=Math.min(openness(a),openness(b))-Math.abs(off-5)*.045;
    if(sc>score&&sc>=.55){best=off;score=sc;}
  }
  if(best===null)return [{x,y}];
  return [{x,y},{x:x-best,y},{x:x+best,y}];
}
export function zoneSchedule(route,seed) {
  if(route.length<3)return route.slice();
  return [route[0],route[1+(seed&1)],route[2-(seed&1)],route[0]];
}
export function zoneAdvance(z,time) {
  if(!z.route||z.route.length<2||z.index>=z.route.length-1)return null;
  const at=(z.index+1)*40;
  if(time>=at){z.index++;const p=z.route[z.index];z.x=p.x;z.y=p.y;z.owner=-1;z.next=null;return 'zoneShift';}
  if(time>=at-6&&!z.next){z.next={...z.route[z.index+1],at};return 'zoneWarn';}
  return null;
}
export function healTarget(me,allies,range,threshold=.78) {
  let best=null,score=-Infinity;
  for(const a of allies){if(!a.alive||a.maxHp<=0)continue;const d=dist(me,a),hp=a.hp/a.maxHp;
    if(d>range||hp>=threshold)continue;
    const sc=(1-hp)*3-d*.09+(a.gems||0)*.05;
    if(sc>score){best=a;score=sc;}
  }return best;
}
export function nearbyHazards(sim,me) {
  const out=[];
  for(const l of sim.lobs||[]) {
    if(l.team===me.team||l.kind==='gems'||l.kind==='healzone'||l.T-l.t>1.15)continue;
    const h=sim.heroes[l.owner],r=l.kind==='bomb'?h.def.attack.radius:h.def.super.radius;
    if(r>0)out.push({x:l.tx,y:l.ty,r,t:l.T-l.t,w:1.1});
  }
  for(const w of sim.wells||[])if(w.team!==me.team&&!w.heal)out.push({x:w.x,y:w.y,r:w.r,t:.1,w:.85});
  for(const s of sim.strikes||[])if(s.t<=1.15)out.push({x:s.x,y:s.y,r:s.r,t:s.t,w:1.2});
  return out.filter(h=>dist(h,me)<h.r+4);
}
export function safeMotion(sim,me,mx,my,hazards,difficulty) {
  if(!hazards.length)return [mx,my];
  const speed=me.def.speed*me.mod.spd, l=Math.hypot(mx,my);
  let best=[mx,my],bs=Infinity,urgent=false;
  for(const h of hazards)if(dist(me,h)<h.r+.65||Math.hypot(me.x+mx*speed*.4-h.x,me.y+my*speed*.4-h.y)<h.r+.35)urgent=true;
  if(!urgent)return best;
  const angles=[Math.atan2(my,mx),...Array.from({length:12},(_,i)=>i*Math.PI/6)];
  for(const a of angles){const x=Math.cos(a),y=Math.sin(a);
    let ok=true;for(const t of [.22,.44])if(!sim._fits(me.x+x*speed*t,me.y+y*speed*t)){ok=false;break;}if(!ok)continue;
    let sc=0;for(const h of hazards){const dt=clamp(h.t,.25,.68),dd=Math.hypot(me.x+x*speed*dt-h.x,me.y+y*speed*dt-h.y);sc+=Math.max(0,h.r+.5-dd)*h.w*4;}
    sc+=(1-(l? (mx*x+my*y)/l:0))*(1.15-difficulty*.5);
    if(sc<bs){bs=sc;best=[x,y];}
  }
  return best;
}

// Short-horizon prediction using visible projectile trajectories, not the enemy's input.
// A wall that blocks the projectile also blocks the associated dodge decision.
export function projectileThreats(sim,me,horizon=.62){
 const out=[],speed=me.def.speed*me.mod.spd;
 for(const p of sim.projectiles||[]){
  if(p.team===me.team||p.pierce?.includes(me.id)||!p.speed)continue;
  const rx=me.x-p.x,ry=me.y-p.y,along=rx*p.dx+ry*p.dy,side=rx*p.dy-ry*p.dx;
  const reach=Math.min(p.range-p.traveled,p.speed*horizon);
  const r=(p.r||.12)+CFG.heroR+.12;
  if(along<-r||along>reach+speed*horizon+r||Math.abs(side)>r+speed*horizon)continue;
  // Ignore bullets whose trajectory stops at a wall before reaching us.
  let stop=reach;
  for(let s=.2;s<reach;s+=.2){const tile=sim.tileAt(p.x+p.dx*s,p.y+p.dy*s);if(p.wallbreak?tile===1:sim.blocksShot(tile)){stop=s;break;}}
  if(along>stop+r+speed*horizon)continue;
  out.push({x:p.x,y:p.y,vx:p.dx*p.speed,vy:p.dy*p.speed,t:Math.max(0,stop/p.speed),r,w:clamp((p.dmg||400)/600,.5,2.4)});
 }
 return out;
}
export function dodgeMotion(sim,me,mx,my,threats,difficulty=.75){
 if(!threats.length||me.jump||me.dash||me.knock)return [mx,my];
 const speed=me.def.speed*me.mod.spd*(me.slowT>0?.6:1)*(sim.tileAt(me.x,me.y)===3?.5:1);
 const score=(x,y)=>{
  let risk=0;
  for(const p of threats){
   const rx=me.x-p.x,ry=me.y-p.y,vx=x*speed-p.vx,vy=y*speed-p.vy;
   const t=clamp(-(rx*vx+ry*vy)/(vx*vx+vy*vy||1),0,p.t);
   const d=Math.hypot(rx+vx*t,ry+vy*t);
   risk+=Math.max(0,p.r+.13-d)*p.w*(1.4-t*.6);
  }
  return risk;
 };
 const before=score(mx,my);
 if(before<.045)return [mx,my];
 let best=[mx,my],bs=before;
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a);
  if(![.12,.28,.45].every(t=>sim._fits(me.x+x*speed*t,me.y+y*speed*t)))continue;
  const S=sim.storm;if(S&&Math.hypot(me.x+x*speed*.45-S.x,me.y+y*speed*.45-S.y)>Math.max(S.r-.3,Math.hypot(me.x-S.x,me.y-S.y)))continue;
  const sc=score(x,y)+(1-(mx*x+my*y))*(.12+(1-difficulty)*.16);
  if(sc<bs-.015){bs=sc;best=[x,y];}
 }
 return best;
}
// Nearby allies occupy different firing lanes; keep the objective inside the movement envelope.
export function formationMotion(sim,me,mx,my,allies,mode){
 let x=mx,y=my;
 for(const a of allies){
  if(a.id===me.id||!a.alive)continue;
  const dx=me.x-a.x,dy=me.y-a.y,d=Math.hypot(dx,dy);
  if(d>.04&&d<1.6){const f=(1.6-d)*.48;x+=dx/d*f;y+=dy/d*f;}
 }
 const O=sim.zone||sim.titan,r=sim.zone?.r||CFG.titanR;
 if(O&&me.hp/me.maxHp>.5&&['fight','zone','titan','hold'].includes(mode)){
  const dx=me.x-O.x,dy=me.y-O.y,d=Math.hypot(dx,dy);
  if(d>r*.64&&d<r+.35&&d>0){const out=(x*dx+y*dy)/d;if(out>0){const f=Math.min(1,(d-r*.64)/(r*.36));x-=dx/d*out*f;y-=dy/d*out*f;}}
 }
 const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}
 // Allow the original direction if spacing correction would send the bot into a wall.
 if(!sim._fits(me.x+x*.26,me.y+y*.26))return [mx,my];
 return [x,y];
}
