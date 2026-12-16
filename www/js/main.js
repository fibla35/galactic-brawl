// Galactic Brawl — aplicación: menús, controles, bucle de partida, guardado, repeticiones.
import { Sim, emptyCmd, DT, T } from './sim.js';
import { Bot, BOT_LEVELS } from './ai.js';
import { ensureMeta, applyMatch, heroOfWeek, seasonDaysLeft, rankIndex, SKIN_PRICE, streakMult } from './meta.js';
import { Renderer, HeroPreview, warmGLB, heroModelName, warmFx } from './render.js';
import { THEMES, THEME_KEYS, preloadTextures } from './themes.js';
preloadTextures();
import { HEROES, HERO_KEYS, FACTIONS, UPGRADES, MUTATIONS, MAP_EVENTS, MAP_EVENT_KEYS, TEAM_BONUS, CFG, RANKS, MASTERY, BOT_NAMES, ARMOR_COLORS, ARMOR_SKIP, MAPS, MAP_KEYS, COMBOS, MODES, FFA_MAPS, SKINS3D, skin3d } from './data.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- guardado en el móvil ----------
const SAVE_KEY = 'gb_save_v1';
let save = { trophies: 0, hero: 'vega', heroTro: {}, mastery: {}, wins: 0, played: 0, style: null, opts: {}, armor: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s) save = Object.assign(save, s); } catch (e) { }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }
const rankOf = t => { let r = RANKS[0]; for (const x of RANKS) if (t >= x.min) r = x; return r; };
const masteryOf = pts => { let i = 0; MASTERY.forEach((m, k) => { if (pts >= m.pts) i = k; }); const next = MASTERY[i + 1]; return { name: MASTERY[i].name, lvl: i, f: next ? (pts - MASTERY[i].pts) / (next.pts - MASTERY[i].pts) : 1, next }; };
let metaMsgs = ensureMeta(save); if (save.tutDone === undefined && save.trophies > 0) save.tutDone = 1; persist(); // monedas, misiones, temporada y Némesis
function feedMenu(t) { const d = $('toast'); d.textContent = t; d.classList.add('on'); clearTimeout(feedMenu.t); feedMenu.t = setTimeout(() => d.classList.remove('on'), 6000); }
function heroMastery(k) { const m = save.mastery[k] || { kills: 0, gems: 0, wins: 0 }; return m.kills * 10 + m.gems * 3 + m.wins * 25; }

// ---------- música de batalla (DnB del Estudio de sonido) ----------
const TRACKS = [
  { id: 'liquid', name: 'Liquid' }, { id: 'energia', name: 'Energía' }, { id: 'jungla', name: 'Jungla' },
  { id: 'epica', name: 'Épica' }, { id: 'epica2', name: 'Épica 2' }, { id: 'arcade', name: 'Arcade' },
];
let bgm = null, bgmFade = null, lastTrack = '';
const volMusic = () => (save.opts.vMusic ?? 60) / 100, volSfx = () => (save.opts.vSfx ?? 80) / 100;
function playMusic(preview) {
  stopMusic(true);
  let id = save.opts.track || 'rand';
  if (id === 'rand') { const pool = TRACKS.filter(t => t.id !== lastTrack); id = pool[(Math.random() * pool.length) | 0].id; }
  lastTrack = id;
  try {
    bgm = new Audio('music/musica_dnb_' + id + '.mp3'); bgm.loop = !preview; bgm.volume = volMusic() * 0.85;
    bgm.play().catch(() => { });
    if (preview) { stopMenuMusic(); bgmFade = setTimeout(() => { stopMusic(); setTimeout(() => { if ($('menu').classList.contains('on')) playMenuMusic(); }, 900); }, 7000); }
  } catch (e) { bgm = null; }
  return TRACKS.find(t => t.id === id);
}
function stopMusic(now) {
  clearTimeout(bgmFade); const a = bgm; bgm = null; if (!a) return;
  if (now) { a.pause(); return; }
  let v = a.volume; const iv = setInterval(() => { v -= 0.05; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 50);
}

// ---------- efectos de sonido (MP3 del chat de sonidos) ----------
const SFX_NAMES = ['quemadura', 'gancho', 'rayo_cadena', 'dron', 'salto', 'teletransporte', 'boton', 'caja_rompe', 'cristal', 'cristal_oro', 'cuenta', 'cuenta_final', 'curacion', 'derrota', 'eliminado', 'entrega', 'evento', 'explosion_electrica', 'explosion_grande', 'explosion_pequena', 'gadget', 'impacto_acido', 'impacto_energia', 'impacto_metal', 'mejora', 'mina', 'muro_rompe', 'pasar', 'reaparece', 'super', 'super_lista', 'victoria'];
const SFX = {}, sfxLast = {}; let sfxLoading = false;
function loadSfx() {
  if (sfxLoading || !AC) return; sfxLoading = true;
  const SHOT_ALIAS = {}; // héroes del 5 dic: sonido prestado hasta tener el suyo
  const SFX_NEW = ['escudo_activa', 'escudo_golpe', 'escudo_fin', 'camuflaje', 'camuflaje_fin', 'curacion_zona', 'kill', 'golpe_recibido', 'muerte', 'caida', 'carga_rail', 'embestida', 'blink', 'zona_activa', 'torreta_coloca'];
  const names = SFX_NEW.concat(SFX_NAMES).concat(HERO_KEYS.filter(k => !SHOT_ALIAS[k]).map(k => 'disparo_' + k));
  for (const n of names) fetch('sfx/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(buf => { SFX[n] = buf; }).catch(() => { });
}
// vol: 0..1 · pos: [x,y] para bajar el volumen con la distancia a tu héroe · gap: segundos mínimos entre repeticiones
function sfx(name, vol = 1, pos = null, gap = 0.05) {
  const a = AC, buf = SFX[name]; if (!a || !buf) return false;
  const now = a.currentTime; if (sfxLast[name] && now - sfxLast[name] < gap) return true; sfxLast[name] = now;
  if (pos && game && game.sim) { const me = game.sim.heroes[game.focus]; if (me) { const d = Math.hypot(pos[0] - me.x, pos[1] - me.y); vol *= Math.max(0, 1 - d / 13); } }
  vol *= volSfx(); if (vol <= 0.01) return true;
  const s = a.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.96 + Math.random() * 0.08; const g = a.createGain(); g.gain.value = vol; s.connect(g).connect(a.destination); s.start();
  return true;
}
// música del menú
let menuBgm = null;
function playMenuMusic() { if (save.opts.oMenuMus === 'off') return; // melodía nueva, ligera (la anterior resultaba molesta); se puede apagar en Ajustes
  if (menuBgm || bgm) return; try { menuBgm = new Audio('music/gb_musica_menu.mp3'); menuBgm.loop = true; menuBgm.volume = volMusic() * 0.7; menuBgm.play().catch(() => { menuBgm = null; }); } catch (e) { menuBgm = null; }
}
function stopMenuMusic() { if (menuBgm) { const a = menuBgm; menuBgm = null; let v = a.volume; const iv = setInterval(() => { v -= 0.06; if (v <= 0) { clearInterval(iv); a.pause(); } else a.volume = v; }, 40); } }

// ---------- sonido por código ----------
let AC = null;
function audio() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } if (AC && AC.state === 'suspended') AC.resume(); loadSfx(); return AC; }
function tone(f, d, type = 'square', vol = 0.06, slide = 0) {
  const a = AC; if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), a.currentTime + d);
  vol *= volSfx(); if (vol <= 0.0001) return;
  g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d);
}
function noise(d, vol = 0.1, lp = 1200) {
  const a = AC; if (!a) return; const n = a.sampleRate * d, b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  vol *= volSfx(); if (vol <= 0.0001) return;
  const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = a.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination); s.start();
}

