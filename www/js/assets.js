// Carga de modelos por demanda, compartida entre menú y partida.
const FILES = {
  "titan": "glb_titan.js",
  "vigia": "glb_vigia.js",
  "sombra": "glb_sombra.js",
  "bush_alien": "glb_bush2.js",
  "colmena": "glb_colmena.js",
  "extractor": "glb_mapa.js",
  "mina": "glb_mapa.js",
  "ancla": "glb_ancla.js",
  "planta_purpura": "glb_planta2.js",
  "voltio": "glb_voltio.js",
  "iman": "glb_iman.js",
  "tree_base": "glb_trees.js",
  "tree_hielo": "glb_trees.js",
  "tree_marte": "glb_trees.js",
  "tree_azork": "glb_trees.js",
  "tree_fabrica": "glb_trees.js",
  "tree_neon": "glb_trees.js",
  "planta_hielo": "glb_bush5.js",
  "tele": "glb_tele.js",
  "bush_base": "glb_bush.js",
  "chispa": "glb_chispa.js",
  "sombra_carmesi": "glb_sombra_carmesi.js",
  "tejedora": "glb_tejedora.js",
  "medica": "glb_medica.js",
  "planta_hielo2": "glb_bush8.js",
  "coloso_halloween": "glb_coloso_halloween.js",
  "prop_nave": "glb_props.js",
  "prop_alien": "glb_props.js",
  "zyrr": "glb_zyrr.js",
  "torreta": "glb_torreta.js",
  "planta_verde": "glb_bush4.js",
  "planta_mov": "glb_bush4.js",
  "bastion_verano": "glb_bastion_verano.js",
  "sombra_espectral": "glb_sombra_espectral.js",
  "garra": "glb_garra.js",
  "muro_muralla": "glb_muro.js",
  "arbol_ancho": "glb_bosque.js",
  "bambu": "glb_bosque.js",
  "tocon": "glb_bosque.js",
  "sacos": "glb_bosque.js",
  "plantas_bajas": "glb_bosque.js",
  "arbol_ramas": "glb_bosque.js",
  "dron": "glb_dron.js",
  "riel": "glb_riel.js",
  "vega": "glb_vega.js",
  "pad": "glb_pad.js",
  "mina2": "glb_mina2.js",
  "cerrojo": "glb_cerrojo.js",
  "planta_neon": "glb_bush6.js",
  "muralla": "glb_muralla.js",
  "planta_marte": "glb_bush7.js",
  "planta_alien": "glb_bush3.js",
  "prop_robot": "glb_props2.js",
  "trueno": "glb_trueno.js",
  "roca_lava": "glb_volcan.js",
  "bastion": "glb_bastion.js",
  "coloso": "glb_coloso.js",
  "optica": "glb_optica.js",
  "brasa": "glb_brasa.js",
  "sombra_dorada": "glb_sombra_dorada.js",
  "espora": "glb_espora.js",
  "vega_navidad": "glb_vega_navidad.js",
  "acida": "glb_acida.js",
  "cuchilla": "glb_cuchilla.js",
  "aguijon": "glb_aguijon.js"
};
const pending = new Map();
export function loadModels(names, progress = () => {}) {
  const files = [...new Set(names.map(n => FILES[n]).filter(Boolean))];
  let done = 0;
  return Promise.all(files.map(file => {
    if (!pending.has(file)) {
      const job = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'js/' + file; s.async = true;
        s.onload = () => { s.remove(); resolve(); };
        s.onerror = () => { s.remove(); reject(new Error('No se pudo cargar ' + file)); };
        document.head.appendChild(s);
      });
      pending.set(file, job);
      job.catch(() => pending.delete(file));
    }
    return pending.get(file).then(() => progress(++done, files.length));
  }));
}
export function arenaModels(theme, mode) {
  const b = theme.bush || {}, t = theme.trees || {}, m = theme.tileGLB || {};
  return ['dron', 'pad', 'tele', 'torreta', 'muro_muralla', 'extractor', 'mina2',
    ...(mode === 'titan' ? ['titan'] : []), theme.props2, b.model, b.model2,
    t.model, t.model2, t.model3, m.metal, m.metalSolo, m.wall, ...[].concat(m.tree || [])].filter(Boolean);
}
