// Galactic Brawl — IA de los bots. Un bot solo produce órdenes, igual que un jugador humano.
// Dificultad d (0..1) según las copas. Perfil de estilo {agr, bush, greed} para el "fantasma" de un jugador.
import { makeRng, emptyCmd, DT, T } from './sim.js';
import { CFG } from './data.js';
import { healTarget, nearbyHazards, safeMotion, projectileThreats, dodgeMotion, formationMotion } from './tactics.js';

function norm(x, y) { const l = Math.sqrt(x * x + y * y); return l > 1e-6 ? [x / l, y / l, l] : [0, 0, 0]; }
function d2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- rutas A* sobre la cuadrícula ----------
export function findPath(sim, sx, sy, tx, ty, flank = 0) {
  const W = sim.W, H = sim.H;
  const s = Math.floor(sy) * W + Math.floor(sx);
  if(!Number.isFinite(s)||sx<0||sy<0||sx>=W||sy>=H)return null;
  const gx0=Math.max(0,Math.min(W-1,Math.floor(tx))),gy0=Math.max(0,Math.min(H-1,Math.floor(ty)));if(!Number.isFinite(gx0+gy0))return null;let goal=gy0*W+gx0;
  const free = i => i >= 0 && i < W * H && (sim.tiles[i] === T.FLOOR || sim.tiles[i] === T.WATER);
  if (!free(goal)) { // buscar la casilla libre más cercana al objetivo
    let best = -1, bd = 1e9;
    const gx=gx0,gy=gy0;
    for (let y = gy - 2; y <= gy + 2; y++) for (let x = gx - 2; x <= gx + 2; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x; if (!free(i)) continue;
      const dd = (x - gx) ** 2 + (y - gy) ** 2; if (dd < bd) { bd = dd; best = i; }
    }
    if (best < 0) return null; goal = best;
  }
  if (s === goal) return [goal];
  const g = new Float32Array(W * H).fill(1e9), came = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H);
  const open = []; g[s] = 0;
  const hx = goal % W, hy = Math.floor(goal / W);
  const h = i => { const dx = Math.abs(i % W - hx), dy = Math.abs(Math.floor(i / W) - hy); return .95 * (Math.max(dx, dy) + 0.414 * Math.min(dx, dy)); };
  // Small binary priority queue; duplicate entries are skipped after expansion.
  const push=(i,f)=>{let k=open.length;open.push({i,f});while(k){const p=(k-1)>>1;if(open[p].f<=f)break;open[k]=open[p];k=p;}open[k]={i,f};};
  const pop=()=>{const r=open[0],v=open.pop();if(open.length){let k=0;while(k*2+1<open.length){let j=k*2+1;if(j+1<open.length&&open[j+1].f<open[j].f)j++;if(open[j].f>=v.f)break;open[k]=open[j];k=j;}open[k]=v;}return r.i;};
  push(s,h(s));
  let guard = 0;
  while (open.length && guard++ < 3000) {
    const cur=pop();if(closed[cur])continue;
    if (cur === goal) break;
    closed[cur] = 1;
    const cx = cur % W, cy = Math.floor(cur / W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx; if (!free(ni) || closed[ni]) continue;
      if (dx && dy && (!free(cy * W + nx) || !free(ny * W + cx))) continue; // sin cortar esquinas
      const ng = g[cur] + (dx && dy ? 1.414 : 1) * (sim.tiles[ni] === T.WATER ? 2.2 : 1) + (sim.bush[ni] ? -0.05 : 0) + (flank && Math.abs(nx + .5 - W / 2) < 3.5 && Math.abs(ny + .5 - H / 2) < 11 ? flank : 0);
      if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; push(ni,ng+h(ni)); }
    }
  }
  if (came[goal] < 0) return null;
  const path = []; let c = goal; while (c !== s && c >= 0) { path.push(c); c = came[c]; }
  return path.reverse();
}

function walkLine(sim, x0, y0, x1, y1) {
  const [dx, dy, l] = norm(x1 - x0, y1 - y0);
  const r = CFG.heroR;
  for (let s = 0; s < l; s += 0.2) {
    const x = x0 + dx * s, y = y0 + dy * s;
    if (!sim.walkable(x - r, y - r) || !sim.walkable(x + r, y - r) || !sim.walkable(x - r, y + r) || !sim.walkable(x + r, y + r)) return false;
  }
  return sim._fits(x1,y1);
}

// niveles de bot (nombre visible y dificultad d)
export const BC = (globalThis.BOTCFG || { cover: 1, regroup: 1, hesit: 1, focus: 1 }); // interruptores para entrenar
export const BOT_LEVELS = [{ id: 'novato', name: 'Novato', d: .25 }, { id: 'normal', name: 'Normal', d: .5 }, { id: 'experto', name: 'Experto', d: .75 }, { id: 'elite', name: 'Élite', d: .95 }];

