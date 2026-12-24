// Galactic Brawl — simulación de la partida (lógica pura, sin dibujo).
// Preparada para red:
//  * Paso fijo de 30 ticks/s. Cada jugador (humano o bot) solo entrega una "orden" por tick.
//  * Todo el azar sale de un generador con semilla -> misma semilla + mismas órdenes = misma partida.
//    Eso permite repeticiones, verificar resultados en un servidor (fase 2) y servidor autoritativo (fase 3).
//  * Solo usa + - * / y sqrt (sin sin/cos) para que dé lo mismo en cualquier móvil.
import { MODES, mapKeysForMode, MAPS, MAP_W, MAP_H, HEROES, CFG, TEAM_SPAWNS, UPGRADE_KEYS, LEGENDARY_KEYS, COMBOS, MUTATION_KEYS, MAP_EVENTS, GOLD_SPOTS } from './data.js';

import { zoneRoute, zoneSchedule, zoneAdvance } from './tactics.js';

export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Orden vacía. mx,my: joystick de movimiento (-1..1). ax,ay: vector de apuntado (casillas).
// pas: lanzar todos tus cristales en la dirección ax,ay (a un compañero)
export function emptyCmd() { return { mx: 0, my: 0, ax: 0, ay: 0, fire: 0, sup: 0, gad: 0, pas: 0, pick: -1 }; }

export const T = { FLOOR: 0, METAL: 1, WALL: 2, WATER: 3, CRATE: 4 };
const SPREAD = [[1, 0], [0.992546151641322, 0.121869343405147], [0.992546151641322, -0.121869343405147],
  [0.970295726275996, 0.241921895599668], [0.970295726275996, -0.241921895599668]];

function rot(dx, dy, c, s) { return [dx * c - dy * s, dx * s + dy * c]; }
function norm(x, y) { const l = Math.sqrt(x * x + y * y); return l > 1e-6 ? [x / l, y / l, l] : [0, 0, 0]; }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

