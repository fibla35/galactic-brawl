import {HEROES, MODES, MAPS} from './data.js';
export const SAVE_KEY='gb_save_v1', BACKUP_KEY=SAVE_KEY+'_backup';
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const n=v=>Number.isFinite(v)?Math.max(0,Math.floor(v)):0;
const defaults=()=>({trophies:0,hero:'vega',heroTro:{},mastery:{},wins:0,played:0,style:null,opts:{},armor:{}});
const valid=v=>obj(v)&&Object.hasOwn(v,'hero')&&Object.hasOwn(v,'trophies')&&typeof v.hero==='string'&&Number.isFinite(v.trophies);
export function normalizeSave(src){
 const s={...defaults(),...src};
 if(!HEROES[s.hero])s.hero='vega';
 for(const key of ['trophies','coins','wins','played','streak','bestStreak'])s[key]=n(s[key]);
 for(const key of ['heroTro','mastery','opts','armor','skinsBought','killers'])if(!obj(s[key]))s[key]={};
 for(const [k,v] of Object.entries(s.heroTro))if(!HEROES[k])delete s.heroTro[k];else s.heroTro[k]=n(v);
 for(const [k,v] of Object.entries(s.mastery)){if(!HEROES[k]||!obj(v))delete s.mastery[k];else s.mastery[k]={...v,kills:n(v.kills),gems:n(v.gems),wins:n(v.wins)};}
 if(s.daily&&(!obj(s.daily)||!Array.isArray(s.daily.missions)||s.daily.missions.some(m=>!obj(m)||!Number.isFinite(m.goal)||m.goal<=0||!Number.isFinite(m.prog)||typeof m.stat!=='string'||!Number.isFinite(m.reward))))delete s.daily;
 if(s.weekly&&(!obj(s.weekly)||!Array.isArray(s.weekly.modes)))delete s.weekly;
 if(s.nemesis&&(!obj(s.nemesis)||!HEROES[s.nemesis.hero]))delete s.nemesis;
 if(s.competitive&&(!obj(s.competitive)||!obj(s.competitive.total)||!obj(s.competitive.heroes)||!obj(s.competitive.modes)||!Array.isArray(s.competitive.recent)))delete s.competitive;
 if(s.opts.oQ&&!['auto','baja','media','alta'].includes(s.opts.oQ))delete s.opts.oQ;
 if(s.opts.autoQ&&!['baja','media','alta'].includes(s.opts.autoQ))delete s.opts.autoQ;
 if(s.opts.oMode&&!MODES[s.opts.oMode])delete s.opts.oMode;
 if(s.opts.oLay&&s.opts.oLay!=='rand'&&!MAPS[s.opts.oLay])delete s.opts.oLay;
 if(s.opts.oFps&&!['30','60'].includes(String(s.opts.oFps)))delete s.opts.oFps;
 for(const k of ['vMusic','vSfx'])if(s.opts[k]!==undefined)s.opts[k]=Math.max(0,Math.min(100,Number(s.opts[k])||0));
 if(s.style&&(!obj(s.style)||!['agr','bush','greed'].every(k=>Number.isFinite(s.style[k]))))s.style=null;
 if(!Array.isArray(s.favorites))s.favorites=[];s.favorites=[...new Set(s.favorites.filter(k=>HEROES[k]))];
 return s;
}
function decode(raw){try{const x=JSON.parse(raw);return valid(x)?x:null;}catch{return null;}}
export function loadSave(storage){
 try{const a=storage.getItem(SAVE_KEY),b=storage.getItem(BACKUP_KEY),p=decode(a),q=decode(b);return {save:normalizeSave(p||q||defaults()),recovered:!p&&!!q,invalid:!p&&!q&&(!!a||!!b)};}
 catch{return {save:normalizeSave(defaults()),unavailable:true};}
}
export function writeSave(storage,save){
 try{const raw=JSON.stringify(save),prev=storage.getItem(SAVE_KEY);if(prev===raw)return true;
  if(decode(prev)){try{storage.setItem(BACKUP_KEY,prev);}catch{}}
  storage.setItem(SAVE_KEY,raw);return storage.getItem(SAVE_KEY)===raw;
 }catch{return false;}
}
