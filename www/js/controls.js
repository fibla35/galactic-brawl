// Device-independent control and camera helpers, shared with the regression tests.
import { T } from './sim.js';
export const CONTROL_DEFAULTS = { layout:'floating', hand:'right', size:'normal', dead:9, auto:'on', aim:'normal', zoom:'normal' };
const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
export function controlConfig(opts = {}) {
  const size=({small:.85,normal:1,large:1.15})[opts.oCtrlSize] || 1;
  return { fixed:opts.oCtrlLayout==='fixed', mirror:opts.oHand==='left', size, radius:60*size,
    dead:clamp(Number(opts.oDead)||9,5,20), auto:opts.oAutoAim!=='off', aim:({slow:.75,normal:1,fast:1.3})[opts.oAimSens]||1 };
}
export function zoneRole(x,y,w,h,mirror) {
  // Free sticks start only in lower play area; leave center and score safe from accidental fire.
  if(y<h*.42 || x>w*.45&&x<w*.55) return null;
  const left=x<w*.5;
  return left!==mirror?'move':'atk';
}
export function stickVector(s,radius) {
  const dx=s.x-s.ox,dy=s.y-s.oy,l=Math.hypot(dx,dy);
  return {dx,dy,l,nx:l?dx/l:0,ny:l?dy/l:0,f:Math.min(1,l/radius)};
}
export function moveVector(s,cfg) {
  const v=stickVector(s,cfg.radius), f=clamp((v.l-cfg.dead)/(cfg.radius*.5),0,1);
  return [v.nx*f,v.ny*f];
}
export const isAreaSuper = kind => ['grenade','well','healzone','minefield','zone','barrage'].includes(kind);
export function manualAim(s,me,kind,cfg) {
  const v=stickVector(s,cfg.radius), range=kind==='sup'?me.def.super.range:me.def.attack.range*me.mod.range;
  const area=kind==='sup'?isAreaSuper(me.def.super.kind):me.def.attack.kind==='lob';
  const len=area?clamp(v.f*cfg.aim*range,Math.min(range,kind==='sup'?1:1.2),range):range;
  return {x:v.nx*len,y:v.ny*len,len,kind};
}
export function autoAim(sim,me,kind,enabled=true) {
  const a=kind==='sup'?me.def.super:me.def.attack,range=a.range*(kind==='sup'?1:me.mod.range);
  const fallback=[me.fx*range,me.fy*range];
  if(!enabled)return fallback;
  const area=kind==='sup'?isAreaSuper(a.kind):a.kind==='lob';
  const heal=kind==='sup'?a.kind==='healzone':!!a.heal;
  let best=null, score=Infinity;
  for(const o of sim.heroes) {
    if(!o.alive||o.id===me.id)continue;
    const ally=o.team===me.team,ratio=o.hp/o.maxHp;
    if(ally&&(!heal||ratio>.7))continue;
    if(!ally&&(a.kind==='healzone'||!o.vis[me.team]))continue;
    const dx=o.x-me.x,dy=o.y-me.y,d=Math.hypot(dx,dy);
    if(d>range+.25||!area&&!['railburst','wall'].includes(a.kind)&&!sim._clearShot(me.x,me.y,o.x,o.y))continue;
    const sc=ally?d*(.35+ratio*.35):d*(.8+ratio*.2);
    if(sc>=score)continue;
    const t=area?Math.min(.5,a.flight||0):a.speed?Math.min(.6,d/a.speed)*.72:0;
    best=[dx+(o.vx||0)*t,dy+(o.vy||0)*t];score=sc;
  }
  if(best)return best;
  // Healing zones should be useful when no ally is in need, rather than thrown into enemies.
  if(a.kind==='healzone')return [me.fx,me.fy];
  if(kind!=='atk')return fallback;
  for(const tu of sim.turrets||[]) {
    if(tu.team===me.team||tu.hp<=0)continue;
    const d=Math.hypot(tu.x-me.x,tu.y-me.y);
    if(d<range&&d<score&&(area||sim._clearShot(me.x,me.y,tu.x,tu.y))) {best=[tu.x-me.x,tu.y-me.y];score=d;}
  }
  if(best)return best;
  for(const i of sim.crateSpots||[]) {
    if(sim.tiles[i]!==T.CRATE)continue;
    const x=i%sim.W+.5,y=Math.floor(i/sim.W)+.5,d=Math.hypot(x-me.x,y-me.y);
    if(d<range&&d<score&&(area||sim._clearShotTile(me.x,me.y,x,y))) {best=[x-me.x,y-me.y];score=d;}
  }
  return best||fallback;
}
export function aimLength(sim,x,y,dx,dy,len,wallbreak=false) {
  const l=Math.hypot(dx,dy)||1;
  for(let t=.35;t<len;t+=.15) {
    const tile=sim.tileAt(x+dx/l*t,y+dy/l*t);
    if(wallbreak?tile===T.METAL:sim.blocksShot(tile))return t;
  }
  return len;
}
export function cameraFrame({x,y,leadX=0,leadY=0,w,h,aspect,mode='tactica',zoom='normal'}) {
  const portrait=aspect<1, mid=w/2;
  const base=({tactica:[16.5,9.2,21,8.5,-2.4,42],alta:[16,9.5,23,8,-2.4,42],cenital:[16,4.5,23,6,-.8,40],normal:[13.5,7.2,21,9.5,-.8,40],tres:[11,9.5,15,13,.5,44]})[mode]||[16.5,9.2,21,8.5,-2.4,42];
  const z=({near:.88,normal:1,far:1.15})[zoom]||1;
  // Compact arenas stay readable rather than shrinking heroes unnecessarily.
  const scale=mode==='tactica'?clamp(.78+(h-19)*.018,.78,1.05):1;
  const fov=portrait?43:base[5], height=(portrait?base[2]:base[0])*z*scale, back=(portrait?base[3]:base[1])*z*scale;
  const halfWidth=height*Math.tan(fov*Math.PI/360)*Math.max(.35,aspect);
  // Center the full width when it fits; otherwise track directly enough to keep the hero on screen.
  const follow=portrait?.94:mode==='tactica'?clamp((w-halfWidth*1.2)/Math.max(w,1),.35,.90):mode==='alta'?.55:.68;
  const edge=Math.min(mid,Math.max(1.0,halfWidth*.58));
  let cx=clamp(mid+(x+leadX-mid)*follow,edge,w-edge);
  cx=clamp(cx,x-halfWidth*.65,x+halfWidth*.65);cx=clamp(cx,0,w);
  const cy=clamp(y+leadY,Math.min(3,h/2),Math.max(h-2.5,h/2));
  return {cx,cy,height,back,lookY:cy+(portrait?-.8:base[4])*scale,fov};
}

