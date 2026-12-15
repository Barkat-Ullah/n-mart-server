import type { Server } from 'node:http';
import { createApp } from './app';
import { checkDbHealth, closeDbPool } from './config/db';
import { env } from './config/env';
import { logger } from './config/logger';
import { seedAdmin } from './db/seedAdmin';

let server: Server | undefined;
let isShuttingDown = false;

async function start(): Promise<void> {
  try {
    await checkDbHealth();
    logger.info('PostgreSQL connection established');

    await seedAdmin();

    const app = createApp();
    server = app.listen(env.PORT, () => {
      logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Server started');
    });
  } catch (err: unknown) {
    logger.fatal({ err }, 'Failed to start server');
    await closeDbPool().catch((poolErr: unknown) => {
      logger.error({ err: poolErr }, 'Failed to close PostgreSQL pool after startup failure');
    });
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown initiated');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
      logger.info('HTTP server closed cleanly');
    }

    await closeDbPool();
    logger.info('PostgreSQL pool closed cleanly');
    process.exit(0);
  } catch (err: unknown) {
    logger.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  void shutdown('uncaughtException');
});

void start();
