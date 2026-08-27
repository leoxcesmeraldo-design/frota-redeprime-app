const express = require('express');
const pool = require('../../db/pool');
const { mapDriver } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM drivers ORDER BY nome ASC');
    res.json(rows.map(mapDriver));
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM drivers WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Motorista não encontrado.' });
    res.json(mapDriver(rows[0]));
  } catch (e) { next(e); }
});

function validateBody(body) {
  const { nome, cnh } = body || {};
  if (!nome || !cnh) return 'Informe nome e CNH.';
  return null;
}

router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const { rows } = await pool.query(
      `INSERT INTO drivers (nome, cnh, categoria, cargo, cargo_outro, telefone, ativo)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [b.nome, b.cnh, b.categoria || null, b.cargo || null, b.cargoOutro || null,
       b.telefone || null, b.ativo !== undefined ? !!b.ativo : true]
    );
    res.status(201).json(mapDriver(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const { rows } = await pool.query(
      `UPDATE drivers SET nome=$1, cnh=$2, categoria=$3, cargo=$4, cargo_outro=$5,
         telefone=$6, ativo=$7, updated_at=now() WHERE id=$8 RETURNING *`,
      [b.nome, b.cnh, b.categoria || null, b.cargo || null, b.cargoOutro || null,
       b.telefone || null, b.ativo !== undefined ? !!b.ativo : true, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Motorista não encontrado.' });
    res.json(mapDriver(rows[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      'SELECT COUNT(*)::int AS n FROM usages WHERE driver_id = $1 OR novo_motorista_id = $1',
      [id]
    );
    if (rows[0].n) {
      return res.status(409).json({ error: 'Não é possível excluir: há registros de uso vinculados a este motorista.' });
    }
    await pool.query('DELETE FROM drivers WHERE id = $1', [id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
