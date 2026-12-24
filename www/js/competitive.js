import { HEROES, MODES } from './data.js';
const fresh=()=>({played:0,wins:0,draws:0,losses:0,kills:0,deaths:0,assists:0,damage:0,healing:0,delivered:0,objective:0});
const seasonKey=now=>new Date(now).toISOString().slice(0,7);
export function ensureCompetitive(save,now=Date.now()){
 let c=save.competitive;
 if(!c||c.version!==1)c=save.competitive={version:1,total:fresh(),heroes:{},modes:{},recent:[],season:null};
 if(!c.season?.key||c.season.key<seasonKey(now))c.season={key:seasonKey(now),rating:1000,peak:1000,played:0};
 return c;
}
export function matchStats(sim){
 const rows=sim.heroes.map(h=>({id:h.id,hero:h.hero,name:h.name,team:h.team,kills:h.kills,deaths:h.deaths,assists:h.assists,damage:Math.round(h.dmgDealt),taken:Math.round(h.damageTaken),healing:Math.round(h.healingDone),delivered:h.delivered,objective:Math.floor(h.objectiveTicks/30),supers:h.supersUsed,shots:h.shots,gadgets:h.gadgetsUsed}));
 const score=r=>r.kills*2+r.assists+r.damage/1200+r.healing/650+r.delivered*2+r.objective*.25-r.deaths*.5;
 const eligible=sim.winner<0?[]:rows.filter(r=>r.team===sim.winner);
 return {rows,mvp:eligible.sort((a,b)=>score(b)-score(a)||a.id-b.id)[0]?.id??null};
}
export function recordCompetitive(save,match,now=Date.now()){
 if(!match||match.excluded||!HEROES[match.hero]||!MODES[match.mode]||!['win','draw','lose'].includes(match.res))return null;
 const c=ensureCompetitive(save,now);
 if(c.recent.some(r=>r.id===match.id))return null;
 const h=c.heroes[match.hero]??=fresh(), m=c.modes[match.mode]??=fresh();
 for(const x of [c.total,h,m]){x.played++;x[match.res==='win'?'wins':match.res==='lose'?'losses':'draws']++;for(const k of ['kills','deaths','assists','damage','healing','delivered','objective'])x[k]+=Math.max(0,Number(match[k])||0);}
 let delta=0;
 if(match.ranked){
   const s=c.season, expected=1/(1+10**((1200+(match.diff-.5)*600-s.rating)/400));
   const actual=match.place?(6-match.place)/5:match.res==='win'?1:match.res==='draw'?.5:0;
   const next=Math.max(0,Math.min(3000,s.rating+Math.round(32*(actual-expected))));delta=next-s.rating;s.rating=next;s.peak=Math.max(s.peak,next);s.played++;
 }
 c.recent.unshift({id:match.id,hero:match.hero,mode:match.mode,res:match.res,place:match.place||0,delta,ranked:!!match.ranked,kills:match.kills,deaths:match.deaths,assists:match.assists});
 c.recent.length=Math.min(20,c.recent.length);
 return {delta,rating:c.season.rating,ranked:!!match.ranked};
}
