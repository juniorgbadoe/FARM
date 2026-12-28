/**
 * Point d'entrée Netlify Function de l'API Express.
 *
 * L'application Express existante (backend/src/app.ts) est exécutée telle quelle
 * dans une fonction Lambda via `serverless-http`. En production, le frontend et
 * l'API sont servis par le même domaine Netlify : le rewrite `/api/v1/*` de
 * `netlify.toml` redirige vers cette fonction, sans CORS ni cookie cross-site.
 */
import { getConnectionString } from '@netlify/database';
import serverless from 'serverless-http';

type NetlifyHandler = (event: unknown, context: unknown) => Promise<unknown>;

let handlerPromise: Promise<NetlifyHandler> | undefined;

/**
 * Ajoute `connection_limit=1` pour éviter qu'une instance de fonction n'ouvre
 * plusieurs connexions Postgres (utile avec une base managée/serverless).
 */
function withServerlessPoolLimit(url: string): string {
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '1');
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Sur Netlify, `NETLIFY_DB_URL` est injectée automatiquement (base Netlify
 * Database, avec branche par déploiement). En dehors de Netlify (tests locaux,
 * ou base Postgres externe), on laisse les variables DATABASE_URL déjà définies.
 */
function configureDatabaseUrl(): void {
  let connectionString: string | undefined;
  try {
    connectionString = getConnectionString();
  } catch {
    connectionString = undefined;
  }

  if (connectionString) {
    const url = withServerlessPoolLimit(connectionString);
    process.env.DATABASE_URL = url;
    process.env.DIRECT_URL = url;
  }
}

async function createHandler(): Promise<NetlifyHandler> {
  configureDatabaseUrl();
  process.env.NODE_ENV ??= 'production';

  // Import différé : backend/src/config/env.ts valide les variables
  // d'environnement au chargement du module, après configuration ci-dessus.
  const { createApp } = await import('../../backend/src/app');
  return serverless(createApp()) as unknown as NetlifyHandler;
}

export const handler = async (event: unknown, context: unknown) => {
  handlerPromise ??= createHandler();
  try {
    const handle = await handlerPromise;
    return await handle(event, context);
  } catch (error) {
    // Permet de réessayer à l'invocation suivante si l'initialisation a échoué.
    handlerPromise = undefined;
    throw error;
  }
};
