import path from 'node:path';
import { buildApp } from './app.js';
import { env } from './config/env.js';
import { getDatabase, checkpointDatabase } from './db/client.js';
import { createDatabaseSnapshot } from './utils/databaseSnapshot.js';
import { registerGracefulShutdown } from './utils/gracefulShutdown.js';

const app = buildApp();
const db = getDatabase();

let backupTimer: ReturnType<typeof setInterval> | null = null;

if (env.BACKUP_INTERVAL_MINUTES > 0 && env.DATABASE_PATH !== ':memory:') {
  const intervalMs = env.BACKUP_INTERVAL_MINUTES * 60 * 1000;
  const sourceDbPath = path.resolve(env.DATABASE_PATH);
  const backupDir = path.resolve(env.BACKUP_DIR);

  const timer = setInterval(() => {
    checkpointDatabase();
    void createDatabaseSnapshot(sourceDbPath, backupDir)
      .then((info) => {
        app.log.info({ filepath: info.filepath, sizeBytes: info.sizeBytes }, 'Snapshot periódico do SQLite criado');
      })
      .catch((err) => {
        app.log.error({ err }, 'Falha ao criar snapshot periódico do SQLite');
      });
  }, intervalMs);

  const maybeNodeTimer = timer as unknown as { unref?: () => void };
  maybeNodeTimer.unref?.();
  backupTimer = timer;
}

// Register graceful termination listeners (SIGINT, SIGTERM)
registerGracefulShutdown(app, {
  close: () => {
    if (backupTimer) {
      clearInterval(backupTimer);
      backupTimer = null;
    }
    checkpointDatabase();
    db.close();
  },
});

async function start() {
  try {
    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });
    console.log(`🚀 Bíblia Go Fastify Server rodando em ${address}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
