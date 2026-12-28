// Fonction de diagnostic temporaire (style Netlify Functions moderne).
export default async () => {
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
  return Response.json(
    {
      kind: 'modern',
      netlifyDbUrlInProcessEnv: Boolean(process.env.NETLIFY_DB_URL),
      netlifyDbUrlViaNetlifyEnv: runtimeValue,
      hasNetlifyGlobal: typeof g.Netlify,
      envNames: names
    },
    { headers: { 'cache-control': 'no-store' } }
  );
};
