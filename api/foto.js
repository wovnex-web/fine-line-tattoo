// POST /api/foto {nombre, base64} → sube una foto a img/subidas y devuelve su ruta
const { exigirSesion, escribirArchivo } = require('./_lib');
const TIPOS = { jpg: 'jpg', jpeg: 'jpg', png: 'png', webp: 'webp' };

module.exports = async (req, res) => {
  if (!exigirSesion(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  try {
    const { nombre = 'foto.jpg', base64 = '' } = req.body || {};
    const ext = TIPOS[(nombre.split('.').pop() || '').toLowerCase()];
    if (!ext) return res.status(400).json({ error: 'Solo fotos JPG, PNG o WEBP' });
    if (!base64 || base64.length > 4e6) return res.status(400).json({ error: 'La foto es demasiado grande' });
    const limpio = nombre.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'foto';
    const ruta = `img/subidas/${Date.now()}-${limpio}.${ext}`;
    await escribirArchivo(ruta, base64, 'Foto nueva desde el panel');
    res.status(200).json({ ok: true, ruta });
  } catch (e) {
    res.status(500).json({ error: 'No se pudo subir la foto: ' + e.message });
  }
};
