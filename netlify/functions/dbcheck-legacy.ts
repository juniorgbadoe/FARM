// Fonction de diagnostic temporaire (style Lambda classique).
export const handler = async () => {
  const names = Object.keys(process.env)
    .filter((key) => /DATABASE|NETLIFY|DB/i.test(key))
    .sort();
  const g = globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } };
  let runtimeValue = false;
  try {
    runtimeValue = Boolean(g.Netlify?.env?.get?.('NETLIFY_DB_URL'));
  } catch {
    runtimeValue = false;
  }
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    body: JSON.stringify({
      kind: 'legacy',
      netlifyDbUrlInProcessEnv: Boolean(process.env.NETLIFY_DB_URL),
      netlifyDbUrlViaNetlifyEnv: runtimeValue,
      hasNetlifyGlobal: typeof g.Netlify,
      envNames: names
    })
  };
};
