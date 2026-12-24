// Galactic Brawl — datos del juego (mapa, héroes, mejoras, eventos)
// Unidades: 1 = una casilla. Tiempos en segundos.

// Mapas (19 x 31). Se escribe la mitad de arriba (15 filas) + la fila central, y se gira 180° para el otro equipo:
// así los dos lados son exactamente iguales.
// . suelo · X muro de metal (irrompible) · # muro rompible · w agua (se cruza a mitad de velocidad; las balas pasan por encima)
// b hierba alta · c caja de mejoras · M mina de cristales · E extractor (base)
const pad = (r, i) => (i === 9 ? 'c' : '.') + r + '.'; // fila 9: caja de mejoras en el flanco
const mk = (top, mid) => { const T2 = top.map(pad), M2 = '.' + mid + '.'; return [...T2, M2, ...T2.slice().reverse().map(r => r.split('').reverse().join(''))]; };
export const MAPS = {
  crater: { theme: 'base', name: 'Cráter de Cristal', tip: 'Equilibrado: cobertura media, hierba en los flancos y muros que se abren.', gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'bb...............bb', 'b.....#.....#.....b', '......#.....#......', '..XX...........XX..',
    '..XX....bbb....XX..', '.......bbbbb.......', 'bb..#.........#..bb', 'bb..#..c...c..#..bb', 'bbb.....###.....bbb',
    '...................', '..##...........##..', '..##.....b.....##..', 'bb.....X...X.....bb', 'bbb....X...X....bbb',
  ], 'bbb..##..M..##..bbb') },
  carriles: { theme: 'fabrica', name: 'Tres Carriles', tip: 'Dos muros largos parten el mapa. Plataformas de salto en los carriles laterales para llegar rápido al centro.', pads: [[4, 26, 0, -1, 5], [16, 26, 0, -1, 5]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'bb...............bb', '.....#.......#.....', '.....X.......X.....', '..b..X..#.#..X..b..',
    '..b..X.......X..b..', 'bbb..X..c.c..X..bbb', 'bbb..X.......X..bbb', '.....X...b...X.....', '..#..X..bbb..X..#..',
    '..#.....bbb.....#..', '...................', 'bb.......X.......bb', 'bb...............bb', '.....#...#...#.....',
  ], 'bb..##...M...##..bb') },
  bunker: { theme: 'marte', name: 'Búnker', tip: 'Pasillos de muros rompibles. El teletransporte cruza tu lado de flanco a flanco.', tps: [[1, 20, 19, 20]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'b.................b', '...###.......###...', '...#...........#...', '...#..##...##..#...',
    'b.....#.....#.....b', 'bb....#..c..#....bb', '..###.........###..', '....#...###...#....', '.c..#...#.#...#..c.',
    '........#.#........', '..##...........##..', '..#..b...X...b..#..', 'bb...bb.....bb...bb', 'bb.....##.##.....bb',
  ], 'b...X....M....X...b') },
  rio: { theme: 'hielo', name: 'Línea Rota', tip: 'Dos líneas de muros rodean la mina. Los teletransportes de los flancos te cuelan al otro lado.', tps: [[1, 19, 1, 11]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'bb...............bb', '.....#.......#.....', '..X.....bbb.....X..', '..X.....bbb.....X..',
    '.......#...#.......', 'bb...c.......c...bb', 'bbb.............bbb', '.....XX.....XX.....', '.......b...b.......',
    '..#.....#.#.....#..', '.......X...X.......', '####..###.###..####', '.....b.......b.....', 'bb.....#...#.....bb',
  ], 'bb.......M.......bb') },
  jardin: { theme: 'bosque', name: 'Jardín de Emboscadas', tip: 'Mucha hierba y poca visión: ideal para asesinos; la mina está rodeada de hierba.', gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bb......XEX......bb', 'b.................b', 'b....bb.....bb....b', '.....b...#...b.....', '..bb...........bb..',
    '..bb...X...X...bb..', '.......X.c.X.......', 'b...#.........#...b', 'bb.....bb.bb.....bb', 'b......bb.bb......b',
    '...#...........#...', '..b..X.......X..b..', '.bb..X...b...X..bb.', '........bbb........', 'b...##.......##...b',
  ], 'bbb.....bMb.....bbb') },
  abierto: { theme: 'neon', name: 'Campo Abierto', tip: 'Casi sin cobertura: manda el alcance. Las plataformas de salto te acercan de golpe.', pads: [[6, 26, 0, -1, 5], [14, 26, 0, -1, 5]], gold: [[3.5, 15.5], [17.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', '...................', '...................', '....X.........X....', '...................',
    '........###........', '..c.............c..', '...................', 'bb.....X...X.....bb', '...................',
    '....##.......##....', '...................', '.........X.........', '..bb...........bb..', '...................',
  ], 'XX.......M.......XX') },
  caldera: { theme: 'volcan', name: 'Caldera', tip: 'Un anillo de roca de lava protege la mina. Dos pasillos laterales y plataformas para saltar al centro.', pads: [[5, 25, 0, -1, 5], [15, 25, 0, -1, 5]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'b.................b', '...XXX.......XXX...', '...X...........X...', '.......#####.......', 'bb...............bb', 'bb..X...b.b...X..bb', '....X..bbbbb..X....', '....X...b.b...X....', '..##...........##..', '.........X.........', 'XX...#.......#...XX', '.....#..bbb..#.....', 'bb.......#.......bb', 'bbb.............bbb',
  ], 'bb.XX....M....XX.bb') },
  dunas: { theme: 'desierto', name: 'Dunas Abiertas', tip: 'Terreno abierto con rocas sueltas. Los teletransportes de los flancos te llevan al otro lado de tu campo.', tps: [[1, 22, 19, 22]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', '...................', '..X.............X..', '.......#...#.......', '...................', '....bb...X...bb....', '....bb.......bb....', '...................', '..#....#...#....#..', '...................', '.......X...X.......', 'bb.......c.......bb', 'bb...............bb', '.....#.......#.....', '...................',
  ], '...X.....M.....X...') },
  geoda: { theme: 'cristal', name: 'Geoda', tip: 'La mina está dentro de una geoda: dos entradas por los lados y muros que se rompen para abrir camino.', gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', 'bb...............bb', '.....X.......X.....', '.....X...b...X.....', '..#.....bbb.....#..', '..#.............#..', '.......XX.XX.......', 'bb.....X...X.....bb', 'bb...............bb', '.....b.......b.....', '...XX....#....XX...', '.........#.........', '..b...##...##...b..', '..b.............b..', 'bbb....#####....bbb',
  ], 'bb...#...M...#...bb') },
  avenida: { theme: 'ciudad', name: 'Avenida Neón', tip: 'Dos avenidas largas separadas por edificios. Plataformas de salto al final de cada avenida.', pads: [[3, 25, 0, -1, 6], [17, 25, 0, -1, 6]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', '...................', '..b.....#.#.....b..', '..b..XX.....XX..b..', '.....XX.....XX.....', '.........c.........', 'bb.......#.......bb', '.....XX.....XX.....', '.....XX..b..XX.....', '..#......b......#..', '...................', 'bb...X.......X...bb', '.....X...#...X.....', '..........#........', 'b.................b',
  ], 'b....##..M..##....b') },
};
MAPS.nexo = { theme: 'acero', name: 'Nexo Orbital', tip: 'Tres rutas, coberturas destructibles y saltos laterales para rodear el objetivo.', pads: [[3, 25, 0, -1, 5], [17, 25, 0, -1, 5]], gold: [[2.5, 15.5], [18.5, 15.5]], rows: mk([
    'bbb.....XEX.....bbb', '...................', '...##.........##...', '.....X.......X.....', '.....X.......X.....', '..b..X..c.c..X..b..', '..b.............b..', '.......##.##.......', '..X.............X..', '..X.....bbb.....X..', '.....#.......#.....', '.....#.......#.....', 'bb.......X.......bb', '......#.....#......', '..........#........',
  ], 'bb...#...M...#...bb') };
