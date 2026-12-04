// Galactic Brawl — escenarios hechos por código (texturas dibujadas en canvas).
// Cada tema pinta el suelo casilla a casilla y da las texturas de muros, colores de hierba, agua y luz.
const hsh = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function rivets(g, c, pts) { g.fillStyle = c; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } }
const corners = [[16, 16], [112, 16], [16, 112], [112, 112]];
function bricks(g, top, mid, bot) {
  const r = [[4, 4, 58, 38], [66, 4, 58, 38], [4, 46, 38, 36], [46, 46, 78, 36], [4, 86, 70, 38], [78, 86, 46, 38]];
  for (const [x, y, w, h] of r) { g.fillStyle = mid; g.fillRect(x, y, w, h); g.fillStyle = top; g.fillRect(x, y, w, 6); g.fillStyle = bot; g.fillRect(x, y + h - 6, w, 6); }
}
// zona de base: abajo azul (equipo), arriba rojo (rival)
function zone(y, H) { return y >= H - 4 ? 'b' : y < 4 ? 'r' : ''; }

// texturas pintadas (reutilizadas de Operación Botín)
export const IMG = {};
export function preloadTextures() {
  return Promise.all(['concrete', 'asphalt', 'dock', 'grass', 'water'].map(k => new Promise(r => { const im = new Image(); im.onload = () => { IMG[k] = im; r(); }; im.onerror = r; im.src = 'tex/' + k + '.webp'; })));
}
function texTile(g, im, x, y, S, k) { if (!im) return false; const n = im.width, c = Math.max(64, n / 2); const sx = Math.floor(hsh(x, y, k) * (n - c)), sy = Math.floor(hsh(y, x, k) * (n - c)); g.drawImage(im, sx, sy, c, c, x * S, y * S, S, S); return true; }

