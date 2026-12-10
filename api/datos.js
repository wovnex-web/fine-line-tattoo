// GET  /api/datos → contenido actual de la web
// POST /api/datos {datos} → guarda el contenido (la web se actualiza sola)
const { exigirSesion, leerArchivo, escribirArchivo, usaGitHub } = require('./_lib');
const { traducir } = require('./_traducir');
const RUTA = 'content/datos.json';

module.exports = async (req, res) => {
  if (!exigirSesion(req, res)) return;
  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(JSON.parse(await leerArchivo(RUTA)));
    }
    if (req.method === 'POST') {
      const datos = (req.body || {}).datos;
      if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return res.status(400).json({ error: 'Datos no válidos' });
      let viejo = null;
      try { viejo = JSON.parse(await leerArchivo(RUTA)); } catch {}
      await traducir(datos, viejo); // el inglés se traduce solo
      const texto = JSON.stringify(datos, null, 2) + '\n';
      if (texto.length > 200000) return res.status(400).json({ error: 'Demasiado contenido' });
      await escribirArchivo(RUTA, Buffer.from(texto).toString('base64'), 'Cambios desde el panel');
      return res.status(200).json({ ok: true, publicado: usaGitHub(), datos });
    }
    res.status(405).json({ error: 'Método no permitido' });
  } catch (e) {
    res.status(500).json({ error: 'No se pudo guardar: ' + e.message });
  }
};
