// TEMPORAIRE : génère netlify/functions/_bootstrap-data.ts avec les SQL des migrations.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'netlify/database/migrations';
const migrations = readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .map((name) => ({
    name,
    sql: readFileSync(join(dir, name, 'migration.sql'), 'utf8')
  }));

writeFileSync(
  'netlify/functions/_bootstrap-data.ts',
  `// Fichier temporaire généré automatiquement.\nexport const MIGRATIONS: { name: string; sql: string }[] = ${JSON.stringify(migrations)};\n`,
  'utf8'
);
console.log(`${migrations.length} migration(s) embarquée(s)`);
