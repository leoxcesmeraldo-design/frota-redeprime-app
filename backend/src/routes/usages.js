const express = require('express');
const pool = require('../../db/pool');
const { mapUsage } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const OCC_OUTRO_VALUE = 'Outro';

const SELECT_JOINED = `
  SELECT u.*, d.nome AS driver_nome, v.placa AS vehicle_placa, v.modelo AS vehicle_modelo,
         nm.nome AS novo_motorista_nome
  FROM usages u
  JOIN drivers d ON d.id = u.driver_id
  JOIN vehicles v ON v.id = u.vehicle_id
  LEFT JOIN drivers nm ON nm.id = u.novo_motorista_id
`;

// Finds a usage (for either the same vehicle or the same driver) whose period overlaps
// [inicio, fim]. An open `fim` (still ongoing) is treated as extending to "now"/infinity
// on both sides of the comparison.
async function findConflict({ vehicleId, driverId, inicio, fim, excludeId }) {
  const { rows } = await pool.query(
    `${SELECT_JOINED}
     WHERE (u.vehicle_id = $1 OR u.driver_id = $2)
       AND ($5::uuid IS NULL OR u.id <> $5)
       AND u.inicio <= COALESCE($4::timestamptz, 'infinity'::timestamptz)
       AND COALESCE(u.fim, 'infinity'::timestamptz) >= $3::timestamptz`,
    [vehicleId, driverId, inicio, fim || null, excludeId || null]
  );
  for (const u of rows) {
    if (u.vehicle_id === vehicleId) {
      return `Conflito de período: ${u.vehicle_placa} · ${u.vehicle_modelo} já está registrado de ${new Date(u.inicio).toISOString()} até ${u.fim ? new Date(u.fim).toISOString() : 'agora'}.`;
    }
    if (u.driver_id === driverId) {
      return `Conflito de período: ${u.driver_nome} já está registrado de ${new Date(u.inicio).toISOString()} até ${u.fim ? new Date(u.fim).toISOString() : 'agora'}.`;
    }
  }
  return null;
}

function validateFinish(body) {
  const { fim, kmFinal, ocorrencias, ocorrenciaOutro, destino, novoMotoristaId } = body || {};
  if (!fim) return 'Informe a data/hora de finalização.';
  if (kmFinal === undefined || kmFinal === null || kmFinal === '') {
    return 'Informe a quilometragem final para concluir o uso.';
  }
  if (!Array.isArray(ocorrencias) || ocorrencias.length === 0) {
    return 'Informe a condição do veículo: selecione "Nada consta" ou o(s) tipo(s) de ocorrência.';
  }
  if (ocorrencias.includes(OCC_OUTRO_VALUE) && !String(ocorrenciaOutro || '').trim()) {
    return 'Descreva a ocorrência marcada como "Outro".';
  }
  if (destino !== 'transporte' && destino !== 'transferencia') {
    return 'Informe se o veículo vai para o Setor de Transportes ou será transferido para outro motorista.';
  }
  if (destino === 'transferencia' && !novoMotoristaId) {
    return 'Selecione o motorista que vai receber o veículo.';
  }
  return null;
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${SELECT_JOINED} ORDER BY u.inicio DESC`);
    res.json(rows.map(mapUsage));
  } catch (e) { next(e); }
});

// Any logged-in profile (admin or comum) can register a new usage.
router.post('/', async (req, res, next) => {
  try {
    const { driverId, vehicleId, inicio, kmInicial, fim, kmFinal, obs } = req.body || {};
    if (!driverId || !vehicleId || !inicio) {
      return res.status(400).json({ error: 'Informe motorista, veículo e início.' });
    }
    const conflict = await findConflict({ vehicleId, driverId, inicio, fim, excludeId: null });
    if (conflict) return res.status(409).json({ error: conflict });

    const { rows } = await pool.query(
      `INSERT INTO usages (driver_id, vehicle_id, inicio, fim, km_inicial, km_final, obs)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [driverId, vehicleId, inicio, fim || null, kmInicial ?? null, kmFinal ?? null, obs || null]
    );
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE u.id = $1`, [rows[0].id]);
    res.status(201).json(mapUsage(full[0]));
  } catch (e) { next(e); }
});

// Finish an ONGOING usage — comum-accessible, same as day-to-day operation in the
// original app. Only works while `fim` is still null, so it can't be (ab)used to rewrite
// an already-completed record; that's what PUT (admin-only, below) is for.
router.post('/:id/finish', async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM usages WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Registro de uso não encontrado.' });
    if (existing.fim) return res.status(409).json({ error: 'Este uso já foi concluído. Apenas administradores podem editá-lo.' });

    const err = validateFinish(req.body);
    if (err) return res.status(400).json({ error: err });
    const b = req.body;

    if (b.destino === 'transferencia' && b.novoMotoristaId === existing.driver_id) {
      return res.status(400).json({ error: 'O novo motorista deve ser diferente do motorista atual.' });
    }
    if (b.destino === 'transferencia') {
      const busy = await findConflict({
        vehicleId: existing.vehicle_id, driverId: b.novoMotoristaId,
        inicio: b.fim, fim: null, excludeId: existing.id,
      });
      if (busy) return res.status(409).json({ error: busy });
    }

    const { rows: updatedRows } = await pool.query(
      `UPDATE usages SET fim=$1, km_final=$2, ocorrencias=$3, ocorrencia_outro=$4, ocorrencia_obs=$5,
         destino=$6, novo_motorista_id=$7, obs=COALESCE($8, obs), updated_at=now()
       WHERE id=$9 RETURNING id`,
      [b.fim, b.kmFinal, b.ocorrencias, b.ocorrenciaOutro || null, b.ocorrenciaObs || null,
       b.destino, b.destino === 'transferencia' ? b.novoMotoristaId : null, b.obs ?? null, existing.id]
    );

    let transferUsageId = null;
    if (b.destino === 'transferencia') {
      const { rows: tRows } = await pool.query(
        `INSERT INTO usages (driver_id, vehicle_id, inicio, km_inicial) VALUES ($1,$2,$3,$4) RETURNING id`,
        [b.novoMotoristaId, existing.vehicle_id, b.fim, b.kmFinal]
      );
      transferUsageId = tRows[0].id;
    }

    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE u.id = $1`, [updatedRows[0].id]);
    let transferUsage = null;
    if (transferUsageId) {
      const { rows: tFull } = await pool.query(`${SELECT_JOINED} WHERE u.id = $1`, [transferUsageId]);
      transferUsage = mapUsage(tFull[0]);
    }
    res.json({ usage: mapUsage(full[0]), transferUsage });
  } catch (e) { next(e); }
});

