# Architecture Technique — Ma Ferme Ma Passion Fullstack

PWA de gestion d'élevage de poulets Goliath (offline-first) + API Node.js/TypeScript/Express + PostgreSQL (Prisma). Cible de production : **Vercel (frontend) · Render (backend) · Neon (PostgreSQL)**.

---

## 1. Décisions d'architecture

| Sujet | Choix |
|---|---|
| Monorepo | npm workspaces : `shared`, `backend`, `frontend` |
| Backend | Node.js + TypeScript + Express + Prisma |
| Base de données | PostgreSQL (local en dev, Neon en prod) |
| Auth | JWT access (15 min) + refresh rotatif (7 j), argon2 |
| Validation | Zod, schémas partagés dans `shared` |
| Multi-tenant | `farms` + `users` + `farm_members` (OWNER / MANAGER / WORKER) |
| Offline | IndexedDB (Dexie) + file `syncQueue` + `vite-plugin-pwa` |
| Déploiement | Frontend Vercel · Backend Render · DB Neon |

### Correctifs actés par rapport à la première version de la spec
1. **Sync idempotente** : plus de trigger « INSERT only ». Les effectifs et le stock sont ajustés par **deltas transactionnels** (`nouveau − ancien`) sur INSERT/UPDATE/DELETE, sous verrou `SELECT … FOR UPDATE`.
2. **Multi-tenant + RBAC** : chaque donnée est rattachée à une ferme ; toute requête vérifie l'appartenance et le rôle.
3. **Validation stricte** des payloads (Zod), synchronisation bornée à 100 entrées.
4. **Un seul service worker** : `vite-plugin-pwa` (mode `generateSW`), plus de `public/service-worker.js` concurrent.
5. **Seuils métier unifiés** dans `shared/src/metrics` (source unique de vérité).
6. **Sécurité complète** : argon2, refresh tokens hachés, rate-limit, helmet, CORS allowlist, erreurs normalisées.
7. **API versionnée** `/api/v1`.
8. **Décimaux et dates** : `Prisma.Decimal` converti aux frontières ; `log_date` en `DATE` (chaîne `YYYY-MM-DD` côté client).

---

## 2. Arborescence

```text
goliath-farm/
├── package.json                  # workspaces + scripts racine
├── tsconfig.base.json
├── docker-compose.yml            # DEV uniquement (Postgres + PgAdmin)
├── README.md
├── structure_d_taill_e_du_projet_fullstack_goliathfarm.md
├── .github/workflows/ci.yml
│
├── shared/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts
│       ├── enums.ts
│       ├── schemas/              # auth, farm, house, batch, feed, dailyLog, vaccine, sync
│       ├── types/                # DTO
│       └── metrics/
│           ├── goliathMetrics.ts # densité, mortalité, FCR, alertes
│           └── goliathMetrics.test.ts
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── server.ts
│   │   ├── app.ts
│   │   ├── config/{env,prisma,jwt}.ts
│   │   ├── middlewares/{auth,rbac,validate,errorHandler}.ts
│   │   ├── modules/
│   │   │   ├── auth/{auth.routes,auth.service}.ts
│   │   │   ├── farms/{farms.routes,farms.service}.ts
│   │   │   ├── houses/{houses.routes,houses.service}.ts
│   │   │   ├── batches/{batches.routes,batches.service}.ts
│   │   │   ├── feed/{feed.routes,feed.service}.ts
│   │   │   ├── dailyLogs/{dailyLogs.routes,dailyLogs.service}.ts
│   │   │   ├── vaccines/{vaccines.routes,vaccines.service}.ts
│   │   │   ├── sync/{sync.routes,sync.service}.ts
│   │   │   └── dashboard/dashboard.routes.ts
│   │   ├── routes/index.ts
│   │   └── utils/{errors,asyncHandler,serialize}.ts
│   └── tests/metrics.test.ts
│
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts            # React + VitePWA (generateSW)
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    ├── public/{manifest,icons}
    └── src/
        ├── main.tsx, App.tsx, router.tsx, index.css
        ├── config/api.ts
        ├── db/{localDB,syncQueue}.ts
        ├── hooks/{useNetworkStatus,useSync,useBatches,useDailyLogs}.ts
        ├── components/{ui,common,charts}/
        ├── pages/{Login,Dashboard,DailyEntry,StockManagement,VaccineSchedule,BatchCreation,Settings}.tsx
        ├── services/{auth,batch,log,feed,vaccine,dashboard}Repository.ts
        └── utils/{dateUtils,clientMetrics}.ts
```

