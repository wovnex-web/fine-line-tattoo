// POST /api/login  {usuario, password}  → crea la sesión
const { env, iguales, crearSesion, cookie } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (!env('PANEL_USUARIO') || !env('PANEL_PASSWORD') || !env('PANEL_SECRET'))
    return res.status(500).json({ error: 'El panel no está configurado' });
  const { usuario = '', password = '' } = req.body || {};
  const ok = iguales(usuario.trim().toLowerCase(), env('PANEL_USUARIO').toLowerCase()) && iguales(password, env('PANEL_PASSWORD'));
  if (!ok) {
    await new Promise(r => setTimeout(r, 800)); // frena a quien pruebe contraseñas a lo loco
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  }
  res.setHeader('Set-Cookie', cookie(req, crearSesion(), 7 * 86400));
  res.status(200).json({ ok: true });
};
