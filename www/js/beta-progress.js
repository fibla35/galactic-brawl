// Progreso gratuito y exclusivamente cosmético. No modifica la simulación.
import {HEROES, HERO_KEYS, MODES, ARMOR_COLORS, ARMOR_SKIP, MASTERY, RANKS, skin3d} from './data.js';
import {seasonKey} from './meta.js';
export const XP_STEP=100, XP_REWARDS=Object.freeze([20,25,30,30,35,35,40,40,45,50,55,60]);
export const XP_MAX=XP_STEP*XP_REWARDS.length;
const count=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
export function ensureJourney(save,now=Date.now()){
 const month=seasonKey(now);let j=save.journey;
 if(!j||j.version!==1)j=save.journey={version:1,month,xp:0,claimed:0,medals:[],recent:[],completed:0};
 if(typeof j.month!=='string'||j.month<month){j.month=month;j.xp=0;j.claimed=0;}
 j.xp=Math.min(XP_MAX,count(j.xp));j.claimed=Math.min(Math.floor(j.xp/XP_STEP),count(j.claimed));
 j.medals=Array.isArray(j.medals)?[...new Set(j.medals.filter(v=>typeof v==='string'))]:[];
 j.recent=Array.isArray(j.recent)?j.recent.filter(x=>typeof x==='string').slice(0,60):[];
 j.completed=count(j.completed);return j;
}
export function medalProgress(save){
 const c=save.competitive||{},t=c.total||{},h=c.heroes||{},m=c.modes||{};
 const wins=count(save.wins),played=count(save.played), mastery=save.mastery||{};
 const heroWins=HERO_KEYS.filter(k=>count(h[k]?.wins)>0||count(mastery[k]?.wins)>0).length;
 const modeWins=Object.keys(MODES).filter(k=>count(m[k]?.wins)>0).length;
 const elite=HERO_KEYS.filter(k=>{const a=mastery[k]||{};return count(a.kills)*10+count(a.gems)*3+count(a.wins)*25>=900;}).length;
 return [
 ['first','Primer contacto','Completa tu primera partida',played,1],
 ['ten','Veterano de arena','Completa 25 partidas',played,25],
 ['hundred','Centurión','Completa 100 partidas',played,100],
 ['wins','Rumbo a la gloria','Gana 25 partidas',wins,25],
 ['allies','Escuadrón de élite','Consigue 50 asistencias',count(t.assists),50],
 ['support','Salvavidas','Restaura 25.000 puntos de vida a aliados',count(t.healing),25000],
 ['carrier','Recolector estelar','Entrega 100 cristales',count(t.delivered),100],
 ['zone','Guardián del objetivo','Acumula 300 s en objetivos',count(t.objective),300],
 ['versatile','Versátil','Gana con 8 héroes distintos',heroWins,8],
 ['allheroes','Campeón de las facciones','Gana con los 24 héroes',heroWins,24],
 ['allmodes','Especialista táctico','Gana en los ocho modos',modeWins,8],
 ['master','Maestro de héroes','Alcanza Élite con 6 héroes',elite,6],
 ['legend','Leyenda del recorrido','Completa 3 recorridos mensuales',count(save.journey?.completed),3],
 ].map(([id,name,desc,value,goal])=>({id,name,desc,value:Math.min(goal,value),goal,earned:value>=goal||!!save.journey?.medals?.includes(id)}));
}
export function earnJourney(save,match,now=Date.now()){
 const j=ensureJourney(save,now);
 if(!match||match.excluded||!HEROES[match.hero]||!MODES[match.mode]||typeof match.id!=='string'||!match.id||j.recent.includes(match.id)||!['win','draw','lose'].includes(match.res))return {xp:0,coins:0,lines:[],medals:[]};
 j.recent.unshift(match.id);j.recent.length=Math.min(60,j.recent.length);
 const old=j.xp, gain=20+(match.res==='win'?8:match.res==='draw'?3:0);
 j.xp=Math.min(XP_MAX,j.xp+gain);
 let coins=0,lines=[];
 while(j.claimed<Math.floor(j.xp/XP_STEP)){const i=j.claimed++;coins+=XP_REWARDS[i];lines.push(['Recorrido mensual · nivel '+(i+1),XP_REWARDS[i]]);}
 if(old<XP_MAX&&j.xp===XP_MAX)j.completed++;
 save.coins=count(save.coins)+coins;
 const medals=medalProgress(save).filter(x=>x.earned&&!j.medals.includes(x.id));
 for(const m of medals)j.medals.push(m.id);
 return {xp:j.xp-old,coins,lines,medals};
}
export function journeyView(save,now=Date.now()){
 const j=ensureJourney(save,now),level=Math.floor(j.xp/XP_STEP), earned=level===XP_REWARDS.length;
 return {level,max:XP_REWARDS.length,xp:j.xp,step:earned?XP_STEP:j.xp%XP_STEP,next:earned?0:XP_REWARDS[level],medals:medalProgress(save),earned,month:j.month};
}
export function rewardsAllowed(setup,testMode){return !setup?.practice&&!testMode;}
export function randomArena(keys,previous,rng=Math.random){const pool=keys.length>1?keys.filter(k=>k!==previous):keys;return pool[Math.min(pool.length-1,Math.floor(Math.max(0,rng())*pool.length))];}

export function canEquipArmor(save,hero,id,test=false){
 if(!HEROES[hero])return false;if(!id||id==='orig')return true;if(typeof id!=='string')return false;
 if(id.startsWith('m:'))return !!skin3d(hero,id)&&(test||!!save.skinsBought?.[hero+':'+id]);
 const c=ARMOR_COLORS.find(c=>c.id===id);if(!c||ARMOR_SKIP[hero]===id)return false;
 if(test||save.skinsBought?.[hero+':'+id])return true;
 if(c.aura)return count(save.trophies)>=RANKS.at(-1).min;
 const m=save.mastery?.[hero]||{},points=count(m.kills)*10+count(m.gems)*3+count(m.wins)*25;
 return points>=MASTERY[c.lvl].pts;
}
export function missionHint(stat){return ({delivered:'Extracción',gems:'Extracción',upgrades:'Extracción, Control o Caza',jumps:'Tres Carriles o Campo Abierto'})[stat]||'';}