// Supervivencia: isla hexagonal (37x31), 6 jugadores, cada uno en su lado a la misma distancia del centro
MAPS.isla = { theme: 'isla', name: 'Isla Hexagonal', ffa: true, tip: 'Todos contra todos. Rompe cajas escondidas en la hierba para curarte y ganar poder. La tormenta se cierra hacia el centro.', spawns: [[30.5, 22.5], [18.5, 29.5], [6.5, 22.5], [6.5, 8.5], [18.5, 1.5], [30.5, 8.5]], rows: ["wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww", "wwwwwwwww............bc.....wwwwwwwww", "wwwwwwwww......X............wwwwwwwww", "wwwwwwww........##..........#wwwwwwww", "wwwwwwwwb....bc.....X........wwwwwwww", "wwwwwwwcb.....b...#.......b.X.wwwwwww", "wwwwww..........##.##bc.bcb....wwwwww", "wwwwww......c.....cb.b...b.#...wwwwww", "wwwww.....X.b......b........#...wwwww", "wwwww..X...#....X...b....#......wwwww", "wwww...#..#...b..b..b.X...#.....bwwww", "wwww.X.#.#.bc.b..b.X....bb.#X...cwwww", "www......#.....X.#b.#.b..c.#......www", "ww....bc.....bb..b.b.......b.......ww", "ww....bb....X..#b...b.Xbb..bc......ww", "w..............b..M..b..............w", "ww......cb..bbX.b...b#..X....bb....ww", "ww.......b.......b.b..bb.....cb....ww", "www......#.c..b.#.b#.X.....#......www", "wwwwc...X#.bb....X.b..b.cb.#.#.X.wwww", "wwwwb.....#...X.b..b..b...#..#...wwww", "wwwww......#....b...X....#......wwwww", "wwwww..X#........b......b.X.....wwwww", "wwwwww...#.b...b.bc.....c......wwwwww", "wwwwww....bcb.cb##.##..........wwwwww", "wwwwwww.X.b.......#...b.....bcwwwwwww", "wwwwwwww........X.....cb....bwwwwwwww", "wwwwwwww#..........##........wwwwwwww", "wwwwwwwww............X......wwwwwwwww", "wwwwwwwww.....cb............wwwwwwwww", "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww"] };
MAPS.lava = { theme: 'volcan', name: 'Caldera Hexagonal', ffa: true, tip: 'Isla de basalto entre ríos de lava. Rocas para cubrirse y cajas en la hierba.', spawns: [[30.5, 22.5], [17.5, 29.5], [6.5, 22.5], [6.5, 8.5], [19.5, 1.5], [30.5, 8.5]], rows: ["wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww", "wwwwwwwww.........w.....X#..wwwwwwwww", "wwwwwwwwwX.#......w......#..wwwwwwwww", "wwwwwwww.....................wwwwwwww", "wwwwwwww...##...........#....wwwwwwww", "wwwwwwwX....#XX....##.........wwwwwww", "wwwwww.......X.X.#bbc...X......wwwwww", "wwwwww.........bb#......X......wwwwww", "wwwww.b...#....#cb......X.....b.wwwww", "wwwww..b..#c..bX#cXb.b.#b#...b..wwwww", "wwww......bb..b....bXX#c##b.....Xwwww", "wwww..........bXbcbbXbbc..b#.....wwww", "www......###.Xb.....bc.X..bc#.....www", "ww.......XbccXbb......bb..........Xww", "ww.....XX.##..c......b.bb.....#..#.ww", "w..#.##.X..bXXb...M...bXXb..X.##.#..w", "ww.#..#.....bb.b......c..##.XX.....ww", "wwX..........bb......bbXccbX.......ww", "www.....#cb..X.cb.....bX.###......www", "wwww.....#b..cbbXbbcbXb..........wwww", "wwwwX.....b##c#XXb....b..bb......wwww", "wwwww..b...#b#.b.bXc#Xb..c#..b..wwwww", "wwwww.b.....X......bc#....#...b.wwwww", "wwwwww......X......#bb.........wwwwww", "wwwwww......X...cbb#.X.X.......wwwwww", "wwwwwww.........##....XX#....Xwwwwwww", "wwwwwwww....#...........##...wwwwwwww", "wwwwwwww.....................wwwwwwww", "wwwwwwwww..#......w......#.Xwwwwwwwww", "wwwwwwwww..#X.....w.........wwwwwwwww", "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww"] };
MAPS.oasis = { theme: 'desierto', name: 'Oasis Hexagonal', ffa: true, tip: 'Desierto con charcas. Mucho muro rompible: abre caminos.', spawns: [[30.5, 22.5], [18.5, 29.5], [6.5, 22.5], [6.5, 8.5], [17.5, 1.5], [30.5, 8.5]], rows: ["wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww", "wwwwwwwww.....w.....X.b.b...wwwwwwwww", "wwwwwwwww...c.........b.....wwwwwwwww", "wwwwwwwwcb.bbb..###..bb..bc..wwwwwwww", "wwwwwwwwb.......##bbb#...bb.wwwwwwwww", "wwwwwwwb.b......#b...........wwwwwwww", "wwwwww.X.b....Xb...cb..........wwwwww", "wwwwww....#..##b.......#X..#...wwwwww", "wwwww.....b.....X.cb.#.#bb##....wwwww", "wwwww...#b.b.#..XX.b#...b.bb#..Xwwwww", "wwww....b..c..#.X.....X.X...b....wwww", "wwwww..##b..cb..#....XXX..c.b.b..wwww", "wwww....##...........#..cbb.##.bbcwww", "ww.......bbXXX..........b........b.ww", "ww..cb..XXb.XX#..........##........ww", "w...bb...#........M........#...bb...w", "ww........##..........#XX.bXX..bc..ww", "ww.b........b..........XXXbb.......ww", "wwwcbb.##.bbc..#...........##....wwww", "wwww..b.b.c..XXX....#..bc..b##..wwwww", "wwww....b...X.X.....X.#..c..b....wwww", "wwwww...#bb.b...#b.XX..#.b.b#...wwwww", "wwwww....##bb#.#.bc.X.....b.....wwwww", "wwwwww...#..X#.......b##..#....wwwwww", "wwwwww..........bc...bX....b.Xbwwwwww", "wwwwwwww...........b#......b.bwwwwwww", "wwwwwwwww.bb...#bbb##.......bwwwwwwww", "wwwwwwww..cb..bb..###..bbb.bcwwwwwwww", "wwwwwwwww.....b.........c...wwwwwwwww", "wwwwwwwww...b.b.X.....w.....wwwwwwwww", "wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww"] };
// Arenas competitivas simétricas, con coberturas permanentes y rutas alternativas.
function competitiveMap(name,theme,w,h,kind,variant,tip) {
  const rows=Array.from({length:Math.floor(h/2)},()=>Array(w).fill('.'));
  const c=Math.floor(w/2);
  for(let y=4;y<rows.length-1;y++){
    const d=variant===0?3:variant===1?4:5;
    if(y%4===0 || (variant===2&&y%4===1)) for(const x of [c-d,c+d]) rows[y][x]='X';
    if(y%4===2) for(const x of [2,3,w-4,w-3]) rows[y][x]='b';
    if(kind==='round'&&variant===1&&y%5===0) rows[y][c]='X';
  }
  const top=rows.map(r=>r.join('')), mid=Array(w).fill('.');mid[c]='M';
  if(kind==='round'&&variant!==1){mid[c-3]='X';mid[c+3]='X';}
  return {name,theme,[kind]:true,tip,rows:[...top,mid.join(''),...top.slice().reverse().map(r=>[...r].reverse().join(''))]};
}
MAPS.arena_pulso=competitiveMap('Arena Pulso','neon',15,19,'round',0,'Arena cerrada: cobertura corta y enfrentamientos rápidos.');
MAPS.arena_nexo=competitiveMap('Anillo Orbital','acero',17,21,'round',1,'Cobertura central, flancos abiertos y rutas alternativas.');
MAPS.arena_fisura=competitiveMap('Fisura de Cristal','cristal',19,23,'round',2,'Arena más amplia, con espacio para flanqueos y tiradores.');
MAPS.titan_forge=competitiveMap('Corredor de Asedio','fabrica',19,27,'titanOnly',1,'Ruta de escolta despejada y refugios a ambos lados.');
MAPS.titan_helix=competitiveMap('Eje Helix','acero',21,29,'titanOnly',2,'Escolta por el eje central; usa los flancos para recuperar terreno.');
export const MAP_KEYS = Object.keys(MAPS).filter(k => !MAPS[k].ffa&&!MAPS[k].round&&!MAPS[k].titanOnly);
export const FFA_MAPS = Object.keys(MAPS).filter(k => MAPS[k].ffa);
export const ROUND_MAP_KEYS=Object.keys(MAPS).filter(k=>MAPS[k].round);
export const TITAN_MAP_KEYS=Object.keys(MAPS).filter(k=>MAPS[k].titanOnly);
export function mapKeysForMode(mode){return mode==='super'?FFA_MAPS:mode==='titan'?TITAN_MAP_KEYS:['duelo','parejas','asalto'].includes(mode)?ROUND_MAP_KEYS:MAP_KEYS;}
export const MAP_ROWS = MAPS.crater.rows;
export const MAP_NAME = MAPS.crater.name;
export const MAP_W = 21, MAP_H = 31;