---

## 3. Modèle de données (Prisma)

```prisma
enum Role           { OWNER MANAGER WORKER }
enum BatchStatus    { BROODING GROWING COMPLETED SOLD }
enum FeedType       { STARTER GROWER FINISHER LAYING }
enum VaccineStatus  { SCHEDULED ADMINISTERED SKIPPED }

model User {
  id         String   @id @default(uuid()) @db.Uuid
  email      String   @unique
  passwordHash String
  name       String
  createdAt  DateTime @default(now())
  memberships FarmMember[]
  refreshTokens RefreshToken[]
}

model Farm {
  id        String   @id @default(uuid()) @db.Uuid
  name      String
  createdAt DateTime @default(now())
  members   FarmMember[]
  houses    House[]
  batches   Batch[]
  feeds     FeedInventory[]
}

model FarmMember {
  id     String @id @default(uuid()) @db.Uuid
  farmId String @db.Uuid
  userId String @db.Uuid
  role   Role   @default(WORKER)
  farm   Farm   @relation(fields: [farmId], references: [id], onDelete: Cascade)
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([farmId, userId])
}

model Batch {
  id           String   @id @default(uuid()) @db.Uuid
  farmId       String   @db.Uuid
  houseId      String?  @db.Uuid
  code         String
  breed        String   @default("Goliath")
  initialCount Int
  currentCount Int
  hatchDate    DateTime @db.Date
  arrivalDate  DateTime @db.Date
  status       BatchStatus @default(BROODING)
  createdAt    DateTime @default(now())
  farm         Farm     @relation(fields: [farmId], references: [id], onDelete: Cascade)
  house        House?   @relation(fields: [houseId], references: [id], onDelete: SetNull)
  logs         DailyLog[]
  vaccines     VaccinationSchedule[]
  @@unique([farmId, code])
}

model DailyLog {
  id                String   @id @default(uuid()) @db.Uuid
  batchId           String   @db.Uuid
  logDate           DateTime @db.Date
  mortalityCount    Int      @default(0)
  cullingCount      Int      @default(0)
  mortalityCause    String?
  feedId            String?  @db.Uuid
  feedConsumedKg    Decimal  @default(0) @db.Decimal(10, 2)
  waterConsumedLiters Decimal @default(0) @db.Decimal(10, 2)
  avgWeightG        Decimal? @db.Decimal(10, 2)
  temperatureC      Decimal? @db.Decimal(4, 1)
  vaccineDone       Boolean  @default(false)
  clientUpdatedAt   DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  batch             Batch    @relation(fields: [batchId], references: [id], onDelete: Cascade)
  feed              FeedInventory? @relation(fields: [feedId], references: [id])
  @@unique([batchId, logDate])
}
```

Le schéma complet (avec `House`, `FeedInventory`, `VaccinationSchedule`, `RefreshToken`) est dans `backend/prisma/schema.prisma`.

### Règle de gestion effectif / stock
À chaque écriture d'un log quotidien, dans une transaction :
1. verrouiller le lot (`SELECT … FOR UPDATE`) et les inventaires concernés ;
2. calculer les deltas `new − old` (mortalité, abattage, provende) ;
3. appliquer les deltas à `batches.current_count` et `feed_inventory.stock_kg` ;
4. refuser toute valeur négative (`AppError 409`) ;
5. créer/mettre à jour/supprimer le log.

Un rejeu de synchronisation avec des valeurs identiques produit un delta nul : **idempotent**.

---

## 4. API REST (`/api/v1`)

| Méthode | Route | Accès |
|---|---|---|
| POST | `/auth/register` | public |
| POST | `/auth/login` | public |
| POST | `/auth/refresh` | public (cookie) |
| POST | `/auth/logout` | authentifié |
| GET | `/auth/me` | authentifié |
| POST | `/farms` | authentifié |
| GET | `/farms` | authentifié |
| POST | `/farms/:farmId/members` | OWNER |
| CRUD | `/farms/:farmId/houses` | MANAGER+ |
| CRUD | `/farms/:farmId/batches` | MANAGER+ |
| GET/POST/PATCH/DELETE | `/farms/:farmId/feed` | MANAGER+ (lecture WORKER+) |
| GET/POST/PATCH/DELETE | `/farms/:farmId/batches/:batchId/logs` | WORKER+ |
| GET/PATCH | `/farms/:farmId/batches/:batchId/vaccines` | MANAGER+ |
| GET | `/farms/:farmId/dashboard` | membre |
| POST | `/sync` | membre |
| GET | `/health` | public |

