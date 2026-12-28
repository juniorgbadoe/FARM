// TEMPORAIRE : initialise le schéma et les données de démonstration de la base Netlify.
// À supprimer après usage (ne sera jamais conservé).
import argon2 from 'argon2';
import { getDatabase } from '@netlify/database';
import { MIGRATIONS } from './_bootstrap-data';

const DEMO = {
  farmId: '11111111-1111-4111-8111-111111111111',
  houseId: '22222222-2222-4222-8222-222222222222',
  batchId: '33333333-3333-4333-8333-333333333333',
  feedStarterId: '44444444-4444-4444-8444-444444444444',
  feedGrowerId: '55555555-5555-4555-8555-555555555555',
  vaccine1Id: '66666666-6666-4666-8666-666666666666',
  vaccine2Id: '77777777-7777-4777-8777-777777777777'
};

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function splitStatements(sql: string): string[] {
  return sql
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function main(): Promise<Record<string, unknown>> {
  const db = getDatabase();
  const client = await db.pool.connect();
  const log: Record<string, unknown> = {};
  try {
    const existing = await client.query(`SELECT to_regclass('public."User"') AS tbl`);
    log.alreadyInitialized = Boolean(existing.rows[0]?.tbl);
    if (!existing.rows[0]?.tbl) {
      await client.query('BEGIN');
      try {
        const applied: string[] = [];
        for (const migration of MIGRATIONS) {
          for (const statement of splitStatements(migration.sql)) {
            await client.query(statement);
          }
          applied.push(migration.name);
        }
        await client.query('COMMIT');
        log.migrationsApplied = applied;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    const passwordHash = await argon2.hash('changeme123');
    const userId = '88888888-8888-4888-8888-888888888888';
    const memberId = '99999999-9999-4999-8999-999999999999';

    await client.query(
      `INSERT INTO "User" ("id", "email", "passwordHash", "name") VALUES ($1, $2, $3, $4) ON CONFLICT ("email") DO NOTHING`,
      [userId, 'demo@goliath.local', passwordHash, 'Éleveur Démo']
    );
    const userRow = await client.query(`SELECT "id" FROM "User" WHERE "email" = $1`, ['demo@goliath.local']);
    const uid: string = userRow.rows[0].id;

    await client.query(`INSERT INTO "Farm" ("id", "name") VALUES ($1, $2) ON CONFLICT ("id") DO NOTHING`, [
      DEMO.farmId,
      'Ma Ferme Ma Passion'
    ]);
    await client.query(
      `INSERT INTO "FarmMember" ("id", "farmId", "userId", "role") VALUES ($1, $2, $3, 'OWNER') ON CONFLICT ("farmId", "userId") DO NOTHING`,
      [memberId, DEMO.farmId, uid]
    );
    await client.query(
      `INSERT INTO "House" ("id", "farmId", "name", "surfaceSqm") VALUES ($1, $2, $3, $4) ON CONFLICT ("id") DO NOTHING`,
      [DEMO.houseId, DEMO.farmId, 'Poulailler 1', 50]
    );
    await client.query(
      `INSERT INTO "FeedInventory" ("id", "farmId", "name", "feedType", "stockKg", "minThresholdKg", "unitCostPerKg", "updatedAt") VALUES ($1, $2, $3, 'STARTER', $4, $5, $6, NOW()) ON CONFLICT ("id") DO NOTHING`,
      [DEMO.feedStarterId, DEMO.farmId, 'Démarrage Goliath', 300, 100, 0.65]
    );
    await client.query(
      `INSERT INTO "FeedInventory" ("id", "farmId", "name", "feedType", "stockKg", "minThresholdKg", "unitCostPerKg", "updatedAt") VALUES ($1, $2, $3, 'GROWER', $4, $5, $6, NOW()) ON CONFLICT ("id") DO NOTHING`,
      [DEMO.feedGrowerId, DEMO.farmId, 'Croissance Goliath', 200, 80, 0.6]
    );
    await client.query(
      `INSERT INTO "Batch" ("id", "farmId", "houseId", "code", "breed", "initialCount", "currentCount", "hatchDate", "arrivalDate", "status") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'BROODING') ON CONFLICT ("id") DO NOTHING`,
      [DEMO.batchId, DEMO.farmId, DEMO.houseId, 'GOL-2026-01', 'Goliath', 500, 500, isoDaysAgo(24), isoDaysAgo(21)]
    );
    await client.query(
      `INSERT INTO "VaccinationSchedule" ("id", "batchId", "diseaseName", "treatmentType", "dayAge", "scheduledDate", "status", "administeredAt", "notes") VALUES ($1, $2, $3, 'VACCINE', $4, $5, 'ADMINISTERED', $6, $7) ON CONFLICT ("id") DO NOTHING`,
      [
        DEMO.vaccine1Id,
        DEMO.batchId,
        'Newcastle (HB1)',
        7,
        isoDaysAgo(14),
        isoDaysAgo(14),
        'Eau de boisson'
      ]
    );
    await client.query(
      `INSERT INTO "VaccinationSchedule" ("id", "batchId", "diseaseName", "treatmentType", "dayAge", "scheduledDate", "status", "notes") VALUES ($1, $2, $3, 'VACCINE', $4, $5, 'SCHEDULED', $6) ON CONFLICT ("id") DO NOTHING`,
      [DEMO.vaccine2Id, DEMO.batchId, 'Gumboro', 14, isoDaysAgo(7), 'Prévoir 2h sans eau avant administration']
    );

    const counts = await client.query(
      `SELECT (SELECT count(*)::int FROM "User") AS users, (SELECT count(*)::int FROM "Farm") AS farms, (SELECT count(*)::int FROM "Batch") AS batches`
    );
    log.counts = counts.rows[0];
    log.ok = true;
    return log;
  } finally {
    client.release();
  }
}

export default async () => {
  try {
    const result = await main();
    return Response.json(result, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500, headers: { 'cache-control': 'no-store' } }
    );
  }
};
