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
function resolveNetlifyConnectionString(): string | undefined {
  // 1. Variable d'environnement classique (injectée par Netlify Database).
  if (process.env.NETLIFY_DB_URL) {
    return process.env.NETLIFY_DB_URL;
  }
  // 2. Stockage d'environnement du runtime Netlify (globalThis.Netlify.env),
  //    utilisé par getConnectionString() dans certaines versions du runtime.
  try {
    const runtimeEnv = (globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } }).Netlify?.env;
    const fromRuntime = runtimeEnv?.get?.('NETLIFY_DB_URL');
    if (fromRuntime) {
      return fromRuntime;
    }
  } catch {
    // ignoré : on tente l'API officielle ci-dessous
  }
  // 3. API officielle @netlify/database.
  try {
    return getConnectionString();
  } catch {
    return undefined;
  }
}

function configureDatabaseUrl(): void {
  const connectionString = resolveNetlifyConnectionString();

  if (connectionString) {
    const url = withServerlessPoolLimit(connectionString);
    process.env.DATABASE_URL = url;
    process.env.DIRECT_URL = url;
  }
}

/**
 * Vérifie les variables obligatoires avant de charger l'application et renvoie
 * un message explicite (noms des variables manquantes) si la configuration est
 * incomplète, pour faciliter le diagnostic dans les logs Netlify.
 */
function assertEnvironment(): void {
  const problems: string[] = [];
  if (!process.env.DATABASE_URL) {
    // Diagnostic : noms (sans valeurs) des variables liées à la base/Netlify,
    // pour vérifier si le runtime expose bien NETLIFY_DB_URL.
    const dbVars = Object.keys(process.env)
      .filter((key) => /DATABASE|NETLIFY|DB/i.test(key))
      .sort()
      .join(',');
    problems.push(
      `DATABASE_URL (base Netlify Database absente ou NETLIFY_DB_URL non injectée ; variables DB/NETLIFY présentes : ${dbVars || 'aucune'})`
    );
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    problems.push('JWT_SECRET (16 caractères minimum)');
  }
  if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 16) {
    problems.push('JWT_REFRESH_SECRET (16 caractères minimum)');
  }
  if (problems.length > 0) {
    throw new Error(`Configuration Netlify incomplète : ${problems.join(' ; ')}`);
  }
}

async function createHandler(): Promise<NetlifyHandler> {
  configureDatabaseUrl();
  process.env.NODE_ENV ??= 'production';
  assertEnvironment();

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
