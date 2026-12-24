// Motor autoritativo de referencia: sin transporte, identidad ni persistencia remota.
import { Sim, emptyCmd } from './sim.js';
import { HEROES, MODES, mapKeysForMode } from './data.js';
import { teamBonus } from './teams.js';
const clamp=(v,n)=>Number.isFinite(v)?Math.max(-n,Math.min(n,v)):0;
export function sanitizeCommand(c={}){
 c=c&&typeof c==='object'?c:{};
 const x=emptyCmd();x.mx=clamp(c.mx,1);x.my=clamp(c.my,1);
 const l=Math.hypot(x.mx,x.my);if(l>1){x.mx/=l;x.my/=l;}
 x.ax=clamp(c.ax,64);x.ay=clamp(c.ay,64);
 for(const k of ['fire','sup','gad','pas'])x[k]=c[k]===1||c[k]===true?1:0;
 x.pick=Number.isInteger(c.pick)&&c.pick>=0&&c.pick<=2?c.pick:-1;return x;
}
export function validateSetup(s){
 if(!s||!Object.hasOwn(MODES,s.mode)||!mapKeysForMode(s.mode).includes(s.map)||!Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff||!Array.isArray(s.heroes))throw Error('Configuración inválida');
 const ffa=s.mode==='super',n=MODES[s.mode].size||3;
 if(s.heroes.length!==(ffa?6:n*2))throw Error('Número de participantes inválido');
 const heroes=s.heroes.map((h,i)=>{
  if(!h||!Object.hasOwn(HEROES,h.hero)||!Number.isInteger(h.team)||h.team<0||h.team>=(ffa?6:2))throw Error('Participante inválido');
  return {hero:h.hero,team:h.team,name:typeof h.name==='string'?h.name.slice(0,24):HEROES[h.hero].name};
 });
 for(let i=0;i<(ffa?6:2);i++){const team=heroes.filter(h=>h.team===i);if(team.length!==(ffa?1:n)||new Set(team.map(h=>h.hero)).size!==team.length)throw Error('Equipo inválido');}
 return {seed:s.seed,mode:s.mode,map:s.map,heroes,zoneMobile:s.mode==='zona'&&s.zoneMobile===true,event:null,bonus:ffa||MODES[s.mode].rounds?[null,null]:[0,1].map(t=>teamBonus(heroes.filter(h=>h.team===t).map(h=>h.hero)))};
}
export class AuthoritativeMatch {
 constructor(setup){this.sim=new Sim(validateSetup(setup));this.pending=new Map();}
 submit(slot,tick,cmd){
  if(this.sim.over||!Number.isInteger(slot)||slot<0||slot>=this.sim.heroes.length||!Number.isInteger(tick)||tick<this.sim.tick||tick>this.sim.tick+3)return false;
  const key=tick+':'+slot;if(this.pending.has(key))return false;
  this.pending.set(key,sanitizeCommand(cmd));return true;
 }
 step(){if(this.sim.over)return;const t=this.sim.tick;const cmds=this.sim.heroes.map(h=>{const key=t+':'+h.id,c=this.pending.get(key)||emptyCmd();this.pending.delete(key);return c;});this.sim.step(cmds);}
 snapshot(team){if(!Number.isInteger(team)||team<0||team>=this.sim.nTeams)throw Error('Equipo inválido');
 const s=this.sim;return {tick:s.tick,mode:s.mode,time:s.time,score:[...s.banked],round:s.round,over:s.over,winner:s.over?s.winner:null,heroes:s.heroes.filter(h=>h.team===team||h.alive&&h.vis[team]).map(h=>({id:h.id,team:h.team,hero:h.hero,x:h.x,y:h.y,hp:h.hp,maxHp:h.maxHp,alive:h.alive}))};
 }
}
