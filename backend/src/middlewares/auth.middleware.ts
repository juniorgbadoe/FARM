import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../config/jwt';
import { unauthorized } from '../utils/errors';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(unauthorized('Jeton d’accès manquant'));
    return;
  }

  try {
    const payload = verifyAccessToken(header.slice('Bearer '.length));
    req.auth = { userId: payload.sub, email: String(payload.email ?? '') };
    next();
  } catch {
    next(unauthorized('Jeton d’accès invalide ou expiré'));
  }
}
