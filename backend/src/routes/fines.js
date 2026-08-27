const express = require('express');
const pool = require('../../db/pool');
const { mapFine } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { findUsageAtTime } = require('../lib/driverAtTime');

const router = express.Router();
router.use(requireAuth);

const SELECT_JOINED = `
  SELECT f.*, v.placa AS vehicle_placa, v.modelo AS vehicle_modelo,
         d.nome AS driver_nome, ru.nome AS registered_by_nome
  FROM fines f
  JOIN vehicles v ON v.id = f.vehicle_id
  LEFT JOIN drivers d ON d.id = f.driver_id
  LEFT JOIN users ru ON ru.id = f.registered_by_id
`;

function validateBody(body) {
  const { vehicleId, dataHora, infracao } = body || {};
  if (!vehicleId || !dataHora || !infracao) return 'Informe veículo, data/hora e infração.';
  return null;
}

// GET /api/fines/lookup?vehicleId=...&when=ISO — the "Consultar condutor responsável"
// search: given a vehicle and a point in time, who was driving it? This is the core of
// what was asked for — searching, not just registering.
router.get('/lookup', async (req, res, next) => {
  try {
    const { vehicleId, when } = req.query;
    if (!vehicleId || !when) return res.status(400).json({ error: 'Informe veículo e data/hora.' });
    const usage = await findUsageAtTime(vehicleId, when);
    if (!usage) return res.json({ found: false });
    res.json({
      found: true,
      driverId: usage.driver_id,
      driverNome: usage.driver_nome,
      usageId: usage.id,
      inicio: usage.inicio,
      fim: usage.fim,
    });
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try {
    const { vehicleId, driverId, status, from, to } = req.query;
    const clauses = [];
    const params = [];
    let i = 1;
    if (vehicleId) { clauses.push(`f.vehicle_id = $${i++}`); params.push(vehicleId); }
    if (driverId) { clauses.push(`f.driver_id = $${i++}`); params.push(driverId); }
    if (status) { clauses.push(`f.status = $${i++}`); params.push(status); }
    if (from) { clauses.push(`f.data_hora >= $${i++}`); params.push(from); }
    if (to) { clauses.push(`f.data_hora <= $${i++}`); params.push(to); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await pool.query(`${SELECT_JOINED} ${where} ORDER BY f.data_hora DESC`, params);
    res.json(rows.map(mapFine));
  } catch (e) { next(e); }
});

// Registering a fine is comum-accessible. The driver is auto-identified from the vehicle's
// usage history at that date/time (same lookup as /lookup above), but can be overridden.
router.post('/', async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;

    let driverId = b.driverId !== undefined ? b.driverId : null;
    if (driverId === null) {
      const usage = await findUsageAtTime(b.vehicleId, b.dataHora);
      driverId = usage ? usage.driver_id : null;
    }

    const { rows } = await pool.query(
      `INSERT INTO fines (vehicle_id, data_hora, driver_id, infracao, orgao, pontos, valor, status, obs, registered_by_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [b.vehicleId, b.dataHora, driverId, b.infracao, b.orgao || null, b.pontos ?? null,
       b.valor ?? null, b.status || 'Pendente', b.obs || null, req.user.id]
    );
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE f.id = $1`, [rows[0].id]);
    res.status(201).json(mapFine(full[0]));
  } catch (e) { next(e); }
});

// Editing/deleting an already-saved fine is admin-only.
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;
    const { rows } = await pool.query(
      `UPDATE fines SET vehicle_id=$1, data_hora=$2, driver_id=$3, infracao=$4, orgao=$5,
         pontos=$6, valor=$7, status=$8, obs=$9, updated_at=now() WHERE id=$10 RETURNING id`,
      [b.vehicleId, b.dataHora, b.driverId ?? null, b.infracao, b.orgao || null,
       b.pontos ?? null, b.valor ?? null, b.status || 'Pendente', b.obs || null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Multa não encontrada.' });
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE f.id = $1`, [rows[0].id]);
    res.json(mapFine(full[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM fines WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
