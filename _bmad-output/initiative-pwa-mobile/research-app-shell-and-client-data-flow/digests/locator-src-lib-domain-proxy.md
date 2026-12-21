# Digest — locator — zone src/lib/, src/domain/, src/proxy.js @ d8094b8

Fichiers de la zone à d8094b8 : src/domain/activities.js, src/domain/calendar.js, src/domain/format.js, src/lib/auth.js, src/lib/crypto.js, src/lib/planning.js, src/lib/prisma.js, src/lib/validation.js, src/proxy.js.

## Q1 [où] Document HTML, fichiers statiques, build et exécution
Rien dans la zone sur le document HTML, les polices ou les fichiers statiques. La zone ne fait que lire des variables d'environnement :
- `src/lib/prisma.js:15 (createClient) @ d8094b8` : `DATABASE_URL`, chaîne de connexion de l'adaptateur `PrismaPg`.
- `src/lib/prisma.js:16-17 (createClient) @ d8094b8` : `DATABASE_POOL_MAX`, 5 par défaut. Le commentaire dit que les tests le mettent à 1.
- `src/lib/prisma.js:19,22 (createClient) @ d8094b8` : délai de connexion de 10 s (« Neon peut mettre quelques secondes à se réveiller »). Transactions : `maxWait` 10 s, `timeout` 15 s.
- `src/lib/prisma.js:27 (prisma) @ d8094b8` : `NODE_ENV` différent de `production`, alors le client est gardé dans `globalThis` pour le rechargement à chaud.
- `src/lib/auth.js:32 (cookieOptions) @ d8094b8` : `NODE_ENV === 'production'` décide de l'option `secure` du cookie.
- `src/proxy.js:18 (proxy) @ d8094b8` : `APP_URL` est facultative et ajoute une origine permise.
- `src/lib/crypto.js:4,7 (module lib/crypto) @ d8094b8` : importe `node:crypto`. Le fichier évite les imports `@/` parce que des scripts Node l'utilisent aussi (`admin:create`, `password:reset`).

## Q2 [comment] Mise en page selon la largeur
Aucun point de rupture, aucune règle CSS, rien sur la barre latérale ou les onglets dans la zone. Seule la logique de données des grilles de calendrier s'y trouve :
- `src/domain/calendar.js:3 (WEEKDAYS) @ d8094b8` : en-têtes des colonnes, la semaine commence le lundi.
- `src/domain/calendar.js:13 (monthDays) @ d8094b8` : la liste des jours du mois.
- `src/domain/calendar.js:23 (monthOffset) @ d8094b8` : le nombre de cases vides avant le 1er dans une grille qui commence le lundi.
- `src/domain/calendar.js:37 (toggleWeekday) @ d8094b8` : cocher ou décocher tout un jour de semaine.
- `src/domain/calendar.js:45 (todayKey) @ d8094b8` : la clé de la case du jour.
- `src/domain/calendar.js:51 (dailyAvailability) @ d8094b8` : le nombre de participants disponibles par jour.
- `src/domain/format.js:3 (initials) @ d8094b8` : les initiales des avatars.

## Q3 [comment] Données entre navigateur et serveur
Aucun `fetch`, `AbortController` ni option de cache dans la zone. On n'y trouve que les réponses d'erreur produites côté serveur, que les hooks reçoivent :
- `src/lib/auth.js:96 (requireUser) @ d8094b8` : 401 avec le corps JSON `{ error: 'Veuillez vous connecter.' }`.
- `src/lib/auth.js:98-100 (requireUser) @ d8094b8` : 403 avec « Accès administrateur requis. » ou « Accès réservé aux participants. ».
- `src/proxy.js:21 (proxy) @ d8094b8` : 403 avec `{ error: 'Origine de la requête refusée.' }`.
- `src/lib/planning.js` (`markDraft`, vers la ligne 85 du fichier) `@ d8094b8` : après toute modification, le planning du mois repasse en brouillon (`published_at: null`). C'est un effet côté serveur, pas un rechargement côté client.

