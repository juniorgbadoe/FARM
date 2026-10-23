import { Router } from 'express';
import type { Request, Response } from 'express';
import { loginSchema, registerSchema } from '@goliath/shared';
import { env, isProduction } from '../../config/env';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { asyncHandler } from '../../utils/asyncHandler';
import { unauthorized } from '../../utils/errors';
import {
  getProfile,
  login,
  register,
  revokeRefreshToken,
  rotateRefreshToken
} from './auth.service';

export const authRouter = Router();

const REFRESH_COOKIE = 'goliath_refresh';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ('none' as const) : ('lax' as const),
    path: '/api/v1/auth',
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000
  };
}

function sendSession(
  res: Response,
  session: { user: unknown; accessToken: string; refreshToken: string }
) {
  res.cookie(REFRESH_COOKIE, session.refreshToken, cookieOptions());
  res.json({ user: session.user, accessToken: session.accessToken });
}

function readRefreshToken(req: Request): string | null {
  return req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken ?? null;
}

authRouter.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const session = await register(req.body);
    sendSession(res, session);
  })
);

authRouter.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const session = await login(req.body);
    sendSession(res, session);
  })
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req);
    if (!token) throw unauthorized('Jeton de rafraîchissement manquant');
    const session = await rotateRefreshToken(token);
    sendSession(res, session);
  })
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = readRefreshToken(req);
    if (token) await revokeRefreshToken(token);
    res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: undefined });
    res.status(204).end();
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ user: await getProfile(req.auth!.userId) });
  })
);
