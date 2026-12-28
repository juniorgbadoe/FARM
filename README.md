# Ma Ferme Ma Passion

PWA **offline-first** de gestion d'élevage de poulets Goliath : lots, bâtiments, saisie quotidienne, stock de provende, prophylaxie et alertes métier.

- **Frontend** : React 18 + TypeScript + Vite + Tailwind + PWA (Workbox) + Dexie (IndexedDB)
- **Backend** : Node.js + TypeScript + Express + Prisma
- **Base** : PostgreSQL (local en dev, **Neon** en production)
- **Déploiement** : Frontend **Netlify** · API **Render** · DB **Neon**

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
├── render.yaml      # Blueprint Render (API)
├── netlify.toml     # Build + redirections SPA + en-têtes pour Netlify (PWA)
└── vercel.json      # Build frontend pour Vercel (alternative)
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
En production, `VITE_API_URL` pointe directement vers l'API Render (HTTPS) et le domaine Netlify doit figurer dans `CORS_ORIGIN`.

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
| `DATABASE_URL` | oui | Connexion PostgreSQL (poolée sur Neon) |
| `DIRECT_URL` | oui | Connexion directe, utilisée par `prisma migrate` |
| `JWT_SECRET` | oui | Secret access token (≥ 16 car.) |
| `JWT_REFRESH_SECRET` | oui | Secret refresh token (≥ 16 car.) |
| `JWT_ACCESS_TTL` | non | Défaut `15m` |
| `JWT_REFRESH_TTL_DAYS` | non | Défaut `7` |
| `CORS_ORIGIN` | non | Origines autorisées, séparées par des virgules |
| `PORT` | non | Défaut `4000` (Render : `10000`) |
| `NODE_ENV` | non | `development` / `production` / `test` |

### `frontend/.env`

| Variable | Description |
|---|---|
| `VITE_API_URL` | URL de l'API (`/api/v1` en dev via proxy Vite) |

> En production : `VITE_API_URL=https://<service>.onrender.com/api/v1`.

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

### 1. Neon (PostgreSQL)

1. Créer un projet Neon (`goliath-prod`) et une branche `main`.
2. Récupérer l'URL **poolée** (`...-pooler.neon.tech`) et l'URL **directe**.
3. Configurer côté Render :
   ```
   DATABASE_URL=postgresql://...-pooler.../goliath?sslmode=require&pgbouncer=true&connection_limit=1
   DIRECT_URL=postgresql://...neon.tech/goliath?sslmode=require
   ```
4. Les migrations sont appliquées au démarrage (`prisma migrate deploy`).

> Astuce CI/preview : utiliser une branche Neon dédiée aux tests.

### 2. Render (API)

Deux options :

- **Blueprint** : importer `render.yaml` (service `goliath-api`, health check `/api/v1/health`).
- **Manuel** :
  - Build : `npm ci && npm run build:shared && npm run db:generate -w backend && npm run build -w backend`
  - Start : `npm run db:deploy -w backend && node backend/dist/server.js`
  - Variables : `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, `PORT=10000`.
  - `CORS_ORIGIN` : une ou plusieurs origines séparées par des virgules, p. ex. `https://ma-ferme.netlify.app,https://<nom>--ma-ferme.netlify.app` (ou le domaine Vercel si utilisé).

Le free tier s'endort après inactivité (~30-50 s de réveil). Pour une démo, un ping périodique sur `/api/v1/health` suffit.

### 3. Netlify (PWA) — recommandé

Le fichier `netlify.toml` à la racine contient tout le nécessaire : build du monorepo, fallback SPA `/* → /index.html 200`, en-têtes de cache pour `sw.js`, le manifeste et `/assets`.

**Option A — via l'interface Netlify (GitHub) :**

1. Pousser le code sur GitHub (`main`).
2. Sur Netlify : **Add new site → Import an existing project** → choisir le dépôt.
3. Laisser **Base directory** vide (racine du monorepo) ; Netlify lit `netlify.toml` (build `npm run build:shared && npm run build -w frontend`, sortie `frontend/dist`).
4. **Site configuration → Environment variables** : ajouter
   `VITE_API_URL=https://<service-api>.onrender.com/api/v1`
   (l'URL Render de l'étape 2, sans slash final).
5. Déployer. Récupérer l'URL fournie (ex. `https://ma-ferme.netlify.app`).
6. Sur Render, mettre à jour `CORS_ORIGIN` de l'API avec ce domaine (voir « Important — cookies et CORS » ci-dessous).

**Option B — en ligne de commande (sans passer par GitHub) :**

```bash
npx netlify-cli login            # ouvre le navigateur pour autoriser le compte
npx netlify-cli init             # créer/lier le site (pas de build auto si demandé)
npx netlify-cli env:set VITE_API_URL "https://<service-api>.onrender.com/api/v1"
npx netlify-cli deploy --prod --build
```

**Option C — glisser-déposer (sans CLI) :**

```bash
$env:VITE_API_URL="https://<service-api>.onrender.com/api/v1"   # PowerShell
npm run build:shared && npm run build -w frontend
```

Puis glisser le dossier `frontend/dist` sur https://app.netlify.com/drop (les redirections de `netlify.toml` ne s'appliquent pas en drag & drop ; le fichier `_redirects` copié dans `dist` prend le relais).

**Important — cookies et CORS :**

- Ajouter le domaine Netlify **et** le domaine de préversion éventuel (`https://<nom>--<site>.netlify.app`) à `CORS_ORIGIN` sur Render, séparés par des virgules.
- En production, le refresh token utilise `SameSite=None; Secure` (déjà configuré) : les cookies cross-site fonctionnent entre Netlify (HTTPS) et Render (HTTPS). En local, le refresh se fait via le proxy Vite.
- Vider le cache du service worker (ou recharger deux fois) après un changement de `VITE_API_URL` : la variable est figée à la compilation.

### 4. Vercel (PWA, alternative)

- Importer le dépôt, **Root Directory = racine du monorepo** (le `vercel.json` racine gère le build).
- Build : `npm run build:shared && npm run build -w frontend` → sortie `frontend/dist`.
- Variable : `VITE_API_URL=https://<service>.onrender.com/api/v1`.
- Ajouter le domaine Vercel à `CORS_ORIGIN` sur Render. En production, le refresh token utilise `SameSite=None; Secure` (les cookies cross-site sont nécessaires entre Vercel et Render).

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
| Connexion impossible en prod | Vérifier `CORS_ORIGIN` et `VITE_API_URL`, cookies cross-site, HTTPS. |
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
