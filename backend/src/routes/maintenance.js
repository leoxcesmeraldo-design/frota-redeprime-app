const express = require('express');
const pool = require('../../db/pool');
const { mapMaintenance } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const SELECT_JOINED = `
  SELECT m.*, v.placa AS vehicle_placa, v.modelo AS vehicle_modelo
  FROM maintenance m JOIN vehicles v ON v.id = m.vehicle_id
`;

function validateBody(body) {
  const { vehicleId, tipo, data } = body || {};
  if (!vehicleId || !tipo || !data) return 'Informe veículo, tipo e data.';
  return null;
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${SELECT_JOINED} ORDER BY m.data DESC`);
    res.json(rows.map(mapMaintenance));
  } catch (e) { next(e); }
});

// Registering a new maintenance entry is comum-accessible (day-to-day operation).
router.post('/', async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const { rows } = await pool.query(
      `INSERT INTO maintenance (vehicle_id, tipo, data, km, oficina, valor, proxima_troca_km, obs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [b.vehicleId, b.tipo, b.data, b.km ?? null, b.oficina || null, b.valor ?? null,
       b.proximaTrocaKm ?? null, b.obs || null]
    );
    if (b.km) {
      await pool.query('UPDATE vehicles SET km_atual = $1, updated_at = now() WHERE id = $2', [b.km, b.vehicleId]);
    }
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE m.id = $1`, [rows[0].id]);
    res.status(201).json(mapMaintenance(full[0]));
  } catch (e) { next(e); }
});

// Editing/deleting an already-saved maintenance entry is admin-only.
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const { rows } = await pool.query(
      `UPDATE maintenance SET vehicle_id=$1, tipo=$2, data=$3, km=$4, oficina=$5, valor=$6,
         proxima_troca_km=$7, obs=$8, updated_at=now() WHERE id=$9 RETURNING id`,
      [b.vehicleId, b.tipo, b.data, b.km ?? null, b.oficina || null, b.valor ?? null,
       b.proximaTrocaKm ?? null, b.obs || null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Manutenção não encontrada.' });
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE m.id = $1`, [rows[0].id]);
    res.json(mapMaintenance(full[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM maintenance WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
