const path = require('path');
const { Pool } = require('pg');

function normalizeResult(result) {
  const rows = Array.isArray(result?.rows) ? result.rows : [];
  let rowCount = result?.rowCount;
  if (typeof rowCount !== 'number') {
    if (typeof result?.affectedRows === 'number') rowCount = result.affectedRows;
    else rowCount = rows.length;
  }
  return { rows, rowCount };
}

function wrapQueryable(client) {
  return {
    query: (text, params = []) => client.query(text, params),
  };
}

async function createDatabase(options = {}) {
  const connectionString = options.databaseUrl !== undefined ? options.databaseUrl : (process.env.DATABASE_URL || '');
  const usePostgresPool = !options.forcePglite && Boolean(connectionString);

  if (usePostgresPool) {
    const isProduction = process.env.NODE_ENV === 'production';
    const needsSsl = options.ssl !== undefined ? options.ssl : (isProduction || /render\.com|neon\.tech|supabase\.(co|net)/i.test(connectionString));
    const pool = new Pool({
      connectionString,
      max: Number(options.poolMax || process.env.DB_POOL_MAX || 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    pool.on('error', (err) => console.error('PostgreSQL pool idle client error:', err.message));

    return {
      kind: 'postgres',
      pool,
      async query(text, params = []) {
        const r = await pool.query(text, params);
        return normalizeResult(r);
      },
      async withTransaction(fn) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn(wrapQueryable(client));
          await client.query('COMMIT');
          return result;
        } catch (err) {
          try { await client.query('ROLLBACK'); } catch (_) { /* ignore rollback failure */ }
          throw err;
        } finally {
          client.release();
        }
      },
      async execSql(sql, params) {
        if (params && params.length) return normalizeResult(await pool.query(sql, params));
        const r = await pool.query(sql);
        return normalizeResult(Array.isArray(r) ? r[r.length - 1] : r);
      },
      async runMigrationInTransaction(sql, file) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          throw err;
        } finally {
          client.release();
        }
      },
      async close() {
        await pool.end();
      },
    };
  }

  const fs = require('fs');
  const { PGlite } = require('@electric-sql/pglite');
  const dataDir = options.dataDir !== undefined
    ? options.dataDir
    : (process.env.PGLITE_DATA_DIR || path.resolve(process.cwd(), '.data', 'pglite'));
  if (dataDir && dataDir !== 'memory://') {
    fs.mkdirSync(path.resolve(dataDir), { recursive: true });
  }
  const pglite = new PGlite(dataDir || undefined);
  if (typeof pglite.waitReady === 'promise') await pglite.waitReady;
  await pglite.query('SELECT 1');

  return {
    kind: 'pglite',
    pglite,
    dataDir,
    async query(text, params = []) {
      const r = await pglite.query(text, params);
      return normalizeResult(r);
    },
    async withTransaction(fn) {
      // PGlite is single-connection: its .transaction API serializes transactions safely.
      return pglite.transaction(async (tx) => {
        const client = wrapQueryable(tx);
        return fn(client);
      });
    },
    async execSql(sql) {
      await pglite.exec(sql);
      return { rows: [], rowCount: 0 };
    },
    async runMigrationInTransaction(sql, file) {
      await pglite.transaction(async (tx) => {
        await tx.exec(sql);
        await tx.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
      });
    },
    async close() {
      await pglite.close();
    },
  };
}

module.exports = { createDatabase };
