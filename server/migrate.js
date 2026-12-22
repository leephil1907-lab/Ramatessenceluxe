const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'db', 'migrations');

async function migrateDatabase(db, migrationsDir = MIGRATIONS_DIR) {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);

  const files = fs.readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const appliedNow = [];
  for (const file of files) {
    const applied = await db.query('SELECT version FROM schema_migrations WHERE version = $1', [file]);
    if (applied.rowCount) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.runMigrationInTransaction(sql, file);
    appliedNow.push(file);
  }
  return appliedNow;
}

module.exports = { migrateDatabase };

if (require.main === module) {
  (async () => {
    const { createDatabase } = require('./db');
    const db = await createDatabase({});
    try {
      const applied = await migrateDatabase(db);
      console.log(applied.length ? `Applied migrations: ${applied.join(', ')}` : 'Database migrations already up to date.');
    } finally {
      await db.close();
    }
  })().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
