// Galactic Brawl — dibujo 3D (three.js). Solo lee el estado de la simulación; nunca lo cambia.
import * as THREE from 'three';
import { GLTFLoader } from './jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from './jsm/utils/BufferGeometryUtils.js';
import { T } from './sim.js';
import { aimLength, cameraFrame, isAreaSuper } from './controls.js';
import { CFG, HEROES, FACTIONS, ARMOR_HUE, ARMOR_COLORS, KEEP_ZONES, skin3d } from './data.js';
import { THEMES, IMG } from './themes.js';
import { placeProps } from './props.js';
import { arenaProfile, arenaDecals, arenaScenery } from './arena-style.js';
import { visualProfile, paintSurface, paintBarrier, tacticalOrthoFrame, HERO_VISUAL_SCALE } from './arena-visual.js';
import { ByteLRU } from './runtime-budget.js';
import { HERO_MOTION, DEFAULT_MOTION, advanceMotion, smooth, angleDelta, clamp01, shotStyle } from './hero-motion.js';

const TEAMC = [0x3aa0ff, 0xff4848];
const TUR_SZ = 1.3, TUR_FOOT = .30; // tamaño (≈0,85 casillas de ancho) y punto de apoyo = centro de las patas
function obSprite(name, ally, size, foot = .5) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex('ob_' + name + '_' + (ally ? 'a' : 'r')), transparent: true, alphaTest: .08, toneMapped: false })); sp.center.set(.5, foot); sp.scale.set(size, size, 1); sp.material.color.setScalar(.95); return sp; }
const TUR_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
// Modelos provisionales: héroes 3D de Galactic Survivors (TRELLIS.2) con esqueleto por código.
const MODEL = { vega: 'vega', bastion: 'bastion', zyrr: 'zyrr', muralla: 'muralla', sombra: 'sombra', medica: 'medica', cerrojo: 'cerrojo', riel: 'riel', cuchilla: 'cuchilla', chispa: 'chispa', iman: 'iman', coloso: 'coloso', colmena: 'colmena', aguijon: 'aguijon', garra: 'garra', brasa: 'brasa', vigia: 'vigia', voltio: 'voltio', ancla: 'ancla', espora: 'espora', acida: 'acida', trueno: 'trueno', optica: 'optica', tejedora: 'tejedora' };

// ---------- esqueleto automático (copiado de Galactic Survivors / hero3d.js) ----------
export const RIGS = {
  riel: { metal: .4, ly2: .74, pel: [0, .52, 0], chest: [0, .66, 0], head: [0, .84, 0], hipL: [-.07, .5, 0], kneeL: [-.08, .27, 0], footL: [-.09, .03, .02], hipR: [.07, .5, 0], kneeR: [.08, .27, 0], footR: [.09, .03, .02], shL: [-.15, .73, 0], shR: [.15, .73, 0], arm: .13, lo: .1, loL: .07, lg: .52, cb: .66, hd: .82, ah: .76, la: .1, lz: -1, aa: -.6, wk: .8, aimArm: 'armL' },
  cuchilla: { pel: [0, .4, 0], chest: [0, .56, 0], head: [0, .74, 0], hipL: [-.1, .38, 0], kneeL: [-.11, .2, 0], footL: [-.13, .03, .02], hipR: [.1, .38, 0], kneeR: [.11, .2, 0], footR: [.12, .03, .02], shL: [-.22, .64, 0], shR: [.22, .64, 0], arm: .2, lo: .12, lg: .4, cb: .56, hd: .73, ah: .68, la: .19, lz: -1, aa: -.6, aimArm: 'armR', eyes: { y: .868, x: .036, w: .03, h: .013, c: 0xff2a1a, tilt: .3, dz: .002 }, metal: .35 },
  chispa: { cx: -.04, pel: [-.04, .28, 0], chest: [-.04, .45, 0], head: [-.04, .68, 0], hipL: [-.14, .24, 0], kneeL: [-.14, .13, 0], footL: [-.15, .03, .02], hipR: [.06, .24, 0], kneeR: [.06, .13, 0], footR: [.07, .03, .02], shL: [-.24, .5, 0], shR: [.2, .5, 0], arm: .6, lo: .9, lg: .26, cb: .45, hd: .66, ah: .2, la: .9, lz: -1, aa: -.6, wk: .7, sw: .3, aimArm: null },
  muralla: { ly2: .6, pel: [0, .38, 0], chest: [0, .56, 0], head: [0, .78, 0], hipL: [-.12, .34, 0], kneeL: [-.12, .18, 0], footL: [-.12, .03, .02], hipR: [.13, .34, 0], kneeR: [.13, .18, 0], footR: [.14, .03, .02], shL: [-.25, .66, 0], shR: [.25, .66, 0], arm: .23, lo: .14, loR: .03, lg: .33, cb: .56, hd: .78, ah: .73, la: .22, lz: -1, aa: -.85, wk: .65, sw: .6, aimArm: 'armR' },
  sombra: { ly2: .6, cx: -.02, pel: [-.02, .38, 0], chest: [-.02, .55, 0], head: [-.02, .76, 0], hipL: [-.11, .34, 0], kneeL: [-.11, .18, 0], footL: [-.12, .03, .02], hipR: [.08, .34, 0], kneeR: [.08, .18, 0], footR: [.09, .03, .02], shL: [-.2, .66, 0], shR: [.15, .66, 0], arm: .18, lo: .12, lg: .33, cb: .55, hd: .76, ah: .70, la: .16, lz: -1, aa: -.55, aimArm: 'armR' },
  medica: { cx: .03, pel: [.03, .4, 0], chest: [.03, .57, 0], head: [.03, .8, 0], hipL: [-.06, .38, 0], kneeL: [-.07, .2, 0], footL: [-.08, .03, .02], hipR: [.12, .38, 0], kneeR: [.13, .2, 0], footR: [.15, .03, .02], shL: [-.22, .7, 0], shR: [.28, .7, 0], arm: .21, lo: .12, lg: .4, cb: .57, hd: .8, ah: .72, wk: .9 },
  cerrojo: { ly2: .6, pel: [0, .38, 0], chest: [0, .55, 0], head: [0, .76, 0], hipL: [-.11, .34, 0], kneeL: [-.11, .18, 0], footL: [-.12, .03, .02], hipR: [.1, .34, 0], kneeR: [.1, .18, 0], footR: [.11, .03, .02], shL: [-.24, .66, 0], shR: [.23, .66, 0], arm: .21, lo: .14, loR: .03, lg: .33, cb: .55, hd: .76, ah: .70, la: .18, lz: -1, aa: -.75, aimArm: 'armR' },
  vega: { pel: [0, .40, 0], chest: [0, .56, 0], head: [0, .72, 0], hipL: [-.1, .37, 0], kneeL: [-.1, .2, 0], footL: [-.11, .03, .02], hipR: [.1, .37, 0], kneeR: [.1, .2, 0], footR: [.11, .03, .02], shL: [-.2, .66, 0], shR: [.2, .66, 0], arm: .21, lo: .12, lg: .38, cb: .55, hd: .72, ah: .70, la: .19, lz: -1, aa: -.5, aimArm: 'armL' },
  bastion: { pel: [0, .38, 0], chest: [0, .58, 0], head: [0, .80, 0], hipL: [-.13, .35, 0], kneeL: [-.13, .18, 0], footL: [-.13, .03, .02], hipR: [.15, .35, 0], kneeR: [.15, .18, 0], footR: [.16, .03, .02], shL: [-.27, .68, 0], shR: [.28, .68, 0], arm: .24, lo: .12, lg: .36, cb: .58, hd: .80, ah: .72, la: .21, lz: -1, aa: -.9, wk: .5, sw: .45, aimArm: 'armL' },
  zyrr: { cx: -.03, pel: [-.03, .36, 0], chest: [-.03, .52, 0], head: [-.03, .80, 0], hipL: [-.16, .33, 0], kneeL: [-.16, .17, 0], footL: [-.17, .03, .02], hipR: [.06, .33, 0], kneeR: [.06, .17, 0], footR: [.06, .03, .02], shL: [-.21, .66, 0], shR: [.15, .66, 0], arm: .19, lo: .12, loR: .02, lg: .34, cb: .54, hd: .78, ah: .70, la: .16, lz: -1, aa: -1.0, aimArm: 'armR' },
  caballero: { pel: [0, .36, 0], chest: [0, .55, 0], head: [0, .74, 0], hipL: [-.1, .33, 0], kneeL: [-.1, .17, 0], footL: [-.1, .03, .02], hipR: [.1, .33, 0], kneeR: [.1, .17, 0], footR: [.1, .03, .02], shL: [-.25, .62, 0], shR: [.25, .62, 0], arm: .22, lo: .14, lg: .33, cb: .55, hd: .72, ah: .7, la: .19, lz: -1, aa: -.95, aimArm: 'armL' },
  soldado: { pel: [0, .36, 0], chest: [0, .55, 0], head: [0, .74, 0], hipL: [-.11, .33, 0], kneeL: [-.11, .17, 0], footL: [-.11, .03, .02], hipR: [.11, .33, 0], kneeR: [.11, .17, 0], footR: [.11, .03, .02], shL: [-.22, .63, 0], shR: [.22, .63, 0], arm: .22, lo: .12, lg: .33, cb: .55, hd: .72, ah: .72, la: .155, lz: -1, ly: .31, aa: -.4, aimArm: 'armL' },
  mente: { pel: [0, .33, 0], chest: [0, .5, 0], head: [0, .66, 0], hipL: [-.08, .3, 0], kneeL: [-.08, .15, 0], footL: [-.08, .03, .02], hipR: [.09, .3, 0], kneeR: [.09, .15, 0], footR: [.09, .03, .02], shL: [-.22, .58, 0], shR: [.22, .58, 0], arm: .2, lo: .04, lg: .3, cb: .52, hd: .63, ah: .62, la: .16, lz: -1, aa: -1.0, aimArm: 'armL' },
  iman: { pel: [0, .42, 0], chest: [0, .6, 0], head: [0, .82, 0], hipL: [-.1, .38, 0], kneeL: [-.11, .2, 0], footL: [-.14, .03, .02], hipR: [.1, .38, 0], kneeR: [.11, .2, 0], footR: [.12, .03, .02], shL: [-.22, .72, 0], shR: [.22, .72, 0], arm: .18, lo: .12, loL: .3, loR: .1, lg: .4, cb: .6, hd: .82, ah: .78, la: .24, lz: -1, aa: -.6, wk: .7, sw: .35, metal: .3, aimArm: null },
  coloso: { pel: [0, .3, 0], chest: [0, .5, 0], head: [0, .78, 0], hipL: [-.12, .28, 0], kneeL: [-.13, .15, 0], footL: [-.15, .03, .02], hipR: [.12, .28, 0], kneeR: [.13, .15, 0], footR: [.14, .03, .02], shL: [-.24, .62, 0], shR: [.24, .62, 0], arm: .25, lo: .07, loL: .22, loR: .06, lg: .3, cb: .5, hd: .76, ah: .66, la: .24, lz: -1, aa: -.8, wk: .55, sw: .35, aimArm: null },
  aguijon: { pel: [0, .36, 0], chest: [0, .55, 0], head: [0, .78, 0], hipL: [-.08, .32, 0], kneeL: [-.09, .17, 0], footL: [-.09, .03, .02], hipR: [.12, .32, 0], kneeR: [.13, .17, 0], footR: [.15, .03, .02], shL: [-.2, .67, 0], shR: [.2, .67, 0], arm: .17, lo: .1, loR: .24, lg: .33, cb: .55, hd: .76, ah: .72, la: .19, lz: -1, aa: -.6, wk: .7, sw: .35, aimArm: null },
  garra: { pel: [0, .42, 0], chest: [0, .6, 0], head: [0, .8, 0], hipL: [-.09, .4, 0], kneeL: [-.1, .22, 0], footL: [-.13, .03, .02], hipR: [.1, .4, 0], kneeR: [.11, .22, 0], footR: [.14, .03, .02], shL: [-.16, .7, 0], shR: [.16, .7, 0], arm: .16, lo: .1, lg: .4, cb: .6, hd: .8, ah: .74, la: .18, lz: -1, aa: -.6, wk: .8, sw: .35, aimArm: null },
  brasa: { pel: [0, .4, 0], chest: [0, .58, 0], head: [0, .82, 0], hipL: [-.12, .38, 0], kneeL: [-.12, .2, 0], footL: [-.13, .03, .02], hipR: [.12, .38, 0], kneeR: [.12, .2, 0], footR: [.14, .03, .02], shL: [-.27, .68, 0], shR: [.27, .68, 0], arm: .25, lo: .08, lg: .4, cb: .58, hd: .82, ah: .72, wk: .85 },
  trueno: { pel: [0, .38, 0], chest: [0, .56, 0], head: [0, .83, 0], hipL: [-.1, .36, 0], kneeL: [-.11, .19, 0], footL: [-.12, .03, .02], hipR: [.13, .36, 0], kneeR: [.13, .19, 0], footR: [.14, .03, .02], shL: [-.25, .66, 0], shR: [.27, .66, 0], arm: .24, lo: .08, lg: .38, cb: .56, hd: .83, ah: .70, wk: .7 },
  optica: { pel: [0, .42, 0], chest: [0, .6, 0], head: [0, .86, 0], hipL: [-.11, .4, 0], kneeL: [-.12, .21, 0], footL: [-.13, .03, .02], hipR: [.11, .4, 0], kneeR: [.12, .21, 0], footR: [.13, .03, .02], shL: [-.2, .72, 0], shR: [.2, .72, 0], arm: .2, lo: .05, lg: .42, cb: .6, hd: .86, ah: .74 },
  tejedora: { pel: [0, .42, 0], chest: [0, .6, 0], head: [0, .86, 0], hipL: [-.08, .4, 0], kneeL: [-.09, .21, 0], footL: [-.1, .03, .02], hipR: [.08, .4, 0], kneeR: [.09, .21, 0], footR: [.1, .03, .02], shL: [-.22, .7, 0], shR: [.22, .7, 0], arm: .2, lo: .06, lg: .42, cb: .6, hd: .86, ah: .72 },
  vigia: { pel: [0, .44, 0], chest: [0, .6, 0], head: [0, .8, 0], hipL: [-.09, .42, 0], kneeL: [-.11, .22, 0], footL: [-.13, .03, .02], hipR: [.09, .42, 0], kneeR: [.11, .22, 0], footR: [.12, .03, .02], shL: [-.16, .7, 0], shR: [.16, .7, 0], arm: .165, lo: .05, lg: .43, cb: .6, hd: .8, ah: .7 },
  voltio: { pel: [0, .42, 0], chest: [0, .6, 0], head: [0, .85, 0], hipL: [-.11, .4, 0], kneeL: [-.12, .21, 0], footL: [-.13, .03, .02], hipR: [.11, .4, 0], kneeR: [.12, .21, 0], footR: [.14, .03, .02], shL: [-.24, .72, 0], shR: [.24, .72, 0], arm: .22, lo: .2, lg: .41, cb: .6, hd: .85, ah: .76 },
  ancla: { pel: [0, .37, 0], chest: [0, .56, 0], head: [0, .85, 0], hipL: [-.13, .35, 0], kneeL: [-.13, .18, 0], footL: [-.14, .03, .02], hipR: [.14, .35, 0], kneeR: [.14, .18, 0], footR: [.16, .03, .02], shL: [-.33, .66, 0], shR: [.33, .66, 0], arm: .3, lo: .12, lg: .36, cb: .56, hd: .85, ah: .72, wk: .8, sw: .7 },
  espora: { pel: [0, .38, 0], chest: [0, .56, 0], head: [0, .76, 0], hipL: [-.1, .35, 0], kneeL: [-.1, .17, 0], footL: [-.11, .03, .02], hipR: [.1, .35, 0], kneeR: [.1, .17, 0], footR: [.12, .03, .02], shL: [-.25, .66, 0], shR: [.25, .66, 0], arm: .22, lo: .12, lg: .37, cb: .56, hd: .76, ah: .72 },
  acida: { cx: .02, pel: [.02, .42, 0], chest: [.02, .6, 0], head: [.02, .82, 0], hipL: [-.07, .4, 0], kneeL: [-.07, .2, 0], footL: [-.07, .03, .02], hipR: [.12, .4, 0], kneeR: [.13, .2, 0], footR: [.15, .03, .02], shL: [-.18, .7, 0], shR: [.22, .7, 0], arm: .19, lo: .1, lg: .42, cb: .6, hd: .82, ah: .72 },
  colmena: { pel: [0, .4, 0], chest: [0, .58, 0], head: [0, .8, 0], hipL: [-.09, .36, 0], kneeL: [-.11, .19, 0], footL: [-.14, .03, .02], hipR: [.09, .36, 0], kneeR: [.11, .19, 0], footR: [.14, .03, .02], shL: [-.22, .66, 0], shR: [.22, .66, 0], arm: .21, lo: .07, lg: .36, cb: .58, hd: .78, ah: .66, la: .22, lz: -1, aa: -.6, wk: .7, sw: .4, aimArm: null, eyes: { y: .874, x: .0335, cx: .0056, w: .016, h: .016, c: 0x05060a, round: 1, dz: .004 } },
};
// las skins 3D usan el esqueleto de su héroe base
for (const [k, b] of [['vega_navidad', 'vega'], ['coloso_halloween', 'coloso'], ['bastion_verano', 'bastion'], ['sombra_espectral', 'sombra'], ['sombra_carmesi', 'sombra'], ['sombra_dorada', 'sombra']]) if (RIGS[b] && !RIGS[k]) RIGS[k] = { ...RIGS[b], keep: undefined };
for (const k in KEEP_ZONES) if (RIGS[k]) RIGS[k].keep = KEEP_ZONES[k].zones;
const sst = (a, b, x) => { let t = (x - a) / (b - a); t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function segD(p, a, b) { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); }
// Vigía: el dron viene pegado al modelo; lo separo para que vuele alrededor de ella
const DRONE = { vigia: { x: .17, y: .22 } };
function splitDrone(m, key) {
  const D = DRONE[key]; if (!D) return null; let src = null; m.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src || !src.geometry.index) return null;
  const g = src.geometry, P = g.attributes.position, ix = g.index.array, body = [], dr = [];
  for (let f = 0; f < ix.length; f += 3) { let all = true; for (let k = 0; k < 3; k++) { const v = ix[f + k]; if (!(P.getX(v) > D.x && P.getY(v) > D.y)) all = false; } (all ? dr : body).push(ix[f], ix[f + 1], ix[f + 2]); }
  if (!dr.length) return null;
  g.setIndex(body);
  const dg = new THREE.BufferGeometry(); for (const n in g.attributes) dg.setAttribute(n, g.attributes[n].clone()); dg.setIndex(dr);
  const used = new Set(dr), c = new THREE.Vector3(), q = new THREE.Vector3(); let n = 0; for (const v of used) { c.add(q.fromBufferAttribute(P, v)); n++; } c.divideScalar(n);
  dg.translate(-c.x, -c.y, -c.z);
  const dm = new THREE.Mesh(dg, src.material); dm.scale.setScalar(1.5); dm.userData.home = c.clone(); return dm;
}
let DRONE_P = null; // modelo 3D del dron de Vigía (glb_dron.js), se carga una vez y se clona
function droneHolder(split) {
  const G = new THREE.Group(); G.userData.home = split.userData.home;
  if (!DRONE_P) { const b = glbBuffer('dron'); DRONE_P = b ? new GLTFLoader().parseAsync(b, '') : Promise.resolve(null); }
  DRONE_P.then(g => { if (!g) { G.add(split); return; } const d = g.scene.clone(true); d.scale.setScalar(.26); d.rotation.y = Math.PI; outline(d, .03); G.add(d); });
  return G;
}
// Torreta 3D de guerra (glb_torreta.js): base fija + cabeza que gira. Para nuestro equipo, el rojo pasa a azul.
let TUR3_P = null; const TUR3_TEX = {};
function tur3(ally) {
  if (!TUR3_P) { const b = glbBuffer('torreta'); TUR3_P = b ? new GLTFLoader().parseAsync(b, '') : Promise.resolve(null); }
  return TUR3_P.then(g => {
    if (!g) return null; let src = null; g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return null;
    const geo = src.geometry, P = geo.attributes.position, ix = geo.index.array, head = [], base = [];
    for (let f = 0; f < ix.length; f += 3) { const hd = P.getY(ix[f]) > -.09 && P.getY(ix[f + 1]) > -.09 && P.getY(ix[f + 2]) > -.09; (hd ? head : base).push(ix[f], ix[f + 1], ix[f + 2]); }
    let mat = src.material.clone();TUR3_TEX.r=src.material.map;
    if (ally) { if (!TUR3_TEX.a) { const im = mat.map.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0); const d = c2.getImageData(0, 0, cv.width, cv.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) { const r = a[i], gg = a[i + 1], b = a[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx > 40 && r === mx && (mx - mn) / mx > .45 && gg < r * .55) { a[i] = mn; a[i + 1] = mn + (mx - mn) * .45; a[i + 2] = mx; } }
        c2.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = mat.map.flipY; t.colorSpace = mat.map.colorSpace; TUR3_TEX.a = t; }
      mat.map = TUR3_TEX.a; }
    const mk = idx => { const gg = new THREE.BufferGeometry(); for (const n in geo.attributes) gg.setAttribute(n, geo.attributes[n].clone()); gg.setIndex(idx); const m = new THREE.Mesh(gg, mat); m.castShadow = true; return m; };
    const root = new THREE.Group(), bm = mk(base), hg = new THREE.Group(), hm = mk(head);
    const bx = new THREE.Box3().setFromObject(g.scene), k = 1.1 / (bx.max.y - bx.min.y);
    root.scale.setScalar(k); bm.position.y = -bx.min.y; hg.position.y = -bx.min.y; hg.add(hm); root.add(bm, hg); outline(root, .02);
    root.userData.head = hg; return root;
  });
}
// coloca un GLB muchas veces (spots: [x, z, escala, giro]); fit 'h' = altura dada, 'w' = ancho dado
function instGLB(g, spots, size, fit, maxH, minD) {
  let src = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src || !spots.length) return null;
  const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
  const b = geo.boundingBox, sz = b.getSize(new THREE.Vector3()); let k = fit === 'h' ? size / sz.y : fit === 'box' ? 1 : size / Math.max(sz.x, sz.z); if (maxH && sz.y * k > maxH) k = maxH / sz.y;
  geo.translate(-(b.min.x + sz.x / 2), -b.min.y, -(b.min.z + sz.z / 2));
  if (fit === 'box') geo.scale(size[0] / sz.x, size[1] / sz.y, size[2] / sz.z); // ocupa justo la casilla, como los muros
  else geo.scale(k, k, minD && sz.z * k < minD ? minD / sz.z : k); // minD: grosor mínimo (vallas finas)
  const im = new THREE.InstancedMesh(geo, src.material, spots.length); im.castShadow = true; im.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach(([x, z, s, a], i) => { q.setFromEuler(e.set(0, a, 0)); m4.compose(v.set(x, 0, z), q, sc.setScalar(s)); im.setMatrixAt(i, m4); });
  return im;
}
const BLUE_TEX = new Map(); // textura con el rojo pasado a azul (equipo propio), una por textura
function blueTex(map) {
  if (BLUE_TEX.has(map)) return BLUE_TEX.get(map); const im = map.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c2 = cv.getContext('2d'); c2.drawImage(im, 0, 0); const d = c2.getImageData(0, 0, cv.width, cv.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const r = a[i], gg = a[i + 1], b = a[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (mx > 40 && r === mx && (mx - mn) / mx > .45 && gg < r * .55) { a[i] = mn; a[i + 1] = mn + (mx - mn) * .45; a[i + 2] = mx; } }
  c2.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = map.flipY; t.colorSpace = map.colorSpace; BLUE_TEX.set(map, t); return t;
}
const MURO_TEX=new Set();let MURO_P = null; // bloque del muro de escudos de Muralla (glb_muro.js)
function muroBlock(ally) {
  if (!MURO_P) { const b = glbBuffer('muro_muralla'); MURO_P = b ? new GLTFLoader().parseAsync(b, '') : Promise.resolve(null); }
  return MURO_P.then(g => { if (!g) return null; const m = g.scene.clone(true), bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3());
    m.traverse(o => { if (o.isMesh) { o.castShadow=true;o.geometry=o.geometry.clone();o.material=o.material.clone();for(const t of Object.values(o.material))if(t&&t.isTexture)MURO_TEX.add(t);if(ally&&o.material.map)o.material.map=blueTex(o.material.map); } });
    const w = new THREE.Group(); m.position.set(-(bx.min.x + sz.x / 2), -bx.min.y, -(bx.min.z + sz.z / 2)); w.add(m); w.scale.set(.55 / sz.x, 1.0 / sz.y, .98 / sz.z); return w; });
}
function flyDrone(dm, t, scan) {
  const r = .4 + scan * .3, a = t * (.7 + scan * 1.2), h = dm.userData.home;
  dm.position.set(Math.cos(a) * r, h.y + .02 + Math.sin(t * 3.1) * .025, Math.sin(a) * r);
  dm.rotation.y = -a - Math.PI / 2; dm.rotation.z = Math.sin(t * 2) * .12;
}
export function autoRig(root, J) {
  let src = null; root.traverse(o => { if (o.isMesh && !src) src = o; }); root.updateMatrixWorld(true);
  const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
  const y0 = geo.boundingBox.min.y, Hh = geo.boundingBox.max.y - y0;
  const P = k => new THREE.Vector3(J[k][0], y0 + J[k][1] * Hh, J[k][2]);
  const names = ['root', 'pel', 'chest', 'head', 'thL', 'shinL', 'ftL', 'thR', 'shinR', 'ftR', 'armL', 'armR'], par = { pel: 'root', chest: 'pel', head: 'chest', thL: 'pel', shinL: 'thL', ftL: 'shinL', thR: 'pel', shinR: 'thR', ftR: 'shinR', armL: 'chest', armR: 'chest' };
  const at = { root: new THREE.Vector3(), pel: P('pel'), chest: P('chest'), head: P('head'), thL: P('hipL'), shinL: P('kneeL'), ftL: P('footL'), thR: P('hipR'), shinR: P('kneeR'), ftR: P('footR'), armL: P('shL'), armR: P('shR') };
  const B = {}, bones = names.map(n => { const b = new THREE.Bone(); b.name = n; B[n] = b; return b; });
  for (const n of names) if (par[n]) { B[par[n]].add(B[n]); B[n].position.copy(at[n]).sub(at[par[n]]); }
  const idx = [], wt = [], bIdx = [], bWt = [], hard = new Uint8Array(geo.attributes.position.count), p = new THREE.Vector3(), pos = geo.attributes.position, I = n => names.indexOf(n);
  const put = (inf, A, W) => { const top = inf.filter(a => a[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = top.reduce((a, b) => a + b[1], 0) || 1; for (let k = 0; k < 4; k++) { A.push(top[k] ? I(top[k][0]) : 0); W.push(top[k] ? top[k][1] / sum : 0); } };
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i); const yn = (p.y - y0) / Hh, ax = Math.abs(p.x); let inf = null; const body = [];
    const axc = Math.abs(p.x - (J.cx || 0)), low = yn < (J.ly2 || (J.cb || .57) - .06);
    const loS = p.x < (J.cx || 0) ? (J.loL ?? J.lo) : (J.loR ?? J.lo);
    if ((low ? axc > (J.la !== undefined && p.z > J.lz && yn < (J.ly || 1) ? J.la : J.arm - .01) : axc > J.arm - .03) && yn > (loS || .1) && yn < (J.ah || .86)) {
      const w = low ? 1 : sst(J.arm - .06, J.arm + .06, axc); inf = [[p.x < (J.cx || 0) ? 'armL' : 'armR', w], ['chest', 1 - w]]; if (low) hard[i] = p.x < (J.cx || 0) ? 1 : 2;
    }
    if (yn < (J.lg || .47) + .06 && ax < .5) {
      const dL = segD(p, at.thL, at.shinL), dL2 = segD(p, at.shinL, at.ftL), dR = segD(p, at.thR, at.shinR), dR2 = segD(p, at.shinR, at.ftR);
      const L = Math.min(dL, dL2) <= Math.min(dR, dR2), s = L ? 'L' : 'R', kn = (L ? J.kneeL : J.kneeR)[1];
      const wLeg = sst((J.lg || .47) + .05, (J.lg || .47) - .05, yn), wSh = sst(kn + .05, kn - .05, yn), wFt = sst(.09, .04, yn);
      body.push(['th' + s, wLeg * (1 - wSh)], ['shin' + s, wLeg * wSh * (1 - wFt)], ['ft' + s, wLeg * wSh * wFt], ['pel', 1 - wLeg]);
    } else { const cb = J.cb || .57, hd = J.hd || .82, wc = sst(cb - .07, cb + .07, yn), wh = sst(hd - .04, hd + .04, yn); body.push(['pel', 1 - wc], ['chest', wc * (1 - wh)], ['head', wc * wh]); }
    put(inf || body, idx, wt); put(body, bIdx, bWt);
  }
  { // zonas que se quedan blancas en todos los colores (J.keep: [{y:[a,b], ax:[a,b] | x:[a,b]}])
    const kp = new Float32Array(pos.count); const cx0 = J.cx || 0;
    if (J.keep) for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); const yn = (p.y - y0) / Hh, xn = (p.x - cx0) / Hh, ax = Math.abs(xn);
      for (const R of J.keep) if (yn >= R.y[0] && yn <= R.y[1] && (!R.ax || (ax >= R.ax[0] && ax <= R.ax[1])) && (!R.x || (xn >= R.x[0] && xn <= R.x[1])) && (!R.z || (p.z / Hh >= R.z[0] && p.z / Hh <= R.z[1]))) { kp[i] = J.keep.indexOf(R) + 1; break; } }
    geo.setAttribute('aKeep', new THREE.BufferAttribute(kp, 1));
  }
  if (geo.index) { // separar el brazo del arma del cuerpo para que no se estire al apuntar
    const ix = geo.index.array, nv = pos.count, extra = [], remap = new Map(), nix = new Uint32Array(ix.length);
    for (let f = 0; f < ix.length; f += 3) {
      const a = ix[f], b = ix[f + 1], c = ix[f + 2], h = [hard[a], hard[b], hard[c]], arms = h.filter(x => x).length;
      if (arms === 0 || arms === 3) { nix[f] = a; nix[f + 1] = b; nix[f + 2] = c; continue; }
      const side = arms >= 2 ? (h[0] || h[1] || h[2]) : 0;
      for (let k = 0; k < 3; k++) {
        const v = ix[f + k]; if (hard[v] === side) { nix[f + k] = v; continue; }
        if (side === 0 && hard[v] === 0) { nix[f + k] = v; continue; }
        const key = v * 4 + side; let nvx = remap.get(key); if (nvx === undefined) { nvx = nv + extra.length; extra.push([v, side]); remap.set(key, nvx); } nix[f + k] = nvx;
      }
    }
    if (extra.length) {
      for (const name in geo.attributes) {
        const at0 = geo.attributes[name], sz = at0.itemSize, arr = new Float32Array((nv + extra.length) * sz), g = (v, q) => at0.getComponent(v, q);
        for (let v = 0; v < nv; v++) for (let q = 0; q < sz; q++) arr[v * sz + q] = g(v, q);
        extra.forEach(([v], j) => { for (let q = 0; q < sz; q++) arr[(nv + j) * sz + q] = g(v, q); });
        geo.setAttribute(name, new THREE.BufferAttribute(arr, sz, false));
      }
      extra.forEach(([v, side]) => { if (side === 0) { for (let q = 0; q < 4; q++) { idx.push(bIdx[v * 4 + q]); wt.push(bWt[v * 4 + q]); } } else { idx.push(I(side === 1 ? 'armL' : 'armR'), 0, 0, 0); wt.push(1, 0, 0, 0); } });
      geo.setIndex(new THREE.BufferAttribute(nix, 1));
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  const sk = new THREE.SkinnedMesh(geo, src.material); sk.add(B.root); sk.bind(new THREE.Skeleton(bones)); sk.frustumCulled = false;
  src.parent.remove(src); root.add(sk);
  const ang = (a, b) => { const v = at[b].clone().sub(at[a]); return Math.atan2(v.z, -v.y); };
  if (J.eyes) { // ojos que brillan (visor oscuro)
    const E = J.eyes, ey = y0 + E.y * Hh; let zf = -1e9; const pp = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { pp.fromBufferAttribute(pos, i); if (Math.abs(pp.x - (E.cx ?? (J.cx || 0)) - E.x * Hh) < .02 * Hh && Math.abs(pp.y - ey) < .02 * Hh) zf = Math.max(zf, pp.z); }
    const m = new THREE.MeshBasicMaterial({ color: E.c, toneMapped: false });
    const ecx = E.cx ?? (J.cx || 0);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(E.round ? new THREE.CircleGeometry(E.w * Hh / 2, 16) : new THREE.BoxGeometry(E.w * Hh, E.h * Hh, .01 * Hh), m); e.position.set(ecx + sx * E.x * Hh - at.head.x, ey - at.head.y, zf + (E.dz ?? -.006) * Hh - at.head.z); e.rotation.z = sx * (E.tilt || .12); e.userData.ol = 1; B.head.add(e); }
  }
  // boca del arma: punto del antebrazo del arma que queda más adelante al apuntar (para que las balas salgan del cañón)
  let muz = null; { const a = J.aimArm ? (J.aa || -1.05) : 0, ca = Math.cos(a), sa = Math.sin(a); let best = -1e9; const q = new THREE.Vector3();
    for (const side of J.aimArm ? [J.aimArm === 'armL' ? 1 : 2] : [1, 2]) { const arm = side === 1 ? 'armL' : 'armR'; // sin brazo de apuntar: el que lleva el arma más adelantada
      for (let i = 0; i < pos.count; i++) { if (hard[i] !== side) continue; q.fromBufferAttribute(pos, i).sub(at[arm]); const z2 = q.y * sa + q.z * ca; if (z2 > best) { best = z2; muz = { arm, local: q.clone() }; } } } }
  return { aa: J.aa, wk: J.wk || 1, sw: J.sw || 1, height:Hh, sk, B, muz, rest: { thL: ang('thL', 'shinL'), shL: ang('shinL', 'ftL'), thR: ang('thR', 'shinR'), shR: ang('shinR', 'ftR') } };
}
export function poseRig(rg, moving, p, t, k, aimOn, aimArm, ctx={}) {
  const B=rg.B,r=rg.rest,P=ctx.profile||DEFAULT_MOTION,blend=typeof moving==='number'?clamp01(moving):+!!moving;
  const forward=ctx.forward??1,side=ctx.side||0,jump=ctx.jump||0,land=ctx.land||0,dash=ctx.dash||0,knock=ctx.knock||0;
  const active=Math.max(jump,land,dash,knock), gait=blend*(1-active), A=.55*rg.wk*gait;
  const leg=(s,ph)=>{
    const swing=Math.sin(ph), sign=s==='L'?1:-1;
    const a=A*swing*forward + rg.wk*(jump*.22+land*.13+dash*.17*sign-knock*.10);
    const bend=.045*(1-gait)+(.08+.60*Math.max(0,Math.cos(ph))**2)*rg.wk*gait + rg.wk*(jump*.42+land*.34+dash*.18+knock*.16);
    const rt=r['th'+s],rs=r['sh'+s],th=B['th'+s],sh=B['shin'+s],ft=B['ft'+s];
    th.rotation.set(-(a-rt),0,side*A*swing*.46+sign*(dash*.055+land*.045));
    sh.rotation.set(-((a-bend-rs)-(a-rt)),0,-th.rotation.z*.40);
    ft.rotation.set(-.35*(th.rotation.x+sh.rotation.x-rt-rs)*gait,0,-th.rotation.z*.28);
  };
  leg('L',p);leg('R',p+Math.PI);
  if(B.pel.userData.y0===undefined)B.pel.userData.y0=B.pel.position.y;
  B.pel.position.y=B.pel.userData.y0+(rg.height||1)*((Math.abs(Math.cos(p))*.020-.013)*gait*P.bob+Math.sin(t*2.15)*.003*(1-gait)-.027*land-.018*dash);
  B.pel.rotation.set(0,Math.sin(p)*.09*gait*P.sway,side*.038*gait);
  B.chest.rotation.set(.045*gait+Math.sin(t*2.15)*.016*(1-gait)-.10*k+.09*land+.10*dash,-Math.sin(p)*.13*gait*P.sway,side*.045*gait);
  const sw=(Math.sin(p)*.35*gait*P.sway+Math.sin(t*1.9)*.035*(1-gait))*rg.sw;
  B.armL.rotation.set(-sw+jump*.12*rg.sw,0,-jump*.12*rg.sw);
  B.armR.rotation.set(sw+jump*.12*rg.sw,0,jump*.12*rg.sw);
  const power=ctx.castPower||0,gesture=ctx.cast||P.cast;
  if(gesture==='throw'){B.chest.rotation.x+=.10*power;B.chest.rotation.y-=.13*power;B.armL.rotation.x-=.08*power*rg.sw;B.armR.rotation.x-=.08*power*rg.sw;}
  if(gesture==='guard'||gesture==='support'){B.chest.rotation.x-=.065*power;B.armL.rotation.z-=.09*power*rg.sw;B.armR.rotation.z+=.09*power*rg.sw;}
  if(gesture==='energy'){B.chest.rotation.x-=.07*power;B.chest.rotation.y+=.08*power;}
  if(dash){B.chest.rotation.x+=.10*dash;B.chest.rotation.y+=(P.dash==='slash'?.19:P.dash==='spin'?.12:0)*dash;}
  if(B.head)B.head.rotation.set(-.035*gait-.05*dash+Math.sin(t*1.4)*.009,-B.chest.rotation.y*.25,-side*.025*gait);
  const aimBlend=typeof aimOn==='number'?clamp01(aimOn):+!!aimOn;
  if(aimArm&&(aimBlend>.001||k)){const arm=B[aimArm],other=aimArm==='armL'?B.armR:B.armL,ab=clamp01(Math.max(aimBlend,k*.45))*(1-dash*.65);
    const target=(rg.aa||-1.05)+.22*k+(gesture==='throw'?-.21*power:0);
    arm.rotation.x+=(target-arm.rotation.x)*ab;arm.rotation.z+=(aimArm==='armL'?-1:1)*.15*ab;
    other.rotation.x+=(-sw*.45-other.rotation.x)*ab;
  }else if(aimArm===undefined&&rg.muz?.arm){const arm=B[rg.muz.arm],ab=clamp01(Math.max(aimBlend,k*.45))*(1-dash*.65);arm.rotation.x+=(-.22+.07*k-.14*(gesture==='throw'?power:0)-arm.rotation.x)*ab*rg.sw;
  }
}