export const TEAM_SPAWNS = [
  [[10.5, 29.5], [8.5, 29.5], [12.5, 29.5]], // azul (abajo)
  [[10.5, 1.5], [12.5, 1.5], [8.5, 1.5]],    // rojo (arriba)
];

export const FACTIONS = {
  res: { name: 'La Resistencia', short: 'Resistencia', color: '#4fa3ff', mech: 'Despliega torretas y equipo' },
  volt: { name: 'Voltempire', short: 'Voltempire', color: '#ffb02e', mech: 'Sin munición: barra de calor' },
  azk: { name: 'Azorks', short: 'Azorks', color: '#9b5cff', mech: 'Mutan al eliminar y al recoger cristales' },
};

export const HEROES = {
  vega: {
    name: 'Vega', faction: 'res', role: 'Tirador', hp: 3100, speed: 2.45,
    ammoMode: 'ammo', reload: 1.25, atkCd: 0.42,
    attack: { kind: 'burst', n: 3, gap: 3, speed: 18, range: 8.5, dmg: 420, r: 0.17 },
    super: { kind: 'grenade', name: 'Granada de racimo', range: 7, radius: 1.9, dmg: 1500, flight: 0.7 },
    gadget: { kind: 'turret', name: 'Torreta', cd: 14 },
    superNeed: 3400,
    desc: 'Ráfaga de 3 balas a larga distancia; si las 3 aciertan, la última hace +60 % de daño. Súper: granada que salta muros y los rompe.',
  },
  bastion: {
    name: 'Bastión', faction: 'volt', role: 'Tanque', hp: 5000, speed: 2.3,
    ammoMode: 'heat', heatPerShot: 30, atkCd: 0.5,
    attack: { kind: 'spread', n: 5, speed: 14, range: 4.2, dmg: 238, r: 0.16 },
    super: { kind: 'dash', name: 'Embestida', range: 5, dmg: 1000, time: 0.33 },
    gadget: { kind: 'shield', name: 'Escudo', cd: 13, time: 3 },
    superNeed: 3000,
    desc: 'Escopeta de 5 perdigones. Súper: embestida que golpea, empuja y atraviesa muros rompibles.',
  },
  zyrr: {
    name: 'Zyrr', faction: 'azk', role: 'Control', hp: 3400, speed: 2.4,
    ammoMode: 'ammo', reload: 1.55, atkCd: 0.5,
    attack: { kind: 'orb', speed: 11.5, range: 7.5, dmg: 950, r: 0.38 },
    super: { kind: 'well', name: 'Pozo gravitatorio', range: 7, radius: 2.4, dps: 280, time: 3, flight: 0.6 },
    gadget: { kind: 'blink', name: 'Salto psíquico', cd: 11, dist: 3.5 },
    superNeed: 2800,
    desc: 'Orbe psíquico lento que atraviesa enemigos. Súper: pozo que atrae y frena.',
  },
  muralla: {
    name: 'Muralla', faction: 'res', role: 'Tanque', hp: 6000, speed: 2.25,
    ammoMode: 'ammo', reload: 1.5, atkCd: 0.55,
    attack: { kind: 'slug', speed: 14.5, range: 5.2, dmg: 960, r: 0.24 },
    super: { kind: 'wall', name: 'Muro de escudos', range: 2, hp: 2600, time: 7 },
    gadget: { kind: 'shield', name: 'Escudo', cd: 13, time: 3 },
    superNeed: 3200,
    desc: 'Bala de plasma pesada a media distancia. Súper: levanta un muro de 3 bloques delante de ti.',
  },
  sombra: {
    name: 'Sombra', faction: 'res', role: 'Asesino', hp: 3300, speed: 2.8,
    ammoMode: 'ammo', reload: 1.25, atkCd: 0.35,
    attack: { kind: 'burst', n: 2, gap: 2, speed: 18, range: 5.2, dmg: 500, r: 0.12 },
    super: { kind: 'dash', name: 'Salto letal', range: 4.6, dmg: 1400, time: 0.28 },
    gadget: { kind: 'stealth', name: 'Camuflaje', cd: 12, time: 3 },
    superNeed: 2600,
    desc: 'Rápida. Doble disparo corto. Súper: salto que atraviesa enemigos. Gadget: invisible 3 s.',
  },
  medica: {
    name: 'Médica', faction: 'res', role: 'Apoyo', hp: 3700, speed: 2.45,
    ammoMode: 'ammo', reload: 1.35, atkCd: 0.45,
    attack: { kind: 'medbolt', speed: 13, range: 7, dmg: 680, heal: 480, r: 0.2 },
    super: { kind: 'healzone', name: 'Zona médica', range: 6.5, radius: 2.3, hps: 580, time: 4, flight: 0.6 },
    gadget: { kind: 'medkit', name: 'Botiquín', cd: 14, heal: 1200, r: 3 },
    superNeed: 3000,
    desc: 'Su rayo daña a los rivales y cura a los aliados que atraviesa. Súper: zona que cura.',
  },
  cerrojo: {
    name: 'Cerrojo', faction: 'res', role: 'Control', hp: 3100, speed: 2.4,
    ammoMode: 'ammo', reload: 1.7, atkCd: 0.6,
    attack: { kind: 'lob', speed: 10, range: 6.2, dmg: 570, radius: 1.15, flight: 0.7 },
    super: { kind: 'minefield', name: 'Campo de minas', range: 6.5, radius: 1.8, flight: 0.7 },
    gadget: { kind: 'mine', name: 'Mina', cd: 9 },
    superNeed: 2900,
    desc: 'Bombas que saltan por encima de los muros. Súper: 5 minas que frenan y explotan.',
  },
  riel: {
    name: 'Riel', faction: 'volt', role: 'Tirador', hp: 2700, speed: 2.4,
    ammoMode: 'heat', heatPerShot: 45, atkCd: 0.75,
    attack: { kind: 'rail', speed: 30, range: 10, dmg: 760, r: 0.11, pierce: true },
    super: { kind: 'railburst', name: 'Disparo cargado', range: 12, dmg: 2100 },
    gadget: { kind: 'blink', name: 'Propulsores', cd: 11, dist: 3.2 },
    superNeed: 3600,
    desc: 'Rayo larguísimo que atraviesa enemigos. Súper: disparo cargado que rompe muros.',
  },
  cuchilla: {
    name: 'Cuchilla', faction: 'volt', role: 'Asesino', hp: 3200, speed: 2.8,
    ammoMode: 'heat', heatPerShot: 30, atkCd: 0.42,
    attack: { kind: 'saw', speed: 15, range: 5, dmg: 690, r: 0.2, bounce: 1 },
    super: { kind: 'dash', name: 'Torbellino', range: 4.8, dmg: 1350, time: 0.3 },
    gadget: { kind: 'blink', name: 'Salto', cd: 9, dist: 3 },
    superNeed: 2700,
    desc: 'Discos sierra que rebotan en el metal. Súper: torbellino que atraviesa enemigos.',
  },
  chispa: {
    name: 'Chispa', faction: 'volt', role: 'Apoyo', hp: 3600, speed: 2.35,
    ammoMode: 'heat', heatPerShot: 28, atkCd: 0.45,
    attack: { kind: 'medbolt', speed: 15.5, range: 6.5, dmg: 610, heal: 500, r: 0.2 },
    super: { kind: 'healzone', name: 'Estación de reparación', range: 6, radius: 2.4, hps: 560, time: 4.5, flight: 0.6 },
    gadget: { kind: 'medkit', name: 'Kit de reparación', cd: 14, heal: 1300, r: 3 },
    superNeed: 3000,
    desc: 'Rayo reparador: daña rivales y repara aliados. Súper: estación que cura en zona.',
  },
  iman: {
    name: 'Imán', faction: 'volt', role: 'Control', hp: 3700, speed: 2.35,
    ammoMode: 'heat', heatPerShot: 34, atkCd: 0.55,
    attack: { kind: 'slug', speed: 13.5, range: 6, dmg: 820, r: 0.3 },
    super: { kind: 'well', name: 'Campo magnético', range: 7, radius: 2.5, dps: 260, time: 3.2, flight: 0.6 },
    gadget: { kind: 'shield', name: 'Coraza imantada', cd: 13, time: 2.5 },
    superNeed: 2900,
    desc: 'Pulso magnético pesado. Súper: campo que atrae a los rivales y los frena.',
  },
  coloso: {
    name: 'Coloso', faction: 'azk', role: 'Tanque', hp: 5600, speed: 2.2,
    ammoMode: 'ammo', reload: 1.6, atkCd: 0.5,
    attack: { kind: 'spread', n: 4, speed: 12, range: 3.9, dmg: 280, r: 0.18 },
    super: { kind: 'dash', name: 'Carga de cuernos', range: 5, dmg: 1250, time: 0.35 },
    gadget: { kind: 'shield', name: 'Caparazón', cd: 13, time: 2.5 },
    superNeed: 3100,
    desc: 'Escupe esporas a corta distancia. Súper: carga con los cuernos que atraviesa muros.',
  },
  colmena: {
    name: 'Colmena', faction: 'azk', role: 'Apoyo', hp: 3800, speed: 2.45,
    ammoMode: 'ammo', reload: 1.4, atkCd: 0.45,
    attack: { kind: 'medbolt', speed: 14.5, range: 6.8, dmg: 690, heal: 520, r: 0.22 },
    super: { kind: 'healzone', name: 'Enjambre sanador', range: 6.5, radius: 2.4, hps: 600, time: 4.2, flight: 0.6 },
    gadget: { kind: 'blink', name: 'Vuelo de colmena', cd: 11, dist: 3.2 },
    superNeed: 3000,
    desc: 'Vainas de esporas: dañan rivales y curan aliados. Súper: enjambre que cura en zona.',
  },
  aguijon: {
    name: 'Aguijón', faction: 'azk', role: 'Tirador', hp: 2900, speed: 2.4,
    ammoMode: 'ammo', reload: 1.45, atkCd: 0.5,
    attack: { kind: 'rail', speed: 24, range: 9.5, dmg: 780, r: 0.12 },
    super: { kind: 'grenade', name: 'Nube de aguijones', range: 8, radius: 2.0, dmg: 1400, flight: 0.7 },
    gadget: { kind: 'blink', name: 'Zumbido', cd: 10, dist: 3.2 },
    superNeed: 3300,
    desc: 'Púas venenosas de muy largo alcance. Súper: lluvia de aguijones en una zona.',
  },
  garra: {
    name: 'Garra', faction: 'azk', role: 'Asesino', hp: 3300, speed: 2.8,
    ammoMode: 'ammo', reload: 1.2, atkCd: 0.38,
    attack: { kind: 'burst', n: 2, gap: 2, speed: 16, range: 4.8, dmg: 520, r: 0.16 },
    super: { kind: 'dash', name: 'Tajo de mantis', range: 4.8, dmg: 1400, time: 0.28 },
    gadget: { kind: 'stealth', name: 'Camuflaje', cd: 12, time: 2.5 },
    superNeed: 2650,
    desc: 'Doble chorro de ácido a corta distancia. Súper: salto con la guadaña que atraviesa enemigos.',
  },
  brasa: {
    name: 'Brasa', faction: 'res', role: 'Daño cercano', hp: 4300, speed: 2.45,
    ammoMode: 'ammo', reload: 1.5, atkCd: 0.42,
    attack: { kind: 'spread', n: 5, speed: 13.5, range: 3.4, dmg: 210, r: 0.2, pierce: true, burn: { dps: 190, t: 2 } },
    super: { kind: 'zone', name: 'Muro de fuego', range: 5.5, radius: 2.0, flight: 0.5, zone: { dps: 330, t: 4, burn: 1, fx: 'fire' } },
    gadget: { kind: 'shield', name: 'Traje ignífugo', cd: 13, time: 3 },
    superNeed: 2900,
    desc: 'Lanzallamas corto que atraviesa y quema unos segundos. Súper: muro de fuego en una zona.',
  },
  vigia: {
    name: 'Vigía', faction: 'res', role: 'Francotiradora', hp: 2500, speed: 2.35,
    ammoMode: 'ammo', reload: 1.75, atkCd: 0.7,
    attack: { kind: 'rail', speed: 30, range: 11, dmg: 950, r: 0.1 },
    super: { kind: 'railburst', name: 'Tiro perforante', range: 13, dmg: 2300 },
    gadget: { kind: 'drone', name: 'Dron espía', cd: 12, r: 7, time: 4 },
    superNeed: 3500,
    desc: 'Alcance enorme y disparo lento. Gadget: su dron revela a los escondidos en la hierba.',
  },
  voltio: {
    name: 'Voltio', faction: 'volt', role: 'Control', hp: 3000, speed: 2.45,
    ammoMode: 'heat', heatPerShot: 32, atkCd: 0.5,
    attack: { kind: 'bolt', speed: 22, range: 6.5, dmg: 620, r: 0.14, chain: { n: 2, r: 3.2, f: 0.6 } },
    super: { kind: 'zone', name: 'Tormenta eléctrica', range: 6.5, radius: 2.4, flight: 0.5, zone: { dps: 300, t: 3.5, slow: 1, fx: 'storm' } },
    gadget: { kind: 'blink', name: 'Salto eléctrico', cd: 11, dist: 3.2 },
    superNeed: 3000,
    desc: 'Su rayo salta a 2 enemigos cercanos. Súper: tormenta que daña y frena en una zona.',
  },
  ancla: {
    name: 'Ancla', faction: 'volt', role: 'Tanque', hp: 5500, speed: 2.3,
    ammoMode: 'heat', heatPerShot: 34, atkCd: 0.55,
    attack: { kind: 'spread', n: 3, speed: 13, range: 3.0, dmg: 400, r: 0.2 },
    super: { kind: 'hook', name: 'Gancho', range: 7, dmg: 900 },
    gadget: { kind: 'shield', name: 'Casco de acero', cd: 13, time: 3 },
    superNeed: 3000,
    desc: 'Golpes de ancla a corta distancia. Súper: lanza el gancho y atrae al enemigo hacia él.',
  },
  espora: {
    name: 'Espora', faction: 'azk', role: 'Control', hp: 3200, speed: 2.45,
    ammoMode: 'ammo', reload: 1.5, atkCd: 0.55,
    attack: { kind: 'lob', speed: 10, range: 6.4, dmg: 350, radius: 0.9, flight: 0.65, cloud: { r: 1.2, dps: 190, t: 2.5, fx: 'poison' } },
    super: { kind: 'zone', name: 'Nube tóxica', range: 6.5, radius: 2.6, flight: 0.6, zone: { dps: 330, t: 4, fx: 'poison', selfHeal: 300 } },
    gadget: { kind: 'medkit', name: 'Esporas curativas', cd: 13, heal: 1100, r: 2.5 },
    superNeed: 3000,
    desc: 'Esporas que dejan una nube de veneno. Súper: gran nube tóxica que además la cura dentro.',
  },
  acida: {
    name: 'Ácida', faction: 'azk', role: 'Lanzadora', hp: 2900, speed: 2.5,
    ammoMode: 'ammo', reload: 1.6, atkCd: 0.55,
    attack: { kind: 'lob', speed: 10, range: 7, dmg: 440, radius: 0.95, flight: 0.7, cloud: { r: 1.0, dps: 80, t: 2, slow: 1, fx: 'acid' } },
    super: { kind: 'zone', name: 'Lluvia de ácido', range: 7, radius: 2.5, flight: 0.7, zone: { dps: 290, t: 3.5, slow: 1, fx: 'acid' } },
    gadget: { kind: 'blink', name: 'Salto de escorpión', cd: 11, dist: 3.2 },
    superNeed: 3100,
    desc: 'Escupe ácido por encima de los muros; el charco frena. Súper: lluvia de ácido que frena.',
  },
  trueno: {
    name: 'Trueno', faction: 'res', role: 'Lanzador', hp: 3600, speed: 2.4,
    ammoMode: 'ammo', reload: 1.5, atkCd: 0.5,
    attack: { kind: 'bolt', speed: 15.5, range: 7.5, dmg: 505, r: 0.22, blast: 1.15 },
    super: { kind: 'barrage', name: 'Lluvia de misiles', range: 7.5, radius: 1.35, dmg: 820, n: 5, flight: 0.7 },
    gadget: { kind: 'blink', name: 'Retropropulsor', cd: 11, dist: 3.4 },
    superNeed: 3000,
    desc: 'Cohetes que explotan al chocar y dañan en área. Súper: lluvia de 5 misiles sobre la zona.',
  },
  optica: {
    name: 'Óptica', faction: 'volt', role: 'Francotirador', hp: 2600, speed: 2.35,
    ammoMode: 'heat', heatPerShot: 40, atkCd: 0.75,
    attack: { kind: 'rail', speed: 32, range: 10.5, dmg: 760, r: 0.1 },
    super: { kind: 'railburst', name: 'Rayo orbital', range: 14, dmg: 2200 },
    gadget: { kind: 'stealth', name: 'Camuflaje óptico', cd: 13, time: 3 },
    superNeed: 3500,
    desc: 'Láser de largo alcance con barra de calor. Súper: rayo que atraviesa muros y enemigos.',
  },
  tejedora: {
    name: 'Tejedora', faction: 'azk', role: 'Control', hp: 3500, speed: 2.5,
    ammoMode: 'ammo', reload: 1.4, atkCd: 0.5,
    attack: { kind: 'bolt', speed: 15, range: 6.5, dmg: 680, r: 0.18, slow: 1.8 },
    super: { kind: 'zone', name: 'Red gigante', range: 6.5, radius: 2.3, flight: 0.5, zone: { dps: 160, t: 4, slow: 1, fx: 'web' } },
    gadget: { kind: 'mine', name: 'Trampa de seda', cd: 9 },
    superNeed: 2800,
    desc: 'Telarañas que frenan al rival. Súper: red gigante que frena y daña. Gadget: trampa escondida.',
  },
};
export const HERO_KEYS = ['vega', 'bastion', 'zyrr', 'muralla', 'sombra', 'medica', 'cerrojo', 'riel', 'cuchilla', 'chispa', 'iman', 'coloso', 'aguijon', 'garra', 'colmena', 'brasa', 'vigia', 'voltio', 'ancla', 'espora', 'acida', 'trueno', 'optica', 'tejedora'];

