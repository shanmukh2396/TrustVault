import { NextFunction, Request, Response } from 'express';
import {
  clearAuthCookies,
  SESSION_COOKIE_NAME,
  setAuthCookies,
} from '../middleware/authMiddleware';
import {
  loginUser,
  logoutUser,
  registerUser,
  updateUserProfile,
} from '../services/authService';
import { loginSchema, registerSchema, updateProfileSchema } from '../validators/schemas';

function getRequestMeta(req: Request) {
  return {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  };
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await registerUser(
      {
        name: parsed.name,
        email: parsed.email,
        password: parsed.password,
      },
      getRequestMeta(req)
    );

    setAuthCookies(res, result.rawSessionToken, result.csrfToken, result.expiresAt);
    res.status(201).json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = loginSchema.parse(req.body);
    const existingSessionToken =
      typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[SESSION_COOKIE_NAME]
        : undefined;

    const result = await loginUser(
      {
        email: parsed.email,
        password: parsed.password,
        existingSessionToken,
      },
      getRequestMeta(req)
    );

    setAuthCookies(res, result.rawSessionToken, result.csrfToken, result.expiresAt);
    res.status(200).json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    await logoutUser(req.authSession!.id, req.user!, getRequestMeta(req));
    clearAuthCookies(res);
    res.status(200).json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response) {
  res.status(200).json({
    user: {
      id: req.user!.id,
      name: req.user!.name,
      email: req.user!.email,
      role: req.user!.role,
      createdAt: req.user!.createdAt.toISOString(),
    },
    csrfToken: req.authSession!.csrfToken,
    expiresAt: req.authSession!.expiresAt.toISOString(),
  });
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const updated = await updateUserProfile(req.user!.id, parsed);
    res.status(200).json({ user: updated });
  } catch (err) {
    next(err);
  }
}