// ---------- menú ----------
function drawMenu() {
  { const m = ensureMeta(save); if (m.length) { metaMsgs.push(...m); persist(); } }
  $('pTro').innerHTML = '<img class="ico" src="icons/c_trofeo.webp" alt="">' + save.trophies;
  $('pCoin').innerHTML = '<img class="ico" src="icons/c_monedas.webp" alt="">' + save.coins;
  $('pStreak').style.display = save.streak >= 2 ? '' : 'none'; $('pStreak').textContent = `🔥 Racha ${save.streak} · ×${streakMult(save.streak).toFixed(1)}`;
  document.querySelector('.armrow').classList.toggle('fire', save.streak >= 3);
  { const left = save.daily.missions.filter(m => !m.done).length; $('bMis').innerHTML = `<img class="ico" src="icons/c_misiones.webp" alt=""> Misiones <b>${3 - left}/3</b>` + (save.daily.firstWin ? '' : ' · 🎁'); }
  $('bNem').innerHTML = save.nemesis.beaten ? `⚔️ Némesis vencido` : `⚔️ Reto Némesis`; $('bNem').classList.toggle('done', save.nemesis.beaten);
  $('pSeason').textContent = `Temporada · ${seasonDaysLeft()} días`;
  const r = rankOf(save.trophies); $('pRank').innerHTML = `<img class="ico" src="${r.img}" alt="">${esc(r.name)}`; $('pRank').style.color = r.color;
  setTimeout(() => warmGLB([heroModelName(save.hero, (save.armor || {})[save.hero])]), 800); // tu héroe ya listo para la próxima partida
  if (!window.__fxWarm) { window.__fxWarm = 1; setTimeout(() => warmFx(renderer.gl), 1500); } // efectos ya en la GPU antes de jugar
  $('heroes').innerHTML = HERO_KEYS.map(k => { const h = HEROES[k], f = FACTIONS[h.faction];
    return `<button class="hc${save.hero === k ? ' sel' : ''}" data-h="${k}" style="--fc:${f.color}"><img src="icons/hero_${k}.webp" alt=""><div class="nm">${esc(h.name)}</div><div class="fa">${esc(h.role)}</div>${k === heroOfWeek() ? '<span class="wk" title="Héroe de la semana: +50 % de monedas">⭐</span>' : ''}</button>`; }).join('');
  { const k = save.hero, h = HEROES[k], f = FACTIONS[h.faction], m = masteryOf(heroMastery(k));
    $('hinfo').style.setProperty('--fc', f.color);
    const dmgOf = x => x.attack.dmg * (x.attack.n || 1), mx = f2 => Math.max(...HERO_KEYS.map(q => f2(HEROES[q])));
    const bar = (lbl, v, M, txt) => `<div class="sbar"><span>${lbl}</span><i><b style="width:${Math.round(v / M * 100)}%"></b></i><em>${txt}</em></div>`;
    $('hinfo').innerHTML = `<div class="fa">${esc(f.name)} · ${esc(h.role)} · ${esc(f.mech)}</div><div class="nm">${esc(h.name)}</div>
      <div class="hcols"><div>
        <div class="ds">${esc(h.desc)}</div>
        <div class="ab"><b>Súper:</b> ${esc(h.super.name)} · <b>Gadget:</b> ${esc(h.gadget.name)}</div>
        <div class="st"><span>🏆 ${save.heroTro[k] || 0}</span><span>Maestría: <b>${esc(m.name)}</b>${m.next ? ` · ${heroMastery(k)}/${m.next.pts}` : ''}</span></div>
        ${HAS_EMO(k) ? `<div class="emoRow">Emotes: ${[0, 1, 2, 3].map(i => `<img src="${emoSrc(k, i)}" class="${emoOpen(k, i) ? '' : 'lk'}" alt="" title="${emoOpen(k, i) ? 'Desbloqueado' : 'Se desbloquea con ' + EMO_PTS[i] + ' puntos de maestría'}">`).join('')}</div>` : ''}
      </div><div class="bars">
        ${bar('Vida', h.hp, mx(x => x.hp), h.hp)}
        ${bar('Daño', dmgOf(h), mx(dmgOf), dmgOf(h) + (h.attack.n > 1 ? ' (' + h.attack.n + '×' + h.attack.dmg + ')' : ''))}
        ${bar('Alcance', h.attack.range, mx(x => x.attack.range), h.attack.range)}
        ${bar('Velocidad', h.speed, mx(x => x.speed), h.speed)}
      </div></div>`; }

  requestAnimationFrame(() => { const sel = document.querySelector('.hc.sel'); if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  { const k = save.hero, lv = masteryOf(heroMastery(k)).lvl, cur = (save.armor || {})[k] || 'orig';
    preview.show(k, cur);
    $('armor').innerHTML = `<span class="note">Color<span id="armName">${esc(skin3d(k, cur) ? skin3d(k, cur).name : (ARMOR_COLORS.find(c => c.id === cur) || ARMOR_COLORS[0]).name)}</span></span>` + ARMOR_COLORS.filter(c => c.id !== ARMOR_SKIP[k]).map(c => {
      const locked = skinLocked(k, c), col = c.id === 'orig' ? FACTIONS[HEROES[k].faction].color : c.sw;
      const why = c.aura ? 'Liga Leyenda' : MASTERY[c.lvl].name + ' o ' + SKIN_PRICE[c.lvl] + ' <img class="ico" src="icons/c_monedas.webp" alt="monedas">';
      return `<button class="sw${cur === c.id ? ' on' : ''}${locked ? ' lk' : ''}${c.aura ? ' aura' : ''}" data-c="${c.id}" title="${esc(c.name)}${locked ? ' · ' + esc(why) : ''}" style="--sw:${col}"><small>${esc(c.name)}${locked ? '<br>' + esc(why) : ''}</small></button>`;
    }).join('') + ((SKINS3D[k] || []).length ? `<span class="note sk3">Skins:</span>` + SKINS3D[k].map(s => { const own = ALL() || save.skinsBought[k + ':m:' + s.id], on = cur === 'm:' + s.id;
      return `<button class="sw sk3b${on ? ' on' : ''}${own ? '' : ' lk'}" data-c="m:${s.id}" title="${esc(s.name)}" style="--sw:#ffd23a;background-image:url(icons/skin_${s.model}.webp)"><small>${esc(s.name)}<br>${own ? esc(s.tag) : s.price + ' <img class="ico" src="icons/c_monedas.webp" alt="monedas">'}</small></button>`; }).join('') : ''); }
  const st = save.style;
  if (metaMsgs.length) { feedMenu(metaMsgs.join(' · ')); metaMsgs = []; }
  $('mInfo').textContent = `Partidas: ${save.played} · Victorias: ${save.wins}` + (st ? ` · Tu estilo: ${st.agr > .6 ? 'agresivo' : st.agr < .4 ? 'prudente' : 'equilibrado'}${st.bush > .5 ? ', usas mucho la hierba' : ''}. Un rival «Fantasma» juega como tú.` : ' · Tras tu primera partida, un rival «Fantasma» aprenderá tu estilo.');
  $('bRep').style.display = lastReplay ? '' : 'none';
  $('oLay').innerHTML = '<option value="rand">Aleatorio</option>' + MAP_KEYS.map(k => `<option value="${k}">${esc(MAPS[k].name)}</option>`).join('') + '<optgroup label="Supervivencia">' + FFA_MAPS.map(k => `<option value="${k}">🌀 ${esc(MAPS[k].name)}</option>`).join('') + '</optgroup>';
  for (const id of ['oTeam', 'oEvent', 'oQ', 'oCam', 'oMap', 'oProps', 'oLay', 'oAtk', 'oBot', 'oFps', 'oShake', 'oVib', 'oMenuMus', 'oMode', 'oAll']) if (save.opts[id]) $(id).value = save.opts[id];
  layTip();
}
function skinLocked(k, c) {
  if (ALL()) return false;
  if (c.aura) return rankIndex(save.trophies) < RANKS.length - 1 && !save.skinsBought[k + ':aura']; // Aura: solo para la liga Leyenda
  return masteryOf(heroMastery(k)).lvl < c.lvl && !save.skinsBought[k + ':' + c.id];
}
function dlg(html, buttons) { const d = $('dlg'); d.innerHTML = `<div class="box">${html}<div class="btns">${buttons.map((b, i) => `<button data-i="${i}" class="${b.go ? 'go' : ''}">${b.t}</button>`).join('')}</div></div>`; d.classList.add('on');
  d.onclick = e => { const b = e.target.closest('[data-i]'); if (!b && e.target !== d) return; d.classList.remove('on'); if (b && buttons[+b.dataset.i].f) buttons[+b.dataset.i].f(); }; }
$('armor').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = save.hero;
  if (b.dataset.c.startsWith('m:')) { const s = skin3d(k, b.dataset.c); if (!s) return; audio(); const key = k + ':' + b.dataset.c;
    if (!ALL() && !save.skinsBought[key]) return dlg(`<h3>${esc(s.name)} · ${esc(HEROES[k].name)}</h3><p>Skin especial con modelo propio (${esc(s.tag)}).<br>Cuesta <b>${s.price} <img class="ico" src="icons/c_monedas.webp" alt="monedas"></b>. Tienes ${save.coins} <img class="ico" src="icons/c_monedas.webp" alt="monedas">.</p>`,
      save.coins >= s.price ? [{ t: 'Ahora no' }, { t: `Comprar · ${s.price} <img class="ico" src="icons/c_monedas.webp" alt="monedas">`, go: 1, f: () => { save.coins -= s.price; save.skinsBought[key] = 1; save.armor = save.armor || {}; save.armor[k] = b.dataset.c; persist(); drawMenu(); sfx('mejora', .7); } }] : [{ t: 'Vale' }]);
    save.armor = save.armor || {}; save.armor[k] = b.dataset.c; persist(); drawMenu(); tone(880, .08, 'triangle', .06); return; }
  const c = ARMOR_COLORS.find(x => x.id === b.dataset.c);
  if (skinLocked(k, c)) { audio();
    if (c.aura) return dlg(`<h3>✨ Aura</h3><p>La skin de los mejores: armadura negra con perfil dorado y chispas.<br>Se consigue al llegar a la liga <b>Leyenda</b> (1750 🏆).</p>`, [{ t: 'Vale' }]);
    const price = SKIN_PRICE[c.lvl];
    return dlg(`<h3>${esc(c.name)} · ${esc(HEROES[k].name)}</h3><p>Se desbloquea gratis con la maestría <b>${esc(MASTERY[c.lvl].name)}</b>, o ahora por <b>${price} <img class="ico" src="icons/c_monedas.webp" alt="monedas"></b>.<br>Tienes ${save.coins} <img class="ico" src="icons/c_monedas.webp" alt="monedas">.</p>`,
      save.coins >= price ? [{ t: 'Ahora no' }, { t: `Desbloquear · ${price} <img class="ico" src="icons/c_monedas.webp" alt="monedas">`, go: 1, f: () => { save.coins -= price; save.skinsBought[k + ':' + c.id] = 1; save.armor = save.armor || {}; save.armor[k] = c.id; persist(); drawMenu(); if (!sfx('mejora', .7)) tone(880, .1, 'triangle', .07); } }] : [{ t: 'Me faltan monedas' }]); }
  save.armor = save.armor || {}; save.armor[save.hero] = b.dataset.c; persist(); drawMenu(); audio(); tone(880, .08, 'triangle', .06); });
$('heroes').addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; save.hero = b.dataset.h; persist(); drawMenu(); audio(); tone(660, .08); });
$('bMis').addEventListener('click', () => { audio(); const D = save.daily;
  dlg(`<h3><img class="ico" src="icons/c_misiones.webp" alt=""> Misiones de hoy</h3>${D.missions.map(m => `<div class="mis${m.done ? ' ok' : ''}"><span>${m.done ? '✅' : '▫️'} ${esc(m.txt)}</span><i><b style="width:${Math.round(m.prog / m.goal * 100)}%"></b></i><em>${m.prog}/${m.goal} · ${m.reward} <img class="ico" src="icons/c_monedas.webp" alt="monedas"></em></div>`).join('')}
    <div class="mis${D.firstWin ? ' ok' : ''}"><span>${D.firstWin ? '✅' : '<img class="ico" src="icons/c_cofre.webp" alt="">'} Primera victoria del día</span><em>100 <img class="ico" src="icons/c_monedas.webp" alt="monedas"></em></div>
    <p class="note">Racha actual: ${save.streak} victorias (mejor: ${save.bestStreak}). Cada victoria seguida suma un 10 % más de monedas, hasta ×1,5.<br>⭐ Héroe de la semana: <b>${esc(HEROES[heroOfWeek()].name)}</b> · +50 % de monedas con él.<br>Temporada: quedan ${seasonDaysLeft()} días. Al acabar, premio según tu liga.</p>`, [{ t: 'Cerrar' }]); });
$('bNem').addEventListener('click', () => { audio(); const N = save.nemesis;
  dlg(`<h3>⚔️ Némesis de la semana</h3><p><b>${esc(N.name)}</b> juega con <b>${esc(HEROES[N.hero].name)}</b>${Object.keys(save.killers).length ? ' (el héroe que más te elimina)' : ''} y ha aprendido tu estilo. Es más listo que los demás bots.</p><p class="taunt">«${esc(N.taunt)}»</p><p>${N.beaten ? '✅ Ya lo has vencido esta semana. Puedes revancharte, pero el premio es solo una vez.' : 'Premio por vencerle: <b>150 <img class="ico" src="icons/c_monedas.webp" alt="monedas"></b>.'} Intentos: ${N.tries}.</p>`,
    [{ t: 'Ahora no' }, { t: '¡A por él!', go: 1, f: () => { const st = newSetup(); st.nemesis = true; st.heroes[3] = { hero: N.hero, team: 1, name: N.name }; st.ghost = !!save.style; startMatch(st, null); } }]); });