export const THEMES = {
  base: {
    props2: 'prop_nave',
    img: { floor: ['f1', 2], metal: 'w2', rock: 'w1', crate: 'c9' },
    name: 'Base de la Resistencia', bg: 0x0b0d1a, space: 0x0d0f22, edge: 0x1b1f38, hemi: [0xcfe0ff, 0x302848, 1.0], sun: [0xfff2dd, 2.2],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H), o = (x + y) % 2;
      g.fillStyle = z === 'b' ? (o ? '#2f4f7c' : '#2b4873') : z === 'r' ? (o ? '#6b3346' : '#633042') : (o ? '#3a3f63' : '#353a5c');
      g.fillRect(x * S, y * S, S, S);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(x * S + 1.5, y * S + 1.5, S - 3, S - 3);
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x * S + 6, y * S + 6, S - 12, 4);
      if (hsh(x, y) < 0.09) { g.fillStyle = 'rgba(120,200,255,.14)'; g.beginPath(); g.arc(x * S + 32, y * S + 32, 6, 0, 7); g.fill(); }
    },
    ring: 'rgba(190,120,255,.6)',
    metal(g) { g.fillStyle = '#4b5578'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#5d6890'; g.fillRect(8, 8, 112, 112); g.fillStyle = '#3c4463'; g.fillRect(8, 56, 112, 16); g.fillStyle = '#8fe8ff'; g.fillRect(8, 60, 112, 4); rivets(g, '#2a3048', corners); },
    metalMat: { roughness: .45, metalness: .5 },
    rock(g) { g.fillStyle = '#7a4a2a'; g.fillRect(0, 0, 128, 128); bricks(g, '#e09a55', '#c47a3f', '#9a5a2c'); },
    bush: { hue: 0.38, sat: .6, light: .5, emissive: 0x041a10, shape: 'leafy', lo: 0x1f6a4a, hi: 0x7ff0b0, model: 'planta_verde', fit: { w: 1.06, h: 1.0 } },
    trees: { style: 'round', trunk: 0x6a4a3a, leaf: 0x3fbf7f, model: 'tree_base', h: 2.6 },
    water: { color: 0x0f6f8a, emissive: 0x0a7f9a },
  },

  hielo: {
    props2: 'prop_nave',
    img: { floor: ['f2b', 3], metal: 'r6', rock: 'w3', crate: 'c9' },
    name: 'Luna helada', bg: 0x9fc2dc, space: 0x7fa6c4, edge: 0x5a7e9e, hemi: [0xffffff, 0x7d9bb8, 1.25], sun: [0xf4f9ff, 2.0],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H), r = hsh(x, y);
      g.fillStyle = z === 'b' ? '#a9cdf0' : z === 'r' ? '#e9c3cf' : (r < .5 ? '#dcecf7' : '#d2e6f4');
      g.fillRect(x * S, y * S, S, S);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x * S + hsh(x, y, k) * S, y * S + hsh(x, y, k + 9) * S, 3 + hsh(y, x, k) * 7, 0, 7); g.fill(); }
      if (r > .8) { g.strokeStyle = 'rgba(90,150,200,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * S + 8, y * S + 20); g.lineTo(x * S + 30, y * S + 34); g.lineTo(x * S + 26, y * S + 52); g.moveTo(x * S + 30, y * S + 34); g.lineTo(x * S + 56, y * S + 30); g.stroke(); }
      g.strokeStyle = 'rgba(120,160,200,.18)'; g.lineWidth = 2; g.strokeRect(x * S + 1, y * S + 1, S - 2, S - 2);
    },
    ring: 'rgba(80,140,220,.7)',
    metal(g) { g.fillStyle = '#4c5866'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#5d6b7c'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(hsh(k, 1) * 128, 30 + hsh(k, 2) * 98, 10 + hsh(k, 3) * 18, 0, 7); g.fill(); } g.fillStyle = '#f4faff'; g.fillRect(0, 0, 128, 26); g.beginPath(); for (let x = 0; x <= 128; x += 16) g.arc(x, 26, 9, 0, Math.PI); g.fill(); },
    metalMat: { roughness: .8, metalness: .05 },
    rock(g) { const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#bfeaff'); gr.addColorStop(1, '#5fb8e8'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 10); g.lineTo(50, 60); g.lineTo(40, 118); g.moveTo(50, 60); g.lineTo(110, 80); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(8, 8, 112, 8); },
    rockMat: { roughness: .15, metalness: .1 },
    bush: { hue: 0.42, sat: .35, light: .3, emissive: 0x041418, shape: 'leafy', lo: 0x2a6a7a, hi: 0x9fe0e8, snow: true, model: 'planta_hielo', fit: { w: 1.06, h: 1.0 }, model2: 'planta_hielo2', frac2: .45 },
    trees: { style: 'pine', trunk: 0x5a4030, leaf: 0x2f6a5a, top: 0xf2f8ff, model: 'tree_hielo', h: 2.8 },
    water: { color: 0x1c4f7a, emissive: 0x2a6fa8 },
  },

  marte: {
    props2: 'prop_robot',
    img: { floor: ['f3b', 3], metal: 'w5', rock: 'w4', crate: 'c9' },
    name: 'Desierto de Marte', bg: 0x2a120c, space: 0x3a1a10, edge: 0x5a2a18, hemi: [0xffd9b8, 0x5a2a1a, 1.05], sun: [0xffe2c0, 2.4],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H), r = hsh(x, y);
      g.fillStyle = z === 'b' ? '#9a7a7a' : z === 'r' ? '#b0503a' : (r < .5 ? '#c9774a' : '#c26f44');
      g.fillRect(x * S, y * S, S, S);
      g.strokeStyle = 'rgba(120,50,20,.35)'; g.lineWidth = 3; for (let k = 0; k < 2; k++) { const yy = y * S + 18 + k * 26 + hsh(x, y, k) * 6; g.beginPath(); g.moveTo(x * S, yy); g.quadraticCurveTo(x * S + 32, yy - 8, x * S + 64, yy); g.stroke(); }
      if (r > .7) { g.fillStyle = '#8a4428'; g.beginPath(); g.ellipse(x * S + 20 + r * 20, y * S + 40, 7, 5, 0, 0, 7); g.fill(); g.fillStyle = '#e09a6a'; g.beginPath(); g.ellipse(x * S + 18 + r * 20, y * S + 38, 4, 2, 0, 0, 7); g.fill(); }
    },
    ring: 'rgba(255,200,80,.6)',
    metal(g) { g.fillStyle = '#6a3a28'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#87503a'; g.fillRect(8, 8, 112, 112); g.fillStyle = 'rgba(190,90,40,.6)'; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(hsh(k, 5) * 128, hsh(k, 6) * 128, 3 + hsh(k, 7) * 9, 0, 7); g.fill(); } g.fillStyle = '#3a1e14'; g.fillRect(8, 58, 112, 10); rivets(g, '#3a1e14', corners); },
    metalMat: { roughness: .7, metalness: .4 },
    rock(g) { g.fillStyle = '#d79a62'; g.fillRect(0, 0, 128, 128); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#c4844e' : '#e8b07a'; g.fillRect(0, k * 22, 128, 14); } g.fillStyle = 'rgba(90,40,20,.3)'; g.fillRect(0, 0, 128, 4); },
    bush: { hue: 0.06, sat: .7, light: .42, emissive: 0x1a0600, shape: 'leafy', lo: 0x7a3a10, hi: 0xf2b04a, model: 'planta_marte', fit: { w: 1.08, h: 1.0 } },
    trees: { style: 'spire', leaf: 0xa8502a, model: 'tree_marte', h: 2.4 },
    water: { color: 0xff5a1a, emissive: 0xff3a00, lava: true },
  },

  fabrica: {
    props2: 'prop_robot',
    img: { floor: ['f4', 2], metal: 'c3', rock: 'w6', crate: 'c9' },
    name: 'Fábrica Voltempire', bg: 0x0d0e12, space: 0x101116, edge: 0x22252e, hemi: [0xdfe6f0, 0x26222a, 1.0], sun: [0xfff0d0, 2.2],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H);
      g.fillStyle = z === 'b' ? '#2c3d55' : z === 'r' ? '#4d2a2a' : '#3a3d45'; g.fillRect(x * S, y * S, S, S);
      // placa hexagonal
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; const cx = x * S + 32, cy = y * S + 32;
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; const px = cx + Math.cos(a) * 27, py = cy + Math.sin(a) * 27; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
      if (y === 4 || y === H - 5 || (Math.abs(y - 15) <= 3 && (x === 6 || x === 12))) { // franjas de peligro
        g.save(); g.beginPath(); g.rect(x * S, y * S, S, S); g.clip(); for (let k = -2; k < 4; k++) { g.fillStyle = k % 2 ? '#111' : '#f2c21a'; g.beginPath(); g.moveTo(x * S + k * 22, y * S + S); g.lineTo(x * S + k * 22 + 22, y * S + S); g.lineTo(x * S + k * 22 + 44, y * S); g.lineTo(x * S + k * 22 + 22, y * S); g.fill(); } g.restore();
      }
      if (hsh(x, y) > .9) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx + 6, cy + 4, 14, 8, .4, 0, 7); g.fill(); }
    },
    ring: 'rgba(255,200,40,.75)',
    metal(g) { g.fillStyle = '#2a2d36'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#3c414e'; g.fillRect(6, 6, 116, 116); g.fillStyle = '#16181e'; for (let k = 0; k < 4; k++) g.fillRect(18, 24 + k * 22, 92, 8); g.fillStyle = '#ffc21a'; g.fillRect(18, 26, 30, 4); g.fillStyle = '#ff7a1a'; g.fillRect(60, 70, 20, 4); rivets(g, '#111', corners); },
    metalMat: { roughness: .35, metalness: .7 },
    rock(g) { g.fillStyle = '#c4621f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e07a2a'; for (let k = 0; k < 7; k++) g.fillRect(6 + k * 17, 6, 10, 116); g.strokeStyle = '#5a2a0c'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('V-07', 36, 72); },
    rockMat: { roughness: .5, metalness: .5 },
    bush: { hue: 0.55, sat: .2, light: .38, emissive: 0x0a1418, shape: 'cables', model: 'planta_mov', fit: { w: 1.08, h: 1.0 }, sy: 1.2 },
    trees: { style: 'pipe', trunk: 0x4a4e58, leaf: 0xf2c21a, top: 0xd9822b, model: 'tree_fabrica', h: 2.6 },
    water: { color: 0x9cff2a, emissive: 0x6acc00 },
  },

  jungla: {
    props2: 'prop_alien',
    img: { floor: ['f5', 3], metal: 'w8', rock: 'w7', crate: 'c9' },
    name: 'Selva Azork', bg: 0x120a1c, space: 0x160c22, edge: 0x2a1a38, hemi: [0xe6d0ff, 0x1c3020, 1.0], sun: [0xf2e6ff, 2.0],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H), r = hsh(x, y);
      g.fillStyle = z === 'b' ? '#2e3f63' : z === 'r' ? '#5c2a40' : (r < .5 ? '#3b2a4f' : '#36284a'); g.fillRect(x * S, y * S, S, S);
      g.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x * S + hsh(x, y, k) * S, y * S + hsh(x, y, k + 3) * S, 6 + hsh(x, y, k + 6) * 10, 0, 7); g.fill(); }
      if (r > .55) { g.strokeStyle = 'rgba(160,255,90,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x * S, y * S + 20 + r * 20); g.bezierCurveTo(x * S + 20, y * S + 5, x * S + 40, y * S + 60, x * S + 64, y * S + 30); g.stroke(); }
      if (r < .08) { g.fillStyle = 'rgba(180,255,110,.5)'; g.beginPath(); g.arc(x * S + 40, y * S + 22, 4, 0, 7); g.fill(); }
    },
    ring: 'rgba(170,255,90,.6)',
    metal(g) { g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#b9aa8a'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(64, 14 + k * 26, 56, 9, 0, 0, 7); g.fill(); } g.fillStyle = '#7a6a52'; for (let k = 0; k < 5; k++) g.fillRect(10, 20 + k * 26, 108, 3); },
    metalMat: { roughness: .6, metalness: .05 },
    rock(g) { g.fillStyle = '#5a2a7a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#7a3aa0'; g.fillRect(6, 6, 116, 116); g.fillStyle = '#c6ff6a'; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(hsh(k, 11) * 110 + 9, hsh(k, 12) * 110 + 9, 4 + hsh(k, 13) * 7, 0, 7); g.fill(); } },
    rockMat: { roughness: .7, metalness: 0, emissive: 0x1a0a28 },
    bush: { hue: 0.82, sat: .75, light: .55, emissive: 0x3a0a4a, shape: 'blobs', model: 'planta_alien', bright: .85, model2: 'planta_purpura', frac2: .45, fit2: { w: 1.1, h: 1.0 }, fit: { w: 1.18, h: 1.0 }, sy: 1.4 },
    trees: { style: 'mushroom', trunk: 0xd8ccb0, leaf: 0x9b3fd8, top: 0xc6ff6a, glow: 0x2a0a3a, model: 'tree_azork', h: 2.5 },
    water: { color: 0x7cff3a, emissive: 0x4acc10 },
  },

  puerto: {
    props2: 'prop_nave',
    img: { floor: ['f7', 2], metal: 'c4', rock: 'c5', crate: 'c9', lanes: 'f8' },
    name: 'Puerto espacial (texturas de Operación Botín)', bg: 0x1a1f26, space: 0x14181e, edge: 0x3a3f46, hemi: [0xf2f4ff, 0x3a3630, 1.1], sun: [0xfff4e6, 2.3],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H);
      const lane = x === 9 || x === 4 || x === 14;
      if (!texTile(g, z ? IMG.dock : lane ? IMG.asphalt : IMG.concrete, x, y, S, 1)) { g.fillStyle = '#888'; g.fillRect(x * S, y * S, S, S); }
      if (z) { g.fillStyle = z === 'b' ? 'rgba(40,120,255,.28)' : 'rgba(255,50,60,.28)'; g.fillRect(x * S, y * S, S, S); }
      if (lane && !z && y % 2) { g.fillStyle = 'rgba(255,210,60,.75)'; g.fillRect(x * S + 29, y * S + 8, 6, 48); }
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.strokeRect(x * S + 1, y * S + 1, S - 2, S - 2);
    },
    ring: 'rgba(255,200,40,.8)',
    metal(g) { g.fillStyle = '#5a6068'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#6c737d'; g.fillRect(6, 6, 116, 116); rivets(g, '#2a2e34', corners); },
    metalMat: { roughness: .5, metalness: .5 },
    rock(g) { g.fillStyle = '#7d6a4a'; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { g.fillStyle = (r + c) % 2 ? '#b59a68' : '#a68c5c'; g.beginPath(); g.ellipse(22 + c * 42 + (r % 2) * 20, 18 + r * 31, 22, 13, 0, 0, 7); g.fill(); g.strokeStyle = '#5a4a30'; g.lineWidth = 2; g.stroke(); } },
    bush: { hue: 0.27, sat: .55, light: .38, emissive: 0x041a08, shape: 'leafy', lo: 0x2f5a1a, hi: 0x9fd86a, model: 'planta_verde', fit: { w: 1.06, h: 1.0 } },
    trees: { style: 'round', trunk: 0x6a4a3a, leaf: 0x4f9f3f, model: 'tree_base', h: 2.6 },
    water: { color: 0x2a6f9a, emissive: 0x0a2a44, map: 'water' },
  },

  neon: {
    props2: 'prop_nave',
    img: { floor: ['f6b', 2], crate: 'c9' }, glowWalls: true,
    name: 'Ciudad neón', bg: 0x05030d, space: 0x07040f, edge: 0x120a24, hemi: [0x9fb0ff, 0x1a0a2a, .75], sun: [0xd8dcff, 1.6],
    floor(g, x, y, S, W, H) {
      const z = zone(y, H);
      g.fillStyle = '#121019'; g.fillRect(x * S, y * S, S, S);
      g.strokeStyle = z === 'b' ? 'rgba(60,170,255,.85)' : z === 'r' ? 'rgba(255,70,120,.85)' : (x + y) % 3 ? 'rgba(0,240,255,.35)' : 'rgba(255,40,200,.45)';
      g.lineWidth = 2; g.strokeRect(x * S + 2, y * S + 2, S - 4, S - 4);
      if (hsh(x, y) > .85) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x * S + 10, y * S + 28, 44, 8); }
    },
    ring: 'rgba(255,60,220,.85)',
    metal(g) { g.fillStyle = '#16131f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#221d33'; g.fillRect(6, 6, 116, 116); g.fillStyle = '#ff2fd0'; g.fillRect(6, 58, 116, 6); g.fillStyle = '#00eaff'; g.fillRect(6, 8, 6, 112); g.fillRect(116, 8, 6, 112); },
    metalMat: { roughness: .3, metalness: .6, emissive: 0x2a0a30 },
    rock(g) { g.fillStyle = '#0b1a2a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#00eaff'; g.lineWidth = 7; g.strokeRect(6, 6, 116, 116); g.strokeStyle = 'rgba(0,234,255,.4)'; g.lineWidth = 3; g.strokeRect(22, 22, 84, 84); },
    rockMat: { roughness: .3, metalness: .3, emissive: 0x003040 },
    bush: { hue: 0.5, sat: .9, light: .5, emissive: 0x006a7a, shape: 'cones', holo: true, model: 'planta_neon', fit: { w: 1.08, h: 1.0 } },
    trees: { style: 'post', trunk: 0x2a2440, glow: 0x5a1a6a, model: 'tree_neon', h: 3.0 },
    water: { color: 0xff2fd0, emissive: 0xcc10a0 },
  },
};
// escenarios nuevos con las texturas pintadas de Albert (T3 y T4)
Object.assign(THEMES, {
  volcan: { ...THEMES.marte, name: 'Volcán', img: { floor: ['vf', 3], metal: 'vw', rock: 'vw2', crate: 'c9' }, bg: 0x1a0806, space: 0x220a06, edge: 0x3a140c, hemi: [0xffc8a0, 0x3a1410, .95], sun: [0xffb070, 2.2], ring: 'rgba(255,120,40,.7)', tileGLB: { metal: 'roca_lava', glow: 1 } },
  desierto: { ...THEMES.marte, name: 'Desierto en ruinas', img: { floor: ['df', 3], metal: 'dw', rock: 'dw2', crate: 'c9' }, bg: 0x3a2410, space: 0x4a2e14, edge: 0x6a4420, hemi: [0xffe8c8, 0x5a3a1a, .8], sun: [0xffe8c8, 1.8], ring: 'rgba(255,210,90,.7)' },
  cristal: { ...THEMES.jungla, name: 'Cueva de cristal', img: { floor: ['kf', 3], metal: 'kwb', rock: 'kw2b', crate: 'c9' }, bg: 0x0c0818, space: 0x100a20, edge: 0x22183a, hemi: [0xd8c8ff, 0x1a1030, .95], sun: [0xe0d0ff, 2.0], ring: 'rgba(170,120,255,.75)' },
  ciudad: { ...THEMES.fabrica, name: 'Ciudad futurista', img: { floor: ['uf', 3], metal: 'uw', rock: 'uw2', crate: 'c9' }, bg: 0x0c1418, space: 0x0e1a20, edge: 0x1c2c34, hemi: [0xdfefff, 0x2a3a44, .8], sun: [0xf0faff, 1.8], ring: 'rgba(90,230,255,.7)', bush: { ...THEMES.base.bush } },
  acero: { ...THEMES.fabrica, name: 'Estación de acero', img: { floor: ['sf', 2], metal: 'sw', rock: 'cw', crate: 'c9' }, bg: 0x0c0f16, space: 0x0e121a, edge: 0x1e2430, hemi: [0xe0e8f4, 0x2a2e38, .95], sun: [0xf4f8ff, 2.1], ring: 'rgba(90,230,255,.7)' },
  bambu: { ...THEMES.base, name: 'Dojo de bambú', props2: undefined, img: { floor: ['mf', 3], metal: 'pw', rock: 'mw', crate: 'bp' }, bg: 0x10180c, space: 0x121c0e, edge: 0x2a3a1a, hemi: [0xfff4e0, 0x3a3a1a, .9], sun: [0xfff2d0, 2.1], ring: 'rgba(160,230,90,.7)' },
  otono: { ...THEMES.base, name: 'Bosque otoñal', props2: undefined, img: { floor: ['of', 3], metal: 'bk', rock: 'bs', crate: 'bp' }, bg: 0x1a0e08, space: 0x201008, edge: 0x3a2010, hemi: [0xfff0d8, 0x3a2a1a, .95], sun: [0xffe0b0, 2.2], ring: 'rgba(255,170,60,.7)', bush: { ...THEMES.marte.bush } },
  bosque: { ...THEMES.base, name: 'Bosque', props2: undefined, img: { floor: ['gf', 3], metal: 'bk', rock: 'bs', crate: 'bp' }, bg: 0x0e1a0e, space: 0x102010, edge: 0x2a3a1c, hemi: [0xf0ffe0, 0x2a3a1a, 1.1], sun: [0xfff4d8, 2.4], ring: 'rgba(140,230,120,.7)', trees: { ...THEMES.base.trees, model2: 'arbol_ancho', h2: 2.9, model3: 'arbol_ramas', h3: 2.7 }, bush: { ...THEMES.base.bush, model2: 'plantas_bajas', frac2: .5 }, tileGLB: { metal: 'bambu', metalSolo: 'tocon', wall: 'sacos' } },
});
// Supervivencia: isla verde; los bloques fijos son árboles de tamaño real y los muros rompibles, sacos
THEMES.isla = { ...THEMES.bosque, name: 'Isla', tileGLB: { tree: ['arbol_ramas', 'arbol_ancho'], treeH: 2.3, wall: 'sacos' } };
export const THEME_KEYS = Object.keys(THEMES);
