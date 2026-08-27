const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../db/pool');
const { mapUser } = require('../../db/mappers');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth, requireAdmin);

const PIN_RE = /^\d{4}$/;

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM users ORDER BY nome ASC');
    res.json(rows.map(mapUser));
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const { nome, papel, pin } = req.body || {};
    if (!nome || !String(nome).trim()) return res.status(400).json({ error: 'Informe o nome do usuário.' });
    if (papel !== 'admin' && papel !== 'comum') return res.status(400).json({ error: 'Perfil inválido.' });
    if (!PIN_RE.test(String(pin || ''))) return res.status(400).json({ error: 'Informe um PIN de 4 dígitos.' });

    const pinHash = await bcrypt.hash(String(pin), 10);
    const { rows } = await pool.query(
      'INSERT INTO users (nome, papel, pin_hash) VALUES ($1, $2, $3) RETURNING *',
      [String(nome).trim(), papel, pinHash]
    );
    res.status(201).json(mapUser(rows[0]));
  } catch (e) { next(e); }
});

async function countOtherActiveAdmins(id) {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS n FROM users WHERE papel = 'admin' AND ativo = TRUE AND id <> $1",
    [id]
  );
  return rows[0].n;
}

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nome, papel, pin, ativo } = req.body || {};
    const { rows: existingRows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Usuário não encontrado.' });

    if (papel !== undefined && papel !== 'admin' && papel !== 'comum') {
      return res.status(400).json({ error: 'Perfil inválido.' });
    }
    const demotingOrDeactivating = existing.papel === 'admin' && ((papel && papel !== 'admin') || ativo === false);
    if (demotingOrDeactivating) {
      const remainingAdmins = await countOtherActiveAdmins(id);
      if (remainingAdmins === 0) {
        return res.status(400).json({ error: 'É preciso manter ao menos um administrador ativo.' });
      }
    }

    const nextNome = nome !== undefined ? String(nome).trim() : existing.nome;
    if (nome !== undefined && !nextNome) return res.status(400).json({ error: 'Informe o nome do usuário.' });
    const nextPapel = papel !== undefined ? papel : existing.papel;
    const nextAtivo = ativo !== undefined ? !!ativo : existing.ativo;
    let nextPinHash = existing.pin_hash;
    if (pin !== undefined && pin !== '') {
      if (!PIN_RE.test(String(pin))) return res.status(400).json({ error: 'Informe um PIN de 4 dígitos.' });
      nextPinHash = await bcrypt.hash(String(pin), 10);
    }

    const { rows } = await pool.query(
      `UPDATE users SET nome=$1, papel=$2, ativo=$3, pin_hash=$4, updated_at=now() WHERE id=$5 RETURNING *`,
      [nextNome, nextPapel, nextAtivo, nextPinHash, id]
    );
    res.json(mapUser(rows[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rows: existingRows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Usuário não encontrado.' });

    if (existing.papel === 'admin') {
      const remainingAdmins = await countOtherActiveAdmins(id);
      if (remainingAdmins === 0) {
        return res.status(400).json({ error: 'É preciso manter ao menos um administrador.' });
      }
    }
    await pool.query('UPDATE fines SET registered_by_id = NULL WHERE registered_by_id = $1', [id]);
    await pool.query('DELETE FROM users WHERE id = $1', [id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

module.exports = router;
