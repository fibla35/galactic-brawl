import { T } from './sim.js';
// Only public objectives and characters visible to the player's team.
export function radarSnapshot(sim,me) {
  return sim.heroes.filter(h=>h.alive&&(h.team===me.team||h.vis[me.team])).map(h=>({x:h.x,y:h.y,self:h.id===me.id,ally:h.team===me.team,gems:h.gems||0}));
}
const cache=new WeakMap();
export function paintRadar(canvas,sim,me) {
  if(!canvas||!me)return;const ctx=canvas.getContext('2d');if(!ctx)return;
  const w=canvas.width,h=canvas.height,scale=Math.min((w-8)/sim.W,(h-8)/sim.H),ox=(w-sim.W*scale)/2,oy=(h-sim.H*scale)/2;
  let c=cache.get(sim);
  if(!c||c.w!==w||c.h!==h||c.tileRev!==sim.tileRevision) {
    const bg=document.createElement('canvas');bg.width=w;bg.height=h;const b=bg.getContext('2d');
    b.fillStyle='#061320';b.fillRect(0,0,w,h);b.fillStyle='#24384a';b.fillRect(ox,oy,sim.W*scale,sim.H*scale);
    for(let i=0;i<sim.tiles.length;i++){const t=sim.tiles[i],bush=sim.bush[i];if(t===T.FLOOR&&!bush)continue;
      b.fillStyle=t===T.METAL?'#788999':t===T.WALL?'#a58064':t===T.CRATE?'#d7b05c':t===T.WATER?'#183a58':bush?'#3d6457':'#24384a';
      b.fillRect(ox+i%sim.W*scale,oy+Math.floor(i/sim.W)*scale,scale+.2,scale+.2);}
    c={bg,w,h,tileRev:sim.tileRevision};cache.set(sim,c);
  }
  ctx.drawImage(c.bg,0,0);
  const point=(x,y,r,color,outline=false)=>{ctx.beginPath();ctx.arc(ox+x*scale,oy+y*scale,r,0,Math.PI*2);if(outline){ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();}else{ctx.fillStyle=color;ctx.fill();}};
  if(sim.storm){const S=sim.storm;point(S.x,S.y,S.r*scale,'#c686d9',true);}
  if(sim.zone){const z=sim.zone;if(z.next)point(z.next.x,z.next.y,z.r*scale,'#ffe085',true);point(z.x,z.y,z.r*scale,'#c9e8ff',true);}
  if(sim.titan)point(sim.titan.x,sim.titan.y,3.8,'#ffde72');
  if(sim.mode==='extraccion'){point(sim.mine.x,sim.mine.y,2.4,'#c38bfa');for(let i=0;i<sim.extractors.length;i++){const e=sim.extractors[i];if(e)point(e.x,e.y,3,i===me.team?'#78d8ff':'#ff8585',true);}}
  for(const a of radarSnapshot(sim,me)) {point(a.x,a.y,a.self?3.5:2.5,a.self?'#fff':a.ally?'#62d1ff':'#ff756e');if(a.self)point(a.x,a.y,4.7,'#8effb4',true);}
}