$('oTrack').innerHTML = '<option value="rand">Aleatoria</option>' + TRACKS.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
$('oTrack').value = save.opts.track || 'rand'; $('vMusic').value = save.opts.vMusic ?? 60; $('vSfx').value = save.opts.vSfx ?? 80;
$('oTrack').addEventListener('change', () => { save.opts.track = $('oTrack').value; persist(); const t = playMusic(true); $('nowPlay').textContent = t ? '♪ ' + t.name : ''; });
$('vMusic').addEventListener('input', () => { save.opts.vMusic = +$('vMusic').value; persist(); if (bgm) bgm.volume = volMusic() * 0.85; if (menuBgm) menuBgm.volume = volMusic() * 0.7; });
$('vMusic').addEventListener('change', () => { if (!bgm && !menuBgm) playMusic(true); });
$('vSfx').addEventListener('input', () => { save.opts.vSfx = +$('vSfx').value; persist(); });
$('vSfx').addEventListener('change', () => { audio(); if (!sfx('cristal', .8)) tone(880, .12, 'triangle', .08); });
const atkVis = () => $('atkHint').classList.toggle('vis', save.opts.oAtk === 'vis'); atkVis();
for (const id of ['oTeam', 'oEvent', 'oQ', 'oCam', 'oMap', 'oProps', 'oLay', 'oAtk', 'oBot', 'oFps', 'oShake', 'oVib', 'oMenuMus', 'oMode', 'oAll']) $(id).addEventListener('change', () => { if (id === 'oAll') { save.opts.oAll = $(id).value; persist(); drawMenu(); return; } if (id === 'oMode') { save.opts.oMode = $(id).value; persist(); $('layTip').textContent = MODES[$(id).value].desc; return; } if (id === 'oFps' || id === 'oShake' || id === 'oVib' || id === 'oMenuMus') { save.opts[id] = $(id).value; persist(); renderer.noShake = save.opts.oShake === 'off'; if (id === 'oMenuMus') { if ($(id).value === 'off') stopMenuMusic(); else if (!game) playMenuMusic(); } return; } if (id === 'oQ') delete save.opts.autoQ; if (id === 'oAtk' || id === 'oBot') { save.opts[id] = $(id).value; persist(); atkVis(); return; } if (id === 'oLay') layTip(); save.opts[id] = $(id).value; persist(); if (id === 'oQ') location.reload(); if (id === 'oCam') renderer.camMode = $(id).value; if (id === 'oMap') renderer.theme = $(id).value; if (id === 'oProps') renderer.props = $(id).value === 'obj'; });

const preview = new HeroPreview($('prev'));
const MENU_BG = ['cueva', 'ciudad', 'jungla', 'volcan', 'desierto', 'hielo', 'bosque', 'neon']; let menuBgI = Math.floor(Math.random() * MENU_BG.length);
function menuBg() { const n = MENU_BG[menuBgI++ % MENU_BG.length]; $('menu').style.backgroundImage = `linear-gradient(#0b0820a0,#0b0820d0),url(img/fondo_${n}.jpg)`; }
function show(id) { preview.on = id === 'menu'; if (id === 'menu') { playMenuMusic(); menuBg(); } else stopMenuMusic(); for (const s of ['menu', 'hud', 'result', 'replay']) $(s).classList.toggle('on', s === id); $('touch').classList.toggle('on', id === 'hud'); $('rot').classList.toggle('want', id === 'hud' || id === 'menu'); }

// ---------- partida ----------
const qOpt = save.opts.oQ || 'auto';
const renderer = new Renderer($('c'), qOpt === 'auto' ? (save.opts.autoQ || 'media') : qOpt); renderer.noShake = save.opts.oShake === 'off';
// gráficos automáticos: mide los FPS reales en partida y, si el móvil va justo, baja la calidad para la próxima vez
const fpsMeter = { n: 0, t: 0 };
function autoQuality(dt) { if ((save.opts.oQ || 'auto') !== 'auto' || !game || game.replay) return; fpsMeter.n++; fpsMeter.t += dt;
  if (fpsMeter.t < 12) return; const fps = fpsMeter.n / fpsMeter.t, cap = +(save.opts.oFps || 60); fpsMeter.n = 0; fpsMeter.t = 0; const cur = save.opts.autoQ || 'media';
  if (fps < cap * .7 && cur !== 'baja') { save.opts.autoQ = cur === 'alta' ? 'media' : 'baja'; persist(); }
  else if (fps > cap * .95 && cur === 'media' && !save.opts.autoQup) { save.opts.autoQ = 'alta'; save.opts.autoQup = 1; persist(); } }
const vib = ms => { if (save.opts.oVib !== 'off' && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
function resize() { renderer.resize(innerWidth, innerHeight); }
addEventListener('resize', resize); resize();
if (!save.opts.camV2) { save.opts.camV2 = 1; save.opts.oCam = 'alta'; $('oCam').value = 'alta'; persist(); } // nueva vista por defecto, alta y lejana como Brawl Stars
renderer.camMode = save.opts.oCam || 'alta'; renderer.theme = 'base'; renderer.props = save.opts.oProps === 'obj'; if (!save.opts.oCam) $('oCam').value = 'alta';

let game = null, lastReplay = null;

function bonusFor(keys) {
  const f = keys.map(k => HEROES[k].faction);
  if (f[0] === f[1] && f[1] === f[2]) return 'pura';
  if (new Set(f).size === 3) return 'alianza';
  return null;
}

function layTip() { const k = $('oLay').value; $('layTip').textContent = MAPS[k] ? MAPS[k].tip : 'Un mapa distinto cada partida.'; }
function newSetup() {
  const seed = (Math.random() * 2 ** 31) | 0; const rnd = () => Math.random();
  const me = save.hero; let allies;
  const mode = $('oTeam').value;
  const others = HERO_KEYS.filter(k => k !== me);
  if (mode === 'pura') allies = [me, me];
  else if (mode === 'alianza') allies = others.slice();
  else allies = [others[(rnd() * others.length) | 0], others[(rnd() * others.length) | 0]];
  const enemies = [0, 1, 2].map(() => HERO_KEYS[(rnd() * HERO_KEYS.length) | 0]);
  const names = BOT_NAMES.slice().sort(() => rnd() - .5);
  const ghost = !!save.style;
  const gmode = MODES[$('oMode').value] ? $('oMode').value : 'extraccion';
  const ffa = [0, 1, 2, 3, 4].map(() => HERO_KEYS[(rnd() * HERO_KEYS.length) | 0]);
  const heroes = gmode === 'super' ? [{ hero: me, team: 0, name: 'Tú' }, ...ffa.map((k, i) => ({ hero: k, team: i + 1, name: i === 0 && ghost ? 'Fantasma' : names[i] }))] : gmode === 'duelo' ? [{ hero: me, team: 0, name: 'Tú' }, { hero: enemies[0], team: 1, name: ghost ? 'Fantasma' : names[2] }] : [
    { hero: me, team: 0, name: 'Tú' }, { hero: allies[0], team: 0, name: names[0] }, { hero: allies[1], team: 0, name: names[1] },
    { hero: enemies[0], team: 1, name: ghost ? 'Fantasma' : names[2] }, { hero: enemies[1], team: 1, name: names[3] }, { hero: enemies[2], team: 1, name: names[4] },
  ];
  const ev = $('oEvent').value === 'rand' ? MAP_EVENT_KEYS[(rnd() * 3) | 0] : $('oEvent').value;
  const lay = $('oLay').value, layFfa = !!(MAPS[lay] && MAPS[lay].ffa);
  const map = gmode === 'super' ? (layFfa ? lay : FFA_MAPS[(rnd() * FFA_MAPS.length) | 0]) : lay === 'rand' || layFfa ? MAP_KEYS[(rnd() * MAP_KEYS.length) | 0] : lay;
  return { seed, map, heroes, mode: gmode, event: gmode === 'duelo' || gmode === 'super' ? null : ev, bonus: gmode === 'duelo' || gmode === 'super' ? [null, null] : [bonusFor([me, ...allies]), bonusFor(enemies)], ghost, armor: (save.armor || {})[me] || 'orig' };
}

function startMatch(setup, replay) {
  audio();
  renderer.dispose();
  renderer.colors = { 0: setup.armor || 'orig' };
  const sim = new Sim(setup);
  if (replay && replay.seek) for (let t = 0; t < replay.seek && replay.cmds[t]; t++) sim.step(replay.cmds[t]); // mejor jugada: avanza sin dibujar
  { const o = setup.theme || save.opts.oMap || 'auto'; renderer.theme = THEMES[o] ? o : o === 'rand' ? THEME_KEYS[(setup.seed >>> 3) % THEME_KEYS.length] : (MAPS[sim.mapKey].theme || 'base'); }
  renderer.buildMap(sim); renderer.prewarm();
  const lv = BOT_LEVELS.find(l => l.id === save.opts.oBot); // nivel elegido en Ajustes o, si no, según las copas
  const diff = setup.tutorial ? 0.1 : lv ? lv.d : Math.max(0.25, Math.min(1, 0.3 + save.trophies / 900));
  const bots = replay ? null : setup.heroes.map((h, i) => {
    if (i === 0) return null;
    const gi = setup.heroes.length === 2 || setup.mode === 'super' ? 1 : 3, ghost = setup.ghost && i === gi;
    return new Bot(i, h.team === 0 ? Math.min(1, diff + 0.05) : setup.nemesis && i === gi ? Math.min(1, diff + .2) : diff, setup.seed + i * 977, ghost ? save.style : null);
  });
  game = {
    loadT: replay ? 0 : 4, goT: replay ? 0 : 3, goN: 0, // después, cuenta atrás de 3 s // espera a que estén los modelos de los 6 héroes antes de empezar (máx. 4 s)
    sim, setup, bots, replay, rec: [], acc: 0, prev: sim.heroes.map(h => [h.x, h.y]), focus: 0,
    speed: 1, tut: setup.tutorial && !replay ? { i: 0, moved: 0, shots: 0, dep: 0, sup: 0, gad: 0, tEnd: 0 } : null, style: { n: 0, dist: 0, bush: 0 }, ended: false, labels: [], feed: [], st: { supers: 0, jumps: 0, killers: {}, hl: [] },
  };
  buildLabels(sim);
  drawMods(); $('emoBar').classList.remove('on'); $('count').style.display = 'none'; $('go').classList.remove('on'); $('feed').innerHTML = ''; $('picks').classList.remove('on');
  { stopMenuMusic(); const t = playMusic(false); if (t) feed('♪ ' + esc(t.name), '#c9b6ff'); }
  if (replay) { show('replay'); $('rSpd').textContent = '1×'; }
  else {
    show('hud');
    const b = setup.bonus[0];
    if (setup.nemesis) banner(`⚔️ ${save.nemesis.name}`, `«${save.nemesis.taunt}»`); else if (sim.mode !== 'extraccion') { const mi = { caza: 'm_caza', zona: 'm_dominio', duelo: 'm_duelo', titan: 'm_titan', super: 'm_super' }[sim.mode]; banner((mi ? '' : MODES[sim.mode].icon + ' ') + '¡' + MODES[sim.mode].name + '! · ' + MAPS[sim.mapKey].name, MODES[sim.mode].desc, mi ? `<img class="ico" src="icons/${mi}.webp" alt="">` : undefined); } else banner('¡Extracción! · ' + MAPS[sim.mapKey].name, `Entrega ${CFG.gemsToWin} cristales en el extractor de tu base` + (b ? ` · ${TEAM_BONUS[b].name}` : ''), '<img class="ico" src="icons/m_extraccion.webp" alt="">');
  }
  input.reset();
}

function buildLabels(sim) {
  const box = $('labels'); box.innerHTML = '';
  game.labels = sim.heroes.map(h => {
    const d = document.createElement('div'); d.className = 'lbl';
    const col = h.team === 0 ? (h.id === 0 ? '#7dffb0' : '#9fd3ff') : '#ff9b9b';
    d.innerHTML = `<div class="g"></div><div class="n" style="color:${col}">${h.id === 0 ? 'Tú' : esc(h.name)}</div><div class="hp"><i style="background:${h.team === 0 ? (h.id === 0 ? '#5cf08f' : '#3aa0ff') : '#ff4848'}"></i><em></em></div><div class="fxb"><i></i><em></em></div>` + (h.id === 0 ? '<div class="am"><i><b></b></i><i><b></b></i><i><b></b></i></div>' : '');
    const em = document.createElement('div'); em.className = 'emo'; d.prepend(em);
    box.appendChild(d);
    return { d, em, emT: 0, emCd: 0, g: d.querySelector('.g'), hp: d.querySelector('.hp i'), hpt: d.querySelector('.hp em'), fxb: d.querySelector('.fxb'), fxi: d.querySelector('.fxb i'), fxe: d.querySelector('.fxb em'), fmax: 0, am: d.querySelectorAll('.am b'), last: '' };
  });
}

// ---------- emotes del chat rápido (encima del héroe 2 s) ----------
// básicos para todos; los 4 del héroe se desbloquean jugando con él (puntos de maestría)
const EMO_BASIC = ['😂', '👍', '😢', '😡'], EMO_PTS = [0, 150, 400, 900];
const emoSrc = (k, i) => `icons/emo_${k}_${i}.webp`;
const NO_EMO = new Set(); const HAS_EMO = k => !NO_EMO.has(k); // todos los héroes tienen ya sus emotes
const ALL = () => save.opts.oAll === 'on'; // modo prueba: todo desbloqueado
const emoOpen = (k, i) => HAS_EMO(k) && (ALL() || heroMastery(k) >= EMO_PTS[i]);
const ICON_ALIAS = {}; // todos los héroes tienen ya sus iconos de súper y gadget
const emoHtml = (k, key) => key[0] === 'b' ? `<span class="be">${EMO_BASIC[+key[1]]}</span>` : `<img src="${emoSrc(k, +key[1])}" alt="">`;
function showEmote(id, key) {
  const L = game && game.labels[id]; if (!L || L.emCd > performance.now()) return false;
  if (key[0] === 'h' && !HAS_EMO(game.sim.heroes[id].hero)) key = 'b' + key[1];
  L.em.innerHTML = emoHtml(game.sim.heroes[id].hero, key); L.em.classList.remove('on'); void L.em.offsetWidth; L.em.classList.add('on');
  L.emCd = performance.now() + (id === 0 ? 2500 : 6000); clearTimeout(L.emTo); L.emTo = setTimeout(() => L.em.classList.remove('on'), 2200); return true;
}
function drawEmoBar() { const k = game.sim.heroes[0].hero;
  $('emoBar').innerHTML = [0, 1, 2, 3].map(i => `<div data-e="b${i}">${emoHtml(k, 'b' + i)}</div>`).join('') + (!HAS_EMO(k) ? '' : '<i class="sep"></i>' +
    [0, 1, 2, 3].map(i => emoOpen(k, i) ? `<div data-e="h${i}">${emoHtml(k, 'h' + i)}</div>` : `<div class="lk" title="Juega con ${esc(HEROES[k].name)}: ${EMO_PTS[i]} puntos de maestría">${emoHtml(k, 'h' + i)}<b>🔒</b></div>`).join('')); }
{ const sc = $('score'); sc.classList.toggle('big', save.opts.scoreBig === 1); // marcador pequeño y transparente; tócalo para agrandarlo
  sc.addEventListener('pointerdown', e => { e.stopPropagation(); sc.classList.toggle('big'); save.opts.scoreBig = sc.classList.contains('big') ? 1 : 0; persist(); }); }
$('bEmo').addEventListener('pointerdown', e => { e.stopPropagation(); if (!game || game.replay) return; drawEmoBar(); $('emoBar').classList.toggle('on'); });
$('emoBar').addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('[data-e]'); if (!b) return; if (showEmote(0, b.dataset.e)) sfx('boton', .5); $('emoBar').classList.remove('on'); });

