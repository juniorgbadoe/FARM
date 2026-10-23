import type { Role } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { hasMinimumRole, type Role as SharedRole } from '@goliath/shared';
import { prisma } from '../config/prisma';
import { forbidden, unauthorized } from '../utils/errors';

export function requireFarmRole(minimum: Role) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        next(unauthorized());
        return;
      }

      const farmId = req.params.farmId ?? req.body?.farmId;
      if (!farmId) {
        next(forbidden('Ferme non spécifiée'));
        return;
      }

      const membership = await prisma.farmMember.findUnique({
        where: { farmId_userId: { farmId, userId: req.auth.userId } }
      });

      if (!membership) {
        next(forbidden('Vous n’êtes pas membre de cette ferme'));
        return;
      }

      if (!hasMinimumRole(membership.role as SharedRole, minimum as SharedRole)) {
        next(forbidden('Rôle insuffisant pour cette action'));
        return;
      }

      req.membership = { farmId, role: membership.role };
      next();
    } catch (error) {
      next(error);
    }
  };
}
