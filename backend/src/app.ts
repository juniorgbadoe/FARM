import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { env, isProduction } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { apiRouter } from './routes';
import { logger } from './utils/logger';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  // Derrière un proxy (Netlify Functions, Render…), req.ip dépend de l'adresse
  // du socket et de X-Forwarded-For. On garantit une IP exploitable par les
  // rate limiters même si l'événement Lambda n'expose pas sourceIp
  // (sinon express-rate-limit lève ERR_ERL_UNDEFINED_IP_ADDRESS).
  app.use((req, _res, next) => {
    const socket = req.socket as { remoteAddress?: string } | undefined;
    if (socket && !socket.remoteAddress) {
      const clientIp = req.headers['x-nf-client-connection-ip'];
      socket.remoteAddress = Array.isArray(clientIp) ? clientIp[0] : (clientIp ?? '127.0.0.1');
    }
    if (!req.headers['x-forwarded-for']) {
      const forwarded = req.headers['x-nf-client-connection-ip'] ?? socket?.remoteAddress;
      req.headers['x-forwarded-for'] = Array.isArray(forwarded)
        ? forwarded[0]
        : (forwarded ?? '127.0.0.1');
    }
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (!isProduction) {
    app.use(pinoHttp({ logger }));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: true,
    legacyHeaders: false
  });

  const syncLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.use('/api/v1/auth', authLimiter);
  app.use('/api/v1/sync', syncLimiter);

  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
