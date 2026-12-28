// Copie les migrations SQL Prisma vers le dossier de migrations Netlify Database.
// Netlify applique automatiquement `netlify/database/migrations/**` à chaque déploiement.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'backend', 'prisma', 'migrations');
const target = join(root, 'netlify', 'database', 'migrations');

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

let count = 0;
for (const entry of readdirSync(source, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const sql = join(source, entry.name, 'migration.sql');
  if (!existsSync(sql)) continue;
  const destination = join(target, entry.name, 'migration.sql');
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(sql, destination);
  count += 1;
  console.log(`✓ ${entry.name}`);
}

console.log(`${count} migration(s) copiée(s) vers netlify/database/migrations`);
