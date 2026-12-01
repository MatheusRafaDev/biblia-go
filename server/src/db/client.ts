import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import { runServerMigrations, getServerSchemaVersion } from './migrations.js';

let dbInstance: DatabaseSync | null = null;

export function getDatabase(): DatabaseSync {
  if (!dbInstance) {
    const dbPath = env.NODE_ENV === 'test' ? ':memory:' : env.DATABASE_PATH;
    dbInstance = new DatabaseSync(dbPath);

    // Enforce SQLite integrity and concurrency pragmas
    dbInstance.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);

    if (dbPath !== ':memory:') {
      dbInstance.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
      `);
    }

    runServerMigrations(dbInstance);
  }
  return dbInstance;
}

export function getSchemaVersion(): number {
  return getServerSchemaVersion(getDatabase());
}

export function checkpointDatabase(): void {
  if (dbInstance && env.NODE_ENV !== 'test') {
    try {
      dbInstance.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // Ignored if in-memory or already checkpointed
    }
  }
}

export function resetTestDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
