const pool = require('../../db/pool');

// Finds which usage record covers a given vehicle + point in time — the same rule used
// throughout the app to identify "who was driving this vehicle at this moment": an
// ongoing usage (no `fim` yet) is treated as covering up to "now"/infinity.
async function findUsageAtTime(vehicleId, whenIso) {
  const when = new Date(whenIso);
  if (!vehicleId || isNaN(when.getTime())) return null;

  const { rows } = await pool.query(
    `SELECT u.*, d.nome AS driver_nome
     FROM usages u JOIN drivers d ON d.id = u.driver_id
     WHERE u.vehicle_id = $1 AND u.inicio <= $2 AND (u.fim IS NULL OR u.fim >= $2)
     ORDER BY u.inicio ASC
     LIMIT 1`,
    [vehicleId, when.toISOString()]
  );
  return rows[0] || null;
}

module.exports = { findUsageAtTime };
