// Original arena decoration. No game state, no collision, no dependencies.
const styles={
 crater:       ['base','panel',0x69beec,0x354858,'pylon',1.03],
 carriles:     ['fabrica','industrial',0xe8b354,0x514c38,'pylon',.95],
 bunker:       ['marte','sand',0xe3aa73,0x744b37,'rock',.96],
 rio:          ['hielo','ice',0x9de8ff,0x6a9ab8,'crystal',.91],
 jardin:       ['bosque','organic',0x9cc58a,0x444c36,'rock',1.04],
 abierto:      ['neon','circuit',0x77d6e8,0x293a5f,'pylon',1.0],
 caldera:      ['volcan','fracture',0xf48d4c,0x4c3435,'rock',.96],
 dunas:        ['desierto','sand',0xf2ce8b,0x907153,'rock',.95],
 geoda:        ['cristal','crystal',0xc7a3ff,0x4c3b70,'crystal',1.0],
 avenida:      ['ciudad','road',0x75b9e8,0x35384c,'pylon',.98],
 nexo:         ['acero','panel',0xa5d7ed,0x40596b,'pylon',1.0],
 isla:         ['isla','organic',0xc3d59b,0x52766d,'rock',1.03],
 lava:         ['volcan','fracture',0xf2a36a,0x523d3a,'rock',.94],
 oasis:        ['desierto','sand',0x9dcdc4,0x907c54,'rock',.98],
 arena_pulso:  ['neon','circuit',0x77f0d7,0x2a4662,'pylon',1.03],
 arena_nexo:   ['acero','orbital',0x86b9ff,0x47566c,'pylon',1.0],
 arena_fisura: ['cristal','crystal',0xf4a7de,0x5c476c,'crystal',1.0],
 titan_forge:  ['fabrica','industrial',0xffce68,0x565044,'pylon',.98],
 titan_helix:  ['acero','orbital',0x84e8f4,0x394d65,'pylon',1.0],
};
export const ARENA_STYLE_KEYS=Object.keys(styles);
export function arenaProfile(mapKey,theme){
 const own=styles[mapKey]||styles.crater;
 const p=own[0]===theme||!theme?own:Object.values(styles).find(x=>x[0]===theme)||own;
 const seed=[...mapKey].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0)|0,213);
 return {theme:p[0],motif:p[1],accent:p[2],base:p[3],shape:p[4],exposure:p[5],seed};
}
const hash=(x,y,n)=>{let h=Math.imul(x+17,374761393)^Math.imul(y+71,668265263)^n;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const rgba=(n,a)=>'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';
// Draw only in safe floor cells. All important areas are reserved for game indicators.
export function arenaDecals(g,sim,p,quality='media'){
 const W=sim.W,H=sim.H,tech=['panel','industrial','circuit','orbital','road'].includes(p.motif);
 const reserved=(x,y)=>sim.heroes.some(h=>Math.hypot(x-h.spawnX,y-h.spawnY)<1.4)||
  (sim.mode==='extraccion'&&Math.hypot(x-sim.mine.x,y-sim.mine.y)<3)||
  (sim.titan&&Math.abs(x-sim.titan.x)<2.2)||(sim.roundMode&&Math.hypot(x-W/2,y-H/2)<2);
 const path=(pts,col,width)=>{g.strokeStyle=col;g.lineWidth=width;g.beginPath();for(let i=0;i<pts.length;i++)i?g.lineTo(...pts[i]):g.moveTo(...pts[i]);g.stroke();};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,cx=x+.5,cy=y+.5;if(sim.tiles[i]!==0||sim.bush[i]||reserved(cx,cy))continue;
  const r=hash(x,y,p.seed),nearWall=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&[1,2].includes(sim.tiles[(y+dy)*W+x+dx]));
  if(nearWall){g.fillStyle='rgba(12,18,24,.10)';g.fillRect(x+.03,y+.03,.94,.94);}
  if(quality==='baja'&&r<.84||quality!=='baja'&&r<.68)continue;
  if(tech){
   const col=rgba(p.accent,.25);
   if(p.motif==='industrial'){for(let j=0;j<3;j++)path([[cx-.25+j*.16,cy+.18],[cx-.12+j*.16,cy-.18]],col,.06);}
   else if(p.motif==='circuit')path([[cx-.37,cy+.16],[cx-.12,cy+.16],[cx+.08,cy-.14],[cx+.35,cy-.14]],col,.035);
   else if(p.motif==='road')path([[cx-.28,cy],[cx+.28,cy]],col,.045);
   else if(p.motif==='orbital'){g.strokeStyle=col;g.lineWidth=.035;g.beginPath();g.arc(cx,cy,.27,Math.PI*.2,Math.PI*1.25);g.stroke();}
   else {path([[cx-.3,cy+.22],[cx-.3,cy-.22],[cx+.3,cy-.22]],col,.04);g.fillStyle=col;g.fillRect(cx+.19,cy+.17,.11,.08);}
  }else{
   const col=rgba(p.accent,.20),dark='rgba(24,18,24,.16)';
   if(p.motif==='organic'||p.motif==='sand'){
    for(let j=0;j<3;j++){g.fillStyle=j%2?dark:col;g.beginPath();g.ellipse(cx+(hash(j,y,p.seed)-.5)*.6,cy+(hash(x,j,p.seed)-.5)*.6,.08+r*.07,.04,.45,0,Math.PI*2);g.fill();}
   }else{path([[cx-.3,cy-.17],[cx-.07,cy+.02],[cx+.23,cy+.24]],dark,.055);path([[cx-.07,cy+.02],[cx+.03,cy-.25]],col,.04);}
  }
 }
}
// Decorative scenery positions lie entirely outside the collision rectangle.
export function arenaScenery(w,h,p,quality='media'){
 const out=[],step=quality==='baja'?6:quality==='alta'?3.1:4.2;
 for(let d=2;d<h-2;d+=step)for(const side of [-1,1]){
  const r=hash(Math.round(d*10),side,p.seed),x=side<0?-2.4-r*1.3:w+2.4+r*1.3;
  out.push({x,z:d,scale:.55+r*.55,height:.55+r*.7,angle:r*6.28,variant:r>.6?1:0});
 }
 for(let d=2;d<w-2;d+=step){const r=hash(Math.round(d*11),-2,p.seed);out.push({x:d,z:-2.7-r,scale:.65+r*.55,height:.65+r*.75,angle:r*6.28,variant:r>.6?1:0});}
 return out;
}
// Static tactical preview: no hero positions or fog information beyond the layout.
export function paintMapPreview(canvas,map,mode){
 const g=canvas?.getContext('2d');if(!g||!map)return;
 const W=map.rows[0].length,H=map.rows.length,w=canvas.width,h=canvas.height;
 const u=Math.min((w-10)/W,(h-10)/H),ox=(w-W*u)/2,oy=(h-H*u)/2;
 g.fillStyle='#0b1725';g.fillRect(0,0,w,h);
 const colors={'.':'#294354',X:'#8496a7','#':'#a78160',b:'#376653',w:'#20476b',c:'#e5b35b',M:'#294354',E:'#8496a7'};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const c=map.rows[y][x];g.fillStyle=colors[c]||colors['.'];
  if(mode==='extraccion'&&c==='M')g.fillStyle='#c386f5';
  if(mode==='extraccion'&&c==='E')g.fillStyle=y<H/2?'#ee8989':'#79caff';
  g.fillRect(ox+x*u,oy+y*u,u+.15,u+.15);
 }
 if(mode==='titan'){g.strokeStyle='#e7c56d';g.lineWidth=1.5;g.setLineDash([3,3]);g.beginPath();g.moveTo(ox+W*u/2,oy+2.5*u);g.lineTo(ox+W*u/2,oy+(H-2.5)*u);g.stroke();g.setLineDash([]);}
 if(mode==='zona'){g.strokeStyle='#ffe2a0';g.lineWidth=1.3;g.beginPath();g.arc(ox+W*u/2,oy+H*u/2,2.75*u,0,Math.PI*2);g.stroke();}
 // Map shortcuts are visible on the preview, including their mirrored counterparts.
 const pt=(x,y)=>[ox+x*u,oy+y*u], flip=(x,y)=>[W-1-x,H-1-y];
 const dot=(x,y,color,r)=>{g.fillStyle=color;g.beginPath();g.arc(...pt(x,y),r,0,Math.PI*2);g.fill();};
 for(const [x,y,dx,dy] of map.pads||[]){
  for(const [a,b,vx,vy] of [[x,y,dx,dy],[...flip(x,y),-dx,-dy]]){
   const [px,py]=pt(a+.5,b+.5),n=Math.max(2.4,u*.8);
   g.fillStyle='#78f5ed';g.beginPath();g.moveTo(px+vx*n,py+vy*n);g.lineTo(px-vx*n*.45-vy*n*.55,py-vy*n*.45+vx*n*.55);g.lineTo(px-vx*n*.45+vy*n*.55,py-vy*n*.45-vx*n*.55);g.closePath();g.fill();
  }
 }
 for(const [x,y,xx,yy] of map.tps||[]){
  const [a,b]=flip(x,y),[c,d]=flip(xx,yy);
  for(const [i,j,k,l] of [[x,y,xx,yy],[a,b,c,d]]){
   g.strokeStyle='#c9a0ff';g.lineWidth=.8;g.setLineDash([2,2]);g.beginPath();g.moveTo(...pt(i+.5,j+.5));g.lineTo(...pt(k+.5,l+.5));g.stroke();g.setLineDash([]);
   dot(i+.5,j+.5,'#c9a0ff',1.8);dot(k+.5,l+.5,'#c9a0ff',1.8);
  }
 }
 if(map.ffa){for(const [x,y] of map.spawns)dot(x,y,'#f9efce',Math.max(1.7,u*.4));}
 else{const count=mode==='duelo'?1:mode==='parejas'?2:3;
  for(const team of [0,1])for(let i=0;i<count;i++){
   const spacing=map.round||map.titanOnly?2.5:2,off=i===0?0:i===1?-spacing:spacing,y=team===0?H-(map.round||map.titanOnly?2.5:1.5):(map.round||map.titanOnly?2.5:1.5);
   dot(W/2+off*(team===0?1:-1),y,team===0?'#57bbff':'#ff838a',Math.max(1.6,u*.35));
  }
 }
}