## Q4 [comment] Cycle de vie d'une session
- `src/lib/auth.js:20 (COOKIE_NAME) @ d8094b8` : le cookie s'appelle `planning_session`.
- `src/lib/auth.js:23 (SESSION_DURATION_MS) @ d8094b8` : une session dure 7 jours.
- `src/lib/auth.js:30-36 (cookieOptions) @ d8094b8` : `httpOnly: true`, `secure` en production seulement, `sameSite: 'lax'`, `path: '/'`, `maxAge` de 7 jours en secondes. Avec `maxAge` à 0, le cookie est effacé.
- `src/lib/auth.js:45 (createSession) @ d8094b8` : le jeton est créé par `randomToken()`. Seule son empreinte `sha256` est stockée dans `Session.token_hash`, avec `expires_at`. La fonction accepte une transaction (`db`).
- `src/lib/auth.js:61-85 (getUserFromToken) @ d8094b8` : recherche par empreinte. Une session absente ou dont `expires_at <= now` donne `null`. Renvoie `{ id, team_id, name, email, role, team_name }`.
- `src/lib/auth.js:93 (requireUser) @ d8094b8` : contrôle des routes API. Lit `request.cookies` et renvoie `{ user }` ou `{ error }` (401 ou 403).
- `src/lib/auth.js:109-113 (pageUser) @ d8094b8` : contrôle des pages serveur. Lit `cookies()` de `next/headers`. Sans session, redirection vers `/connexion`. Avec un mauvais rôle, redirection vers `/admin` ou `/participant`.
- `src/lib/auth.js:129 (isRateLimited) @ d8094b8` : fenêtre de 15 minutes, en une seule requête SQL atomique (`INSERT … ON CONFLICT … RETURNING`). La clé est hachée en SHA-256.
- `src/lib/auth.js:153 (clientIp) @ d8094b8` : lit `x-real-ip`, sinon la dernière valeur de `x-forwarded-for`. Sans ces en-têtes, renvoie `null` et la limite par IP est ignorée.
- `src/lib/auth.js:165 (purgeExpired) @ d8094b8` : supprime les sessions expirées et les compteurs échus. Le commentaire dit qu'elle est appelée après chaque connexion réussie.
- `src/lib/crypto.js:14,17 (sha256, randomToken) @ d8094b8` : empreinte en hexadécimal et jeton de 32 octets en base64url.
- `src/lib/crypto.js:23-34 (prehash, hashPassword, verifyPassword, getDummyHash) @ d8094b8` : SHA-256 puis bcrypt avec un coût de 12. Un hachage factice garde un temps de réponse constant quand le courriel n'existe pas.
- `src/lib/validation.js:12 (isValidPassword) @ d8094b8` : mot de passe de 12 à 128 caractères.
- `src/proxy.js:12-26 (proxy) @ d8094b8` : contrôle d'origine.
  - `GET` et `HEAD` passent.
  - Les autres méthodes exigent un en-tête `Origin` égal à `request.nextUrl.origin` ou à l'origine de `APP_URL`. Sinon, 403.
  - `config.matcher` vaut `'/api/:path*'` : seules les routes API passent par là, pas les pages.

## Q5 [qu'est-ce qui touche] En-têtes et mise en cache
Aucun `Cache-Control`, aucune CSP, aucun `dynamic` ou `revalidate` dans la zone. Le seul point qui touche la réponse :
- `src/proxy.js:14,23 (proxy) @ d8094b8` : `NextResponse.next()` ne modifie aucun en-tête. La ligne 21 renvoie une réponse JSON 403.
- L'utilisation de `cookies()` dans `pageUser` (`src/lib/auth.js:110 (pageUser) @ d8094b8`) est le seul lien de la zone avec le rendu dynamique. C'est une simple observation, la zone ne déclare rien à ce sujet.

