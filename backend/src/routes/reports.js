const express = require('express');
const pool = require('../../db/pool');
const { mapUsage, mapVehicle } = require('../../db/mappers');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const SELECT_JOINED_USAGES = `
  SELECT u.*, d.nome AS driver_nome, v.placa AS vehicle_placa, v.modelo AS vehicle_modelo,
         nm.nome AS novo_motorista_nome
  FROM usages u
  JOIN drivers d ON d.id = u.driver_id
  JOIN vehicles v ON v.id = u.vehicle_id
  LEFT JOIN drivers nm ON nm.id = u.novo_motorista_id
`;

router.get('/usages', async (req, res, next) => {
  try {
    const { driverId, vehicleId, from, to } = req.query;
    const clauses = [];
    const params = [];
    let i = 1;
    if (driverId) { clauses.push(`u.driver_id = $${i++}`); params.push(driverId); }
    if (vehicleId) { clauses.push(`u.vehicle_id = $${i++}`); params.push(vehicleId); }
    if (from) { clauses.push(`u.inicio >= $${i++}`); params.push(from); }
    if (to) { clauses.push(`u.inicio <= $${i++}`); params.push(to); }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await pool.query(`${SELECT_JOINED_USAGES} ${where} ORDER BY u.inicio ASC`, params);
    res.json(rows.map(mapUsage));
  } catch (e) { next(e); }
});

// Summary numbers for the Painel (dashboard) tab.
router.get('/dashboard', async (req, res, next) => {
  try {
    const [vehiclesRes, driversRes, usageCountsRes, recentesRes, vehiclesFullRes, lastOilRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ativo)::int AS ativos FROM vehicles'),
      pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE ativo)::int AS ativos FROM drivers'),
      pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE fim IS NULL)::int AS aberto FROM usages"),
      pool.query(`${SELECT_JOINED_USAGES} ORDER BY u.inicio DESC LIMIT 8`),
      pool.query('SELECT * FROM vehicles'),
      pool.query(`SELECT DISTINCT ON (vehicle_id) * FROM maintenance WHERE tipo = 'Troca de óleo' ORDER BY vehicle_id, data DESC`),
    ]);

    const OIL_ALERT_KM = 1000;
    const lastOilMap = Object.fromEntries(lastOilRes.rows.map(m => [m.vehicle_id, m]));
    const alerts = [];
    for (const v of vehiclesFullRes.rows.map(mapVehicle)) {
      const last = lastOilMap[v.id];
      if (!last || !v.kmAtual || last.proxima_troca_km == null) continue;
      const remainingKm = last.proxima_troca_km - v.kmAtual;
      if (remainingKm <= OIL_ALERT_KM) {
        alerts.push({ vehicleId: v.id, placa: v.placa, modelo: v.modelo, remainingKm });
      }
    }

    res.json({
      vehiclesTotal: vehiclesRes.rows[0].total, vehiclesAtivos: vehiclesRes.rows[0].ativos,
      driversTotal: driversRes.rows[0].total, driversAtivos: driversRes.rows[0].ativos,
      usoTotal: usageCountsRes.rows[0].total, usoAberto: usageCountsRes.rows[0].aberto,
      recentes: recentesRes.rows.map(mapUsage),
      alerts,
    });
  } catch (e) { next(e); }
});

module.exports = router;
