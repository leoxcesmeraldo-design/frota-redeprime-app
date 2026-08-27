const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../db/pool');
const { mapUser } = require('../../db/mappers');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

// Public: list active profiles for the picker screen (name + role only, never the PIN hash).
router.get('/profiles', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, nome, papel FROM users WHERE ativo = TRUE ORDER BY nome ASC'
    );
    res.json(rows.map(r => ({ id: r.id, nome: r.nome, papel: r.papel })));
  } catch (e) { next(e); }
});

// Public: log in as a chosen profile with its PIN. This endpoint always runs bcrypt.compare
// (even for an unknown userId, against a dummy hash) so response timing doesn't leak which
// profile ids are valid.
router.post('/login', async (req, res, next) => {
  try {
    const { userId, pin } = req.body || {};
    if (!userId || !pin) return res.status(400).json({ error: 'Informe o usuário e o PIN.' });

    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    const user = rows[0];
    const hashToCompare = user ? user.pin_hash : '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva';
    const ok = await bcrypt.compare(String(pin), hashToCompare);

    if (!user || !user.ativo || !ok) {
      return res.status(401).json({ error: 'PIN incorreto.' });
    }

    const token = signToken({ id: user.id, papel: user.papel, nome: user.nome });
    res.json({ token, user: mapUser(user) });
  } catch (e) { next(e); }
});

// Returns the currently authenticated profile (used by the frontend to restore a session).
router.get('/me', requireAuth, async (req, res) => {
  res.json(req.user);
});

module.exports = router;
