import { NextFunction, Request, Response } from 'express';
import { env, normalizeOrigin } from '../config/env';
import { safeEqual } from '../utils/crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Enforces session-bound Synchronizer Token CSRF protection for all authenticated
 * state-changing HTTP requests (POST, PUT, PATCH, DELETE), plus Origin validation when present.
 */
export function requireCsrf(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin && env.CORS_ORIGINS.length > 0 && !env.CORS_ORIGINS.includes(normalizeOrigin(origin))) {
    res.status(403).json({ error: 'Origin not permitted.' });
    return;
  }

  if (!req.authSession) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const headerToken = req.get('x-csrf-token');
  if (!headerToken || !safeEqual(headerToken, req.authSession.csrfToken)) {
    res.status(403).json({ error: 'Invalid or missing CSRF token.' });
    return;
  }

  next();
}
