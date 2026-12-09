// GET /api/sesion → dice si hay sesión iniciada
const { sesionValida } = require('./_lib');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: sesionValida(req) });
};
