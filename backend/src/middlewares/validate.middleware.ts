import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        Object.assign(new Error('Données invalides'), {
          status: 400,
          code: 'VALIDATION_ERROR',
          details: result.error.flatten()
        })
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        Object.assign(new Error('Paramètres invalides'), {
          status: 400,
          code: 'VALIDATION_ERROR',
          details: result.error.flatten()
        })
      );
      return;
    }
    next();
  };
}
