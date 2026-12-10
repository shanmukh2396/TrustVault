import { NextFunction, Request, Response } from 'express';
import {
  clearAuthCookies,
  SESSION_COOKIE_NAME,
  setAuthCookies,
} from '../middleware/authMiddleware';
import { SessionModel, UserModel } from '../models';
import {
  changeUserPassword,
  loginUser,
  logoutUser,
  registerUser,
  updateUserProfile,
} from '../services/authService';
import { sha256Hex } from '../utils/crypto';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/schemas';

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

export async function sessionStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      res.status(200).json({
        authenticated: false,
        user: null,
        csrfToken: null,
        expiresAt: null,
      });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const session = await SessionModel.findOne({ sessionTokenHash: tokenHash }).lean();

    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) {
        await SessionModel.deleteOne({ _id: session._id }).catch(() => undefined);
      }
      clearAuthCookies(res);
      res.status(200).json({
        authenticated: false,
        user: null,
        csrfToken: null,
        expiresAt: null,
      });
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
      res.status(200).json({
        authenticated: false,
        user: null,
        csrfToken: null,
        expiresAt: null,
      });
      return;
    }

    res.status(200).json({
      authenticated: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
      csrfToken: session.csrfToken,
      expiresAt: session.expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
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

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const result = await changeUserPassword(
      req.user!.id,
      req.authSession!.id,
      {
        currentPassword: parsed.currentPassword,
        newPassword: parsed.newPassword,
      },
      getRequestMeta(req)
    );

    setAuthCookies(res, result.rawSessionToken, result.csrfToken, result.expiresAt);
    res.status(200).json({
      message: 'Password changed successfully.',
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt.toISOString(),
    });
  } catch (err) {
    next(err);
  }
}