## Q6 [comment] Tests
La zone ne contient aucun test. On y trouve seulement des points d'entrée prévus pour les tests :
- `src/lib/planning.js:24-27 (oldestOpenMonth) @ d8094b8` : paramètre `now` « utile aux tests ».
- `src/lib/prisma.js:16 (createClient) @ d8094b8` : les tests passent `DATABASE_POOL_MAX=1`.
- `src/lib/auth.js:148-149 (clientIp) @ d8094b8` : sans en-tête, comme en tests, renvoie `null`.
- `src/domain/format.js:1 @ d8094b8` : le module se dit « sans dépendance au navigateur ».
- `src/domain/calendar.js` (toutes les fonctions) `@ d8094b8` : fonctions pures. Le commit 6c6145f modifie `tests/calendar.test.mjs` en même temps. Ce fichier est hors zone et n'a pas été ouvert.

## Q7 [pourquoi] Historique des fichiers de la zone (`git log d8094b8 -- src/lib src/domain src/proxy.js`)
Aucun des commits ci-dessous n'a de corps de message. Seuls les titres et les diffs servent de preuve.
- **c593c4b « Initialisation du projet »** : ajoute `src/domain/calendar.js` et `src/domain/validation.js` (zod).
- **0eae297 « redesing »** : ne touche aucun fichier de la zone (stat : `globals.css`, `page.jsx`, `AuthForm.jsx`, `PlanningPreview.jsx`).
- **eb54a77 « redesign du frontend » (2026-11-09)** : 77 fichiers au total. Dans la zone :
  - `src/domain/calendar.js` reçoit `todayKey` et `dailyAvailability`, ainsi que des commentaires.
  - `src/domain/format.js` est créé, avec `initials` pour les avatars.
  - `src/domain/validation.js` ne reçoit que des commentaires.
- **6c6145f « reforme du projet » (2026-11-10)** : 49 fichiers.
  - Supprimés : `src/domain/validation.js` (zod), `src/server/*` (`auth-service`, `crypto`, `database`, `errors`, `http`, `page-access`, `planning-service`, `rate-limit`) et `src/api/*` (`client`, `auth`, `planning`).
  - Créés : `src/lib/auth.js`, `src/lib/crypto.js`, `src/lib/prisma.js`, `src/lib/validation.js` (fonctions sans zod) et `src/proxy.js`. Le proxy n'acceptait alors que l'origine `APP_URL`.
  - `src/server/planning-queries.js` est renommé `src/lib/planning.js`.
- **fdddbb0 « reforme du projet »** : `src/lib/validation.js` retire l'obligation d'un courriel `@lacitec.on.ca` dans `isValidEmail`.
- **4533b31 « ajout des activites »** :
  - ajoute `src/domain/activities.js` (`ACTIVITIES`, liste partagée par TaskDialog et `/api/tasks`) ;
  - `src/proxy.js` accepte en plus `request.nextUrl.origin`, pour les URL Vercel de prévisualisation et les domaines personnalisés ;
  - modifie aussi `src/lib/validation.js`.
- **d8094b8 « amelioration de la securite » (2026-11-21)** :
  - `src/lib/auth.js` : `isRateLimited` passe à une requête SQL atomique, `clientIp` et `purgeExpired` sont ajoutées ;
  - `src/lib/planning.js` : ajout de `oldestOpenMonth`.

Rien dans la zone n'explique la forme Workspace, barre latérale, onglets ou les styles par vue. La zone n'a reçu que des aides de domaine (`calendar`, `format`) lors du redesign.

## Cherché sans résultat (`git grep` à d8094b8, limité à `src/lib src/domain src/proxy.js`)
- `fetch\(|AbortController|signal|cache|no-store|Cache-Control|revalidat` : aucun appel réseau ni option de cache. Les seules correspondances sont des en-têtes de requête et `redirect`, déjà cités.
- `workspace|sidebar|onglet|barre|tab|media|breakpoint|mobile` : aucun résultat sur la mise en page. Les seules correspondances sont dans des mots comme « tableau » ou « table ».
- `font|lang|metadata|viewport|Content-Security|dynamic|force-|NEXT_PUBLIC|engines|runtime` : aucun résultat, en dehors de `node:crypto` et du commentaire `DATABASE_POOL_MAX`.
- `test|vitest|jest` : aucun fichier de test dans la zone. Seuls apparaissent des commentaires et des appels `.test()` de regex.