// Mejoras de las cajas (eliges 1 de 3 durante la partida)
export const UPGRADES = {
  alcance: { name: 'Alcance', icon: '<img class="ico" src="icons/up_alcance.webp" alt="">', desc: '+20 % de alcance' },
  rebote: { name: 'Rebote', icon: '<img class="ico" src="icons/up_rebote.webp" alt="">', desc: 'Los disparos rebotan 1 vez' },
  robo: { name: 'Robo de vida', icon: '<img class="ico" src="icons/up_robo.webp" alt="">', desc: 'Te curas el 20 % del daño' },
  vida: { name: 'Blindaje', icon: '<img class="ico" src="icons/up_vida.webp" alt="">', desc: '+18 % de vida máxima' },
  vel: { name: 'Propulsores', icon: '<img class="ico" src="icons/up_vel.webp" alt="">', desc: '+12 % de velocidad' },
  recarga: { name: 'Recarga', icon: '<img class="ico" src="icons/up_recarga.webp" alt="">', desc: 'Recargas un 25 % más rápido' },
  dano: { name: 'Potencia', icon: '<img class="ico" src="icons/up_dano.webp" alt="">', desc: '+15 % de daño' },
  super: { name: 'Núcleo', icon: '<img class="ico" src="icons/up_super.webp" alt="">', desc: 'La súper carga un 30 % más rápido' },
};
// legendarias: salen pocas veces (12 % de cada oferta) y cambian tu forma de jugar
export const LEGENDARY = {
  fenix: { name: 'Fénix', icon: '🔥', desc: 'La primera vez que caes, renaces al instante con media vida', leg: 1 },
  cadena: { name: 'Arco voltaico', icon: '⚡', desc: 'Cada impacto salta un 35 % del daño al enemigo más cercano', leg: 1 },
  frenesi: { name: 'Frenesí', icon: '💢', desc: 'Al eliminar: munición llena y +25 % de súper', leg: 1 },
  titanico: { name: 'Titánico', icon: '🗿', desc: '+35 % de vida y +10 % de daño, un poco más lento', leg: 1 },
};
Object.assign(UPGRADES, LEGENDARY);
export const UPGRADE_KEYS = Object.keys(UPGRADES).filter(k => !UPGRADES[k].leg);
export const LEGENDARY_KEYS = Object.keys(LEGENDARY);
// combinaciones: se activan solas al tener las dos mejoras
export const COMBOS = [
  { id: 'explosiva', a: 'rebote', b: 'dano', name: 'Bala explosiva', icon: '💥', desc: 'Tus impactos estallan y dañan alrededor (30 %)' },
  { id: 'depredador', a: 'vel', b: 'robo', name: 'Depredador', icon: '🩸', desc: 'El robo de vida se duplica' },
  { id: 'tirador', a: 'alcance', b: 'recarga', name: 'Tirador experto', icon: '🎯', desc: '+15 % de daño y +10 % de alcance' },
  { id: 'reactor', a: 'super', b: 'vida', name: 'Reactor', icon: '☢️', desc: 'Regeneras el doble y la súper carga un 15 % más' },
];

