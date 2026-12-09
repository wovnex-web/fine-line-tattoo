// Utilidades del panel: sesión con usuario/contraseña y guardado de archivos.
// Guarda en GitHub si hay GITHUB_TOKEN (en Vercel); si no, en la carpeta local (pruebas).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIAS = 7; // la sesión dura una semana

function env(n) { return process.env[n] || ''; }

function firma(texto) {
  return crypto.createHmac('sha256', env('PANEL_SECRET')).update(texto).digest('hex');
}

function iguales(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function crearSesion() {
  const caduca = Date.now() + DIAS * 864e5;
  return caduca + '.' + firma(String(caduca));
}

function leerCookie(req, nombre) {
  const c = req.headers.cookie || '';
  const m = c.split(/;\s*/).find(p => p.startsWith(nombre + '='));
  return m ? decodeURIComponent(m.slice(nombre.length + 1)) : '';
}

function sesionValida(req) {
  if (!env('PANEL_SECRET')) return false;
  const [caduca, f] = leerCookie(req, 'panel').split('.');
  return !!caduca && !!f && Number(caduca) > Date.now() && iguales(f, firma(caduca));
}

function cookie(req, valor, maxAge) {
  const seguro = (req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  return `panel=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${seguro}`;
}

function exigirSesion(req, res) {
  if (sesionValida(req)) return true;
  res.status(401).json({ error: 'Tienes que iniciar sesión' });
  return false;
}

// ---- guardado ----
const usaGitHub = () => !!env('GITHUB_TOKEN');

async function gh(metodo, ruta, cuerpo) {
  const r = await fetch(`https://api.github.com/repos/${env('GITHUB_REPO')}/contents/${ruta}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${env('GITHUB_TOKEN')}`, Accept: 'application/vnd.github+json', 'User-Agent': 'panel-web' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (r.status === 404 && metodo === 'GET') return null;
  if (!r.ok) throw new Error('GitHub respondió ' + r.status);
  return r.json();
}

function rutaSegura(rel) {
  const p = path.normalize(path.join(ROOT, rel));
  if (!p.startsWith(ROOT + path.sep)) throw new Error('Ruta no permitida');
  return p;
}

async function leerArchivo(rel) {
  if (usaGitHub()) {
    const rama = env('GITHUB_BRANCH') || 'main';
    const f = await gh('GET', `${rel}?ref=${rama}`);
    return f ? Buffer.from(f.content, 'base64').toString('utf8') : null;
  }
  return fs.readFileSync(rutaSegura(rel), 'utf8');
}

async function escribirArchivo(rel, base64, mensaje) {
  if (usaGitHub()) {
    const rama = env('GITHUB_BRANCH') || 'main';
    const actual = await gh('GET', `${rel}?ref=${rama}`);
    await gh('PUT', rel, { message: mensaje, content: base64, branch: rama, sha: actual ? actual.sha : undefined });
    return;
  }
  const p = rutaSegura(rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, Buffer.from(base64, 'base64'));
}

module.exports = { env, iguales, crearSesion, cookie, exigirSesion, sesionValida, leerArchivo, escribirArchivo, usaGitHub };
