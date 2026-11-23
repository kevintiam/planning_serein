# Digest — locator — zone src/app/ @ d8094b8

Lue uniquement par git au commit d8094b8 (git ls-tree, git show, git grep et git log). La zone contient 28 fichiers : 10 pages ou fichiers spéciaux, 10 routes API, globals.css et 8 feuilles sous styles/.

## Q1 [où] Document HTML commun, fichiers statiques, configuration de build et d'exécution
- `src/app/layout.jsx:28 (RootLayout) @ d8094b8` : `<html lang="fr">`, avec les classes des variables de police posées sur html.
- `src/app/layout.jsx:22 (metadata) @ d8094b8` : titre « Planning Serein » et description de l'onglet.
- `src/app/layout.jsx:10 (display) @ d8094b8` : police Fraunces chargée par `next/font/google` (axes SOFT et opsz, italique, variable `--font-display`).
- `src/app/layout.jsx:19 (body) @ d8094b8` : Hanken Grotesk, variable `--font-body`.
- `src/app/layout.jsx:5 (RootLayout) @ d8094b8` : un commentaire dit que les polices sont téléchargées au build et servies par le site sous /_next/static/media, sans requête vers Google, pour que la CSP reste limitée au site.
- `src/app/styles/tokens.css:30 (:root) @ d8094b8` : `--display` et `--body` reprennent `var(--font-display)` et `var(--font-body)`, avec des polices de secours.
- `src/app/globals.css:3 @ d8094b8` : point d'entrée des styles. Il importe les 8 feuilles dans l'ordre tokens, controls, auth, sidebar, layout, calendar, panels, responsive.
- Runtime : les 10 fichiers de route déclarent `export const runtime = 'nodejs'`, par exemple `src/app/api/auth/login/route.js:12 @ d8094b8`.
- Le reste de la question est hors zone : public/, package.json (scripts npm et version de Node), next.config.mjs et les fichiers .env. Aucun `process.env` dans src/app.

## Q2 [comment] Adaptation à la largeur de l'écran
**Points de rupture.** Tous sont dans `src/app/styles/responsive.css` :
- `:2 @ d8094b8` : 1100px. La barre latérale passe à 232px, les marges internes rétrécissent et `.page-heading` passe en colonne.
- `:25 @ d8094b8` : 860px. `.auth-page` passe en colonne flex ; `.preview-card` et `.story-footnote` sont masqués.
- `:49 @ d8094b8` : 760px, la bascule mobile.
- `:216 @ d8094b8` : `prefers-reduced-motion`, qui coupe les animations et transitions.

**Barre latérale et onglets.**
- `src/app/styles/sidebar.css:2 (.workspace) @ d8094b8` : `--sidebar: 268px` en flex.
- `sidebar.css:9 (.sidebar) @ d8094b8` : barre fixe sur toute la hauteur.
- `sidebar.css:63 (nav) @ d8094b8` : nav en grille verticale ; `:94 (nav button.active)` pour l'onglet actif.
- `src/app/styles/layout.css:3 (.main-area) @ d8094b8` : décalage `margin-left: var(--sidebar)`.
- Sous 760px :
  - `responsive.css:50-61 @ d8094b8` : `.workspace` passe en bloc et la barre latérale devient un en-tête en grille `1fr auto`.
  - `responsive.css:66-70 @ d8094b8` : `.team-title`, `.nav-label` et `.sidebar-note` sont masqués.
  - `responsive.css:71-85 @ d8094b8` : la nav devient une rangée d'onglets flex (`flex: 1`).
  - `responsive.css:86-107 @ d8094b8` : le profil est réduit à l'avatar et au bouton.
  - `responsive.css:108-117 @ d8094b8` : `.main-area` à 100 % et header non collant.

**Grilles des calendriers.**
- `src/app/styles/calendar.css:2 (.calendar-scroll) @ d8094b8` : `overflow-x: auto`.
- `calendar.css:6-11 (.week-grid, .calendar-grid) @ d8094b8` : `repeat(7, minmax(0, 1fr))` avec `min-width: 700px`.
- `calendar.css:42 (.day) @ d8094b8` : cases de 132px de hauteur minimale.
- `responsive.css:165-184 @ d8094b8` : dans la vue de déclaration (`.calendar-scroll:has(.selectable)`), `min-width: 0` sur mobile. Les cases descendent à 64px et le libellé est masqué (`font-size: 0`) ; le commentaire de la ligne 164 dit qu'il reste porté par aria-label.
- La vue administrateur garde son défilement horizontal à 700px.