export class Sim {
  // setup: { seed, heroes: [{hero, team, name}], event, bonus: [b0,b1] }
  constructor(setup) {
    this.setup = setup;
    this.rng = makeRng(setup.seed);
    this.tick = 0;
    this.time = 0;
    this.mode = MODES[setup.mode] ? setup.mode : 'extraccion'; this.roundMode=!!MODES[this.mode].rounds;this.roundTarget=MODES[this.mode].rounds||0;this.roundDuration=this.mode==='duelo'?45:55;this.maxRounds=this.roundTarget*2-1; const maps=mapKeysForMode(this.mode); this.mapKey = maps.includes(setup.map)?setup.map:maps[0]; this.rows = MAPS[this.mapKey].rows; this.goldSpots = MAPS[this.mapKey].gold || GOLD_SPOTS;
    this.W = this.rows[0].length; this.H = this.rows.length; this.ffa = !!MAPS[this.mapKey].ffa;
    this.tiles = new Uint8Array(this.W * this.H);
    this.bush = new Uint8Array(this.W * this.H);
    this.tileHp = new Float32Array(this.W * this.H);
    this.crateTimers = [];
    this.crateSpots = [];
    this.extractors = [null, null];
    this.tileRevision=0;
    this.banked = [0, 0];
    this.goldT = CFG.goldFirst; this.goldN = 0;
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const ch = this.rows[y][x], i = y * this.W + x;
      if (ch === 'X') this.tiles[i] = T.METAL;
      else if (ch === '#') { this.tiles[i] = T.WALL; this.tileHp[i] = CFG.wallHp; }
      else if (ch === 'w') this.tiles[i] = T.WATER;
      else if (ch === 'c') { this.tiles[i] = T.CRATE; this.tileHp[i] = this.mode === 'super' ? CFG.superCrateHp : CFG.crateHp; this.crateSpots.push(i); }
      else if (ch === 'b') this.bush[i] = 1;
      else if (ch === 'M') this.mine = { x: x + 0.5, y: y + 0.5 };
      else if (ch === 'E') { this.tiles[i] = T.METAL; this.extractors[y < this.H / 2 ? 1 : 0] = { x: x + 0.5, y: y + 0.5, i }; }
    }
    // mapas vivos: plataformas de salto y teletransportes (se definen media mitad y se giran 180° para la otra)
    { const D = MAPS[this.mapKey], rot = (x, y) => [this.W - 1 - x, this.H - 1 - y];
      this.pads = []; for (const [x, y, dx, dy, l] of D.pads || []) { this.pads.push({ x: x + .5, y: y + .5, dx, dy, l }); const [rx, ry] = rot(x, y); this.pads.push({ x: rx + .5, y: ry + .5, dx: -dx, dy: -dy, l }); }
      this.tps = []; for (const [x1, y1, x2, y2] of D.tps || []) { this.tps.push({ a: [x1 + .5, y1 + .5], b: [x2 + .5, y2 + .5] }); const [a1, b1] = rot(x1, y1), [a2, b2] = rot(x2, y2); if (!(a1 === x2 && b1 === y2)) this.tps.push({ a: [a1 + .5, b1 + .5], b: [a2 + .5, b2 + .5] }); } }
    this.nextId = 1;
    this.heroes = setup.heroes.map((s, id) => this._makeHero(id, s));
    this.nTeams = Math.max(2, ...this.heroes.map(h => h.team + 1));
    this.teamSize = new Array(this.nTeams).fill(0); for (const h of this.heroes) h.vis = new Array(this.nTeams).fill(true);
    if (this.nTeams > 2) this.banked = new Array(this.nTeams).fill(0);
    for (const h of this.heroes) h.slot = this.teamSize[h.team]++;
    for (const h of this.heroes) this._spawn(h);
    this.projectiles = []; this.lobs = []; this.gems = []; this.turrets = []; this.wells = []; this.strikes = []; this.mines = []; this.tempWalls = [];
    this.mineT = 3;
    if (this.mode === 'titan') this.titan = { x: this.mine.x, y: this.mine.y, y0: this.mine.y, push: -1, fireT: 1, dir: 0 };
    if (this.mode === 'zona') {this.zone={x:this.mine.x,y:this.mine.y,r:CFG.zoneR,owner:-1,index:0,next:null};if(setup.zoneMobile)this.zone.route=zoneSchedule(zoneRoute(this),setup.seed); }
    this.round = 1; this.roundPause = 0; this.roundStart=0;
    if (this.mode === 'super' || this.roundMode) { const c = { x: this.W / 2, y: this.H / 2 }; this.storm = { x: c.x, y: c.y, r0: Math.hypot(this.W, this.H) / 2, r: Math.hypot(this.W, this.H) / 2, tickT: 0 }; if(this.mode==='super')this.place = 0; }
    this.countdown = null; // {team, t}
    this.over = false; this.winner = -1; // -1 empate
    this.bonus = this.roundMode ? [null,null] : setup.bonus || [null, null];
    this.event = { type: this.roundMode ? null : setup.event, state: 'wait', t: 0, spawnT: 0 };
    this.events = []; // para el dibujo y el sonido
    this.fog = false;this._updateVisibility();
  }

  _makeHero(id, s) {
    const d = HEROES[s.hero];
    const h = {
      id, team: s.team, hero: s.hero, name: s.name || d.name, def: d,
      x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: s.team === 0 ? -1 : 1,
      baseHp: d.hp, maxHp: d.hp, hp: d.hp, alive: true, respawnT: 0,
      ammo: 3, heat: 0, overheatT: 0, atkT: 0, superCharge: 0, gadgetCd: 0,
      gems: 0, lastDmg: -99, lastAtk: -99, revealT: 0,
      burst: null, dash: null, knock: null, shieldT: 0, slowT: 0,
      upgrades: [], mutations: [], pendingPick: null, gemCounter: 0, passCd: 0, delivered: 0,
      kills: 0, deaths: 0, dmgDealt: 0, gemsCollected: 0, supersUsed: 0, assists: 0, healingDone: 0, damageTaken: 0, shots: 0, gadgetsUsed: 0, objectiveTicks: 0,
      vis: [true, true], inBush: false, moving: false, mod: null, stealthT: 0,
    };
    this._recalc(h);
    return h;
  }

  _spawn(h) {
    const sp = this.ffa ? MAPS[this.mapKey].spawns[(h.team+(this.setup.seed>>>0)%6)%6] : MAPS[this.mapKey].round||MAPS[this.mapKey].titanOnly ? [this.W/2+(h.slot===0?0:h.slot===1?-2.5:2.5)*(h.team===0?1:-1),h.team===0?this.H-2.5:2.5] : TEAM_SPAWNS[h.team][h.slot % 3];
    h.spawnX=sp[0];h.spawnY=sp[1];h.x = sp[0]; h.y = sp[1]; h.vx = h.vy = 0;
    h.fx = 0; h.fy = this.ffa ? (sp[1] > this.H / 2 ? -1 : 1) : h.team === 0 ? -1 : 1;
    h.alive = true; h.hp = h.maxHp; h.ammo = 3; h.heat = 0; h.overheatT = 0;
    h.burst = h.dash = h.knock = h.jump = null;h.jumpH=0;h.padCd=0;h.stealthT=0;h.moving=false;h.atkT=0; h.shieldT = 0; h.slowT = 0; h.revealT = 0; h.burnT = 0;
    h.hitBy = Object.create(null); h.lastDmg = -99; h.lastAtk = -99;h.lastHitOn=-1; h.vg=null;h.passCd=0;h.gemCounter=0;
  }

  _recalc(h) {
    const m = { spd: 1, dmg: 1, range: 1, hp: 1, reload: 1, sup: 1, life: 0, bounce: 0, regen: 1 };
    for (const u of h.upgrades) {
      if (u === 'alcance') m.range *= 1.2; else if (u === 'rebote') m.bounce += 1;
      else if (u === 'robo') m.life += 0.2; else if (u === 'vida') m.hp *= 1.18;
      else if (u === 'vel') m.spd *= 1.12; else if (u === 'recarga') m.reload *= 1.25;
      else if (u === 'dano') m.dmg *= 1.15; else if (u === 'super') m.sup *= 1.3;
    }
    for (const u of h.mutations) {
      if (u === 'patas') m.spd *= 1.12; else if (u === 'garras') m.dmg *= 1.15;
      else if (u === 'caparazon') m.hp *= 1.15; else if (u === 'glandula') m.regen *= 2;
    }
    if (h.upgrades.includes('titanico')) { m.hp *= 1.35; m.dmg *= 1.1; m.spd *= .93; }
    h.combos = COMBOS.filter(c => h.upgrades.includes(c.a) && h.upgrades.includes(c.b)).map(c => c.id);
    if (h.combos.includes('depredador')) m.life *= 2;
    if (h.combos.includes('tirador')) { m.dmg *= 1.15; m.range *= 1.1; }
    if (h.combos.includes('reactor')) { m.regen *= 2; m.sup *= 1.15; }
    if (h.cubes) { m.hp *= 1 + CFG.cubeHp * h.cubes; m.dmg *= 1 + CFG.cubeDmg * h.cubes; }
    if (this.mode === 'super' && h.def.role === 'Tanque') m.hp *= CFG.superTankHp; // en todos contra todos los tanques ganaban demasiado
    const b = !this.roundMode && this.setup.bonus ? this.setup.bonus[h.team] : null;
    if (b === 'pura') m.dmg *= 1.1;
    if (b === 'alianza') m.sup *= 1.15;
    const old = h.maxHp;
    h.mod = m;
    h.maxHp = Math.round(h.baseHp * m.hp);
    if (old && h.alive) h.hp = Math.min(h.maxHp, h.hp * h.maxHp / old);
  }

  // ---------- casillas ----------
  _ti(x, y) { const tx = Math.floor(x), ty = Math.floor(y); return tx < 0 || ty < 0 || tx >= this.W || ty >= this.H ? -1 : ty * this.W + tx; }
  tileAt(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return T.METAL;
    return this.tiles[ty * this.W + tx];
  }
  blocksMove(t) { return t !== T.FLOOR && t !== T.WATER; } // el agua se cruza, pero despacio
  blocksShot(t) { return t === T.METAL || t === T.WALL || t === T.CRATE; }
  inBush(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) return false;
    return this.bush[ty * this.W + tx] === 1;
  }
  walkable(x, y) { return !this.blocksMove(this.tileAt(x, y)); }

  _collide(h) {
    const r = CFG.heroR;
    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor(h.x - r), x1 = Math.floor(h.x + r), y0 = Math.floor(h.y - r), y1 = Math.floor(h.y + r);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const t = (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) ? T.METAL : this.tiles[ty * this.W + tx];
        if (!this.blocksMove(t)) continue;
        const cx = Math.max(tx, Math.min(h.x, tx + 1)), cy = Math.max(ty, Math.min(h.y, ty + 1));
        let dx = h.x - cx, dy = h.y - cy; const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        if (d2 < 1e-9) { // centro dentro de la casilla: empujar por el lado más cercano
          const l = h.x - tx, rr = tx + 1 - h.x, u = h.y - ty, dd = ty + 1 - h.y;
          const mn = Math.min(l, rr, u, dd);
          if (mn === l) h.x = tx - r; else if (mn === rr) h.x = tx + 1 + r; else if (mn === u) h.y = ty - r; else h.y = ty + 1 + r;
        } else {
          const d = Math.sqrt(d2); const push = r - d;
          h.x += dx / d * push; h.y += dy / d * push;
        }
      }
    }
  }

  _damageTile(i, amount) {
    const t = this.tiles[i];
    if (t !== T.WALL && t !== T.CRATE) return null;
    this.tileHp[i] -= amount;
    if (this.tileHp[i] > 0) { this.events.push({ e: 'tilehit', i }); return null; }
    this.tiles[i] = T.FLOOR;this.tileRevision++;
    const x = i % this.W + 0.5, y = Math.floor(i / this.W) + 0.5;
    this.events.push({ e: 'tilebreak', i, kind: t, x, y });
    if (t === T.CRATE) { if (this.mode !== 'super') this.crateTimers.push({ i, t: CFG.crateRespawn }); if (this.mode === 'super') this.gems.push({ id: this.nextId++, x, y, vx: 0, vy: 0, t: 0, cube: 1 }); }
    return t;
  }

  // ---------- visión ----------
  _updateVisibility() {
    for (const h of this.heroes) {
      h.inBush = this.inBush(h.x, h.y);
      for (let team = 0; team < this.nTeams; team++) {
        if (team === h.team || !h.alive) { h.vis[team] = h.alive || team === h.team; continue; }
        let v = true;
        if (h.revealT > 0) v = true;
        else {
          const need = h.stealthT > 0 ? 1.2 : this.fog ? CFG.fogDist : (h.inBush ? CFG.bushRevealDist : Infinity);
          if (need !== Infinity) {
            v = false;
            for (const o of this.heroes) if (o.alive && o.team === team && dist2(o.x, o.y, h.x, h.y) < need * need) { v = true; break; }
          }
        }
        h.vis[team] = v;
      }
    }
  }

  // ---------- daño ----------
  _hitHero(target, amount, src, kind) {
    if (!target.alive || this.over) return;
    if (src && kind === 'basic' && src.hero === 'vega') { // pasiva de Vega: si las 3 balas de la ráfaga dan al mismo enemigo, la tercera es crítica
      const v = src.vg; if (v && v.id === target.id && this.time - v.t < 0.45) { v.n++; v.t = this.time; } else src.vg = { id: target.id, n: 1, t: this.time };
      if (src.vg.n === 3) { amount *= 1.6; this.events.push({ e: 'crit', x: target.x, y: target.y, id: src.id }); }
    }
    if (target.shieldT > 0) amount *= 0.4;
    if (this.mode === 'super' && kind !== 'storm') amount *= CFG.superDmg;
    amount = Math.max(0,Math.round(amount));
    const effective=Math.max(0,Math.min(target.hp,amount));
    if (!effective) return;
    target.damageTaken += effective;
    target.hp -= amount;
    target.lastDmg = this.time; if (src && src.hp !== undefined) src.lastHitOn = target.id; // para que los bots se concentren en el mismo enemigo
    if (target.stealthT <= 0) target.revealT = Math.max(target.revealT, 0.8); // camuflado: recibir daño no te delata
    this.events.push({ e: 'hit', id: target.id, amount:effective, kind, shield:target.shieldT>0, x: target.x, y: target.y, src: src ? src.id : -1 });
    if (src && src.team !== target.team) {
      src.dmgDealt += effective;
      const prev=target.hitBy[src.id]; target.hitBy[src.id]={t:this.time,dmg:effective+(prev&&this.time-prev.t<=6?prev.dmg:0)};
      if (kind !== 'super' && kind !== 'turret') src.superCharge = Math.min(1, src.superCharge + effective / src.def.superNeed * src.mod.sup);
      if (src.mod.life > 0 && src.alive) src.hp = Math.min(src.maxHp, src.hp + effective * src.mod.life);
      if (kind === 'basic' && !this._chaining) { this._chaining = true; // legendarias y combos de impacto
        if (src.upgrades.includes('cadena')) { let nb = null, nd = 9; for (const o of this.heroes) if (o.alive && o.team === target.team && o.id !== target.id) { const d = dist2(o.x, o.y, target.x, target.y); if (d < nd) { nd = d; nb = o; } } if (nb) { this.events.push({ e: 'chain', x0: target.x, y0: target.y, x1: nb.x, y1: nb.y }); this._hitHero(nb, amount * .35, src, 'chain'); } }
        if (src.combos && src.combos.includes('explosiva')) { this.events.push({ e: 'explosion', x: target.x, y: target.y, r: 1.1, kind: 'bomb' }); for (const o of this.heroes) if (o.alive && o.team === target.team && o.id !== target.id && dist2(o.x, o.y, target.x, target.y) < 1.4 * 1.4) this._hitHero(o, amount * .3, src, 'chain'); }
        this._chaining = false; }
    }
    if (target.hp <= 0) this._kill(target, src);
  }

  _kill(h, src) {
    if (h.upgrades.includes('fenix') && !h.fenixUsed) { h.fenixUsed = true; h.hp = Math.round(h.maxHp * .5); h.shieldT = Math.max(h.shieldT || 0, 1); this.events.push({ e: 'fenix', id: h.id, x: h.x, y: h.y }); return; }
    h.alive = false; h.hp = 0; h.deaths++;
    h.respawnT = this.roundMode || this.mode === 'super' ? 1e9 : CFG.respawn;
    if (this.mode === 'caza' && src && src.team !== h.team) { this.banked[src.team]++; this.events.push({ e: 'star', team: src.team, id: src.id, x: h.x, y: h.y }); }
    this.events.push({ e: 'death', id: h.id, x: h.x, y: h.y, by: src ? src.id : -1 });
    // suelta los cristales
    for (let k = 0; k < h.gems; k++) {
      const a = this.rng() * 2 - 1, b = this.rng() * 2 - 1; const [nx, ny] = norm(a, b);
      const sp = 1.2 + this.rng() * 1.6;
      this.gems.push({ id: this.nextId++, x: h.x, y: h.y, vx: nx * sp, vy: ny * sp, t: 0 });
    }
    h.gems = 0;
    if (this.mode === 'super' && h.cubes) { for (let k = 0; k < Math.min(3, h.cubes); k++) { const a = this.rng() * 6.28; this.gems.push({ id: this.nextId++, x: h.x, y: h.y, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, t: 0, cube: 1 }); } h.cubes = 0; }
    if (h.mutations.length) { h.mutations = []; this._recalc(h); }
    h.burst = h.dash = h.knock = null;
    if (src && src.team !== h.team) {
      src.kills++;
      for(const [id,hit] of Object.entries(h.hitBy)){const a=this.heroes[id];if(a&&a.id!==src.id&&a.team===src.team&&this.time-hit.t<=6&&hit.dmg>=h.maxHp*.1)a.assists++;}
      src.killPick = (src.killPick || 0) + 1; if (src.killPick >= 2 && src.upgrades.length < 5 && src.alive) { src.killPick = 0; this._offerPick(src); } // cada 2 eliminaciones, una mejora
      if (src.upgrades.includes('frenesi') && src.alive) { src.ammo = 3; src.heat = 0; src.superCharge = Math.min(1, src.superCharge + .25); this.events.push({ e: 'frenzy', id: src.id }); }
      if (HEROES[src.hero].faction === 'azk') this._mutate(src);
    }
  }

  _mutate(h) {
    if (h.mutations.length >= 3 || !h.alive) return;
    const opts = MUTATION_KEYS.filter(k => !h.mutations.includes(k));
    const k = opts[Math.floor(this.rng() * opts.length)];
    h.mutations.push(k); this._recalc(h);
    this.events.push({ e: 'mutate', id: h.id, k });
  }

  _explode(x, y, radius, dmg, owner, wallDmg, kind = 'super') {
    const team = owner.team;
    for (const o of this.heroes) if (o.alive && o.team !== team && dist2(o.x, o.y, x, y) < (radius + 0.3) ** 2) this._hitHero(o, dmg, owner, kind);
    for (const t of this.turrets) if (t.team !== team && dist2(t.x, t.y, x, y) < radius * radius) t.hp -= dmg;
    const r = Math.ceil(radius);
    for (let ty = Math.floor(y) - r; ty <= Math.floor(y) + r; ty++) for (let tx = Math.floor(x) - r; tx <= Math.floor(x) + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) continue;
      if (dist2(tx + 0.5, ty + 0.5, x, y) < radius * radius) this._damageTile(ty * this.W + tx, wallDmg);
    }
  }

  // ---------- disparos ----------
  _shoot(h, dx, dy, opts) {
    const a = h.def.attack, m = h.mod;
    this.projectiles.push({
      id: this.nextId++, owner: h.id, team: h.team, kind: opts.kind || a.kind,
      x: h.x + dx * 0.35, y: h.y + dy * 0.35, dx, dy, speed: a.speed,
      range: a.range * m.range, traveled: 0, dmg: a.dmg * m.dmg, r: a.r,
      pierce: a.kind === 'orb' || a.pierce ? [] : null, bounce: m.bounce + (a.bounce || 0),
      heal: a.heal ? a.heal * m.dmg : 0, healed: a.heal ? [] : null,
      burn: a.burn || null, chain: a.chain || null, slow: a.slow || 0, blast: a.blast || 0,
    });
  }

  _healHero(target, amount, owner, charge=false, notify=true) {
    if(!target.alive||amount<=0)return 0;
    const effective=Math.max(0,Math.min(target.maxHp-target.hp,amount));
    if(!effective)return 0;
    target.hp+=effective;
    if(owner&&owner.id!==target.id&&owner.team===target.team){owner.healingDone+=effective;if(charge)owner.superCharge=Math.min(1,owner.superCharge+effective/owner.def.superNeed*owner.mod.sup);}
    if(notify)this.events.push({e:"heal",id:target.id,amount:Math.round(effective),x:target.x,y:target.y});
    return effective;
  }

  _attack(h, ax, ay) {
    h.shots++;
    const [dx, dy, l] = norm(ax, ay);
    const fx = l > 0 ? dx : h.fx, fy = l > 0 ? dy : h.fy;
    h.fx = fx; h.fy = fy;
    const a = h.def.attack;
    if (a.kind === 'burst') h.burst = { n: a.n, t: 0, dx: fx, dy: fy };
    else if (a.kind === 'spread') { const n = a.n || SPREAD.length, A = Math.atan2(SPREAD[SPREAD.length - 1][1], SPREAD[SPREAD.length - 1][0]) * 2; // abanico con n perdigones (según el héroe)
      for (let i = 0; i < n; i++) { const ang = n > 1 ? -Math.abs(A) / 2 + Math.abs(A) * i / (n - 1) : 0; const [rx, ry] = rot(fx, fy, Math.cos(ang), Math.sin(ang)); this._shoot(h, rx, ry, {}); } }
    else if (a.kind === 'lob') {
      const d = Math.min(Math.max(l, 1.2), a.range * h.mod.range);
      this.lobs.push({ id: this.nextId++, owner: h.id, team: h.team, kind: 'bomb', sx: h.x, sy: h.y, tx: h.x + fx * d, ty: h.y + fy * d, t: 0, T: a.flight });
    }
    else this._shoot(h, fx, fy, {});
    h.lastAtk = this.time; h.revealT = Math.max(h.revealT, 1.0); h.stealthT = 0;
    this.events.push({ e: 'shot', id: h.id, kind: a.kind, x:h.x,y:h.y,dx:fx,dy:fy });
  }

  _super(h, ax, ay) {
    const s = h.def.super;
    let [dx, dy, l] = norm(ax, ay);
    if (l === 0) { dx = h.fx; dy = h.fy; l = s.range; }
    h.fx = dx; h.fy = dy;
    h.superCharge = 0; h.supersUsed++;
    h.lastAtk = this.time; h.revealT = Math.max(h.revealT, 1.0);
    h.stealthT = 0;
    if (s.kind === 'grenade' || s.kind === 'well' || s.kind === 'healzone' || s.kind === 'minefield' || s.kind === 'zone') {
      const d = Math.min(Math.max(l, 1), s.range);
      this.lobs.push({ id: this.nextId++, owner: h.id, team: h.team, kind: s.kind, sx: h.x, sy: h.y, tx: h.x + dx * d, ty: h.y + dy * d, t: 0, T: s.flight });
    } else if (s.kind === 'barrage') { // lluvia de misiles: varias granadas alrededor del punto, una tras otra
      const d = Math.min(Math.max(l, 1), s.range), cx = h.x + dx * d, cy = h.y + dy * d;
      for (let k = 0; k < s.n; k++) { const a = k / s.n * 6.283 + this.rng() * .6, rr = k === 0 ? 0 : 1.1 + this.rng() * .5;
        this.lobs.push({ id: this.nextId++, owner: h.id, team: h.team, kind: 'grenade', sx: h.x, sy: h.y, tx: cx + Math.cos(a) * rr, ty: cy + Math.sin(a) * rr, t: 0, T: s.flight + k * .14 }); }
    } else if (s.kind === 'dash') {
      h.dash = { dx, dy, t: s.time, hit: [] };
    } else if (s.kind === 'hook') { // gancho: atrae al primer enemigo que toca
      this.projectiles.push({ id: this.nextId++, owner: h.id, team: h.team, kind: 'hook', x: h.x + dx * 0.35, y: h.y + dy * 0.35, dx, dy, speed: 20, range: s.range, traveled: 0, dmg: s.dmg * h.mod.dmg, r: 0.3, pierce: null, bounce: 0, sup: true, hook: true });
    } else if (s.kind === 'railburst') { // disparo cargado: atraviesa enemigos y rompe muros
      this.projectiles.push({ id: this.nextId++, owner: h.id, team: h.team, kind: 'railx', x: h.x + dx * 0.35, y: h.y + dy * 0.35, dx, dy, speed: 34, range: s.range, traveled: 0, dmg: s.dmg * h.mod.dmg, r: 0.3, pierce: [], bounce: 0, wallbreak: true, sup: true });
    } else if (s.kind === 'wall') { // muro temporal de 3 casillas, perpendicular a la mirada
      const cx = h.x + dx * 1.6, cy = h.y + dy * 1.6, px = -dy, py = dx;
      for (const k of [-1, 0, 1]) {
        const tx = Math.floor(cx + px * k), ty = Math.floor(cy + py * k);
        if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H) continue;
        const i = ty * this.W + tx; if (this.tiles[i] !== T.FLOOR) continue;
        if (this.heroes.some(o => o.alive && Math.abs(o.x - tx - .5) < .85 && Math.abs(o.y - ty - .5) < .85)) continue;
        this.tiles[i] = T.WALL;this.tileRevision++; this.tileHp[i] = s.hp; this.tempWalls.push({ i, t: s.time });
        this.events.push({ e: 'tileadd', i, x: tx + .5, y: ty + .5, px, py, team: h.team });
      }
    }
    this.events.push({ e: 'super', id: h.id, kind: s.kind,x:h.x,y:h.y,dx,dy });
  }

  _gadget(h, mx, my) {
    const g = h.def.gadget;
    h.gadgetCd = g.cd; h.gadgetsUsed++;
    if (g.kind === 'turret') {
      let x = h.x + h.fx * 0.7, y = h.y + h.fy * 0.7;
      if (!this.walkable(x, y)) { x = h.x; y = h.y; }
      this.turrets.push({ id: this.nextId++, owner: h.id, team: h.team, x, y, hp: 1400, maxHp: 1400, t: 8, cd: 0.3 });
    } else if (g.kind === 'shield') {
      h.shieldT = g.time;
    } else if (g.kind === 'stealth') {
      h.stealthT = g.time; h.revealT = 0;
    } else if (g.kind === 'medkit') {
      for (const o of this.heroes) if (o.alive && o.team === h.team && dist2(o.x, o.y, h.x, h.y) < g.r * g.r) { this._healHero(o,g.heal,h); }
    } else if (g.kind === 'drone') { // dron espía: revela a los enemigos cercanos aunque estén en la hierba
      for (const o of this.heroes) if (o.alive && o.team !== h.team && dist2(o.x, o.y, h.x, h.y) < g.r * g.r) o.revealT = Math.max(o.revealT, g.time);
      this.events.push({ e: 'drone', id: h.id, x: h.x, y: h.y, r: g.r });
    } else if (g.kind === 'mine') {
      this._placeMine(h, h.x, h.y);
    } else if (g.kind === 'blink') {
      let [dx, dy, l] = norm(mx, my);
      if (l === 0) { dx = h.fx; dy = h.fy; }
      let best = null;
      for (let d = g.dist; d >= 0.5; d -= 0.25) {
        const x = h.x + dx * d, y = h.y + dy * d;
        if (this._fits(x, y)) { best = [x, y]; break; }
      }
      if (best) { this.events.push({ e: 'blink', id: h.id, x: h.x, y: h.y, x2: best[0], y2: best[1] }); h.x = best[0]; h.y = best[1]; }
    }
    this.events.push({ e: 'gadget', id: h.id, kind: g.kind });
  }

  _placeMine(h, x, y) {
    if (!this.walkable(x, y)) return;
    this.mines.push({ id: this.nextId++, owner: h.id, team: h.team, x, y, arm: 0.6, life: 14 });
  }

  _stepMines() {
    for (let k = this.mines.length - 1; k >= 0; k--) {
      const m = this.mines[k]; m.arm -= DT; m.life -= DT;
      let boom = m.life <= 0;
      if (m.arm <= 0 && !boom) for (const o of this.heroes) if (o.alive && o.team !== m.team && dist2(o.x, o.y, m.x, m.y) < 0.75 * 0.75) { boom = true; break; }
      if (!boom) continue;
      this.mines.splice(k, 1);
      const owner = this.heroes[m.owner];
      if (m.life > 0) {
        for (const o of this.heroes) if (o.alive && o.team !== m.team && dist2(o.x, o.y, m.x, m.y) < 1.5 * 1.5) o.slowT = Math.max(o.slowT, 1.5);
        this._explode(m.x, m.y, 1.4, 950 * owner.mod.dmg, owner, 800);
        this.events.push({ e: 'explosion', x: m.x, y: m.y, r: 1.4, kind: 'mine' });
      } else this.events.push({ e: 'fizzle', x: m.x, y: m.y, kind: 'mine' });
    }
    for (let k = this.tempWalls.length - 1; k >= 0; k--) {
      const w = this.tempWalls[k]; w.t -= DT;
      if (this.tiles[w.i] !== T.WALL) { this.tempWalls.splice(k, 1); continue; }
      if (w.t <= 0) { this.tempWalls.splice(k, 1); this.tiles[w.i] = T.FLOOR;this.tileRevision++; this.events.push({ e: 'tilebreak', i: w.i, kind: T.WALL, x: w.i % this.W + .5, y: Math.floor(w.i / this.W) + .5, temp: 1 }); }
    }
  }

  _fits(x, y) {
    const r = CFG.heroR * 0.95;
    return this.walkable(x - r, y - r) && this.walkable(x + r, y - r) && this.walkable(x - r, y + r) && this.walkable(x + r, y + r);
  }

  _offerPick(h) {
    if (this.roundMode || h.pendingPick) return;
    const pool = UPGRADE_KEYS.slice(); const opts = [];
    for (let k = 0; k < 3; k++) { const j = Math.floor(this.rng() * pool.length); opts.push(pool.splice(j, 1)[0]); }
    const legs = LEGENDARY_KEYS.filter(k => !h.upgrades.includes(k));
    // si ya tienes la mitad de un combo, a menudo te ofrece la otra mitad
    for (const c of COMBOS) { const need = h.upgrades.includes(c.a) && !h.upgrades.includes(c.b) ? c.b : h.upgrades.includes(c.b) && !h.upgrades.includes(c.a) ? c.a : null; if (need && !opts.includes(need) && this.rng() < .45) { opts[1] = need; break; } }
    if (legs.length && this.rng() < .1) opts[2] = legs[Math.floor(this.rng() * legs.length)]; // a veces sale una legendaria
    h.pendingPick = { opts, t: 6 };
    this.events.push({ e: 'pick', id: h.id });
  }

  // ---------- paso de simulación ----------
  step(cmds) {
    if (this.over) return;
    this.events = [];
    this.tick++; this.time = this.tick * DT;
    if(this.roundMode&&this.roundPause>0){this._stepRules();return;}

    for (const h of this.heroes) this._stepHero(h, cmds[h.id] || emptyCmd());
    this._stepProjectiles();
    this._stepLobs();
    this._stepTurrets();
    this._stepMines();
    this._stepWells();
    this._stepGems();
    this._stepCrates();
    this._stepEvent();
    this._updateVisibility();
    this._stepRules();
  }

  _stepHero(h, c) {
    if (!h.alive) {
      h.respawnT -= DT;
      if (h.respawnT <= 0) { this._spawn(h); this.events.push({ e: 'respawn', id: h.id }); }
      return;
    }
    const d = h.def, m = h.mod, oldX=h.x,oldY=h.y;
    // elección de mejora
    if (h.pendingPick) {
      h.pendingPick.t -= DT;
      let p = c.pick;
      if (p < 0 && h.pendingPick.t <= 0) p = 0;
      if (p >= 0 && p < 3) {
        const k = h.pendingPick.opts[p];
        h.upgrades.push(k); h.pendingPick = null; this._recalc(h);
        this.events.push({ e: 'upgrade', id: h.id, k });
      }
    }
    // timers
    h.atkT -= DT; h.gadgetCd = Math.max(0, h.gadgetCd - DT); h.revealT = Math.max(0, h.revealT - DT);
    h.shieldT = Math.max(0, h.shieldT - DT); h.slowT = Math.max(0, h.slowT - DT); h.stealthT = Math.max(0, h.stealthT - DT);
    if (h.burnT > 0) { h.burnT -= DT; this._hitHero(h, h.burnDps * DT, this.heroes[h.burnSrc], 'dot'); if (!h.alive) return; }
    if (d.ammoMode === 'ammo') { if (h.ammo < 3) h.ammo = Math.min(3, h.ammo + DT / d.reload * m.reload); }
    else {
      if (h.overheatT > 0) { h.overheatT -= DT; h.heat = Math.max(0, h.heat - 70 * DT); if (h.overheatT <= 0) h.heat = 0; }
      else if (this.time - h.lastAtk > 0.4) h.heat = Math.max(0, h.heat - 45 * DT * m.reload);
    }
    // regeneración
    if (this.time - h.lastDmg > CFG.regenDelay && this.time - h.lastAtk > CFG.regenDelay && h.hp < h.maxHp)
      h.hp = Math.min(h.maxHp, h.hp + Math.min(h.maxHp * CFG.regenRate, CFG.regenCap) * m.regen * (this.mode === 'super' ? CFG.superRegen : 1) * DT);

    // movimiento
    let mx = c.mx, my = c.my; const ml = Math.sqrt(mx * mx + my * my);
    if (ml > 1) { mx /= ml; my /= ml; }
    let spd = d.speed * m.spd * (h.slowT > 0 ? 0.6 : 1) * (this.tileAt(h.x, h.y) === T.WATER ? 0.5 : 1);
    if (h.jump) { // en el aire: vuela por encima de todo hasta la otra punta
      const J = h.jump; J.t += DT; const f = Math.min(1, J.t / J.T);
      h.x = J.x0 + (J.x1 - J.x0) * f; h.y = J.y0 + (J.y1 - J.y0) * f; h.jumpH = Math.sin(f * Math.PI) * 1.8; h.vx = h.vy = 0;
      if (f >= 1) { const ux = Math.sign(J.x1 - J.x0), uy = Math.sign(J.y1 - J.y0); for (let k = 0; k < 8 && !this._fits(h.x, h.y); k++) { h.x -= ux * .25; h.y -= uy * .25; } h.jump = null; h.jumpH = 0; this.events.push({ e: 'land', id: h.id, x: h.x, y: h.y }); }
    } else if (h.dash) {
      const dh = h.dash; const s = d.super;
      const v = s.range / s.time;
      h.vx = dh.dx * v; h.vy = dh.dy * v;
      // atraviesa muros rompibles
      const ahead = this.tileAt(h.x + dh.dx * 0.6, h.y + dh.dy * 0.6);
      if (ahead === T.WALL || ahead === T.CRATE) this._damageTile(Math.floor(h.y + dh.dy * 0.6) * this.W + Math.floor(h.x + dh.dx * 0.6), 99999);
      for (const o of this.heroes) if (o.alive && o.team !== h.team && !dh.hit.includes(o.id) && dist2(o.x, o.y, h.x, h.y) < 0.9 * 0.9) {
        dh.hit.push(o.id);
        this._hitHero(o, s.dmg * m.dmg, h, 'super');
        if (o.alive) o.knock = { dx: dh.dx, dy: dh.dy, t: 0.25 };
      }
      dh.t -= DT; if (dh.t <= 0) h.dash = null;
    } else if (h.knock) {
      h.vx = h.knock.dx * 9; h.vy = h.knock.dy * 9; h.knock.t -= DT; if (h.knock.t <= 0) h.knock = null;
    } else {
      h.vx = mx * spd; h.vy = my * spd;
      if (ml > 0.1 && !(c.fire || c.sup)) { const [nx, ny] = norm(mx, my); h.fx = nx; h.fy = ny; }
    }
    h.moving = Math.abs(h.vx) + Math.abs(h.vy) > 0.05;
    if (!h.jump) { h.x += h.vx * DT; this._collide(h); h.y += h.vy * DT; this._collide(h); }
    h.moving=h.jump?true:Math.hypot(h.x-oldX,h.y-oldY)>DT*.05;
    h.padCd = Math.max(0, (h.padCd || 0) - DT);
    if (!h.jump && !h.dash && h.padCd <= 0) {
      for (const P of this.pads) if (dist2(P.x, P.y, h.x, h.y) < .45 * .45) {
        let l = P.l; while (l > 1 && !this._fits(P.x + P.dx * l, P.y + P.dy * l)) l -= .5;
        h.jump = { x0: h.x, y0: h.y, x1: P.x + P.dx * l, y1: P.y + P.dy * l, t: 0, T: .75 }; h.padCd = 1.2; h.fx = P.dx; h.fy = P.dy;
        this.events.push({ e: 'jump', id: h.id, x: P.x, y: P.y }); break; }
      if (!h.jump) for (const tp of this.tps) for (const [A, B] of [[tp.a, tp.b], [tp.b, tp.a]]) if (h.padCd <= 0 && dist2(A[0], A[1], h.x, h.y) < .42 * .42) {
        this.events.push({ e: 'teleport', id: h.id, x: h.x, y: h.y, x1: B[0], y1: B[1] }); h.x = B[0]; h.y = B[1]; h.padCd = 2.5; h.revealT = Math.max(h.revealT, .6); }
    }

    // ráfaga en curso
    if (h.burst) {
      if (h.burst.t <= 0) { this._shoot(h, h.burst.dx, h.burst.dy, {}); h.burst.n--; h.burst.t = d.attack.gap; this.events.push({ e: 'bullet', id: h.id,x:h.x,y:h.y,dx:h.burst.dx,dy:h.burst.dy }); }
      h.burst.t--; if (h.burst.n <= 0) h.burst = null;
    }
    // ataque
    if (c.fire && h.atkT <= 0 && !h.dash) {
      if (d.ammoMode === 'ammo' && h.ammo >= 1) { h.ammo -= 1; h.atkT = d.atkCd; this._attack(h, c.ax, c.ay); }
      else if (d.ammoMode === 'heat' && h.overheatT <= 0) {
        h.heat += d.heatPerShot; h.atkT = d.atkCd; this._attack(h, c.ax, c.ay);
        if (h.heat >= 100) { h.heat = 100; h.overheatT = 1.6; this.events.push({ e: 'overheat', id: h.id }); }
      }
    }
    if (c.sup && h.superCharge >= 1 && !h.dash) this._super(h, c.ax, c.ay);
    if (c.gad && h.gadgetCd <= 0) this._gadget(h, c.mx !== 0 || c.my !== 0 ? c.mx : c.ax, c.mx !== 0 || c.my !== 0 ? c.my : c.ay);
    h.passCd = Math.max(0, h.passCd - DT);
    if (c.pas && h.gems > 0 && h.passCd <= 0) {
      let [dx, dy, l] = norm(c.ax, c.ay); if (l === 0) { dx = h.fx; dy = h.fy; l = CFG.passRange; }
      const d = Math.min(Math.max(l, 1.5), CFG.passRange);
      let tx = h.x + dx * d, ty = h.y + dy * d;
      for (let k = 0; k < 8 && !this.walkable(tx, ty); k++) { tx -= dx * 0.5; ty -= dy * 0.5; }
      this.lobs.push({ id: this.nextId++, owner: h.id, team: h.team, kind: 'gems', n: h.gems, sx: h.x, sy: h.y, tx, ty, t: 0, T: 0.55 });
      this.events.push({ e: 'pass', id: h.id, n: h.gems });
      h.gems = 0; h.passCd = CFG.passCd;
    }
    // entregar en el extractor de tu base
    const ex = this.extractors[h.team];
    if (ex && h.gems > 0 && dist2(ex.x, ex.y, h.x, h.y) < CFG.depositR * CFG.depositR) {
      this.banked[h.team] += h.gems; h.delivered += h.gems;
      this.events.push({ e: 'deposit', id: h.id, n: h.gems, team: h.team, x: ex.x, y: ex.y });
      h.gems = 0;
    }

    // recoger cristales
    for (let k = this.gems.length - 1; k >= 0; k--) {
      const g = this.gems[k];
      if (g.t < (g.d || 0.3)) continue;
      if (dist2(g.x, g.y, h.x, h.y) < 0.65 * 0.65) {
        if (g.cube) { this.gems.splice(k, 1); h.cubes = Math.min(CFG.cubeMax, (h.cubes || 0) + 1); this._recalc(h); h.hp = Math.min(h.maxHp, h.hp + h.maxHp * .3); this.events.push({ e: 'cube', id: h.id, x: g.x, y: g.y, n: h.cubes }); continue; }
        this.gems.splice(k, 1); const v = g.v || 1; h.gems += v; h.gemsCollected += v; h.gemCounter++;
        this.events.push({ e: 'gem', id: h.id, x: g.x, y: g.y, gold: v > 1 });
        if (HEROES[h.hero].faction === 'azk' && h.gemCounter % 3 === 0) this._mutate(h);
      }
    }
  }

  _stepProjectiles() {
    const list = this.projectiles;
    for (let k = list.length - 1; k >= 0; k--) {
      const p = list[k]; const owner = this.heroes[p.owner];
      const stepLen = p.speed * DT; const n = Math.ceil(stepLen / 0.2); const sl = stepLen / n;
      let dead = false;
      for (let s = 0; s < n && !dead; s++) {
        const ox = p.x, oy = p.y;
        p.x += p.dx * sl; p.y += p.dy * sl; p.traveled += sl;
        const t = this.tileAt(p.x, p.y);
        if (p.wallbreak && (t === T.WALL || t === T.CRATE)) {
          const tx = Math.floor(p.x), ty = Math.floor(p.y), i = ty * this.W + tx;
          if (this._damageTile(i, 99999) === T.CRATE && owner && this.mode !== 'super') this._offerPick(owner);
        } else if (this.blocksShot(t)) {
          const tx = Math.floor(p.x), ty = Math.floor(p.y);
          if (tx >= 0 && ty >= 0 && tx < this.W && ty < this.H) {
            const i = ty * this.W + tx;
            const broke = this._damageTile(i, p.dmg);
            if (broke === T.CRATE && owner && this.mode !== 'super') this._offerPick(owner);
          }
          if (p.bounce > 0 && t === T.METAL) {
            p.bounce--;
            const fromX = this.blocksShot(this.tileAt(p.x, oy)), fromY = this.blocksShot(this.tileAt(ox, p.y));
            if (fromX && !fromY) p.dx = -p.dx; else if (fromY && !fromX) p.dy = -p.dy; else { p.dx = -p.dx; p.dy = -p.dy; }
            p.x = ox; p.y = oy;
            this.events.push({ e: 'bounce', x: p.x, y: p.y });
          } else { dead = true; this.events.push({ e: 'impact', x: p.x, y: p.y, kind: p.kind,owner:p.owner }); }
          break;
        }
        // héroes
        if (p.heal) for (const o of this.heroes) {
          if (!o.alive || o.team !== p.team || o.id === p.owner || p.healed.includes(o.id)) continue;
          if (dist2(o.x, o.y, p.x, p.y) < (p.r + CFG.heroR + 0.1) ** 2) { p.healed.push(o.id); this._healHero(o,p.heal,owner,true); }
        }
        for (const o of this.heroes) {
          if (!o.alive || o.team === p.team) continue;
          if (p.pierce && p.pierce.includes(o.id)) continue;
          if (dist2(o.x, o.y, p.x, p.y) < (p.r + CFG.heroR) ** 2) {
            this._hitHero(o, p.dmg, owner, p.kind === 'turret' ? 'turret' : p.sup ? 'super' : 'basic');
            if (owner) this._onHitFx(p, o, owner);
            if (p.pierce) p.pierce.push(o.id); else { dead = true; break; }
          }
        }
        if (dead) break;
        for (const tu of this.turrets) {
          if (tu.team === p.team) continue;
          if (dist2(tu.x, tu.y, p.x, p.y) < (p.r + 0.35) ** 2) { tu.hp -= p.dmg; this.events.push({ e: 'impact', x: p.x, y: p.y, kind: p.kind,owner:p.owner }); dead = true; break; }
        }
        if (p.traveled >= p.range) { dead = true; this.events.push({ e: 'fizzle', x: p.x, y: p.y, kind: p.kind }); }
      }
      if (dead && p.blast && owner) { this._explode(p.x, p.y, p.blast, p.dmg * .55, owner, 0, 'basic'); this.events.push({ e: 'explosion', x: p.x, y: p.y, r: p.blast, kind: 'bomb', owner: p.owner }); } // cohete: explota al chocar
      if (dead) list.splice(k, 1);
    }
  }

  // efectos al impactar: quemadura, rayo en cadena, gancho
  _onHitFx(p, o, owner) {
    if (p.slow && o.alive) o.slowT = Math.max(o.slowT, p.slow);
    if (p.burn && o.alive) { if (!(o.burnT > 0)) this.events.push({ e: 'burn', id: o.id, x: o.x, y: o.y }); o.burnT = p.burn.t; o.burnDps = p.burn.dps * owner.mod.dmg; o.burnSrc = owner.id; }
    if (p.chain && !this._chaining) {
      this._chaining = true; let from = o; const hit = [o.id];
      for (let k = 0; k < p.chain.n; k++) {
        let nb = null, nd = p.chain.r * p.chain.r;
        for (const q of this.heroes) if (q.alive && q.team !== owner.team && !hit.includes(q.id)) { const d = dist2(q.x, q.y, from.x, from.y); if (d < nd) { nd = d; nb = q; } }
        if (!nb) break;
        this.events.push({ e: 'chain', x0: from.x, y0: from.y, x1: nb.x, y1: nb.y });
        this._hitHero(nb, p.dmg * p.chain.f, owner, 'chain'); hit.push(nb.id); from = nb;
      }
      this._chaining = false;
    }
    if (p.hook && o.alive) {
      const [dx, dy, l] = norm(owner.x - o.x, owner.y - o.y);
      if (l > 1.1) o.knock = { dx, dy, t: Math.min(0.6, (l - 1) / 9) };
      o.slowT = Math.max(o.slowT, 1); o.burst = null; o.dash = null;
      this.events.push({ e: 'hook', id: owner.id, tid: o.id, x0: owner.x, y0: owner.y, x1: o.x, y1: o.y });
    }
  }

  _stepLobs() {
    for (let k = this.lobs.length - 1; k >= 0; k--) {
      const l = this.lobs[k]; l.t += DT;
      if (l.t < l.T) continue;
      this.lobs.splice(k, 1);
      const owner = this.heroes[l.owner];
      if (l.kind === 'gems') {
        for (let k = 0; k < l.n; k++) {
          const a = this.rng() * 2 - 1, b = this.rng() * 2 - 1; const [nx, ny] = norm(a, b || 0.3);
          this.gems.push({ id: this.nextId++, x: l.tx, y: l.ty, vx: nx * 0.8, vy: ny * 0.8, t: 0, d: 0.05 });
        }
        this.events.push({ e: 'passland', x: l.tx, y: l.ty });
        continue;
      }
      if (l.kind === 'bomb') {
        const a = owner.def.attack;
        this._explode(l.tx, l.ty, a.radius, a.dmg * owner.mod.dmg, owner, 600, 'basic');
        this.events.push({ e: 'explosion', x: l.tx, y: l.ty, r: a.radius, kind: 'bomb', owner: l.owner });
        if (a.cloud) this.wells.push({ id: this.nextId++, owner: l.owner, team: l.team, x: l.tx, y: l.ty, t: a.cloud.t, r: a.cloud.r, dps: a.cloud.dps * owner.mod.dmg, slow: a.cloud.slow, fx: a.cloud.fx, small: 1 });
        continue;
      }
      const s = owner.def.super;
      if (l.kind === 'healzone') {
        this.wells.push({ id: this.nextId++, owner: l.owner, team: l.team, x: l.tx, y: l.ty, t: s.time, r: s.radius, heal: s.hps * owner.mod.dmg });
        this.events.push({ e: 'wellstart', x: l.tx, y: l.ty, heal: 1 });
        continue;
      }
      if (l.kind === 'zone') {
        const z = s.zone; this.wells.push({ id: this.nextId++, owner: l.owner, team: l.team, x: l.tx, y: l.ty, t: z.t, r: s.radius, dps: z.dps * owner.mod.dmg, slow: z.slow, burn: z.burn, fx: z.fx, selfHeal: z.selfHeal });
        this.events.push({ e: 'wellstart', x: l.tx, y: l.ty, fx: z.fx });
        continue;
      }
      if (l.kind === 'minefield') {
        for (const [ox, oy] of [[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) this._placeMine(owner, l.tx + ox, l.ty + oy);
        this.events.push({ e: 'passland', x: l.tx, y: l.ty });
        continue;
      }
      if (l.kind === 'grenade') {
        this._explode(l.tx, l.ty, s.radius, s.dmg * owner.mod.dmg, owner, 3000);
        this.events.push({ e: 'explosion', x: l.tx, y: l.ty, r: s.radius, kind: 'grenade', owner: l.owner });
      } else if (l.kind === 'well') {
        this.wells.push({ id: this.nextId++, owner: l.owner, team: l.team, x: l.tx, y: l.ty, t: s.time, r: s.radius });
        this.events.push({ e: 'wellstart', x: l.tx, y: l.ty });
      }
    }
  }

  _stepTurrets() {
    for (let k = this.turrets.length - 1; k >= 0; k--) {
      const tu = this.turrets[k]; tu.t -= DT; tu.cd -= DT;
      if (tu.t <= 0 || tu.hp <= 0) { this.turrets.splice(k, 1); this.events.push({ e: 'turretdown', x: tu.x, y: tu.y }); continue; }
      if (tu.cd > 0) continue;
      let best = null, bd = 6 * 6;
      for (const o of this.heroes) {
        if (!o.alive || o.team === tu.team || !o.vis[tu.team]) continue;
        const d2 = dist2(o.x, o.y, tu.x, tu.y);
        if (d2 < bd && this._clearShot(tu.x, tu.y, o.x, o.y)) { bd = d2; best = o; }
      }
      if (!best) continue;
      tu.cd = 0.5;
      const [dx, dy] = norm(best.x - tu.x, best.y - tu.y);
      tu.fx = dx; tu.fy = dy;
      const owner = this.heroes[tu.owner];
      this.projectiles.push({ id: this.nextId++, owner: tu.owner, team: tu.team, kind: 'turret', x: tu.x, y: tu.y, dx, dy, speed: 14, range: 6.5, traveled: 0, dmg: 150 * owner.mod.dmg, r: 0.1, pierce: null, bounce: 0 });
      this.events.push({ e: 'turretshot', id: tu.id });
    }
  }

  _clearShot(x0, y0, x1, y1) {
    const [dx, dy, l] = norm(x1 - x0, y1 - y0);
    for (let s = 0.3; s < l; s += 0.25) if (this.blocksShot(this.tileAt(x0 + dx * s, y0 + dy * s))) return false;
    return true;
  }

  // ¿hay línea de tiro hasta una casilla (sin contar la propia casilla objetivo)?
  _clearShotTile(x0, y0, x1, y1) {
    const [dx, dy, l] = norm(x1 - x0, y1 - y0);
    const ti = Math.floor(y1) * this.W + Math.floor(x1);
    for (let s = 0.3; s < l; s += 0.25) {
      const x = x0 + dx * s, y = y0 + dy * s;
      if (Math.floor(y) * this.W + Math.floor(x) === ti) return true;
      if (this.blocksShot(this.tileAt(x, y))) return false;
    }
    return true;
  }

  _stepWells() {
    for (let k = this.wells.length - 1; k >= 0; k--) {
      const w = this.wells[k]; w.t -= DT;
      const owner = this.heroes[w.owner]; const s = owner.def.super;
      if (w.dps) { // zonas de fuego, veneno, ácido o tormenta: daño por segundo (y freno), sin atraer
        for (const o of this.heroes) {
          if (!o.alive || dist2(o.x, o.y, w.x, w.y) > w.r * w.r) continue;
          if (o.team === w.team) { if (w.selfHeal && o.id === w.owner) o.hp = Math.min(o.maxHp, o.hp + w.selfHeal * DT); continue; }
          if (w.slow) o.slowT = Math.max(o.slowT, 0.35);
          if (w.burn) { o.burnT = Math.max(o.burnT || 0, 1); o.burnDps = 120 * owner.mod.dmg; o.burnSrc = owner.id; }
          this._hitHero(o, w.dps * DT, owner, w.small ? 'dot' : 'super');
        }
        for (const t of this.turrets) if (t.team !== w.team && dist2(t.x, t.y, w.x, w.y) < w.r * w.r) t.hp -= w.dps * DT;
        if (w.t <= 0) this.wells.splice(k, 1);
        continue;
      }
      if (w.heal) {
        for (const o of this.heroes) if (o.alive && o.team === w.team && dist2(o.x, o.y, w.x, w.y) < w.r * w.r) this._healHero(o,w.heal*DT,owner,false,false);
        if (w.t <= 0) this.wells.splice(k, 1);
        continue;
      }
      for (const o of this.heroes) {
        if (!o.alive || o.team === w.team) continue;
        const d2 = dist2(o.x, o.y, w.x, w.y);
        if (d2 > w.r * w.r) continue;
        const [dx, dy, l] = norm(w.x - o.x, w.y - o.y);
        if (l > 0.2) { o.x += dx * 2.4 * DT; this._collide(o); o.y += dy * 2.4 * DT; this._collide(o); }
        o.slowT = Math.max(o.slowT, 0.3);
        this._hitHero(o, s.dps * owner.mod.dmg * DT, owner, 'super');
      }
      if (w.t <= 0) this.wells.splice(k, 1);
    }
  }

  _stepGems() {
    this.mineT -= DT;
    if (this.mineT <= 0 && this.mode === 'extraccion') {
      this.mineT = CFG.gemEvery;
      const a = this.rng() * 2 - 1, b = this.rng() * 2 - 1; const [nx, ny] = norm(a, b || 0.5);
      this.gems.push({ id: this.nextId++, x: this.mine.x, y: this.mine.y, vx: nx * 2.2, vy: ny * 2.2, t: 0 });
      this.events.push({ e: 'mine', x: this.mine.x, y: this.mine.y });
    }
    if (this.mode === 'extraccion') {
      this.goldT -= DT;
      if (this.goldT <= 0) {
        this.goldT = CFG.goldEvery;
        const sp = this.goldSpots[this.goldN++ % this.goldSpots.length];
        this.gems.push({ id: this.nextId++, x: sp[0], y: sp[1], vx: 0, vy: 0, t: 0, v: 3 });
        this.events.push({ e: 'gold', x: sp[0], y: sp[1] });
      }
    }
    for (const g of this.gems) {
      g.t += DT;
      if (g.vx || g.vy) {
        const nx = g.x + g.vx * DT, ny = g.y + g.vy * DT;
        if (this.walkable(nx, g.y)) g.x = nx; else g.vx = -g.vx * 0.3;
        if (this.walkable(g.x, ny)) g.y = ny; else g.vy = -g.vy * 0.3;
        g.vx *= 0.9; g.vy *= 0.9;
        if (Math.abs(g.vx) + Math.abs(g.vy) < 0.05) g.vx = g.vy = 0;
      }
    }
  }

  _stepCrates() {
    for (let k = this.crateTimers.length - 1; k >= 0; k--) {
      const c = this.crateTimers[k]; c.t -= DT;
      if (c.t > 0) continue;
      const x = c.i % this.W + 0.5, y = Math.floor(c.i / this.W) + 0.5;
      if (this.heroes.some(h => h.alive && dist2(h.x, h.y, x, y) < 1)) { c.t = 1; continue; }
      this.tiles[c.i] = T.CRATE;this.tileRevision++; this.tileHp[c.i] = CFG.crateHp;
      this.crateTimers.splice(k, 1);
      this.events.push({ e: 'crate', i: c.i, x, y });
    }
  }

  _stepEvent() {
    const ev = this.event; if (!ev.type) return;
    const def = MAP_EVENTS[ev.type];
    if (ev.state === 'wait') {
      if (this.time >= CFG.eventAt - 3) { ev.state = 'warn'; this.events.push({ e: 'eventwarn', type: ev.type }); }
    } else if (ev.state === 'warn') {
      if (this.time >= CFG.eventAt) { ev.state = 'on'; ev.t = def.dur; this.events.push({ e: 'eventstart', type: ev.type }); if (ev.type === 'niebla') this.fog = true; }
    } else if (ev.state === 'on') {
      ev.t -= DT; ev.spawnT -= DT;
      if (ev.type !== 'niebla' && ev.spawnT <= 0) {
        ev.spawnT = ev.type === 'meteoros' ? 0.45 : 0.8;
        const alive = this.heroes.filter(h => h.alive);
        let x, y;
        if (ev.type === 'tormenta' && alive.length) {
          const h = alive[Math.floor(this.rng() * alive.length)];
          x = h.x + (this.rng() * 2 - 1) * 1.2; y = h.y + (this.rng() * 2 - 1) * 1.2;
        } else if (alive.length && this.rng() < 0.6) {
          const h = alive[Math.floor(this.rng() * alive.length)];
          x = h.x + (this.rng() * 2 - 1) * 3; y = h.y + (this.rng() * 2 - 1) * 3;
        } else { x = 1 + this.rng() * (this.W - 2); y = 3 + this.rng() * (this.H - 6); }
        x = Math.max(0.5, Math.min(this.W - 0.5, x)); y = Math.max(0.5, Math.min(this.H - 0.5, y));
        const r = ev.type === 'meteoros' ? 1.3 : 1.0;
        this.strikes.push({ id: this.nextId++, kind: ev.type, x, y, r, t: ev.type === 'meteoros' ? 1.3 : 1.0, T: ev.type === 'meteoros' ? 1.3 : 1.0 });
      }
      if (ev.t <= 0) { ev.state = 'done'; this.fog = false; this.events.push({ e: 'eventend', type: ev.type }); }
    }
    for (let k = this.strikes.length - 1; k >= 0; k--) {
      const s = this.strikes[k]; s.t -= DT;
      if (s.t > 0) continue;
      this.strikes.splice(k, 1);
      const dmg = s.kind === 'meteoros' ? 900 : 700;
      for (const o of this.heroes) if (o.alive && dist2(o.x, o.y, s.x, s.y) < (s.r + 0.3) ** 2) this._hitHero(o, dmg, null, 'event');
      if (s.kind === 'meteoros') {
        const tx = Math.floor(s.x), ty = Math.floor(s.y);
        for (let yy = ty - 1; yy <= ty + 1; yy++) for (let xx = tx - 1; xx <= tx + 1; xx++)
          if (xx >= 0 && yy >= 0 && xx < this.W && yy < this.H && dist2(xx + 0.5, yy + 0.5, s.x, s.y) < s.r * s.r) this._damageTile(yy * this.W + xx, 4000);
      }
      this.events.push({ e: 'strike', kind: s.kind, x: s.x, y: s.y, r: s.r });
    }
  }

  teamGems(team) { let n = 0; for (const h of this.heroes) if (h.team === team) n += h.gems; return n; }

  modeGoal() { return this.mode === 'caza' ? CFG.starsToWin : this.mode === 'zona' ? CFG.zoneToWin : this.roundMode ? this.roundTarget : CFG.gemsToWin; }
  matchLen() { return this.roundMode ? this.maxRounds*(this.roundDuration+2.5) : this.mode === 'super' ? CFG.stormEnd : CFG.matchTime; }

  _stepRules() {
    if (this.mode === 'titan') { const Ti = this.titan, n = [0, 0];
      for (const h of this.heroes) if (h.alive && dist2(h.x, h.y, Ti.x, Ti.y) < CFG.titanR * CFG.titanR) {n[h.team]++;h.objectiveTicks++;}
      Ti.counts=n;const d = n[0] - n[1], push = d > 0 ? 0 : d < 0 ? 1 : -1;
      if (push !== Ti.push) { Ti.push = push; this.events.push({ e: 'titan', push }); }
      if (push >= 0) { const sp = CFG.titanSpd * (1 + .18 * (Math.abs(d) - 1)); Ti.dir = push === 0 ? -1 : 1; Ti.y += Ti.dir * sp * DT;
        for (const ox of [-1, 0, 1]) { const ti = this._ti(Ti.x + ox, Ti.y + Ti.dir * .9); if (ti >= 0 && (this.tiles[ti] === T.WALL || this.tiles[ti] === T.CRATE)) this._damageTile(ti, 99999); } // aplasta muros y cajas a su paso
        if ((Ti.fireT -= DT) <= 0) { let best = null, bd = CFG.titanRange ** 2; for (const o of this.heroes) if (o.alive && o.team !== push) { const dd = dist2(o.x, o.y, Ti.x, Ti.y); if (dd < bd && this._clearShot(Ti.x,Ti.y,o.x,o.y)) { bd = dd; best = o; } }
          if (best) { Ti.fireT = CFG.titanFire; this._hitHero(best, CFG.titanDmg, null, 'titan'); this.events.push({ e: 'titanshot', x: best.x, y: best.y, push }); } } }
      const top = 2.5, bot = this.H - 2.5; this.banked[0] = Math.max(0, Math.min(100, (Ti.y0 - Ti.y) / (Ti.y0 - top) * 100)); this.banked[1] = Math.max(0, Math.min(100, (Ti.y - Ti.y0) / (bot - Ti.y0) * 100));
      if (this.banked[0] >= 100) return this._end(0); if (this.banked[1] >= 100) return this._end(1);
      if (this.time >= CFG.matchTime) return this._end(this.banked[0] > this.banked[1] + 2 ? 0 : this.banked[1] > this.banked[0] + 2 ? 1 : -1); return; }
    if (this.mode === 'super') { const S = this.storm, t = this.time;
      const f = Math.max(0, Math.min(1, (t - CFG.stormStart) / (CFG.stormEnd - CFG.stormStart))); S.r = S.r0 + (CFG.stormMinR - S.r0) * f;
      if ((S.tickT -= DT) <= 0) { S.tickT = .5; const dps = CFG.stormDps * (1 + 1.5 * f);
        for (const h of this.heroes) if (h.alive && dist2(h.x, h.y, S.x, S.y) > S.r * S.r) this._hitHero(h, dps * .5, null, 'storm'); }
      const alive = new Set(this.heroes.filter(h => h.alive).map(h => h.team));
      if (!alive.has(0) && !this.place) this.place = alive.size + 1;
      if (!alive.has(0) && !this.setup.allBots) return this._end(1);
      if (alive.size <= 1) { if (alive.has(0)) this.place = 1; return this._end(alive.has(0) ? 0 : 1); }
      return; }
    if (this.mode === 'caza') { const [b0, b1] = this.banked;
      if (b0 >= CFG.starsToWin || b1 >= CFG.starsToWin) return this._end(b0 > b1 ? 0 : 1);
      if (this.time >= CFG.matchTime) return this._end(b0 > b1 ? 0 : b1 > b0 ? 1 : -1); return; }
    if (this.mode === 'zona') { const Z = this.zone, inn = [0, 0];const change=zoneAdvance(Z,this.time);if(change)this.events.push({e:change,x:Z.next?.x??Z.x,y:Z.next?.y??Z.y});
      for (const h of this.heroes) if (h.alive && dist2(h.x, h.y, Z.x, Z.y) < Z.r * Z.r) {inn[h.team]++;h.objectiveTicks++;}
      const own = inn[0] && !inn[1] ? 0 : inn[1] && !inn[0] ? 1 : inn[0] && inn[1] ? -2 : -1;
      if (own !== Z.owner) { Z.owner = own; this.events.push({ e: 'zone', owner: own }); }
      if (own >= 0) this.banked[own] = Math.min(CFG.zoneToWin, this.banked[own] + CFG.zoneRate * DT * (1 + .08 * (inn[own] - 1)));
      const [b0, b1] = this.banked;
      if (b0 >= CFG.zoneToWin || b1 >= CFG.zoneToWin) return this._end(b0 >= CFG.zoneToWin ? 0 : 1);
      if (this.time >= CFG.matchTime) return this._end(b0 > b1 + .5 ? 0 : b1 > b0 + .5 ? 1 : -1); return; }
    if (this.roundMode) {
      if(this.roundPause>0){this.roundPause-=DT;if(this.roundPause<=0)this._newRound();return;}
      const t=this.time-this.roundStart,S=this.storm;
      const f=Math.max(0,Math.min(1,(t-(this.roundDuration-25))/20));S.r=S.r0+(1.6-S.r0)*f;
      if(f>0&&(S.tickT-=DT)<=0){S.tickT=.5;for(const h of this.heroes)if(h.alive&&dist2(h.x,h.y,S.x,S.y)>S.r*S.r)this._hitHero(h,CFG.stormDps*.5*(1+2*f),null,'storm');}
      const alive=[0,1].map(t=>this.heroes.filter(h=>h.team===t&&h.alive).length),out=t>=this.roundDuration;
      if(!alive[0]||!alive[1]||out){
        let w=alive[0]>alive[1]?0:alive[1]>alive[0]?1:-1;
        if(w<0&&out&&alive[0]>0){const hp=t=>this.heroes.filter(h=>h.team===t&&h.alive).reduce((a,h)=>a+h.hp/h.maxHp,0);const d=hp(0)-hp(1);w=d>.001?0:d<-.001?1:-1;}
        if(w>=0)this.banked[w]++;
        this.events.push({e:'round',winner:w,round:this.round,score:this.banked.slice()});
        if(this.banked.some(n=>n>=this.roundTarget)||this.round>=this.maxRounds)return this._end(this.banked[0]>this.banked[1]?0:this.banked[1]>this.banked[0]?1:-1);
        this.roundPause=2.5;
      }return;
    }
    const b0 = this.banked[0], b1 = this.banked[1];
    if (b0 >= CFG.gemsToWin || b1 >= CFG.gemsToWin) return this._end(b0 > b1 ? 0 : b1 > b0 ? 1 : -1);
    if (this.time >= CFG.matchTime) {
      if (b0 !== b1) return this._end(b0 > b1 ? 0 : 1);
      const g0 = this.teamGems(0), g1 = this.teamGems(1);
      this._end(g0 > g1 ? 0 : g1 > g0 ? 1 : -1);
    }
  }

  _newRound() {
    this.round++;this.roundStart=this.time;this.roundPause=0;
    this.projectiles=[];this.lobs=[];this.wells=[];this.mines=[];this.turrets=[];this.strikes=[];this.gems=[];
    for(const w of this.tempWalls)if(this.tiles[w.i]===T.WALL){this.tiles[w.i]=T.FLOOR;this.tileHp[w.i]=0;this.tileRevision++;this.events.push({e:'tilebreak',i:w.i,kind:T.WALL,x:w.i%this.W+.5,y:Math.floor(w.i/this.W)+.5,temp:1});}
    this.tempWalls=[];this.storm.r=this.storm.r0;this.storm.tickT=0;
    for (const h of this.heroes) { h.superCharge=0;h.gadgetCd=0;h.upgrades=[];h.mutations=[];h.pendingPick=null;h.killPick=0;h.fenixUsed=false;this._recalc(h);this._spawn(h); h.respawnT = 0; this.events.push({ e: 'respawn', id: h.id }); }
    this._updateVisibility();this.events.push({ e: 'roundstart', round: this.round });
  }

  _end(w) { this.over = true; this.winner = w; this.events.push({ e: 'end', winner: w }); }

  timeLeft() { return this.roundMode?(this.roundPause>0?0:Math.max(0,this.roundDuration-(this.time-this.roundStart))):Math.max(0, this.matchLen() - this.time); }

  // Resumen compacto del estado (para comparar partidas y, en el futuro, enviarlo por red)
  hash() {
    let s = this.tick + '|';
    for (const h of this.heroes) s += `${h.x.toFixed(3)},${h.y.toFixed(3)},${Math.round(h.hp)},${h.gems},${h.kills};`;
    s += this.gems.length + '|' + this.projectiles.length + '|' + this.banked.join(',') + '|' + this.winner;
    let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    return (x >>> 0).toString(16);
  }
}