function drawMods() {
  const sim = game.sim, me = sim.heroes[game.focus];
  const b = game.setup.bonus[me.team];
  $('mods').innerHTML = (b ? `<div class="bonus">⭐ ${esc(TEAM_BONUS[b].name)}</div>` : '') +
    `<div class="ic">${me.upgrades.map(k => `<span title="${esc(UPGRADES[k].name)}">${UPGRADES[k].icon}</span>`).join('')}${me.mutations.map(k => `<span title="${esc(MUTATIONS[k].name)}">${MUTATIONS[k].icon}</span>`).join('')}${(me.combos || []).map(id => { const c = COMBOS.find(x => x.id === id); return `<span title="${esc(c.name)}" class="cmbI">${c.icon}</span>`; }).join('')}</div>`;
}

let bannerT = 0;
function banner(t, sub, ic) { const b = $('banner'); b.innerHTML = (ic || '') + esc(t) + (sub ? `<small>${esc(sub)}</small>` : ''); b.style.opacity = 1; bannerT = 2.6; }
function feed(t, col) { const f = $('feed'); const d = document.createElement('div'); d.innerHTML = t; if (col) d.style.color = col; f.prepend(d); while (f.children.length > 4) f.lastChild.remove(); setTimeout(() => d.remove(), 4500); }

// ---------- controles ----------
const input = {
  move: [0, 0], aim: null, actions: [], keys: new Set(), mouse: null, pick: -1,
  reset() { this.move = [0, 0]; this.aim = null; this.actions = []; this.pick = -1; this.sticks = {}; $('stickL').style.display = $('stickR').style.display = 'none'; },
  sticks: {},
};
const R_STICK = 60;
function myHero() { return game && game.sim.heroes[0]; }
function autoTarget(kind) {
  const sim = game.sim, me = myHero(); const range = kind === 'sup' ? me.def.super.range : me.def.attack.range * me.mod.range;
  let best = null, bd = 1e9;
  for (const o of sim.heroes) {
    if (!o.alive || o.team === me.team || !o.vis[me.team]) continue;
    const d = Math.hypot(o.x - me.x, o.y - me.y);
    const sc = d * (0.75 + 0.25 * o.hp / o.maxHp); // a igual distancia, prefiere al que tiene menos vida
    if (d < range + 0.3 && sc < bd && (kind === 'sup' || sim._clearShot(me.x, me.y, o.x, o.y))) { bd = sc; const sp = kind === 'sup' ? 0 : me.def.attack.speed || 0, t = sp ? Math.min(.6, d / sp) * .7 : 0; best = [o.x + (o.vx || 0) * t - me.x, o.y + (o.vy || 0) * t - me.y]; } // apunta un poco por delante si se mueve
  }
  return best || [me.fx * range, me.fy * range];
}
function passTarget() {
  const sim = game.sim, me = myHero(), ex = sim.extractors[0]; let best = null, bd = 1e9;
  for (const a of sim.heroes) { if (a.team !== 0 || a.id === 0 || !a.alive) continue; const d = Math.hypot(a.x - me.x, a.y - me.y); if (d > CFG.passRange + 0.5) continue; const de = Math.hypot(a.x - ex.x, a.y - ex.y); if (de < bd) { bd = de; best = [a.x - me.x, a.y - me.y]; } }
  return best || [ex.x - me.x, ex.y - me.y];
}
function stickVec(s) { const dx = s.x - s.ox, dy = s.y - s.oy, l = Math.hypot(dx, dy); return { dx, dy, l, nx: l ? dx / l : 0, ny: l ? dy / l : 0, f: Math.min(1, l / R_STICK) }; }
function aimFromStick(s, kind) {
  const v = stickVec(s), me = myHero();
  const range = kind === 'sup' ? me.def.super.range : me.def.attack.range * me.mod.range;
  const lobSup = ['grenade', 'well', 'healzone', 'minefield'].includes(me.def.super.kind);
  const len = (kind === 'sup' && lobSup) || (kind === 'atk' && me.def.attack.kind === 'lob') ? Math.max(1, v.f * range) : range;
  return { x: v.nx * len, y: v.ny * len, len, kind };
}
function placeStick(el, s) { el.style.display = 'block'; el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px'; const v = stickVec(s), k = Math.min(v.l, R_STICK); el.firstElementChild.style.transform = `translate(${v.nx * k}px,${v.ny * k}px)`; }

const touch = $('touch');
touch.addEventListener('pointerdown', e => {
  if (!game || game.replay) return; audio();
  const t = e.target.closest('.btn'); const W = innerWidth;
  let role;
  if (t && t.id === 'bGad') { input.actions.push({ gad: 1 }); return; }
  if (t && t.id === 'bPas') { const a = passTarget(); input.actions.push({ pas: 1, ax: a[0], ay: a[1] }); return; }
  if (t && t.id === 'bSup') role = 'sup';
  else if (e.clientX < W * 0.45) role = 'move';
  else role = 'atk';
  if (e.pointerType === 'mouse' && role !== 'sup') { // ratón: clic = disparar hacia el cursor
    if (role === 'atk' || e.button === 0) { const g = renderer.screenToGround(e.clientX, e.clientY, innerWidth, innerHeight); const me = myHero(); if (g) input.actions.push({ fire: 1, ax: g[0] - me.x, ay: g[1] - me.y }); }
    return;
  }
  touch.setPointerCapture(e.pointerId);
  input.sticks[e.pointerId] = { role, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), moved: false };
});
touch.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { input.mouse = [e.clientX, e.clientY]; }
  const s = input.sticks[e.pointerId]; if (!s) return;
  s.x = e.clientX; s.y = e.clientY;
  if (s.role === 'move') { const v = stickVec(s); if (v.l > R_STICK) { s.ox = s.x - v.nx * R_STICK; s.oy = s.y - v.ny * R_STICK; } }
  if (stickVec(s).l > 14 && !s.moved) { s.moved = true; if (s.held) { s.held = false; for (let i = input.actions.length - 1; i >= 0; i--) if (input.actions[i].hold) input.actions.splice(i, 1); } }
});
function endStick(e) {
  const s = input.sticks[e.pointerId]; if (!s) return; delete input.sticks[e.pointerId];
  if (s.held) for (let i = input.actions.length - 1; i >= 0; i--) if (input.actions[i].hold) input.actions.splice(i, 1); // al soltar deja de disparar
  if (s.role === 'atk' || s.role === 'sup') {
    const v = stickVec(s);
    if (!s.moved) { if (s.role === 'atk' && s.held) return; const a = autoTarget(s.role); if (s.role === 'atk' && input.actions.some(q => q.fire)) return; input.actions.push(s.role === 'atk' ? { fire: 1, ax: a[0], ay: a[1], auto: 1 } : { sup: 1, ax: a[0], ay: a[1] }); }
    else if (v.l > 18) { const a = aimFromStick(s, s.role); input.actions.push(s.role === 'atk' ? { fire: 1, ax: a.x, ay: a.y } : { sup: 1, ax: a.x, ay: a.y }); }
  }
}
touch.addEventListener('pointerup', endStick); touch.addEventListener('pointercancel', endStick);
touch.addEventListener('contextmenu', e => { e.preventDefault(); if (!game) return; const g = renderer.screenToGround(e.clientX, e.clientY, innerWidth, innerHeight); const me = myHero(); if (g) input.actions.push({ sup: 1, ax: g[0] - me.x, ay: g[1] - me.y }); });
addEventListener('keydown', e => {
  input.keys.add(e.code);
  if (!game || game.replay) return;
  if (e.code === 'Space') { const a = autoTarget('atk'); input.actions.push({ fire: 1, ax: a[0], ay: a[1] }); }
  if (e.code === 'KeyE') { const a = mouseAim() || autoTarget('sup'); input.actions.push({ sup: 1, ax: a[0], ay: a[1] }); }
  if (e.code === 'KeyQ' || e.code === 'ShiftLeft') input.actions.push({ gad: 1 });
  if (e.code === 'KeyR') { const a = passTarget(); input.actions.push({ pas: 1, ax: a[0], ay: a[1] }); }
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) input.pick = +e.code.slice(-1) - 1;
});
addEventListener('keyup', e => input.keys.delete(e.code));
function mouseAim() { if (!input.mouse) return null; const g = renderer.screenToGround(input.mouse[0], input.mouse[1], innerWidth, innerHeight); const me = myHero(); return g ? [g[0] - me.x, g[1] - me.y] : null; }