function outline(root, frac, aura) {
  const bx = new THREE.Box3().setFromObject(root), sz = bx.getSize(new THREE.Vector3()); const list = [];
  root.traverse(o => { if (o.isMesh && !o.userData.ol) list.push(o); });
  for (const o of list) {
    const geo = o.geometry; if (!geo.attributes.normal) geo.computeVertexNormals();
    const sc = new THREE.Vector3(); o.getWorldScale(sc); const th = frac * Math.max(sz.x, sz.y, sz.z) / Math.max(sc.x, 1e-6);
    const m = aura ? aura : new THREE.MeshBasicMaterial({ color: 0x15171f, side: THREE.BackSide });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * ' + th.toFixed(5) + ';');
      if (aura) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xyz += normalize(mvPosition.xyz) * ' + (aura.userData.push || .4).toFixed(3) + '; gl_Position = projectionMatrix * mvPosition;'); }; // aura: se empuja hacia atrás en la línea de visión, solo asoma por el contorno
    if (aura) m.customProgramCacheKey = () => 'aura' + th.toFixed(5);
    let ol; if (o.isSkinnedMesh) { ol = new THREE.SkinnedMesh(geo, m); ol.bind(o.skeleton, o.bindMatrix); ol.frustumCulled = false; o.parent.add(ol); ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); } else { ol = new THREE.Mesh(geo, m); o.add(ol); }
    ol.userData.ol = 1; if (aura) { ol.userData.aura = 1; ol.renderOrder = -1; }
  }
}
// ---------- skin Aura: armadura negra + perfil amarillo brillante detrás del héroe, halo y chispas ----------
let haloTex = null;
function auraHaloTex() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,220,80,.7)'); gr.addColorStop(.5, 'rgba(255,196,40,.4)'); gr.addColorStop(1, 'rgba(255,170,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  haloTex = new THREE.CanvasTexture(c); haloTex.colorSpace = THREE.SRGBColorSpace; return haloTex;
}
export function addAura(model, holder, push = .4) {
  // perfil: casco invertido más grueso que el contorno negro, se ve por detrás desde cualquier ángulo
  const hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .78, .12), side: THREE.BackSide, transparent: true, opacity: .95, depthWrite: false, toneMapped: false }); hm.userData.push = push;
  outline(model, push < .3 ? .027 : .022, hm);
  // halo suave detrás del cuerpo
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraHaloTex(), transparent: true, depthWrite: false, toneMapped: false }));
  halo.scale.set(1.9, 2.1, 1); halo.position.y = .78; halo.renderOrder = -2; holder.add(halo);
  return { mat: hm, halo, spark: 0 };
}
function pulseAura(A, t) {
  const k = .82 + Math.sin(t * 3.2) * .18; A.mat.color.setRGB(1 * k + .15, .78 * k + .1, .12 * k);
  A.halo.material.opacity = .75 + Math.sin(t * 2.1) * .25;
}