Rôles : `WORKER < MANAGER < OWNER`.

---

## 5. Protocole de synchronisation offline

```http
POST /api/v1/sync
Authorization: Bearer <access_token>
Content-Type: application/json

{ "logs": [ { "id": "uuid", "batchId": "uuid", "date": "2026-05-12",
              "mortality": 2, "culling": 0, "feedId": "uuid",
              "feedKg": 12.5, "waterLiters": 30, "avgWeightG": 850,
              "temperatureC": 28.5, "vaccineDone": false,
              "clientUpdatedAt": "2026-05-12T18:22:00.000Z" } ] }
```

- **Max 100 logs** par requête (Zod).
- **Idempotence** : UUID client comme clé + contrainte `(batch_id, log_date)`.
- **Conflit** : last-write-wins sur `clientUpdatedAt` ; la réponse renvoie l'état serveur retenu.
- **Résultat partiel** : chaque entrée renvoie `{ id, status: created|updated|conflict|rejected, error? }`.
- **File locale** : `CREATE_LOG | UPDATE_LOG | DELETE_LOG | RESTOCK`, ordre FIFO, retry avec backoff, purge après succès.

Réponse :
```json
{ "results": [ { "id": "uuid", "status": "created" } ] }
```

---

## 6. Moteur métier (source unique : `shared/src/metrics`)

| Métrique | Formule / seuil |
|---|---|
| Âge (jours) | `today − arrivalDate` |
| Densité | `currentCount / surfaceSqm` |
| Sur-densité poussin (≤ 28 j) | `> 40/m²` → WARNING |
| Sur-densité finition (> 60 j) | `> 8/m²` → DANGER |
| Mortalité journalière | `morts / currentCount × 100` ; `> 0.5 %` → DANGER |
| FCR | `aliment consommé (kg) / gain de poids (kg)` |

Les alertes texte utilisent exactement ces seuils (plus d'incohérence code/texte).

---

## 7. Sécurité

- Mots de passe : **argon2id**.
- Access token JWT signé (15 min), refresh token opaque **haché** en base, rotation + révocation.
- Refresh token en cookie `httpOnly`, `sameSite=strict`, `secure` en prod.
- `helmet`, `cors` allowlist (`CORS_ORIGIN`), `express-rate-limit` sur `/auth` et `/sync`.
- Isolation multi-fermes vérifiée par middleware `requireFarmRole`, jamais uniquement côté client.
- Erreurs centralisées, pas de fuite de stack en production.

---

## 8. Déploiement : Vercel · Render · Neon

### Neon
- Projet `goliath-prod`, branches `main` (prod), `dev`, `test` (CI).
- `DATABASE_URL` = URL **pooled** (`-pooler.neon.tech`) avec `?sslmode=require&pgbouncer=true&connection_limit=1`.
- `DIRECT_URL` = URL directe, utilisée uniquement pour `prisma migrate`.

### Render (backend)
- Build : `npm ci && npx prisma generate && npm run build`
- Release : `npx prisma migrate deploy`
- Start : `node dist/server.js`
- Health check : `/api/v1/health`
- Variables : `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, `PORT=10000`.
- Free tier : mise en veille après inactivité (option keepalive dans `README`).

### Vercel (frontend)
- Root `frontend`, build `npm run build`, output `dist`.
- `VITE_API_URL=https://<service>.onrender.com/api/v1`.
- Rewrites SPA + service worker/manifest servis par VitePWA.

### CI (GitHub Actions)
- `lint` → `typecheck` → `test` (base de test : branche Neon ou Postgres service Docker) → `build`.

---

## 9. Démarrage

```bash
# 1. Installation
npm install

# 2. Base locale (dev)
docker compose up -d
cp backend/.env.example backend/.env

# 3. Migrations + seed
npm run db:migrate -w backend
npm run db:seed -w backend

# 4. Développement
npm run dev            # backend (4000) + frontend (5173)
```

Production : voir section 8 et `README.md`.
