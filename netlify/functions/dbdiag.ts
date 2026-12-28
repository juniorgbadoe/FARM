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
    const tables = await db.sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`;
    out.tables = Array.isArray(tables) ? tables.map((row: { tablename?: string }) => row.tablename) : tables;
    try {
      const migrations = await db.sql`SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at`;
      out.migrations = migrations;
    } catch (error) {
      out.migrationsError = error instanceof Error ? error.message : String(error);
    }
    try {
      const users = await db.sql`SELECT count(*)::int AS count FROM "User"`;
      out.userCount = users;
    } catch (error) {
      out.userCountError = error instanceof Error ? error.message : String(error);
    }
  } catch (error) {
    out.dbError = error instanceof Error ? error.message : String(error);
  }
  return Response.json(out, { headers: { 'cache-control': 'no-store' } });
};