// ---------- color de armadura ajustable (cambia el tono de la armadura en la textura) ----------
const HSV = `vec3 rgb2hsv_(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);float e=1.0e-10;return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x);}
vec3 hsv2rgb_(vec3 c){vec4 K=vec4(1.,2./3.,1./3.,3.);vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www);return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y);}`;
const kmCache = {};
function keepMapTex(k) {
  if (kmCache[k]) return kmCache[k];
  const t = new THREE.TextureLoader().load(window.KEEP_MAPS[k]); t.flipY = false; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace;
  return (kmCache[k] = t);
}
if (window.KEEP_MAPS) for (const k in window.KEEP_MAPS) keepMapTex(k); // precarga
export function applyArmorColor(mats, heroKey, colorId) {
  if (colorId && colorId.startsWith('m:')) return; // skin 3D: colores propios
  if (colorId === 'aura') colorId = 'negro'; // Aura usa la armadura negra
  const c0 = ARMOR_COLORS.find(x => x.id === colorId) || ARMOR_COLORS[0]; const A = ARMOR_HUE[heroKey]; const J = RIGS[heroKey] || {};
  const KC = { white: [1, 1, 1], black: [.13, .13, .15], dark: [.2, .21, .24], grey: [.46, .48, .53], red: [.86, .1, .12] };
  const keepOn = (J.keep || []).map(R => !R.off && !(R.only && !R.only.includes(c0.id)));
  const keep = keepOn.some(Boolean); if ((c0.id === 'orig' && !keep) || !A) return;
  const KM = keep && heroKey !== 'medica' && window.KEEP_MAPS && window.KEEP_MAPS[heroKey] ? keepMapTex(heroKey) : null;
  const uKC = [], uKH = []; for (let i = 0; i < 8; i++) { const R = (J.keep || [])[i]; const col = R ? (Array.isArray(R.col) ? R.col : KC[R.col || 'white']) : [1, 1, 1];
    uKC.push(new THREE.Vector4(col[0], col[1], col[2], R && keepOn[i] ? 1 : 0)); uKH.push(new THREE.Vector4(R && (R.h || R.nh) ? (R.h || R.nh)[0] : (R && R.sMax) || .25, R && (R.h || R.nh) ? (R.h || R.nh)[1] : 0, R && R.h ? 1 : R && R.nh ? -1 : 0, R && R.soft ? 1 : R && R.dk ? 2 : R && R.nd ? 3 : 0)); }
  const ov = (A.over || {})[c0.id] || {}; const c = c0.id === 'orig' ? { h: 0, s: 1, v: 1, off: 1 } : { ...c0, ...ov }; const KH0 = J.keepH;
  for (const m of mats) {
    if (!m.map) continue;
    // a: tono de la armadura, margen, tono nuevo, teñir grises (0/1) · b: saturación y brillo del color elegido
    // c: saturación mínima para contar como armadura, brillo máximo, saturación mínima del resultado, cuánto aclarar lo oscuro
    m.userData.arm = { a: new THREE.Vector4(A.h, A.r, c.h, A.grey ? 1 : 0), b: new THREE.Vector3(c.s || 1, c.v || 1, c.off ? 0 : 1), c: new THREE.Vector4(A.sMin ?? .2, A.vMax ?? 1.1, c.h < 0 ? 0 : (c.sat ?? A.sat ?? 0), A.lift ?? 0), d: new THREE.Vector3(A.gLo ?? .16, A.gHi ?? .86, A.gS ?? .13), kc: uKC, kh: uKH, k: keep ? 1 : 0, km: KM };
    m.onBeforeCompile = sh => {
      sh.uniforms.uArm = { value: m.userData.arm.a }; sh.uniforms.uArm2 = { value: m.userData.arm.b }; sh.uniforms.uArm3 = { value: m.userData.arm.c }; sh.uniforms.uArm4 = { value: m.userData.arm.d }; sh.uniforms.uKeepOn = { value: m.userData.arm.k }; sh.uniforms.uKeepMap = { value: m.userData.arm.km }; sh.uniforms.uUseKM = { value: m.userData.arm.km ? 1 : 0 }; sh.uniforms.uKC = { value: m.userData.arm.kc }; sh.uniforms.uKH = { value: m.userData.arm.kh };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKeep; flat varying float vKeep;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vKeep = aKeep;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uArm; uniform vec3 uArm2; uniform vec4 uArm3; uniform vec3 uArm4; uniform float uKeepOn; uniform sampler2D uKeepMap; uniform float uUseKM; uniform vec4 uKC[8]; uniform vec4 uKH[8]; flat varying float vKeep;\n' + HSV)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 orig0 = diffuseColor.rgb;
        { vec3 sc = pow(max(diffuseColor.rgb, 0.), vec3(1. / 2.2)); vec3 hv = rgb2hsv_(sc);
          float dd = hv.x - uArm.x; dd -= floor(dd + .5); float d = abs(dd);
          float wh = (1. - smoothstep(uArm.y * .55, uArm.y, d)) * smoothstep(uArm3.x, uArm3.x + .12, hv.y) * smoothstep(.04, .1, hv.z) * (1. - smoothstep(uArm3.y, uArm3.y + .1, hv.z));
          float wg = uArm.w * (1. - smoothstep(uArm4.z, uArm4.z + .11, hv.y)) * smoothstep(uArm4.x, uArm4.x + .1, hv.z) * (1. - smoothstep(uArm4.y, uArm4.y + .1, hv.z));
          float w = max(wh, wg) * uArm2.z;
          if (w > 0.) { float nh = uArm.z < 0. ? hv.x : (wg > wh ? uArm.z : fract(uArm.z + dd));
            float v0 = mix(hv.z, .3 + hv.z * .75, uArm3.w);
            float s0 = max(hv.y * uArm2.x, uArm3.z * (wg > wh ? .85 : 1.));
            vec3 n = hsv2rgb_(vec3(nh, clamp(s0, 0., 1.), clamp(v0 * uArm2.y, 0., 1.)));
            diffuseColor.rgb = mix(diffuseColor.rgb, pow(n, vec3(2.2)), w); } }
        int ki = uUseKM > 0. ? int(texture2D(uKeepMap, vMapUv).r * 255. / 20. + .5) : int(vKeep + .5);
        if (uKeepOn > 0. && ki > 0) { vec4 K = uKC[ki - 1]; vec4 KH = uKH[ki - 1];
          if (K.w > 0.) { vec3 so = pow(max(orig0, 0.), vec3(1. / 2.2)); vec3 ho = rgb2hsv_(so);
            float hk = KH.w > 2.5 ? smoothstep(.22, .34, ho.z) : KH.w > 1.5 ? (1. - smoothstep(.36, .5, ho.z)) * (1. - smoothstep(.4, .55, ho.y)) : KH.w > .5 ? 1. - smoothstep(KH.x - .07, KH.x + .07, ho.y) : 1.;
            if (KH.z != 0.) { float e = ho.x - KH.x; e -= floor(e + .5); float hm = (1. - smoothstep(KH.y * .6, KH.y, abs(e))) * smoothstep(.12, .25, ho.y); hk *= KH.z > 0. ? hm : 1. - hm; }
            float lum = dot(so, vec3(.299, .587, .114)); vec3 wv = K.rgb * (.5 + lum * .62);
            diffuseColor.rgb = mix(diffuseColor.rgb, pow(clamp(wv, 0., 1.), vec3(2.2)), hk); } }`);
    };
    m.customProgramCacheKey = () => 'armor4';
    m.needsUpdate = true;
  }
}

const TL = new THREE.TextureLoader(); const texCache = {};
function imgTex(name, rx = 1, ry = 1) {
  const key = name + rx + 'x' + ry; if (texCache[key]) return texCache[key];
  const t = TL.load('tex/' + name + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return (texCache[key] = t);
}


// ---------- efectos 2D (proyectiles, zonas y estelas hechas por prompt) ----------
const FX_AR = {"acida": 1.444, "aguijon": 1.593, "aguijon_s": 0.995, "ancla_h": 1.302, "bastion": 1.824, "brasa": 1.417, "chispa": 1.702, "colmena": 1.239, "coloso": 1.12, "cuchilla": 0.966, "espora": 1.136, "garra": 1.73, "h_amarillo": 1.11, "h_amarillo2": 0.958, "h_amarillo3": 1.027, "h_cian": 0.997, "h_cian2": 1.067, "h_cian3": 0.973, "h_morado": 0.989, "h_morado2": 1.038, "h_morado3": 0.969, "h_naranja": 1.035, "h_naranja2": 1.046, "h_naranja3": 1.151, "h_rosa": 1.039, "h_rosa2": 1.088, "h_rosa3": 1.04, "h_verde": 1.165, "h_verde2": 1.097, "h_verde3": 1.022, "iman": 1.267, "m_amarillo": 1.396, "m_amarillo2": 1.407, "m_amarillo3": 1.477, "m_cian": 1.302, "m_cian2": 1.455, "m_cian3": 1.444, "m_morado": 1.289, "m_morado2": 1.386, "m_morado3": 1.444, "m_naranja": 1.153, "m_naranja2": 1.371, "m_naranja3": 1.239, "m_rosa": 1.324, "m_rosa2": 1.488, "m_rosa3": 1.627, "m_verde": 1.438, "m_verde2": 1.5, "m_verde3": 1.692, "medica": 1.738, "muralla": 1.315, "riel": 2.194, "riel_s": 1.53, "s_aturdido": 1.052, "s_aturdido2": 1.116, "s_aturdido3": 1.178, "s_cura": 0.831, "s_cura2": 0.758, "s_cura3": 0.966, "s_escudo": 1.097, "s_escudo2": 1.284, "s_escudo3": 1.174, "s_fuego": 0.93, "s_fuego2": 0.872, "s_fuego3": 1.094, "s_lento": 1.038, "s_lento2": 1.041, "s_lento3": 1.113, "s_veneno": 0.961, "s_veneno2": 0.977, "s_veneno3": 1.024, "sombra": 1.696, "t_bastion": 1.251, "t_bastion2": 1.5, "t_blink": 1.247, "t_blink2": 1.211, "t_coloso": 1.055, "t_coloso2": 1.061, "t_cuchilla": 1.079, "t_cuchilla2": 1.289, "t_garra": 1.011, "t_garra2": 1.129, "t_sombra": 1.753, "t_sombra2": 2.133, "vega": 1.873, "vega_g": 1.359, "vigia": 2.844, "vigia_s": 1.949, "voltio": 1.745, "x_electrica": 1.029, "x_electrica2": 1.035, "x_electrica3": 1.167, "x_fuego": 1.003, "x_fuego2": 1.052, "x_fuego3": 1.11, "x_humo": 1.064, "x_humo2": 1.082, "x_humo3": 1.113, "x_plasma": 1.041, "x_plasma2": 1.088, "x_plasma3": 1.091, "x_polvo": 1.019, "x_polvo2": 1.123, "x_polvo3": 1.208, "x_toxica": 1.016, "x_toxica2": 1.07, "x_toxica3": 1.171, "z_acido": 1.0, "z_acido2": 1.0, "z_chispa": 1.0, "z_chispa2": 1.0, "z_colmena": 1.0, "z_colmena2": 1.0, "z_fuego": 1.0, "z_fuego2": 1.0, "z_iman": 1.0, "z_iman2": 1.0, "z_lento": 1.0, "z_lento2": 1.0, "z_medica": 1.0, "z_medica2": 1.0, "z_peligro": 1.0, "z_peligro2": 1.0, "z_pozo": 1.0, "z_pozo2": 1.0, "z_pulso": 1.0, "z_pulso2": 1.0, "z_tormenta": 1.0, "z_tormenta2": 1.0, "z_toxica": 1.0, "z_toxica2": 1.0, "zyrr": 1.107};
// varias versiones de un mismo efecto: se elige una al azar para que no se repita siempre igual
const fxV = n => { const c = [n, n + '2', n + '3'].filter(x => FX_AR[x]); return c[(Math.random() * c.length) | 0]; };
function fxTex(n) { const k = 'fx:' + n; if (texCache[k]) return texCache[k]; const t = TL.load((window.FX_DATA && window.FX_DATA[n]) || 'tex/fx_' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texCache[k] = t); }
const fxGeoC = {}; let FLASH_GEO = null;
// precarga: decodifica y sube a la GPU todas las imágenes de efectos antes de la partida, para que no den tirones la primera vez que salen
export function warmFx(gl) { if (!window.FX_DATA) return Promise.resolve(); const t0 = performance.now();
  return Promise.all(Object.keys(window.FX_DATA).map(n => new Promise(r => { const t = fxTex(n); const ck = () => { if (t.image && t.image.width) { try { gl.initTexture(t); } catch (e) { } r(); } else if (performance.now() - t0 > 15000) r(); else setTimeout(ck, 60); }; ck(); }))); }
// plano tumbado en el suelo; el eje X de la imagen apunta hacia +Z (la dirección del disparo)
function fxPlane(n, len, add, k0) { len *= k0 ?? 1.45; const ar = FX_AR[n] || 1, k = n + ':' + len; const g = fxGeoC[k] || (fxGeoC[k] = new THREE.PlaneGeometry(len, len / ar).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2));
  // los proyectiles comparten material (no cambian de opacidad); las estelas llevan el suyo porque se desvanecen
  const mk = () => new THREE.MeshBasicMaterial({ map: fxTex(n), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const mat = add ? mk() : (fxMatC[n] || (fxMatC[n] = mk()));
  const m = new THREE.Mesh(g, mat); m.renderOrder = 3; return m; }
const fxMatC = {};

// color de efectos de cada héroe (impacto y fogonazo)
const HCOL = { trueno: 'naranja', optica: 'rosa', tejedora: 'morado', vega: 'cian', riel: 'cian', vigia: 'cian', muralla: 'cian', voltio: 'amarillo', chispa: 'amarillo', iman: 'morado', zyrr: 'morado', espora: 'morado', coloso: 'verde', garra: 'verde', acida: 'verde', aguijon: 'verde', medica: 'verde', bastion: 'naranja', brasa: 'naranja', ancla: 'naranja', cerrojo: 'naranja', colmena: 'naranja', cuchilla: 'naranja', sombra: 'rosa' };
const PX_HERO = { trueno: ['bastion', .75], optica: ['sombra', 1.2], tejedora: ['h_morado', .5], vega: ['vega', .75], sombra: ['sombra', .7], muralla: ['muralla', .78], medica: ['medica', .85], vigia: ['vigia', 1.3], brasa: ['brasa', .8], bastion: ['bastion', .5], riel: ['riel', 1.25], cuchilla: ['cuchilla', .72], chispa: ['chispa', .8], iman: ['iman', .85], voltio: ['voltio', .95], zyrr: ['zyrr', .95], coloso: ['coloso', .5], aguijon: ['aguijon', 1.0], garra: ['garra', .75], colmena: ['colmena', .75] };
const PX_SPIN = { tejedora: 6, zyrr: 5, iman: 4, cuchilla: 25 };
const ZONE_FX = { fire: 'z_fuego', poison: 'z_toxica', acid: 'z_acido', storm: 'z_tormenta', web: 'z_lento' }, ZONE_HERO = { medica: 'z_medica', chispa: 'z_chispa', colmena: 'z_colmena', zyrr: 'z_pozo', iman: 'z_iman' }, ZONE_SPIN = { z_pozo: 1.6, z_iman: .5, z_tormenta: .4, z_chispa: .5, z_toxica: .25 };
const TRAIL_HERO = { bastion: 't_bastion', sombra: 't_sombra', cuchilla: 't_cuchilla', coloso: 't_coloso', garra: 't_garra' };

const glbBuf = new ByteLRU(24*1024*1024);
function glbBuffer(name) {
  const cached=glbBuf.get(name);if(cached)return cached;
  const b64 = window.GLB_DATA && window.GLB_DATA[name]; if (!b64) return null;
  const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return glbBuf.set(name,u.buffer);
}


// reserva de modelos ya preparados: cada héroe se lee una vez por adelantado y al usarlo se prepara otro en segundo plano
const GLB_POOL = {};
function parseGLB(buf) { return new GLTFLoader().parseAsync(buf.slice(0), ''); }
function takeGLB(name, buf) {
  const q = GLB_POOL[name] || (GLB_POOL[name] = []);
  const p = q.length ? q.shift() : parseGLB(buf);
  return p.then(g => g || parseGLB(buf));
}
export function warmGLB(names) { for (const n of names) { const b = glbBuffer(n); if (!b) continue; const q = GLB_POOL[n] || (GLB_POOL[n] = []); if (!q.length) q.push(parseGLB(b).catch(() => null)); } }
export function heroModelName(hero, cid) { const sk = skin3d(hero, cid); return sk ? sk.model : MODEL[hero]; }

// ---------- modelos de TRELLIS para objetos del mapa, con brillo que late ----------
function loadPropGLB(name, fit, cb) {
  const buf = glbBuffer(name); if (!buf) return false;
  new GLTFLoader().parseAsync(buf.slice(0), '').then(g => {
    const root = g.scene; root.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(root), sz = bx.getSize(new THREE.Vector3());
    const k = Math.min(fit.h ? fit.h / sz.y : 1e9, fit.w ? fit.w / Math.max(sz.x, sz.z) : 1e9);
    const wrap = new THREE.Group(); root.position.set(-(bx.min.x + sz.x / 2), -bx.min.y, -(bx.min.z + sz.z / 2)); wrap.add(root); wrap.scale.setScalar(k);
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    cb(wrap);
  });
  return true;
}
// glow: lo, hi = umbral de brillo de la textura; sat = peso de los tonos morados; col = color fijo (o null = su propio color)
export function glowify(root, opt) {
  const U = { uPulse: { value: 0.5 }, uCol: { value: new THREE.Color(opt.col || 0xffffff) }, uUse: { value: opt.col ? 1 : 0 }, uWhite: { value: opt.white || 0 } };
  root.traverse(o => {
    if (!o.isMesh) return; const m = o.material.clone(); o.material = m;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform float uPulse; uniform vec3 uCol; uniform float uUse; uniform float uWhite; float gGm; float gLum;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
 { vec3 gc = diffuseColor.rgb; gLum = dot(gc, vec3(.299,.587,.114)) + ${(opt.sat || 0).toFixed(2)} * max(0., gc.b - gc.g);
   gGm = smoothstep(${opt.lo.toFixed(2)}, ${opt.hi.toFixed(2)}, gLum);
   vec3 tc = mix(uCol, vec3(1.), uWhite * smoothstep(.55, .9, gLum));
   diffuseColor.rgb = mix(diffuseColor.rgb, tc * (0.25 + gLum), gGm * uUse * 0.85); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance += mix(diffuseColor.rgb * 1.8, diffuseColor.rgb * 1.2, uUse) * gGm * uPulse;`);
    };
    m.customProgramCacheKey = () => 'glow' + opt.lo + opt.hi + (opt.sat || 0);
  });
  return U;
}

// ---------- texturas por código ----------
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// Release GPU allocations belonging to a retired scene; retain explicitly shared caches.
function releaseGraph(root, sharedG = [], sharedM = []) {
  const keepG = new Set([...Object.values(fxGeoC), FLASH_GEO, ...sharedG]);
  const keepM = new Set([...Object.values(fxMatC), ...sharedM]);
  const keepT = new Set([...Object.values(texCache), ...Object.values(kmCache), ...BLUE_TEX.values(), ...BLUE_TEX.keys(), ...MURO_TEX, ...Object.values(TUR3_TEX)]);
  const gs = new Set(), ms = new Set(), ts = new Set(), skeletons=new Set();
  root.traverse(o => {
    if (o.geometry && !o.isSprite && !keepG.has(o.geometry)) gs.add(o.geometry);
    if (o.isInstancedMesh) o.dispose();if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton);
    for (const m of [].concat(o.material || [])) {
      if (keepM.has(m)) continue;
      ms.add(m);
      for (const v of Object.values(m)) if (v && v.isTexture && !keepT.has(v)) ts.add(v);
    }
  });
  for (const g of gs) g.dispose();
  for (const m of ms) m.dispose();
  for (const t of ts) t.dispose();for(const sk of skeletons)sk.dispose();
}