function holdFire() { return; // como Brawl Stars: tocar = dispara al más cercano; mantener y arrastrar = apuntar y soltar para disparar
  for (const s of Object.values(input.sticks)) if (s.role === 'atk' && !s.moved && performance.now() - s.t0 > 260) {
    s.held = true; if (!input.actions.some(q => q.fire)) input.actions.push({ fire: 1, ax: 0, ay: 0, auto: 1, hold: 1 });
  }
}
function playerCmd() {
  const c = emptyCmd();
  let mx = 0, my = 0;
  for (const s of Object.values(input.sticks)) if (s.role === 'move') { const v = stickVec(s); if (v.l > 8) { const f = Math.min(1, (v.l - 8) / 18); mx = v.nx * f; my = v.ny * f; } } // velocidad máxima en cuanto arrastras un poco
  const k = input.keys;
  if (k.has('KeyW') || k.has('ArrowUp')) my -= 1; if (k.has('KeyS') || k.has('ArrowDown')) my += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1; if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
  c.mx = Math.round(mx * 100) / 100; c.my = Math.round(my * 100) / 100;
  holdFire();
  let a = input.actions[0];
  if (a && a.fire) { // disparo pedido mientras aún recarga: se guarda un momento y sale en cuanto se pueda
    const me = myHero(), d = me.def, ready = me.atkT <= 0 && !me.dash && (d.ammoMode === 'ammo' ? me.ammo >= 1 : me.overheatT <= 0);
    a.t = a.t || performance.now();
    if (!ready && (a.hold || performance.now() - a.t < 450)) { const j = input.actions.findIndex(q => !q.fire); a = j > 0 ? input.actions.splice(j, 1)[0] : null; } // súper o gadget no esperan al disparo
    else { input.actions.shift(); if (a.auto && ready) { const t = autoTarget('atk'); a.ax = t[0]; a.ay = t[1]; } }
  } else if (a) input.actions.shift();
  if (a) { const { t, auto, hold, ...rest } = a; Object.assign(c, rest); }
  if (input.pick >= 0) { c.pick = input.pick; input.pick = -1; }
  return c;
}

// ---------- bucle ----------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (save.opts.oFps === '30' && now - lastT < 31) return; // tope de 30 FPS para ahorrar batería
  let dt = Math.min(0.1, (now - lastT) / 1000); lastT = now; autoQuality(dt); tutTick(dt);
  if (!game) { return; }
  const sim = game.sim;
  if (game.loadT > 0) { game.loadT = renderer.heroesReady() ? 0 : game.loadT - dt; $('loadMsg').classList.toggle('on', game.loadT > 0); if (game.loadT <= 0) $('loadMsg').classList.remove('on'); }
  if (game.loadT <= 0 && game.goT > 0) { // cuenta atrás 3, 2, 1, ¡YA!
    game.goT -= dt; const n = Math.ceil(game.goT), g = $('go');
    if (n !== game.goN) { game.goN = n; g.textContent = n > 0 ? n : '¡YA!'; g.classList.remove('pop'); void g.offsetWidth; g.classList.add('on', 'pop'); tone(n > 0 ? 660 : 990, n > 0 ? .1 : .22, 'triangle', .07); if (n <= 0) setTimeout(() => g.classList.remove('on'), 650); }
  }
  if (!sim.over && game.loadT <= 0 && game.goT <= 0) {
    game.acc += dt * game.speed;
    let steps = 0;
    while (game.acc >= DT && steps < 12 && !sim.over) {
      game.acc -= DT; steps++;
      game.prev = sim.heroes.map(h => [h.x, h.y]);
      let cmds;
      if (game.replay) { cmds = game.replay.cmds[sim.tick]; if (!cmds || (game.replay.stop && sim.tick >= game.replay.stop)) { sim.over = true; break; } }
      else { cmds = game.bots.map((b, i) => i === 0 ? playerCmd() : b.think(sim)); game.rec.push(cmds); trackStyle(sim); }
      sim.step(cmds);
      handleEvents(sim.events);
      renderer.onEvents(sim.events, sim);
    }
  }
  // apuntado del jugador
  let aim = null;
  if (!game.replay) for (const s of Object.values(input.sticks)) if ((s.role === 'atk' || s.role === 'sup') && s.moved) aim = aimFromStick(s, s.role);
  if (!aim && !game.replay && input.mouse && matchMedia('(pointer:fine)').matches) { const m = mouseAim(); if (m) { const me = myHero(); const r = me.def.attack.range * me.mod.range, l = Math.hypot(m[0], m[1]) || 1; aim = { x: m[0] / l * r, y: m[1] / l * r, len: r, kind: 'atk' }; } }
  renderer.draw({ sim, prev: game.prev, alpha: game.acc / DT, myTeam: 0, focusId: game.focus, aim, dt });
  drawHud(dt);
  if (sim.over && !game.ended) { game.ended = true; setTimeout(() => endMatch(), game.replay ? 600 : 1600); }
}

function trackStyle(sim) {
  const me = sim.heroes[0]; if (!me.alive) return;
  let nd = 1e9; for (const o of sim.heroes) if (o.team !== 0 && o.alive && o.vis[0]) nd = Math.min(nd, Math.hypot(o.x - me.x, o.y - me.y));
  const st = game.style; st.n++; if (nd < 12) { st.dist += nd; st.dn = (st.dn || 0) + 1; } if (me.inBush) st.bush++;
}