// Mutaciones de los Azorks (se pierden al morir, máximo 3)
export const MUTATIONS = {
  patas: { name: 'Patas', icon: '<img class="ico" src="icons/mu_patas.webp" alt="">', desc: '+12 % velocidad' },
  garras: { name: 'Garras', icon: '<img class="ico" src="icons/mu_garras.webp" alt="">', desc: '+15 % daño' },
  caparazon: { name: 'Caparazón', icon: '<img class="ico" src="icons/mu_caparazon.webp" alt="">', desc: '+15 % vida' },
  glandula: { name: 'Glándula', icon: '<img class="ico" src="icons/mu_glandula.webp" alt="">', desc: 'Regeneras el doble' },
};
export const MUTATION_KEYS = Object.keys(MUTATIONS);

// Eventos del mapa vivo (uno por partida, a los 60 s)
export const MAP_EVENTS = {
  meteoros: { name: 'Lluvia de meteoritos', icon: '<img class="ico" src="icons/ev_meteoros.webp" alt="">', desc: 'Caen meteoritos que rompen muros', dur: 15 },
  tormenta: { name: 'Tormenta Voltempire', icon: '<img class="ico" src="icons/ev_tormenta.webp" alt="">', desc: 'Caen rayos sobre los héroes', dur: 15 },
  niebla: { name: 'Niebla Azork', icon: '<img class="ico" src="icons/ev_niebla.webp" alt="">', desc: 'Solo ves a los enemigos que tienes cerca', dur: 18 },
};
export const MAP_EVENT_KEYS = Object.keys(MAP_EVENTS);

