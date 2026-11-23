# Digest — analyzer — Q6 tests et couverture du code navigateur @ d8094b8

Tout lu par git au commit d8094b8. 12 fichiers ouverts sur 15 : package.json, tests/alias.mjs, tests/calendar.test.mjs, tests/integration.test.mjs, tests/rate-limit.test.mjs, scripts/smoke-http.mjs, scripts/check-structure.mjs, scripts/test-prisma-migrations.mjs, docs/VERIFICATION.md, src/proxy.js, next.config.mjs et src/lib/auth.js (lu en partie). Le reste vient de `git grep`.

## 1. Points d'entrée de la vérification
- **load-bearing** Il y a quatre commandes de vérification :
  - `test` lance `node --import ./tests/alias.mjs --test tests/*.test.mjs`, c'est-à-dire l'exécuteur natif `node:test`.
  - `check` lance `scripts/check-structure.mjs`.
  - `test:http` lance `scripts/smoke-http.mjs`.
  - `test:migrations` lance `scripts/test-prisma-migrations.mjs`.
  - Citations : `package.json:17 (scripts.test) @ d8094b8`, `package.json:18-19 (scripts.check, scripts.test:http) @ d8094b8`, `package.json:26 (scripts.test:migrations) @ d8094b8`.
- **load-bearing** Les devDependencies se limitent à `@electric-sql/pglite`, `@electric-sql/pglite-socket`, `prettier` et `prisma`. Aucune bibliothèque de test pour le navigateur ou le DOM n'est déclarée. `package.json:39-44 (devDependencies) @ d8094b8`
- Le dépôt au commit contient 3 fichiers `*.test.mjs` : calendar, integration et rate-limit, plus le chargeur `tests/alias.mjs`. Aucun fichier de CI trouvé (résultat de `git ls-tree -r d8094b8`).
- Le chargeur `tests/alias.mjs` fait deux réécritures avec `registerHooks` :
  - `@/…` devient `src/…` ;
  - `next/<mot>` devient `next/<mot>.js`.
  - Il imite ainsi les résolutions de Next.js pour Node. Il est nécessaire parce que les routes API et `lib/auth.js` importent par `@/`. Citations : `tests/alias.mjs:7-17 (resolve) @ d8094b8`, `src/lib/auth.js:16-17 (imports) @ d8094b8`.

## 2. `npm test` : 8 tests au total (5 + 1 + 2)
Ce total correspond à « 8 tests réussis » dans `docs/VERIFICATION.md:6 @ d8094b8`.

**Tests unitaires purs, `tests/calendar.test.mjs`** (5 tests, sans base de données) :
- `oldestOpenMonth` : la fermeture du mois est calculée en UTC−12, y compris au passage d'année. `tests/calendar.test.mjs:9-16 (test « Mois terminé ») @ d8094b8`
- `monthDays` (années bissextiles), `shiftMonth` (passage en janvier), `toggleWeekday` (ajout puis retrait). `tests/calendar.test.mjs:18-25 (test « Calendrier bissextile ») @ d8094b8`
- Les validateurs `isValidDate`, `isValidMonth`, `isValidTime`, `isValidEmail` et `isValidUuid`. `tests/calendar.test.mjs:27-39 @ d8094b8`
- `dailyAvailability` : les déclarations non confirmées et les absences sont exclues. `tests/calendar.test.mjs:41-53 @ d8094b8`
- `hashPassword` et `verifyPassword` : format `$2[aby]$12$`, et des phrases de plus de 72 octets restent distinguées. `tests/calendar.test.mjs:55-66 @ d8094b8`
- Les modules importés sont `src/domain/calendar.js`, `src/lib/validation.js`, `src/lib/crypto.js` et `src/lib/planning.js`. `tests/calendar.test.mjs:4-7 @ d8094b8`

