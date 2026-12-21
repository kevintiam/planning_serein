# Digest — analyzer — Q4 cycle de vie d'une session @ d8094b8

Lu par git au commit, 14 fichiers ouverts sur 15, le reste par git grep.

## 1. Naissance
- **load-bearing** : le jeton fait 32 octets aléatoires en base64url, `randomBytes(32).toString('base64url')`. Cité : src/lib/crypto.js:17 (randomToken) @ d8094b8. L'empreinte est un SHA-256 hexadécimal de 64 caractères : src/lib/crypto.js:14 (sha256) @ d8094b8.
- **load-bearing** : `createSession(userId, db = prisma)` crée une ligne Session `{ token_hash: sha256(token), user_id, expires_at: now + SESSION_DURATION_MS }` et renvoie le jeton en clair. Seule l'empreinte va en base. Cité : src/lib/auth.js:45-55 (createSession) @ d8094b8.
- La durée vaut `SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000`, soit 7 jours : src/lib/auth.js:23 @ d8094b8.
- Modèle Session : `token_hash` Char(64) @id, `user_id` Uuid, `expires_at` Timestamptz, relation User en onDelete Cascade, index sur user_id et sur expires_at. Cité : prisma/schema.prisma:49-58 (Session) @ d8094b8. La migration contient le même schéma, avec `REFERENCES users(id) ON DELETE CASCADE` : prisma/migrations/20261108000000_init/migration.sql:20-26 @ d8094b8.
- La session naît à deux endroits :
  - Connexion (POST /api/auth/login) : `createSession(user.id)`, puis `purgeExpired()`, dont l'échec est seulement journalisé (`.catch`), puis `response.cookies.set(COOKIE_NAME, token, cookieOptions())`. Le corps renvoie `{ user: { id, name, email, role, team_id, team_name } }`. Cité : src/app/api/auth/login/route.js:62-78 (POST) @ d8094b8.
  - Inscription (POST /api/auth/register) : le compte (`role: 'participant'`) et la session sont créés dans une même `prisma.$transaction`, via `createSession(user.id, tx)`. Ensuite le cookie est posé et la réponse est 201 `{ registered: true }`. Cité : src/app/api/auth/register/route.js:66-72, 84-86 (POST) @ d8094b8.
- Côté navigateur : `fetch('/api/auth/${mode}', POST JSON)`. En cas de succès, `router.replace('/espace')` puis `router.refresh()`. Cité : src/hooks/useAuthForm.js:28-37 (submit) @ d8094b8.

## 2. Cookie (options et durée)
- `COOKIE_NAME = 'planning_session'` : src/lib/auth.js:20 @ d8094b8.
- **load-bearing** : `cookieOptions(maxAge = SESSION_DURATION_MS / 1000)` renvoie `{ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge }`. La valeur par défaut est 604800 s (7 jours) ; `0` sert à effacer. Cité : src/lib/auth.js:30-36 (cookieOptions) @ d8094b8.
- Aucun attribut `domain` ni `expires` n'est posé. La date d'expiration du cookie et `expires_at` en base sont calculées séparément, mais toutes deux à partir de SESSION_DURATION_MS (src/lib/auth.js:30, 51 @ d8094b8).

## 3. Conservation
- Aucune écriture ne prolonge une session existante. Les seules écritures sur `session` sont `create` (auth.js:47), `deleteMany` (auth.js:168, logout/route.js:21, reset-password.mjs:26) et une création de test (tests/integration.test.mjs:100). La durée est donc fixe à 7 jours depuis la création, sans fenêtre glissante. Tout ceci @ d8094b8.
- Ménage : `purgeExpired()` supprime, dans une seule `$transaction`, les sessions avec `expires_at <= now` et les compteurs RateLimit avec `reset_at <= now`. Il n'est appelé qu'après une connexion réussie, jamais à l'inscription. Cité : src/lib/auth.js:165-171 (purgeExpired), src/app/api/auth/login/route.js:64 @ d8094b8.

## 4. Vérification
- **load-bearing** : `getUserFromToken(token)` renvoie null si le jeton est absent. Sinon il fait `findUnique({ where: { token_hash: sha256(token) } })` en incluant l'utilisateur et le nom de son équipe. Il renvoie null si la session est absente **ou** si `session.expires_at <= new Date()`. Sinon il renvoie `{ id, team_id, name, email, role, team_name }`. Le rôle vient donc de la base, pas du client. Cité : src/lib/auth.js:61-85 (getUserFromToken) @ d8094b8.

