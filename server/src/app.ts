import Fastify, { FastifyInstance, FastifyRequest, FastifyReply, FastifyError } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { env } from './config/env.js';
import { auditLoggerPlugin } from './plugins/auditLogger.js';
import { securityHeadersPlugin } from './plugins/securityHeaders.js';
import { rateLimitPlugin, RateLimitOptions } from './plugins/rateLimit.js';
import { metricsPlugin } from './plugins/metrics.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { syncRoutes } from './modules/sync/sync.routes.js';
import { searchRoutes } from './modules/search/search.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { translationsRoutes } from './modules/translations/translations.routes.js';
import { getDatabase, getSchemaVersion } from './db/client.js';
import { buildOpenApiSpec } from './utils/openApiSpec.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export interface AppOptions {
  enableRateLimit?: boolean;
  rateLimitOptions?: RateLimitOptions;
  logger?: boolean;
  trustProxy?: boolean;
  corsOrigins?: string[];
}

export function buildApp(options: AppOptions = {}): FastifyInstance {
  const isTest = env.NODE_ENV === 'test';
  const allowedOrigins = new Set(options.corsOrigins ?? env.CORS_ORIGINS);

  const app = Fastify({
    logger: options.logger ?? (isTest ? false : true),
    trustProxy: options.trustProxy ?? env.TRUST_PROXY,
  });

  // 1. Audit logger, Request ID tracking & Metrics
  app.register(auditLoggerPlugin);
  app.register(metricsPlugin);

  // 2. Security Headers (Helmet equivalents)
  app.register(securityHeadersPlugin, {
    enableHsts: env.NODE_ENV === 'production',
  });

  // 3. CORS with explicit allowlist (no wildcard reflection with credentials)
  app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'If-None-Match'],
    exposedHeaders: ['X-Request-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset', 'ETag'],
  });

  // 4. Rate Limiting (with stricter per-route limits for auth & AI endpoints)
  const shouldEnableRateLimit = options.enableRateLimit ?? true;
  if (shouldEnableRateLimit) {
    const defaultRouteLimits = isTest
      ? options.rateLimitOptions?.routeLimits
      : {
          '/api/auth/login': { maxRequests: 10, windowMs: 60_000 },
          '/api/auth/register': { maxRequests: 10, windowMs: 60_000 },
          '/api/auth/password': { maxRequests: 10, windowMs: 60_000 },
          '/api/auth/forgot-password': { maxRequests: 5, windowMs: 60_000 },
          '/api/auth/reset-password': { maxRequests: 5, windowMs: 60_000 },
          '/api/ai/chat': { maxRequests: 20, windowMs: 60_000 },
          ...(options.rateLimitOptions?.routeLimits ?? {}),
        };

    app.register(rateLimitPlugin, {
      maxRequests: isTest ? 1000 : (options.rateLimitOptions?.maxRequests ?? 100),
      windowMs: options.rateLimitOptions?.windowMs ?? 60_000,
      whitelist: options.rateLimitOptions?.whitelist ?? ['/api/health', '/health'],
      routeLimits: defaultRouteLimits,
    });
  }

  // 5. JWT Authentication with token_version revocation check
  app.register(jwt, {
    secret: env.JWT_SECRET,
  });

  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
      const payload = request.user as { sub?: string; tv?: number } | undefined;
      if (!payload?.sub) {
        return reply.status(401).send({ error: 'Token de autenticação inválido ou expirado' });
      }
      if (typeof payload.tv === 'number') {
        const db = getDatabase();
        const row = db
          .prepare('SELECT token_version FROM users WHERE id = ?')
          .get(payload.sub) as { token_version: number } | undefined;
        if (row && row.token_version !== payload.tv) {
          return reply.status(401).send({
            error: 'Sessão revogada. Faça login novamente.',
          });
        }
      }
    } catch {
      return reply.status(401).send({ error: 'Token de autenticação inválido ou expirado' });
    }
  });

  // Centralized Error Handler (RFC 7807 aligned)
  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    request.log.error(error);

    if (error.statusCode === 429) {
      return reply.status(429).send({
        error: 'Too Many Requests',
        message: error.message || 'Limite de requisições excedido.',
      });
    }

    const statusCode =
      error.statusCode && error.statusCode >= 400 && error.statusCode < 600
        ? error.statusCode
        : 500;

    if (statusCode >= 500) {
      return reply.status(500).send({
        error: 'Internal Server Error',
        message: 'Ocorreu um erro interno no servidor.',
      });
    }

    return reply.status(statusCode).send({
      error: error.name || 'Request Error',
      message: error.message,
    });
  });

  // 404 Not Found Handler
  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({
      error: 'Not Found',
      message: `Rota ${request.method} ${request.url} não encontrada.`,
    });
  });

  // Healthcheck
  app.get('/api/health', async () => {
    const db = getDatabase();
    const dbCheck = db.prepare('SELECT 1 as ok').get() as { ok: number };
    const ftsCountRow = db
      .prepare('SELECT COUNT(*) as count FROM bible_verses')
      .get() as { count: number };
    return {
      status: 'ok',
      service: 'biblia-go-server',
      version: '2.1.0',
      database: dbCheck?.ok === 1 ? 'ok' : 'error',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.floor(process.uptime()),
      schemaVersion: getSchemaVersion(),
      indexedVerses: ftsCountRow?.count ?? 0,
      timestamp: new Date().toISOString(),
    };
  });

  // Metrics endpoint
  app.get('/api/metrics', async () => {
    return app.metrics.getSnapshot();
  });

  // OpenAPI 3.1 JSON spec (available in dev/test or when requested)
  if (env.NODE_ENV !== 'production') {
    app.get('/api/openapi.json', async () => buildOpenApiSpec());
  }

  // Register domain modules
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(syncRoutes, { prefix: '/api/sync' });
  app.register(searchRoutes, { prefix: '/api/search' });
  app.register(aiRoutes, { prefix: '/api/ai' });
  app.register(translationsRoutes, { prefix: '/api/translations' });

  return app;
}
