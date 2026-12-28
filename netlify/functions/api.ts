/**
 * Point d'entrée Netlify Function de l'API Express.
 *
 * L'application Express existante (backend/src/app.ts) est exécutée telle quelle
 * dans une fonction serverless via `serverless-http`. En production, le frontend
 * et l'API sont servis par le même domaine Netlify : le rewrite `/api/v1/*` de
 * `netlify.toml` redirige vers cette fonction, sans CORS ni cookie cross-site.
 *
 * IMPORTANT : la fonction utilise le format « Netlify Functions moderne »
 * (`export default (request: Request) => Response`). Le format Lambda classique
 * (`export const handler`) ne reçoit pas les variables d'environnement de
 * Netlify Database (`NETLIFY_DB_URL`) ni `globalThis.Netlify.env`.
 */
import { getConnectionString } from '@netlify/database';
import serverless from 'serverless-http';

type LambdaEvent = Record<string, unknown>;
type LambdaResult = {
  statusCode?: number;
  headers?: Record<string, string | string[] | undefined>;
  multiValueHeaders?: Record<string, string[] | undefined>;
  body?: string;
  isBase64Encoded?: boolean;
};
type LambdaHandler = (event: LambdaEvent, context: Record<string, unknown>) => Promise<LambdaResult>;

let handlerPromise: Promise<LambdaHandler> | undefined;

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
 * Sur Netlify, `NETLIFY_DB_URL` est injectée automatiquement dans le runtime
 * moderne des Functions (base Netlify Database, avec branche par déploiement).
 * En dehors de Netlify (tests locaux, ou base Postgres externe), on laisse les
 * variables DATABASE_URL déjà définies.
 */
function resolveNetlifyConnectionString(): string | undefined {
  // 1. Variable d'environnement classique (injectée par Netlify Database).
  if (process.env.NETLIFY_DB_URL) {
    return process.env.NETLIFY_DB_URL;
  }
  // 2. Stockage d'environnement du runtime Netlify (globalThis.Netlify.env).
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

async function createHandler(): Promise<LambdaHandler> {
  configureDatabaseUrl();
  process.env.NODE_ENV ??= 'production';
  assertEnvironment();

  // Import différé : backend/src/config/env.ts valide les variables
  // d'environnement au chargement du module, après configuration ci-dessus.
  const { createApp } = await import('../../backend/src/app');
  return serverless(createApp()) as unknown as LambdaHandler;
}

/** Chemin d'API vu par Express, même si Netlify transmet le chemin réécrit. */
function apiPathname(url: URL): string {
  const prefix = '/.netlify/functions/api';
  if (url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)) {
    const rest = url.pathname.slice(prefix.length);
    return rest === '' ? '/api/v1' : `/api/v1${rest}`;
  }
  return url.pathname;
}

/** Convertit une requête Web (Netlify Functions moderne) en événement API Gateway v1. */
async function toLambdaEvent(request: Request, context: { ip?: string }): Promise<LambdaEvent> {
  const url = new URL(request.url);
  const pathname = apiPathname(url);
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  const query: Record<string, string> = {};
  const multiQuery: Record<string, string[]> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
    (multiQuery[key] ??= []).push(value);
  });
  const hasQuery = Object.keys(query).length > 0;

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? await request.text() : null;

  const forwardedFor = headers['x-forwarded-for']?.split(',')[0]?.trim();
  const sourceIp =
    context.ip ?? headers['x-nf-client-connection-ip'] ?? forwardedFor ?? headers['x-real-ip'] ?? '127.0.0.1';

  return {
    httpMethod: request.method,
    path: pathname,
    resource: pathname,
    headers,
    multiValueHeaders: {},
    queryStringParameters: hasQuery ? query : null,
    multiValueQueryStringParameters: hasQuery ? multiQuery : null,
    body: body === null || body === '' ? null : body,
    isBase64Encoded: false,
    requestContext: {
      httpMethod: request.method,
      path: pathname,
      resourcePath: pathname,
      identity: { sourceIp },
      http: { method: request.method, path: pathname, sourceIp }
    }
  };
}

/** Convertit la réponse Lambda (serverless-http) en réponse Web. */
function toWebResponse(result: LambdaResult): Response {
  const headers = new Headers();
  const skipped = new Set([
    'connection',
    'keep-alive',
    'transfer-encoding',
    'upgrade',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer'
  ]);
  const append = (key: string, value: string): void => {
    if (!skipped.has(key.toLowerCase())) {
      headers.append(key, value);
    }
  };

  for (const [key, value] of Object.entries(result.headers ?? {})) {
    if (Array.isArray(value)) {
      value.forEach((item) => append(key, item));
    } else if (value !== undefined) {
      append(key, String(value));
    }
  }
  for (const [key, values] of Object.entries(result.multiValueHeaders ?? {})) {
    values?.forEach((item) => append(key, item));
  }

  const status = result.statusCode ?? 200;
  if (status === 204 || status === 304) {
    return new Response(null, { status, headers });
  }

  const rawBody = result.body ?? '';
  const body = result.isBase64Encoded ? Buffer.from(rawBody, 'base64') : rawBody;
  return new Response(body, { status, headers });
}

type ModernContext = { ip?: string };

export default async function handler(request: Request, context?: ModernContext): Promise<Response> {
  handlerPromise ??= createHandler();
  try {
    const handle = await handlerPromise;
    const event = await toLambdaEvent(request, context ?? {});
    const lambdaContext = {
      functionName: 'api',
      awsRequestId: `netlify-${Date.now()}`,
      getRemainingTimeInMillis: () => 30_000
    };
    const result = await handle(event, lambdaContext);
    return toWebResponse(result);
  } catch (error) {
    // Permet de réessayer à l'invocation suivante si l'initialisation a échoué.
    handlerPromise = undefined;
    throw error;
  }
}
