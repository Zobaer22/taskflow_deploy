const fs = require('fs');
const path = require('path');
const { pool, testConnection } = require('../config/database');
async function initDatabase() {
  const connected = await testConnection();
  if (!connected) {
    throw new Error('Could not connect to PostgreSQL. Check your backend/.env settings.');
  }
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Database schema initialized successfully.');
}
if (require.main === module) {
  initDatabase()
    .then(() => pool.end())
    .catch((err) => {
      console.error('Database initialization failed:', err.message);
      process.exit(1);
    });
}
module.exports = { initDatabase };