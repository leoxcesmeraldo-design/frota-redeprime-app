const jwt = require('jsonwebtoken');
const pool = require('../../db/pool');
const { mapUser } = require('../../db/mappers');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  // Fail loudly at boot rather than silently signing tokens with "undefined".
  throw new Error('JWT_SECRET não configurado. Defina essa variável de ambiente antes de iniciar a API.');
}

function signToken(user) {
  return jwt.sign({ sub: user.id, papel: user.papel, nome: user.nome }, JWT_SECRET, { expiresIn: '30d' });
}

// Verifies the bearer token and attaches the current (still-active) user to req.user.
// Re-reads the user from the database on every request (rather than trusting the JWT
// payload alone) so that a deactivated/deleted user or a changed role takes effect
// immediately, without waiting for the token to expire.
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Token ausente.' });

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      return res.status(401).json({ error: 'Token inválido ou expirado.' });
    }

    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.sub]);
    const user = rows[0];
    if (!user || !user.ativo) return res.status(401).json({ error: 'Usuário não encontrado ou inativo.' });

    req.user = mapUser(user);
    req.userRow = user; // full row (has pin_hash) for routes that need it, e.g. none currently
    next();
  } catch (e) {
    next(e);
  }
}

// Use after requireAuth. Blocks non-admins with a 403 — this is enforced server-side,
// unlike the earlier client-side-only version, so it can't be bypassed by editing the page.
function requireAdmin(req, res, next) {
  if (!req.user || req.user.papel !== 'admin') {
    return res.status(403).json({ error: 'Apenas administradores podem realizar esta ação.' });
  }
  next();
}

module.exports = { signToken, requireAuth, requireAdmin, JWT_SECRET };