// Bonus de equipo
export const TEAM_BONUS = {
  pura: { name: 'Pureza de facción', desc: '3 de la misma facción: +10 % de daño' },
  alianza: { name: 'Alianza', desc: 'Una de cada facción: la súper carga un 15 % más rápido' },
};

export const CFG = {
  matchTime: 180, gemsToWin: 15, starsToWin: 13, zoneToWin: 100, zoneRate: 1.9, zoneR: 2.75, roundsToWin: 2, duelTime: 120, stormStart: 25, stormEnd: 165, stormMinR: 2.5, stormDps: 420, cubeHp: .06, cubeDmg: .04, cubeMax: 10, superDmg: .8, titanR: 3.2, titanSpd: .75, titanDmg: 420, titanRange: 5.5, titanFire: 1.1, superRegen: .4, superTankHp: .8, superCrateHp: 4000, countdown: 15, gemEvery: 6.5, respawn: 2.5, goldEvery: 60, goldFirst: 30, depositR: 1.45, passRange: 6, passCd: 2,
  eventAt: 60, crateRespawn: 25, wallHp: 2600, crateHp: 1800,
  regenDelay: 3, regenRate: 0.13, regenCap: 520, heroR: 0.35, bushRevealDist: 2.0, fogDist: 5.5,
};

