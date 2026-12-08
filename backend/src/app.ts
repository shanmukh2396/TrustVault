import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, normalizeOrigin } from './config/env';
import { dashboardStats } from './controllers/documentController';
import { checkMongoHealth } from './db/mongo';
import { requireAuth } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { createApiRateLimiter } from './middleware/rateLimiters';
import { createAdminRouter } from './routes/adminRoutes';
import { createAuditRouter } from './routes/auditRoutes';
import { createAuthRouter } from './routes/authRoutes';
import { createDocumentRouter } from './routes/documentRoutes';
import { createUserRouter } from './routes/userRoutes';

export interface CreateAppOptions {
  loginMaxAttempts?: number;
  apiMaxRequests?: number;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.CORS_ORIGINS.includes(normalizeOrigin(origin))) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
      optionsSuccessStatus: 204,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', createApiRateLimiter(options.apiMaxRequests));

  app.get('/api/health', async (_req, res) => {
    try {
      const ok = await checkMongoHealth();
      if (!ok) {
        throw new Error('MongoDB ping failed');
      }
      res.status(200).json({
        success: true,
        application: 'TrustVault',
        database: 'connected',
      });
    } catch {
      res.status(503).json({
        success: false,
        application: 'TrustVault',
        database: 'disconnected',
      });
    }
  });

  app.get('/api/dashboard/stats', requireAuth, dashboardStats);
  app.use('/api/auth', createAuthRouter(options.loginMaxAttempts));
  app.use('/api/documents', createDocumentRouter());
  app.use('/api/audit', createAuditRouter());
  app.use('/api/admin', createAdminRouter());
  app.use('/api/users', createUserRouter());

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  app.use(errorHandler);

  return app;
}