### Routes API : `requireUser(request, role?)`
- **load-bearing** : il lit `request.cookies.get(COOKIE_NAME)?.value`. Sans utilisateur, il renvoie `{ error }` avec un 401 `'Veuillez vous connecter.'`. Si un rôle est exigé et ne correspond pas, il renvoie un 403 : `'Accès administrateur requis.'` pour admin, `'Accès réservé aux participants.'` sinon. Sinon il renvoie `{ user }`. Cité : src/lib/auth.js:93-103 (requireUser) @ d8094b8.
- Appels par handler (chaque handler fait `if (error) return error`) :
  - src/app/api/auth/me/route.js:17 (GET), sans rôle ; répond avec `Cache-Control: no-store` (ligne 19)
  - src/app/api/planning/route.js:26 (GET), sans rôle
  - src/app/api/available/route.js:22 (GET), rôle 'admin'
  - src/app/api/declarations/route.js:40 (PUT), rôle 'participant'
  - src/app/api/invitation/route.js:20 (POST), rôle 'admin'
  - src/app/api/publish/route.js:24 (POST), rôle 'admin'
  - src/app/api/tasks/route.js:25 (POST) et :89 (DELETE), rôle 'admin'
  - Sans requireUser : login, register et logout (POST).
  - Tout ceci @ d8094b8.

### Pages serveur : `pageUser(role?)`
- Il lit le cookie via `(await cookies()).get(COOKIE_NAME)`. Sans utilisateur : `redirect('/connexion')`. Avec un rôle différent de celui exigé : `redirect('/admin')` si l'utilisateur est admin, sinon `redirect('/participant')`. Sinon il renvoie l'utilisateur. Cité : src/lib/auth.js:109-114 (pageUser) @ d8094b8.
- Utilisations :
  - src/app/admin/page.jsx:7 (Page) : `pageUser('admin')`, avec `dynamic = 'force-dynamic'` (ligne 5)
  - src/app/participant/page.jsx:7 (Page) : `pageUser('participant')`, avec `force-dynamic` (ligne 5)
  - src/app/espace/page.jsx:5-6 (Page) : `pageUser()` sans rôle, puis `redirect(user.role === 'admin' ? '/admin' : '/participant')`
  - Tout ceci @ d8094b8.
- /connexion, /inscription, / et layout n'importent ni pageUser ni redirect. Un utilisateur déjà connecté n'est donc pas redirigé hors de ces pages (constaté par git grep, voir §8).