**Fenêtres de dialogue.**
- `src/app/styles/panels.css:96 (dialog) @ d8094b8` : `width: min(460px, calc(100% - 32px))`, `max-height: 90vh`, `::backdrop` à la ligne 111.
- `panels.css:178 (dialog.confirm) @ d8094b8` : 400px de large.
- `responsive.css:211 @ d8094b8` : marges réduites sur mobile.

**Tableau de l'équipe.**
- `panels.css:3 (.table-scroll) @ d8094b8` : `overflow: auto`.
- `panels.css:14 (th, td) @ d8094b8` : cellules en 16px 24px.
- `responsive.css:201 @ d8094b8` : 14px 16px sur mobile.

**Taille des zones cliquables.**
- `src/app/styles/controls.css:10-17 (button) @ d8094b8` : boutons en 10px 16px.
- `layout.css:153 (.month-nav button) @ d8094b8` : 38×38px.
- `panels.css:121 (.close) @ d8094b8` : 36×36px.
- `calendar.css:102 (.day-title::after) @ d8094b8` : le bouton de date couvre toute la case.
- `calendar.css:127-136 @ d8094b8` : les tâches laissent passer le clic, sauf « Retirer ».
- `calendar.css:228 (.task .remove) @ d8094b8` : padding 0, police 12px.
- `responsive.css:80, 98, 103 @ d8094b8` : sur mobile, onglets en 10px 8px, avatar 34px, bouton de profil en 7px 11px.

## Q3 [comment] Obtention et envoi des données par le navigateur
- Aucun hook ni `fetch(` dans src/app. Les hooks et Workspace sont dans src/components et src/hooks, hors zone.
- **Côté serveur, ce que reçoit le navigateur.** Chaque route répond `{ error }` avec un statut 400, 401, 404, 409, 429 ou 500, et un message générique en cas d'exception. Exemples :
  - `src/app/api/planning/route.js:96 (GET) @ d8094b8` : 500.
  - `src/app/api/tasks/route.js:75 (POST) @ d8094b8` : 409.
  - `src/app/api/publish/route.js:54 (POST) @ d8094b8` : 409.
- Les 401 des routes protégées viennent de `requireUser` (src/lib/auth.js, hors zone), qui renvoie `error` à la route, par exemple `src/app/api/auth/me/route.js:17-18 (GET) @ d8094b8`.
- `src/app/api/declarations/route.js:101 (PUT) @ d8094b8` : renvoie `{ saved, conflict }`.
- `src/app/error.jsx:4 (ErrorPage) @ d8094b8` : limite d'erreur côté client (`'use client'`) avec un message sans détail technique et un bouton « Réessayer » relié à `reset`.

## Q4 [comment] Cycle de vie d'une session
- **Naissance.**
  - `src/app/api/auth/login/route.js:62-77 (POST) @ d8094b8` : `createSession`, puis `response.cookies.set(COOKIE_NAME, token, cookieOptions())`, puis `purgeExpired` sans bloquer la connexion (ligne 64).
  - `login/route.js:45 @ d8094b8` : limites de tentatives.
  - `src/app/api/auth/register/route.js:66-85 (POST) @ d8094b8` : création du compte et de la session dans une transaction, puis le cookie.
- **Vérification.**
  - `src/app/api/auth/me/route.js:17 (GET) @ d8094b8` : `requireUser`. Toutes les autres routes de données appellent `requireUser(request, rôle)`, par exemple `src/app/api/tasks/route.js:25 (POST) @ d8094b8`.
  - Pages : `src/app/admin/page.jsx:7 (Page) @ d8094b8` et `src/app/participant/page.jsx:7 (Page) @ d8094b8` appellent `pageUser('admin')` et `pageUser('participant')`.
- **Redirection.** `src/app/espace/page.jsx:6 (Page) @ d8094b8` redirige vers /admin ou /participant selon le rôle enregistré en base.
- **Fin.** `src/app/api/auth/logout/route.js:21-24 (POST) @ d8094b8` : `session.deleteMany` sur le sha256 du jeton, puis cookie vidé avec `cookieOptions(0)`.
- Hors zone : les options et la durée du cookie (`cookieOptions`, `COOKIE_NAME`), `pageUser` et `requireUser` (src/lib/auth.js), et src/proxy.js.

## Q5 [qu'est-ce qui touche] En-têtes et mise en cache
- `Cache-Control: no-store` est posé sur 4 routes :
  - `src/app/api/auth/me/route.js:19 (GET) @ d8094b8`
  - `src/app/api/available/route.js:63 (GET) @ d8094b8`
  - `src/app/api/planning/route.js:92 (GET) @ d8094b8`
  - `src/app/api/invitation/route.js:26 (POST) @ d8094b8`
