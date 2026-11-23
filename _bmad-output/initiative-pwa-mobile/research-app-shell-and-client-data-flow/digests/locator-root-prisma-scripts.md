# Digest — locator — zone fichiers racine, prisma/, scripts/ @ d8094b8

Toute la recherche s'est faite avec git ls-tree, git grep et git show/log au commit, jamais sur l'arbre de travail.

## 1. [où] Document HTML, fichiers statiques, configuration de build et d'exécution
- `package.json:7 (engines) @ d8094b8` : la version de Node exigée est `"node": ">=22.13.0"`. Le même champ est recopié dans `package-lock.json:28 (packages."") @ d8094b8`. `next` y est verrouillé en 16.4.5 (`package-lock.json:2563`).
- `package.json:10 (scripts) @ d8094b8` : les scripts npm. Les principaux :
  - `dev` = `next dev` ; `build` = `prisma generate && next build` (l.12) ; `start` = `next start` ; `postinstall` = `prisma generate` (l.25) ;
  - `db:*` pour Prisma ; `admin:create` et `password:reset` ;
  - `test` (l.17), `check` (l.18), `test:http` (l.19), `test:migrations` (l.26), `format` (l.20).
- `package.json:28 (dependencies) @ d8094b8` : next 16.4.5, react et react-dom 19.3.1, @prisma/client et @prisma/adapter-pg 7.10.1, pg, bcryptjs, dotenv, @inquirer/prompts. Les devDependencies (l.39) comprennent pglite et pglite-socket. Un bloc `overrides` sur `effect` (l.45) a été ajouté dans d8094b8.
- `next.config.mjs:1 (config) @ d8094b8` : le commentaire d'en-tête dit « fonctionne sur Vercel ou un serveur Node » (runtime Node standard). `production = process.env.NODE_ENV === 'production'` (l.4). Ce fichier n'a ni `output`, ni `images`, ni `env`.
- `next.config.mjs:16 (contentSecurityPolicy) @ d8094b8` : un commentaire indique que les polices Fraunces et Hanken Grotesk sont hébergées par next/font. Le fichier qui les déclare (layout) est hors de la zone.
- `.env.example:3 @ d8094b8` : `DATABASE_URL`, l'URL poolée de Neon. `.env.example:5` : `DATABASE_URL_UNPOOLED`, l'URL directe. `.env.example:7` : `APP_URL=http://localhost:3000`, avec le commentaire « Origine exacte du site, sans slash final ; HTTPS en production » (l.6).
- `README.md:12 (Première installation sur une base vide) @ d8094b8` : la copie vers `.env`, lu par Next.js, la CLI Prisma et les scripts. Les 3 variables sont décrites l.17-20. `README.md:9` : « Node.js 22.13+ (Node 24 conseillé) ».
- `README.md:77 (Commandes) @ d8094b8` : le tableau des commandes. `README.md:91` : « Serveur de production à servir derrière HTTPS ».
- `README.md:123 (Personnalisation et limites) @ d8094b8` : les styles sont dans `src/app/styles/*.css` (importés par `globals.css`) et le titre dans `src/app/layout.jsx`.
- `prisma.config.ts:4 (defineConfig) @ d8094b8` : la CLI Prisma charge `.env` via dotenv et prend l'URL `DATABASE_URL_UNPOOLED || DATABASE_URL` (l.11).
- `scripts/environment.mjs:10 (scriptPrisma) @ d8094b8` : les scripts opérateur lisent `.env` (l.5). Ils refusent une URL absente ou contenant `YOUR-ENDPOINT` (l.12), puis ouvrent PrismaPg avec `max: 1` (l.13).
- `jsconfig.json:5 (compilerOptions.paths) @ d8094b8` : l'alias `@/*` pointe vers `./src/*`.
- `prisma/schema.prisma:2 (generator client) @ d8094b8` : `prisma-client-js`. `prisma/schema.prisma:7 (datasource db)` : postgresql, sans URL. Le commentaire l.6 dit que le runtime passe par l'adaptateur.
- `.gitignore:4 @ d8094b8` : `.env*` est ignoré, sauf `!.env.example` (l.5).
- `prettier.config.mjs:2 @ d8094b8` : printWidth 110, singleQuote, trailingComma all.
- Historique de `.env.example` :
  - eb54a77 y remplace les gabarits par une URL Neon non gabarit, avec identifiants (valeur non reproduite ici).
  - Ce contenu est resté jusqu'à 4533b31.
  - d8094b8 remet des gabarits `USER:PASSWORD@YOUR-ENDPOINT`.
  - 0eae297 fait passer `prisma.config.ts` et `scripts/environment.mjs` de `.env.local` à `.env`.

