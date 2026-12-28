// Fonction de diagnostic temporaire (sera supprimée) : état de la base Netlify.
import { getConnectionString, getDatabase } from '@netlify/database';

export default async () => {
  const out: Record<string, unknown> = {
    hasNetlifyDbUrl: Boolean(process.env.NETLIFY_DB_URL),
    hasConnectionString: false,
    driver: process.env.NETLIFY_DB_DRIVER ?? null
  };
  try {
    out.hasConnectionString = Boolean(getConnectionString());
  } catch (error) {
    out.connectionStringError = error instanceof Error ? error.message : String(error);
  }
  try {
    const db = getDatabase();
    const tables = await db.sql`SELECT schemaname, tablename FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY schemaname, tablename`;
    out.tables = tables;
    const schemas = await db.sql`SELECT nspname FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema' ORDER BY nspname`;
    out.schemas = schemas;
    const version = await db.sql`SELECT version() AS version, current_database() AS db, current_schema() AS schema, current_user AS usr`;
    out.version = version;
  } catch (error) {
    out.dbError = error instanceof Error ? error.message : String(error);
  }
  return Response.json(out, { headers: { 'cache-control': 'no-store' } });
};
