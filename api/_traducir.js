// Traduce al inglés lo que se ha cambiado en español al guardar desde el panel.
// Los nombres de artistas y palabras fijas (walk-in, flash, fine line...) no se traducen.

const FIJAS = ['Fine Line Tattoo Gallery', 'Fine Line Tattoo', 'Tattoo Gallery', 'Fine line', 'Walk-ins', 'Walk-in',
  'Flash', 'Lettering', 'Black & grey', 'Black and grey', 'Blackwork', 'Dotwork', 'Healing', 'Portfolio',
  'WhatsApp', 'Instagram', 'Google', 'Valencia'];

function protegerCon(nombres) {
  const lista = [...new Set([...FIJAS, ...nombres.filter(Boolean)])].sort((a, b) => b.length - a.length);
  const re = lista.length ? new RegExp('(?<![\\p{L}\\p{N}])(' + lista.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null;
  return texto => {
    const guardadas = [];
    // enlaces [texto](#seccion): el destino no se toca, el texto sí se traduce
    let t = String(texto).replace(/\]\((#[\w-]+|https?:\/\/[^)\s]+)\)/g, m => { guardadas.push(m.slice(1)); return `] ZQX${guardadas.length - 1}`; });
    if (re) t = t.replace(re, m => { guardadas.push(m); return `ZQX${guardadas.length - 1}`; });
    return { t, volver: s => s.replace(/ZQX\s?(\d+)/g, (_, n) => guardadas[+n] ?? '').replace(/\]\s+\(/g, '](') };
  };
}

async function traducirUno(texto, proteger) {
  if (!texto || !String(texto).trim()) return '';
  const { t, volver } = proteger(texto);
  if (!/\p{L}/u.test(t.replace(/ZQX\d+/g, ''))) return volver(t); // solo nombres o números: se deja igual
  const ctrl = new AbortController(); const reloj = setTimeout(() => ctrl.abort(), 5000);
  try {
    const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t&q=' + encodeURIComponent(t);
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return volver(j[0].map(x => x[0]).join(''));
  } finally { clearTimeout(reloj); }
}

// datos: lo nuevo. viejo: lo que había guardado. Rellena los campos en inglés de lo que haya cambiado.
async function traducir(datos, viejo) {
  viejo = viejo || {};
  const proteger = protegerCon((datos.artistas || []).map(a => a.nombre));
  const tareas = [];
  const pedir = (es, esViejo, enActual, guardar) => {
    if (!es || !String(es).trim()) { guardar(''); return; }
    if (es === esViejo && enActual) return; // no ha cambiado
    tareas.push(async () => { try { guardar(await traducirUno(es, proteger)); } catch (e) { console.error("No se pudo traducir:", e.message); if (!enActual) guardar(es); } });
  };

  const tv = viejo.textos || {};
  for (const k in (datos.textos || {})) {
    const o = datos.textos[k]; if (!o) continue;
    pedir(o.es, (tv[k] || {}).es, o.en, v => { o.en = v; });
  }
  const artViejos = {}; (viejo.artistas || []).forEach(a => { artViejos[a.nombre] = a; });
  (datos.artistas || []).forEach(a => {
    const v = artViejos[a.nombre] || {};
    pedir(a.estilo, v.estilo, a.estilo_en, x => { a.estilo_en = x; });
    pedir(a.etiqueta, v.etiqueta, a.etiqueta_en, x => { a.etiqueta_en = x; });
  });
  const hv = viejo.horario || [];
  (datos.horario || []).forEach((h, i) => {
    const v = hv.find(x => x.dias === h.dias) || hv[i] || {};
    pedir(h.dias, v.dias, h.dias_en, x => { h.dias_en = x; });
    pedir(h.horas, v.horas, h.horas_en, x => { h.horas_en = x; });
  });
  if (datos.promo) {
    const pv = viejo.promo || {}, P = datos.promo;
    pedir(P.titulo, pv.titulo, P.titulo_en, x => { P.titulo_en = x; });
    pedir(P.texto, pv.texto, P.texto_en, x => { P.texto_en = x; });
    pedir(P.boton, pv.boton, P.boton_en, x => { P.boton_en = x; });
  }
  const fqv = viejo.faq || [];
  (datos.faq || []).forEach((q, i) => {
    const v = fqv.find(x => x.p === q.p) || fqv[i] || {};
    pedir(q.p, v.p, q.p_en, x => { q.p_en = x; });
    pedir(q.r, v.r, q.r_en, x => { q.r_en = x; });
  });
  const tjv = viejo.tarjetas || [];
  (datos.tarjetas || []).forEach((t, i) => {
    const v = tjv.find(x => x.nombre === t.nombre) || tjv[i] || {};
    pedir(t.nombre, v.nombre, t.nombre_en, x => { t.nombre_en = x; });
    pedir(t.precio, v.precio, t.precio_en, x => { t.precio_en = x; });
    pedir(t.texto, v.texto, t.texto_en, x => { t.texto_en = x; });
  });
  if (datos.aviso) pedir(datos.aviso.es, (viejo.aviso || {}).es, datos.aviso.en, x => { datos.aviso.en = x; });
  if (datos.cinta && Array.isArray(datos.cinta.es)) {
    const antes = JSON.stringify((viejo.cinta || {}).es || []);
    if (antes !== JSON.stringify(datos.cinta.es) || !(datos.cinta.en || []).length) {
      const en = datos.cinta.es.slice(); datos.cinta.en = en;
      datos.cinta.es.forEach((w, i) => tareas.push(async () => { try { en[i] = await traducirUno(w, proteger); } catch {} }));
    }
  }

  // de 6 en 6 para no saturar
  for (let i = 0; i < tareas.length; i += 6) await Promise.all(tareas.slice(i, i + 6).map(f => f()));
  return tareas.length;
}

module.exports = { traducir };