function handleEvents(evs) {
  const sim = game.sim; const me = sim.heroes[game.focus];
  if (game.tut) for (const e of evs) { if (e.id !== 0) continue; if (e.e === 'shot') game.tut.shots++; else if (e.e === 'deposit') game.tut.dep = 1; else if (e.e === 'super') game.tut.sup = 1; else if (e.e === 'gadget') game.tut.gad = 1; }
  if (!game.replay) for (const e of evs) { const S = game.st; // estadísticas para misiones y la mejor jugada
    if (e.e === 'super' && e.id === 0) { S.supers++; S.hl.push([sim.tick, 1]); }
    else if ((e.e === 'jump' || e.e === 'teleport') && e.id === 0) S.jumps++;
    else if (e.e === 'death' && e.by === 0 && e.id !== 0) S.hl.push([sim.tick, 4]);
    else if (e.e === 'death' && e.id === 0 && e.by >= 0 && sim.heroes[e.by].team === 1) { const k = sim.heroes[e.by].hero; S.killers[k] = (S.killers[k] || 0) + 1; }
    else if (e.e === 'deposit' && e.id === 0) S.hl.push([sim.tick, Math.min(4, e.n)]);
    if (e.e === 'death') { if (e.by > 0 && Math.random() < .3) showEmote(e.by, Math.random() < .5 ? 'h0' : 'h1'); if (e.id > 0 && Math.random() < .25) showEmote(e.id, Math.random() < .5 ? 'h2' : 'h3'); } // los bots también reaccionan
    else if (e.e === 'fenix' && e.id === 0) S.hl.push([sim.tick, 2]); }
  for (const e of evs) {
    { const me = e.id === game.focus, hv = e.id !== undefined && sim.heroes[e.id]; // sonidos de habilidades y avisos de combate
      if (e.e === 'hit' && hv) { if (hv.shieldT > 0) sfx('escudo_golpe', me ? .7 : .4, me ? null : [hv.x, hv.y], .1); else if (me) sfx('golpe_recibido', .45, null, .12); }
      else if (e.e === 'land') sfx('caida', .5, [e.x, e.y], .1);
      else if (e.e === 'tileadd') sfx('caida', .6, [e.x, e.y], .15);
      else if (e.e === 'death' && e.by === game.focus && e.id !== game.focus) sfx('kill', .8, null, .2);
      else if (e.e === 'super') { const k = e.kind, nm = k === 'dash' ? 'embestida' : k === 'railburst' ? 'carga_rail' : k === 'healzone' ? 'curacion_zona' : (k === 'zone' || k === 'well') ? 'zona_activa' : null; if (nm) sfx(nm, me ? .7 : .35, me ? null : [hv.x, hv.y], .1); }
      else if (e.e === 'gadget') { const nm = { shield: 'escudo_activa', stealth: 'camuflaje', medkit: 'curacion_zona', blink: 'blink', turret: 'torreta_coloca' }[e.kind]; if (nm) sfx(nm, me ? .7 : .35, me ? null : [hv.x, hv.y], .1); } }
    switch (e.e) {
      case 'shot': { const h = sim.heroes[e.id]; if (!sfx('disparo_' + h.hero, e.id === game.focus ? .75 : .45, e.id === game.focus ? null : [h.x, h.y], 0.03) && e.id === game.focus) { e.kind === 'spread' ? noise(.12, .12, 2500) : e.kind === 'orb' ? tone(180, .2, 'sine', .08, 2) : 0; } break; }
      case 'bullet': break;
      case 'hit': { const sh = e.src >= 0 ? sim.heroes[e.src] : null, f = sh ? HEROES[sh.hero].faction : 'res'; const nm = f === 'azk' ? 'impacto_acido' : f === 'volt' ? 'impacto_metal' : 'impacto_energia'; if (e.id === game.focus || e.src === game.focus) { if (!sfx(nm, e.id === game.focus ? .7 : .5, null, .06)) { e.id === game.focus ? tone(120, .08, 'sawtooth', .05) : tone(1400, .03, 'square', .02); } } else sfx(nm, .3, [e.x, e.y], .08); break; }
      case 'death': { if (e.id === game.focus) vib(160);
        const h = sim.heroes[e.id], k = e.by >= 0 ? sim.heroes[e.by] : null;
        feed(k ? `<span style="color:${k.team === 0 ? '#9fd3ff' : '#ff9b9b'}">${esc(k.name)}</span> ✖ <span style="color:${h.team === 0 ? '#9fd3ff' : '#ff9b9b'}">${esc(h.name)}</span>` : `☄️ ✖ ${esc(h.name)}`);
        if (!sfx(e.id === game.focus ? 'muerte' : 'eliminado', e.id === game.focus ? .8 : .55, e.id === game.focus ? null : [h.x, h.y], .1)) noise(.3, .12, 600); if (e.id === game.focus && !game.replay) banner('¡Eliminado!', `Reapareces en ${CFG.respawn} s`);
        break;
      }
      case 'gem': if (e.id === game.focus) { if (!sfx(e.gold ? 'cristal_oro' : 'cristal', .7, null, .04)) tone(1320, .12, 'triangle', .07, 1.5); } break;
      case 'explosion': case 'strike': { const nm = e.kind === 'mine' ? 'mina' : e.kind === 'tormenta' ? 'explosion_electrica' : (e.kind === 'bomb' ? 'explosion_pequena' : 'explosion_grande'); if (!sfx(nm, .8, [e.x, e.y], .06)) noise(.5, .18, e.kind === 'tormenta' ? 4000 : 500); break; }
      case 'tilebreak': if (!e.temp && !sfx(e.kind === T.CRATE ? 'caja_rompe' : 'muro_rompe', .6, [e.x, e.y], .08)) noise(.25, .08, 900); break;
      case 'super': { const h = sim.heroes[e.id]; if (e.id === game.focus) vib(35); if (!sfx('super', e.id === game.focus ? .85 : .5, e.id === game.focus ? null : [h.x, h.y], .1) && e.id === game.focus) tone(300, .35, 'sawtooth', .07, 3); break; }
      case 'pick': if (e.id === game.focus && !game.replay) { showPicks(); if (!sfx('mejora', .7)) { tone(880, .1, 'triangle', .07); setTimeout(() => tone(1175, .15, 'triangle', .07), 90); } } break;
      case 'upgrade': if (e.id === game.focus) { $('picks').classList.remove('on'); feed(`${UPGRADES[e.k].icon} ${esc(UPGRADES[e.k].name)}`, UPGRADES[e.k].leg ? '#ff9a2a' : '#ffd23a'); drawMods();
        const h = sim.heroes[e.id]; for (const c of COMBOS) if ((c.a === e.k || c.b === e.k) && h.combos && h.combos.includes(c.id)) { banner(`${c.icon} ¡Combo: ${c.name}!`, c.desc); sfx('mejora', .8); } } break;
      case 'chain': sfx('rayo_cadena', .4, [e.x0, e.y0], .1); break;
      case 'hook': sfx('gancho', e.id === game.focus || e.tid === game.focus ? .7 : .35, e.id === game.focus ? null : [e.x0, e.y0], .05); break;
      case 'drone': sfx('dron', e.id === game.focus ? .6 : .3, e.id === game.focus ? null : [e.x, e.y], .05); break;
      case 'burn': sfx('quemadura', e.id === game.focus ? .5 : .25, e.id === game.focus ? null : [e.x, e.y], .1); break;
      case 'jump': sfx('salto', e.id === game.focus ? .5 : .25, e.id === game.focus ? null : [e.x, e.y], .1); break;
      case 'teleport': if (!sfx('teletransporte', e.id === game.focus ? .55 : .25, e.id === game.focus ? null : [e.x, e.y], .1) && e.id === game.focus) tone(880, .15, 'sine', .06, .5); break;
      case 'fenix': if (e.id === game.focus) banner('🔥 ¡Fénix!', 'Has renacido con media vida'); break;
      case 'frenzy': if (e.id === game.focus) feed('💢 ¡Frenesí! Munición llena', '#ff6a8a'); break;
      case 'mutate': if (sim.heroes[e.id].team === 0 || e.id === game.focus) feed(`${MUTATIONS[e.k].icon} ${esc(sim.heroes[e.id].name)} muta: ${esc(MUTATIONS[e.k].name)}`, '#b6ff4a'); if (e.id === game.focus) drawMods(); break;
      case 'respawn': if (e.id === game.focus) { drawMods(); sfx('reaparece', .6); } break;
      case 'heal': if (e.id === game.focus) sfx('curacion', .45, null, .5); break;
      case 'overheat': if (e.id === game.focus) { feed('🔥 ¡Sobrecalentado!', '#ff8a5a'); noise(.4, .06, 3000); } break;
      case 'eventwarn': banner(MAP_EVENTS[e.type].name, MAP_EVENTS[e.type].desc, MAP_EVENTS[e.type].icon); if (!sfx('evento', .7)) { tone(440, .3, 'sawtooth', .05); setTimeout(() => tone(440, .3, 'sawtooth', .05), 400); } break;
      case 'eventend': feed(`${MAP_EVENTS[e.type].icon} Fin del evento`); break;
      case 'cube': if (e.id === game.focus) { banner(`🟩 ¡Cubo de poder! (${e.n})`, '+vida, +daño y te curas'); sfx('entrega', .6); } break;
      case 'star': { const h = sim.heroes[e.id]; if (h.team === 0) sfx('entrega', .6); const left = CFG.starsToWin - sim.banked[e.team]; if (left > 0 && left <= 2) banner(e.team === 0 ? `¡Os faltan ${left} ⭐!` : `¡Al rival le faltan ${left} ⭐!`); break; }
      case 'titan': if (e.push === 0) banner('🤖 ¡El Titán avanza hacia la base rival!'); else if (e.push === 1) banner('🤖 ¡El Titán va hacia vuestra base!'); break;
      case 'zone': if (e.owner === 0) banner('🎯 ¡Zona vuestra!'); else if (e.owner === 1) banner('🎯 ¡El rival tiene la zona!'); else if (e.owner === -2) banner('🎯 ¡Zona disputada!'); break;
      case 'round': banner(e.winner === 0 ? '⚔️ ¡Ronda para ti!' : e.winner === 1 ? '⚔️ Ronda para el rival' : '⚔️ Ronda empatada', `${e.score[0]} - ${e.score[1]}`); if (e.winner === 0) sfx('entrega', .8); break;
      case 'roundstart': banner(`⚔️ Ronda ${e.round}`); break;
      case 'deposit': { const h = sim.heroes[e.id]; feed(`${h.team === 0 ? '🔵' : '🔴'} ${esc(h.name)} entrega ${e.n} 💎`, h.team === 0 ? '#9fd3ff' : '#ff9b9b'); if (h.team === 0) { if (!sfx('entrega', .85)) { tone(784, .12, 'triangle', .07); setTimeout(() => tone(1046, .2, 'triangle', .07), 110); } } else if (!sfx('entrega', .35)) tone(220, .25, 'sawtooth', .05); const left = CFG.gemsToWin - sim.banked[h.team]; if (left > 0 && left <= 3) banner(h.team === 0 ? `¡Os faltan ${left}!` : `¡Al rival le faltan ${left}!`); break; }
      case 'gold': banner('💛 ¡Cristal dorado!', 'Vale 3 cristales'); if (!sfx('cristal_oro', .6)) { tone(988, .15, 'triangle', .07); setTimeout(() => tone(1318, .25, 'triangle', .07), 140); } break;
      case 'pass': if (sim.heroes[e.id].team === 0 && !sfx('pasar', .6)) tone(660, .12, 'sine', .06, 1.8); break;
      case 'gadget': if (e.id === game.focus && !['shield', 'stealth', 'medkit', 'blink', 'turret'].includes(e.kind)) { if (!sfx('gadget', .7)) tone(520, .12, 'triangle', .06, 1.6); } break;
    }
  }
}

function showPicks() {
  const me = myHero(); if (!me.pendingPick) return;
  const p = $('picks');
  const combo = k => COMBOS.find(c => (c.a === k && me.upgrades.includes(c.b)) || (c.b === k && me.upgrades.includes(c.a)));
  p.innerHTML = '<div class="tm">Elige una mejora</div>' + me.pendingPick.opts.map((k, i) => { const U = UPGRADES[k], cb = combo(k); return `<button data-p="${i}" class="${U.leg ? 'leg' : ''}${cb ? ' cmb' : ''}">${U.leg ? '<i class="lt">LEGENDARIA</i>' : cb ? `<i class="lt">COMBO: ${esc(cb.name)}</i>` : ''}${U.icon.startsWith('<') ? U.icon : `<span class="ico">${U.icon}</span>`}<b>${esc(U.name)}</b>${esc(U.desc)}</button>`; }).join('');
  p.classList.add('on');
}
$('picks').addEventListener('pointerdown', e => { const b = e.target.closest('[data-p]'); if (!b) return; e.stopPropagation(); input.pick = +b.dataset.p; });