export class Bot {
  constructor(id, diff, seed, profile) {
    this.id = id; this.d = Math.max(0.1, Math.min(1, diff));
    this.rng = makeRng(seed);
    this.p = profile || { agr: 0.5, bush: 0.3, greed: 0.5 };
    this.memory = {}; // id -> {x,y,t}
    this.path = null; this.pathGoal = null; this.pathT = 0;
    this.mode = 'hold'; this.target = null; this.goal = null;
    this.thinkT = Math.floor(this.rng() * 6);
    this.react = 0; this.seenTarget = -1;
    this.strafe = this.rng() < 0.5 ? 1 : -1; this.strafeT = 0;
    this.lastPos = null; this.stuckT = 0; this.jiggle = null;
    this.pickDelay = 0.6 + this.rng() * 1.2;
    this.flanker = this.rng(); // se decide con el héroe en think(): asesinos y algunos más rodean por los flancos
    this.cover = null; this.coverT = 0; this.hideUntil = 0; // cobertura: esconderse tras un muro para recargar o curarse
    this.dodgeT=0;this.dodge=null;this.pathRevision=-1;this.hesit = 0; this.lastHp = 1; this.tired = 0;    // pausas humanas y memoria de daño recibido
  }
  // casilla cercana donde un muro me tapa del enemigo y desde la que puedo volver a asomarme
  _findCover(sim, me, tgt) {
    let best = null, bs = 1e9; const R = 4;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = Math.floor(me.x) + dx + .5, y = Math.floor(me.y) + dy + .5;
      if (x < 1 || y < 1 || x > sim.W - 1 || y > sim.H - 1 || !sim.walkable(x, y)) continue;
      const dm = Math.hypot(x - me.x, y - me.y); if (dm > R) continue;
      if (sim._clearShot(tgt.x, tgt.y, x, y)) continue; // el enemigo me vería
      const dt = Math.hypot(x - tgt.x, y - tgt.y); if (dt < 2.2) continue;
      // prefiero cerca de mí, no más lejos de mi zona y pegado a un muro (para asomarme)
      let wall = 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!sim.walkable(x + ox, y + oy)) wall = 1;
      const sc = dm * 1.2 - wall * 1.5 + (sim.bush[Math.floor(y) * sim.W + Math.floor(x)] ? -.5 : 0) + Math.max(0, 5 - dt) * .4;
      if (sc < bs && walkLine(sim, me.x, me.y, x, y)) { bs = sc; best = { x, y }; }
    }
    return best;
  }

  think(sim) {
    const me = sim.heroes[this.id]; const c = emptyCmd();
    if (!me.alive || sim.over) { this.path = null; this.pathRevision=-1;this.dodge=null;this.dodgeT=0;this.hazards=[];this.hazardT=0;this.short=null;this.scT=0;this.memory={}; this.goal=null;this.target=null;this.cover=null;this.hideUntil=0;this.jiggle=null;this.stuckT=0;this.lastPos=null;this.thinkT=0;this.seenTarget=-1;return c; }
    const d = this.d, def = me.def, time = sim.time;
    const range = def.attack.range * me.mod.range;
    const home = me.team === 0 ? 1 : -1; // dirección hacia mi base (y)

    // elección de mejora
    if (me.pendingPick) {
      this.pickDelay -= DT;
      if (this.pickDelay <= 0) {
        const pref = { vega: ['dano', 'alcance', 'recarga', 'rebote'], bastion: ['vida', 'robo', 'vel', 'dano'], zyrr: ['dano', 'super', 'alcance', 'recarga'], muralla: ['vida', 'dano', 'robo', 'vel'], sombra: ['vel', 'dano', 'robo', 'recarga'], medica: ['super', 'recarga', 'vida', 'alcance'], cerrojo: ['dano', 'super', 'alcance', 'recarga'], riel: ['dano', 'alcance', 'recarga', 'super'], cuchilla: ['vel', 'dano', 'rebote', 'robo'], chispa: ['super', 'recarga', 'vida', 'alcance'] , iman: ['super', 'dano', 'vida', 'recarga'], coloso: ['vida', 'robo', 'vel', 'dano'], colmena: ['super', 'recarga', 'vida', 'alcance'], aguijon: ['dano', 'alcance', 'recarga', 'super'], garra: ['vel', 'dano', 'robo', 'recarga'] }[me.hero] || ['dano', 'vida', 'recarga', 'vel'];
        let best = 0, bs = 99;
        me.pendingPick.opts.forEach((k, i) => { const s = pref.indexOf(k); const v = ['fenix', 'cadena', 'frenesi', 'titanico'].includes(k) ? -1 : s < 0 ? 10 : s; if (v < bs) { bs = v; best = i; } });
        c.pick = best; this.pickDelay = 0.6 + this.rng() * 1.2;
    this.flanker = this.rng(); // se decide con el héroe en think(): asesinos y algunos más rodean por los flancos
      }
    }

    // percepción
    const enemies = [];
    for (const o of sim.heroes) {
      if (o.team === me.team) continue;
      if (o.alive && o.vis[me.team]) { this.memory[o.id] = { x: o.x, y: o.y, t: time, gems:o.gems }; enemies.push(o); }
      else if (!o.alive) delete this.memory[o.id];
    }
    let near = null, nd = 1e9;
    for (const o of enemies) { const dd = d2(o.x, o.y, me.x, me.y); if (dd < nd) { nd = dd; near = o; } }
    nd = Math.sqrt(nd);
    const allies = sim.heroes.filter(o => o.team === me.team && o.alive);
    const carrier = allies.reduce((a, b) => (b.gems > (a ? a.gems : -1) ? b : a), null);
    const iAmCarrier = carrier && carrier.id === me.id && me.gems > 0;
    const hpF = me.hp / me.maxHp;

    // ---------- decidir objetivo (cada 6 ticks) ----------
    if (--this.thinkT <= 0) {
      this.thinkT = 6;
      const retreatAt = lerp(0.45, 0.25, this.p.agr);
      let mode = 'hold', goal = null;
      const ex = sim.extractors[me.team];
      const exD = ex ? Math.sqrt(d2(ex.x, ex.y, me.x, me.y)) : 99;
      const deliverAt = lerp(2, 5, this.p.greed) - (sim.timeLeft() < 25 ? 2 : 0);
      if (hpF < retreatAt && near && nd < range + 3 && !(me.gems > 0 && exD < 6)) mode = 'retreat';
      else if (ex && me.gems > 0 && (me.gems >= deliverAt || exD < 7 || (near && hpF < 0.6) || sim.banked[me.team] + me.gems >= CFG.gemsToWin)) { mode = 'deliver'; goal = { x: ex.x, y: ex.y + (me.team === 0 ? -0.9 : 0.9) }; }
      else {
        // cristal suelto más interesante
        let gem = null, gd = 1e9;
        for (const g of sim.gems) {
          const dd = Math.sqrt(d2(g.x, g.y, me.x, me.y));
          let enemyCloser = false;
          for (const o of enemies) if (Math.sqrt(d2(o.x, o.y, g.x, g.y)) < dd * 0.6) enemyCloser = true;
          const score = dd + (enemyCloser ? 5 : 0) - this.p.greed * 2 - ((g.v || 1) > 1 ? 6 : 0);
          if (score < gd) { gd = score; gem = g; }
        }
        // caja cercana
        let crate = null, cd = 1e9;
        for (const i of sim.crateSpots) if (sim.tiles[i] === T.CRATE) {
          const x = i % sim.W + 0.5, y = Math.floor(i / sim.W) + 0.5; const dd = Math.sqrt(d2(x, y, me.x, me.y));
          if (dd < cd) { cd = dd; crate = { x, y }; }
        }
        const Z = sim.zone, zd = Z ? Math.hypot(Z.x - me.x, Z.y - me.y) : 0;
        const ST = sim.storm, sd = ST ? Math.hypot(ST.x - me.x, ST.y - me.y) : 0, cubeG = ST ? sim.gems.find(g => g.cube && Math.hypot(g.x - me.x, g.y - me.y) < 9) : null;
        if (ST && sd > ST.r - 1.5) { mode = 'storm'; goal = { x: ST.x + (me.x - ST.x) * .3, y: ST.y + (me.y - ST.y) * .3 }; }
        else if (cubeG && !(near && nd < range)) { mode = 'gem'; goal = { x: cubeG.x, y: cubeG.y }; }
        else if (sim.mode==='super' && crate && cd < 10 && !(near && nd < range + 1)) { mode = 'crate'; goal = crate; }
        else if (Z && Z.next && Z.next.at-time<3 && !(near&&nd<range*.7)) {mode='zone';goal={x:Z.next.x+[-.8,0,.8][me.slot%3],y:Z.next.y};}
        else if (sim.mode==='extraccion' && !iAmCarrier && carrier && carrier.gems>=3 && d>.45 && (carrier.hp/carrier.maxHp<.65||carrier.gems>=5) && ex && Math.hypot(carrier.x-me.x,carrier.y-me.y)<8 && !(near&&nd<range*.65)) {mode='escort';goal={x:carrier.x+[-1.2,0,1.2][me.slot%3],y:carrier.y-home*1.1};}
        else if (sim.titan && Math.hypot(sim.titan.x - me.x, sim.titan.y - me.y) > CFG.titanR * .75 && !(near&&nd<range*.5&&hpF<.6)) { mode = 'titan'; const Ti = sim.titan, back = me.team === 0 ? 1 : -1; goal = { x: Ti.x + [-1.6, 0, 1.6][me.slot % 3], y: Ti.y + back * 1.2 }; }
        else if (Z && zd > Z.r * .75 && !(near&&nd<range*.5&&hpF<.6)) { mode = 'zone'; const off = [-1, 0, 1][me.slot % 3] * .9; goal = { x: Z.x + off, y: Z.y + home * .4 * (me.slot % 2) }; }
        else if (near && nd < range + (ST ? (range > 5 ? .3 : 1.5) : 2.5) && !(Z && zd > Z.r + 3 && nd > range)) mode = 'fight';
        else if (gem && gd < 10) { mode = 'gem'; goal = { x: gem.x, y: gem.y }; }
        else if (crate && cd < 6 && me.upgrades.length < 4 && !near) { mode = 'crate'; goal = crate; }
        else if (near && !(ST && nd > range + 3)) mode = 'fight';
        else {
          // perseguir al portador enemigo si lo recuerdo
          let hunt = null;
          for (const o of sim.heroes) if (o.team !== me.team && this.memory[o.id]?.gems >= 2 && this.memory[o.id] && time - this.memory[o.id].t < 4) hunt = this.memory[o.id];
          const escort = allies.find(a => a.id !== me.id && a.gems >= 4);
          if (hunt) { mode = 'hunt'; goal = hunt; }
          else if (escort) { mode = 'escort'; goal = { x: escort.x, y: escort.y }; }
          else {
            mode = 'hold';
            const ahead = sim.mode==='extraccion'&&sim.banked[me.team] >= CFG.gemsToWin - 3;
            const off = [-3.5, 0, 3.5][me.slot % 3];
            let gx = sim.mine.x + off, gy = sim.mine.y + home * (ahead ? 7 : 2.5 + (me.slot % 3 === 1 ? 0 : 1.5));
            if (sim.mode==='super') { // Supervivencia: quedarse en su zona (su ángulo) y solo ir cerrando hacia el centro cuando aprieta la tormenta
              const S = sim.storm, sp = this.home0 || (this.home0 = { x: me.x, y: me.y }), ang = Math.atan2(sp.y - S.y, sp.x - S.x), rr = Math.min(Math.hypot(sp.x - S.x, sp.y - S.y) * .8, S.r - 2.5);
              gx = S.x + Math.cos(ang) * Math.max(1.5, rr); gy = S.y + Math.sin(ang) * Math.max(1.5, rr); }
            if (!sim.roundMode && this.p.bush > 0.5) { // prefiere esconderse en la hierba
              let bb = null, bdd = 1e9;
              for (let i = 0; i < sim.bush.length; i++) if (sim.bush[i]) {
                const x = i % sim.W + 0.5, y = Math.floor(i / sim.W) + 0.5; const dd = d2(x, y, gx, gy);
                if (dd < bdd && dd < 16) { bdd = dd; bb = { x, y }; }
              }
              if (bb) { gx = bb.x; gy = bb.y; }
            }
            goal = { x: gx, y: gy };
          }
        }
      }
      if (mode === 'retreat') {
        const sx = me.team === 0 ? sim.H - 1.5 : 1.5, MC = sim.W / 2;
        let gx = MC + (me.x < MC ? -4 : 4), gy = sx - home * 2;
        if (near) gx = Math.max(1.5, Math.min(sim.W - 1.5, me.x + (me.x - near.x) * 1.5));
        goal = { x: gx, y: gy };
        if (sim.storm) { const S = sim.storm; let tx = me.x + (near ? (me.x - near.x) : 0) * 1.5, ty = me.y + (near ? (me.y - near.y) : 0) * 1.5; const dd = Math.hypot(tx - S.x, ty - S.y), lim = Math.max(1, S.r - 2); if (dd > lim) { tx = S.x + (tx - S.x) * lim / dd; ty = S.y + (ty - S.y) * lim / dd; } goal = { x: tx, y: ty }; }
      }
      // objetivo con lógica de jugador: el débil, el que lleva cristales o al que ya atacan mis compañeros
      let tsel = near;
      if (BC.focus && d > .35 && enemies.length > 1) { let bsc = 1e9;
        for (const o of enemies) { const od = Math.hypot(o.x - me.x, o.y - me.y); if (od > range + 2.5) continue;
          let sc = od - (1 - o.hp / o.maxHp) * 4 * d - Math.min(o.gems, 6) * .5 * d;
          if(def.attack.kind!=='lob'&&!sim._clearShot(me.x,me.y,o.x,o.y))sc+=2.1*d;
          if(this.target?.id===o.id)sc-=.65;
          for (const a of allies) if (a.id !== me.id && a.lastHitOn === o.id && time-a.lastAtk<2) sc -= 1.2 * d;
          if (sc < bsc) { bsc = sc; tsel = o; } } }
      // en inferioridad clara, reagruparse con el equipo en vez de pelear solo
      if (BC.regroup && d > .4 && mode === 'fight' && !iAmCarrier) { let foes = 0, mates = 0;
        for (const o of enemies) if (Math.hypot(o.x - me.x, o.y - me.y) < 7) foes++;
        for (const a of allies) if (a.id !== me.id && Math.hypot(a.x - me.x, a.y - me.y) < 6) mates++;
        if (foes >= 2 && mates === 0 && hpF < .55 && allies.length>1) { mode = 'regroup'; const mate = allies.filter(a => a.id !== me.id).sort((a, b) => d2(a.x, a.y, me.x, me.y) - d2(b.x, b.y, me.x, me.y))[0]; goal = mate ? { x: mate.x, y: mate.y + home * 1.2 } : { x: sim.W / 2, y: me.y + home * 4 }; } }
      if(d>.48&&def.role==='Apoyo'&&mode==='hold'&&allies.length>1){
        const patient=healTarget(me,allies.filter(a=>a.id!==me.id),range+3,.72);
        if(patient){mode='support';goal={x:patient.x,y:patient.y+home*.9};}
      }
      this.mode = mode; this.goal = goal;
      this.target = tsel;
    }

    // ---------- pasar cristales a un compañero ----------
    if (sim.mode==='extraccion' && sim.extractors[me.team] && me.gems >= 2 && me.passCd <= 0 && hpF < 0.4 && near && nd < 5 && this.rng() < lerp(0.02, 0.2, d)) {
      const ex = sim.extractors[me.team]; let best = null, bd = 1e9;
      for (const a of allies) { if (a.id === me.id) continue; const da = Math.sqrt(d2(a.x, a.y, me.x, me.y)); if (da > CFG.passRange-.2||a.hp/a.maxHp<.45) continue; const de = d2(a.x, a.y, ex.x, ex.y); if (de < d2(me.x,me.y,ex.x,ex.y)-1 && de < bd) { bd = de; best = a; } }
      if (best) { c.pas = 1; c.ax = best.x - me.x; c.ay = best.y - me.y; return c; }
    }
    // ---------- moverse ----------
    let mvx = 0, mvy = 0;
    const tgt = this.target && this.target.alive && this.target.vis[me.team] ? this.target : near;
    // ---------- cubrirse: sin munición, arma recalentada o herido → detrás de un muro hasta recargar ----------
    const hurtNow = this.lastHp - hpF > .001; this.lastHp = hpF;
    if (BC.cover && tgt && this.mode === 'fight' && d > .3 && def.role !== 'Tanque' && !(def.role === 'Asesino' && hpF > .5)) {
      const empty = def.ammoMode === 'ammo' ? me.ammo < 1 : me.heat > 85;
      const tR = tgt.def.attack.range * tgt.mod.range, threat = Math.hypot(tgt.x - me.x, tgt.y - me.y) < tR + .8;
      const finish = tgt.hp / tgt.maxHp < .3 && hpF > .3; // a punto de caer: no me escondo, remato
      if (!finish && threat && ((empty && BC.cover !== 2) || (hpF < .45 && hurtNow)) && time > this.hideUntil + .5) { this.hideUntil = time + lerp(.6, 1.1, d) + (hpF < .4 ? 1.2 : 0); this.coverT = 0; }
      if (time < this.hideUntil) {
        if ((this.coverT -= DT) <= 0) { this.cover = this._findCover(sim, me, tgt); this.coverT = .4; }
        const ok = def.ammoMode === 'ammo' ? me.ammo >= 2 : me.heat < 45;
        if ((ok && hpF > .4) || finish) this.hideUntil = 0; // recargado: volver a asomarse
        else if (this.cover) { const w = this._follow(sim, me, this.cover.x, this.cover.y); mvx = w[0]; mvy = w[1]; if (d2(this.cover.x, this.cover.y, me.x, me.y) < .15) { mvx = 0; mvy = 0; } this.mode = 'cover'; }
      }
    }
    if (this.mode === 'cover' && time >= this.hideUntil) this.mode = 'fight';
    // pausas humanas cortas (los novatos dudan más)
    if (this.hesit > 0) { this.hesit -= DT; }
    else if (BC.hesit && this.rng() < lerp(.012, .002, d) && this.mode !== 'retreat') this.hesit = lerp(.45, .15, d);
    if (this.mode === 'cover') { if(this.cover){const w=this._follow(sim,me,this.cover.x,this.cover.y);mvx=w[0];mvy=w[1];if(d2(me.x,me.y,this.cover.x,this.cover.y)<.15)mvx=mvy=0;} }
    else if (this.mode === 'fight' && tgt) {
      const td = Math.sqrt(d2(tgt.x, tgt.y, me.x, me.y));
      const pref = def.role === 'Tanque' ? range * 0.5 : def.role === 'Asesino' ? 1.4 : range * lerp(0.85, 0.6, this.p.agr);
      const [dx, dy] = norm(tgt.x - me.x, tgt.y - me.y);
      const clear = def.attack.kind === 'lob' || sim._clearShot(me.x, me.y, tgt.x, tgt.y);
      const tR = tgt.def.attack.range * (tgt.mod ? tgt.mod.range : 1), kite = def.role !== 'Tanque' && def.role !== 'Asesino' && range > tR + 1.2 && td < tR + 1.6;
      if (kite) { mvx = -dx; mvy = -dy; const S = sim.storm; if (S && Math.hypot(me.x - dx - S.x, me.y - dy - S.y) > S.r - 1.5) { mvx = -dy; mvy = dx; } } // Supervivencia: los de lejos se alejan de los de cerca
      else if (td > pref + 0.5 || !clear) { const w = this._follow(sim, me, tgt.x, tgt.y); mvx = w[0]; mvy = w[1]; }
      else if (td < pref - 0.7) { mvx = -dx; mvy = -dy; }
      // esquivar de lado
      this.strafeT -= DT; if (this.strafeT <= 0) { this.strafe = -this.strafe; this.strafeT = 0.4 + this.rng() * 0.9; }
      const amp = lerp(0.3, 1, d);
      mvx += -dy * this.strafe * amp; mvy += dx * this.strafe * amp;
    } else if (this.goal) {
      const w = this._follow(sim, me, this.goal.x, this.goal.y); mvx = w[0]; mvy = w[1];
      if (this.mode === 'hold' && d2(this.goal.x, this.goal.y, me.x, me.y) < 1.2) { mvx = 0; mvy = 0; }
    }
    if (this.hesit > 0 && this.mode !== 'cover') { mvx *= .15; mvy *= .15; }
    // esquivar proyectiles
    if (d<.48&&this.rng() < lerp(0.05, 0.35, d)) {
      for (const p of sim.projectiles) {
        if (p.team === me.team) continue;
        const rx = me.x - p.x, ry = me.y - p.y; const along = rx * p.dx + ry * p.dy;
        if (along < 0 || along > 4) continue;
        const side = rx * -p.dy + ry * p.dx;
        if (Math.abs(side) < 0.8) { const sgn = side >= 0 ? 1 : -1; mvx += -p.dy * sgn * 1.5; mvy += p.dx * sgn * 1.5; break; }
      }
    }
    // atascado
    if (this.lastPos) {
      const moved = Math.sqrt(d2(this.lastPos[0], this.lastPos[1], me.x, me.y));
      if ((mvx || mvy) && moved < 0.01) this.stuckT += DT; else this.stuckT = Math.max(0, this.stuckT - DT);
    }
    this.lastPos = [me.x, me.y];
    if (this.stuckT > 0.5) { this.jiggle = { x: this.rng() * 2 - 1, y: this.rng() * 2 - 1, t: 0.5 }; this.stuckT = 0; this.path = null; this.pathGoal=null; }
    if (this.jiggle) { mvx = this.jiggle.x; mvy = this.jiggle.y; this.jiggle.t -= DT; if (this.jiggle.t <= 0) this.jiggle = null; }
    const [nmx, nmy, ml] = norm(mvx, mvy);
    if (ml > 0) { const amp=this.hesit>0&&this.mode!=='cover'?.24:1;c.mx=nmx*amp;c.my=nmy*amp; }
    if(d>.44&&allies.length>1&&this.mode!=='retreat'&&this.mode!=='deliver')
      [c.mx,c.my]=formationMotion(sim,me,c.mx,c.my,allies,this.mode);
    // Reaction cadence and imperfect prediction: experts dodge more consistently than beginners.
    if(d>=.48){
      this.dodgeT-=DT;
      if(this.dodgeT<=0){
        this.dodgeT=lerp(.24,.09,d);this.dodge=null;
        if(this.rng()<lerp(.48,.92,d)){
          const hazards=projectileThreats(sim,me,lerp(.44,.67,d));
          const move=dodgeMotion(sim,me,c.mx,c.my,hazards,d);
          if(Math.hypot(move[0]-c.mx,move[1]-c.my)>.1)this.dodge=move;
        }
      }
      if(this.dodge&&sim._fits(me.x+this.dodge[0]*.2,me.y+this.dodge[1]*.2))[c.mx,c.my]=this.dodge;
    }
    // Respond to telegraphed environmental and ability areas; never read hidden enemy positions.
    if(d>.34){if((this.hazardT=(this.hazardT||0)-DT)<=0){this.hazardT=.16;this.hazards=nearbyHazards(sim,me);}
      [c.mx,c.my]=safeMotion(sim,me,c.mx,c.my,this.hazards||[],d);}
    const wounded=healTarget(me,allies,def.super.range,.68);
    if(def.super.kind==='healzone' && me.superCharge>=1 && wounded && (d>.35||this.rng()<.15)){
      c.sup=1;c.ax=wounded.x-me.x;c.ay=wounded.y-me.y;if(Math.hypot(c.ax,c.ay)<.01){c.ax=me.fx||(!me.fy?1:0);c.ay=me.fy;}return c;
    }
    if(def.gadget.kind==='medkit'&&me.gadgetCd<=0&&healTarget(me,allies,def.gadget.r||2.5,.55)){c.gad=1;return c;}
    if(def.attack.heal && me.atkT<=0 && (def.ammoMode==='ammo'?me.ammo>=1:me.overheatT<=0&&me.heat<80)){
      const patient=healTarget(me,allies.filter(x=>x.id!==me.id),range,.66);
      if(patient&&sim._clearShot(me.x,me.y,patient.x,patient.y)){c.fire=1;c.ax=patient.x-me.x;c.ay=patient.y-me.y;return c;}
    }

    // ---------- disparar ----------
    if (tgt) {
      if (this.seenTarget !== tgt.id) { this.seenTarget = tgt.id; this.react = Math.round(lerp(16, 3, d)); }
      if (this.react > 0) this.react--;
    } else this.seenTarget = -1;
    const crateFirst = sim.storm && this.mode === 'crate' && tgt && Math.hypot(tgt.x - me.x, tgt.y - me.y) > range + 1;
    if (tgt && this.react <= 0 && !crateFirst) {
      const td = Math.sqrt(d2(tgt.x, tgt.y, me.x, me.y));
      const spd = Math.max(1,def.attack.speed||td/Math.max(.15,def.attack.flight||.5));
      const lead = lerp(0.2, 1, d) * (def.attack.kind==='lob'?def.attack.flight:td / spd);
      let ax = tgt.x + tgt.vx * lead - me.x, ay = tgt.y + tgt.vy * lead - me.y;
      const err = lerp(0.35, 0.05, d) * (this.rng() * 2 - 1);
      const [ux, uy] = norm(ax, ay); ax += -uy * err * td; ay += ux * err * td;
      let clear = def.attack.kind === 'lob' || sim._clearShot(me.x, me.y, tgt.x, tgt.y);
      if(clear&&def.attack.kind!=='lob'&&!sim._clearShot(me.x,me.y,me.x+ax,me.y+ay)){ax=tgt.x-me.x;ay=tgt.y-me.y;}
      const ready = def.ammoMode === 'ammo' ? me.ammo >= (this.mode === 'fight' && d > 0.6 && td > range * 0.9 ? 2 : 1) : (me.heat < 80 || d < 0.5);
      if (td <= range * 0.98 && clear && ready && me.atkT <= 0 && this.rng() < lerp(0.25, 0.9, d)) { c.fire = 1; c.ax = ax; c.ay = ay; }
      // súper
      if (me.superCharge >= 1 && this.rng() < lerp(0.05, 0.4, d)) {
        const s = def.super;
        if ((s.kind === 'grenade' || s.kind === 'barrage') && td < s.range) { c.sup = 1; c.ax = tgt.x + tgt.vx * 0.5 - me.x; c.ay = tgt.y + tgt.vy * 0.5 - me.y; c.fire = 0; }
        else if (s.kind === 'dash' && td < s.range - 0.5 && clear) { c.sup = 1; c.ax = tgt.x - me.x; c.ay = tgt.y - me.y; c.fire = 0; }
        else if (s.kind === 'zone' && td < s.range) { c.sup = 1; c.ax = tgt.x + tgt.vx * .5 - me.x; c.ay = tgt.y + tgt.vy * .5 - me.y; c.fire = 0; }
        else if (s.kind === 'hook' && td < s.range - 0.5 && td > 2 && clear) { c.sup = 1; c.ax = tgt.x + tgt.vx * td / 20 - me.x; c.ay = tgt.y + tgt.vy * td / 20 - me.y; c.fire = 0; }
        else if (s.kind === 'well' && td < s.range) { c.sup = 1; c.ax = tgt.x - me.x; c.ay = tgt.y - me.y; c.fire = 0; }
        else if (s.kind === 'railburst' && td < s.range && (clear||d>.6)) { c.sup = 1; c.ax = tgt.x + tgt.vx * td / 34 - me.x; c.ay = tgt.y + tgt.vy * td / 34 - me.y; c.fire = 0; }
        else if (s.kind === 'minefield' && td < s.range) { c.sup = 1; c.ax = tgt.x + tgt.vx * .6 - me.x; c.ay = tgt.y + tgt.vy * .6 - me.y; c.fire = 0; }
        else if (s.kind === 'wall' && td < 6 && hpF < 0.85) { c.sup = 1; c.ax = tgt.x - me.x; c.ay = tgt.y - me.y; c.fire = 0; }
        else if (s.kind === 'healzone') { let hurt = null; for (const a of allies) if (a.hp / a.maxHp < 0.65 && Math.hypot(a.x - me.x, a.y - me.y) < s.range) hurt = a; if (hurt) { c.sup = 1; c.ax = hurt.x - me.x; c.ay = hurt.y - me.y; c.fire = 0; } }
      }
      // gadget
      if (me.gadgetCd <= 0 && this.rng() < lerp(0.02, 0.15, d)) {
        const g = def.gadget.kind;
        if (g === 'turret' && td < 7) c.gad = 1;
        else if (g === 'shield' && hpF < 0.75 && td < 5) c.gad = 1;
        else if (g === 'blink' && (this.mode === 'retreat' || (this.mode === 'cover' && hpF < .4))) c.gad = 1;
        else if (g === 'stealth' && (td < 7 || this.mode === 'retreat')) c.gad = 1;
        else if (g === 'medkit' && (hpF < 0.5 || allies.some(a => a.hp / a.maxHp < 0.6 && Math.hypot(a.x - me.x, a.y - me.y) < 3))) c.gad = 1;
        else if (g === 'drone' && td < 8) c.gad = 1;
        else if (g === 'mine' && td < 4) c.gad = 1;
      }
    } else if (!tgt || crateFirst) {
      // sin enemigos: disparar a una caja o muro que estorbe
      if (this.mode === 'crate' && this.goal) {
        const td = Math.sqrt(d2(this.goal.x, this.goal.y, me.x, me.y));
        if (td < range * 0.9 && sim._clearShotTile(me.x, me.y, this.goal.x, this.goal.y) && (def.ammoMode === 'ammo' ? me.ammo >= 1 : me.heat < 60)) {
          c.fire = 1; c.ax = this.goal.x - me.x; c.ay = this.goal.y - me.y;
        }
      }
      if (me.superCharge >= 1 && def.super.kind === 'dash' && this.mode === 'retreat') { c.sup = 1; c.ax = c.mx; c.ay = c.my; }
    }
    return c;
  }

  _follow(sim, me, gx, gy) {
    // atajos del mapa: plataforma de salto o teletransporte si me acercan mucho a donde voy
    if ((sim.pads && sim.pads.length) || (sim.tps && sim.tps.length)) {
      if ((this.scT = (this.scT || 0) - DT) <= 0) { this.scT = .5; this.short = null; const dg = Math.hypot(gx - me.x, gy - me.y);
        if (dg > 6 && !me.jump) { let best = 3;
          for (const P of sim.pads) { const dp = Math.hypot(P.x - me.x, P.y - me.y); if (dp > 5) continue; const gain = dg - (dp + Math.hypot(gx - P.x - P.dx * P.l, gy - P.y - P.dy * P.l)); if (gain > best) { best = gain; this.short = { x: P.x, y: P.y }; } }
          for (const t of sim.tps) for (const [A, B] of [[t.a, t.b], [t.b, t.a]]) { const dp = Math.hypot(A[0] - me.x, A[1] - me.y); if (dp > 6) continue; const gain = dg - (dp + Math.hypot(gx - B[0], gy - B[1])); if (gain > best) { best = gain; this.short = { x: A[0], y: A[1] }; } } } }
      if (this.short && !me.jump && (me.padCd || 0) <= 0) { const sh = this.short; this.short = null; const r = this._follow2(sim, me, sh.x, sh.y); this.short = sh; if (Math.hypot(sh.x - me.x, sh.y - me.y) < .3) this.short = null; return r; }
    }
    return this._follow2(sim, me, gx, gy);
  }
  _follow2(sim, me, gx, gy) {
    if (walkLine(sim, me.x, me.y, gx, gy)) { this.path = null;this.pathGoal=null; const [x, y] = norm(gx - me.x, gy - me.y); return [x, y]; }
    const gk = Math.floor(gy) * sim.W + Math.floor(gx);
    this.pathT -= DT;
    if (this.pathGoal !== gk || this.pathT <= 0 || this.pathRevision!==sim.tileRevision) {
      { const fl = (me.def.role === 'Asesino' ? this.flanker < .8 : this.flanker < .35) && Math.hypot(gx - me.x, gy - me.y) > 7 ? 0.9 : 0; this.path = findPath(sim, me.x, me.y, gx, gy, fl); } this.pathGoal = gk; this.pathRevision=sim.tileRevision; this.pathT = this.path?.length? .85:.28;
    }
    if (!this.path || !this.path.length) { const [x, y] = norm(gx - me.x, gy - me.y); if(sim._fits(me.x+x*.28,me.y+y*.28))return [x,y]; return [0,0]; }
    // saltar nodos visibles
    let target = this.path[0];
    for (let k = this.path.length - 1; k >= 0; k--) {
      const i = this.path[k]; const x = i % sim.W + 0.5, y = Math.floor(i / sim.W) + 0.5;
      if (walkLine(sim, me.x, me.y, x, y)) { target = i; this.path = this.path.slice(k); break; }
    }
    const tx = target % sim.W + 0.5, ty = Math.floor(target / sim.W) + 0.5;
    if (d2(tx, ty, me.x, me.y) < 0.1 && this.path.length > 1) this.path.shift();
    const [x, y] = norm(tx - me.x, ty - me.y); return [x, y];
  }
}
