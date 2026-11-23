# Digest — analyzer — Q5 en-têtes et mise en cache @ d8094b8

Lecture par git uniquement. 12 fichiers ouverts sur 15. Le reste a été lu par `git grep`.

## 1. En-têtes globaux : next.config.mjs
- **load-bearing** `next.config.mjs:43-60 (config.headers) @ d8094b8` : une seule règle, `source: '/:path*'` (l.46). Elle pose toujours quatre en-têtes :
  - `X-Content-Type-Options: nosniff` (l.49)
  - `X-Frame-Options: DENY` (l.51)
  - `Referrer-Policy: strict-origin-when-cross-origin` (l.53)
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()` (l.55)

  Elle ajoute ensuite `...(production ? productionHeaders : [])` (l.56). Le commentaire de la l.42 dit « ajoutés à toutes les pages et routes ».
- **load-bearing** `next.config.mjs:4 (production) @ d8094b8` : `process.env.NODE_ENV === 'production'`. Le commentaire de la l.3 dit que la valeur est vraie pour `next build`/`next start` et fausse pour `next dev`. CSP et HSTS dépendent donc de NODE_ENV au chargement de la config.
- `next.config.mjs:33-37 (productionHeaders) @ d8094b8` : `Content-Security-Policy` = `contentSecurityPolicy` (l.34) et `Strict-Transport-Security: max-age=63072000; includeSubDomains` (l.36).
- **load-bearing** `next.config.mjs:11-27 (contentSecurityPolicy) @ d8094b8` : directives jointes par `'; '` :
  - `default-src 'self'` (l.12)
  - `script-src 'self' 'unsafe-inline'` (l.15). Le commentaire l.13-14 dit : sans nonce, aucun script externe.
  - `style-src 'self' 'unsafe-inline'` (l.17)
  - `font-src 'self'` (l.18)
  - `img-src 'self' data:` (l.20)
  - `connect-src 'self'` (l.22)
  - `object-src 'none'` (l.23)
  - `base-uri 'self'` (l.24)
  - `form-action 'self'` (l.25)
  - `frame-ancestors 'none'` (l.26)
- `next.config.mjs:41 (config.poweredByHeader) @ d8094b8` : `false`, donc pas de `X-Powered-By`.
- La documentation du code le confirme : `docs/ARCHITECTURE.md:64-69 @ d8094b8` décrit CSP et HSTS comme ajoutés en production seulement, absents en développement.

## 2. Proxy (src/proxy.js)
- `src/proxy.js:26 (config) @ d8094b8` : `matcher: '/api/:path*'`.
- `src/proxy.js:12-24 (proxy) @ d8094b8` : ne pose aucun en-tête de réponse, il lit `origin`.
  - l.14 : GET et HEAD passent par `NextResponse.next()`.
  - l.20-21, **rejet** : pour toute autre méthode, un `Origin` absent ou différent de `request.nextUrl.origin` et de `APP_URL` (l.17-18) reçoit un JSON 403, sans `Cache-Control`.

## 3. Routes API : Cache-Control
Deux groupes de routes, rapportés sans classement.

- **Avec `Cache-Control: no-store`**, posé seulement sur la réponse de succès via `NextResponse.json(..., { headers: { 'Cache-Control': 'no-store' } })` :
  - **load-bearing** `src/app/api/auth/me/route.js:19 (GET) @ d8094b8`
  - **load-bearing** `src/app/api/available/route.js:63 (GET) @ d8094b8`
  - **load-bearing** `src/app/api/planning/route.js:92 (GET) @ d8094b8`
  - `src/app/api/invitation/route.js:26 (POST) @ d8094b8`, qui renvoie le code d'invitation en clair.
- **Réponses d'erreur des mêmes routes, sans `Cache-Control`** :
  - 400 : `available/route.js:34`, `planning/route.js:32`
  - 500 : `me/route.js:22`, `available/route.js:67`, `planning/route.js:96`, `invitation/route.js:29`
  - 401/403 venant de `requireUser` : `src/lib/auth.js:96` et `:100 (requireUser) @ d8094b8`, qui rejettent une session absente ou expirée (401) et un rôle différent de celui exigé (403).
- **Routes sans aucun `Cache-Control`** (git grep) : `auth/login` (POST, l.31), `auth/logout` (POST, l.17), `auth/register` (POST, l.23), `declarations` (PUT, l.37), `publish` (POST, l.21), `tasks` (POST l.23, DELETE l.87), tous les `route.js` @ d8094b8.
- Chaque `route.js` n'exporte comme config de segment que `export const runtime = 'nodejs'`. Il n'y a ni `dynamic` ni `revalidate`.

## 4. Set-Cookie (en-tête de session)
- `src/lib/auth.js:30-36 (cookieOptions) @ d8094b8` : `httpOnly`, `secure` si NODE_ENV vaut production, `sameSite: 'lax'`, `path: '/'`, `maxAge` de 7 jours par défaut.
- Posé par `response.cookies.set(...)` :
  - `src/app/api/auth/login/route.js:77 (POST) @ d8094b8`
  - `src/app/api/auth/register/route.js:85 (POST) @ d8094b8`
  - `src/app/api/auth/logout/route.js:24 (POST) @ d8094b8`, avec `cookieOptions(0)` pour effacer le cookie.

## 5. Pages statiques ou dynamiques
Deux mécanismes coexistent, rapportés sans classement.

- **`export const dynamic = 'force-dynamic'`** :
  - **load-bearing** `src/app/admin/page.jsx:5 @ d8094b8`
  - **load-bearing** `src/app/participant/page.jsx:5 @ d8094b8`

  Le commentaire de la l.4 de ces deux pages dit « Toujours rendue à la demande : la page dépend du cookie de session ».
- **Lecture du cookie via `pageUser`** :
  - `src/lib/auth.js:109-114 (pageUser) @ d8094b8` appelle `(await cookies())` de `next/headers` (l.110, import l.14). Sans session, il fait `redirect('/connexion')` (l.111). Avec un mauvais rôle, il redirige vers `/admin` ou `/participant` (l.112).
  - Appelé par `admin/page.jsx:7`, `participant/page.jsx:7` et `src/app/espace/page.jsx:5 (Page) @ d8094b8`.
  - `espace/page.jsx` n'a pas d'export `dynamic` et repose seulement sur l'appel `cookies()`, puis `redirect` (l.6).
- **Aucun export `dynamic`/`revalidate` et aucun appel `cookies`, `headers` ou `searchParams`** (git grep des imports et exports) : `src/app/page.jsx:4 (Home)`, `src/app/connexion/page.jsx:3`, `src/app/inscription/page.jsx:3`, `src/app/not-found.jsx:3`, `src/app/layout.jsx:26 (RootLayout)` (qui n'exporte que `metadata`, l.22, et des polices `next/font/google`, l.2), et `src/app/error.jsx:1` (`'use client'`), tous @ d8094b8.
- `docs/INSTALLATION.md:70 @ d8094b8` : « Ne lancez pas un export statique ». Version : `package.json:34` `"next": "16.4.5"`.

## 6. Côté client : cache de fetch
Ce mécanisme double le `no-store` serveur pour les mêmes routes.
- `src/hooks/usePlanning.js:21-23 (reload) @ d8094b8` : `fetch('/api/planning?...', { cache: 'no-store' })`.
- `src/hooks/useTaskForm.js:39 @ d8094b8` : `fetch('/api/available?...', { cache: 'no-store' })`.
- Les autres `fetch` n'ont pas d'option `cache` : `useAuthForm.js:28`, `useDeclaration.js:59`, `usePlanning.js:69` et `:96`, `useTaskForm.js:64`.

## 7. Vérifications d'en-têtes
- `scripts/smoke-http.mjs:38-44 @ d8094b8`, uniquement sur `GET /` après un build de production (`next start`) :
  - la CSP contient `default-src 'self'` et `frame-ancestors 'none'` (l.41-42) ;
  - `strict-transport-security` contient `max-age=\d+` (l.43) ;
  - `x-frame-options` vaut `DENY` (l.44).
- Même script, l.46-51 : les `<script src>` commencent tous par `/_next/`, une police est préchargée depuis `/_next/static/media` et `fonts.googleapis/gstatic` est absent.
- Même script, l.59-62 : `/admin`, `/participant` et `/espace` sans session répondent 307 avec `location: /connexion`.
- Le script ne vérifie ni `Cache-Control`, ni `X-Content-Type-Options`, ni `Referrer-Policy`, ni `Permissions-Policy`, ni les en-têtes des routes `/api`.

## Cherché sans trouver (@ d8094b8, hors chemins exclus)
- `cache-control`, `max-age`, `s-maxage`, `stale`, `private`, `cache` dans `tests/` : aucun résultat. Aucun test n'affirme un `Cache-Control`.
- `revalidate`, `force-static`, `fetchCache`, `unstable_cache`, `noStore`, `connection(`, `generateStaticParams` dans `src` : aucun résultat.
- `export const dynamic` ailleurs que dans `admin/page.jsx` et `participant/page.jsx` : aucun résultat.
- `setHeader`, `headers.set`, `Vary`, `ETag` dans `src`, `scripts` et `next.config.mjs` : aucun résultat. Seul `NextResponse.json(..., { headers })` pose des en-têtes dans les routes.
- `http-equiv` (CSP en `<meta>`) dans `src` : aucun résultat.
- Nonce de CSP, `report-uri`/`report-to`, `upgrade-insecure-requests` dans `next.config.mjs` : absents.
- `async rewrites`, `async redirects`, `output:`, `experimental` dans `next.config.mjs` : absents.
- Pas de fichier `middleware.js` : seul `src/proxy.js` existe (liste `git ls-tree`).
- Non ouverts entièrement : les routes `login`, `logout`, `register`, `declarations`, `publish`, `tasks`, lues par grep seulement. Il reste 3 fichiers de budget.