export class Renderer {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.q = quality || 'alta';
    // calidad: baja (móviles flojos), media (por defecto), alta (antialias y sombras suaves)
    if (this.q !== 'baja' && this.q !== 'media') this.q = 'alta';
    const Q = { baja: { pr: .85, aa: false, sh: false, pm: 160, sm: 512 }, media: { pr: 1.15, aa: false, sh: true, pm: 300, sm: 1024 }, alta: { pr: 1.75, aa: true, sh: true, pm: 600, sm: 2048 } }[this.q]; this.Q = Q; this.pMax = Q.pm;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
    this.gl.shadowMap.enabled = Q.sh;
    this.gl.shadowMap.type = this.q === 'alta' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; // alta: sombras suaves (más ligeras que las difuminadas VSM)
    this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0d1a);
    this.perspectiveCamera = new THREE.PerspectiveCamera(40, 1, 0.5, 120);
    this.orthoCamera = new THREE.OrthographicCamera(-12,12,7,-7,.5,120);
    this.camera = this.orthoCamera; this.viewAspect=1; this.camera.aspect=1;
    this.camPos = new THREE.Vector3(10.5, 14, 30); this.camLook = new THREE.Vector3(10.5, 0, 22);
    const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x302848, 1.0); this.scene.add(hemi); this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.2); sun.position.set(-4, 26, 8); sun.target.position.set(10.5, 0, 15.5);
    sun.castShadow = this.gl.shadowMap.enabled; sun.shadow.mapSize.set(Q.sm, Q.sm); sun.shadow.radius = this.q === 'alta' ? 4 : 1; sun.shadow.blurSamples = 16; sun.shadow.intensity = .42;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 22, bottom: -22, near: 1, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target); this.sun = sun;
    // reflejos suaves para el material PBR de los modelos
    {
      const es = new THREE.Scene(), sg = new THREE.SphereGeometry(10, 32, 16), cols = [], p = sg.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, c = y > 0 ? 0.55 + 0.45 * y : 0.32 + 0.12 * (1 + y); cols.push(c, c, c * 1.05); }
      sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
      const pm = new THREE.PMREMGenerator(this.gl); this.scene.environment = pm.fromScene(es, .04).texture; pm.dispose(); releaseGraph(es); this.scene.environmentIntensity = 1.1;
    }
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.pops = []; this.heroViews = []; this.proj = new Map(); this.gemV = new Map(); this.lobV = new Map(); this.turV = new Map(); this.mineV = new Map(); this.dynWall = new Map(); this.wellV = new Map(); this.strikeV = new Map();
    this.flashes = []; this.trails = [];
    this._initParticles();
    this._initShared();
    this.t = 0;
  }

  setQuality(level) {
    const Q={baja:{pr:.85,sh:false,pm:160,sm:512},media:{pr:1.15,sh:true,pm:300,sm:1024},alta:{pr:1.75,sh:true,pm:600,sm:2048}}[level];
    if(!Q)return;
    this.q=level;this.Q=Q;this.pMax=Q.pm;this.gl.shadowMap.type=level==='alta'?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;this.sun.shadow.radius=level==='alta'?4:1;
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio||1,Q.pr));
    this.gl.shadowMap.enabled=Q.sh;this.sun.castShadow=Q.sh;
    if(this.sun.shadow.mapSize.x!==Q.sm){if(this.sun.shadow.map){this.sun.shadow.map.dispose();this.sun.shadow.map=null;}this.sun.shadow.mapSize.set(Q.sm,Q.sm);}
    this.gl.shadowMap.needsUpdate=true;
    this.resize(innerWidth,innerHeight);
  }
  reduceQuality(level){this.setQuality(level);}

  resize(w, h) {
    this.gl.setSize(w,h,false);this.viewAspect=Math.max(.35,w/h);this.perspectiveCamera.aspect=this.viewAspect;this.perspectiveCamera.updateProjectionMatrix();this.orthoCamera.aspect=this.viewAspect;this.portrait=h>w;const vh=this.orthoView||14;this.orthoCamera.left=-vh*this.viewAspect/2;this.orthoCamera.right=vh*this.viewAspect/2;this.orthoCamera.top=vh/2;this.orthoCamera.bottom=-vh/2;this.orthoCamera.updateProjectionMatrix();
  }

  _initShared() {
    this.geo = {
      bullet: new THREE.CapsuleGeometry(0.07, 0.32, 4, 8).rotateX(Math.PI / 2),
      pellet: new THREE.SphereGeometry(0.11, 10, 8),
      orb: new THREE.IcosahedronGeometry(0.34, 1),
      saw: new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10),
      gem: new THREE.OctahedronGeometry(0.22, 0),
      ring: new THREE.RingGeometry(0.42, 0.52, 40).rotateX(-Math.PI / 2),
      disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
      ringThin: new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2),
    };
    const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
    // color propio del disparo de cada héroe (según su estilo), si no usa el del tipo de arma
    this.heroShot = { aguijon: glow(0xffc93a), colmena: glow(0xffb020), garra: glow(0x9dff5a), iman: glow(0xd46bff), coloso: glow(0x9cff3a), chispa: glow(0xffe066), sombra: glow(0xff5a7a), cuchilla: null, brasa: glow(0xff7a1a), voltio: glow(0x7fe4ff), ancla: glow(0xffc23a), vigia: glow(0xb6ffe0), espora: glow(0xb04dff), acida: glow(0xc8ff2a) };
    this.mat = {
      bullet: glow(0x8ff6ff), pellet: glow(0xffb347), orb: glow(0xb6ff4a), turret: glow(0x9fd0ff),
      orbHalo: new THREE.MeshBasicMaterial({ color: 0x9b5cff, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }),
      gem: new THREE.MeshStandardMaterial({ color: 0xc77dff, emissive: 0x9b4dff, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.2 }),
      slug: glow(0x6fb8ff), med: glow(0x7dffb0), rail: glow(0x7ff3ff), saw: new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: .8, roughness: .25, emissive: 0x551010 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffa200, emissiveIntensity: 1.3, roughness: .15, metalness: .6 }),
      grenade: new THREE.MeshStandardMaterial({ color: 0x3b4a2c, roughness: .5, emissive: 0xff5a1f, emissiveIntensity: .6 }),
      warn: new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.25, depthWrite: false }),
      warnRing: new THREE.MeshBasicMaterial({ color: 0xff5050, transparent: true, opacity: 0.9, depthWrite: false }),
      aim: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }),
      aimSup: new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.45, depthWrite: false }),
    };
  }

  // ---------- mapa ----------
  buildMap(sim) {
    this.sim = sim;
    const W = sim.W, H = sim.H, S = this.q === 'baja' ? 32 : 64;
    const TH = THEMES[this.theme] || THEMES.base; this.TH = TH;
    this.scene.background = new THREE.Color(TH.bg);
    this.hemi.color.setHex(TH.hemi[0]); this.hemi.groundColor.setHex(TH.hemi[1]); this.hemi.intensity = TH.hemi[2];
    this.sun.color.setHex(TH.sun[0]); this.sun.intensity = TH.sun[1];
    const profile=visualProfile(sim.mapKey,this.theme,arenaProfile(sim.mapKey,this.theme));
    this.gl.toneMappingExposure=profile.exposure;
    this.sun.position.set(W/2-11,28,H/2-12);this.sun.target.position.set(W/2,0,H/2);
    // Shadow camera follows the actual arena dimensions; compact duels use a tighter map.
    const extent=Math.hypot(W,H)*.5+3;Object.assign(this.sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:65});
    this.sun.shadow.camera.updateProjectionMatrix();this.sun.shadow.normalBias=.018;this.sun.shadow.bias=-.00045;this.sun.shadow.intensity=.42;
    const IM = this.useImg !== false && TH.img ? TH.img : null;
    const floorTex=canvasTex(W*S,H*S,g=>paintSurface(g,W,H,S,profile));
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(W,H).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:floorTex,roughness:.92,metalness:profile.tech?.08:0}));
    // Subtle original material grain over broad, deliberately quiet painted surfaces.
    // No extra draw call and no gameplay-dependent data in this shader.
    if(IM?.floor){
      const detail=imgTex(IM.floor[0],W/IM.floor[1],H/IM.floor[1]);
      const strength=profile.tech?.22:.40;
      floor.material.onBeforeCompile=shader=>{
        shader.uniforms.uDetail={value:detail};shader.uniforms.uDetailRepeat={value:new THREE.Vector2(W/IM.floor[1],H/IM.floor[1])};
        shader.uniforms.uDetailStrength={value:strength};
        shader.fragmentShader='uniform sampler2D uDetail; uniform vec2 uDetailRepeat; uniform float uDetailStrength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          vec3 grain=texture2D(uDetail,vMapUv*uDetailRepeat).rgb;
          diffuseColor.rgb*=mix(vec3(1.0),clamp(grain*1.65+0.12,vec3(0.65),vec3(1.22)),uDetailStrength);`);
      };
      floor.material.customProgramCacheKey=()=> 'arena-material-v21';
    }
    floor.position.set(W / 2, 0, H / 2); floor.receiveShadow = true; this.world.add(floor);
    // Señalización contextual: nunca dibujar una mina, base u objetivo que no exista.
    const ov=canvasTex(W*32,H*32,g=>{
      const u=32;g.scale(u,u);g.lineWidth=.035;
      g.strokeStyle='rgba(12,21,35,.18)';g.strokeRect(.14,.14,W-.28,H-.28);
      arenaDecals(g,sim,profile,this.q);
      for(let i=0;i<sim.tiles.length;i++)if(sim.tiles[i]===T.METAL){
        const x=i%W+.5,y=Math.floor(i/W)+.5;
        const gr=g.createRadialGradient(x,y,.30,x,y,.83);gr.addColorStop(0,'rgba(8,15,22,.30)');gr.addColorStop(1,'rgba(8,15,22,0)');g.fillStyle=gr;g.fillRect(x-.85,y-.85,1.7,1.7);
      }
      const ring=(x,y,r,col)=>{g.strokeStyle=col;g.lineWidth=.07;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();};
      const tech=['base','acero','neon','fabrica','ciudad'].includes(this.theme);
      if(tech){g.strokeStyle='rgba(190,220,235,.055)';g.lineWidth=.025;for(let y=2;y<H;y+=2)for(let x=2;x<W;x+=2)if(sim.tiles[y*W+x]===T.FLOOR){g.beginPath();g.moveTo(x-.12,y);g.lineTo(x+.12,y);g.moveTo(x,y-.12);g.lineTo(x,y+.12);g.stroke();}}
      if(sim.ffa){for(const h of sim.heroes)ring(h.spawnX,h.spawnY,.68,'rgba(230,225,200,.55)');return;}
      for(const h of sim.heroes){const c=h.team===0?'rgba(75,170,255,.75)':'rgba(255,97,105,.75)';ring(h.spawnX,h.spawnY,.6,c);}
      if(sim.mode==='extraccion'){ring(sim.mine.x,sim.mine.y,2.2,TH.ring);for(const [team,e] of sim.extractors.entries())if(e)ring(e.x,e.y,CFG.depositR,team?'rgba(255,85,90,.85)':'rgba(75,170,255,.85)');}
      if(sim.titan){const x=sim.titan.x;g.fillStyle='rgba(160,205,225,.12)';g.fillRect(x-1.4,2.5,2.8,H-5);g.strokeStyle='rgba(185,220,230,.65)';g.lineWidth=.065;g.setLineDash([.3,.28]);for(const dx of [-1.4,1.4]){g.beginPath();g.moveTo(x+dx,2.5);g.lineTo(x+dx,H-2.5);g.stroke();}g.setLineDash([]);ring(x,2.5,1.2,'rgba(255,85,90,.9)');ring(x,H-2.5,1.2,'rgba(75,170,255,.9)');}
      if(sim.roundMode){g.strokeStyle='rgba(230,225,200,.34)';g.lineWidth=.055;for(const dx of [-1,1]){g.beginPath();g.moveTo(W/2+dx*.7,H/2);g.lineTo(W/2+dx*1.6,H/2);g.stroke();}}
    });
    const ovm=new THREE.Mesh(new THREE.PlaneGeometry(W,H).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:ov,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    ovm.position.set(W/2,.012,H/2);this.world.add(ovm);
    // borde del mapa
    const edgeM = new THREE.MeshStandardMaterial({ color: profile.shade, roughness: .78,metalness:profile.tech?.24:0 });
    const mk = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.48, d), edgeM); m.position.set(x, 0.24, z); m.receiveShadow = true; this.world.add(m); };
    mk(W + 2, 1, W / 2, -0.5); mk(W + 2, 1, W / 2, H + 0.5); mk(1, H, -0.5, H / 2); mk(1, H, W + 0.5, H / 2);
    // Remate bajo del perímetro, en una sola instancia de dibujo; no afecta colisiones.
    const borderTrim=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.055,1),new THREE.MeshStandardMaterial({color:new THREE.Color(profile.shade).lerp(new THREE.Color(profile.accent),.36),roughness:.7,metalness:.18}),4);
    const bm=new THREE.Matrix4(),bp=new THREE.Vector3(),bq=new THREE.Quaternion(),bs=new THREE.Vector3();
    [[W+.7,.13,W/2,-.18],[W+.7,.13,W/2,H+.18],[.13,H,-.18,H/2],[.13,H,W+.18,H/2]].forEach(([w,d,x,z],i)=>{bm.compose(bp.set(x,.508,z),bq,bs.set(w,1,d));borderTrim.setMatrixAt(i,bm);});
    borderTrim.instanceMatrix.needsUpdate=true;this.world.add(borderTrim);
    const space=new THREE.Mesh(new THREE.PlaneGeometry(200,200).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:profile.outer}));
    space.position.set(W/2,-.08,H/2);this.world.add(space);
    const outerW=W+18,outerH=H+18;
    const outTex=canvasTex(outerW*24,outerH*24,g=>paintSurface(g,outerW,outerH,24,profile,true));
    const out=new THREE.Mesh(new THREE.PlaneGeometry(outerW,outerH).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:outTex,roughness:.96}));
    out.position.set(W/2,-.035,H/2);out.receiveShadow=true;this.world.add(out);
    // Keep vegetation in natural biomes, never scatter toy-like trees around industrial arenas.
    if(!profile.tech)this._trees(TH,W,H);
    this._arenaScenery(W,H,profile);
    // Soft contact shadow remains visible even in low quality and during a jump.
    this.contactTex=canvasTex(64,64,g=>{const gr=g.createRadialGradient(32,32,1,32,32,32);gr.addColorStop(0,'rgba(0,0,0,.62)');gr.addColorStop(.45,'rgba(0,0,0,.34)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);});


    const metalTex = profile.tech ? canvasTex(128,128,g=>paintBarrier(g,profile,false)) : IM && IM.metal ? imgTex(IM.metal) : canvasTex(128,128,TH.metal);
    const rockTex = profile.tech ? canvasTex(128,128,g=>paintBarrier(g,profile,true)) : IM && IM.rock ? imgTex(IM.rock) : canvasTex(128,128,TH.rock);
    const crateTex = canvasTex(128, 128, g => { g.fillStyle = '#20314f'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2f4c7a'; g.fillRect(6, 6, 116, 116); g.strokeStyle = '#7ef0ff'; g.lineWidth = 8; g.strokeRect(14, 14, 100, 100); g.beginPath(); g.moveTo(14, 14); g.lineTo(114, 114); g.moveTo(114, 14); g.lineTo(14, 114); g.stroke(); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill(); });

    const n = { metal: 0, wall: 0, water: 0, bush: 0 };
    const exI = new Set(sim.extractors.filter(Boolean).map(e => e.i));
    // obstáculos grandes de 2x2 con modelo de TRELLIS (nave, cápsula alien…)
    const big = TH.props2 && window.GLB_DATA && window.GLB_DATA[TH.props2] ? TH.props2 : null;
    if (big) {
      const groups = [], isM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sim.tiles[y * W + x] === T.METAL && !exI.has(y * W + x);
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) if (isM(x, y) && isM(x + 1, y) && isM(x, y + 1) && isM(x + 1, y + 1)) {
        const ts = [y * W + x, y * W + x + 1, (y + 1) * W + x, (y + 1) * W + x + 1]; ts.forEach(t => exI.add(t)); groups.push([x + 1, y + 1]);
      }
      const bin = atob(window.GLB_DATA[big]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const world = this.world;
      new GLTFLoader().parseAsync(u.buffer, '').then(g => {
        let src = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return;
        const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
        const b = geo.boundingBox, sz = b.getSize(new THREE.Vector3()), k = 1.95 / Math.max(sz.x, sz.z);
        geo.translate(-(b.min.x + sz.x / 2), -b.min.y, -(b.min.z + sz.z / 2)); geo.scale(k, k, k);
        const im = new THREE.InstancedMesh(geo, src.material, groups.length); im.castShadow = true; im.receiveShadow = true;
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
        groups.forEach(([x, z], i) => { q.setFromEuler(e.set(0, (i % 4) * Math.PI / 2 + 0.15, 0)); m4.compose(v.set(x, 0, z), q, sc); im.setMatrixAt(i, m4); });
        if (this.world === world) world.add(im);
      });
    }
    if (this.props) { for (const p of placeProps(sim, exI)) { this.world.add(p.g); for (const t of p.tiles) exI.add(t); } }
    for (let i = 0; i < W * H; i++) { const t = sim.tiles[i]; if (t === T.METAL && !exI.has(i)) n.metal++; else if (t === T.WALL) n.wall++; else if (t === T.WATER) n.water++; if (sim.bush[i]) n.bush++; }
    this.metalIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1.25, 1), new THREE.MeshStandardMaterial(IM && TH.img.metal ? { map: metalTex, roughness: .55, metalness: .15 } : Object.assign({ map: metalTex, roughness: .45, metalness: .5 }, TH.metalMat, TH.glowWalls ? { emissive: 0xffffff, emissiveMap: metalTex, emissiveIntensity: 1.1 } : {})), n.metal);
    this.wallIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.98, 1.0, 0.98), new THREE.MeshStandardMaterial(IM && TH.img.rock ? { map: rockTex, roughness: .7 } : Object.assign({ map: rockTex, roughness: .85 }, TH.rockMat || {}, TH.glowWalls ? { emissive: 0xffffff, emissiveMap: rockTex, emissiveIntensity: 1.0 } : {})), n.wall);
    const wTex = imgTex('water', 1, 1); this.wTex = wTex;
    this.waterIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial(TH.water.lava ? { color: 0xff7a2a, emissive: TH.water.emissive, emissiveIntensity: 1.1, roughness: .4 } : { map: wTex, color: new THREE.Color(TH.water.color).lerp(new THREE.Color(0xffffff), .35), emissive: TH.water.emissive, emissiveIntensity: .35, roughness: .08, metalness: .2 }), n.water);
    this.waterIM.frustumCulled = false;
    for (const im of [this.metalIM, this.wallIM]) { im.castShadow = true; im.receiveShadow = true; }
    this.wallIdx = new Map();
    const m4 = new THREE.Matrix4(); const c = { metal: 0, wall: 0, water: 0 }; const waterTiles = [];
    for (let i = 0; i < W * H; i++) {
      const x = i % W + 0.5, z = Math.floor(i / W) + 0.5, t = sim.tiles[i];
      if (t === T.METAL && exI.has(i)) continue;
      if (t === T.METAL) { m4.makeTranslation(x, 0.625, z); this.metalIM.setMatrixAt(c.metal++, m4); }
      else if (t === T.WALL) { m4.makeTranslation(x, 0.5, z); this.wallIdx.set(i, c.wall); this.wallIM.setMatrixAt(c.wall++, m4); }
      else if (t === T.WATER) { m4.makeTranslation(x, 0.07, z); this.waterIM.setMatrixAt(c.water++, m4); waterTiles.push(i); }
    }
    this.world.add(this.metalIM, this.wallIM, this.waterIM);
    this.wallIM2 = null;
    if (TH.tileGLB) { // casillas con modelo propio (bosque: valla de bambú, tocón y sacos; volcán: roca de lava)
      const G = TH.tileGLB, world = this.world, isM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sim.tiles[y * W + x] === T.METAL && !exI.has(y * W + x);
      const lists = {}, add = (name, sp) => (lists[name] = lists[name] || []).push(sp);
      let wk = 0; const wallOrder = [];
      for (let i = 0; i < W * H; i++) { const x = i % W, y = Math.floor(i / W), t = sim.tiles[i];
        if (t === T.METAL && !exI.has(i) && G.tree) add(G.tree[(x * 3 + y * 5) % G.tree.length], [x + .5, y + .5, .9 + ((i * 37) % 10) / 40, ((i * 7) % 8) * Math.PI / 4]);
        else if (t === T.METAL && !exI.has(i) && G.metal) { const h = isM(x - 1, y) || isM(x + 1, y), v = isM(x, y - 1) || isM(x, y + 1);
          if (G.metalSolo && !h && !v) add(G.metalSolo, [x + .5, y + .5, 1, ((i * 7) % 4) * Math.PI / 2]); else add(G.metal, [x + .5, y + .5, 1, (h ? 0 : Math.PI / 2) + ((i * 13) % 2) * Math.PI]); }
        else if (t === T.WALL && G.wall) { wallOrder.push(this.wallIdx.get(i)); add(G.wall, [x + .5, y + .5, 1, ((i * 5) % 2) * Math.PI]); } }
      const need = Object.keys(lists).filter(n => window.GLB_DATA && window.GLB_DATA[n]);
      if (need.length) { if (need.includes(G.metal) || (G.tree && G.tree.some(n => need.includes(n)))) this.metalIM.visible = false; if (G.wall && need.includes(G.wall)) this.wallIM.visible = false; }
      for (const n of need) { const bin = atob(window.GLB_DATA[n]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        new GLTFLoader().parseAsync(u.buffer, '').then(g => { if (this.world !== world) return; const isWall = n === G.wall;
          const im = G.tree && G.tree.includes(n) ? (() => { const t = instGLB(g, lists[n], G.treeH || 3, 'h'); if (t) (this.treeIMs = this.treeIMs || []).push({ im: t, spots: lists[n], small: new Set() }); return t; })() : n === G.metalSolo ? instGLB(g, lists[n], 1.0, 'w', 1.35) : instGLB(g, lists[n], isWall ? [.98, 1.0, .98] : [1.0, 1.25, n === 'bambu' ? .9 : 1.0], 'box'); if (!im) return; if (G.glow) glowify(im, { lo: .35, hi: .6, sat: 0, col: 0xff7a2a });
          if (isWall) { this.wallIM2 = im; this.wallOrder = wallOrder; } world.add(im); }); }
    }
    { // borde de piedra/metal alrededor del agua para que se vea que no se puede pasar
      const isW = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sim.tiles[y * W + x] === T.WATER;
      const edges = [];
      for (const i of waterTiles) { const x = i % W, y = Math.floor(i / W);
        if (!isW(x, y - 1)) edges.push([x + .5, y + .04, 0]); if (!isW(x, y + 1)) edges.push([x + .5, y + .96, 0]);
        if (!isW(x - 1, y)) edges.push([x + .04, y + .5, 1]); if (!isW(x + 1, y)) edges.push([x + .96, y + .5, 1]); }
      if (edges.length) {
        const rim = new THREE.InstancedMesh(new THREE.BoxGeometry(1.06, 0.09, 0.12), new THREE.MeshStandardMaterial({ map: metalTex, color: 0xcfd6e6, roughness: .5, metalness: .2 }), edges.length);
        rim.castShadow = true; rim.receiveShadow = true; rim.frustumCulled = false;
        const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
        edges.forEach(([x, z, r], k) => { q.setFromEuler(e.set(0, r ? Math.PI / 2 : 0, 0)); m4.compose(v.set(x, 0.045, z), q, sc); rim.setMatrixAt(k, m4); });
        this.world.add(rim);
      }
    }
    // cajas de mejoras
    this.crates = new Map();
    const crateGeo = new THREE.BoxGeometry(0.86, 0.86, 0.86), crateMat = new THREE.MeshStandardMaterial(Object.assign({ map: IM ? imgTex(IM.crate) : crateTex, roughness: .4, metalness: .3 }, IM && IM.crate !== 'c9' ? { roughness: .8, metalness: 0 } : { emissive: 0x1a3a66, emissiveIntensity: .4 }));
    for (const [n, i] of sim.crateSpots.entries()) { const m = new THREE.Mesh(crateGeo, crateMat.clone()); m.userData.ph = n * 1.37; m.userData.hp0 = sim.tileHp[i] || 1; m.position.set(i % W + 0.5, 0.43, Math.floor(i / W) + 0.5); m.castShadow = true; this.world.add(m); this.crates.set(i, m); }
    // hierba alta (dos grupos: opaca y transparente cerca de tu equipo)
    const parts = []; const B = profile.tech?{...TH.bush,shape:'leafy',model:null,model2:null,lo:0x214c42,hi:0x7ab695,emissive:0x04180e,holo:false,snow:false}:TH.bush;
    const spots = [[-.25, -.25, 1], [.22, -.2, .9], [-.2, .24, .95], [.25, .25, 1.05], [0, 0, 1.15], [.0, -.36, .8], [-.36, .02, .85], [.36, .0, .8], [.02, .36, .9]];
    const grad = (g, lo, hi, snow) => { // degradado de color: oscuro abajo, claro arriba (y nieve opcional)
      const ps = g.attributes.position, cs = []; const a = new THREE.Color(lo), b = new THREE.Color(hi), w = new THREE.Color(0xf4fbff), c = new THREE.Color();
      for (let i = 0; i < ps.count; i++) { const t = Math.min(1, Math.max(0, ps.getY(i) / 0.95)); c.copy(a).lerp(b, t); if (snow && t > .72) c.lerp(w, Math.min(1, (t - .72) * 4)); cs.push(c.r, c.g, c.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); return g;
    };
    if (B.shape === 'leafy') {
      for (const [x, z, s, h] of [[-.2, -.18, .36, .34], [.2, -.16, .34, .32], [-.18, .2, .35, .33], [.2, .2, .37, .35], [0, 0, .42, .48], [0, -.3, .26, .24], [-.3, .02, .26, .24], [.3, .02, .26, .24], [.02, .3, .27, .25]]) {
        const g = new THREE.IcosahedronGeometry(s, this.q==='baja'?0:1); g.scale(1, 0.78, 1); g.translate(x, h, z);
        const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getX(i) * 23 + p.getZ(i) * 17) * .06); p.setXYZ(i, p.getX(i) * k, Math.max(0, p.getY(i)), p.getZ(i) * k); }
        parts.push(grad(g.toNonIndexed(), B.lo || 0x2f6b3a, B.hi || 0xb9f27a, B.snow));
      }
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, g = new THREE.ConeGeometry(0.07, 0.32, 4); g.rotateZ(Math.cos(a) * .5); g.rotateX(Math.sin(a) * .5); g.translate(Math.cos(a) * .33, 0.62 + (k % 2) * .08, Math.sin(a) * .33); parts.push(grad(g.toNonIndexed(), B.lo || 0x2f6b3a, B.hi || 0xb9f27a, B.snow)); }
      for (const g of parts) g.computeVertexNormals();
    } else if (B.shape === 'pines') for (const [x, z, s] of spots.slice(0, 5)) { for (let k = 0; k < 3; k++) { const g = new THREE.ConeGeometry(0.26 - k * 0.06, 0.45, 7); g.scale(s, s, s); g.translate(x, (0.3 + k * 0.25) * s, z); parts.push(g); } }
    else if (B.shape === 'thorns') for (const [x, z, s] of spots) { const g = new THREE.ConeGeometry(0.07, 1.0, 4); g.rotateZ((x) * 0.6); g.rotateX(z * 0.6); g.scale(s, s, s); g.translate(x, 0.45 * s, z); parts.push(g); const g2 = new THREE.ConeGeometry(0.1, 0.6, 4); g2.translate(x * 0.6 + .05, 0.3, z * 0.6 - .05); parts.push(g2); }
    else if (B.shape === 'cables') for (const [x, z, s] of spots) { const g = new THREE.CylinderGeometry(0.045, 0.06, 0.95 * s, 6); g.rotateZ(x * 0.3); g.translate(x, 0.47 * s, z); parts.push(g); const k = new THREE.SphereGeometry(0.08, 6, 4); k.translate(x + x * 0.15, 0.95 * s, z); parts.push(k); }
    else if (B.shape === 'blobs') for (const [x, z, s] of spots) { const g = new THREE.SphereGeometry(0.2, 10, 8); g.scale(1, 1.6, 1); g.scale(s, s, s); g.translate(x, 0.32 * s, z); parts.push(g); const st = new THREE.CylinderGeometry(0.03, 0.04, 0.5, 5); st.translate(x * 1.1, 0.55 * s, z * 1.1); parts.push(st); const b = new THREE.SphereGeometry(0.07, 6, 5); b.translate(x * 1.1, 0.82 * s, z * 1.1); parts.push(b); }
    else { const bladeG = new THREE.ConeGeometry(0.16, 0.9, 5); for (const [x, z, s] of spots) { const g = bladeG.clone(); g.scale(s, s, s); g.translate(x, 0.45 * s, z); parts.push(g); } }
    for (const g of parts) { if (g.index) continue; }
    const bushGeo = mergeGeometries(parts.map(g => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.color) grad(g, 0xffffff, 0xffffff); return g; }));
    const bushMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: .8, flatShading: B.shape === 'leafy', emissive: B.emissive, emissiveIntensity: B.holo ? 1.2 : .5, transparent: !!B.holo, opacity: B.holo ? .8 : 1 });
    const bushMatF = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: .8, flatShading: B.shape === 'leafy', emissive: B.emissive, emissiveIntensity: .5, transparent: true, opacity: .55, depthWrite: false });
    this.bushA = new THREE.InstancedMesh(bushGeo, bushMat, n.bush); this.bushB = new THREE.InstancedMesh(bushGeo, bushMatF, n.bush); this.bushA.frustumCulled = this.bushB.frustumCulled = false;
    this.bushA.castShadow = false; this.bushTiles = [];
    for (let i = 0; i < W * H; i++) if (sim.bush[i]) this.bushTiles.push(i);
    const col = new THREE.Color();
    this.bushTiles.forEach((i, k) => { if (B.shape === 'leafy') { const v = 0.85 + ((i * 37) % 10) / 60; col.setRGB(v, v, v); } else { const hue = (B.hue + ((i * 37) % 10) / 160) % 1; col.setHSL(hue, B.sat, B.light); } this.bushA.setColorAt(k, col); this.bushB.setColorAt(k, col); });
    this.world.add(this.bushA, this.bushB); this.bushKey = '';
    this.bush2A = this.bush2B = null; this.is2 = () => false;
    if (B.model2) { // segundo tipo de planta mezclado (p. ej. hielo con hojas verdes)
      this.is2 = i => ((i * 2654435761) >>> 0) % 100 < (B.frac2 ?? .45) * 100;
      this.bush2A = new THREE.InstancedMesh(bushGeo, bushMat, n.bush); this.bush2B = new THREE.InstancedMesh(bushGeo, bushMatF, n.bush);
      this.bush2A.frustumCulled = this.bush2B.frustumCulled = false; this.bush2A.count = this.bush2B.count = 0; this.world.add(this.bush2A, this.bush2B);
    }
    this.windU = this.windU || { value: 0 };
    const applyModel = (name, fit, sy, MA, MB) => { const bw = this.world; // planta de TRELLIS: forma y textura nuevas, viento suave, semitransparente al meterte
      loadPropGLB(name, fit || { w: 1.12, h: 1.0 }, m => { if (this.world !== bw) return; m.updateMatrixWorld(true); let src = null; m.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return;
        const g = src.geometry.clone(); g.applyMatrix4(src.matrixWorld); g.scale(1, (sy||1)*.84, 1); const map = src.material.map;
        MA.geometry = g; MB.geometry = g;
        const side = THREE.DoubleSide; MA.material = new THREE.MeshStandardMaterial({ map, roughness: .85, side }); MB.material = new THREE.MeshStandardMaterial({ map, roughness: .85, side, transparent: true, opacity: .55, depthWrite: false });
        for (const mt of [MA.material, MB.material]) mt.onBeforeCompile = sh => { sh.uniforms.uWind = this.windU;
          sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
           { vec4 ip = instanceMatrix * vec4(0., 0., 0., 1.); float ph = ip.x * 1.7 + ip.z * 1.3; float hh = max(transformed.y, 0.);
             transformed.x += sin(uWind * 1.3 + ph) * .035 * hh + sin(uWind * 3.1 + ph * 2.3 + transformed.y * 4.) * .008 * hh; transformed.z += cos(uWind * 1.1 + ph * 1.2) * .028 * hh; }`); };
        const c = new THREE.Color(); for (let k = 0; k < n.bush; k++) { const v = (.84 + ((k * 37) % 10) / 110) * (B.bright || 1); c.setRGB(v, v, v); if (B.tint2 && ((k * 2654435761) >>> 0) % 100 < B.tintF * 100) c.setRGB(v * B.tint2[0], v * B.tint2[1], v * B.tint2[2]); MA.setColorAt(k, c); MB.setColorAt(k, c); }
        MA.instanceColor.needsUpdate = true; MB.instanceColor.needsUpdate = true; });
    };
    this.windU = this.windU || { value: 0 };
    if (B.model) applyModel(B.model, B.fit, B.sy, this.bushA, this.bushB);
    if (B.model2) applyModel(B.model2, B.fit2 || B.fit, B.sy2, this.bush2A, this.bush2B);
    this._layoutBush(new Set());
    // Supervivencia: muro de tormenta que se cierra (cilindro abierto translúcido + anillo en el suelo)
    this.stormV = null;
    if (sim.storm) { const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3.2, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x7a2cff, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); wall.position.set(sim.storm.x, 1.6, sim.storm.y); this.world.add(wall);
      const ring = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: 0xc58bff, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); ring.position.set(sim.storm.x, .08, sim.storm.y); this.world.add(ring); this.stormV = { wall, ring }; }
    // modo Control de zona: círculo en el centro que toma el color del equipo que lo controla
    this.zoneV = null;
    if (sim.zone) { const z = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ map: fxTex('z_pulso'), transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); z.scale.setScalar(sim.zone.r); z.position.set(sim.zone.x, .05, sim.zone.y); z.renderOrder = 1; this.world.add(z);
      const ring = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); ring.scale.setScalar(sim.zone.r); ring.position.set(sim.zone.x, .07, sim.zone.y); this.world.add(ring); const next=new THREE.Mesh(this.geo.ringThin,new THREE.MeshBasicMaterial({color:0xffe083,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));next.scale.setScalar(sim.zone.r);next.position.y=.08;next.visible=false;this.world.add(next);
      const nextFill=new THREE.Mesh(this.geo.disc,new THREE.MeshBasicMaterial({color:0xffdf83,transparent:true,opacity:.13,depthWrite:false,toneMapped:false}));nextFill.scale.setScalar(sim.zone.r);nextFill.position.y=.055;nextFill.visible=false;this.world.add(nextFill);this.zoneV={z,ring,next,nextFill}; }
    // Escolta el Titán: mecha gigante (modelo de TRELLIS) con anillo de empuje del color del equipo que lo lleva
    this.titanV = null;
    if (sim.titan) { const g = new THREE.Group(); g.position.set(sim.titan.x, 0, sim.titan.y); this.world.add(g); const tw = this.world;
      loadPropGLB('titan', { h: 2.9, w: 2.6 }, m => { if (this.world !== tw) return; g.add(m); g.userData.body = m; });
      const ring = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); ring.scale.setScalar(CFG.titanR); ring.position.y = .06; g.add(ring);
      const disc = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .12, depthWrite: false, toneMapped: false })); disc.scale.setScalar(CFG.titanR); disc.position.y = .04; g.add(disc);
      this.titanV = { g, ring, disc, rot: 0 }; }
    // mina de cristales (modelo de TRELLIS si está; si no, la de código)
    const mine = new THREE.Group(); mine.position.set(sim.mine.x, 0, sim.mine.y); this.world.add(mine); mine.visible = sim.mode === 'extraccion';
    this.mineCore = new THREE.Object3D(); this.mineGlow = null;
    const mineWorld = this.world;
    const mn2 = !!glbBuffer('mina2'), okMine = !mine.visible || loadPropGLB(mn2 ? 'mina2' : 'mina', mn2 ? { w: 1.8, h: 1.9 } : { w: 1.9, h: 1.5 }, m => { if (this.world !== mineWorld) return; m.rotation.y = 0.4; this.mineGlow = glowify(m, mn2 ? { lo: .1, hi: .26, sat: .9 } : { lo: .07, hi: .2, sat: .5 }); mine.add(m); });
    if (!okMine) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0x2b2547, metalness: .6, roughness: .4 }));
      base.position.y = 0.12; base.receiveShadow = true; mine.add(base);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), this.mat.gem); core.position.y = 0.8; core.scale.y = 1.5; mine.add(core); this.mineCore = core;
    }
    // plataformas de salto (disco con flecha) y teletransportes (anillos que giran)
    this.liveFx = [];
    for (const P of sim.pads || []) {
      const g = new THREE.Group(); g.position.set(P.x, .03, P.y); g.rotation.y = Math.atan2(-P.dx, -P.dy); // la flecha (que apunta a -z local) mira hacia donde salta
      const pb = glbBuffer('pad'); let top = .06;
      if (pb) { top = .17; new GLTFLoader().parseAsync(pb, '').then(gl => { const m = gl.scene, bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3()), k = .98 / Math.max(sz.x, sz.z); m.scale.setScalar(k); m.position.set(-(bx.min.x + sz.x / 2) * k, -bx.min.y * k - .03, -(bx.min.z + sz.z / 2) * k); m.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); g.add(m); }); }
      else { const disc = new THREE.Mesh(new THREE.CylinderGeometry(.46, .5, .08, 24), new THREE.MeshStandardMaterial({ color: 0x2a3550, metalness: .6, roughness: .35 })); disc.receiveShadow = true; g.add(disc); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 8, 28), new THREE.MeshBasicMaterial({ color: 0x7ff3ff, toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = top; g.add(ring);
      const sh = new THREE.Shape(); sh.moveTo(0, .28); sh.lineTo(.2, .02); sh.lineTo(.08, .02); sh.lineTo(.08, -.24); sh.lineTo(-.08, -.24); sh.lineTo(-.08, .02); sh.lineTo(-.2, .02); sh.closePath();
      const ar = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false, side: THREE.DoubleSide })); ar.rotation.x = -Math.PI / 2; ar.position.y = top + .01; ar.scale.setScalar(.75); g.add(ar);
      this.world.add(g); this.liveFx.push({ kind: 'pad', ring, ar });
    }
    for (const t of sim.tps || []) for (const E of [t.a, t.b]) {
      const g = new THREE.Group(); g.position.set(E[0], .03, E[1]);
      const tb = glbBuffer('tele');
      if (tb) new GLTFLoader().parseAsync(tb, '').then(gl => { const m = gl.scene, bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3()), k = 1 / Math.max(sz.x, sz.z); m.scale.setScalar(k); m.position.set(-(bx.min.x + sz.x / 2) * k, -bx.min.y * k - .03, -(bx.min.z + sz.z / 2) * k); m.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); g.add(m); });
      else { const base = new THREE.Mesh(new THREE.CylinderGeometry(.48, .52, .07, 24), new THREE.MeshStandardMaterial({ color: 0x2a1f45, metalness: .5, roughness: .4 })); g.add(base); }
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(.42, .04, 8, 28), new THREE.MeshBasicMaterial({ color: 0xc07bff, toneMapped: false })); r1.rotation.x = Math.PI / 2; r1.position.y = .1; r1.visible = !tb; g.add(r1);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(.28, .035, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff7ae0, toneMapped: false })); r2.rotation.x = Math.PI / 2; r2.position.y = .35; r2.visible = !tb; g.add(r2);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.36, .42, .9, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xb06bff, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); col.position.y = .48; g.add(col);
      this.world.add(g); this.liveFx.push({ kind: 'tp', r1, r2, col });
    }
    // extractores de cada base
    this.exV = sim.extractors.map((e, team) => {
      if (!e) return null;
      const g = new THREE.Group(); g.position.set(e.x, 0, e.y);
      const active = sim.mode === 'extraccion', col = active ? TEAMC[team] : 0x626e80;
      const v = { g, core: new THREE.Object3D(), light: null, pulse: 0, glow: null };
      const exWorld = this.world;
      const okEx = loadPropGLB('extractor', { h: 1.95, w: 1.35 }, m => { if (this.world !== exWorld) return; v.glow = glowify(m, { lo: .1, hi: .26, sat: .1, col, white: .25 }); g.add(m); });
      if (!okEx) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.35, 10), new THREE.MeshStandardMaterial({ color: 0x2a3050, metalness: .7, roughness: .35 })); base.position.y = 0.17; base.castShadow = true; g.add(base);
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.3, 16, 1, true), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .8, transparent: true, opacity: .55, side: THREE.DoubleSide })); tube.position.y = 1.0; g.add(tube);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), this.mat.gem); core.position.y = 1.0; g.add(core); v.core = core;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.18, 10), new THREE.MeshStandardMaterial({ color: 0x3a4270, metalness: .7, roughness: .3 })); cap.position.y = 1.72; cap.castShadow = true; g.add(cap);
      }
      const pad = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); pad.scale.setScalar(1.45); pad.position.y = 0.04; g.add(pad);
      const padF = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .14, depthWrite: false })); padF.scale.setScalar(1.45); padF.position.y = 0.03; g.add(padF);
      const light = new THREE.PointLight(col, 4, 4); light.position.y = 1.2; g.add(light); light.visible=active; v.light = light;
      this.world.add(g); return v;
    });
    this.mineLight = new THREE.PointLight(0xb15cff, 6, 5); this.mineLight.position.set(sim.mine.x, 1.2, sim.mine.y); this.mineLight.visible = mine.visible; this.world.add(this.mineLight);
    // indicadores de apuntado
    this.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), this.mat.aim); this.aimLine.visible = false; this.aimLine.position.y = 0.04;
    this.aimCone = new THREE.Mesh(new THREE.CircleGeometry(1, 24, -0.3, 0.6).rotateX(-Math.PI / 2), this.mat.aim); this.aimCone.visible = false; this.aimCone.position.y = 0.04;
    this.aimCircle = new THREE.Mesh(this.geo.disc, this.mat.aimSup); this.aimCircle.visible = false; this.aimCircle.position.y = 0.05;
    this.world.add(this.aimLine, this.aimCone, this.aimCircle);
    // héroes
    this.heroViews = sim.heroes.map(h => this._makeHero(h));
  }

  _trees(TH, W, H) {
    const T2 = TH.trees; if (!T2) return;
    const spots = []; let r = 7;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    // reparto equilibrado: grupos de 1-3 árboles con huecos, en dos filas a cada lado
    for (const side of [-1, 1]) for (let z = -2 + rnd() * 2; z < H + 3; z += 2.6 + rnd() * 2.2) {
      if (rnd() < 0.3) continue;
      const n = 1 + Math.floor(rnd() * 2.4);
      for (let k = 0; k < n; k++) {
        const d = 1.9 + rnd() * 3.2, x = side < 0 ? -d : W + d;
        spots.push([x, z + (rnd() - .5) * 1.4, 0.8 + rnd() * 0.5, rnd() * 6.3]);
      }
    }
    for (let x = 0; x < W; x += 3 + rnd() * 2) for (const zz of [-2.4, H + 2.4]) if (rnd() > 0.4) spots.push([x + rnd(), zz + (zz < 0 ? -rnd() * 1.5 : rnd() * 1.5), 0.8 + rnd() * 0.4, rnd() * 6.3]);
    const mk = window.GLB_DATA && T2.model && window.GLB_DATA[T2.model];
    if (mk) { // árbol hecho con TRELLIS
      const bin = atob(mk); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const world = this.world;
      const two = T2.model2 && window.GLB_DATA[T2.model2];
      if (two) { // más tipos de árbol mezclados (model2, model3)
        const extra = [[T2.model2, T2.h2], [T2.model3, T2.h3]].filter(([m]) => m && window.GLB_DATA[m]), nT = extra.length + 1, all = spots.slice();
        spots.splice(0, spots.length, ...all.filter((_, i) => i % nT === 0));
        extra.forEach(([m, hh], j) => { const S2 = all.filter((_, i) => i % nT === j + 1), b2 = atob(window.GLB_DATA[m]), u2 = new Uint8Array(b2.length); for (let i = 0; i < b2.length; i++) u2[i] = b2.charCodeAt(i);
          new GLTFLoader().parseAsync(u2.buffer, '').then(g => { const im = instGLB(g, S2, hh || 2.6, 'h'); if (im && this.world === world) world.add(im); }); }); }
      new GLTFLoader().parseAsync(u.buffer, '').then(g => {
        let src = null; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh && !src) src = o; }); if (!src) return;
        const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
        const b = geo.boundingBox, sz = b.getSize(new THREE.Vector3()), k = (T2.h || 2.4) / sz.y;
        geo.translate(-(b.min.x + sz.x / 2), -b.min.y, -(b.min.z + sz.z / 2)); geo.scale(k, k, k);
        const im = new THREE.InstancedMesh(geo, src.material, spots.length); im.castShadow = true; im.receiveShadow = true;
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
        spots.forEach(([x, z, s, a], i) => { q.setFromEuler(e.set(0, a, 0)); m4.compose(v.set(x, 0, z), q, sc.setScalar(s)); im.setMatrixAt(i, m4); });
        if (this.world === world) world.add(im);
      });
      return;
    }
    const parts = []; const C = (g, c) => { const n = g.index ? g.toNonIndexed() : g; const cs = []; const cc = new THREE.Color(c); const ps = n.attributes.position; for (let i = 0; i < ps.count; i++) { const t = 0.75 + 0.35 * Math.min(1, Math.max(0, ps.getY(i) / 3)); cs.push(cc.r * t, cc.g * t, cc.b * t); } n.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); return n; };
    const st = T2.style;
    if (st === 'round') { parts.push(C(new THREE.CylinderGeometry(.12, .18, 1.2, 7).translate(0, .6, 0), T2.trunk)); for (const [x, y, z, s] of [[0, 1.55, 0, .75], [.35, 1.3, .1, .5], [-.3, 1.35, -.15, .55], [0, 2.0, .05, .5]]) parts.push(C(new THREE.IcosahedronGeometry(s, 1).translate(x, y, z), T2.leaf)); }
    else if (st === 'pine') { parts.push(C(new THREE.CylinderGeometry(.1, .14, .7, 6).translate(0, .35, 0), T2.trunk)); for (let k = 0; k < 4; k++) parts.push(C(new THREE.ConeGeometry(.85 - k * .17, .9, 7).translate(0, .8 + k * .5, 0), k === 3 ? T2.top || T2.leaf : T2.leaf)); }
    else if (st === 'mushroom') { parts.push(C(new THREE.CylinderGeometry(.16, .26, 1.4, 8).translate(0, .7, 0), T2.trunk)); parts.push(C(new THREE.SphereGeometry(.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .55, 1).translate(0, 1.35, 0), T2.leaf)); for (const [x, z] of [[.4, .2], [-.3, .35], [.1, -.45]]) parts.push(C(new THREE.SphereGeometry(.11, 6, 5).translate(x, 1.62, z), T2.top || 0xffffff)); }
    else if (st === 'spire') { for (const [x, z, h, rr] of [[0, 0, 2.2, .45], [.45, .2, 1.3, .3], [-.35, -.25, 1.6, .32]]) parts.push(C(new THREE.ConeGeometry(rr, h, 6).translate(x, h / 2, z), T2.leaf)); }
    else if (st === 'pipe') { parts.push(C(new THREE.CylinderGeometry(.35, .4, 2.6, 10).translate(0, 1.3, 0), T2.trunk)); parts.push(C(new THREE.CylinderGeometry(.42, .42, .2, 10).translate(0, 2.0, 0), T2.leaf)); parts.push(C(new THREE.BoxGeometry(.9, .7, .9).translate(.5, .35, .3), T2.top || T2.trunk)); }
    else if (st === 'post') { parts.push(C(new THREE.CylinderGeometry(.07, .09, 2.4, 6).translate(0, 1.2, 0), T2.trunk)); parts.push(C(new THREE.BoxGeometry(.6, .12, .12).translate(.25, 2.35, 0), T2.trunk)); }
    if (!parts.length) return;
    const geo = mergeGeometries(parts); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, flatShading: true, emissive: T2.glow || 0, emissiveIntensity: T2.glow ? .6 : 0 });
    const im = new THREE.InstancedMesh(geo, mat, spots.length); im.castShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach(([x, z, s, a], i) => { q.setFromEuler(e.set(0, a, 0)); m4.compose(v.set(x, 0, z), q, sc.setScalar(s)); im.setMatrixAt(i, m4); });
    this.world.add(im);
  }

  _layoutBush(fade) {
    const m4 = new THREE.Matrix4(); let a = 0, b = 0, a2 = 0, b2 = 0; const W = this.sim.W;
    for (const i of this.bushTiles) {
      const x = i % W + 0.5, z = Math.floor(i / W) + 0.5;
      m4.makeRotationY(((i * 53) % 7) * 0.4); m4.setPosition(x, 0, z);
      if (this.bush2A && this.is2(i)) { if (fade.has(i)) this.bush2B.setMatrixAt(b2++, m4); else this.bush2A.setMatrixAt(a2++, m4); }
      else if (fade.has(i)) this.bushB.setMatrixAt(b++, m4); else this.bushA.setMatrixAt(a++, m4);
    }
    this.bushA.count = a; this.bushB.count = b;
    this.bushA.instanceMatrix.needsUpdate = true; this.bushB.instanceMatrix.needsUpdate = true;
    if (this.bush2A) { this.bush2A.count = a2; this.bush2B.count = b2; this.bush2A.instanceMatrix.needsUpdate = true; this.bush2B.instanceMatrix.needsUpdate = true; }
  }

  prewarm() { // compila de antemano los shaders de efectos (si no, el primer disparo o explosión da un tirón)
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0x16301e, 900, 1000);
    try { const n = Object.keys(FX_AR)[0]; if (!n) return; const tmp = [];
      tmp.push(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(n), transparent: true, depthWrite: false, toneMapped: false })));
      for (const add of [false, true]) tmp.push(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fxTex(n), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })));
      tmp.push(new THREE.Mesh(FLASH_GEO || (FLASH_GEO = new THREE.SphereGeometry(1, 12, 8)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })));
      for (const o of tmp) { o.position.set(this.camLook ? this.camLook.x : 0, -50, 0); this.world.add(o); }
      this.gl.compile(this.scene, this.camera);
      for (const o of tmp) { this.world.remove(o); if (o.geometry !== FLASH_GEO && o.geometry) o.geometry.dispose(); o.material.dispose(); }
    } catch (e) { console.warn('prewarm', e); } }
  heroesReady() { return !this.heroViews || this.heroViews.every(v => v.ready); }
  _arenaScenery(W,H,p){
    const spots=arenaScenery(W,H,p,this.q);if(!spots.length)return;
    const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
    const batch=(geo,mat,transform)=>{
      const mesh=new THREE.InstancedMesh(geo,mat,spots.length);
      spots.forEach((s,i)=>{const a=transform(s,i);q.setFromEuler(e.set(0,a[6]??s.angle,a[7]||0));m.compose(v.set(a[0],a[1],a[2]),q,sc.set(a[3],a[4],a[5]));mesh.setMatrixAt(i,m);});
      mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;this.world.add(mesh);return mesh;
    };
    const mat=(color,metalness=.1,roughness=.78)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
    if(p.tech){
      // Low, anchored installations: base, tapered shell, dark cap and a small recessed status strip.
      batch(new THREE.CylinderGeometry(.68,.77,.15,8),mat(p.shade,.25),s=>[s.x,.075,s.z,s.scale,1,s.scale]);
      batch(new THREE.CylinderGeometry(.41,.57,1,6),mat(new THREE.Color(p.shade).lerp(new THREE.Color(p.floor),.3),.38,.55),s=>[s.x,.15+s.height*.43,s.z,s.scale,s.height*.86,s.scale]);
      batch(new THREE.CylinderGeometry(.36,.44,.12,6),mat(p.outer,.5,.5),s=>[s.x,.18+s.height*.86,s.z,s.scale,1,s.scale]);
      batch(new THREE.BoxGeometry(.52,.035,.15),new THREE.MeshBasicMaterial({color:p.accent,toneMapped:false,transparent:true,opacity:.66}),s=>[s.x,.25+s.height*.86,s.z,s.scale,1,s.scale]);
    }else if(p.motif==='crystal'||p.motif==='ice'){
      batch(new THREE.DodecahedronGeometry(.55,0),mat(p.shade),s=>[s.x,.12,s.z,s.scale,.45,s.scale]);
      batch(new THREE.CylinderGeometry(.04,.31,1,5),mat(new THREE.Color(p.shade).lerp(new THREE.Color(p.accent),.48),.17,.32),s=>[s.x,s.height*.52,s.z,s.scale,s.height,s.scale,s.angle,s.variant?.18:-.14]);
      batch(new THREE.CylinderGeometry(.02,.2,1,5),mat(p.accent,.1,.38),s=>[s.x+.16,s.height*.32,s.z+.18,s.scale*.8,s.height*.62,s.scale*.8,s.angle+.4,-.17]);
    }else{
      const mesh=batch(new THREE.DodecahedronGeometry(.55,0),mat(0xffffff),s=>[s.x,s.height*.20,s.z,s.scale*1.35,s.height*.66,s.scale*.9,s.angle,s.variant?.12:-.1]);
      spots.forEach((s,i)=>mesh.setColorAt(i,new THREE.Color(p.shade).lerp(new THREE.Color(p.floor),s.variant?.36:.2)));mesh.instanceColor.needsUpdate=true;
    }
  }
  _makeHero(h) {
    const v = { id: h.id, profile:HERO_MOTION[h.hero]||DEFAULT_MOTION, root: new THREE.Group(), body: new THREE.Group(), phase: 0, kick: 0, flash: 0, aimT: 0, mats: [], rig: null, alpha: 1 };
    const ring = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ color: TEAMC[h.team ? 1 : 0], transparent: true, opacity: .92, depthWrite: false, toneMapped:false }));
    ring.position.y = 0.03; v.root.add(ring); v.ring = ring;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5).rotateX(-Math.PI / 2),new THREE.MeshBasicMaterial({map:this.contactTex,transparent:true,opacity:.85,depthWrite:false}));
    shadow.position.y=.022;v.root.add(shadow);v.shadow=shadow;
    v.root.add(v.body);
    // provisional mientras carga el modelo
    const fc = new THREE.Color(FACTIONS[HEROES[h.hero].faction].color);
    const ph = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 10), new THREE.MeshStandardMaterial({ color: fc, roughness: .5 }));
    ph.position.y = 0.55; ph.castShadow = true; ph.visible = true; v.body.add(ph); v.placeholder = ph; v.ready = false; // invisible: el héroe aparece ya con su modelo
    const BIGH = { bastion: 1.35, muralla: 1.35, coloso: 1.35, ancla: 1.4, riel: 1.3, iman: 1.25, brasa: 1.25, garra: 1.25, aguijon: 1.2, voltio: 1.2, espora: 1.2, trueno: 1.25 }[h.hero] || 1.05;
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x57d6ff, transparent: true, opacity: .22, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    shield.position.y = 0.55 + BIGH * .45; shield.visible = false; shield.renderOrder = 3; v.root.add(shield); v.shield = shield; v.shieldK = BIGH*HERO_VISUAL_SCALE;
    const sw = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0xbff4ff, wireframe: true, transparent: true, opacity: .55, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    sw.visible = false; sw.renderOrder = 3; shield.add(sw); v.shieldW = sw;
    const sr = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: 0x57d6ff, transparent: true, opacity: .9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    sr.position.y = 0.06; sr.visible = false; sr.renderOrder = 3; v.root.add(sr); v.timerRing = sr; v.fxMax = 0;

    this.world.add(v.root);
    const cid = this.colors && this.colors[h.id], sk = skin3d(h.hero, cid); const name = sk && glbBuffer(sk.model) ? sk.model : MODEL[h.hero]; const buf = glbBuffer(name);
    if (!buf) { ph.visible = true; v.ready = true; }
    const world = this.world;
    if (buf) takeGLB(name, buf).then(g => {
      if (this.world !== world) { releaseGraph(g.scene); return; }
      const m = g.scene; const J = RIGS[name]; const drone = splitDrone(m, h.hero);
      v.rig = autoRig(m, J); v.aimArm = J.aimArm; if (drone) { const dh = droneHolder(drone); m.add(dh); v.drone = dh; v.droneScan = 0; }
      if (J.metal !== undefined) m.traverse(o => { if (o.isMesh && o.material && o.material.metalness !== undefined) o.material.metalness = J.metal; });
      outline(m, .012);
      const bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3()), k = ({ bastion: 1.6, zyrr: 1.5, muralla: 1.6, sombra: 1.38, riel: 1.7, cuchilla: 1.35, chispa: 1.3, iman: 1.55, coloso: 1.55, colmena: 1.5, aguijon: 1.55, garra: 1.6, brasa: 1.6, vigia: 1.42, voltio: 1.55, ancla: 1.62, espora: 1.55, acida: 1.5, medica: 1.45, trueno: 1.6, optica: 1.55, tejedora: 1.5 }[h.hero] || 1.42) / sz.y;
      m.scale.setScalar(k); m.position.set(-(bx.min.x + sz.x / 2) * k, -bx.min.y * k, -(bx.min.z + sz.z / 2) * k);
      m.traverse(o => { if (o.isMesh) { if (!o.userData.ol) o.castShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const q of ms) if (q.emissive && !o.userData.ol) { q.userData.e0 = q.emissive.clone(); v.mats.push(q); } } });
      { const ms = []; m.traverse(o => { if (o.isMesh && !o.userData.ol) ms.push(...(Array.isArray(o.material) ? o.material : [o.material])); }); applyArmorColor(ms, h.hero, (this.colors && this.colors[h.id]) || 'orig'); }
      if (this.colors && this.colors[h.id] === 'aura') v.aura = addAura(m, v.root, .12);
      v.body.remove(ph); v.body.add(m); v.model = m; v.ready = true; v.lastOp=undefined;
    }).catch(e => { console.warn('GLB', name, e); ph.visible = true; v.ready = true; });
    return v;
  }

  // ---------- partículas ----------
  _initParticles() {
    const N = 600;
    this.pIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    this.pIM.frustumCulled = false; this.pIM.count = 0;
    this.parts = []; this.scene.add(this.pIM);
    this.pCol = new THREE.Color();
  }
  burst(x, y, z, n, color, spd, size, life, grav = 9) {
    for (let k = 0; k < n && this.parts.length < (this.pMax || 600); k++) {
      const a = Math.random() * Math.PI * 2, u = Math.random();
      this.parts.push({ x, y, z, vx: Math.cos(a) * spd * (0.4 + u), vy: spd * (0.5 + Math.random()), vz: Math.sin(a) * spd * (0.4 + u), life, max: life, size: size * (0.6 + Math.random() * 0.8), color, grav });
    }
  }
  _stepParticles(dt) {
    if(this.parts.length===0){this.pIM.count=0;return;}
    const {m4,q,s,p}=this._partScratch||(this._partScratch={m4:new THREE.Matrix4(),q:new THREE.Quaternion(),s:new THREE.Vector3(),p:new THREE.Vector3()});
    let n = 0;
    let live=0;
    for (let k=0;k<this.parts.length;k++) {
      const P=this.parts[k]; P.life-=dt;
      if(P.life<=0)continue;
      this.parts[live++]=P;
      P.vy -= P.grav * dt; P.x += P.vx * dt; P.y += P.vy * dt; P.z += P.vz * dt;
      if (P.y < 0.05) { P.y = 0.05; P.vy *= -0.3; P.vx *= .7; P.vz *= .7; }
    }
    this.parts.length=Math.min(live,this.pMax||600);
    for (const P of this.parts) {
      const f = P.life / P.max; s.setScalar(P.size * (0.3 + 0.7 * f)); p.set(P.x, P.y, P.z);
      m4.compose(p, q, s); this.pIM.setMatrixAt(n, m4); this.pCol.set(P.color); this.pIM.setColorAt(n, this.pCol); n++;
    }
    this.pIM.count = n; this.pIM.instanceMatrix.needsUpdate = true; if (this.pIM.instanceColor) this.pIM.instanceColor.needsUpdate = true;
  }
  // efecto 2D de un instante (impacto, explosión, humo): crece y se desvanece, siempre de cara a la cámara
  fxPop(n, x, y, z, size, life, grow = .5) {
    n = fxV(n);
    if (!this.fxPops) this.fxPops = []; if (this.fxPops.length > (this.q === 'baja' ? 16 : 36)) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(n), transparent: true, depthWrite: false, toneMapped: false, opacity: .9 }));
    sp.position.set(x, y, z); sp.material.rotation = Math.random() * 6.28; const ar = FX_AR[n] || 1; sp.scale.set(size * .6, size * .6 / ar, 1); sp.renderOrder = 4;
    this.world.add(sp); this.fxPops.push({ sp, t: 0, life, size, grow, ar }); }
  ringPulse(x, z, r, color, life, r0 = .15) { // anillo que se expande por el suelo hasta el radio r
    if(this.flashes.length>=(this.q==='baja'?35:this.q==='media'?65:100))return;
    const m = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.position.set(x, .07, z); m.scale.setScalar(r * r0); m.renderOrder = 3; this.world.add(m); this.flashes.push({ m, life, max: life, r, r0, ring: 1 }); }
  flash(x, y, z, color, r, life) {
    if(this.flashes.length>=(this.q==='baja'?35:this.q==='media'?65:100))return;
    const m = new THREE.Mesh(FLASH_GEO || (FLASH_GEO = new THREE.SphereGeometry(1, 12, 8)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); m.scale.setScalar(r * 0.3); this.world.add(m);
    this.flashes.push({ m, life, max: life, r });
  }

  // ---------- eventos de la simulación ----------
  _nearShake(x,y,amount){const h=this.simRef?.heroes[this.focusId??0];if(!h||this.noShake)return;const d=Math.hypot(x-h.x,y-h.y);this.shake=Math.max(this.shake||0,amount*Math.max(0,1-d/7));}
  onEvents(events, sim) {
    this.simRef = sim;
    const W = sim.W;
    for (const e of events) {
      if((e.e==='teleport'||e.e==='respawn'||e.e==='blink')&&e.id===(this.focusId??0))this.cameraSnap=true;
      const actor=e.id!==undefined&&sim.heroes[e.id],team=this.myTeam??0;
      if(actor&&actor.team!==team&&!actor.vis[team]&&['gadget','heal','drone','blink','shot','bullet','super','upgrade','mutate','overheat','frenzy','jump','land','teleport'].includes(e.e))continue;
      switch (e.e) {
        case 'hit': {
          if(e.amount<40||e.kind==='dot'&&e.amount<65)break;
          const v=this.heroViews[e.id],th=sim.heroes[e.id],sh=e.src>=0&&sim.heroes[e.src];
          if(!th||!(th.team===team||th.vis[team]))break;
          if(v){const power=Math.min(1,e.amount/(th.maxHp*.23));v.flash=Math.max(v.flash,.07+power*.09);v.hitLean=Math.max(v.hitLean||0,.05+power*.13);if(sh){const dx=th.x-sh.x,dy=th.y-sh.y,l=Math.hypot(dx,dy)||1;v.hitSide=(Math.cos(v.heading??v.body.rotation.y)*dx-Math.sin(v.heading??v.body.rotation.y)*dy)/l;}if(e.shield)v.shieldHit=.3;}
          if(sh)this.fxPop('h_'+(HCOL[sh.hero]||'cian'),e.x,.85,e.y,.60+Math.min(.4,e.amount/2500),.18);
          else this.burst(e.x,.7,e.y,3,0xffe2a8,2,.07,.27);
          if(this.q!=='baja'&&e.kind!=='dot'&&e.amount>=th.maxHp*.20)this.ringPulse(e.x,e.y,.66,th.team===team?0x81d8ff:0xffae91,.19,.52);
          break;
        }
        case 'death': {const th=sim.heroes[e.id];if(!th||!(th.team===team||th.vis[team]))break;
          const color=th.team===team?0x6abfff:0xff7c82;
          this.fxPop('x_humo',e.x,.7,e.y,1.35,.55,.5);
          this.burst(e.x,.6,e.y,this.q==='baja'?8:15,color,3.8,.10,.65);
          this.ringPulse(e.x,e.y,1.12,color,.34,.28);this.flash(e.x,.65,e.y,0xffffff,.82,.16);break;}
        case 'tilebreak': {
          if(!e.temp)this.fxPop('x_polvo',e.x,.6,e.y,1.3,.5,.5);
          const color = e.kind === T.CRATE ? 0x7ef0ff : 0xd08a4c;
          if(!e.temp)this.burst(e.x,0.5,e.y,this.q==='baja'?8:16,color,4,.13,.65);
          const dw = this.dynWall.get(e.i); if (dw) { this.world.remove(dw);dw.userData.retired=true;this._releaseTransient(dw); this.dynWall.delete(e.i); }
          if (e.kind === T.WALL) { const k = this.wallIdx.get(e.i); if (k !== undefined) { const m4 = new THREE.Matrix4().makeScale(0, 0, 0); this.wallIM.setMatrixAt(k, m4); this.wallIM.instanceMatrix.needsUpdate = true; if (this.wallIM2) { const k2 = this.wallOrder.indexOf(k); if (k2 >= 0) { this.wallIM2.setMatrixAt(k2, m4); this.wallIM2.instanceMatrix.needsUpdate = true; } } } }
          else { const c = this.crates.get(e.i); if (c) c.visible = false; this.flash(e.x, 0.6, e.y, 0xffd23a, 1.2, .3); }
          break;
        }
        case 'tileadd': { const useM = !!glbBuffer('muro_muralla'); const m = useM ? new THREE.Group() : new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.0, 0.96), new THREE.MeshStandardMaterial({ color: 0x8fc4ff, emissive: 0x1a4a9a, emissiveIntensity: .5, metalness: .4, roughness: .35 }));
          m.position.set(e.x, useM ? 0 : 0.5, e.y); m.castShadow = true; m.scale.y = 0.05; m.userData.grow = 1; this.world.add(m); this.dynWall.set(e.i, m);
          if (useM) { m.rotation.y = Math.atan2(e.px ?? 0, e.py ?? 1); muroBlock(e.team === this.myTeam).then(w=>{if(!w)return;if(m.userData.retired||!m.parent){this._releaseTransient(w);return;}m.add(w);}); } this.burst(e.x, 0.4, e.y, 12, 0x8fc4ff, 2, 0.08, 0.5); break; }
        case 'gadget': { const h = sim.heroes[e.id], gd = h && h.def.gadget; const v=this.heroViews[e.id];if(v){v.cast=e.kind==='shield'?'guard':e.kind==='medkit'?'support':'energy';v.castT=.32;v.castMax=.32;}
          if (h && e.kind === 'shield') { this.ringPulse(h.x, h.y, 1.8, 0x57d6ff, .5); this.burst(h.x, .8, h.y, 22, 0x9fe8ff, 3, .07, .6, -.5); this.flash(h.x, .8, h.y, 0x57d6ff, 2, .3); }
          else if (h && e.kind === 'stealth') { this.fxPop('x_humo', h.x, .8, h.y, 1.6, .6, .5); this.burst(h.x, .8, h.y, 22, 0xc79bff, 2.5, .07, .7, -.5); this.ringPulse(h.x, h.y, 1.4, 0xc79bff, .5); }
          else if (h && e.kind === 'medkit') { this.ringPulse(h.x, h.y, gd.r, 0x7dffb0, .7); this.burst(h.x, .6, h.y, 26, 0x7dffb0, 2.2, .08, .8, -2); this.flash(h.x, .6, h.y, 0x7dffb0, gd.r * .7, .35); }
          else if (h && e.kind === 'turret') { this.ringPulse(h.x + h.fx * .7, h.y + h.fy * .7, 1.2, 0x3aa0ff, .5); this.burst(h.x + h.fx * .7, .4, h.y + h.fy * .7, 14, 0x9fd0ff, 2.5, .07, .5, 1); }
          else if (h && e.kind === 'mine') { this.ringPulse(h.x, h.y, 1.0, 0xff9a3a, .4); }
          else if (h && e.kind === 'drone') { this.ringPulse(h.x, h.y, e.r || gd.r, 0x6ff0ff, .8); }
          if (e.kind === 'medkit' && h && (h.hero === 'medica' || h.hero === 'chispa')) { const sp = obSprite(h.hero === 'chispa' ? 'kit' : 'botiquin', h.team === this.myTeam, .7); sp.position.set(h.x, .9, h.y); this.world.add(sp); this.pops.push({ sp, t: 0 }); } break; }
        case 'heal': { this.burst(e.x, 0.9, e.y, 5, 0x7dffb0, 1.6, 0.07, 0.6, -2); const v = e.id !== undefined && this.heroViews[e.id]; if (v) v.healT = .8; break; }
        case 'crit': this.fxPop('h_amarillo', e.x, .95, e.y, 1.5, .35, .55); this.flash(e.x, .8, e.y, 0xffd23a, 1.4, .18); break; // crítico de Vega
        case 'tilehit': { const c = this.crates.get(e.i); if (c) c.userData.hit = 0.3; break; } // la caja tiembla y se ilumina al recibir un golpe
        case 'crate': { const c = this.crates.get(e.i); if (c) { c.visible = true; c.scale.setScalar(0.01); c.userData.grow = 1; } break; }
        case 'impact': {const h=sim.heroes[e.owner];this.fxPop(h?'h_'+(HCOL[h.hero]||'cian'):e.kind==='spread'?'h_naranja':'h_cian',e.x,.55,e.y,.5,.15);break;}
        case 'chain': { const n = 6; for (let k = 0; k <= n; k++) { const f = k / n; this.burst(e.x0 + (e.x1 - e.x0) * f + (Math.random() - .5) * .25, .75, e.y0 + (e.y1 - e.y0) * f + (Math.random() - .5) * .25, 2, 0x8fe8ff, .6, .06, .25, 0); } break; } // arco voltaico
        case 'jump': this.burst(e.x, .2, e.y, 18, 0x7ff3ff, 3, .07, .5, 0); break;
        case 'land': {const v=this.heroViews[e.id];if(v)v.landT=.24;this.burst(e.x,.1,e.y,this.q==='baja'?6:12,0xc9d4de,2.1,.07,.36,1);break;}
        case 'teleport': this.burst(e.x, .6, e.y, 24, 0xc07bff, 2.5, .08, .6, -1); this.burst(e.x1, .6, e.y1, 24, 0xff7ae0, 2.5, .08, .6, -1); break;
        case 'fenix': this.burst(e.x, .6, e.y, 50, 0xff7a1a, 4, .12, .9, -2); this.burst(e.x, .6, e.y, 30, 0xffd23a, 3, .09, 1.1, -3); this.flash(e.x, .6, e.y, 0xff9a2a, 2.2, .45); break;
        case 'frenzy': { const h = sim.heroes[e.id]; this.burst(h.x, .8, h.y, 22, 0xff3a5a, 3, .08, .5, -1); break; }
        case 'explosion': { const oh = e.owner >= 0 && sim.heroes[e.owner], hk = oh && oh.hero; this.fxPop(hk === 'espora' || hk === 'acida' ? 'x_toxica' : hk === 'voltio' || hk === 'riel' ? 'x_electrica' : hk === 'iman' || hk === 'zyrr' ? 'x_plasma' : 'x_fuego', e.x, .7, e.y, Math.max(1.4, (e.r || 1) * 2.1), .45, .45); this.fxPop('x_humo', e.x, .9, e.y, Math.max(1.2, (e.r || 1) * 1.6), .8, .5); this.burst(e.x,0.4,e.y,this.q==='baja'?7:14,HERO_MOTION[hk]?.color||0xff8a2a,4,.09,.48);this.flash(e.x,.5,e.y,HERO_MOTION[hk]?.color||0xffb44a,(e.r||1)*.92,.28); } this._nearShake(e.x,e.y,.35); break;
        case 'strike': if (e.kind === 'meteoros') { this.fxPop('x_fuego', e.x, .7, e.y, e.r * 2.2, .5, .4); this.burst(e.x, 0.4, e.y, 14, 0xff6a2a, 6, 0.18, 0.9); this.flash(e.x, 0.5, e.y, 0xff7a3a, e.r * 1.2, .35); this._nearShake(e.x,e.y,.30); } else { this.fxPop('x_electrica', e.x, .6, e.y, e.r * 2, .35, .4); this._bolt(e.x, e.y); } break;
        case 'gem': this.burst(e.x, 0.6, e.y, e.gold ? 26 : 10, e.gold ? 0xffd23a : 0xd29bff, 2.5, 0.07, 0.4); break;
        case 'deposit': { const v = this.exV[e.team]; if (v) v.pulse = 1; this.burst(e.x, 1.2, e.y, 14 + e.n * 4, 0xd29bff, 3, 0.09, 0.8, -1); this.flash(e.x, 1, e.y, TEAMC[e.team], 1.4, .3); break; }
        case 'gold': this.burst(e.x, 0.5, e.y, 30, 0xffd23a, 3, 0.1, 0.9, -1); this.flash(e.x, 0.6, e.y, 0xffd23a, 1.6, .4); break;
        case 'passland': this.burst(e.x, 0.4, e.y, 12, 0xd29bff, 2, 0.07, 0.4); break;
        case 'hook': { const n = 10; for (let k = 0; k <= n; k++) { const f = k / n; this.burst(e.x0 + (e.x1 - e.x0) * f, .7, e.y0 + (e.y1 - e.y0) * f, 1, 0xc9c9c9, .3, .07, .35, 0); } this.burst(e.x1, .7, e.y1, 10, 0xffc23a, 2.5, .08, .4, 0); break; }
        case 'drone': { const v = this.heroViews[e.id]; if (v) v.droneScan = 1.2; for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283; this.burst(e.x + Math.cos(a) * e.r, .2, e.y + Math.sin(a) * e.r, 1, 0x6ff0ff, .3, .07, .9, -1); } break; }
        case 'titanshot': if (this.titanV) { this.fxPop('h_cian', e.x, .8, e.y, .9, .22); this.fxPop('x_electrica', e.x, .6, e.y, .9, .3, .3); } break;
        case 'cube': this.burst(e.x, .6, e.y, 22, 0x7dffb0, 3, .08, .6, -1.5); break;
        case 'blink': { this.burst(e.x, 0.6, e.y, 18, 0xb6ff4a, 2.5, 0.08, 0.5, 0); this.burst(e.x2, 0.6, e.y2, 18, 0xb6ff4a, 2.5, 0.08, 0.5, 0);
          if(this.trails.length>=(this.q==='baja'?12:this.q==='media'?22:42))break; const L = Math.hypot(e.x2 - e.x, e.y2 - e.y) || 1, m = fxPlane(fxV('t_blink'), Math.max(1.25,Math.round(L*4)/4), true, 1); m.position.set((e.x + e.x2) / 2, .5, (e.y + e.y2) / 2); m.rotation.y = Math.atan2(e.x2 - e.x, e.y2 - e.y); this.world.add(m); this.trails.push({ m, life: .35, max: .35 }); break; }
        case 'respawn': {const v=this.heroViews[e.id];if(v){Object.assign(v,{alpha:0,motion:0,phase:0,kick:0,aimT:0,aimBlend:0,hitLean:0,heading:undefined,forward:0,side:0,castT:0,landT:0,dashFxT:0,stepIndex:0,spin:0,wasDash:false,wasKnock:false});if(v.trail)v.trail.visible=false;}break;}
        case 'shot': case 'bullet': {
          const v=this.heroViews[e.id],h=sim.heroes[e.id];if(!v||!h)break;
          const kind=e.e==='bullet'?'single':e.kind,st=shotStyle(kind,v.profile);
          v.kick=Math.max(v.kick,st.kick);v.aimT=Math.max(v.aimT,st.time);
          v.cast=st.gesture;v.castT=v.castMax=st.time;
          if(st.flash)this._shotFx(h,v,e,st.flash);
          break;
        }
        case 'super': {
          const v=this.heroViews[e.id],h=sim.heroes[e.id];if(!v||!h)break;
          v.kick=e.kind==='dash'?.35:1;v.aimT=.48;
          v.cast=e.kind==='wall'?'guard':e.kind==='healzone'?'support':['grenade','well','minefield','zone','barrage'].includes(e.kind)?'throw':v.profile.cast;
          v.castT=v.castMax=.42;
          const color=e.kind==='healzone'?0x7dffb0:e.kind==='wall'?0x9fd0ff:v.profile.color;
          if(e.kind==='railburst'||e.kind==='hook')this._shotFx(h,v,e,1.05);
          else if(e.kind!=='dash'){this.burst(h.x,.8,h.y,this.q==='baja'?5:10,color,1.9,.065,.36,0);if(this.q!=='baja')this.flash(h.x,.85,h.y,color,.48,.14);}
          break;
        }
        case 'upgrade': case 'mutate': { const h = sim.heroes[e.id]; this.burst(h.x, 1, h.y, 20, e.e === 'mutate' ? 0xb6ff4a : 0xffd23a, 2, 0.08, 0.7, -2); break; }
        case 'overheat': { const h = sim.heroes[e.id]; this.burst(h.x, 1, h.y, 14, 0x888888, 1.5, 0.15, 1, -1.5); break; }
        case 'turretdown': this.burst(e.x, 0.4, e.y, 14, 0x9fd0ff, 3, 0.1, 0.6); break;
      }
    }
  }
  _shotFx(h,v,e,size){
    const dx=e.dx??h.fx,dy=e.dy??h.fy,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
    let fwd=.48,side=0,height=.78+(h.jumpH||0);
    if(v.rig?.muz&&v.root.visible){const M=v.rig.muz;v.root.updateMatrixWorld(true);const w=v.rig.B[M.arm].localToWorld(M.local.clone());
      const rx=w.x-v.root.position.x,rz=w.z-v.root.position.z,a=v.heading??Math.atan2(h.fx,h.fy);
      fwd=Math.max(.15,Math.min(.70,rx*Math.sin(a)+rz*Math.cos(a)));side=Math.max(-.42,Math.min(.42,rx*Math.cos(a)-rz*Math.sin(a)));height=Math.max(.45,Math.min(1.4,w.y-v.root.position.y))+(h.jumpH||0);}
    const x=(e.x??h.x)+ux*fwd+uy*side,z=(e.y??h.y)+uy*fwd-ux*side;
    this.burst(x,height,z,this.q==='baja'?1:3,v.profile.color,.75,.042,.14,0);
    if(this.q==='baja'||this.trails.length>=(this.q==='media'?22:42))return;
    const m=fxPlane(fxV('m_'+(HCOL[h.hero]||'cian')),size,true,1);
    m.position.set(x,height,z);m.rotation.y=Math.atan2(ux,uy);this.world.add(m);this.trails.push({m,life:.10,max:.10});
  }
  _bolt(x, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 14, 6), new THREE.MeshBasicMaterial({ color: 0xfff7a0, toneMapped: false, transparent: true }));
    m.position.set(x, 7, z); this.world.add(m); this.flashes.push({ m, life: .18, max: .18, r: 0, bolt: true });
  }

  // ---------- dibujo de cada frame ----------
  // view: {sim, prev (posiciones anteriores), alpha, myTeam, focusId, aim, dt}
  draw(view) {
    const { sim, prev, alpha, myTeam, focusId, dt } = view;
    this.t += dt; this.myTeam = myTeam;this.focusId=focusId; (this.toCam ||= new THREE.Vector3()).subVectors(this.camPos, this.camLook).normalize(); // los sprites de suelo se acercan a la cámara para que el suelo no tape sus patas
    const W = sim.W;
    // héroes
    const fadeTiles = new Set();
    for (const h of sim.heroes) {
      const v = this.heroViews[h.id]; const p = prev[h.id];
      const x = p ? p[0] + (h.x - p[0]) * alpha : h.x, y = p ? p[1] + (h.y - p[1]) * alpha : h.y;
      const visible = h.alive && (h.team === myTeam || h.vis[myTeam]);
      v.root.visible = visible;
      v.sx = x; v.sy = y;
      if (!visible) {if(v.stat)v.stat.visible=false;if(v.trail)v.trail.visible=false;v.motion=0;v.heading=undefined;v.forward=0;v.side=0;v.castT=0;v.landT=0;v.spin=0;v.wasDash=false;v.wasKnock=false;continue;}
      v.root.position.set(x,h.jumpH||0,y);const jump=h.jumpH||0;v.shadow.position.y=.022-jump;v.shadow.scale.setScalar(1+jump*.17);v.shadow.material.opacity=.85/(1+jump*.6);v.ring.position.y=.03-jump;v.ring.material.opacity=h.id===focusId?.98:.78;v.ring.scale.setScalar(h.id===focusId?1.12:1);
      const P=v.profile, yaw=Math.atan2(h.fx,h.fy),dx=p?(h.x-p[0])*30:h.vx,dy=p?(h.y-p[1])*30:h.vy;
      const walking=advanceMotion(v,{dx,dy,dt,speed:h.def.speed,yaw,moving:h.moving&&!h.dash&&!h.jump&&!h.knock&&!v.wasDash&&!v.wasKnock&&!(v.landT>0),fastTurn:v.aimT>0},P);
      v.landT=Math.max(0,(v.landT||0)-dt);v.castT=Math.max(0,(v.castT||0)-dt);
      const jumpPose=h.jump?Math.sin(Math.PI*clamp01(h.jump.t/h.jump.T)) : 0,landing=clamp01(v.landT/.24);
      const dash=h.dash?1:0,knock=h.knock?1:0,dashProg=h.dash?clamp01(1-h.dash.t/h.def.super.time):0;
      if(P.dash==='spin'){v.spin=dash?Math.PI*2*dashProg:(v.spin||0)+angleDelta(v.spin||0,0)*(-Math.expm1(-dt*22));if(!dash&&Math.abs(angleDelta(v.spin,0))<.005)v.spin=0;}
      v.body.rotation.y=v.heading+(v.spin||0);v.wasDash=!!dash;v.wasKnock=!!knock;
      v.hitLean=Math.max(0,(v.hitLean||0)-dt*2);
      v.kick=Math.max(0,v.kick-dt*5.5);v.aimT=Math.max(0,v.aimT-dt);
      v.aimBlend=smooth(v.aimBlend||0,v.aimT>0?1:0,dt,15);
      const gesture=v.castT/Math.max(.01,v.castMax||1),castPower=Math.sin(Math.PI*clamp01(gesture));
      if(v.rig){poseRig(v.rig,v.motion,v.phase,this.t+h.id*.17,v.kick,v.aimBlend,v.aimArm,{profile:P,forward:v.forward,side:v.side,jump:jumpPose,land:landing,dash,knock,cast:v.cast,castPower});v.rig.B.chest.rotation.x-=v.hitLean;v.rig.B.chest.rotation.z-=v.hitLean*(v.hitSide||0)*.75;}
      if(v.drone){v.droneScan=Math.max(0,(v.droneScan||0)-dt);flyDrone(v.drone,this.t+h.id,Math.min(1,v.droneScan));}
      if(h.burnT>0&&Math.random()<dt*14)this.burst(x+(Math.random()-.5)*.4,.4+Math.random()*.6,y+(Math.random()-.5)*.4,1,Math.random()<.5?0xff6a1a:0xffc040,.6,.07,.45,-3);
      v.body.position.y=0;
      const pitch=dash?(P.dash==='ram'?.27:P.dash==='spin'?.12:.30):(-.10*knock+v.forward*v.motion*P.lean+.06*landing);
      v.body.rotation.x=smooth(v.body.rotation.x,pitch,dt,15);v.body.rotation.z=smooth(v.body.rotation.z,-v.side*v.motion*.095*(1-dash),dt,13);
      v.dashFxT=Math.max(0,(v.dashFxT||0)-dt);
      if(dash&&v.dashFxT<=0){v.dashFxT=this.q==='baja'?.095:.055;this.burst(x-h.dash.dx*.35,.43,y-h.dash.dy*.35,this.q==='baja'?1:2,P.color,.7,.085,.26,0);}
      const step=Math.floor(v.phase/Math.PI);
      if(walking&&step!==v.stepIndex&&v.stepIndex!==undefined&&this.q!=='baja'&&!h.inBush&&h.stealthT<=0&&v.motion>.6){
        const water=sim.tileAt(h.x,h.y)===T.WATER;if(water)this.burst(x,.08,y,2,0xa4e4ff,.65,.035,.23,3);
        else if(this.TH&&['marte','desierto','volcan','bosque','isla'].includes(this.theme))this.burst(x-h.fx*.14,.06,y-h.fy*.14,1,this.TH.edge,.35,.035,.20,1);
      }
      v.stepIndex=step;
      // transparente en la hierba
      const inB = h.inBush;
      v.alpha = Math.min(1, v.alpha + dt * 3);
      const op = (h.stealthT > 0 ? .32 : inB && h.team === myTeam ? 0.45 : 1) * v.alpha;
      if(v.lastOp===undefined||Math.abs(v.lastOp-op)>.015||op===1&&v.lastOp!==1){v.lastOp=op;v.body.traverse(o => { if (o.isMesh && !o.userData.aura) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const q of ms) { const tr = op < 0.99; if (q.transparent !== tr) { q.transparent = tr; q.needsUpdate = true; } q.opacity = op; } } });}
      if (v.aura) { const A = v.aura; pulseAura(A, this.t);
        const cp = this.camera.position, dx = x - cp.x, dz = y - cp.z, dl = Math.hypot(dx, dz) || 1; A.halo.position.set(dx / dl * .45, .78, dz / dl * .45); // siempre detrás, mires desde donde mires
        A.halo.visible = op > .6; A.spark -= dt; if (A.spark <= 0 && op > .6) { A.spark = this.q === 'baja' ? .3 : .12; const a = Math.random() * 6.28; this.burst(x + Math.cos(a) * .35, .3 + Math.random() * 1.1, y + Math.sin(a) * .35, 1, 0xffd23a, .45, .045, .7, -1.2); } }
      v.flash = Math.max(0, v.flash - dt);
      if(v.flash>0||v.wasFlash)for (const q of v.mats) { if (v.flash > 0) q.emissive.setRGB(1, 0.9, 0.9).multiplyScalar(v.flash * 4); else q.emissive.copy(q.userData.e0); } v.wasFlash=v.flash>0;
      { // icono de estado junto al héroe: quemado, frenado, aturdido o curándose
        const st = h.burnT > 0 ? 's_fuego' : h.knock ? 's_aturdido' : h.slowT > 0 ? 's_lento' : (v.healT || 0) > 0 ? 's_cura' : null; v.healT = Math.max(0, (v.healT || 0) - dt);
        if (st && !v.stat) { v.stat = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: .9 })); v.stat.scale.setScalar(.5); v.stat.renderOrder = 5; this.world.add(v.stat); }
        if (v.stat) { v.stat.visible = !!st && v.root.visible; if (st) { if (v.statN !== st) { v.statN = st; v.stat.material.map = fxTex(fxV(st)); v.stat.material.needsUpdate = true; } v.stat.position.set(v.root.position.x - .55, 1.35 + Math.sin(this.t * 4) * .05, v.root.position.z); } } }
      { // efectos activos con duración visible: escudo (burbuja) y camuflaje; el anillo del suelo se encoge hasta acabar
        const sOn = h.shieldT > 0, cOn = h.stealthT > 0, on = sOn || cOn, rem = sOn ? h.shieldT : h.stealthT;
        if (!on) v.fxMax = 0; else if (rem > v.fxMax) v.fxMax = rem;
        const fr = on ? Math.min(1, rem / Math.max(.5, v.fxMax)) : 0, bl = on && rem < .8 ? (Math.sin(this.t * 34) > 0 ? 1 : .3) : 1;
        v.shield.visible = v.shieldW.visible = sOn; v.timerRing.visible = on;
        if (sOn) { const k = v.shieldK * (1 + Math.sin(this.t * 9) * 0.025), hit = v.shieldHit || 0; v.shieldHit = Math.max(0, hit - dt); v.shield.scale.setScalar(k); v.shieldW.rotation.y = this.t * .8;
          v.shield.material.opacity = (.2 + hit * 1.6) * bl; v.shieldW.material.opacity = (.5 + hit * 1.5) * bl; const col = h.team === myTeam ? 0x57d6ff : 0xffa94d; v.shield.material.color.setHex(col); }
        if (on) { const R = (sOn ? v.shieldK * .95 : .75) * (.35 + .65 * fr); v.timerRing.scale.setScalar(R); v.timerRing.material.color.setHex(sOn ? (h.team === myTeam ? 0x57d6ff : 0xffa94d) : 0xc79bff); v.timerRing.material.opacity = .95 * bl;
          if (cOn && Math.random() < dt * 8) this.burst(x + (Math.random() - .5) * .6, .3 + Math.random() * .9, y + (Math.random() - .5) * .6, 1, 0xc79bff, .3, .05, .6, -1); }
      }

      v.ring.material.color.setHex(h.id === focusId ? 0x7dffb0 : TEAMC[h.team === myTeam ? 0 : 1]);
      const sc = HERO_VISUAL_SCALE * (1 + 0.06 * h.mutations.length); v.body.scale.setScalar(sc);
      if (h.team === myTeam && inB) {
        const tx = Math.floor(x), ty = Math.floor(y);
        for (let yy = ty - 2; yy <= ty + 2; yy++) for (let xx = tx - 2; xx <= tx + 2; xx++) if (xx >= 0 && yy >= 0 && xx < W && yy < sim.H && (xx - x + .5) ** 2 + (yy - y + .5) ** 2 < 5) fadeTiles.add(yy * W + xx);
      }
    }
    const key = [...fadeTiles].sort((a, b) => a - b).join(',');
    if (key !== this.bushKey) { this.bushKey = key; this._layoutBush(fadeTiles); }

    // proyectiles
    const seen=this._projectileSeen||(this._projectileSeen=new Set());seen.clear();
    for (const p of sim.projectiles) {
      seen.add(p.id); let m = this.proj.get(p.id);
      if (!m) {
        const oh0 = p.kind !== 'turret' && sim.heroes[p.owner], hk = oh0 && oh0.hero;
        const pxs = p.kind === 'hook' ? ['ancla_h', 1.15] : p.kind === 'railx' ? (hk === 'riel' ? ['riel_s', 2.6] : hk === 'vigia' ? ['vigia_s', 2.2] : hk === 'optica' ? ['riel_s', 2.6] : null) : p.sup ? null : PX_HERO[hk] || null;
        if (pxs) { m = fxPlane(pxs[0], pxs[1]); m.userData.fx = hk; }
        else if (p.kind === 'orb') { m = new THREE.Mesh(this.geo.orb, this.mat.orb); const halo = new THREE.Mesh(this.geo.orb, this.mat.orbHalo); halo.scale.setScalar(1.5); m.add(halo); }
        else if (p.kind === 'spread') m = new THREE.Mesh(this.geo.pellet, this.mat.pellet);
        else if (p.kind === 'rail' || p.kind === 'railx') { m = new THREE.Mesh(this.geo.bullet, this.mat.rail); m.scale.set(p.kind === 'railx' ? 4 : 1.4, p.kind === 'railx' ? 4 : 1.4, p.kind === 'railx' ? 4 : 3); }
        else if (p.kind === 'saw') { m = new THREE.Mesh(this.geo.saw, this.mat.saw); }
        else if (p.kind === 'slug') { m = new THREE.Mesh(this.geo.pellet, this.mat.slug); m.scale.setScalar(2.1); }
        else if (p.kind === 'medbolt') { m = new THREE.Mesh(this.geo.bullet, this.mat.med); m.scale.set(2.2, 2.2, 1.4); }
        else m = new THREE.Mesh(this.geo.bullet, p.kind === 'turret' ? this.mat.turret : this.mat.bullet);
        if (!m.userData.fx) { const oh = p.kind !== 'turret' && sim.heroes[p.owner], hm = oh && this.heroShot[oh.hero]; if (hm && m.material !== this.mat.saw) m.material = hm;
          if (oh && oh.hero === 'aguijon' && p.kind === 'rail') m.scale.set(1, 1, 2.2); } // aguijón: espina fina y larga
        m.userData.px = p.x - p.dx * p.speed / 30; m.userData.py = p.y - p.dy * p.speed / 30;
        // sale de la boca del arma del héroe: guardo la altura y el desvío lateral, que se corrige en ~0,15 s
        m.userData.my = 0.7; m.userData.side = 0; m.userData.t = 0; m.userData.fwd = 0;
        const ov = p.kind !== 'turret' && this.heroViews[p.owner];
        if (ov && ov.rig && ov.rig.muz && ov.root.visible) { ov.root.updateMatrixWorld(true); const w = ov.rig.B[ov.rig.muz.arm].localToWorld(ov.rig.muz.local.clone());
          const rx = w.x - ov.root.position.x, rz = w.z - ov.root.position.z; m.userData.my = Math.max(.45, Math.min(1.25, w.y)); m.userData.side = Math.max(-.42,Math.min(.42,rx*p.dy-rz*p.dx)); m.userData.fwd = Math.max(0,Math.min(.72,rx*p.dx+rz*p.dy)); m.userData.ox = ov.root.position.x; m.userData.oz = ov.root.position.z; }
        this.world.add(m); this.proj.set(p.id, m);
      }
      let px = p.x - p.dx * p.speed / 30 * (1 - alpha), py = p.y - p.dy * p.speed / 30 * (1 - alpha);
      { const U = m.userData; U.t += dt; const f = Math.max(0, 1 - U.t / .12);
        if (U.side) { px += p.dy * U.side * f; py -= p.dx * U.side * f; if (U.ox !== undefined && (px - U.ox) * p.dx + (py - U.oz) * p.dy < U.fwd) { const k2 = U.fwd - ((px - U.ox) * p.dx + (py - U.oz) * p.dy); px += p.dx * k2; py += p.dy * k2; } } }
      m.position.set(px, m.userData.my, py); m.rotation.y = Math.atan2(p.dx, p.dy);
      if (m.userData.fx) { const sp = PX_SPIN[m.userData.fx]; if (sp) m.rotation.y += this.t * sp; }
      else if (p.kind === 'orb') m.rotation.x += dt * 8;
      if (p.kind === 'saw' && !m.userData.fx) { m.rotation.set(0, (m.userData.sp = (m.userData.sp || 0) + dt * 25), 0); }
    }
    for (const [id, m] of this.proj) if (!seen.has(id)) { this.world.remove(m); this.proj.delete(id); }

    // granadas y pozos en el aire
    this._sync(this.lobV, sim.lobs, l => {
      const oh = sim.heroes[l.owner], ally = l.team === this.myTeam, spr = l.kind === 'bomb' ? ['bomba', .5] : l.kind === 'minefield' ? ['mina', .5] : l.kind === 'grenade' && oh && oh.hero === 'vega' ? ['granada', .58] : l.kind === 'grenade' && oh && oh.hero === 'aguijon' ? ['aguijones', .62] : null;
      const lobFx = !spr && l.kind !== 'gems' && oh && (oh.hero === 'espora' || oh.hero === 'acida') ? oh.hero : null;
      const m = lobFx ? new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(lobFx), transparent: true, depthWrite: false, toneMapped: false })) : spr ? obSprite(spr[0], ally, spr[1]) : l.kind === 'gems' ? new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex('gem_p'), transparent: true, alphaTest: .08, toneMapped: false })) : new THREE.Mesh(new THREE.SphereGeometry(l.kind === 'grenade' || l.kind === 'bomb' ? 0.18 : 0.3, 12, 10), l.kind === 'grenade' || l.kind === 'bomb' || l.kind === 'minefield' ? this.mat.grenade : l.kind === 'healzone' ? this.mat.med : this.mat.orb);
      if (l.kind === 'gems') m.scale.setScalar(.6); if (lobFx) m.scale.set(l.kind === 'bomb' ? .6 : .85, (l.kind === 'bomb' ? .6 : .85) / (FX_AR[lobFx] || 1), 1);
      const hostile=!ally&&l.kind!=='healzone'&&l.kind!=='gems', color=l.kind==='gems'?0xd29bff:l.kind==='healzone'?0x71ffc0:hostile?0xff5943:0x62beff;
      const r=l.kind==='gems'?.6:l.kind==='bomb'?oh.def.attack.radius:(oh.def.super.radius||1.7);
      const mark=new THREE.Group(),fill=new THREE.Mesh(this.geo.disc,new THREE.MeshBasicMaterial({color,transparent:true,opacity:hostile?.22:.12,depthWrite:false,toneMapped:false})), edge=new THREE.Mesh(this.geo.ringThin,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,toneMapped:false})),progress=new THREE.Mesh(this.geo.ringThin,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));
      fill.position.y=.045;edge.position.y=.064;progress.position.y=.075;fill.scale.setScalar(r);edge.scale.setScalar(r);progress.scale.setScalar(.05);mark.add(fill,edge,progress);mark.position.set(l.tx,0,l.ty);this.world.add(mark);m.userData.mark=mark;m.userData.progress=progress;m.userData.radius=r;m.userData.hostile=hostile;return m;
    }, (m,l) => {const u=Math.max(0,Math.min(1,l.t/l.T));m.userData.progress.scale.setScalar(Math.max(.05,m.userData.radius*u));m.userData.mark.children[0].material.opacity=m.userData.hostile?.15+.18*u:.1;
      const f = Math.min(1, (l.t + alpha / 30) / l.T);
      m.position.set(l.sx + (l.tx - l.sx) * f, 0.6 + Math.sin(f * Math.PI) * (l.kind === 'gems' ? 2 : 3), l.sy + (l.ty - l.sy) * f); if (l.kind === 'gems') m.rotation.y += dt * 10; else if (m.isSprite && l.kind !== 'minefield') m.material.rotation -= dt * 9;
    }, m => {this.world.remove(m.userData.mark);this._releaseTransient(m.userData.mark);});
    // pozos gravitatorios
    this._sync(this.wellV, sim.wells, w => {
      const g = new THREE.Group();
      const FXC = { fire: [0xff5a14, 0xffb030], poison: [0x7a2cff, 0xb6ff4a], acid: [0x8fd400, 0xe4ff3a], storm: [0x1f7aff, 0x8fe8ff] }[w.fx];
      const ohz = sim.heroes[w.owner], zt = ZONE_FX[w.fx] || (ohz && ZONE_HERO[ohz.hero]) || (w.heal ? 'z_medica' : 'z_pozo');
      const d = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ map: fxTex(fxV(zt)), transparent: true, opacity: .62, depthWrite: false, toneMapped: false })); d.scale.setScalar(w.r * 1.04); d.position.y = 0.04; d.renderOrder = 1; g.add(d); g.userData.spin = ZONE_SPIN[zt] || 0;
      for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: FXC ? FXC[1] : w.heal ? 0x9dffcf : 0xb6ff4a, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); r.position.y = 0.06 + k * 0.01; g.add(r); }
      const oh = sim.heroes[w.owner], obj = oh && { chispa: 'estacion', iman: 'iman', medica: 'baliza', colmena: 'colmena', zyrr: 'pozo' }[oh.hero] || null;
      const c = obj ? obSprite(obj, w.team === myTeam, obj === 'pozo' ? 1 : obj === 'baliza' ? 1.2 : 1.15, obj === 'pozo' ? 0 : .22) : new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), w.heal ? this.mat.med : this.mat.orb); if (!obj) c.position.y = 0.6; g.add(c); g.userData.obj = !!obj; if (FXC) { c.visible = false; g.userData.fxc = FXC[1]; g.userData.fx = w.fx; }
      { const col = FXC ? FXC[1] : w.heal ? 0x7dffb0 : 0xb6ff4a;
        const bd = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); bd.scale.setScalar(w.r); bd.position.y = .08; g.add(bd); // borde exacto del área
        const tm = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false, toneMapped: false })); tm.position.y = .09; g.add(tm); g.userData.bd = bd; g.userData.tm = tm; g.userData.t0 = Math.max(.5, w.t); } // anillo blanco: tiempo que queda
      g.position.set(w.x, 0, w.y); return g;
    }, (g, w) => { g.children[0].rotation.y += dt * g.userData.spin;
      { const U = g.userData, fr = Math.max(0, Math.min(1, w.t / U.t0)), bl = w.t < 1 ? (Math.sin(this.t * 30) > 0 ? 1 : .35) : 1; U.tm.scale.setScalar(Math.max(.05, w.r * fr)); U.tm.material.opacity = .8 * bl; U.bd.material.opacity = .95 * bl; g.children[0].material.opacity = .62 * bl; } for (let k = 1; k <= 3; k++) { const f = ((this.t * 0.9 + k / 3) % 1); g.children[k].scale.setScalar(w.r * (1 - f)); g.children[k].material.opacity = f * .45; } if (g.userData.fxc && Math.random() < (w.small ? .25 : .6) * dt * 30) { const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * w.r * .9; this.burst(w.x + Math.cos(a) * rr, .15, w.y + Math.sin(a) * rr, 1, g.userData.fxc, .5, g.userData.fx === 'storm' ? .05 : .08, .7, g.userData.fx === 'fire' ? -2.5 : -1.2); if (g.userData.fx === 'storm' && Math.random() < .08) this.burst(w.x + Math.cos(a) * rr, 1.6, w.y + Math.sin(a) * rr, 6, 0xbff4ff, 3, .05, .25, 6); }
      const c = g.children[4]; if (g.userData.obj) { c.position.copy(this.toCam).multiplyScalar(.5); if (c.center.y === 0) c.position.y += .25 + Math.sin(this.t * 3) * .08; } else c.position.y = 0.6 + Math.sin(this.t * 6) * 0.1; });
    // torretas
    this._sync(this.turV, sim.turrets, tu => {
      const g = new THREE.Group(), ally = tu.team === myTeam;
      const sh = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .38, depthWrite: false })); sh.scale.set(.46, .46, .46); sh.position.y = 0.02; g.add(sh);
      const ring = new THREE.Mesh(this.geo.ringThin, new THREE.MeshBasicMaterial({ color: ally ? 0x3aa0ff : 0xff4848, transparent: true, opacity: .75, depthWrite: false, toneMapped: false })); ring.position.y = 0.03; ring.scale.setScalar(0.55); g.add(ring); const t0 = Math.max(1, tu.t || 8);
      const set = ally ? 'a' : 'r', mats = TUR_DIRS.map(d => { const o = { map: imgTex('tur_' + set + '_' + d), transparent: true, alphaTest: .08, toneMapped: false }; return (globalThis.TUR_TILT ? new THREE.MeshBasicMaterial({ ...o, side: THREE.DoubleSide }) : new THREE.SpriteMaterial(o)); });
      const lit = this.TH && this.TH.dark ? .8 : .95; mats.forEach(m => m.color.setScalar(lit));
      const tilt = globalThis.TUR_TILT ?? 0; let sp;
      if (tilt) { sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5 - TUR_FOOT, 0), mats[4]); sp.rotation.x = -tilt; sp.scale.set(TUR_SZ, TUR_SZ, 1); } else { sp = new THREE.Sprite(mats[4]); sp.center.set(.5, TUR_FOOT); sp.scale.set(TUR_SZ, TUR_SZ, 1); }
      sp.renderOrder = 2; g.add(sp);
      g.userData = { sp, mats, dir: 4, pop: 0, ring, t0 }; g.position.set(tu.x, 0, tu.y);
      if (glbBuffer('torreta')) { sp.visible = false; tur3(ally).then(m => { if(g.userData.retired||!g.parent){if(m)this._releaseTransient(m);return;} if (!m) { sp.visible = true; return; } g.add(m); g.userData.t3 = m; }); }
      return g;
    }, (g, tu) => {
      const U = g.userData; U.sp.position.copy(this.toCam).multiplyScalar(.5);
      if (U.ring && tu.t !== undefined) { const fr = Math.max(0, Math.min(1, tu.t / U.t0)); U.ring.scale.setScalar(.25 + .45 * fr); U.ring.material.opacity = (tu.t < 1.5 ? (Math.sin(this.t * 30) > 0 ? .9 : .25) : .85); }
      if (U.t3 || glbBuffer('torreta')) { if (tu.fx !== undefined) { const a = Math.atan2(tu.fx, tu.fy); U.ang = U.ang === undefined ? a : U.ang + Math.atan2(Math.sin(a - U.ang), Math.cos(a - U.ang)) * Math.min(1, dt * 10); }
        if (tu.cd > U.lastCd) U.pop = 1; U.lastCd = tu.cd; U.pop = Math.max(0, (U.pop || 0) - dt * 8);
        if (U.t3) { const H = U.t3.userData.head; H.rotation.y = U.ang || 0; H.position.z = 0; H.children[0].position.set(-Math.sin(0) * 0, 0, -U.pop * .04); }
        return; }
      if (tu.fx !== undefined) {
        const fx = this.camLook.x - this.camPos.x, fz = this.camLook.z - this.camPos.z, fl = Math.hypot(fx, fz) || 1;
        const sx = tu.fx * (-fz / fl) + tu.fy * (fx / fl), sy = tu.fx * (fx / fl) + tu.fy * (fz / fl);
        const d = ((Math.round(Math.atan2(sx, sy) / (Math.PI / 4)) % 8) + 8) % 8;
        if (d !== U.dir) { U.dir = d; U.sp.material = U.mats[d]; }
      }
      if (tu.cd > U.lastCd) U.pop = 1; U.lastCd = tu.cd;
      U.pop = Math.max(0, U.pop - dt * 8); const k = TUR_SZ * (1 + U.pop * .07); U.sp.scale.set(k * (1 + U.pop * .03), k * (1 - U.pop * .05), 1);
    });
    // avisos de meteoritos y rayos
    this._sync(this.strikeV, sim.strikes, s => {
      const g = new THREE.Group(); const d = new THREE.Mesh(this.geo.disc, this.mat.warn.clone()); d.scale.setScalar(s.r); d.position.y = 0.05; g.add(d);
      const r = new THREE.Mesh(this.geo.ringThin, this.mat.warnRing); r.scale.setScalar(s.r); r.position.y = 0.06; g.add(r);
      if (s.kind === 'meteoros') { const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: 0x5a3a2a, emissive: 0xff5a1a, emissiveIntensity: 1.2 })); g.add(rock); g.userData.rock = rock; }
      g.position.set(s.x, 0, s.y); return g;
    }, (g, s) => { const f = 1 - s.t / s.T; g.children[0].scale.setScalar(s.r * f); if (g.userData.rock) { g.userData.rock.position.set(-3 * (1 - f), 0.3 + 12 * (1 - f), -3 * (1 - f)); g.userData.rock.rotation.x += dt * 5; } });
    // minas de Cerrojo
    this._sync(this.mineV, sim.mines, mn => {
      const g = new THREE.Group();
      const sh = new THREE.Mesh(this.geo.disc, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false })); sh.scale.setScalar(.3); sh.position.y = .02; g.add(sh);
      const sp = obSprite('mina', mn.team === myTeam, .62, .36); g.add(sp); g.userData.sp = sp;
      g.position.set(mn.x, 0, mn.y); return g;
    }, (g, mn) => { const vis = mn.team === view.myTeam || mn.arm > 0; g.visible = vis || Math.sin(this.t * 3) > 0.7; g.userData.sp.position.copy(this.toCam).multiplyScalar(.35); g.userData.sp.material.color.setScalar(Math.sin(this.t * 8) > 0 ? 1.05 : .85); });
    // cristales
    this._sync(this.gemV, sim.gems, g => { if (g.cube) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex('ob_cubo'), transparent: true, alphaTest: .08, toneMapped: false })); m.center.set(.5, .1); m.scale.setScalar(.7); return m; } const gold = (g.v || 1) > 1; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: imgTex(gold ? 'gem_g' : 'gem_p'), transparent: true, alphaTest: .08, toneMapped: false })); m.center.set(.5, .15); m.scale.setScalar(gold ? .85 : .6); return m; }, (m, g) => { m.position.set(g.x + g.vx * alpha / 30, 0.12 + Math.abs(Math.sin(this.t * 3 + g.id)) * 0.1, g.y + g.vy * alpha / 30); });
    for (const w of sim.tempWalls) { const m = this.dynWall.get(w.i); if (m) m.visible = w.t > 1.5 || Math.sin(this.t * 30) > -.3; }
    for (const m of this.dynWall.values()) if (m.userData.grow) { m.scale.y = Math.min(1, m.scale.y + dt * 5); if (m.scale.y >= 1) m.userData.grow = 0; }
    // cajas que reaparecen
    { const now = performance.now() / 1000, S = this.simRef; // cajas: pequeño meneo de vez en cuando, temblor y destello al golpearlas, se oscurecen al dañarse
      for (const [i, c] of this.crates) { if (!c.visible) continue; const u = c.userData, m = c.material, base = c.position;
        if (u.bx === undefined) { u.bx = base.x; u.bz = base.z; }
        let ox = 0, oz = 0, ry = 0, em = 0;
        if (u.hit > 0) { u.hit = Math.max(0, u.hit - dt); const k = u.hit / 0.3; ox = Math.sin(now * 90) * 0.07 * k; oz = Math.cos(now * 77) * 0.05 * k; em = k * .55; }
        const w = (now + u.ph) % 3.6; if (w < .45) { const k = Math.sin(w / .45 * Math.PI); ry = Math.sin(w * 38) * 0.09 * k; em = Math.max(em, k * .12); }
        c.position.x = u.bx + ox; c.position.z = u.bz + oz; c.rotation.y = ry;
        m.emissive.setRGB(em, em * .95, em * .8);
        if (S) { const f = Math.max(0, Math.min(1, S.tileHp[i] / u.hp0)); const v = .55 + .45 * f; m.color.setRGB(1, v + (1 - v) * .1, v * .92); }
      } }
    for (const c of this.crates.values()) if (c.userData.grow) { const s = Math.min(1, c.scale.x + dt * 3); c.scale.setScalar(s); if (s >= 1) c.userData.grow = 0; }
    // mina, agua, destellos
    if (this.windU && this.q !== 'baja') this.windU.value = this.t;
    for (const L of this.liveFx || []) { if (L.kind === 'pad') { const k = .6 + .4 * Math.sin(this.t * 5); L.ring.material.color.setRGB(.5 * k, .95 * k, 1 * k); L.ar.position.z = .05 - ((this.t * .6) % .3); } else { L.r1.rotation.z = this.t * 2.5; L.r2.rotation.z = -this.t * 3.5; L.r2.position.y = .3 + Math.sin(this.t * 3) * .15; L.col.material.opacity = .16 + Math.sin(this.t * 4) * .08; } }
    for (const v of this.exV || []) { if (!v) continue; v.core.rotation.y += dt * 2; v.core.position.y = 1.0 + Math.sin(this.t * 3) * 0.15; v.pulse = Math.max(0, v.pulse - dt * 1.5); const br = 0.5 + 0.5 * Math.sin(this.t * 2.2 + v.g.position.z); v.light.intensity = 2.5 + br * 3.5 + v.pulse * 25; v.core.scale.setScalar(1 + v.pulse); if (v.glow) v.glow.uPulse.value = 0.9 + br * 1.3 + v.pulse * 2; }
    if (this.mineGlow) { const br = 0.5 + 0.5 * Math.sin(this.t * 1.8); this.mineGlow.uPulse.value = 0.6 + br * 1.1; this.mineLight.intensity = 3.5 + br * 4; }
    // árboles que tapan a tu héroe (entre él y la cámara): se encogen hasta quedarse en tocón
    if (this.treeIMs && focusId !== undefined && this.heroViews[focusId]) { const hv = this.heroViews[focusId].root.position, TM = this._tm || (this._tm = { m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), sc: new THREE.Vector3() }), { m4, q, e, v, sc } = TM;
      for (const T of this.treeIMs) { let ch = false; T.spots.forEach(([x, z, s, a], i) => { const dz = z - hv.z, dx = x - hv.x, cover = dz > -1.2 && dz < 3.2 && Math.abs(dx) < 2.2; if (cover !== T.small.has(i)) { cover ? T.small.add(i) : T.small.delete(i); q.setFromEuler(e.set(0, a, 0)); m4.compose(v.set(x, 0, z), q, sc.set(cover ? s * .55 : s, cover ? s * .28 : s, cover ? s * .55 : s)); T.im.setMatrixAt(i, m4); ch = true; } }); if (ch) T.im.instanceMatrix.needsUpdate = true; } }
    if (this.titanV && sim.titan) { const V = this.titanV, Ti = sim.titan, c = Ti.push === this.myTeam ? 0x3aa0ff : Ti.push >= 0 ? 0xff4848 : 0xffffff;
      V.g.position.x = Ti.x; V.g.position.z += (Ti.y - V.g.position.z) * Math.min(1, dt * 8); V.ring.material.color.setHex(c); V.disc.material.color.setHex(c); V.disc.material.opacity = Ti.push >= 0 ? .16 : .08;
      const want = Ti.push === 0 ? Math.PI : Ti.push === 1 ? 0 : V.rot; V.rot += (want - V.rot) * Math.min(1, dt * 3); if (V.g.userData.body) { V.g.userData.body.rotation.y = V.rot; V.g.userData.body.position.y = Ti.push >= 0 ? Math.abs(Math.sin(this.t * 5)) * .06 : 0; } }
    if (this.stormV && sim.storm) { const visible=!sim.roundMode||sim.storm.r<sim.storm.r0-.01;this.stormV.wall.visible=visible;this.stormV.ring.visible=visible;const R = sim.storm.r; this.stormV.wall.scale.set(R, 1, R); this.stormV.ring.scale.setScalar(R); this.stormV.wall.material.opacity = .22 + .08 * Math.sin(this.t * 3); }
    if (this.zoneV && sim.zone) { const Z=sim.zone,V=this.zoneV;V.z.position.set(Z.x,.05,Z.y);V.ring.position.set(Z.x,.07,Z.y);V.next.visible=V.nextFill.visible=!!Z.next;if(Z.next){V.next.position.set(Z.next.x,.08,Z.next.y);V.nextFill.position.set(Z.next.x,.055,Z.next.y);V.next.material.opacity=.55+.35*Math.sin(this.t*7);}const o = sim.zone.owner, c = o === this.myTeam ? 0x3aa0ff : o >= 0 ? 0xff4848 : o === -2 ? 0xffd23a : 0xffffff; this.zoneV.z.material.color.setHex(c); this.zoneV.ring.material.color.setHex(c); this.zoneV.z.rotation.y += dt * .4; this.zoneV.ring.material.opacity = .6 + .3 * Math.sin(this.t * 4); }
    this.mineCore.rotation.y += dt * 1.5; this.mineCore.position.y = 0.85 + Math.sin(this.t * 2) * 0.08;
    if (this.TH && this.TH.water.lava) this.waterIM.material.emissiveIntensity = 0.9 + Math.sin(this.t * 2) * 0.25; else if (this.wTex) { this.wTex.offset.x = this.t * 0.05; this.wTex.offset.y = Math.sin(this.t * 0.4) * 0.05; }
    for (let k = this.pops.length - 1; k >= 0; k--) { const P = this.pops[k]; P.t += dt; const u = P.t / 1.1, sc = .7 * Math.min(1, P.t * 6) * (1 + Math.max(0, .15 - P.t) * 2); P.sp.scale.set(sc, sc, 1); P.sp.position.y = .9 + u * .9; P.sp.material.opacity = u > .6 ? (1 - u) / .4 : 1; if (u >= 1) { this.world.remove(P.sp); P.sp.material.dispose(); this.pops.splice(k, 1); } }
    for (let k = this.flashes.length - 1; k >= 0; k--) {
      const f = this.flashes[k]; f.life -= dt; const u = Math.min(1,Math.max(0,1-f.life/f.max));
      if (f.ring) { f.m.scale.setScalar(f.r * (f.r0 + (1 - f.r0) * Math.sqrt(u))); f.m.material.opacity = .9 * (1 - u); } else if (f.bolt) f.m.material.opacity = f.life / f.max; else { f.m.scale.setScalar(f.r * (0.3 + 0.9 * u)); f.m.material.opacity = 0.8 * (1 - u); }
      if (f.life <= 0) { this.world.remove(f.m); if (f.m.geometry !== FLASH_GEO && !f.ring) f.m.geometry.dispose(); f.m.material.dispose(); this.flashes.splice(k, 1); }
    }
    for (const h of sim.heroes) { const v = this.heroViews[h.id]; if (!v) continue;
      if (v.root.visible && h.dash && h.alive !== false && TRAIL_HERO[h.hero]) { if (!v.trail) { v.trail = fxPlane(fxV(TRAIL_HERO[h.hero]), h.hero === 'cuchilla' ? 1.5 : 1.6, true, 1); this.world.add(v.trail); }
        const T = v.trail, ang = Math.atan2(h.dash.dx, h.dash.dy); T.visible = true; T.material.opacity = 1; T.userData.fade = .25;
        T.position.set(v.root.position.x - (h.hero === 'cuchilla' ? 0 : h.dash.dx * .55), .55, v.root.position.z - (h.hero === 'cuchilla' ? 0 : h.dash.dy * .55)); T.rotation.y = h.hero === 'cuchilla' ? this.t * 20 : ang; }
      else if (v.trail && v.trail.visible) { v.trail.userData.fade -= dt; v.trail.material.opacity = Math.max(0, v.trail.userData.fade / .25); if (v.trail.userData.fade <= 0) v.trail.visible = false; } }
    for (let k = this.trails.length - 1; k >= 0; k--) { const f = this.trails[k]; f.life -= dt; f.m.material.opacity = Math.max(0, f.life / f.max); f.m.scale.setScalar(1 + (1 - f.life / f.max) * .3); if (f.life <= 0) { this.world.remove(f.m); f.m.material.dispose(); this.trails.splice(k, 1); } }
    if (this.fxPops) for (let k = this.fxPops.length - 1; k >= 0; k--) { const P = this.fxPops[k]; P.t += dt; const u = P.t / P.life, s = P.size * (.6 + P.grow * Math.min(1, u * 2.5)); P.sp.scale.set(s, s / P.ar, 1); P.sp.material.opacity = .9 * (u < .5 ? 1 : 1 - (u - .5) / .5);
      if (u >= 1) { this.world.remove(P.sp); P.sp.material.dispose(); this.fxPops.splice(k, 1); } }
    this._stepParticles(dt);
    // niebla Azork
    const fogOn = sim.fog;
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0x16301e, 900, 1000); // la niebla siempre existe (activarla de golpe recompila todos los shaders y da un tirón)
    this.scene.fog.near = fogOn ? 6 : 900; this.scene.fog.far = fogOn ? 22 : 1000;
    // apuntado
    this._drawAim(view);
    // cámara
    const fv = this.heroViews[focusId];
    const fx=fv&&fv.sx!==undefined?fv.sx:sim.W/2, fy=fv&&fv.sy!==undefined?fv.sy:sim.H/2;
    const hh=sim.heroes[focusId],ax=hh&&hh.alive?hh.fx:0,ay=hh&&hh.alive?hh.fy:0;
    this.look ||= [0,0];const kk=Math.min(1,dt*2.8);
    if(this.cameraGame!==sim){this.cameraGame=sim;this.look=[0,0];this.cameraSnap=true;}
    if(this.cameraFocus!==focusId){this.cameraFocus=focusId;this.look=[0,0];if(Math.hypot(fx-this.camLook.x,fy-this.camLook.z)>7)this.cameraSnap=true;}
    this.look[0]+=(ax*.8-this.look[0])*kk;this.look[1]+=(ay*1.35-this.look[1])*kk;
    const mode=this.camMode||'tactica', useOrtho=mode==='tactica'||mode==='cenital';
    const nextCamera=useOrtho?this.orthoCamera:this.perspectiveCamera;
    if(this.camera!==nextCamera){this.camera=nextCamera;this.cameraSnap=true;}
    const args={x:fx,y:fy,leadX:this.look[0],leadY:this.look[1],w:sim.W,h:sim.H,aspect:this.viewAspect,mode,zoom:this.zoom||'normal'};
    const F=useOrtho?tacticalOrthoFrame(args):cameraFrame(args);
    if(useOrtho){
      if(this.orthoView!==F.viewHeight||this.orthoAspect!==this.viewAspect){this.orthoView=F.viewHeight;this.orthoAspect=this.viewAspect;this.camera.left=-F.viewWidth/2;this.camera.right=F.viewWidth/2;this.camera.top=F.viewHeight/2;this.camera.bottom=-F.viewHeight/2;this.camera.updateProjectionMatrix();}
    }else if(this.camera.fov!==F.fov){this.camera.fov=F.fov;this.camera.updateProjectionMatrix();}
    const target=(this._ct ||= new THREE.Vector3()).set(F.cx,F.height,F.cy+F.back),look=(this._cl ||= new THREE.Vector3()).set(F.cx,0,F.lookY);
    const k=this.cameraSnap?1:1-Math.exp(-dt*7);this.cameraSnap=false;
    this.camPos.lerp(target,k);this.camLook.lerp(look,k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0 && this.noShake) this.shake = 0;
    if (this.shake > 0) { this.shake -= dt; this.camera.position.x += (Math.random() - .5) * this.shake * 0.6; this.camera.position.z += (Math.random() - .5) * this.shake * 0.6; }
    this.camera.lookAt(this.camLook);
    this.gl.render(this.scene, this.camera);
  }

  _releaseTransient(root) {
    const keepG=new Set([...Object.values(this.geo),...Object.values(fxGeoC),FLASH_GEO]),keepM=new Set([...Object.values(this.mat),...Object.values(this.heroShot),...Object.values(fxMatC)]);
    const gs=new Set(),ms=new Set();
    root.traverse(o=>{if(o.geometry&&!o.isSprite&&!keepG.has(o.geometry))gs.add(o.geometry);for(const m of [].concat(o.material||[]))if(!keepM.has(m))ms.add(m);});
    for(const g of gs)g.dispose();for(const m of ms)m.dispose();
  }
  _sync(map, list, make, upd, rem) {
    const seen=this._syncSeen||(this._syncSeen=new Set());seen.clear();
    for (const o of list) { seen.add(o.id); let m = map.get(o.id); if (!m) { m = make(o); this.world.add(m); map.set(o.id, m); } upd(m, o); }
    for (const [id, m] of map) if (!seen.has(id)) { this.world.remove(m); if (rem) rem(m);if(map===this.turV){m.userData.retired=true; for(const mat of m.userData.mats||[])mat.dispose();}this._releaseTransient(m);map.delete(id); }
  }

  _drawAim(view) {
    const a = view.aim; const sim = view.sim;
    this.aimLine.visible = this.aimCone.visible = this.aimCircle.visible = false;
    if (!a) return;
    const h = sim.heroes[view.focusId]; const v = this.heroViews[view.focusId]; if (!h.alive) return;
    const x = v.sx, y = v.sy; const ang = Math.atan2(a.x, a.y);
    if (a.kind === 'atk') {
      const range = h.def.attack.range * h.mod.range;
      this.aimLine.material = this.mat.aim;
      if (h.def.attack.kind === 'lob') { const d = Math.min(range, Math.max(1.2, a.len)); this.aimCircle.visible = true; this.aimCircle.material = this.mat.aim; this.aimCircle.position.set(x + Math.sin(ang) * d, 0.05, y + Math.cos(ang) * d); this.aimCircle.scale.setScalar(h.def.attack.radius); }
      else if (h.def.attack.kind === 'spread') { this.aimCone.visible = true; this.aimCone.position.set(x, 0.04, y); this.aimCone.scale.setScalar(range); this.aimCone.rotation.y = ang - Math.PI / 2; }
      else { this.aimLine.visible = true; this.aimLine.position.set(x, 0.04, y); this.aimLine.scale.set(h.def.attack.kind === 'orb' ? 0.7 : 0.35, 1, aimLength(sim,x,y,a.x,a.y,range)); this.aimLine.rotation.y = ang; }
    } else {
      const s = h.def.super;
      this.aimCircle.material = this.mat.aimSup;
      if (s.kind === 'railburst' || s.kind === 'hook') { this.aimLine.visible = true; this.aimLine.material = this.mat.aimSup; this.aimLine.position.set(x, 0.04, y); this.aimLine.scale.set(0.6, 1, aimLength(sim,x,y,a.x,a.y,s.range,s.kind==='railburst')); this.aimLine.rotation.y = ang; }
      else if (s.kind === 'wall') { this.aimLine.visible = true; this.aimLine.material = this.mat.aimSup; const px = x + Math.sin(ang) * 1.1, py = y + Math.cos(ang) * 1.1; this.aimLine.position.set(px - Math.cos(ang) * 1.5, 0.05, py + Math.sin(ang) * 1.5); this.aimLine.scale.set(1, 1, 3); this.aimLine.rotation.y = ang + Math.PI / 2; }
      else if (s.kind === 'dash') { this.aimLine.visible = true; this.aimLine.material = this.mat.aimSup; this.aimLine.position.set(x, 0.04, y); this.aimLine.scale.set(0.8, 1, aimLength(sim,x,y,a.x,a.y,s.range,true)); this.aimLine.rotation.y = ang; }
      else { const d = Math.min(s.range, Math.max(1, a.len)); this.aimCircle.visible = true; this.aimCircle.position.set(x + Math.sin(ang) * d, 0.05, y + Math.cos(ang) * d); this.aimCircle.scale.setScalar(s.radius||1.7); }
    }
  }

  // posición en pantalla de un punto del mapa (para las etiquetas HTML)
  toScreen(x, y, z, w, hgt) {
    const v = new THREE.Vector3(x, z, y).project(this.camera);
    return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * hgt, v.z < 1];
  }
  screenToGround(px, py, w, h) {
    const ndc = new THREE.Vector2(px / w * 2 - 1, -(py / h * 2 - 1));
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const t = -rc.ray.origin.y / rc.ray.direction.y; if (!(t > 0)) return null;
    const p = rc.ray.origin.clone().addScaledVector(rc.ray.direction, t); return [p.x, p.z];
  }

  dispose() {
    for(const m of this.turV.values())m.userData.retired=true;for(const m of this.dynWall.values())m.userData.retired=true;this.scene.remove(this.world); releaseGraph(this.world, Object.values(this.geo), [...Object.values(this.mat), ...Object.values(this.heroShot)]); this.world.clear(); this.world = new THREE.Group(); this.scene.add(this.world); this.pIM.count = 0; this.treeIMs = []; this.fxPops = []; for (const v of this.heroViews || []) if (v) v.stat = null; this.pops = []; this.exV = []; this.mineV.clear(); this.dynWall.clear(); this.proj.clear(); this.gemV.clear(); this.lobV.clear(); this.turV.clear(); this.wellV.clear(); this.strikeV.clear();
    this.parts = []; this.flashes = []; this.trails = []; this.scene.fog = null; this.heroViews = [];
  }
}