## 2. [comment] Mise en page adaptative
- Rien dans la zone. Seul `README.md:123 @ d8094b8` renvoie aux styles `src/app/styles/*.css` et à `src/components/Workspace.jsx` (l.124), tous deux hors de la zone.

## 3. [comment] Données côté navigateur
- `README.md:45 (Architecture) @ d8094b8` : `src/hooks` porte « État React et appels réseau (`fetch`) vers les routes API ». `README.md:55` donne le flux « JSX → hook (fetch) → proxy (Origin) → route Next (session, validation, règles) → Prisma → Neon ».
- `scripts/check-structure.mjs:34 (Règle 3) @ d8094b8` : le contrôle de structure interdit `fetch(` dans les fichiers `.jsx`, ce qui force le réseau dans les hooks.
- `next.config.mjs:22 (contentSecurityPolicy) @ d8094b8` : `connect-src 'self'`, avec le commentaire « Les hooks n'appellent que nos propres routes /api ».
- Rien dans la zone sur les options de cache, l'annulation, la gestion des 401 côté client, le rechargement ou l'affichage des erreurs.

## 4. [comment] Cycle de vie de la session
- `prisma/schema.prisma:48 (Session) @ d8094b8` : le modèle `Session` garde `token_hash` en Char(64) (« l'empreinte du jeton, jamais le jeton lui-même »), `user_id` et `expires_at`. La suppression se fait en cascade avec l'utilisateur (l.53). Index sur user_id et expires_at (l.55-56).
- `prisma/migrations/20261108000000_init/migration.sql:19 (CREATE TABLE sessions) @ d8094b8` : la table SQL correspondante, avec `ON DELETE CASCADE` et les index `sessions_user_idx` et `sessions_expiry_idx` (l.25-26).
- `prisma/schema.prisma:113 (RateLimit) @ d8094b8` : le compteur anti force brute (`key`, `attempts`, `reset_at`). La table est créée dans `migration.sql:65`.
- `scripts/reset-password.mjs:26 @ d8094b8` : `tx.session.deleteMany({ where: { user_id } })`, dans la même transaction que la mise à jour du hash. Cela ferme toutes les sessions du compte.
- `scripts/smoke-http.mjs:59 @ d8094b8` : sans session, `/admin`, `/participant` et `/espace` répondent 307 avec `location: /connexion`. Sans session, `GET /api/auth/me` renvoie 401 (l.64). Un POST `/api/auth/login` venant d'une autre Origin renvoie 403 (l.66-71).
- `README.md:49 (Architecture) @ d8094b8` : `src/proxy.js` sert au « Refus des mutations venant d'une autre origine (CSRF), avant toutes les routes `/api` ». `README.md:43` : « les pages protégées vérifient la session côté serveur ». `README.md:75` renvoie à `src/lib/auth.js` pour l'incrément atomique `$queryRaw`.
- Le cookie lui-même (options, durée), `src/proxy.js` et `src/lib` sont hors de la zone. Aucune occurrence de cookie, maxAge, httpOnly, sameSite ou secure dans la zone.

## 5. [qu'est-ce qui touche] En-têtes et mise en cache
- `next.config.mjs:43 (headers) @ d8094b8` : source `'/:path*'`. Les en-têtes envoyés tout le temps :
  - `X-Content-Type-Options: nosniff` (l.49) ;
  - `X-Frame-Options: DENY` (l.51) ;
  - `Referrer-Policy: strict-origin-when-cross-origin` (l.53) ;
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` (l.55).

  Les `productionHeaders` ne s'ajoutent qu'en production (l.56).
- `next.config.mjs:11 (contentSecurityPolicy) @ d8094b8` : les directives de la CSP.
  - `default-src 'self'`
  - `script-src 'self' 'unsafe-inline'` : requis par Next sans nonce, selon le commentaire l.13
  - `style-src 'self' 'unsafe-inline'`
  - `font-src 'self'`
  - `img-src 'self' data:` : le commentaire cite une texture SVG de tokens.css
  - `connect-src 'self'`
  - `object-src 'none'`
  - `base-uri 'self'`
  - `form-action 'self'`
  - `frame-ancestors 'none'`
- `next.config.mjs:33 (productionHeaders) @ d8094b8` : la CSP, plus `Strict-Transport-Security: max-age=63072000; includeSubDomains` (l.36). Le commentaire l.29-31 explique pourquoi ils sont absents en développement (eval et websocket pour le rechargement à chaud, HTTP).
- `next.config.mjs:41 (config.poweredByHeader) @ d8094b8` : `false`.
- `scripts/smoke-http.mjs:38 @ d8094b8` : le test vérifie la CSP (`default-src 'self'`, `frame-ancestors 'none'`), HSTS `max-age` et `x-frame-options: DENY`.
- Historique : les 4 en-têtes de base et `poweredByHeader: false` existent depuis c593c4b ; eb54a77 n'y a ajouté que des commentaires. La CSP et HSTS conditionnés à la production arrivent dans d8094b8.
- Rien dans la zone sur Cache-Control, no-store, revalidate, force-dynamic ou le caractère statique ou dynamique des pages.

## 6. [comment] Tests et contrôles
- `package.json:17 (scripts.test) @ d8094b8` : `node --import ./tests/alias.mjs --test tests/*.test.mjs`, c'est-à-dire node:test avec un chargeur d'alias. Les fichiers `tests/` sont hors de la zone. Le `--import` a été ajouté dans 6c6145f, en même temps que `jsconfig.json`.
- `README.md:52 (Architecture) @ d8094b8` : « Tests unitaires et intégration Prisma/PostgreSQL (PGlite) ». `README.md:93-95` décrit les commandes test, test:migrations et test:http. `README.md:130` : « Les tests utilisent Prisma Client avec un PostgreSQL embarqué local ».
- `scripts/test-prisma-migrations.mjs:7 @ d8094b8` : PGlite en mémoire exposé par PGLiteSocketServer (l.8). Le script lance deux fois `migrate deploy` pour vérifier l'idempotence (l.31-32), exige une seule migration `20261108000000_init` (l.36-37), puis lance `migrate diff --exit-code` contre `prisma/schema.prisma` (l.38-41).
- `scripts/smoke-http.mjs:9 @ d8094b8` : test de fumée HTTP. Il lance `next start` sur 127.0.0.1:3187 avec `APP_URL` réglé sur cette origine, et doit passer après `npm run build` (l.5). Il vérifie :
  - les en-têtes de sécurité (l.38-44) ;
  - que tous les `<script src>` commencent par `/_next/` (l.47-48) ;
  - les polices `.woff2` préchargées depuis `/_next/static/media`, sans googleapis ni gstatic (l.50-51) ;
  - le code 200 et la présence du mot « planning » sur `/`, `/connexion` et `/inscription` (l.53-57) ;
  - les redirections 307, le 401, le 403 sur Origin et le 400 sur corps invalide (l.59-78).
- `scripts/check-structure.mjs:14 @ d8094b8` : le contrôle de structure parcourt src, scripts, tests et prisma. Règle 1 (l.22) : 300 lignes au plus. Règle 2 (l.28) : au moins un commentaire. Règle 3 (l.33) : pas de `fetch(` dans un `.jsx`.
- Couverture du code navigateur dans la zone : seuls smoke-http (HTML rendu, scripts, polices) et la règle 3 de check-structure touchent le code client. Aucun outil de test de composants ou de hooks (jsdom, testing-library, vitest, jest, playwright) ni linter CSS dans la zone. Les dépendances de `package.json` n'en contiennent pas.

## 7. [pourquoi] Forme de l'interface connectée (7 commits suivis)
- `git log d8094b8` donne : c593c4b « Initialisation du projet », 0eae297 « redesing », eb54a77 « redesign du frontend », 6c6145f et fdddbb0 « reforme du projet », 4533b31 « ajout des activites », d8094b8 « amelioration de la securite ». Aucun de ces commits n'a de corps de message.
- `README.md:116 @ c593c4b` : « Interface : `src/components/Workspace.jsx` » existe déjà dans le README initial. La ligne est restée inchangée jusqu'à `README.md:124 @ d8094b8`.
- `README.md:123 @ d8094b8` : « Styles : `src/app/styles/*.css` (importés par `globals.css`) » remplace, dans d8094b8, « Styles : `src/app/globals.css` » de c593c4b.
- Le diff du README dans d8094b8 (l.39-55) change l'architecture décrite :
  - avant : `src/api` (fetch dans client.js), `src/server` (services) et le flux « JSX → hook → src/api → route Next → service → Prisma → Neon » ;
  - après : `src/lib`, `src/proxy.js` et le flux « JSX → hook (fetch) → proxy (Origin) → route Next… ».
- `scripts/check-structure.mjs:33 @ d8094b8` : 6c6145f (« reforme du projet ») remplace deux règles de c593c4b, « JSX n'importe pas /api/ » et « les hooks passent par src/api, jamais par fetch », par une seule : « fetch dans les hooks, interdit dans JSX ». Le même commit enlève la dépendance `zod` de `package.json`.
- `scripts/environment.mjs:3 @ d8094b8` : 6c6145f remplace `createPrismaClient` de `../src/server/database.js` par PrismaClient et PrismaPg instanciés directement, puisque `src/server` disparaît.
- eb54a77 (« redesign du frontend ») modifie 77 fichiers (+2864/−394). Dans la zone, il ajoute des commentaires à next.config, au schéma Prisma (notamment bcrypt dans le commentaire du modèle User) et aux scripts, et ajoute la dépendance `bcryptjs`. 0eae297 (« redesing ») ne touche dans la zone que le passage de `.env.local` à `.env`.
- La zone ne contient aucune trace d'une justification de la barre latérale, des onglets ou du découpage des styles par vue. Ces fichiers (src/components, src/app/styles) sont hors de la zone.

## Cherché sans résultat (dans la zone, @ d8094b8)
- `git grep -i -E "@media|breakpoint|responsive|mobile|largeur"` : aucun résultat.
- `git grep -i -E "Cache-Control|no-store|revalidate|force-dynamic"` : aucun résultat. Les seules occurrences de « static » sont `/_next/static/media` dans smoke-http.
- `git grep -i -E "cookie|maxAge|httpOnly|sameSite|secure"` : aucun résultat.
- `git grep -i -E "AbortController|signal"` : aucun résultat. Pour « 401 », seul `scripts/smoke-http.mjs:64` sort.
- `git grep -i -E "sidebar|barre lat|onglet"` : aucun résultat. `Workspace` n'apparaît qu'en `README.md:124`.
- `git grep -i -E "lang=|metadata|favicon|public/"` : aucun résultat.
- `git ls-tree d8094b8` à la racine : pas de dossier `public/`, ni de `vercel.json`, `.nvmrc`, `.node-version` ou `Dockerfile`.
- `package.json` @ d8094b8 : aucune dépendance de test navigateur ou de composants (jsdom, testing-library, vitest, jest, playwright).