// Read the release coordinates too: pointermove can be coalesced on slower phones.
export function releaseGesture(stick,x,y,cfg){
 const s={...stick,x,y};
 s.moved=!!s.moved||Math.hypot(x-s.startX,y-s.startY)>cfg.dead+4;
 const v=stickVector(s,cfg.radius);
 return {stick:s,cancel:s.moved&&v.l<=cfg.dead+3,manual:s.moved};
}
// A command is consumed before the next simulation tick; account for the exact timer/reload advance.
export function fireReadyNextTick(h,dt=1/30){
 if(!h?.alive||h.dash||h.atkT>dt+1e-8)return false;
 return h.def.ammoMode==='ammo'?h.ammo+dt/h.def.reload*h.mod.reload>=1:h.overheatT<=dt+1e-8;
}
export function takeAction(actions,h,now,dt=1/30){
 // Expired attack requests are dropped; super, gadget and pass do not wait behind a reload.
 for(let i=actions.length-1;i>=0;i--)if(now-actions[i].t>(actions[i].fire?450:600))actions.splice(i,1);
 const j=actions.findIndex(a=>!a.fire);
 if(j>=0)return actions.splice(j,1)[0];
 if(actions.length&&fireReadyNextTick(h,dt))return actions.shift();
 return null;
}

// Deadline-based render pacing averages the requested rate even on 90/144/360 Hz displays.
// Simulation still advances with the real elapsed time at its own fixed 30 Hz.
export function nextRenderDeadline(now,due,fps=60){
 const interval=1000/(fps===30?30:60);
 if(due&&now+.6<due)return null;
 return Math.max(due||now,now-interval)+interval;
}