export const RANKS = [
  { name: 'Bronce', img: 'icons/r_bronce.webp', min: 0, color: '#c98a4b' },
  { name: 'Plata', img: 'icons/r_plata.webp', min: 100, color: '#c9d4de' },
  { name: 'Oro', img: 'icons/r_oro.webp', min: 250, color: '#ffcf3a' },
  { name: 'Esmeralda', img: 'icons/r_esmeralda.webp', min: 400, color: '#3ee07a' },
  { name: 'Zafiro', img: 'icons/r_zafiro.webp', min: 550, color: '#4f8fff' },
  { name: 'Amatista', img: 'icons/r_amatista.webp', min: 700, color: '#b07bff' },
  { name: 'Rubí', img: 'icons/r_rubi.webp', min: 850, color: '#ff4d5a' },
  { name: 'Diamante', img: 'icons/r_diamante.webp', min: 1000, color: '#6fe3ff' },
  { name: 'Maestro', img: 'icons/r_maestro.webp', min: 1200, color: '#ff5d3a' },
  { name: 'Gran Maestro', img: 'icons/r_granmaestro.webp', min: 1450, color: '#4f9bff' },
  { name: 'Leyenda', img: 'icons/r_leyenda.webp', min: 1750, color: '#ffd23a' },
];

// Maestría por héroe: puntos = bajas*10 + cristales*3 + victorias*25
export const MASTERY = [
  { name: 'Recluta', pts: 0 }, { name: 'Veterano', pts: 300 }, { name: 'Élite', pts: 900 },
  { name: 'Campeón', pts: 2000 }, { name: 'Leyenda galáctica', pts: 4000 },
];

export const GOLD_SPOTS = [[2.5, 15.5], [18.5, 15.5]];

export const BOT_NAMES = ['Nova', 'Kraz', 'Bolt', 'Myx', 'Rook', 'Zeta', 'Ion', 'Vex', 'Lynx', 'Orik', 'Tess', 'Grum', 'Pyra', 'Dax', 'Quill'];

// Colores de armadura: se desbloquean al subir la maestría del héroe (0 Recluta … 4 Leyenda galáctica)
export const ARMOR_HUE = {
  vega: { h: .61, r: .065 }, bastion: { h: .02, r: .06 }, zyrr: { h: .70, r: .075 }, muralla: { h: .62, r: .07 },
  sombra: { h: .6, r: .1, sMin: .12, sat: .65, lift: .85, grey: 1, gLo: .03, gHi: .55, gS: .2 },
  medica: { h: .0, r: .075, sMin: .3, sat: .6 },
  cerrojo: { h: .125, r: .055, sMin: .3, sat: .5 },
  riel: { h: .06, r: .05, grey: 1, gLo: .05, sat: .6, lift: .35 },
  cuchilla: { h: .99, r: .05, grey: 1, gLo: .04, gHi: .86, sat: .7, lift: .85 },
  chispa: { h: .65, r: .09, sMin: .15, grey: 1, sat: .55, lift: .4 },
  iman: { h: .76, r: .06 }, coloso: { h: .33, r: .07 },
  colmena: { h: .57, r: .1, sMin: .3, vMax: .5, sat: .65, lift: .65 },
  aguijon: { h: .62, r: .1, sMin: .12, vMax: .55, sat: .7, lift: .85, grey: 1, gLo: .03, gHi: .5, gS: .2 },
  garra: { h: .0, r: .045 },
  brasa: { h: .07, r: .05 }, vigia: { h: .6, r: .06 }, voltio: { h: .11, r: .05 }, ancla: { h: .12, r: .05 }, espora: { h: .81, r: .1, sMin: .25 }, acida: { h: .27, r: .12, sMin: .3 }, trueno: { h: .25, r: .07, sMin: .25 }, optica: { h: .0, r: .05, sMin: .35 }, tejedora: { h: .8, r: .08, sMin: .2 },
};
export const ARMOR_COLORS = [
  // ordenadas de menos a más valor
  { id: 'orig', name: 'Original', lvl: 0 },
  { id: 'oro', name: 'Oro galáctico', h: .12, s: 1.1, v: 1.8, lvl: 0, sw: '#f2c02a' },
  { id: 'rojo', name: 'Carmesí', h: 0.0, lvl: 0, sw: '#d23a3a' },
  { id: 'azul', name: 'Cobalto', h: 0.6, lvl: 1, sw: '#2f5fd0' },
  { id: 'verde', name: 'Esmeralda', h: 0.36, lvl: 1, sw: '#24a85a' },
  { id: 'morado', name: 'Amatista', h: 0.77, lvl: 2, sw: '#8a3fd8' },
  { id: 'cian', name: 'Hielo', h: 0.52, lvl: 2, sw: '#2ac3d8' },
  { id: 'blanco', name: 'Ártico', h: -1, s: .1, v: 2.3, lvl: 3, sw: '#e8edf5' },
  { id: 'negro', name: 'Sombra', h: -1, s: .15, v: .42, lvl: 4, sw: '#26282e' },
  { id: 'aura', name: 'Aura', h: -1, s: .15, v: .42, lvl: 4, sw: '#26282e', aura: 1 }, // skin final (futuro: top del competitivo)
];
// cada héroe no repite su propio color original
export const ARMOR_SKIP = { vega: 'azul', bastion: 'rojo', zyrr: 'morado', muralla: 'azul', sombra: 'azul', medica: 'ninguno', cerrojo: 'oro', riel: 'rojo', cuchilla: 'rojo', chispa: 'azul', iman: 'morado', coloso: 'verde', colmena: 'azul', aguijon: 'azul', garra: 'rojo', brasa: 'oro', vigia: 'azul', voltio: 'oro', ancla: 'oro', espora: 'morado', acida: 'verde', trueno: 'verde', optica: 'rojo', tejedora: 'morado' };