// Editing an already-saved usage record (finished or not) is admin-only — enforced here.
router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const { rows: existingRows } = await pool.query('SELECT * FROM usages WHERE id = $1', [req.params.id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Registro de uso não encontrado.' });
    const b = req.body;

    if (b.fim) {
      const err = validateFinish(b);
      if (err) return res.status(400).json({ error: err });
    }
    const conflict = await findConflict({
      vehicleId: b.vehicleId || existing.vehicle_id,
      driverId: b.driverId || existing.driver_id,
      inicio: b.inicio || existing.inicio,
      fim: b.fim, excludeId: existing.id,
    });
    if (conflict) return res.status(409).json({ error: conflict });

    const { rows } = await pool.query(
      `UPDATE usages SET
         driver_id=$1, vehicle_id=$2, inicio=$3,
         fim=$4, km_inicial=$5, km_final=$6,
         ocorrencias=$7, ocorrencia_outro=$8, ocorrencia_obs=$9,
         destino=$10, novo_motorista_id=$11, obs=$12, updated_at=now()
       WHERE id=$13 RETURNING id`,
      [
        b.driverId ?? existing.driver_id,
        b.vehicleId ?? existing.vehicle_id,
        b.inicio ? new Date(b.inicio) : existing.inicio,
        b.fim !== undefined ? (b.fim ? new Date(b.fim) : null) : existing.fim,
        b.kmInicial !== undefined ? b.kmInicial : existing.km_inicial,
        b.kmFinal !== undefined ? b.kmFinal : existing.km_final,
        b.ocorrencias !== undefined ? b.ocorrencias : existing.ocorrencias,
        b.ocorrenciaOutro !== undefined ? b.ocorrenciaOutro : existing.ocorrencia_outro,
        b.ocorrenciaObs !== undefined ? b.ocorrenciaObs : existing.ocorrencia_obs,
        b.destino !== undefined ? b.destino : existing.destino,
        b.novoMotoristaId !== undefined ? b.novoMotoristaId : existing.novo_motorista_id,
        b.obs !== undefined ? b.obs : existing.obs,
        existing.id,
      ]
    );
    const { rows: full } = await pool.query(`${SELECT_JOINED} WHERE u.id = $1`, [rows[0].id]);
    res.json(mapUsage(full[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM usages WHERE id = $1', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
