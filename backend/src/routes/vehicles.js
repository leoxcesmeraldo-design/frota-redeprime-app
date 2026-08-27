const express = require('express');
const pool = require('../../db/pool');
const { mapVehicle } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM vehicles ORDER BY placa ASC');
    res.json(rows.map(mapVehicle));
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM vehicles WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Veículo não encontrado.' });
    res.json(mapVehicle(rows[0]));
  } catch (e) { next(e); }
});

function validateBody(body) {
  const { placa, tipo, marca, modelo, propriedade } = body || {};
  if (!placa || !tipo || !marca || !modelo || !propriedade) {
    return 'Informe placa, tipo, marca, modelo e propriedade.';
  }
  if (propriedade !== 'Proprio' && propriedade !== 'Alugado') {
    return 'Propriedade inválida.';
  }
  return null;
}

// Only admins manage the vehicle registry — enforced here, not just in the UI.
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;

    const dup = await pool.query('SELECT 1 FROM vehicles WHERE placa = $1', [b.placa]);
    if (dup.rows.length) return res.status(409).json({ error: 'Já existe um veículo cadastrado com essa placa.' });

    const { rows } = await pool.query(
      `INSERT INTO vehicles
         (placa, tipo, marca, marca_outra, modelo, modelo_outro, ano, cor, propriedade, ativo,
          km_atual, intervalo_oleo_km, avarias, avaria_outro, avaria_obs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [b.placa, b.tipo, b.marca, b.marcaOutra || null, b.modelo, b.modeloOutro || null,
       b.ano || null, b.cor || null, b.propriedade, b.ativo !== undefined ? !!b.ativo : true,
       b.kmAtual ?? null, b.intervaloOleoKm ?? 10000, b.avarias || [], b.avariaOutro || null, b.avariaObs || null]
    );
    res.status(201).json(mapVehicle(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const err = validateBody(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;

    const dup = await pool.query('SELECT 1 FROM vehicles WHERE placa = $1 AND id <> $2', [b.placa, req.params.id]);
    if (dup.rows.length) return res.status(409).json({ error: 'Já existe um veículo cadastrado com essa placa.' });

    const { rows } = await pool.query(
      `UPDATE vehicles SET placa=$1, tipo=$2, marca=$3, marca_outra=$4, modelo=$5, modelo_outro=$6,
         ano=$7, cor=$8, propriedade=$9, ativo=$10, km_atual=$11, intervalo_oleo_km=$12,
         avarias=$13, avaria_outro=$14, avaria_obs=$15, updated_at=now()
       WHERE id=$16 RETURNING *`,
      [b.placa, b.tipo, b.marca, b.marcaOutra || null, b.modelo, b.modeloOutro || null,
       b.ano || null, b.cor || null, b.propriedade, b.ativo !== undefined ? !!b.ativo : true,
       b.kmAtual ?? null, b.intervaloOleoKm ?? 10000, b.avarias || [], b.avariaOutro || null, b.avariaObs || null,
       req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Veículo não encontrado.' });
    res.json(mapVehicle(rows[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM usages WHERE vehicle_id = $1) AS usages,
         (SELECT COUNT(*) FROM maintenance WHERE vehicle_id = $1) AS maintenance,
         (SELECT COUNT(*) FROM fines WHERE vehicle_id = $1) AS fines`,
      [id]
    );
    const { usages, maintenance, fines } = rows[0];
    if (Number(usages) || Number(maintenance) || Number(fines)) {
      return res.status(409).json({ error: 'Não é possível excluir: há registros de uso, manutenção ou multa vinculados a este veículo.' });
    }
    await pool.query('DELETE FROM vehicles WHERE id = $1', [id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