// Zonas de color fijo por héroe (posición normalizada: y 0 pies – 1 cabeza; ax = distancia al centro; x con signo; z delante>0).
// col: white/black/dark/grey/red · soft: solo partes poco saturadas · dk: solo partes oscuras · h: solo ese tono · nh: excepto ese tono · only: solo con esos colores
export const KEEP_ZONES = {
  riel: { cx: 0, zones: [{ y: [.47, .67], ax: [.09, .3] }, { y: [.67, .83], x: [.055, .2] }, { y: [0, .065], ax: [0, .2] }, { y: [.66, .84], ax: [0, .07], soft: 1 }] },
  cuchilla: { cx: 0, zones: [{ y: [.43, .61], ax: [.11, .3] }, { y: [.05, .33], ax: [0, .135] }] },
  muralla: { cx: 0, zones: [{ y: [.54, .84], ax: [.1, .32], h: [.63, .13], only: ['cian'] }] },
  sombra: { cx: -0.02, zones: [{ y: [.6, .75], ax: [.12, .3], only: ['rojo', 'azul', 'verde', 'morado', 'cian'] }, { y: [0, .06], only: ['rojo', 'azul', 'verde', 'morado', 'cian'] }] },
  cerrojo: { cx: 0, zones: [{ y: [.772, 1], ax: [0, .19], h: [.12, .08], col: 'grey' }, { y: [.7, .772], ax: [0, .135], z: [-.01, 1], h: [.12, .08], col: 'grey' }] },
  medica: { cx: .03, zones: [{ y: [.6, .83], ax: [0, .13], z: [-.02, 1], soft: 1, sMax: .3, col: 'red', only: ['rojo'] }] }, // Carmesí: peto rojo para distinguirlo del original
  colmena: { cx: 0, zones: [{ y: [.28, .66], ax: [.12, .4], h: [.52, .05] }, { y: [0, .27], ax: [0, .14], h: [.52, .05] }] },
};

// ---------- modos de juego ----------
export const MODES = {
  extraccion: { name: 'Extracción', icon: '💎', desc: 'Entrega 15 cristales en el extractor de tu base.' },
  caza: { event: true, name: 'Caza de estrellas', icon: '⭐', desc: 'Cada eliminación da una estrella. Gana el primero en llegar a 13.' },
  zona: { name: 'Control de zona', icon: '🎯', desc: 'Quédate en la zona central sin rivales dentro para sumar control. Gana quien llegue al 100 %.' },
  duelo: { rounds:2, size:1, name: 'Duelo 1 contra 1', icon: '⚔️', desc: 'Tú contra un rival, sin reapariciones. Gana quien se lleve 2 rondas.' },
  parejas: { rounds:2, size:2, name:'Duelos por parejas', icon:'⚔️', desc:'Dos contra dos, sin reapariciones hasta la siguiente ronda. Gana dos rondas.' },
  asalto: { rounds:3, size:3, name:'Asalto 3 contra 3', icon:'⚔️', desc:'Elimina al equipo rival sin reapariciones. Gana tres rondas; la tormenta fuerza el combate.' },
  titan: { name: 'Escolta el Titán', icon: '🤖', desc: 'El Titán avanza hacia la base rival si hay más de tu equipo cerca de él, y dispara a tus enemigos. Llévalo hasta su base.' },
  super: { name: 'Supervivencia', icon: '🌀', desc: 'Todos contra todos en una isla. Rompe cajas para ganar poder; la tormenta se cierra. Gana el último en pie.' },
};
export const MODE_KEYS = Object.keys(MODES);

// ---------- skins 3D (modelo propio). Se guardan en save.armor[héroe] como 'm:<id>' ----------
export const SKINS3D = {
  vega: [{ id: 'navidad', name: 'Navideña', model: 'vega_navidad', price: 1200, tag: 'Navidad' }],
  coloso: [{ id: 'halloween', name: 'Calabaza', model: 'coloso_halloween', price: 1200, tag: 'Halloween' }],
  bastion: [{ id: 'verano', name: 'Socorrista', model: 'bastion_verano', price: 1200, tag: 'Verano' }],
  sombra: [{ id: 'espectral', name: 'Espectral', model: 'sombra_espectral', price: 2500, tag: 'Pase de temporada' }, { id: 'carmesi', name: 'Carmesí oscuro', model: 'sombra_carmesi', price: 1500, tag: 'Evento' }, { id: 'dorada', name: 'Noche dorada', model: 'sombra_dorada', price: 2000, tag: 'Especial' }],
};
export const skin3d = (hero, cid) => (cid && cid.startsWith('m:') && (SKINS3D[hero] || []).find(s => s.id === cid.slice(2))) || null;
