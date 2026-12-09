// POST /api/login  {usuario, password}  → crea la sesión
const { env, iguales, crearSesion, cookie } = require('./_lib');

// Límite de intentos: 5 fallos seguidos desde la misma conexión → bloqueo de 15 minutos
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;
const fallos = new Map(); // ip → { n, hasta }

function ipDe(req) {
  const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xf || (req.socket && req.socket.remoteAddress) || 'desconocida';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  if (!env('PANEL_USUARIO') || !env('PANEL_PASSWORD') || !env('PANEL_SECRET'))
    return res.status(500).json({ error: 'El panel no está configurado' });

  const ip = ipDe(req), ahora = Date.now();
  let f = fallos.get(ip);
  if (f && f.hasta && f.hasta <= ahora) { fallos.delete(ip); f = null; }
  if (f && f.hasta) {
    const min = Math.ceil((f.hasta - ahora) / 60000);
    return res.status(429).json({ error: `Demasiados intentos fallidos. Vuelve a probar en ${min} minuto${min === 1 ? '' : 's'}.` });
  }

  const { usuario = '', password = '' } = req.body || {};
  const ok = iguales(usuario.trim().toLowerCase(), env('PANEL_USUARIO').toLowerCase()) && iguales(password, env('PANEL_PASSWORD'));
  if (!ok) {
    await new Promise(r => setTimeout(r, 800)); // frena a quien pruebe contraseñas a lo loco
    f = f || { n: 0, hasta: 0 };
    f.n++;
    if (f.n >= MAX_FALLOS) f.hasta = ahora + BLOQUEO_MS;
    fallos.set(ip, f);
    if (fallos.size > 5000) fallos.delete(fallos.keys().next().value);
    if (f.hasta) return res.status(429).json({ error: 'Demasiados intentos fallidos. Vuelve a probar en 15 minutos.' });
    const quedan = MAX_FALLOS - f.n;
    return res.status(401).json({ error: quedan === 1 ? "Usuario o contraseña incorrectos. Te queda 1 intento." : `Usuario o contraseña incorrectos. Te quedan ${quedan} intentos.` });
  }
  fallos.delete(ip);
  res.setHeader('Set-Cookie', cookie(req, crearSesion(), 7 * 86400));
  res.status(200).json({ ok: true });
};
