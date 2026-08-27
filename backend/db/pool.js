const { Pool } = require('pg');

// A single shared connection pool for the whole process.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;
