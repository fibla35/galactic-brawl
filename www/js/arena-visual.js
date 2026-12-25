// Galactic Brawl 2.1: original art direction. No simulation or collision changes.
export const HERO_VISUAL_SCALE=1.16;
const palettes={
 crater:[0x465b6b,0x243b4c,0x7dceec,0x111f2a,'hex'],
 carriles:[0x4b514c,0x413b2b,0xe6b35a,0x1b2628,'industrial'],
 bunker:[0x95745d,0x644538,0xe8a26b,0x4d3025,'sand'],
 rio:[0x749eac,0x477387,0xb7ecf7,0x213a50,'ice'],
 jardin:[0x4c684c,0x304736,0x9dcc80,0x203729,'organic'],
 abierto:[0x344b68,0x222e56,0x6ee5e8,0x101b35,'circuit'],
 caldera:[0x625052,0x392c34,0xf5a060,0x2a181e,'fracture'],
 dunas:[0xa89369,0x7a6648,0xf4d098,0x4f3d2c,'sand'],
 geoda:[0x655776,0x3e345d,0xc0a1f2,0x211c38,'crystal'],
 avenida:[0x405265,0x25394a,0x77cde4,0x162533,'road'],
 nexo:[0x566776,0x2d4559,0x9bd5f7,0x162637,'orbital'],
 isla:[0x526d50,0x344c3c,0xc5d69c,0x254437,'organic'],
 lava:[0x645252,0x3b292f,0xffa65e,0x2d1820,'fracture'],
 oasis:[0xa59a70,0x6d7354,0x8dd1be,0x4b4d38,'sand'],
 arena_pulso:[0x394b60,0x24455c,0x6de9cf,0x132c38,'circuit'],
 arena_nexo:[0x566877,0x2c3c58,0x90b4f2,0x152438,'orbital'],
 arena_fisura:[0x6d597c,0x47385f,0xeab4ed,0x2c203b,'crystal'],
 titan_forge:[0x56554b,0x40392d,0xf5c775,0x242628,'industrial'],
 titan_helix:[0x4a6172,0x2a4256,0x83dfed,0x192a3c,'orbital'],
};
const themes={base:'crater',fabrica:'carriles',marte:'bunker',hielo:'rio',bosque:'jardin',neon:'abierto',volcan:'caldera',desierto:'dunas',cristal:'geoda',ciudad:'avenida',acero:'nexo',isla:'isla',bambu:'jardin',otono:'bunker',jungla:'geoda'};
const hex=n=>'#'+n.toString(16).padStart(6,'0');
const rgba=(n,a)=>'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';
const hash=(x,y,n)=>{let h=Math.imul(x+17,374761393)^Math.imul(y+71,668265263)^n;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;};
const lerp=(a,b,t)=>{const r=(s)=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t);return(r(16)<<16)|(r(8)<<8)|r(0);};
export const VISUAL_MAP_KEYS=Object.keys(palettes);
export function visualProfile(map,theme,profile){
 const key=palettes[map]?map:(themes[theme]||'crater');
 // The map's own identity wins in its native theme; explicit theme overrides remain respected.
 const native={crater:'base',carriles:'fabrica',bunker:'marte',rio:'hielo',jardin:'bosque',abierto:'neon',caldera:'volcan',dunas:'desierto',geoda:'cristal',avenida:'ciudad',nexo:'acero',isla:'isla',lava:'volcan',oasis:'desierto',arena_pulso:'neon',arena_nexo:'acero',arena_fisura:'cristal',titan_forge:'fabrica',titan_helix:'acero'};
 const [floor,shade,accent,outer,motif]=palettes[theme&&native[map]!==theme?(themes[theme]||key):key]||palettes.crater;
 return {...profile,floor,shade,accent,outer,motif,tech:['hex','industrial','circuit','road','orbital'].includes(motif)};
}
function line(g,pts,color,w){g.strokeStyle=color;g.lineWidth=w;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}
function poly(g,pts,col){g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();}
export function paintSurface(g,w,h,S,p,outer=false){
 // Broad material patches, sparse details, low contrast. One baked texture per arena.
 g.save();g.scale(S,S);g.fillStyle=hex(outer?p.outer:p.floor);g.fillRect(0,0,w,h);
 const base=outer?p.outer:p.floor, shade=outer?lerp(p.outer,0x000000,.2):p.shade, accent=p.accent;
 const step=outer?5:p.tech?3:4;
 for(let y=-step;y<h+step;y+=step)for(let x=-step;x<w+step;x+=step){
  const n=hash(x,y,p.seed),m=hash(x+5,y+7,p.seed);
  if(p.tech){
   const col=lerp(base,shade,.10+n*.15);
   g.fillStyle=hex(col);g.fillRect(x+.035,y+.035,step-.07,step-.07);
   const sh=rgba(0x101820,outer?.16:.23),hi=rgba(accent,outer?.035:.09);
   line(g,[[x+.04,y+step-.04],[x+.04,y+.04],[x+step-.04,y+.04]],hi,.035);
   line(g,[[x+.04,y+step-.04],[x+step-.04,y+step-.04],[x+step-.04,y+.04]],sh,.035);
   if(n>.50){
    const edge=.17, len=.37+m*.34;
    line(g,[[x+edge,y+edge+len],[x+edge,y+edge],[x+edge+len,y+edge]],rgba(accent,.13),.04);
    line(g,[[x+step-edge-len,y+step-edge],[x+step-edge,y+step-edge],[x+step-edge,y+step-edge-len]],rgba(accent,.10),.04);
   }
   if(!outer&&p.motif==='industrial'&&n>.66){for(let j=0;j<4;j++)line(g,[[x+.4+j*.16,y+step-.22],[x+.5+j*.16,y+step-.45]],rgba(accent,.21),.065);}
   if(!outer&&p.motif==='circuit'&&n>.55){line(g,[[x+.12,y+step*.5],[x+.78,y+step*.5],[x+1.12,y+step*.75],[x+step-.12,y+step*.75]],rgba(accent,.14),.04);}
   if(!outer&&p.motif==='orbital'&&n>.48){g.strokeStyle=rgba(accent,.11);g.lineWidth=.035;g.beginPath();g.arc(x+step*.5,y+step*.5,.7,Math.PI*.2,Math.PI*1.6);g.stroke();}
  } else {
   const cx=x+step*(.2+.65*n),cy=y+step*(.2+.65*m),r=step*(.6+n*.5);
   const grad=g.createRadialGradient(cx,cy,0,cx,cy,r);
   grad.addColorStop(0,rgba(shade,outer?.20:.36));grad.addColorStop(1,rgba(shade,0));
   g.fillStyle=grad;g.fillRect(cx-r,cy-r,r*2,r*2);
   if(p.motif==='fracture'||p.motif==='crystal'||p.motif==='ice'){
    const px=x+n*step,py=y+m*step;
    line(g,[[px-1.05,py-.38],[px-.38,py+.12],[px+.12,py-.06],[px+.72,py+.28]],rgba(shade,.27),.065);
    line(g,[[px-.38,py+.12],[px-.14,py+.56]],rgba(accent,.15),.035);
   }
   if(p.motif==='sand')for(let j=0;j<3;j++){g.strokeStyle=rgba(accent,.10);g.lineWidth=.032;g.beginPath();g.ellipse(cx+j*.16,cy+j*.17,1.08+j*.08,.32, .35,Math.PI*.15,Math.PI*.85);g.stroke();}
   if(p.motif==='organic')for(let j=0;j<3;j++){g.fillStyle=rgba(accent,.06);g.beginPath();g.ellipse(cx+j*.22,cy+j*.15,.26,.12,j,.0,Math.PI*2);g.fill();}
  }
 }
 // Sparse tiny wear marks on the whole surface, not high frequency noise.
 for(let i=0;i<Math.floor(w*h*(outer?1.6:4));i++){
  const x=hash(i,1,p.seed)*w,y=hash(i,2,p.seed)*h,r=hash(i,3,p.seed);
  g.fillStyle=rgba(r>.5?accent:shade,outer?.06:.12);g.fillRect(x,y,.035+r*.065,.028+r*.025);
 }
 if(!outer){
  const edge=g.createLinearGradient(0,0,w,0);edge.addColorStop(0,rgba(shade,.22));edge.addColorStop(.14,rgba(shade,0));edge.addColorStop(.86,rgba(shade,0));edge.addColorStop(1,rgba(shade,.22));g.fillStyle=edge;g.fillRect(0,0,w,h);
  if(p.motif==='road'){for(const dx of [-1,1]){g.setLineDash([.38,.8]);line(g,[[w/2+dx*3,0],[w/2+dx*3,h]],rgba(accent,.26),.05);g.setLineDash([]);}}
 }
 g.restore();
}
export function tacticalOrthoFrame({x,y,leadX=0,leadY=0,w,h,aspect,mode='tactica',zoom='normal'}){
 const z=({near:.88,normal:1,far:1.15})[zoom]||1, portrait=aspect<1;
 const scale=Math.max(.82,Math.min(1.12,.82+(h-19)*.015));
 const viewHeight=(portrait?18.4:13.3)*scale*z;
 const viewWidth=viewHeight*Math.max(.35,aspect);
 const half=viewWidth/2;
 // Keep full-width maps centered when possible, and track wide arenas.
 const cx0=half>=w/2?w/2:Math.max(half-.65,Math.min(w-half+.65,x+leadX*.55));
 const cx=Math.max(x-half*.79,Math.min(x+half*.79,cx0));
 const tilt=mode==='cenital'?0.20:.59,worldHalf=viewHeight*.5*Math.sqrt(1+tilt*tilt);
 const desired=y+leadY*.65-(portrait?.8:1.45);
 const min= Math.min(h/2,worldHalf-.65),max=Math.max(h/2,h-worldHalf+.65);
 // Keep the controlled hero inside the tactical safe region, even at spawn.
 const cy=Math.max(y-worldHalf*.55,Math.min(y+worldHalf*.70,Math.max(min,Math.min(max,desired))));
 return {cx,cy,height:25,back:25*tilt,lookY:cy,viewHeight,viewWidth};
}