**Test d'intégration, `tests/integration.test.mjs`** (1 seul test, un scénario séquentiel) :
- La base est un PGlite en mémoire, exposé sur une socket locale (port 0). Le test lui applique le vrai fichier `prisma/migrations/20261108000000_init/migration.sql`, puis fixe `DATABASE_URL` et `DATABASE_POOL_MAX=1` avant l'import dynamique de `src/lib/prisma.js`. `tests/integration.test.mjs:38-49 @ d8094b8`
- **load-bearing** Les gestionnaires de routes sont importés directement depuis `src/app/api/**/route.js` : register, login, logout, me, planning, declarations, available, tasks, publish, invitation. `tests/integration.test.mjs:50-59 @ d8094b8`
- **load-bearing** Le helper `call` construit une `NextRequest` (cookie `planning_session`, JSON) et appelle le gestionnaire comme une fonction. Il ne passe donc pas par `src/proxy.js` (contrôle de l'en-tête Origin, matcher `/api/:path*`) et n'envoie aucun en-tête `Origin`. Citations : `tests/integration.test.mjs:19-35 (call) @ d8094b8`, `src/proxy.js:12-26 (proxy, config) @ d8094b8`.
- Section Authentification, `tests/integration.test.mjs:76-125 @ d8094b8`. Rejets vérifiés :
  - un `role: 'admin'` dans le corps est ignoré et le compte devient participant (:83-86) ;
  - 409 pour un doublon (:88), 400 pour un courriel invalide (:89) ;
  - 401 sans jeton ou avec un mauvais jeton (:91-92), 401 pour de mauvais identifiants (:95-96) ;
  - la connexion purge les sessions expirées et les compteurs échus (:97-110) ;
  - 429 par IP via `x-forwarded-for` (:112-120) ;
  - le jeton est invalide après déconnexion (:122-125).
- Section Disponibilités et déclarations, `:127-163`. Rejets vérifiés :
  - 403 quand le rôle ne convient pas (:133, :137) ;
  - 400 pour un jour hors du mois (:138-147) ;
  - 400 avec le message `/terminé/` pour un mois clos (:149-155).
  - Le résumé `{ total, notValidated, absent, busy }` est aussi contrôlé (:163).
- Section Tâches, `:165-182`. Rejets vérifiés :
  - 400 pour une activité hors de `ACTIVITIES` (:174-177) ;
  - 409 si la participante est absente (:178), 201 à la création (:179-180), 409 si le créneau est déjà occupé (:181).
- Section Publication, `:184-228` :
  - les tâches sont invisibles avant publication, puis visibles (:186-192) ;
  - le planning reste publié sans conflit (:194-205) et est dépublié en cas de conflit (:207-210) ;
  - seul l'admin republie (:211-217) ;
  - 409 si on publie avec un conflit (:219-225) ;
  - DELETE renvoie 200 puis 404 (:226-228).
- Section Invitation, `:230-234` : après rotation, l'ancien code donne 400 et le nouveau code rattache le compte à l'équipe.
- Le scénario ne crée qu'une seule équipe (`team.create`, une seule fois). `tests/integration.test.mjs:62-64 @ d8094b8`. Pourtant `docs/VERIFICATION.md:20 @ d8094b8` liste « isolation des équipes » dans la couverture.

**Limite de tentatives, `tests/rate-limit.test.mjs`** (2 tests) :
- `isRateLimited`, testé sur PGlite avec `maxConnections: 5` et `DATABASE_POOL_MAX=5` :
  - 30 appels simultanés pour une limite de 10 : exactement 10 passent et 30 sont comptés ;
  - la fenêtre réinitialise le compteur à 1 ;
  - chaque clé a son propre compteur.
  - `tests/rate-limit.test.mjs:13-51 (test « Limite de tentatives : atomique ») @ d8094b8`
- `clientIp` : `x-real-ip` est prioritaire, sinon c'est la dernière valeur de `x-forwarded-for`, sinon `null`. `tests/rate-limit.test.mjs:53-61 (test « Adresse IP du client ») @ d8094b8`

## 3. `npm run test:migrations`, contrôle des migrations
- Le script lance la CLI Prisma (`node_modules/prisma/build/index.js`) contre un PGlite exposé sur socket. `scripts/test-prisma-migrations.mjs:7-26 (command) @ d8094b8`
- Il exécute `migrate deploy` deux fois (idempotence), puis vérifie qu'une seule ligne `_prisma_migrations` existe, nommée `20261108000000_init`. Il lance ensuite `migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code`, qui rejette toute différence entre la base et le schéma. `scripts/test-prisma-migrations.mjs:27-42 @ d8094b8`

## 4. `npm run test:http`, test HTTP de fumée
- Prérequis : un build fait au préalable (« npm run build puis npm run test:http »). Le script lance `next start` sur 127.0.0.1:3187 avec `APP_URL=origin`. Il attend jusqu'à 10 s (40 × 250 ms), sinon `assert.ok(ready)` échoue. Citations : `scripts/smoke-http.mjs:5-16 (top-level) @ d8094b8`, `scripts/smoke-http.mjs:24-37 @ d8094b8`.
- En-têtes vérifiés sur `/` :
  - la CSP contient `default-src 'self'` et `frame-ancestors 'none'` ;
  - HSTS a un `max-age` ;
  - `X-Frame-Options: DENY`.
  - `scripts/smoke-http.mjs:38-44 @ d8094b8`. Ces en-têtes viennent de `next.config.mjs:11-37, 43-58 (headers) @ d8094b8`, et la CSP et HSTS ne sont ajoutés qu'en production.
- HTML de `/` :
  - toutes les balises `<script src>` commencent par `/_next/` ;
  - une police `.woff2` est préchargée depuis `/_next/static/media` ;
  - aucune mention de `fonts.googleapis` ni de `fonts.gstatic`.
  - `scripts/smoke-http.mjs:45-51 @ d8094b8`
- **load-bearing** Pages : `/`, `/connexion` et `/inscription` doivent répondre 200 et contenir le texte `planning` (`:53-57`). Sans session, `/admin`, `/participant` et `/espace` doivent répondre 307 avec `location: /connexion` (`:58-63`). Ces redirections viennent de `pageUser` (`src/lib/auth.js:109-114 (pageUser) @ d8094b8`).
- Rejets d'API vérifiés :
  - `/api/auth/me` sans session donne 401 (`:64`) ;
  - un POST login avec `Origin: https://autre-site.example` donne 403, ce qui exerce `src/proxy.js:16-22` (`:65-71`) ;
  - un POST register avec un corps `{}` et l'origine du site donne 400 (`:72-78`).
- Le serveur est toujours arrêté (`child.kill('SIGTERM')` dans `finally`). `scripts/smoke-http.mjs:82-85 @ d8094b8`

## 5. `npm run check`, contrôle de structure
- Le script parcourt `src`, `scripts`, `tests` et `prisma`. `scripts/check-structure.mjs:14-19 @ d8094b8`
- Règle 1 : un fichier de plus de 300 lignes est une erreur. `:22-27`
- Règle 2 : un fichier sans `/*`, `//`, `--` ou `#` en début de ligne est une erreur. Le motif `--` correspond aussi aux propriétés personnalisées CSS. Tous les fichiers CSS contiennent par ailleurs `/*` (résultat de `git grep -c "/*"`). `:28-32`
- **load-bearing** Règle 3 : un fichier `.jsx` contenant `fetch(` est une erreur, avec le message « fetch interdit dans JSX (à mettre dans un hook) ». La règle ne porte que sur l'extension `.jsx`. `scripts/check-structure.mjs:33-37 @ d8094b8`
- Toute erreur met `process.exitCode = 1`. `:39`

## 6. Ce qui couvre le code exécuté dans le navigateur
Les fichiers marqués `'use client'` sont les 5 hooks `src/hooks/*.js`, `AuthForm.jsx`, `ConfirmDialog.jsx`, `TaskDialog.jsx`, `Workspace.jsx` et `src/app/error.jsx` (résultat de `git grep -l "use client" d8094b8 -- src`).

**Hooks (`src/hooks/*.js`)**
- **load-bearing** Aucun test ni script n'importe `src/hooks` ou `src/components`. La recherche `git grep -E "hooks/|components/|\.jsx|\.css|react|jsdom|playwright|…" d8094b8 -- tests scripts` ne trouve rien dans `tests/` ni `scripts/`.
- Les seuls appels `fetch` du code `src` sont dans les hooks :
  - `src/hooks/useAuthForm.js:28` ;
  - `useDeclaration.js:59` ;
  - `usePlanning.js:21, 69, 96` ;
  - `useTaskForm.js:39, 64`, tous @ d8094b8.
  - La règle 3 garantit qu'il n'y en a pas dans les `.jsx`. Elle ne vérifie rien dans les hooks eux-mêmes, qui ne relèvent que des règles 1 et 2.
- Couverture indirecte : les hooks importent `toggleWeekday`, `shiftMonth` et `currentMonth` depuis `domain/calendar.js` (`src/hooks/useDeclaration.js:4`, `src/hooks/usePlanning.js:5` @ d8094b8). `toggleWeekday` et `shiftMonth` sont testés unitairement ; `currentMonth` n'est appelé par aucun test. Les routes `/api` que les hooks appellent sont testées au niveau des gestionnaires (section 2).

**Composants (`src/components/*.jsx`) et `src/app/error.jsx`**
- Le seul contact avec un rendu est le HTML rendu côté serveur, lu par le test de fumée sous forme de texte (`response.text()` puis expressions régulières) :
  - `/` rend `PlanningPreview` (`src/app/page.jsx:3 @ d8094b8`) ;
  - `/connexion` et `/inscription` rendent `AuthForm` (`src/app/connexion/page.jsx:2`, `src/app/inscription/page.jsx:2` @ d8094b8).
  - Le script n'exécute aucun JavaScript de la page : pas d'hydratation, pas d'interaction.
- `Workspace` et ses sous-composants (pages `/admin` et `/participant`) ne sont jamais rendus par le test de fumée, qui ne reçoit que des 307 faute de session. Voir `src/app/admin/page.jsx:3,7` et `src/app/participant/page.jsx:3,7` @ d8094b8.
- Fonctions de domaine utilisées par les composants :
  - testées : `monthDays` et `dailyAvailability` ;
  - non appelées par les tests : `monthOffset`, `todayKey`, `WEEKDAYS`, `monthLabel` et `initials`.
  - Citations : `src/components/Workspace.jsx:8`, `AvailabilityCalendar.jsx:2`, `PlanningCalendar.jsx:3`, `MonthBar.jsx:2`, `Sidebar.jsx:2`, et `src/domain/calendar.js:3-51`, `src/domain/format.js:3` @ d8094b8.
- `error.jsx` n'est couvert que par les règles 1 et 2 du contrôle de structure.

**CSS (`src/app/globals.css`, `src/app/styles/*.css`)**
- Seules les règles 1 (300 lignes au plus) et 2 (présence d'un commentaire) s'appliquent, car les fichiers sont sous `src`. Le test de fumée ne charge aucune feuille de style. Côté présentation, il ne vérifie que la police `.woff2` préchargée et la CSP.

**Documentation du code**
- `docs/INSTALLATION.md:99-101 @ d8094b8` renvoie à une vérification manuelle du « parcours complet dans votre navigateur après installation ».
- `docs/VERIFICATION.md:24 @ d8094b8` précise que la concurrence multi-connexions réelle sur Neon n'est pas simulée.

## Cherché sans trouver (au commit d8094b8)
- **Outils de test navigateur, DOM ou couverture** : aucune mention de jsdom, happy-dom, Playwright, Puppeteer, Testing Library, Vitest, Jest, Cypress, c8 ou `--experimental-test-coverage`. Recherche : `git grep -E "jsdom|happy-dom|playwright|puppeteer|testing-library|vitest|jest|cypress|c8|coverage|experimental-test-coverage" d8094b8 -- tests scripts package.json docs README.md`.
- **Hooks, composants ou CSS importés par un test ou un script** : aucun import (même recherche, motifs `hooks/|components/|\.jsx|\.css`).
- **Test de `src/proxy.js` dans `npm test`** : `proxy` n'est importé par aucun test (`tests/integration.test.mjs:50-59`). Il n'est exercé que par le test de fumée (`scripts/smoke-http.mjs:65-71`).
- **Second scénario d'équipe** : `git grep -n "team\.create|team_id" d8094b8 -- tests` ne trouve qu'une seule création d'équipe (`tests/integration.test.mjs:64`).
- **Configuration de CI** : aucun chemin de type `.github`, workflow ou husky (`git ls-tree -r --name-only d8094b8`).
- **Budget** : 12 fichiers ouverts sur 15. Non ouverts : le corps des hooks et des composants (seuls leurs imports et leurs `fetch` ont été lus par grep), `src/lib/prisma.js`, et `src/lib/auth.js` hors des lignes 1-20 et 80-115.
