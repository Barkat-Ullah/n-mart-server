import cors, { type CorsOptions } from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { checkDbHealth } from './config/db';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler } from './middlewares/error.middleware';
import { notFoundHandler } from './middlewares/notFound.middleware';
import { authRouter } from './modules/auth/auth.routes';
import { categoryRouter } from './modules/category/category.routes';
import { userRouter } from './modules/user/user.routes';
import { asyncHandler } from './utils/asyncHandler';
import { sendSuccess } from './utils/response';

function buildCorsOptions(): CorsOptions {
  if (env.CORS_ORIGIN === '*') {
    return { origin: '*' };
  }

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    origin: allowedOrigins,
    credentials: true,
  };
}

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: false, limit: '16kb' }));

  app.use((req, res, next) => {
    const startTime = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startTime) / 1_000_000;
      logger.info(
        {
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Number(durationMs.toFixed(2)),
        },
        'HTTP request completed',
      );
    });

    next();
  });

  app.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const basePayload = {
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      };

      try {
        await checkDbHealth();
        sendSuccess(res, 200, 'Service is healthy', {
          status: 'ok',
          database: 'connected',
          ...basePayload,
        });
      } catch (err: unknown) {
        logger.error({ err }, 'Database health check failed');
        res.status(503).json({
          success: false,
          message: 'Database connectivity check failed',
          data: {
            status: 'degraded',
            database: 'disconnected',
            ...basePayload,
          },
        });
      }
    }),
  );

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/categories', categoryRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