// Physical-looking cover materials: consistent silhouettes, changeable surface only.
// Fixed walls are dark cold alloy; destructible cover uses a warm ceramic shell.
export function paintBarrier(g,p,breakable=false){
 const base=breakable?lerp(p.accent,0x77523c,.50):lerp(p.shade,0x83a0af,.35);
 const shell=breakable?lerp(base,0xffffff,.16):lerp(base,0xffffff,.17);
 const shade=lerp(base,0x101923,.42);
 g.fillStyle=hex(shade);g.fillRect(0,0,128,128);
 g.fillStyle=hex(base);g.fillRect(4,4,120,120);
 g.fillStyle=hex(shell);g.fillRect(8,8,112,112);
 g.fillStyle=hex(base);g.fillRect(14,14,100,100);
 g.strokeStyle=rgba(0xffffff,.14);g.lineWidth=2;g.strokeRect(15,15,98,98);
 g.fillStyle=hex(shade);g.fillRect(20,25,88,78);
 g.fillStyle=hex(lerp(base,shell,.5));g.fillRect(22,27,84,74);
 for(const x of [30,45,60,75,90]){g.fillStyle=rgba(shade,.32);g.fillRect(x,32,5,64);g.fillStyle=rgba(0xffffff,.11);g.fillRect(x+5,32,2,64);}
 for(const [x,y] of [[11,11],[117,11],[11,117],[117,117]]){
  g.fillStyle=hex(shade);g.beginPath();g.arc(x,y,3.8,0,Math.PI*2);g.fill();
  g.fillStyle=rgba(0xffffff,.36);g.fillRect(x-1,y-2,2,2);
 }
 if(breakable){
  g.fillStyle=rgba(shade,.86);g.fillRect(24,52,80,24);
  g.save();g.beginPath();g.rect(24,52,80,24);g.clip();
  for(let x=0;x<130;x+=23)poly(g,[[x,76],[x+10,76],[x+34,52],[x+24,52]],rgba(p.accent,.74));g.restore();
 }else{
  g.fillStyle=hex(shade);g.fillRect(37,13,54,9);g.fillStyle=rgba(p.accent,.78);g.fillRect(41,15,46,3);
  g.fillStyle=hex(shade);g.fillRect(37,106,54,9);g.fillStyle=rgba(p.accent,.55);g.fillRect(41,109,46,3);
 }
}
