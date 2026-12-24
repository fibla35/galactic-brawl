// Galactic Brawl — progreso fuera de la partida: monedas, racha, misiones diarias, primera victoria del día,
// temporadas, héroe de la semana y rival Némesis. Todo se guarda en el mismo `save` del juego.
import { HEROES, HERO_KEYS, RANKS, MODES } from './data.js';

const DAY = 86400000;
export const dayKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const weekKey = (t = Date.now()) => Math.floor((t / DAY + 3) / 7); // semanas que empiezan en lunes
export const seasonKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
export function seasonDaysLeft(t = Date.now()) { const d = new Date(t); const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); return Math.max(1, Math.ceil((end - t) / DAY)); }

// precio en monedas para desbloquear antes un color de armadura (según su nivel de maestría)
export const SKIN_PRICE = [0, 150, 300, 500, 800];
export const STREAK_MAX = 5;
export const streakMult = s => 1 + Math.min(s, STREAK_MAX) * 0.1;

const MISSION_POOL = [
  { id: 'win2', txt: 'Gana 2 partidas', stat: 'win', goal: 2, reward: 60 },
  { id: 'win1', txt: 'Gana 1 partida', stat: 'win', goal: 1, reward: 35 },
  { id: 'play3', txt: 'Juega 3 partidas', stat: 'play', goal: 3, reward: 40 },
  { id: 'kill8', txt: 'Elimina a 8 enemigos', stat: 'kills', goal: 8, reward: 50 },
  { id: 'kill15', txt: 'Elimina a 15 enemigos', stat: 'kills', goal: 15, reward: 80 },
  { id: 'del12', txt: 'Entrega 12 cristales', stat: 'delivered', goal: 12, reward: 55 },
  { id: 'gem20', txt: 'Recoge 20 cristales', stat: 'gems', goal: 20, reward: 45 },
  { id: 'sup6', txt: 'Usa la súper 6 veces', stat: 'supers', goal: 6, reward: 45 },
  { id: 'res2', txt: 'Juega 2 partidas con la Resistencia', stat: 'f_res', goal: 2, reward: 40 },
  { id: 'volt2', txt: 'Juega 2 partidas con el Voltempire', stat: 'f_volt', goal: 2, reward: 40 },
  { id: 'azk2', txt: 'Juega 2 partidas con los Azorks', stat: 'f_azk', goal: 2, reward: 40 },
  { id: 'upg6', txt: 'Consigue 6 mejoras en partida', stat: 'upgrades', goal: 6, reward: 50 },
  { id: 'jump5', txt: 'Usa 5 plataformas de salto o teletransportes', stat: 'jumps', goal: 5, reward: 40 },
];
const NEMESIS_NAMES = ['Krax el Implacable', 'Vex Sombranegra', 'Lady Voltia', 'Zorg el Devorador', 'Nyx Cuchilla Rota', 'Doctor Ferrum', 'Reina Ámbar', 'Coronel Óxido'];
const NEMESIS_TAUNTS = ['¿Otra vez tú? Esta vez no tendré piedad.', 'He estudiado cada uno de tus movimientos.', 'Tu estilo ya no tiene secretos para mí.', 'Vengo a por tus copas.', 'Esta arena es mía.'];

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function ensureMeta(save, now = Date.now()) {
  save.coins = save.coins || 0; save.streak = save.streak || 0; save.bestStreak = save.bestStreak || 0;
  save.killers = save.killers || {}; save.skinsBought = save.skinsBought || {};
  const msgs = [];
  // misiones diarias: 3 distintas cada día
  const dk = dayKey(now);
  if (!save.daily || !save.daily.day || save.daily.day < dk) {
    const r = rng(parseInt(dk.replace(/-/g, ''), 10)); const pool = MISSION_POOL.slice(); const ms = [];
    while (ms.length < 3) { const m = pool.splice(Math.floor(r() * pool.length), 1)[0]; if (ms.some(x => x.stat === m.stat)) continue; ms.push({ ...m, prog: 0, done: false }); }
    save.daily = { day: dk, missions: ms, firstWin: false };
  }
  // temporada mensual: recompensa por la liga y reinicio suave de copas
  const sk = seasonKey(now);
  if (save.season && save.season < sk) {
    const r = rankIndex(save.trophies), reward = [50, 80, 120, 170, 230, 300, 380, 470, 580, 700, 900][r] || 50;
    const before = save.trophies; if (save.trophies > 500) save.trophies = Math.round(500 + (save.trophies - 500) / 2);
    save.coins += reward; msgs.push(`Fin de temporada: liga ${RANKS[r].name} · +${reward} monedas` + (before !== save.trophies ? ` · copas ${before} → ${save.trophies}` : ''));
  }
  if(!save.season||save.season<sk)save.season=sk;
  // semana: héroe de la semana y rival Némesis
  const wk = weekKey(now);
  if (!save.weekly || !Number.isFinite(save.weekly.week) || save.weekly.week < wk) save.weekly = { week: wk, play: 0, wins: 0, modes: [], claimed: false };
  if (!save.nemesis || !Number.isFinite(save.nemesis.week) || save.nemesis.week < wk) {
    const r = rng(wk * 7919);
    let hero = null, best = 0; for (const [k, n] of Object.entries(save.killers)) if (n > best && HEROES[k]) { best = n; hero = k; }
    if (!hero) hero = HERO_KEYS[Math.floor(r() * HERO_KEYS.length)];
    save.nemesis = { week: wk, hero, name: NEMESIS_NAMES[Math.floor(r() * NEMESIS_NAMES.length)], taunt: NEMESIS_TAUNTS[Math.floor(r() * NEMESIS_TAUNTS.length)], beaten: false, tries: 0 };
    save.killers = {}; // cada semana empieza de cero
  }
  return msgs;
}
export function rankIndex(t) { let i = 0; RANKS.forEach((r, k) => { if (t >= r.min) i = k; }); return i; }
export const heroOfWeek = (now = Date.now()) => HERO_KEYS[(weekKey(now) * 5 + 3) % HERO_KEYS.length];

