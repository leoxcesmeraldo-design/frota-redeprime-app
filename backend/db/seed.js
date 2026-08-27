// Bootstraps the very first admin profile so the login screen isn't empty on a fresh
// database. Run once after the first migration: `npm run seed`.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./pool');

async function main() {
  const { rows } = await pool.query("SELECT id FROM users WHERE papel = 'admin' LIMIT 1");
  if (rows.length) {
    console.log('Já existe um administrador cadastrado — nada a fazer.');
    return;
  }
  const pin = process.env.SEED_ADMIN_PIN || '1234';
  const pinHash = await bcrypt.hash(pin, 10);
  const { rows: created } = await pool.query(
    "INSERT INTO users (nome, papel, pin_hash) VALUES ('Administrador', 'admin', $1) RETURNING id, nome",
    [pinHash]
  );
  console.log(`Administrador inicial criado: "${created[0].nome}" (id ${created[0].id}), PIN "${pin}".`);
  console.log('Troque esse PIN assim que possível na aba Usuários do sistema.');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => pool.end());