let tick = 0;
function drawHud(dt) {
  const sim = game.sim; const W = innerWidth, H = innerHeight;
  if (sim.mode === 'caza') { $('sB').innerHTML = `⭐ ${sim.banked[0]}<small>/${CFG.starsToWin}</small>`; $('sR').innerHTML = `${sim.banked[1]}<small>/${CFG.starsToWin}</small> ⭐`; }
  else if (sim.mode === 'titan') { $('sB').innerHTML = `🤖 ${sim.banked[0] | 0}<small>%</small>`; $('sR').innerHTML = `${sim.banked[1] | 0}<small>%</small> 🤖`; }
  else if (sim.mode === 'zona') { $('sB').innerHTML = `🎯 ${sim.banked[0] | 0}<small>%</small>`; $('sR').innerHTML = `${sim.banked[1] | 0}<small>%</small> 🎯`; }
  else if (sim.mode === 'super') { const al = sim.heroes.filter(h => h.alive).length, me0 = sim.heroes[0]; $('sB').innerHTML = `👥 ${al}<small> vivos</small>`; $('sR').innerHTML = `${me0.cubes || 0}<small> cubos</small> 🟩`; }
  else if (sim.mode === 'duelo') { $('sB').innerHTML = `⚔️ ${sim.banked[0]}<small>/${CFG.roundsToWin}</small>`; $('sR').innerHTML = `${sim.banked[1]}<small>/${CFG.roundsToWin}</small> ⚔️`; }
  else { $('sB').innerHTML = `💎 ${sim.banked[0]}<small>/${CFG.gemsToWin}${sim.teamGems(0) ? ' +' + sim.teamGems(0) : ''}</small>`; $('sR').innerHTML = `${sim.banked[1]}<small>/${CFG.gemsToWin}${sim.teamGems(1) ? ' +' + sim.teamGems(1) : ''}</small> 💎`; }
  const tl = Math.ceil(sim.timeLeft());
  if (!game.replay && tl <= 10 && tl >= 1 && tl !== game.lastTick && !sim.over) { game.lastTick = tl; sfx(tl === 1 ? 'cuenta_final' : 'cuenta', .55); } $('timer').textContent = `${(tl / 60) | 0}:${String(tl % 60).padStart(2, '0')}`;
  const c = $('count');
  if (false) { c.style.display = 'block'; c.textContent = `${sim.countdown.team === 0 ? '🔵 Ganáis' : '🔴 Ganan'} en ${Math.ceil(sim.countdown.t)}`; c.style.background = sim.countdown.team === 0 ? '#1f5fa8' : '#a82c2c'; }
  else c.style.display = 'none';
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').style.opacity = 0; }
  // etiquetas
  for (const h of sim.heroes) {
    const L = game.labels[h.id], v = renderer.heroViews[h.id];
    const vis = h.alive && (h.team === 0 || h.vis[0]) && v && v.sx !== undefined;
    if (!vis) { if (L.d.style.display !== 'none') L.d.style.display = 'none'; continue; }
    const [sx, sy] = renderer.toScreen(v.sx, v.sy, ({ bastion: 1.9, muralla: 1.9, zyrr: 1.8, riel: 2.0, chispa: 1.6, iman: 1.85, coloso: 1.85, colmena: 1.8, aguijon: 1.85, garra: 1.9, brasa: 1.9, ancla: 1.95, voltio: 1.85, espora: 1.85, acida: 1.8, trueno: 1.9, optica: 1.8, tejedora: 1.8 }[h.hero] || 1.75), W, H);
    L.d.style.display = ''; L.d.style.left = sx + 'px'; L.d.style.top = sy + 'px';
    const under = sy < 78 && Math.abs(sx - W / 2) < 230; if (L.under !== under) { L.under = under; L.d.style.opacity = under ? .3 : ''; } // no tapa el marcador
    L.hp.style.width = Math.max(0, h.hp / h.maxHp * 100) + '%';
    const ht = String(Math.max(0, Math.ceil(h.hp))); if (L.hpt.textContent !== ht) L.hpt.textContent = ht; // la vida en número, dentro de la barra
    { // efecto activo (escudo, camuflaje…) con barra y segundos que quedan
      const sOn = h.shieldT > 0, cOn = h.stealthT > 0, rem = sOn ? h.shieldT : cOn ? h.stealthT : 0;
      if (!rem) { if (L.fmax) { if (h.alive) sfx(L.fk === 's' ? 'escudo_fin' : 'camuflaje_fin', h.id === game.focus ? .5 : .25, h.id === game.focus ? null : [h.x, h.y], .2); L.fmax = 0; L.fxb.style.display = 'none'; } } else {
        L.fk = sOn ? 's' : 'c'; if (rem > L.fmax) L.fmax = rem; if (L.fxb.style.display !== 'block') L.fxb.style.display = 'block';
        L.fxi.style.width = Math.min(100, rem / L.fmax * 100) + '%'; L.fxi.style.background = sOn ? '#57d6ff' : '#c79bff'; const t = (sOn ? '🛡 ' : '👻 ') + rem.toFixed(1) + 's'; if (L.fxe.textContent !== t) L.fxe.textContent = t; } }
    const gtxt = h.gems ? '💎 ' + h.gems : ''; if (L.g.textContent !== gtxt) L.g.textContent = gtxt;
    if (L.am.length) {
      if (h.def.ammoMode === 'ammo') for (let k = 0; k < 3; k++) { const f = Math.max(0, Math.min(1, h.ammo - k)); L.am[k].style.transform = `scaleX(${f})`; L.am[k].style.transformOrigin = 'left'; L.am[k].style.background = f >= 1 ? '#ffb347' : '#8a6a3a'; }
      else for (let k = 0; k < 3; k++) { const f = Math.max(0, Math.min(1, h.heat / 100 * 3 - k)); L.am[k].style.transform = `scaleX(${f})`; L.am[k].style.transformOrigin = 'left'; L.am[k].style.background = h.overheatT > 0 ? '#ff3b3b' : '#ff7a2a'; }
    }
  }
  if (game.replay) { $('rPr').style.width = Math.min(100, sim.tick / game.replay.cmds.length * 100) + '%'; return; }
  const me = myHero();
  if (me.superCharge >= 1 && !game.supReady) sfx('super_lista', .6); game.supReady = me.superCharge >= 1;
  const bs = $('bSup'); bs.style.setProperty('--p', Math.round(me.superCharge * 100) + '%'); bs.classList.toggle('ready', me.superCharge >= 1);
  if (bs.dataset.h !== me.hero) { bs.dataset.h = me.hero; const IA = ICON_ALIAS[me.hero]; bs.firstElementChild.style.backgroundImage = `url(icons/${IA ? IA[0] : 'sup_' + me.hero}.webp)`; $('bGad').style.backgroundImage = `url(icons/${IA ? IA[1] : 'gad_' + me.hero}.webp)`; } // iconos de cada héroe
  bs.firstElementChild.textContent = me.superCharge >= 1 ? '' : Math.round(me.superCharge * 100) + '%';
  const bp = $('bPas'); bp.style.display = me.alive && me.gems > 0 ? 'flex' : 'none'; if (me.gems > 0) bp.textContent = 'PASAR 💎' + me.gems;
  const bg = $('bGad'), gAct = me.shieldT > 0 ? me.shieldT : me.stealthT > 0 ? me.stealthT : 0; // mientras dura el efecto, el botón cuenta los segundos activos
  bg.classList.toggle('act', gAct > 0 && me.gadgetCd > 0); bg.classList.toggle('cd', me.gadgetCd > 0 && !(gAct > 0)); bg.textContent = gAct > 0 && me.gadgetCd > 0 ? gAct.toFixed(1) : me.gadgetCd > 0 ? Math.ceil(me.gadgetCd) + ' s' : ''; bg.title = me.def.gadget.name;
  if (!me.pendingPick && $('picks').classList.contains('on')) $('picks').classList.remove('on');
  if (me.pendingPick && !$('picks').classList.contains('on')) showPicks();
  // palancas visibles
  let hasL = false, hasR = false;
  for (const s of Object.values(input.sticks)) { if (s.role === 'move') { placeStick($('stickL'), s); hasL = true; } else if (s.role === 'atk' || s.role === 'sup') { placeStick($('stickR'), s); hasR = true; } }
  if (!hasL) $('stickL').style.display = 'none'; if (!hasR) $('stickR').style.display = 'none';
  $('atkHint').style.display = hasR ? 'none' : 'flex';
}

function endMatch() {
  const sim = game.sim;
  if (game.replay) { stopMusic(); stopClip(); show('result'); return; }
  const w = sim.winner, me = sim.heroes[0], heroKey = me.hero;
  const place = sim.mode === 'super' ? (sim.place || 1) : 0;
  const res = place ? (place <= 2 ? 'win' : place >= 5 ? 'lose' : 'draw') : w === 0 ? 'win' : w === 1 ? 'lose' : 'draw';
  const delta = place ? [0, 10, 7, 4, 0, -2, -4][place] * (place >= 5 && save.trophies < 50 ? 0 : 1) : res === 'win' ? 8 + (save.trophies < 100 ? 4 : 0) : res === 'lose' ? -(save.trophies < 50 ? 0 : 4) : 0;
  const oldRank = rankOf(save.trophies).name;
  save.trophies = Math.max(0, save.trophies + delta);
  save.heroTro[heroKey] = Math.max(0, (save.heroTro[heroKey] || 0) + delta);
  save.played++; if (res === 'win') save.wins++;
  const m = save.mastery[heroKey] || { kills: 0, gems: 0, wins: 0 };
  m.kills += me.kills; m.gems += me.gemsCollected; if (res === 'win') m.wins++; save.mastery[heroKey] = m;
  // estilo de juego para el rival «Fantasma»
  const st = game.style; const range = me.def.attack.range;
  if (st.n > 300) {
    const md = st.dn ? st.dist / st.dn : range;
    const now = { agr: Math.max(0, Math.min(1, 1.3 - md / range)), bush: Math.max(0, Math.min(1, st.bush / st.n * 2.5)), greed: Math.max(0, Math.min(1, me.gemsCollected / Math.max(1, sim.time / 60) / 4)) };
    const old = save.style || now;
    save.style = { agr: old.agr * .5 + now.agr * .5, bush: old.bush * .5 + now.bush * .5, greed: old.greed * .5 + now.greed * .5 };
  }
  const S = game.st;
  const rw = applyMatch(save, { res, kills: me.kills, delivered: me.delivered, gems: me.gemsCollected, supers: S.supers, upgrades: me.upgrades.length, jumps: S.jumps, hero: heroKey, killers: S.killers, nemesis: !!game.setup.nemesis });
  persist();
  lastReplay = { setup: JSON.parse(JSON.stringify(game.setup)), cmds: game.rec };
  // mejor jugada: la ventana de 8 s con más bajas, entregas y súper del jugador
  { let best = 0, bt = -1; for (const [t] of S.hl) { const sc = S.hl.reduce((a, [t2, p]) => a + (t2 <= t && t2 > t - 240 ? p : 0), 0); if (sc > best) { best = sc; bt = t; } }
    lastReplay.best = best >= 4 ? { from: Math.max(0, bt - 200), to: Math.min(game.rec.length - 1, bt + 50), score: best } : null; }
  $('bBest').style.display = lastReplay.best ? '' : 'none'; $('bClip').style.display = 'none';
  $('resCoins').innerHTML = `<div class="tot">+${rw.total} <img class="ico" src="icons/c_monedas.webp" alt="monedas"> <small>· tienes ${save.coins}</small></div>` + rw.lines.map(([t, n]) => `<span>${esc(t)}</span><b>+${n}</b>`).join('') + (rw.streak >= 2 ? `<div class="stk">🔥 Racha de ${rw.streak} victorias</div>` : '');
  stopMusic();
  $('resT').textContent = place ? (place === 1 ? '¡1.º! ÚLTIMO EN PIE' : `PUESTO ${place}.º de 6`) : res === 'win' ? 'VICTORIA' : res === 'lose' ? 'DERROTA' : 'EMPATE';
  $('resT').style.color = res === 'win' ? '#ffd23a' : res === 'lose' ? '#ff6b6b' : '#ddd';
  const newRank = rankOf(save.trophies).name;
  $('resTro').textContent = `🏆 ${delta >= 0 ? '+' : ''}${delta} · ${save.trophies}` + (newRank !== oldRank ? ` · ¡Nuevo rango: ${newRank}!` : '');
  $('resStats').innerHTML = sim.heroes.map(h => `<span style="color:${h.team === 0 ? '#9fd3ff' : '#ff9b9b'};font-weight:${h.id === 0 ? 800 : 400}">${esc(h.name)} · ${esc(HEROES[h.hero].name)}</span><span>✖ ${h.kills} / ☠ ${h.deaths}</span><span>${sim.mode === 'extraccion' ? `💎 ${h.gemsCollected} · 📦 ${h.delivered} · ` : ''}💥 ${h.dmgDealt.toLocaleString('es-ES')}</span>`).join('');
  const newEmo = EMO_PTS.map((p, i) => i).filter(i => HAS_EMO(heroKey) && heroMastery(heroKey) >= EMO_PTS[i] && (heroMastery(heroKey) - (me.kills * 10 + me.gemsCollected * 3 + (res === 'win' ? 25 : 0))) < EMO_PTS[i]);
  const mm = masteryOf(heroMastery(heroKey));
  $('resExtra').innerHTML = esc(`Maestría de ${HEROES[heroKey].name}: ${mm.name}` + (save.style ? ` · El Fantasma ha aprendido de esta partida.` : '')) + (newEmo.length ? `<div class="emoNew">¡Emote nuevo desbloqueado! ${newEmo.map(i => `<img src="${emoSrc(heroKey, i)}" alt="">`).join('')}</div>` : '');
  show('result');
  if (!sfx(res === 'win' ? 'victoria' : 'derrota', .85)) { tone(res === 'win' ? 523 : 300, .2, 'triangle', .08); setTimeout(() => tone(res === 'win' ? 784 : 220, .35, 'triangle', .08), 180); }
}

