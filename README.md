# Ma Ferme Ma Passion

PWA **offline-first** de gestion d'élevage de poulets Goliath : lots, bâtiments, saisie quotidienne, stock de provende, prophylaxie et alertes métier.

- **Frontend** : React 18 + TypeScript + Vite + Tailwind + PWA (Workbox) + Dexie (IndexedDB)
- **Backend** : Node.js + TypeScript + Express + Prisma
- **Base** : PostgreSQL (local en dev, **Netlify Database** ou Neon/Supabase en production)
- **Déploiement** : **tout sur Netlify** — frontend statique + API (Netlify Function) + base (Netlify Database). Alternative : API séparée sur Render + Neon.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Structure](#structure)
- [Démarrage rapide](#démarrage-rapide)
- [Variables d'environnement](#variables-denvironnement)
- [Scripts](#scripts)
- [API](#api)
- [Synchronisation offline](#synchronisation-offline)
- [Règles métier](#règles-métier)
- [Tests](#tests)
- [Déploiement](#déploiement)
- [Sécurité](#sécurité)
- [Dépannage](#dépannage)

---

## Fonctionnalités

- **Multi-fermes** avec rôles `OWNER` / `MANAGER` / `WORKER`.
- **Auth JWT** : access court + refresh rotatif haché, argon2.
- **Lots & bâtiments** : effectif, densité, âge, statut.
- **Saisie quotidienne** : mortalité, abattages, provende, eau, poids, température, prophylaxie.
- **Stock** : inventaire, seuils d'alerte, réapprovisionnement.
- **Prophylaxie** : calendrier vaccinal par lot et statut d'administration.
- **Dashboard** : KPI, alertes sur-densité / pic de mortalité.
- **Offline** : saisie locale (IndexedDB), file de synchronisation, rejeu idempotent.

---

## Structure

```text
goliath-farm/
├── shared/          # schémas Zod, types DTO, métriques métier (source unique)
├── backend/         # API Express, Prisma (schéma, migrations, seed)
├── frontend/        # PWA React/Vite/Tailwind, Dexie, service worker
├── docker-compose.yml  # PostgreSQL + PgAdmin (DEV uniquement)
├── netlify/
│   ├── functions/api.ts            # API Express exécutée en Netlify Function
│   └── database/migrations/        # Migrations SQL appliquées par Netlify Database
├── scripts/sync-netlify-migrations.mjs
├── netlify.toml     # Tout-en-Netlify : build, fonction API, redirections, cache
├── render.yaml      # Alternative : Blueprint Render (API séparée)
└── vercel.json      # Alternative : build frontend pour Vercel
```

---

## Démarrage rapide

Prérequis : **Node.js ≥ 22**, **npm ≥ 10**, **Docker** (ou un PostgreSQL local).

```bash
# 1. Dépendances (monorepo)
npm install

# 2. Base locale
docker compose up -d postgres

# 3. Configuration backend
cp backend/.env.example backend/.env      # Windows : Copy-Item backend/.env.example backend/.env

# 4. Schéma + données de démo
npm run db:migrate
npm run db:seed

# 5. Développement (API :4000 + PWA :5173)
npm run dev
```

- Frontend : http://localhost:5173
- API : http://localhost:4000/api/v1
- Santé : http://localhost:4000/api/v1/health
- PgAdmin (optionnel) : `docker compose up -d pgadmin` → http://localhost:5050

**Compte de démo** (créé par le seed) : `demo@goliath.local` / `changeme123`, ferme **Ma Ferme Ma Passion**.

### Accès depuis un autre appareil (LAN)

Le serveur Vite écoute sur toutes les interfaces (`server.host: true`). Depuis un téléphone ou un autre poste du même réseau :

1. Récupérer l'IPv4 du poste : `ipconfig` (ex. `192.168.1.71`).
2. Ouvrir `http://192.168.1.71:5173`.
3. Si l'accès est bloqué, autoriser les connexions entrantes pour Node.js / le port 5173 dans le pare-feu Windows (profil réseau courant).

Les appels API passent par le proxy Vite (`/api` → `localhost:4000`), donc aucune configuration CORS supplémentaire n'est nécessaire.
En production sur Netlify, le frontend et l'API partagent le même domaine : le rewrite `/api/v1/*` de `netlify.toml` envoie vers la Netlify Function `api`, sans CORS ni cookie cross-site. `VITE_API_URL` reste donc à sa valeur par défaut `/api/v1`.

> Le service worker et l'installation PWA exigent un contexte sécurisé (HTTPS ou `localhost`) : en HTTP sur une IP LAN, le mode hors ligne n'est pas actif. Utiliser la build déployée (Netlify, HTTPS) pour tester la PWA.

### Installer la PWA sur iPhone

1. Ouvrir l'application dans **Safari** (pas Chrome) : `http://<ip-du-poste>:5173`.
2. Toucher **Partager** → **Sur l'écran d'accueil**.
3. L'application s'ouvre ensuite en plein écran avec l'icône dédiée (`apple-touch-icon.png`).

Le mode **hors ligne** (service worker) et l'installation « vraie » PWA nécessitent HTTPS : tester via la build Netlify, ou exposer le poste avec un tunnel (`cloudflared`, `ngrok`).

Pour tester la build de production en local : `npm run build -w frontend` puis `npm run preview -w frontend` (accessible sur `http://<ip>:4173`).

---

## Variables d'environnement

### `backend/.env`

| Variable | Requis | Description |
|---|---|---|
| `DATABASE_URL` | oui | Connexion PostgreSQL. **Non nécessaire sur Netlify** si Netlify Database est utilisée (`NETLIFY_DB_URL` est injectée automatiquement). |
| `DIRECT_URL` | oui | Connexion directe, utilisée par `prisma migrate` (même valeur que `DATABASE_URL` en local). |
| `JWT_SECRET` | oui | Secret access token (≥ 16 car.). **À définir aussi dans les variables Netlify.** |
| `JWT_REFRESH_SECRET` | oui | Secret refresh token (≥ 16 car.). **À définir aussi dans les variables Netlify.** |
| `JWT_ACCESS_TTL` | non | Défaut `15m` |
| `JWT_REFRESH_TTL_DAYS` | non | Défaut `7` |
| `CORS_ORIGIN` | non | Origines autorisées, séparées par des virgules (inutile en tout-Netlify : même origine) |
| `PORT` | non | Défaut `4000` (Render : `10000`) |
| `NODE_ENV` | non | `development` / `production` / `test` |
| `SEED_EMAIL` / `SEED_PASSWORD` | non | Identifiants du compte démo créé par le seed |

### `frontend/.env`

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL de l'API (`/api/v1` en dev via proxy Vite) |

> En production sur Netlify : **ne rien définir** (ou laisser `VITE_API_URL=/api/v1`). Le rewrite Netlify sert l'API sur le même domaine.
> Uniquement si l'API est hébergée séparément : `VITE_API_URL=https://<service>.onrender.com/api/v1`.

---

## Scripts

| Commande | Description |
|---|---|
| `npm run dev` | API + frontend en parallèle |
| `npm run build` | Build shared, backend et frontend |
| `npm run typecheck` | TypeScript sur backend + frontend |
| `npm run lint` | ESLint |
| `npm test` | Tests Vitest (shared + backend) |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` (prod) |
| `npm run db:seed` | Données de démonstration |
| `npm run db:sync-netlify` | Copie les migrations Prisma vers `netlify/database/migrations/` |
| `npm start` | Démarre l'API compilée |

---

## API

Base : `/api/v1` — toutes les routes protégées attendent `Authorization: Bearer <accessToken>`.

| Méthode | Route | Accès |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | public |
| GET | `/auth/me` | authentifié |
| GET/POST | `/farms` | authentifié |
| GET/POST | `/farms/:farmId/members` | WORKER+ / OWNER |
| CRUD | `/farms/:farmId/houses` | MANAGER+ (lecture WORKER+) |
| CRUD | `/farms/:farmId/batches` | MANAGER+ (lecture WORKER+) |
| GET/POST/PATCH/DELETE | `/farms/:farmId/feed` | MANAGER+ (lecture WORKER+) |
| POST | `/farms/:farmId/feed/:feedId/restock` | MANAGER+ |
| GET/POST/PATCH/DELETE | `/farms/:farmId/batches/:batchId/logs` | WORKER+ |
| GET/POST/PATCH | `/farms/:farmId/batches/:batchId/vaccines` | MANAGER+ |
| GET | `/farms/:farmId/dashboard` | membre |
| POST | `/sync` | membre |
| GET | `/health` | public |

Format d'erreur normalisé :

```json
{ "error": { "code": "CONFLICT", "message": "Stock insuffisant…", "details": null } }
```

---

## Synchronisation offline

```http
POST /api/v1/sync
{ "logs": [ { "id": "uuid", "batchId": "uuid", "date": "2026-05-12",
              "mortality": 2, "culling": 0, "feedId": "uuid", "feedKg": 12.5,
              "waterLiters": 30, "avgWeightG": 850, "temperatureC": 28.5,
              "vaccineDone": false, "clientUpdatedAt": "2026-05-12T18:22:00.000Z" } ] }
```

- Maximum **100 entrées** par requête.
- **Idempotent** : UUID client comme clé métier + `@@unique([batchId, logDate])`.
- **Conflit** : last-write-wins sur `clientUpdatedAt`, l'état serveur est renvoyé.
- **Résultat par entrée** : `created`, `updated`, `conflict` ou `rejected`.
- Côté client, la file IndexedDB (`syncQueue`) rejoue automatiquement au retour du réseau et via le bouton « Synchroniser maintenant ».

Réponse :

```json
{ "results": [ { "id": "uuid", "status": "created" } ] }
```

---

## Règles métier

Implémentées dans `shared/src/metrics/goliathMetrics.ts` (source unique) et `backend/src/modules/dailyLogs/dailyLogs.service.ts`.

- **Effectif & stock** : chaque écriture de saisie applique un **delta transactionnel** (`nouveau − ancien`) sous verrou `FOR UPDATE`, sur INSERT/UPDATE/DELETE. Un rejeu avec les mêmes valeurs produit un delta nul.
- **Refus** : effectif ou stock négatif → `409 CONFLICT`.
- **Densité** : `effectif / surface` ; alerte si `> 40/m²` en démarrage (≤ 28 j) ou `> 8/m²` en finition (> 60 j).
- **Mortalité** : `morts / effectif × 100` ; alerte au-delà de `0,5 %/jour`.
- **FCR** : `aliment consommé (kg) / gain de poids (kg)`.

---

## Tests

```bash
npm test
```

- `shared` : métriques (densité, mortalité, FCR, alertes).
- `backend` : sérialisation (décimaux, dates).

La CI exécute aussi les migrations et le seed sur un PostgreSQL éphémère pour valider le schéma.

---

## Déploiement

### 1. Tout sur Netlify (recommandé)

Architecture :

| Composant | Hébergement | Fichier / configuration |
|---|---|---|
| PWA React/Vite (statique) | Netlify (CDN) | `frontend/dist` |
| API Express/Prisma | Netlify Function `api` | `netlify/functions/api.ts` (wrapper `serverless-http` autour de `backend/src/app.ts`) |
| PostgreSQL | **Netlify Database** | `NETLIFY_DB_URL`, injectée automatiquement par Netlify (une branche par déploiement de préversion) |
| Schéma SQL | Migrations Netlify appliquées au déploiement | `netlify/database/migrations/**` (copie des migrations Prisma) |

Le rewrite `/api/v1/*` → `/.netlify/functions/api/:splat` placé dans `netlify.toml` fait arriver l'API sur le **même domaine** que le frontend : pas de CORS, pas de cookie cross-site, pas de variable `VITE_API_URL` à gérer.

> **Prérequis Netlify Database** : l'option est disponible sur les **plans Netlify à crédits** (consommation de crédits pour le calcul et la bande passante de la base ; stockage actuellement gratuit). Si ton plan ne la propose pas, utilise la [base externe](#2-api-séparée-alternative) ci-dessous : le code la gère automatiquement via `DATABASE_URL`.

**Mise en place pas à pas :**

1. **Pousser le code sur GitHub** (`main`).
2. **Importer le dépôt dans Netlify** : *Add new site → Import an existing project* → `juniorgbadoe/FARM`.
   - **Base directory** : vide (racine du monorepo).
   - Si Netlify propose `Configure manually` : Build command `npm run build:shared && npm run db:generate -w backend && npm run build -w frontend`, Publish directory `frontend/dist` (ces valeurs sont de toute façon imposées par `netlify.toml`).
   - Ne pas créer d'apps séparées pour `shared` / `backend`.
3. **Variables d'environnement** (*Site configuration → Environment variables*) — au minimum les deux secrets :
   ```text
   JWT_SECRET=<chaîne aléatoire de 32+ caractères>
   JWT_REFRESH_SECRET=<autre chaîne aléatoire de 32+ caractères>
   ```
   Génération rapide (PowerShell) :
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   - **Ne pas définir `VITE_API_URL`** (si elle existe avec une ancienne URL Render, la supprimer ou la remettre à `/api/v1`).
   - Ne pas définir `DATABASE_URL` / `DIRECT_URL` : Netlify Database fournit `NETLIFY_DB_URL` automatiquement.
   - Facultatif pour le seed : `SEED_EMAIL`, `SEED_PASSWORD` (défaut : `demo@goliath.local` / `changeme123`).
4. **Déployer** (*Trigger deploy → Deploy site*). Au premier déploiement, Netlify :
   - installe les dépendances et génère Prisma Client (moteur `rhel-openssl-3.0.x` + natif) ;
   - construit le frontend et bundle la fonction `api` (Prisma bundlé par esbuild, `argon2` et le moteur Prisma copiés via `external_node_modules` / `included_files`) ;
   - provisionne la base Netlify Database et applique les migrations de `netlify/database/migrations/`.
5. **Vérifier** :
   - `https://<ton-site>.netlify.app/api/v1/health` → `{"status":"ok",...}` ;
   - ouvrir `https://<ton-site>.netlify.app`, créer un compte ou se connecter.
6. **Données de démo (facultatif)** : exécuter le seed une fois contre la base de production.
   - Récupérer la chaîne de connexion : `npx netlify-cli login`, `npx netlify-cli link`, puis `npx netlify-cli database status --branch production --show-credentials` (ou *Data & Storage → Database* dans l'interface Netlify).
   - Puis, dans le dossier du projet :
     ```powershell
     $env:DATABASE_URL="postgresql://..."   # chaîne de connexion de la base Netlify
     $env:DIRECT_URL=$env:DATABASE_URL
     npm run db:seed
     ```
   Le seed est idempotent (upserts) et crée la ferme `Ma Ferme Ma Passion`, le lot `GOL-2026-01`, le stock, le modèle d'entretien et les événements de démo.

**Migrations lors des évolutions du schéma :**

1. Modifier `backend/prisma/schema.prisma`.
2. Créer la migration Prisma : `npm run db:migrate -w backend -- --name ma_migration` (en local).
3. Copier les migrations vers le dossier Netlify : `npm run db:sync-netlify` (recopie chaque `backend/prisma/migrations/*/migration.sql` dans `netlify/database/migrations/`).
4. Pousser : Netlify applique les nouvelles migrations à la base de production (et à la branche de base de chaque Deploy Preview) avant de publier le déploiement.

**Bon à savoir :**

- Les Netlify Functions ont une limite d'exécution de 60 s et démarrent à froid (quelques centaines de ms, un peu plus au premier appel). Le service worker PWA garde l'application utilisable hors ligne et la file Dexie synchronise au retour du réseau.
- Les rate limiters Express sont en mémoire, donc par instance de fonction : les limites restent un garde-fou mais ne sont pas globales. Les cookies `goliath_refresh` utilisent `HttpOnly; Secure; SameSite=None` et restent sur le domaine Netlify.
- **Débogage** : onglet *Functions → api → Logs* dans Netlify (erreurs d'initialisation, migrations, requêtes SQL). Si `JWT_SECRET` manque, la fonction échoue au démarrage avec un message explicite dans ces logs.
- Après un changement de variables d'environnement ou de configuration, relancer un déploiement (les variables sont injectées au runtime, mais `VITE_*` est figé au build).
- Alternative sans GitHub : `npx netlify-cli login`, `npx netlify-cli link`, puis `npx netlify-cli deploy --prod --build`. Le glisser-déposer de `frontend/dist` seul ne déploie **pas** la fonction API ni les migrations : à éviter pour le mode tout-en-Netlify.

### 2. API séparée (alternative)

Utile si Netlify Database n'est pas disponible sur ton plan, ou pour garder l'API sur un service Node classique.

#### 2.1 Base PostgreSQL (Neon, Supabase…)

1. Créer un projet PostgreSQL managé et récupérer l'URL **poolée** et l'URL **directe**.
2. Renseigner côté API :
   ```text
   DATABASE_URL=postgresql://...-pooler.../goliath?sslmode=require&pgbouncer=true&connection_limit=1
   DIRECT_URL=postgresql://...neon.tech/goliath?sslmode=require
   ```
3. Appliquer les migrations Prisma : `npm run db:deploy` (avec `DATABASE_URL` et `DIRECT_URL` définies).

> Dans ce mode, les migrations Netlify (`netlify/database/migrations/`) ne sont pas utilisées : la référence est `backend/prisma/migrations/`. Si tu bascules plus tard sur Netlify Database, lance `npm run db:sync-netlify` pour resynchroniser.

#### 2.2 API sur Render (ou Railway / VPS / Docker)

- **Render Blueprint** : importer `render.yaml` (service `goliath-api`, health check `/api/v1/health`).
- **Build** : `npm ci && npm run build:shared && npm run db:generate -w backend && npm run build -w backend`
- **Start** : `npm run db:deploy -w backend && node backend/dist/server.js`
- **Variables** : `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, `PORT=10000`.
- **`CORS_ORIGIN`** : domaine(s) du frontend séparés par des virgules, p. ex. `https://ma-ferme.netlify.app,https://<nom>--ma-ferme.netlify.app`.
- **Frontend Netlify** (dans ce mode uniquement) : définir `VITE_API_URL=https://<service-api>.onrender.com/api/v1` et **retirer** le rewrite `/api/v1/*` de `netlify.toml` (ou l'API sera cherchée sur le domaine Netlify).
- **Frontend Vercel** : `vercel.json` à la racine (`VITE_API_URL` vers l'API Render, domaine Vercel ajouté à `CORS_ORIGIN`).

Le free tier Render s'endort après inactivité (~30-50 s de réveil). Pour une démo, un ping périodique sur `/api/v1/health` suffit.

### Docker (optionnel)

```bash
docker build -f backend/Dockerfile -t goliath-api .
```

---

## Sécurité

- Mots de passe **argon2id**, refresh tokens opaques **hachés** (SHA-256) en base, rotation et révocation.
- Access token 15 min, refresh cookie `httpOnly`, `SameSite=None; Secure` en production.
- `helmet`, CORS allowlist, rate limiting sur `/auth` et `/sync`.
- Isolation multi-fermes : middleware `requireFarmRole`, jamais uniquement côté client.
- Validation systématique des entrées via Zod (schémas partagés).

---

## Dépannage

| Symptôme | Cause / solution |
|---|---|
| `Environment variable not found: DIRECT_URL` | Renseigner `DIRECT_URL` (même valeur que `DATABASE_URL` en local). |
| `PrismaClientInitializationError` | PostgreSQL non démarré (`docker compose up -d postgres`) ou `DATABASE_URL` erronée. |
| Connexion impossible en prod (API séparée) | Vérifier `CORS_ORIGIN` et `VITE_API_URL`, cookies cross-site, HTTPS. |
| `/api/v1/*` renvoie `index.html` ou 404 sur Netlify | Vérifier que le rewrite `/api/v1/*` est bien avant `/*` dans `netlify.toml`, que la fonction `api` est déployée (onglet *Functions*) et que `VITE_API_URL` n'écrase pas `/api/v1`. |
| Erreur fonction `api` : `Environment variable ...` | Ajouter `JWT_SECRET` et `JWT_REFRESH_SECRET` dans les variables Netlify puis redéployer. |
| Erreur Prisma `Query engine library ... not found` sur Netlify | Vérifier `binaryTargets` (`rhel-openssl-3.0.x`) dans `backend/prisma/schema.prisma` et `included_files` dans `netlify.toml` ; le build doit exécuter `prisma generate`. |
| Erreur de migration Netlify Database | Vérifier que `netlify/database/migrations/` est à jour (`npm run db:sync-netlify`) ; les migrations sont appliquées dans une transaction (pas de `COMMIT`/`ROLLBACK`). |
| `npm install` n'exécute pas Prisma/esbuild (npm 11) | `npm approve-scripts --allow-scripts-pending` puis `npm rebuild`, ou utiliser npm 10. |
| Le service Render dort | Comportement du free tier ; passer au plan payant ou garder un keepalive. |
| Anciennes données affichées hors ligne | Normal : IndexedDB sert le cache ; synchroniser puis recharger. |
| Migrations non appliquées | `npm run db:deploy` (utilise `DIRECT_URL`). |

---

## Feuille de route

- Gestion UI des bâtiments.
- Recalcul complet périodique des agrégats (garde-fou).
- Notifications push (rappels vaccinaux).
- Export PDF/CSV des performances par lot.
- Versionnage des saisies (au-delà du last-write-wins).
