import { HEROES, HERO_KEYS, MODES } from './data.js';
import { makeRng } from './sim.js';
export function teamBonus(keys) {
  if(keys.length!==3)return null;
  const n=new Set(keys.map(k=>HEROES[k].faction)).size;
  return n===1?'pura':n===3?'alianza':null;
}
function role(k){const r=HEROES[k].role;return ['Tanque','Asesino','Daño cercano'].includes(r)?'front':r==='Apoyo'?'support':r==='Control'||HEROES[k].attack.kind==='lob'?'control':'range';}
function quality(a){const roles=a.map(role);return new Set(roles).size*4+(roles.includes('front')?3:0)+(roles.includes('range')||roles.includes('control')?2:0)-(roles.filter(r=>r==='support').length>1?5:0);}
export function buildTeams(hero,mode,preference,seed){
 const rng=makeRng(seed),size=MODES[mode].size||3;
 function sample(pool,n,first=[]){const a=[...first],p=pool.filter(k=>!a.includes(k));while(a.length<n&&p.length)a.push(p.splice(Math.floor(rng()*p.length),1)[0]);return a;}
 if(mode==='super')return {allies:[hero],enemies:sample(HERO_KEYS.filter(k=>k!==hero),5)};
 const balanced=size>1&&preference!=='rand', requested=size===3&&['pura','alianza'].includes(preference)?preference:null;
 function select(n,first=[],wanted=undefined,exclude=[]){
  let best=null,score=-Infinity;
  for(let i=0;i<180;i++){
   const a=sample(HERO_KEYS.filter(k=>!exclude.includes(k)),n,first);
   if(a.length!==n||wanted!==undefined&&teamBonus(a)!==wanted)continue;
   const q=(balanced?quality(a):0)+rng()*2;
   if(q>score){best=a;score=q;} if(!balanced&&!wanted)break;
  }
  // Deterministic fallback guarantees explicit faction selection.
  if(!best&&wanted){const f=HEROES[first[0]||HERO_KEYS.find(k=>!exclude.includes(k))].faction;
   if(wanted==='pura')best=sample(HERO_KEYS.filter(k=>HEROES[k].faction===f),n,first);
   else {best=[...first];for(const k of HERO_KEYS)if(!exclude.includes(k)&&!best.some(x=>HEROES[x].faction===HEROES[k].faction))best.push(k);best=best.slice(0,n);}
  }
  return best||sample(HERO_KEYS,n,first);
 }
 const allies=select(size,[hero],requested||undefined);
 const enemies=select(size,[],size===3&&balanced&&!MODES[mode].rounds?teamBonus(allies):undefined,allies);
 return {allies,enemies};
}
