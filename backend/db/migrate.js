// Applies db/schema.sql against DATABASE_URL. Safe to run more than once — every
// statement uses IF NOT EXISTS / exception-guarded CREATE TYPE.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  try {
    await pool.query(sql);
    console.log('Migração aplicada com sucesso.');
  } finally {
    await pool.end();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