function toMenu() { stopMusic(); game = null; renderer.dispose(); show('menu'); drawMenu(); }
$('bPlay').addEventListener('click', () => startMatch(save.tutDone ? newSetup() : tutSetup(), null)); // la primera vez, partida guiada
// ---------- tutorial: primera partida guiada (se ofrece al empezar y se puede repetir desde el menú) ----------
const TUT = [
  { t: 'Mueve el joystick izquierdo para andar', ok: (g, s) => g.tut.moved > 3 },
  { t: 'Dispara: toca ATACAR (apunta solo) o arrastra el joystick derecho para apuntar', ok: (g, s) => g.tut.shots >= 3 },
  { t: 'Ve al centro y recoge un cristal morado de la mina', ok: (g, s) => s.heroes[0].gems > 0 || g.tut.dep },
  { t: 'Llévalo al extractor de tu base (abajo, con luz azul) para que cuente', ok: (g, s) => g.tut.dep },
  { t: '¡Tu súper está cargada! Pulsa el botón de súper', start: (g, s) => { s.heroes[0].superCharge = 1; }, ok: (g, s) => g.tut.sup },
  { t: 'Ahora usa el gadget (botón pequeño)', start: (g, s) => { s.heroes[0].gadgetCd = 0; }, ok: (g, s) => g.tut.gad },
  { t: 'La hierba alta te esconde y las cajas dan mejoras. ¡Gana entregando 15 cristales!', ok: (g, s) => g.tut.tEnd > 6 },
];
function tutSetup() { const s = newSetup(); s.map = 'abierto'; s.mode = 'extraccion'; s.event = null; s.ghost = false; s.nemesis = false; s.tutorial = true; s.diff = 0; return s; }
function tutTick(dt) {
  const g = game; if (!g || !g.tut || g.replay || g.sim.over || !$('hud').classList.contains('on')) { $('tut').classList.remove('on'); return; }
  const s = g.sim, T0 = g.tut, me = s.heroes[0];
  if (T0.last) T0.moved += Math.hypot(me.x - T0.last[0], me.y - T0.last[1]); T0.last = [me.x, me.y];
  const st = TUT[T0.i]; if (!st) { $('tut').classList.remove('on'); return; }
  if (g.loadT > 0 || g.goT > 0) return; // el tutorial empieza tras la cuenta atrás
  if (T0.i === 0 && (T0.w = (T0.w || 0) + dt) < .6) return;
  if (!T0.started) { T0.started = 1; if (st.start) st.start(g, s); $('tutN').textContent = T0.i + 1; $('tutT').textContent = st.t; $('tut').classList.add('on'); T0.shownT = 0; }
  if ((T0.shownT = (T0.shownT || 0) + dt) > 9) $('tut').classList.remove('on'); // se oculta solo a los 9 s
  if (T0.i === TUT.length - 1) T0.tEnd += dt;
  if (st.ok(g, s)) { sfx('mejora', .6); T0.i++; T0.started = 0; if (T0.i >= TUT.length) { save.tutDone = 1; persist(); $('tut').classList.remove('on'); } }
}
for (const ev of ['pointerdown', 'touchstart']) $('tut').addEventListener(ev, e => { e.stopPropagation(); if (e.target.closest('#tutSkip')) return; $('tut').classList.remove('on'); }, { passive: true }); // tocar el aviso lo oculta hasta el siguiente paso
$('tutSkip').addEventListener('click', () => { if (game && game.tut) { game.tut.i = TUT.length; $('tut').classList.remove('on'); } save.tutDone = 1; persist(); });
$('bTut').addEventListener('click', () => startMatch(tutSetup(), null));

$('bAgain').addEventListener('click', () => startMatch(newSetup(), null));
$('bMenu').addEventListener('click', toMenu);
// ---------- ajustes: volumen, volver, salir de la partida, salir del juego ----------
let setPrevSpeed = null;
function volTxt() { $('vMusicT').textContent = $('vMusic').value + ' %'; $('vSfxT').textContent = $('vSfx').value + ' %'; }
function openSettings() {
  volTxt(); $('sNote').textContent = ''; const inMatch = !!game && !game.replay && $('hud').classList.contains('on');
  $('sLeave').style.display = inMatch ? '' : 'none';
  if (inMatch && setPrevSpeed === null) { setPrevSpeed = game.speed; game.speed = 0; } // pausa mientras miras los ajustes
  $('settings').classList.add('on');
}
function closeSettings() { $('settings').classList.remove('on'); if (game && setPrevSpeed !== null) game.speed = setPrevSpeed || 1; setPrevSpeed = null; }
$('exit').addEventListener('click', openSettings);
$('bSet').addEventListener('click', openSettings);
$('sBack').addEventListener('click', closeSettings);
$('settings').addEventListener('click', e => { if (e.target.id === 'settings') closeSettings(); });
$('sLeave').addEventListener('click', () => { setPrevSpeed = null; $('settings').classList.remove('on'); toMenu(); });
$('sQuit').addEventListener('click', () => {
  const C = window.Capacitor; const app = C && C.Plugins && C.Plugins.App;
  if (app && app.exitApp) { app.exitApp(); return; }
  try { window.close(); } catch (e) { }
  setTimeout(() => { $('sNote').textContent = 'En el navegador no se puede cerrar desde el juego: cierra la pestaña. En la app del móvil este botón cierra el juego.'; }, 150);
});
for (const id of ['vMusic', 'vSfx']) $(id).addEventListener('input', volTxt);
try { const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (app) app.addListener('backButton', () => { $('settings').classList.contains('on') ? closeSettings() : openSettings(); }); } catch (e) { } // botón atrás del móvil
$('bRepR').addEventListener('click', () => lastReplay && startMatch(lastReplay.setup, lastReplay));
// ---------- mejor jugada: se reproduce y se graba como vídeo para compartir ----------
let clipRec = null, clipBlob = null;
function startClip() {
  clipBlob = null; try { const cs = $('c').captureStream(30); const types = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm']; const type = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type) return; const ch = []; clipRec = new MediaRecorder(cs, { mimeType: type, videoBitsPerSecond: 4e6 });
    clipRec.ondataavailable = e => e.data.size && ch.push(e.data); clipRec.onstop = () => { clipBlob = new Blob(ch, { type }); $('bClip').style.display = ''; }; clipRec.start(); } catch (e) { clipRec = null; }
}
function stopClip() { if (clipRec && clipRec.state !== 'inactive') clipRec.stop(); clipRec = null; }
$('bBest').addEventListener('click', () => { if (!lastReplay || !lastReplay.best) return; const B = lastReplay.best; startMatch(lastReplay.setup, { ...lastReplay, seek: B.from, stop: B.to }); feed('🎬 Tu mejor jugada', '#ffd23a'); startClip(); });
$('bClip').addEventListener('click', async () => { if (!clipBlob) return; const ext = clipBlob.type.includes('mp4') ? 'mp4' : 'webm'; const f = new File([clipBlob], `galactic-brawl-jugada.${ext}`, { type: clipBlob.type });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Mi mejor jugada en Galactic Brawl' }); return; } } catch (e) { }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
$('bRep').addEventListener('click', () => lastReplay && startMatch(lastReplay.setup, lastReplay));
$('rExit').addEventListener('click', toMenu);
$('rSpd').addEventListener('click', () => { game.speed = game.speed === 1 ? 2 : game.speed === 2 ? 4 : 1; $('rSpd').textContent = game.speed + '×'; });
$('rCam').addEventListener('click', () => { game.focus = (game.focus + 1) % 6; drawMods(); });

$('oMap').innerHTML = '<option value="auto">Según el mapa</option><option value="rand">Aleatorio</option>' + THEME_KEYS.map(k => `<option value="${k}">${esc(THEMES[k].name)}</option>`).join('');
if (save.opts.mapV !== 2) { save.opts.mapV = 2; save.opts.oMap = 'auto'; save.opts.oLay = 'rand'; persist(); }
if (save.opts.oMap) $('oMap').value = save.opts.oMap;
if (save.opts.oLay) $('oLay').value = save.opts.oLay; layTip();
// pantalla de carga -> menú
$('lbar').style.width = '100%';
setTimeout(() => { $('load').style.display = 'none'; show('menu'); drawMenu(); }, 250);
requestAnimationFrame(frame);
document.addEventListener('pointerdown', e => { // sonido de botones y música del menú al primer toque
  audio(); if ($('menu').classList.contains('on')) playMenuMusic();
  const b = e.target.closest('button, .hc, [data-h], [data-c], select'); if (b && !$('hud').classList.contains('on')) sfx('boton', .5, null, .05);
}, true);
window.__gb = { get game() { return game; }, get renderer() { return renderer; }, get preview() { return preview; }, startMatch, newSetup, input };

// ---------- desplegables propios (oscuros, encima de su casilla) en lugar del selector blanco del sistema ----------
{
  const css = document.createElement('style');
  css.textContent = `select{pointer-events:none}
#dd{position:fixed;z-index:200;display:none;background:#121735f7;border:1px solid #4a5490;border-radius:12px;box-shadow:0 10px 30px #000a;overflow-y:auto;overscroll-behavior:contain;padding:4px;font:600 15px Inter,system-ui,sans-serif;color:#e8ecff}
#dd.on{display:block}#dd .o{padding:9px 12px;border-radius:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
#dd .o.sel{background:#2c3a8a;color:#fff}#dd .o:active,#dd .o:hover{background:#26306a}#dd .g{padding:8px 12px 4px;font-size:12px;color:#8f9bd6;text-transform:uppercase;letter-spacing:.06em}
#ddBack{position:fixed;inset:0;z-index:199;display:none}#ddBack.on{display:block}`;
  document.head.appendChild(css);
  const back = document.createElement('div'); back.id = 'ddBack'; document.body.appendChild(back);
  const dd = document.createElement('div'); dd.id = 'dd'; document.body.appendChild(dd);
  let cur = null;
  const close = () => { dd.classList.remove('on'); back.classList.remove('on'); cur = null; };
  back.addEventListener('pointerdown', e => { e.preventDefault(); close(); });
  const open = sel => {
    cur = sel; dd.innerHTML = '';
    const add = (o) => { const d = document.createElement('div'); d.className = 'o' + (o.value === sel.value ? ' sel' : ''); d.textContent = o.textContent; d.onclick = () => { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.dispatchEvent(new Event('input', { bubbles: true })); } tone(700, .04, 'triangle', .04); close(); }; dd.appendChild(d); };
    for (const ch of sel.children) { if (ch.tagName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'g'; g.textContent = ch.label; dd.appendChild(g); for (const o of ch.children) if (!o.hidden && !o.disabled) add(o); } else if (!ch.hidden && !ch.disabled) add(ch); }
    const r = sel.getBoundingClientRect(), vh = innerHeight, below = vh - r.bottom - 8, above = r.top - 8;
    dd.style.left = Math.max(6, Math.min(r.left, innerWidth - Math.max(r.width, 160) - 6)) + 'px'; dd.style.minWidth = r.width + 'px'; dd.style.maxWidth = Math.max(r.width, Math.min(360, innerWidth - 12)) + 'px';
    dd.classList.add('on'); back.classList.add('on');
    const h = dd.scrollHeight;
    if (h <= below || below >= above) { dd.style.top = (r.bottom + 4) + 'px'; dd.style.bottom = 'auto'; dd.style.maxHeight = Math.max(120, below) + 'px'; }
    else { dd.style.top = 'auto'; dd.style.bottom = (vh - r.top + 4) + 'px'; dd.style.maxHeight = Math.max(120, above) + 'px'; }
    const s = dd.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
  };
  const hitSel = e => { for (const sel of document.querySelectorAll('select')) { if (sel.disabled || !sel.offsetParent) continue; const r = sel.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return sel; } return null; };
  let down = null; // el select no recibe toques: miramos si el dedo cayó encima de uno; se abre al soltar si no fue un deslizamiento
  document.addEventListener('pointerdown', e => { down = cur || e.target.closest('#dd') ? null : { sel: hitSel(e), x: e.clientX, y: e.clientY }; }, true);
  document.addEventListener('pointerup', e => { const d = down; down = null; if (!d || !d.sel || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return; if (hitSel(e) === d.sel) { e.preventDefault(); open(d.sel); } }, true);
  document.addEventListener('click', e => { if (e.isTrusted && hitSel(e)) { e.preventDefault(); e.stopPropagation(); } }, true); // las etiquetas <label> abrirían el selector del sistema
  document.addEventListener('mousedown', e => { if (hitSel(e)) e.preventDefault(); }, true);
  addEventListener('resize', close);
}