// ---------- héroe pequeño en el menú (para ver el color de armadura) ----------
export class HeroPreview {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.sc = new THREE.Scene();
    this.sc.add(new THREE.HemisphereLight(0xcfe0ff, 0x302848, 1.1));
    const d = new THREE.DirectionalLight(0xfff2dd, 2.2); d.position.set(-1.5, 3, 3); this.sc.add(d);
    const es = new THREE.Scene(), sg = new THREE.SphereGeometry(10, 32, 16), cols = [], p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, c = y > 0 ? 0.55 + 0.45 * y : 0.32 + 0.12 * (1 + y); cols.push(c, c, c * 1.05); }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    es.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(this.gl); this.sc.environment = pm.fromScene(es, .04).texture; pm.dispose(); releaseGraph(es); this.sc.environmentIntensity = 1.1;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: .8 })); ring.position.y = 0.01; this.sc.add(ring);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20); this.cam.position.set(0, 1.25, 3.4); this.cam.lookAt(0, 0.68, 0);
    this.holder = new THREE.Group(); this.sc.add(this.holder);
    this.key = ''; this.t = 0; this.on = false; this.rig = null;
    let last = 0; const loop = (now = performance.now()) => { requestAnimationFrame(loop); if (!this.on || document.hidden || now - last < 32) return; last = now; this.t += 1 / 30; this.holder.rotation.y = 0.5 + Math.sin(this.t * 0.6) * 0.6; if (this.rig) poseRig(this.rig.rg, false, 0, this.t, 0, false, this.rig.arm,{profile:this.rig.profile||DEFAULT_MOTION}); if (this.drone) flyDrone(this.drone, this.t, 0);
      if (this.aura) { pulseAura(this.aura, this.t); for (const p of this.sparks) { const u = p.userData; u.t += 1 / 60 / 1.6; if (u.t > 1) { u.t = 0; u.a = Math.random() * 6.28; u.r = .25 + Math.random() * .25; u.y0 = .15 + Math.random() * .9; } const a = (u.a || 0) + u.t * 1.2; p.position.set(Math.cos(a) * (u.r || .3), (u.y0 || .5) + u.t * .5, Math.sin(a) * (u.r || .3) - .1); p.material.opacity = Math.sin(u.t * Math.PI); } }
      this._size(); this.gl.render(this.sc, this.cam); };
    loop();
  }
  _size() { const w = this.cv.clientWidth, h = this.cv.clientHeight; if (w && h && (w !== this._w || h !== this._h)) { this._w = w; this._h = h; this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); } }
  show(heroKey, colorId) {
    const k = heroKey + '|' + colorId; if (k === this.key) return; this.key = k;
    const sk = skin3d(heroKey, colorId); const name = sk && glbBuffer(sk.model) ? sk.model : MODEL[heroKey]; const buf = glbBuffer(name); if (!buf) return;
    new GLTFLoader().parseAsync(buf.slice(0), '').then(g => {
      if (this.key !== k) { releaseGraph(g.scene); return; }
      const m = g.scene, J = RIGS[name]; const drone = splitDrone(m, heroKey);
      const rg = autoRig(m, J); outline(m, .012); this.drone = drone ? droneHolder(drone) : null; if (this.drone) m.add(this.drone);
      if (J.metal !== undefined) m.traverse(o => { if (o.isMesh && o.material && o.material.metalness !== undefined && !o.userData.ol) o.material.metalness = J.metal; });
      const ms = []; m.traverse(o => { if (o.isMesh && !o.userData.ol) ms.push(...(Array.isArray(o.material) ? o.material : [o.material])); });
      applyArmorColor(ms, heroKey, colorId);
      const bx = new THREE.Box3().setFromObject(m), sz = bx.getSize(new THREE.Vector3()), s = 1.4 / sz.y;
      m.scale.setScalar(s); m.position.set(-(bx.min.x + sz.x / 2) * s, -bx.min.y * s, -(bx.min.z + sz.z / 2) * s);
      releaseGraph(this.holder); this.holder.clear(); this.holder.add(m); this.rig = { rg, arm: J.aimArm, profile:HERO_MOTION[heroKey]||DEFAULT_MOTION };
      if (this.auraG) { this.sc.remove(this.auraG); releaseGraph(this.auraG); this.auraG = null; } this.aura = null;
      if (colorId === 'aura') { const G = new THREE.Group(); this.sc.add(G); this.auraG = G; this.aura = addAura(m, G); this.aura.halo.position.set(0, .74, -.45);
        const sg = new THREE.SphereGeometry(.014, 6, 4), sm = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, toneMapped: false });
        this.sparks = []; for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(sg, sm.clone()); p.userData.t = Math.random(); G.add(p); this.sparks.push(p); } }
    });
  }
}
