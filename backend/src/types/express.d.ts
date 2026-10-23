import type { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      cookies?: Record<string, string>;
      auth?: {
        userId: string;
        email: string;
      };
      membership?: {
        farmId: string;
        role: Role;
      };
    }
  }
}

export {};