// recompensas al acabar una partida. st = { res, kills, delivered, gems, supers, upgrades, jumps, hero, killers:{hero:n}, nemesis }
export function applyMatch(save, st, now = Date.now()) {
  ensureMeta(save, now);
  const lines = []; const win = st.res === 'win';
  let base = win ? 20 : st.res === 'draw' ? 12 : 8; lines.push([win ? 'Victoria' : st.res === 'draw' ? 'Empate' : 'Partida jugada', base]);
  const perf = st.kills * 2 + st.delivered; if (perf) { lines.push(['Bajas y entregas', perf]); base += perf; }
  if (st.hero === heroOfWeek(now)) { const b = Math.round(base * .5); lines.push(['⭐ Héroe de la semana', b]); base += b; }
  if (win) { save.streak++; save.bestStreak = Math.max(save.bestStreak, save.streak); } else if (st.res === 'lose') save.streak = 0;
  if (win && save.streak >= 2) { const b = Math.round(base * (streakMult(save.streak) - 1)); lines.push([`🔥 Racha ×${streakMult(save.streak).toFixed(1)}`, b]); base += b; }
  let chest = 0;
  if (win && !save.daily.firstWin) { save.daily.firstWin = true; chest = 100; lines.push(['Cofre de la primera victoria del día', chest]); }
  let nem = 0;
  if (st.nemesis) { save.nemesis.tries++; if (win && !save.nemesis.beaten) { save.nemesis.beaten = true; nem = 150; lines.push([`⚔️ Has vencido a ${save.nemesis.name}`, nem]); } }
  // misiones
  const done = [];
  const val = { win: win ? 1 : 0, play: 1, kills: st.kills, delivered: st.delivered, gems: st.gems, supers: st.supers, upgrades: st.upgrades, jumps: st.jumps, ['f_' + HEROES[st.hero].faction]: 1 };
  for (const m of save.daily.missions) { if (m.done) continue; m.prog = Math.min(m.goal, m.prog + (val[m.stat] || 0)); if (m.prog >= m.goal) { m.done = true; done.push(m); lines.push([`📋 ${m.txt}`, m.reward]); } }
  for (const [k, n] of Object.entries(st.killers || {})) save.killers[k] = (save.killers[k] || 0) + n;
  // Contrato semanal: objetivos acumulables, sin recompensas aleatorias ni presión diaria.
  const W = save.weekly;
  let weekly = 0;
  if (MODES[st.mode] && !W.claimed) {
    W.play = Math.min(8, W.play + 1);
    if (win) W.wins = Math.min(3, W.wins + 1);
    if (!W.modes.includes(st.mode)) W.modes.push(st.mode);
    if (W.play >= 8 && W.wins >= 3 && W.modes.length >= 3) {
      W.claimed = true; weekly = 300; lines.push(['Contrato semanal completado', weekly]);
    }
  }
  const total = base + chest + nem + weekly + done.reduce((a, m) => a + m.reward, 0);
  save.coins += total;
  return { lines, total, streak: save.streak, missionsDone: done };
}
