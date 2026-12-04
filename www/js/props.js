// Galactic Brawl — obstáculos con forma de objeto (por código). Ocupan exactamente sus casillas
// para que se lea bien por dónde se puede pasar; la colisión sigue siendo la de las casillas.
import * as THREE from 'three';

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .45 }, o));
function mesh(g, m, x, y, z, p) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (p || this).add(o); return o; }

// nave pequeña estrellada (2x2 casillas)
export function shuttle(seed) {
  const G = new THREE.Group(); const add = (g, m, x, y, z) => mesh.call(G, g, m, x, y, z);
  const hull = M(0xdfe4ec, { roughness: .35, metalness: .6 }), dark = M(0x2a2f3c), stripe = M(0xff8a1a, { emissive: 0x3a1500 }), glass = M(0x1a3550, { roughness: .1, metalness: .8, emissive: 0x0a2a44 });
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false })); scorch.position.y = 0.02; G.add(scorch);
  const body = new THREE.Group(); G.add(body); body.rotation.set(0.0, 0.55, -0.22); body.position.y = 0.5;
  const b = (g, m, x, y, z) => mesh.call(body, g, m, x, y, z);
  b(new THREE.CapsuleGeometry(0.42, 1.1, 6, 14).rotateZ(Math.PI / 2), hull, 0, 0, 0);
  b(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 16).rotateZ(Math.PI / 2), stripe, -0.25, 0, 0);
  b(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), glass, 0.62, 0.12, 0);
  b(new THREE.BoxGeometry(0.7, 0.07, 0.75), hull, -0.15, -0.05, 0.62);
  b(new THREE.CylinderGeometry(0.2, 0.26, 0.35, 12).rotateZ(Math.PI / 2), dark, -0.95, 0, 0);
  const glow = b(new THREE.CircleGeometry(0.17, 12).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a1a }), -1.13, 0, 0); glow.castShadow = false;
  b(new THREE.BoxGeometry(0.35, 0.4, 0.06), hull, -0.7, 0.35, 0);
  // ala rota en el suelo
  add(new THREE.BoxGeometry(0.75, 0.06, 0.5), hull, -0.45, 0.05, -0.55).rotation.set(0.1, 0.9, 0.25);
  add(new THREE.BoxGeometry(0.22, 0.12, 0.18), dark, 0.6, 0.06, 0.65).rotation.y = 0.6;
  return G;
}

// vehículo de exploración abandonado (1x2 casillas, a lo largo de Z)
export function rover(seed) {
  const G = new THREE.Group(); const add = (g, m, x, y, z) => mesh.call(G, g, m, x, y, z);
  const paint = M(seed % 2 ? 0x8a5a36 : 0x5f6f4a, { roughness: .75, metalness: .35 }), dark = M(0x22252c), tire = M(0x1a1a1e, { roughness: .9, metalness: 0 }), light = M(0xffe08a, { emissive: 0x554411 });
  add(new THREE.BoxGeometry(0.78, 0.32, 1.7), paint, 0, 0.42, 0);
  add(new THREE.BoxGeometry(0.66, 0.32, 0.7), dark, 0, 0.74, -0.25);
  add(new THREE.BoxGeometry(0.6, 0.22, 0.05), M(0x2a4a66, { roughness: .1, metalness: .7 }), 0, 0.76, -0.61);
  for (const [x, z, broke] of [[-0.42, -0.6, 0], [0.42, -0.6, 0], [-0.42, 0.6, 0], [0.42, 0.6, 1]]) {
    const w = add(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 14).rotateZ(Math.PI / 2), tire, x, broke ? 0.12 : 0.24, z);
    if (broke) { w.rotation.x = 1.1; w.position.x += 0.12; }
  }
  add(new THREE.BoxGeometry(0.12, 0.08, 0.04), light, -0.25, 0.47, -0.87); add(new THREE.BoxGeometry(0.12, 0.08, 0.04), light, 0.25, 0.47, -0.87);
  add(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 5), dark, 0.25, 1.15, 0.1).rotation.z = 0.3;
  add(new THREE.BoxGeometry(0.5, 0.18, 0.5), M(0x6b6f78), 0, 0.68, 0.45);
  return G;
}

// contenedor de carga (1 casilla)
const CONT = [0xc0392b, 0x2e6fb0, 0x2f8f5a, 0xd9822b];
export function container(seed) {
  const G = new THREE.Group(); const add = (g, m, x, y, z) => mesh.call(G, g, m, x, y, z);
  const c = M(CONT[seed % 4], { roughness: .6, metalness: .4 });
  add(new THREE.BoxGeometry(0.96, 1.05, 0.96), c, 0, 0.525, 0);
  const rib = M(new THREE.Color(CONT[seed % 4]).multiplyScalar(.7).getHex());
  for (let k = -2; k <= 2; k++) { add(new THREE.BoxGeometry(0.05, 1.02, 0.99), rib, k * 0.19, 0.525, 0); }
  add(new THREE.BoxGeometry(0.99, 0.06, 0.99), rib, 0, 1.06, 0);
  return G;
}

// encuentra grupos de casillas de metal y elige el objeto que encaja en cada uno
export function placeProps(sim, skip) {
  const W = sim.W, H = sim.H, T_METAL = 1, used = new Set(), out = [];
  const isM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sim.tiles[y * W + x] === T_METAL && !skip.has(y * W + x);
  let seed = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (used.has(i) || !isM(x, y)) continue;
    if (isM(x + 1, y) && isM(x, y + 1) && isM(x + 1, y + 1) && ![i + 1, i + W, i + W + 1].some(j => used.has(j))) {
      [i, i + 1, i + W, i + W + 1].forEach(j => used.add(j));
      const g = shuttle(seed++); g.position.set(x + 1, 0, y + 1); if ((x + y) % 2) g.rotation.y = Math.PI; out.push({ g, tiles: [i, i + 1, i + W, i + W + 1] });
    } else if (isM(x, y + 1) && !used.has(i + W)) {
      used.add(i); used.add(i + W);
      const g = rover(seed++); g.position.set(x + 0.5, 0, y + 1); if (y > H / 2) g.rotation.y = Math.PI; out.push({ g, tiles: [i, i + W] });
    } else {
      used.add(i);
      const g = container(seed++); g.position.set(x + 0.5, 0, y + 0.5); out.push({ g, tiles: [i] });
    }
  }
  return out;
}
