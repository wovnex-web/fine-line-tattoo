// Servidor para probar en local la web y el panel (hace lo mismo que Vercel).
// Uso: node dev-server.js   → http://localhost:5520  (panel en /admin)
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = 5530;

// Lee .env.local (usuario, contraseña y clave del panel para pruebas)
const envFile = path.join(ROOT, '.env.local');
if (fs.existsSync(envFile)) {
  for (const l of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function enviar(res, codigo, cabeceras, cuerpo) {
  res.writeHead(codigo, cabeceras);
  for (let i = 0; i < cuerpo.length; i += 32768) res.write(cuerpo.subarray(i, i + 32768)); // en trozos
  res.end();
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  // API: carga la función de /api igual que Vercel
  if (url.pathname.startsWith('/api/')) {
    const nombre = url.pathname.slice(5).replace(/[^a-z]/g, '');
    const archivo = path.join(ROOT, 'api', nombre + '.js');
    if (!nombre || nombre.startsWith('_') || !fs.existsSync(archivo)) return enviar(res, 404, {}, Buffer.from('No existe'));
    let cuerpo = '';
    req.on('data', c => { cuerpo += c; });
    req.on('end', async () => {
      try { req.body = cuerpo ? JSON.parse(cuerpo) : {}; } catch { req.body = {}; }
      const cab = {};
      const r = {
        setHeader: (k, v) => { cab[k] = v; },
        status(c) { this.codigo = c; return this; },
        json(o) { cab['Content-Type'] = 'application/json'; enviar(res, this.codigo || 200, cab, Buffer.from(JSON.stringify(o))); },
      };
      try { await require(archivo)(req, r); } catch (e) { console.error(e); enviar(res, 500, {}, Buffer.from('Error')); }
    });
    return;
  }
  // Archivos de la web
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const p = path.normalize(path.join(ROOT, rel));
  if (!p.startsWith(ROOT) || path.basename(p).startsWith('.') || !fs.existsSync(p) || fs.statSync(p).isDirectory())
    return enviar(res, 404, {}, Buffer.from('No encontrado'));
  enviar(res, 200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }, fs.readFileSync(p));
}).listen(PORT, () => console.log('Web en http://localhost:' + PORT + '  ·  panel en http://localhost:' + PORT + '/admin/'));