- Aucun `Cache-Control` explicite sur login, logout, register, declarations, publish et tasks (POST, PUT, DELETE).
- `export const dynamic = 'force-dynamic'` sur `src/app/admin/page.jsx:5 @ d8094b8` et `src/app/participant/page.jsx:5 @ d8094b8`, avec le commentaire « la page dépend du cookie de session ».
- Pas d'export `dynamic` ni `revalidate` sur page.jsx, connexion, inscription, espace et not-found.
- next.config.mjs (headers() et CSP) est hors zone.

## Q6 [comment] Tests
- Aucun fichier de test dans src/app à d8094b8 : ni `*.test.*`, ni `__tests__`, ni `*.spec.*` dans le ls-tree.
- Le code exécuté dans le navigateur dans cette zone se limite à `src/app/error.jsx:1 @ d8094b8` (`'use client'`) et aux 8 feuilles CSS. Rien dans la zone ne les couvre.

## Q7 [pourquoi] Forme de l'interface connectée (historique de src/app)
Commits qui touchent src/app : c593c4b, 0eae297, eb54a77, 6c6145f, 4533b31, d8094b8. Les messages n'ont pas de corps explicatif ; les seules raisons écrites sont dans des commentaires de code.
- **c593c4b « Initialisation du projet »** : la forme existe dès ce commit.
  - `src/app/admin/page.jsx:3 @ c593c4b` et `participant/page.jsx:3 @ c593c4b` : les deux pages rendent déjà le même `<Workspace user>`.
  - `src/app/globals.css:37 @ c593c4b` : commentaire « Coquille de l'espace membre et de l'espace administrateur » ; `.sidebar` fixe de 250px à la ligne 39.
  - `globals.css:65 @ c593c4b` : commentaire « Calendrier : défilement horizontal sur mobile pour garder les dates lisibles ».
  - `globals.css:101, 106-108 @ c593c4b` : points de rupture 1050px et 760px, la nav passant en rangée flex sous 760px.
  - `src/app/page.jsx:1 @ c593c4b` : commentaire « Entrée publique : la connexion est indépendante de ChatGPT ».
- **0eae297 « redesing »** :
  - `src/app/globals.css:118 @ 0eae297` : bloc ajouté « Direction visuelle : ivoire, forêt et verre dépoli. Polices locales au système. », qui surcharge les règles d'origine.
  - `src/app/page.jsx @ 0eae297` : ajout de `<PlanningPreview />` sur l'accueil.
- **eb54a77 « redesign du frontend »** :
  - globals.css est réduit à des @import (commentaire « Point d'entrée des styles : polices, fondations, puis vues ») avec un @import Google Fonts (Fraunces, Hanken Grotesk).
  - Les 8 feuilles de `src/app/styles/` sont créées, avec 1829 insertions en tout.
  - responsive, sidebar, layout, calendar et panels n'ont plus changé jusqu'à d8094b8.
- **6c6145f « reforme du projet »** :
  - Pour les pages, seul l'import change : `pageUser` passe de `../../server/page-access.js` à `@/lib/auth.js`, dans admin, participant et espace.
  - Retouches de styles : tailles en rem dans auth.css et controls.css, police Ysabeau dans tokens.css.
  - Les routes API sont réécrites avec +675/−107 lignes.
- **fdddbb0 « reforme du projet »** : ne touche que src/lib/validation.js, hors zone.
- **d8094b8** :
  - L'@import Google Fonts est remplacé par next/font. La raison est écrite dans `src/app/globals.css:1-2 @ d8094b8` (« un @import vers Google Fonts était supprimé au build de production ») et dans `src/app/layout.jsx:5-6 @ d8094b8`.
  - Le message de `error.jsx` n'expose plus la base de données.

## Recherches sans résultat (dans src/app, au commit d8094b8)
- `fetch(`, `cookies(`, `headers(`, `process.env` et `export const revalidate` : aucun résultat.
- `@media (pointer`, `hover:`, `min-height: 44px` et `safe-area` : aucun résultat ; il n'y a pas de règle dédiée aux écrans tactiles.
- `*.test.*`, `__tests__` et `*.spec.*` : aucun fichier de test.
- Aucun dossier public/ ni fichier de configuration dans la zone.
- `git log` sur src/app : aucun corps de message expliquant un choix de conception, pour les 6 commits.
