import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { closeDbPool, pool, withTransaction } from '../config/db';
import { logger } from '../config/logger';

interface AppliedMigrationRow {
  filename: string;
}

const LOCAL_MIGRATIONS_DIR = path.resolve(__dirname, 'migrations');
const MIGRATIONS_DIR = existsSync(LOCAL_MIGRATIONS_DIR)
  ? LOCAL_MIGRATIONS_DIR
  : path.resolve(process.cwd(), 'src', 'db', 'migrations');

async function ensureMigrationsTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function getAppliedMigrations(): Promise<Set<string>> {
  const result = await pool.query<AppliedMigrationRow>(
    'SELECT filename FROM schema_migrations ORDER BY filename ASC',
  );

  return new Set(result.rows.map((row) => row.filename));
}

async function runMigrations(): Promise<void> {
  await ensureMigrationsTable();

  const files = (await readdir(MIGRATIONS_DIR))
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const applied = await getAppliedMigrations();
  let executedCount = 0;

  for (const filename of files) {
    if (applied.has(filename)) {
      logger.debug({ filename }, 'Skipping already applied migration');
      continue;
    }

    const filePath = path.join(MIGRATIONS_DIR, filename);
    const sql = await readFile(filePath, 'utf8');

    logger.info({ filename }, 'Applying database migration');

    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
    });

    executedCount += 1;
    logger.info({ filename }, 'Migration applied successfully');
  }

  logger.info(
    { totalFiles: files.length, newlyApplied: executedCount },
    'Database migrations complete',
  );
}

runMigrations()
  .catch((err: unknown) => {
    logger.fatal({ err }, 'Database migration failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDbPool();
  });
