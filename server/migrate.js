const fs = require('fs');
const path = require('path');
const { query, withTransaction, databaseUrl } = require('./db');

async function migrate() {
  if (!databaseUrl) {
    console.warn('DATABASE_URL is not configured; serving preview mode without PostgreSQL.');
    return false;
  }

  const migrationFiles = fs.readdirSync(path.join(__dirname, '..', 'db', 'migrations'))
    .filter(file => file.endsWith('.sql'))
    .sort();

  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);

  for (const file of migrationFiles) {
    const applied = await query('SELECT version FROM schema_migrations WHERE version = $1', [file]);
    if (applied.rowCount) continue;
    const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'migrations', file), 'utf8');
    await withTransaction(async client => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
    });
    console.log(`Applied database migration ${file}`);
  }

  return true;
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch(error => { console.error(error); process.exit(1); });
}

module.exports = { migrate };
