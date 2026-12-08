import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { SessionModel, UserModel, UserRole } from '../models';
import { sha256Hex } from '../utils/crypto';

export const SESSION_COOKIE_NAME = 'tv_session';
export const CSRF_COOKIE_NAME = 'tv_csrf';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface ActiveSession {
  id: string;
  csrfToken: string;
  expiresAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authSession?: ActiveSession;
    }
  }
}

export function setAuthCookies(
  res: Response,
  rawSessionToken: string,
  csrfToken: string,
  expiresAt: Date
) {
  res.cookie(SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/',
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/',
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const session = await SessionModel.findOne({ sessionTokenHash: tokenHash }).lean();

    if (!session) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await SessionModel.deleteOne({ _id: session._id }).catch(() => undefined);
      clearAuthCookies(res);
      res.status(401).json({ error: 'Session expired. Please log in again.' });
      return;
    }

    const user = await UserModel.findById(session.userId, {
      name: 1,
      email: 1,
      role: 1,
      createdAt: 1,
    }).lean();

    if (!user) {
      await SessionModel.deleteOne({ _id: session._id }).catch(() => undefined);
      clearAuthCookies(res);
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
    req.authSession = {
      id: session._id.toString(),
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== UserRole.ADMIN) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}