### Navigateur
- Sur le chargement mensuel (`reload` dans l'effet), une erreur 401 fait `router.replace('/connexion')`. Cité : src/hooks/usePlanning.js:44-50 (usePlanning, useEffect) @ d8094b8.
- Dans `mutate`, une réponse non-ok, 401 compris, n'est qu'affichée par `setError`, sans redirection. Cité : src/hooks/usePlanning.js:64-85 (mutate) @ d8094b8.

## 5. Fin
- Déconnexion (POST /api/auth/logout) : si le cookie existe, `prisma.session.deleteMany({ where: { token_hash: sha256(token) } })`. Ensuite, toujours, `cookies.set(COOKIE_NAME, '', cookieOptions(0))` et la réponse `{ loggedOut: true }`. La route ne vérifie pas la session. Cité : src/app/api/auth/logout/route.js:17-29 (POST) @ d8094b8.
- Navigateur : POST `/api/auth/logout` avec un corps `'{}'`. En cas de succès, `router.replace('/connexion')` puis `router.refresh()`. Sinon, l'erreur 'La déconnexion a échoué.' est affichée. Cité : src/hooks/usePlanning.js:92-108 (logout) @ d8094b8.
- Expiration : après 7 jours, la session est refusée à la lecture (auth.js:81), puis supprimée par le prochain `purgeExpired` (auth.js:168).
- Révocation par un opérateur : `scripts/reset-password.mjs` change le hachage du mot de passe et fait `tx.session.deleteMany({ where: { user_id } })` dans la même transaction. Toutes les sessions du compte sont supprimées. Cité : scripts/reset-password.mjs:21-27 @ d8094b8.
- Suppression d'un utilisateur : ses sessions partent par cascade SQL (migration.sql:22, schema.prisma:53 @ d8094b8).

## 6. Contrôle d'origine (src/proxy.js)
- **load-bearing** : `proxy(request)` laisse passer GET et HEAD avec `NextResponse.next()`. Pour toute autre méthode, la liste des origines admises est `request.nextUrl.origin`, plus `new URL(process.env.APP_URL).origin` si APP_URL est défini. Si l'en-tête `origin` est absent ou hors de cette liste, la réponse est 403 `'Origine de la requête refusée.'`. Cité : src/proxy.js:12-24 (proxy) @ d8094b8.
- `config = { matcher: '/api/:path*' }` : seules les routes /api passent par ce contrôle, pas les pages. Cité : src/proxy.js:26 @ d8094b8.
- La convention `proxy.js` (anciennement « middleware », src/proxy.js:2) suppose le Next déclaré : `"next": "16.4.5"` (package.json:34 @ d8094b8).
- `.env.example:7` contient `APP_URL=http://localhost:3000`. `scripts/smoke-http.mjs:65` teste le refus d'une origine étrangère (lu seulement par grep).

## 7. Contrôles qui rejettent ou lèvent une erreur sur le chemin
| Où | Ce qui est rejeté | Réponse |
|---|---|---|
| src/proxy.js:20-21 (proxy) | Méthode autre que GET/HEAD sur /api sans `Origin`, ou avec une `Origin` hors de la liste admise | 403 |
| src/lib/auth.js:62 (getUserFromToken) | Jeton vide ou absent | null |
| src/lib/auth.js:81 (getUserFromToken) | Session inconnue, ou `expires_at <= now` | null |
| src/lib/auth.js:95-96 (requireUser) | Aucun utilisateur | 401 |
| src/lib/auth.js:98-100 (requireUser) | Rôle différent de celui exigé | 403 |
| src/lib/auth.js:111 (pageUser) | Aucun utilisateur | redirect('/connexion') |
| src/lib/auth.js:112 (pageUser) | Rôle différent de celui exigé | redirect vers l'espace du rôle réel |
| src/app/api/auth/login/route.js:38-39 | Courriel invalide ou mot de passe vide | 400 |
| src/app/api/auth/login/route.js:45-46 | Plus de 10 tentatives par courriel, ou plus de 100 par IP (si l'IP est connue), sur 15 min | 429 |
| src/app/api/auth/login/route.js:56-58 | Utilisateur inconnu ou mot de passe faux ; comparaison factice si le courriel est inconnu (ligne 54) | 401 générique |
| src/app/api/auth/login/route.js:79-81 | Toute exception | 500 |
| src/app/api/auth/register/route.js:32-43 | Nom hors 2-100 caractères, courriel invalide, mot de passe invalide (message « au moins 12 caractères »), code hors 20-128 caractères | 400 |
| src/app/api/auth/register/route.js:46-50 | Plus de 5 tentatives par courriel ou plus de 30 par code, sur 15 min | 429 |
| src/app/api/auth/register/route.js:58-60 | Code d'invitation sans équipe correspondante | 400 |
| src/app/api/auth/register/route.js:75-79 | Erreur P2002 (courriel déjà pris) ; la transaction est annulée, aucune session n'est créée | 409 |
| src/app/api/auth/register/route.js:81, 87-89 | Toute autre erreur | 500 |
| src/app/api/auth/logout/route.js:26-28 | Exception à la suppression | 500, et le cookie n'est pas effacé |
| src/app/api/auth/me/route.js:18, 20-22 | Erreur renvoyée par requireUser ; exception | Réponse de requireUser ; 500 |
| scripts/reset-password.mjs:10, 12, 14, 18, 23 | Courriel invalide, mot de passe invalide, confirmation différente, opération annulée, compte introuvable | throw, puis `exitCode = 1` |

Toutes les lignes du tableau @ d8094b8.

Le compteur des limites est `isRateLimited(key, max)` : un INSERT … ON CONFLICT … RETURNING atomique sur `sha256(key)`, fenêtre de 15 min, renvoie `attempts > max`. Cité : src/lib/auth.js:129-141 @ d8094b8. L'IP vient de `clientIp` : `x-real-ip`, sinon la dernière valeur de `x-forwarded-for`, sinon null. Cité : src/lib/auth.js:153-158 @ d8094b8.

## 8. Cherché sans le trouver (git grep @ d8094b8, chemins exclus du brief retirés)
- Prolongation ou rotation de session : aucun `session.update` ni `session.upsert`, et `expires_at` n'est écrit qu'à la création (motif `session\.(update|upsert|deleteMany|delete|create)|expires_at`).
- Révocation des autres sessions à la connexion ou à l'inscription : aucune ; seul reset-password.mjs supprime par user_id.
- Garde de session sur /connexion, /inscription, / et layout : aucun `pageUser` ni `redirect` (motif `^import|redirect|pageUser` sur ces fichiers).
- `middleware.js` ou `src/middleware.js` : aucun fichier dans `git ls-tree` ; le seul proxy est src/proxy.js.
- Jeton CSRF dédié, contrôle `Referer` ou `Sec-Fetch-*` : aucun (motif `csrf|referer|sec-fetch`). La protection repose sur Origin (proxy.js) et `sameSite: 'lax'` (auth.js:33).
- Attribut `domain` ou `expires` sur le cookie, et préfixe `__Host-`/`__Secure-` : absents de cookieOptions (auth.js:30-36).
- Non lus : le contenu de `productionHeaders` dans next.config.mjs (seules les lignes 43-61 ont été vues par grep), les composants AuthForm, Workspace et Sidebar, et les corps des routes métier après l'appel à requireUser.
