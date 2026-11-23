---
title: 'Codebase research: app shell and client data flow'
type: codebase
ask: |-
  Analyse de tout le projet pour préparer des améliorations menant à une version mobile installable (PWA).
repository: 'C:/Users/tiamk/Desktop/Projet/planning_serein'
commit: 'd8094b8e2b737b7d7d6ff35a1614ae0ae2735eba'
branch: 'main'
status: complete
validation: 'normal'
claims: {"disputed": 1, "verified": 61}
created: '2026-11-21'
updated: '2026-11-21'
---

# Codebase research: app shell and client data flow

## Questions

1. **[où]** Où sont définis le document HTML commun (langue, métadonnées, polices), les fichiers statiques servis par l'application et la configuration de build et d'exécution (scripts npm, version de Node, runtime, variables d'environnement) ?
2. **[comment]** Comment la mise en page s'adapte-t-elle à la largeur de l'écran : points de rupture, barre latérale et navigation par onglets, grilles des deux calendriers, fenêtres de dialogue, tableau de l'équipe, taille des zones cliquables ?
3. **[comment]** Comment le navigateur obtient-il et envoie-t-il les données : appels réseau des hooks, options de cache, annulation, traitement des erreurs et de l'expiration de session (401), rechargement après une modification, et ce que l'interface affiche quand une requête échoue ?
4. **[comment]** Comment une session naît-elle, se conserve-t-elle, est-elle vérifiée et se termine-t-elle : cookie (options et durée), contrôle sur les pages serveur et les routes API, redirections, contrôle d'origine dans `src/proxy.js` ?
5. **[qu'est-ce qui touche]** Qu'est-ce qui fixe les en-têtes et la mise en cache des réponses : `headers()` de `next.config.mjs` (dont les directives de la Content-Security-Policy), `Cache-Control` des routes API, pages statiques ou dynamiques ?
6. **[comment]** Comment le code est-il testé (tests unitaires, tests d'intégration, test HTTP de fumée, contrôle de structure), et qu'est-ce qui couvre le code exécuté dans le navigateur (hooks, composants, CSS) ?
7. **[pourquoi]** Pourquoi l'interface connectée a-t-elle sa forme actuelle (un seul composant `Workspace`, une barre latérale, des onglets, des styles découpés par vue) ? Suivre l'historique des commits, dont « redesing », « redesign du frontend » et « reforme du projet ».

## 1. Où sont définis le document HTML commun, les fichiers statiques et la configuration de build et d'exécution ?

Question de type « où » : la réponse vient des synthèses des localisateurs, sans analyste. Toutes ses affirmations ont donc été inscrites au registre de vérification.

**Document HTML commun.**
- `src/app/layout.jsx:28 (RootLayout) @ d8094b8` : `<html lang="fr">`, avec les classes des variables de police posées sur `html`.
- `src/app/layout.jsx:22-25 (metadata) @ d8094b8` : titre « Planning Serein » et description de l'onglet. Aucune déclaration de viewport : voir la section 2, « Cherché sans trouver ».
- `src/app/layout.jsx:10-16 (display) @ d8094b8` : police Fraunces chargée par `next/font/google` (axes SOFT et opsz, italique, variable `--font-display`).
- `src/app/layout.jsx:19 (body) @ d8094b8` : Hanken Grotesk, variable `--font-body`.
- `src/app/globals.css:3-10 (@import) @ d8094b8` : point d'entrée des styles, qui importe les huit feuilles dans l'ordre tokens, controls, auth, sidebar, layout, calendar, panels, responsive.

**Fichiers statiques.**
- `git ls-tree d8094b8` à la racine : pas de dossier `public/`, ni de `vercel.json`, `.nvmrc`, `.node-version` ou `Dockerfile`.
- `src/components/Sidebar.jsx:36-38 (Sidebar) @ d8094b8` : la marque est dessinée par `<i className="brand-mark">` plus du texte. Aucune image ni aucun fichier statique n'est référencé dans `src/components/`.

**Build et exécution.**
- `package.json:7-9 (engines) @ d8094b8` : la version de Node exigée est `"node": ">=22.13.0"`.
- `package.json:10-25 (scripts) @ d8094b8` : `build` = `prisma generate && next build`, `postinstall` = `prisma generate`, `start` = `next start`, `dev` = `next dev`.
- `package.json:28-38 (dependencies) @ d8094b8` : next 16.4.5, react et react-dom 19.3.1, @prisma/client et @prisma/adapter-pg 7.10.1.
- `next.config.mjs:1 (config) @ d8094b8` : le commentaire d'en-tête dit « fonctionne sur Vercel ou un serveur Node ». Le fichier n'a ni `output`, ni `images`, ni `env`.
- `src/app/api/auth/login/route.js:12 (runtime) @ d8094b8` : les 10 fichiers de route déclarent `export const runtime = 'nodejs'`.
- `.env.example:3 (DATABASE_URL) @ d8094b8`, `.env.example:5 (DATABASE_URL_UNPOOLED) @ d8094b8` et `.env.example:7 (APP_URL) @ d8094b8` : les trois variables du modèle d'environnement.
- Lecture de ces variables :
  - `src/lib/prisma.js:15-17 (createClient) @ d8094b8` lit `DATABASE_URL` et `DATABASE_POOL_MAX` (5 par défaut) ;
  - `src/proxy.js:18 (proxy) @ d8094b8` lit `APP_URL`, facultative ;
  - `next.config.mjs:4 (production) @ d8094b8`, `src/lib/auth.js:32 (cookieOptions) @ d8094b8` et `src/lib/prisma.js:27 (prisma) @ d8094b8` lisent `NODE_ENV`. Aucun autre `process.env` dans `src/`.
- `prisma.config.ts:4-11 (defineConfig) @ d8094b8` : la CLI Prisma charge `.env` et prend `DATABASE_URL_UNPOOLED || DATABASE_URL`. `scripts/environment.mjs:5-11 (scriptPrisma) @ d8094b8` : les scripts opérateur lisent `.env`.
- `tests/alias.mjs:7-11 (registerHooks) @ d8094b8` : les tests utilisent `registerHooks` de `node:module`. Aucune version minimale de Node n'est écrite dans `tests/`.

**Cherché sans trouver** (au commit `d8094b8`) :
- `lang=|metadata|favicon|public/` dans les fichiers à la racine du dépôt, hors `src/`.

## 2. Comment la mise en page s'adapte-t-elle à la largeur de l'écran ?

**Mécanisme.**
- L'adaptation passe uniquement par le CSS, avec des règles en `max-width` : on part du bureau et on réduit.
  - Les points de rupture sont `src/app/styles/responsive.css:2 (@media 1100px) @ d8094b8`, `src/app/styles/responsive.css:25 (@media 860px) @ d8094b8` et `src/app/styles/responsive.css:49 (@media 760px) @ d8094b8`.
  - `src/app/styles/responsive.css:25-47 (@media 860px) @ d8094b8` : le point de rupture à 860px ne touche que la page d'authentification.
  - S'y ajoute `src/app/styles/responsive.css:216 (@media prefers-reduced-motion) @ d8094b8`, qui coupe toutes les animations et transitions.
  - Ce sont les seules règles `@media` du dépôt.
- `src/app/globals.css:3-10 (@import) @ d8094b8` : `responsive.css` est importé en dernier. À spécificité égale, ses règles l'emportent donc.
- Aucune logique JavaScript ne dépend de la largeur. Les composants sont les mêmes à toutes les tailles : seul le CSS les réorganise.

**Barre latérale et onglets.**
- Sur bureau :
  - `src/app/styles/sidebar.css:2-6 (.workspace) @ d8094b8` : conteneur flex qui définit `--sidebar: 268px` ;
  - `src/app/styles/sidebar.css:9-16 (.sidebar) @ d8094b8` : barre `position: fixed`, collée à gauche sur toute la hauteur ;
  - `src/app/styles/layout.css:3-6 (.main-area) @ d8094b8` : la zone principale est décalée de `margin-left: var(--sidebar)`.
- À 1100px ou moins, `src/app/styles/responsive.css:3-11 (@media 1100px) @ d8094b8` : `--sidebar` passe à 232px, les marges internes rétrécissent et `.page-heading` s'empile en colonne.
- À 760px ou moins, `src/app/styles/responsive.css:50-117 (@media 760px) @ d8094b8` : la barre latérale devient un en-tête en haut de page.
  - `.workspace` passe en bloc ; `.sidebar` passe en `position: relative`, `width: 100%`, grille `1fr auto`.
  - Le titre d'équipe, le libellé « ORGANISATION » et la note sont masqués.
  - Le `nav` devient une rangée d'onglets horizontale : chaque bouton prend `flex: 1`, avec `padding: 10px 8px` et `font-size: 13px`.
  - Le profil se réduit à l'avatar (34px) et au bouton de déconnexion.
  - `.main-area` reprend `margin-left: 0` et toute la largeur, et l'en-tête passe de `sticky` à `static`.
- `src/components/Sidebar.jsx:45-58 (Sidebar) @ d8094b8` : ce sont les mêmes boutons d'onglets à toutes les tailles, avec `aria-current="page"` sur l'onglet actif.

**Zone principale.**
- `src/app/styles/layout.css:66-71 (.stats) @ d8094b8` : les indicateurs restent sur 3 colonnes à toutes les tailles. À 760px ou moins, seuls les écarts, les marges internes (padding) et les polices diminuent ; la marge basse de 24px ne change pas (`src/app/styles/responsive.css:133-148 (@media 760px) @ d8094b8`).
- `src/app/styles/responsive.css:149-155 (.month-bar) @ d8094b8` : la barre du mois passe à la ligne.
- `src/app/styles/responsive.css:192-197 (.actions) @ d8094b8` : `.actions` prend toute la largeur et ses boutons se la partagent (`flex: 1`). La règle vaut pour la barre du mois comme pour la barre de validation des disponibilités.

**Grilles des deux calendriers.**
- `src/app/styles/calendar.css:2-4 (.calendar-scroll) @ d8094b8` : `overflow-x: auto`.
- `src/app/styles/calendar.css:6-11 (.week-grid, .calendar-grid) @ d8094b8` : les deux grilles sont en `repeat(7, minmax(0, 1fr))` avec `min-width: 700px`.
- `src/app/styles/calendar.css:42-49 (.day) @ d8094b8` : une case mesure au moins 132px de haut.
- À 760px ou moins, seul le calendrier de déclaration est adapté, par le sélecteur `.calendar-scroll:has(.selectable)` (`src/app/styles/responsive.css:164-184 (@media 760px) @ d8094b8`) :
  - `min-width: 0`, donc la grille tient dans l'écran ;
  - des cases de 64px ;
  - le libellé « Disponible / Indisponible » est masqué (`font-size: 0`), et seule une pastille de 8×8px reste ;
  - l'état reste annoncé par `aria-label` et `aria-pressed` (`src/components/AvailabilityCalendar.jsx:53-58 (AvailabilityCalendar) @ d8094b8`).
- `src/components/PlanningCalendar.jsx:16-28 (PlanningCalendar) @ d8094b8` : le calendrier du planning, côté admin comme côté participant, ne contient pas `.selectable`. Il garde `min-width: 700px` et des cases de 132px, et défile à l'horizontale à toutes les petites largeurs.
- Calcul de l'analyste à partir des valeurs déclarées, non observé à l'écran :
  - entre 761px et environ 985px de large, les **deux** calendriers défilent à l'horizontale ;
  - à 760px ou moins, le calendrier du planning ne défile qu'en dessous d'environ 734px de large.

**Fenêtres de dialogue.**
- `src/components/TaskDialog.jsx:18-22 (TaskDialog) @ d8094b8` et `src/components/ConfirmDialog.jsx:16-21 (ConfirmDialog) @ d8094b8` : des `<dialog>` natifs ouverts par `showModal()`.
- `src/app/styles/panels.css:96-114 (dialog) @ d8094b8` : `width: min(460px, calc(100% - 32px))`, `max-height: 90vh`, `padding: 34px`, avec un fond assombri et flouté.
- `src/app/styles/panels.css:178-181 (dialog.confirm) @ d8094b8` : la fenêtre de confirmation fait au plus 400px de large, avec `padding: 28px`.
- `src/app/styles/responsive.css:211-213 (@media 760px) @ d8094b8` : à 760px ou moins, `dialog` passe à `padding: 28px 22px`. Cette règle est moins spécifique que `dialog.confirm`, donc la fenêtre de confirmation garde ses 28px.
- `src/app/styles/panels.css:121-134 (.close) @ d8094b8` : le bouton de fermeture mesure 36×36px.
- Deux éléments n'ont aucune règle à 760px ou moins :
  - `src/app/styles/controls.css:124-132 (.form-row) @ d8094b8` : « Début » et « Fin » restent côte à côte ;
  - `src/app/styles/panels.css:198-203 (.confirm-actions) @ d8094b8` : les boutons de confirmation, sans `flex-wrap`.

**Tableau de l'équipe.**
- `src/app/styles/panels.css:3-12 (.table-scroll) @ d8094b8` : `overflow: auto` et `width: 100%`. Le tableau a 3 colonnes (`src/components/TeamTable.jsx:9-16 (TeamTable) @ d8094b8`).
- `src/app/styles/panels.css:14-20 (td) @ d8094b8` : cellules en `padding: 16px 24px`, ramenées à `14px 16px` à 760px ou moins (`src/app/styles/responsive.css:201-204 (@media 760px) @ d8094b8`). C'est la seule adaptation du tableau : aucune colonne masquée, pas de `min-width`.

**Taille des zones cliquables.**
- `src/app/styles/controls.css:10-24 (button) @ d8094b8` : bouton de base en `padding: 10px 16px` et `font-size: 14px`, soit environ 40px de haut selon le calcul de l'analyste.
- `src/app/styles/layout.css:153-158 (.month-nav button) @ d8094b8` : flèches de mois de 38×38px, sans règle à 760px ou moins.
- `src/app/styles/calendar.css:102-106 (.day-title::after) @ d8094b8` : dans le planning admin, toute la case est cliquable.
- `src/app/styles/calendar.css:126-136 (.task) @ d8094b8` : les tâches laissent passer le clic (`pointer-events: none`), sauf « Retirer ».
- `src/app/styles/calendar.css:228-238 (.remove) @ d8094b8` : « Retirer » est un lien texte en `padding: 0` et 12px, sans règle à 760px ou moins.
- À 760px ou moins, selon les calculs de l'analyste :
  - les onglets font environ 37px de haut (`src/app/styles/responsive.css:80-85 (@media 760px) @ d8094b8`) ;
  - le bouton de déconnexion environ 32px (`src/app/styles/responsive.css:103-107 (@media 760px) @ d8094b8`) ;
  - les cases du calendrier de déclaration au moins 64px.
- Aucune taille ne dépend du type de pointeur, seulement de la largeur.

**Cherché sans trouver** (au commit `d8094b8`) :
- **Une déclaration de viewport dans le code** (`git grep -i viewport`). `src/app/layout.jsx:22-25 (metadata) @ d8094b8` n'exporte qu'un titre et une description. L'analyste signale que Next.js insère peut-être une balise viewport par défaut, mais il ne l'a pas vérifié.
- `matchMedia`, `innerWidth`, `resize`, `useMediaQuery`, `ResizeObserver` dans `src`.
- `pointer: coarse`, `hover: hover`, `any-pointer`, `touch-action`.
- Une règle `overflow` sur `dialog` ou `.sidebar`, et une media query sur la hauteur.

## 3. Comment le navigateur obtient-il et envoie-t-il les données ?

**Appels réseau.** Il y a 7 appels `fetch(` dans `src`, tous dans les hooks.
- `src/hooks/useWorkspace.js:10-12 (useWorkspace) @ d8094b8` assemble `usePlanning()` et `useDeclaration(…, planning.reload)`. `src/components/Workspace.jsx:20 (Workspace) @ d8094b8` ne fait aucun `fetch`.
- `src/hooks/usePlanning.js:19-35 (reload) @ d8094b8` : `GET /api/planning?month=…` avec `{ signal, cache: 'no-store' }`. En cas de succès, `setData(result)`.
- `src/hooks/usePlanning.js:64-73 (mutate) @ d8094b8` : `fetch(url, { method, headers JSON, body })`, sans `signal` ni option de cache. Trois fonctions l'utilisent :
  - `src/hooks/usePlanning.js:87-90 (invite) @ d8094b8` : `POST /api/invitation` ;
  - `src/hooks/usePlanning.js:122 (publish) @ d8094b8` : `POST /api/publish` ;
  - `src/hooks/usePlanning.js:123-127 (removeTask) @ d8094b8` : `DELETE /api/tasks`, seulement si `window.confirm` est accepté.
- `src/hooks/usePlanning.js:92-108 (logout) @ d8094b8` : `POST /api/auth/logout` avec le corps `'{}'`, sans lire la réponse.
- `src/hooks/useTaskForm.js:25-56 (useTaskForm) @ d8094b8` : `GET /api/available?day&start&end`, avec `signal` et `cache: 'no-store'`.
- `src/hooks/useTaskForm.js:58-76 (submit) @ d8094b8` : `POST /api/tasks`.
- `src/hooks/useDeclaration.js:52-85 (save) @ d8094b8` : `PUT /api/declarations { month, days, confirm }`.
- `src/hooks/useAuthForm.js:17-43 (submit) @ d8094b8` : `POST /api/auth/${mode}`. Le champ `confirmPassword` est retiré du corps.
- Aucun appel ne passe d'option `credentials`, `keepalive` ou `mode`, et aucune bibliothèque de données (SWR, react-query, axios) n'est installée.

**Cache.** `cache: 'no-store'` n'apparaît que sur les deux GET : `src/hooks/usePlanning.js:23 (reload) @ d8094b8` et `src/hooks/useTaskForm.js:39 (useTaskForm) @ d8094b8`. Pour le cache côté serveur, voir la section 5.

**Annulation.**
- `src/hooks/usePlanning.js:38-55 (usePlanning) @ d8094b8` : un `AbortController` est créé à chaque changement de mois, puisque `reload` dépend de `[month]`, et il est annulé au démontage. L'`AbortError` est ignorée, et `setLoading(false)` n'est appelé que si la requête n'a pas été annulée.
- `src/hooks/useTaskForm.js:25-56 (useTaskForm) @ d8094b8` : la requête est annulée quand la date ou l'horaire change, ou au démontage.
- Ne peuvent pas être annulés, faute de signal transmis :
  - `mutate` et son rechargement (`src/hooks/usePlanning.js:69 (mutate) @ d8094b8`) ;
  - `taskSaved` (`src/hooks/useWorkspace.js:45 (taskSaved) @ d8094b8`) ;
  - le rechargement de `save` (`src/hooks/useDeclaration.js:66 (save) @ d8094b8`) ;
  - la déconnexion et les deux `submit`.
- `src/components/Workspace.jsx:123 (Workspace) @ d8094b8` : le changement de mois est désactivé pendant `busy`, `declaration.busy` ou `loading`.

**Erreurs.**
- Un même schéma, à six endroits : `response.json().catch(() => ({}))`, puis une erreur levée, dont le message est le champ `error` du serveur ou, à défaut, le texte de repli « La requête a échoué. ». On le trouve dans :
  - `src/hooks/usePlanning.js:25-30 (reload) @ d8094b8` et `src/hooks/usePlanning.js:74-75 (mutate) @ d8094b8` ;
  - `src/hooks/useTaskForm.js:41-42 (useTaskForm) @ d8094b8` et `src/hooks/useTaskForm.js:69-70 (submit) @ d8094b8` ;
  - `src/hooks/useDeclaration.js:64-65 (save) @ d8094b8` et `src/hooks/useAuthForm.js:33-34 (submit) @ d8094b8`.

  Deux variantes, relevées par le vérificateur (la première rédaction de ce document décrivait une forme identique partout) :
  - dans `reload`, l'erreur reçoit en plus `err.status = response.status` avant d'être levée ;
  - `useTaskForm` (`submit`) et `useAuthForm` lisent `data.error` au lieu de `result.error`.
- `src/hooks/usePlanning.js:101 (logout) @ d8094b8` : en cas d'échec, la déconnexion lève une erreur au message fixe « La déconnexion a échoué. ».
- Chaque appel se termine, en cas d'erreur, par `setError(err.message)` ; les erreurs ne sont pas relancées. Une erreur réseau passe par le même `catch` et affiche le message natif du navigateur (`src/hooks/usePlanning.js:45-49 (usePlanning) @ d8094b8`).
- Aucun délai d'attente ni nouvelle tentative côté client : `setTimeout`, `AbortSignal`, `timeout`, `retry`, `navigator.onLine` et `visibilitychange` sont introuvables dans `src`, hors réglages Prisma.

**Session expirée (401).**
- `src/hooks/usePlanning.js:48 (usePlanning) @ d8094b8` : seul le chargement du mois redirige vers `/connexion` sur un 401. C'est le seul traitement d'un code HTTP dans les hooks et les composants.
  - Pendant la redirection, `Workspace` affiche la branche `!data` (`src/components/Workspace.jsx:140-141 (Workspace) @ d8094b8`).
- Ailleurs (`mutate`, `useTaskForm`, `save`, `taskSaved`), un 401 s'affiche comme le message « Veuillez vous connecter. », sans redirection.
- Le serveur renvoie 401 quand le cookie est absent, quand le jeton est inconnu ou quand `expires_at` est dépassé (`src/lib/auth.js:61-85 (getUserFromToken) @ d8094b8` et `src/lib/auth.js:93-97 (requireUser) @ d8094b8`).

**Rechargement après une modification.**
- `src/hooks/usePlanning.js:75-81 (mutate) @ d8094b8` : en cas de succès, `await reload()` puis le message de succès. Si ce rechargement échoue, `mutate` affiche l'erreur et renvoie `null`, alors que la modification a réussi.
- `src/hooks/useWorkspace.js:44-47 (taskSaved) @ d8094b8` : recharge le mois puis ferme la fenêtre. En cas d'échec, la fenêtre reste ouverte et affiche le message d'erreur.
- `src/hooks/useDeclaration.js:66-79 (save) @ d8094b8` : recharge, marque la sélection comme enregistrée, affiche un message, puis un avertissement si `conflict` est vrai.
- `src/hooks/useWorkspace.js:39-42 (confirmInvite) @ d8094b8` : la fenêtre du code d'invitation se ferme même en cas d'erreur.
- Après connexion : `/espace` puis `refresh` (`src/hooks/useAuthForm.js:36-37 (submit) @ d8094b8`). Après déconnexion : `/connexion` puis `refresh` (`src/hooks/usePlanning.js:102-103 (logout) @ d8094b8`).

**Ce que l'interface affiche.**
- `src/components/Feedback.jsx:7-26 (Feedback) @ d8094b8` : une erreur en `role="alert"`, un succès ou un avertissement en `role="status"`.
- `src/components/Workspace.jsx:136-141 (Workspace) @ d8094b8` : « Chargement du mois… », puis, sans données, « Impossible de charger le planning. Réessayez en rechargeant la page. ». Il n'y a pas de bouton pour réessayer.
- `src/components/TaskDialog.jsx:65-93 (TaskDialog) @ d8094b8` : si `GET /api/available` échoue, la liste est vide, le texte indique « 0 personne disponible sur ce créneau » et l'envoi reste désactivé.
- `src/app/error.jsx:4-14 (ErrorPage) @ d8094b8` : la page d'erreur générique. Les erreurs de `fetch` n'y arrivent pas, puisqu'elles sont attrapées.
- L'analyste relève, à la lecture et sans exécution, le cas d'une réponse réussie (`response.ok`) mais non JSON :
  - le `.catch` donne `{}`, d'où `setData({})` ;
  - `data?.tasks.some(...)` lit alors `.some` sur `undefined` (`src/components/Workspace.jsx:34 (Workspace) @ d8094b8`), une erreur de rendu que seule `error.jsx` récupérerait.

**Cherché sans trouver** (au commit `d8094b8`) :
- `loading.jsx` et `global-error.jsx` sous `src/app` ;
- un traitement des codes 403, 409 ou 429 dans les hooks ou les composants ;
- le répertoire `src/api`, alors que le commentaire de `src/components/Workspace.jsx:2 (Workspace) @ d8094b8` dit encore « Les appels API restent dans les hooks et src/api ».

## 4. Comment une session naît-elle, se conserve-t-elle, est-elle vérifiée et se termine-t-elle ?

**Naissance.**
- `src/lib/crypto.js:17 (randomToken) @ d8094b8` : le jeton fait 32 octets aléatoires, en base64url. `src/lib/crypto.js:14 (sha256) @ d8094b8` : son empreinte est un SHA-256 hexadécimal.
- `src/lib/auth.js:45-55 (createSession) @ d8094b8` : crée une ligne `Session { token_hash: sha256(token), user_id, expires_at }`, avec une expiration à 7 jours, et renvoie le jeton en clair. Seule l'empreinte est stockée.
- `prisma/schema.prisma:49-58 (Session) @ d8094b8` : `token_hash` en Char(64) comme identifiant, suppression en cascade avec l'utilisateur, index sur `user_id` et `expires_at`.
- La session naît à la connexion et à l'inscription :
  - `src/app/api/auth/login/route.js:62-78 (POST) @ d8094b8` : `createSession`, puis `purgeExpired` (un échec y est seulement journalisé), puis pose le cookie et répond avec le corps `{ user }` ;
  - `src/app/api/auth/register/route.js:66-72 (POST) @ d8094b8` : le compte et la session sont créés dans une même transaction. `src/app/api/auth/register/route.js:84-86 (POST) @ d8094b8` pose ensuite le cookie et répond 201.
- Côté navigateur, `src/hooks/useAuthForm.js:28-37 (submit) @ d8094b8` envoie le formulaire, puis redirige vers `/espace` et appelle `refresh`.

**Contrôles qui rejettent une valeur.**
- Connexion :
  - 400 pour un courriel invalide ou un mot de passe vide (`src/app/api/auth/login/route.js:38-39 (POST) @ d8094b8`) ;
  - 429 au-delà de 10 tentatives par courriel ou de 100 par IP en 15 minutes (`src/app/api/auth/login/route.js:45-46 (POST) @ d8094b8`) ;
  - 401 générique pour un compte inconnu ou un mauvais mot de passe (`src/app/api/auth/login/route.js:56-58 (POST) @ d8094b8`).
- Inscription :
  - 400 pour des champs invalides (`src/app/api/auth/register/route.js:32-43 (POST) @ d8094b8`) ;
  - 429 au-delà de 5 tentatives par courriel ou de 30 par code d'invitation (`src/app/api/auth/register/route.js:46-50 (POST) @ d8094b8`) ;
  - 400 pour un code d'invitation inconnu (`src/app/api/auth/register/route.js:58-60 (POST) @ d8094b8`) ;
  - 409 pour un courriel déjà pris, auquel cas aucune session n'est créée (`src/app/api/auth/register/route.js:75-79 (POST) @ d8094b8`).

**Cookie.**
- `src/lib/auth.js:20 (COOKIE_NAME) @ d8094b8` : le cookie s'appelle `planning_session`.
- `src/lib/auth.js:30-36 (cookieOptions) @ d8094b8` : `httpOnly`, `secure` en production seulement, `sameSite: 'lax'`, `path: '/'`, `maxAge` de 604800 s (7 jours) ; un `maxAge` de `0` (`cookieOptions(0)`) sert à l'effacer. Il n'y a ni `domain`, ni `expires`, ni préfixe `__Host-`.

**Conservation.**
- Aucune écriture ne prolonge une session : il n'y a que des créations et des suppressions. La durée est donc fixe, 7 jours depuis la création, sans fenêtre glissante (`src/lib/auth.js:23 (SESSION_DURATION_MS) @ d8094b8`).
- `src/lib/auth.js:165-171 (purgeExpired) @ d8094b8` : supprime les sessions et les compteurs expirés. Elle n'est appelée qu'après une connexion réussie.

**Vérification.**
- `src/lib/auth.js:61-85 (getUserFromToken) @ d8094b8` : renvoie `null` si le jeton est absent, si la session est inconnue ou si `expires_at <= maintenant`. Sinon, renvoie `{ id, team_id, name, email, role, team_name }`. Le rôle vient de la base, pas du navigateur.
- `src/lib/auth.js:93-103 (requireUser) @ d8094b8` : 401 « Veuillez vous connecter. » sans utilisateur, 403 si le rôle exigé ne correspond pas.
- Routes API qui appellent `requireUser` :
  - sans rôle : `src/app/api/auth/me/route.js:17 (GET) @ d8094b8` et `src/app/api/planning/route.js:26 (GET) @ d8094b8` ;
  - rôle admin : `src/app/api/available/route.js:22 (GET) @ d8094b8`, `src/app/api/invitation/route.js:20 (POST) @ d8094b8`, `src/app/api/publish/route.js:24 (POST) @ d8094b8`, `src/app/api/tasks/route.js:25 (POST) @ d8094b8` et `src/app/api/tasks/route.js:89 (DELETE) @ d8094b8` ;
  - rôle participant : `src/app/api/declarations/route.js:40 (PUT) @ d8094b8` ;
  - connexion, inscription et déconnexion ne l'appellent pas.
- `src/lib/auth.js:109-114 (pageUser) @ d8094b8` : lit le cookie par `cookies()`. Sans session, redirection vers `/connexion` ; avec un mauvais rôle, vers l'espace du rôle réel. Elle est appelée par `src/app/admin/page.jsx:7 (Page) @ d8094b8`, `src/app/participant/page.jsx:7 (Page) @ d8094b8` et `src/app/espace/page.jsx:5-6 (Page) @ d8094b8`.
- `/connexion`, `/inscription`, `/` et le layout n'importent ni `pageUser` ni `redirect` : un utilisateur déjà connecté n'est pas redirigé hors de ces pages.
- Côté navigateur, un 401 au chargement du mois redirige vers `/connexion` (`src/hooks/usePlanning.js:44-50 (usePlanning) @ d8094b8`) ; dans `mutate`, il est seulement affiché.

**Fin.**
- `src/app/api/auth/logout/route.js:17-29 (POST) @ d8094b8` : si le cookie existe, la session correspondant à son empreinte est supprimée, puis le cookie est vidé avec `cookieOptions(0)`. La route ne vérifie pas la session. En cas d'exception, elle répond 500 et le cookie n'est pas effacé.
- `src/hooks/usePlanning.js:92-108 (logout) @ d8094b8` : la déconnexion côté navigateur.
- Expiration : une session expirée est refusée à la lecture (`src/lib/auth.js:81 (getUserFromToken) @ d8094b8`), puis supprimée au prochain `purgeExpired`.
- `scripts/reset-password.mjs:21-27 (transaction) @ d8094b8` : la réinitialisation par un opérateur supprime toutes les sessions du compte. La suppression d'un utilisateur emporte ses sessions par cascade (`prisma/schema.prisma:53 (Session) @ d8094b8`).

**Contrôle d'origine.**
- `src/proxy.js:12-24 (proxy) @ d8094b8` : GET et HEAD passent. Pour toute autre méthode, les origines admises sont `request.nextUrl.origin`, plus celle d'`APP_URL` si elle est définie. Un en-tête `Origin` absent ou hors de cette liste donne un 403 « Origine de la requête refusée. ».
- `src/proxy.js:26 (config) @ d8094b8` : `matcher: '/api/:path*'`. Les pages ne passent pas par ce contrôle.

**Cherché sans trouver** (au commit `d8094b8`) :
- une prolongation ou une rotation de session (`session.update`, `session.upsert`) ;
- la révocation des autres sessions à la connexion ;
- une garde de session sur les pages publiques ;
- un fichier `middleware.js` ;
- un jeton CSRF dédié, ou un contrôle de `Referer` ou de `Sec-Fetch-*`.

## 5. Qu'est-ce qui fixe les en-têtes et la mise en cache des réponses ?

**En-têtes globaux.**
- `next.config.mjs:43-60 (headers) @ d8094b8` : une seule règle, `source: '/:path*'`.
  - Elle pose toujours `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` et `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
  - Elle ajoute ensuite `...(production ? productionHeaders : [])`.
- `next.config.mjs:4 (production) @ d8094b8` : `process.env.NODE_ENV === 'production'`. Le commentaire dit que la valeur est vraie pour `next build` et `next start`, fausse pour `next dev`. CSP et HSTS dépendent donc de `NODE_ENV` au chargement de la configuration.
- `next.config.mjs:33-37 (productionHeaders) @ d8094b8` : `Content-Security-Policy` (CSP) et `Strict-Transport-Security: max-age=63072000; includeSubDomains` (HSTS).
- `next.config.mjs:11-27 (contentSecurityPolicy) @ d8094b8` : les directives, jointes par `'; '` :
  - `default-src 'self'` ;
  - `script-src 'self' 'unsafe-inline'`, que le commentaire justifie par l'absence de nonce ;
  - `style-src 'self' 'unsafe-inline'` et `font-src 'self'` ;
  - `img-src 'self' data:` et `connect-src 'self'` ;
  - `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` et `frame-ancestors 'none'`.
- `next.config.mjs:41 (poweredByHeader) @ d8094b8` : `false`, donc pas d'en-tête `X-Powered-By`.

**Proxy.**
- `src/proxy.js:26 (config) @ d8094b8` : `matcher: '/api/:path*'`.
- `src/proxy.js:12-24 (proxy) @ d8094b8` : le proxy ne pose aucun en-tête de réponse. Son refus d'origine (section 4) est un JSON 403 sans `Cache-Control`.

**Routes API.**
- `Cache-Control: no-store`, posé seulement sur la réponse de succès :
  - `src/app/api/auth/me/route.js:19 (GET) @ d8094b8` ;
  - `src/app/api/available/route.js:63 (GET) @ d8094b8` ;
  - `src/app/api/planning/route.js:92 (GET) @ d8094b8` ;
  - `src/app/api/invitation/route.js:26 (POST) @ d8094b8`, qui renvoie le code d'invitation en clair.
- Les réponses d'erreur de ces mêmes routes n'ont pas de `Cache-Control` :
  - 400 : `src/app/api/available/route.js:34 (GET) @ d8094b8` et `src/app/api/planning/route.js:32 (GET) @ d8094b8` ;
  - 500 : `src/app/api/auth/me/route.js:22 (GET) @ d8094b8`, `src/app/api/available/route.js:67 (GET) @ d8094b8`, `src/app/api/planning/route.js:96 (GET) @ d8094b8` et `src/app/api/invitation/route.js:29 (POST) @ d8094b8` ;
  - 401 et 403 de `src/lib/auth.js:96 (requireUser) @ d8094b8` et `src/lib/auth.js:100 (requireUser) @ d8094b8`.
- Routes sans aucun `Cache-Control` :
  - `src/app/api/auth/login/route.js:31 (POST) @ d8094b8`, `src/app/api/auth/logout/route.js:17 (POST) @ d8094b8` et `src/app/api/auth/register/route.js:23 (POST) @ d8094b8` ;
  - `src/app/api/declarations/route.js:37 (PUT) @ d8094b8` et `src/app/api/publish/route.js:21 (POST) @ d8094b8` ;
  - `src/app/api/tasks/route.js:23 (POST) @ d8094b8` et `src/app/api/tasks/route.js:87 (DELETE) @ d8094b8`.
- La seule configuration de segment exportée par les routes est `export const runtime = 'nodejs'`. Il n'y a ni `dynamic` ni `revalidate`.

**Cache côté navigateur.**
- `src/hooks/usePlanning.js:21-23 (reload) @ d8094b8` et `src/hooks/useTaskForm.js:39 (useTaskForm) @ d8094b8` : `fetch` avec `cache: 'no-store'`, ce qui fait doublon avec le `no-store` du serveur pour ces deux routes.
- Les autres `fetch` n'ont pas d'option `cache` (section 3).

**Cookie de session.**
- `src/lib/auth.js:30-36 (cookieOptions) @ d8094b8` : options du cookie, détaillées à la section 4.
- Le cookie est posé par `src/app/api/auth/login/route.js:77 (POST) @ d8094b8` et `src/app/api/auth/register/route.js:85 (POST) @ d8094b8`. Il est effacé par `src/app/api/auth/logout/route.js:24 (POST) @ d8094b8` avec `cookieOptions(0)`.

**Pages statiques ou dynamiques.** Deux mécanismes rendent une page dynamique.
- `export const dynamic = 'force-dynamic'` : `src/app/admin/page.jsx:5 (dynamic) @ d8094b8` et `src/app/participant/page.jsx:5 (dynamic) @ d8094b8`. Le commentaire dit « la page dépend du cookie de session ».
- `src/lib/auth.js:109-114 (pageUser) @ d8094b8` : appel à `await cookies()` de `next/headers`. Sans session, `redirect('/connexion')` ; avec un mauvais rôle, redirection vers `/admin` ou `/participant`. `src/app/espace/page.jsx:5 (Page) @ d8094b8` l'appelle aussi, sans export `dynamic`.
- Ni export `dynamic` ou `revalidate`, ni appel à `cookies`, `headers` ou `searchParams` :
  - `src/app/page.jsx:4 (Home) @ d8094b8` ;
  - `src/app/connexion/page.jsx:3 (Page) @ d8094b8` et `src/app/inscription/page.jsx:3 (Page) @ d8094b8` ;
  - `src/app/not-found.jsx:3 (NotFound) @ d8094b8` et `src/app/layout.jsx:26 (RootLayout) @ d8094b8`.

**Ce que vérifient les tests.**
- `scripts/smoke-http.mjs:38-44 (csp) @ d8094b8` : sur `GET /`, après un build de production, le test vérifie la CSP (`default-src 'self'`, `frame-ancestors 'none'`), le `max-age` de HSTS et `x-frame-options: DENY`.
- Il ne vérifie ni `Cache-Control`, ni `X-Content-Type-Options`, ni `Referrer-Policy`, ni `Permissions-Policy`, ni les en-têtes des routes `/api`.

**Cherché sans trouver** (au commit `d8094b8`) :
- `revalidate`, `force-static`, `fetchCache`, `unstable_cache`, `noStore`, `generateStaticParams` dans `src` ;
- `setHeader`, `headers.set`, `Vary`, `ETag` ;
- une CSP en `<meta http-equiv>`, un nonce, `report-uri` ou `report-to`, `upgrade-insecure-requests` ;
- `rewrites`, `redirects`, `output` ou `experimental` dans `next.config.mjs` ;
- un fichier `middleware.js` (seul `src/proxy.js` existe) ;
- un test qui affirme un `Cache-Control`.

## 6. Comment le code est-il testé, et qu'est-ce qui couvre le code exécuté dans le navigateur ?

**Commandes de vérification.**
- Quatre commandes :
  - `package.json:17 (scripts) @ d8094b8` : `test` lance `node --import ./tests/alias.mjs --test tests/*.test.mjs`, c'est-à-dire l'exécuteur natif `node:test` ;
  - `package.json:18-19 (scripts) @ d8094b8` : `check` et `test:http` ;
  - `package.json:26 (scripts) @ d8094b8` : `test:migrations`.
- `package.json:39-44 (devDependencies) @ d8094b8` : les dépendances de développement se limitent à `@electric-sql/pglite`, `@electric-sql/pglite-socket`, `prettier` et `prisma`. Aucune bibliothèque de test pour le navigateur ou le DOM n'est déclarée.
- `tests/alias.mjs:7-17 (resolve) @ d8094b8` : le chargeur des tests réécrit `@/…` en `src/…` et `next/<mot>` en `next/<mot>.js`.

**`npm test` : 8 tests.**
- `tests/calendar.test.mjs:9-66 (test) @ d8094b8` : 5 tests purs : `oldestOpenMonth` ; `monthDays`, `shiftMonth` et `toggleWeekday` ; les validateurs ; `dailyAvailability` ; le hachage bcrypt.
- `tests/integration.test.mjs:50-59 (test) @ d8094b8` : les gestionnaires de routes sont importés directement depuis `src/app/api/**/route.js`.
- `tests/integration.test.mjs:19-35 (call) @ d8094b8` : le helper `call` construit une `NextRequest` et appelle le gestionnaire comme une fonction. Il ne passe donc pas par `src/proxy.js` et n'envoie aucun en-tête `Origin`.
- `tests/integration.test.mjs:76-234 (test) @ d8094b8` : un seul scénario séquentiel, sur PGlite et la vraie migration SQL. Il couvre l'authentification, les déclarations, les tâches, la publication et l'invitation.
- `tests/integration.test.mjs:62-64 (test) @ d8094b8` : le scénario ne crée qu'une seule équipe. `docs/VERIFICATION.md:20 (Vérifications de la version Prisma) @ d8094b8` cite pourtant « isolation des équipes » dans la couverture.
- `tests/rate-limit.test.mjs:13-51 (test) @ d8094b8` : 30 appels simultanés pour une limite de 10. `tests/rate-limit.test.mjs:53-61 (test) @ d8094b8` : ordre de lecture des en-têtes dans `clientIp`.

**`npm run test:http`.**
- `scripts/smoke-http.mjs:38-51 (csp) @ d8094b8` : vérifie les en-têtes de sécurité, que tous les `<script src>` viennent de `/_next/`, et que la police est préchargée depuis le site.
- `scripts/smoke-http.mjs:53-63 (child) @ d8094b8` : `/`, `/connexion` et `/inscription` répondent 200 ; sans session, `/admin`, `/participant` et `/espace` répondent 307 vers `/connexion`.
- `scripts/smoke-http.mjs:64-78 (child) @ d8094b8` : 401 sur `/api/auth/me`, 403 pour une origine étrangère, 400 pour un corps vide.

**`npm run check`.**
- `scripts/check-structure.mjs:22-32 (walk) @ d8094b8` : règle 1, 300 lignes au plus par fichier ; règle 2, au moins un commentaire.
- `scripts/check-structure.mjs:33-37 (Règle 3) @ d8094b8` : un fichier `.jsx` qui contient `fetch(` est une erreur. La règle ne porte que sur l'extension `.jsx`.

**`npm run test:migrations`.** `scripts/test-prisma-migrations.mjs:27-42 (command) @ d8094b8` :
- `migrate deploy` deux fois, puis contrôle qu'une seule migration est enregistrée ;
- puis `migrate diff --exit-code` contre `prisma/schema.prisma`.

**Ce qui couvre le code exécuté dans le navigateur.**
- Les fichiers marqués `'use client'` sont :
  - les 5 hooks ;
  - `AuthForm`, `ConfirmDialog`, `TaskDialog` et `Workspace` ;
  - `src/app/error.jsx`.
- **Aucun test ni script n'importe `src/hooks` ou `src/components`.** La recherche `git grep -E "hooks/|components/|\.jsx|\.css|react|jsdom|playwright"` ne trouve rien dans `tests/` ni dans `scripts/`.
- Le seul contact avec un rendu est le HTML produit par le serveur, que le test de fumée lit comme du texte, sur `/`, `/connexion` et `/inscription`. Aucun JavaScript de la page n'est exécuté : pas d'hydratation, pas d'interaction.
- `Workspace` n'est jamais rendu par le test de fumée, qui ne reçoit que des 307 faute de session.
- Les tests n'utilisent pas `monthOffset`, `todayKey`, `WEEKDAYS`, `monthLabel`, `initials` ni `currentMonth`.
- Seules les règles 1 et 2 du contrôle de structure s'appliquent au CSS.
- `docs/INSTALLATION.md:99-101 (Limites de vérification de la livraison) @ d8094b8` renvoie à une vérification manuelle du parcours dans le navigateur.

**Cherché sans trouver** (au commit `d8094b8`) :
- jsdom, happy-dom, Playwright, Puppeteer, Testing Library, Vitest, Jest, Cypress, c8 ou une option de couverture ;
- un test qui importe `src/proxy.js` ;
- un second scénario d'équipe ;
- une configuration d'intégration continue (`.github`, workflow, husky).

## 7. Pourquoi l'interface connectée a-t-elle sa forme actuelle ?

Les sept commits du dépôt ont tous un message d'une seule ligne, sans corps, et aucune pull request n'a pu être consultée (`gh` n'est pas installé). Les raisons ne viennent donc que des commentaires et de la documentation ajoutés dans les diffs. L'historien a suivi 5 commits sur les 10 de son budget.

**La forme existe dès le premier commit et a été reprise d'une version antérieure au dépôt.**
- `c593c4b "Initialisation du projet"` contient déjà toute la forme :
  - un seul `Workspace({ user })` pour les deux rôles, avec une liste d'onglets choisie selon `user.role` (`src/components/Workspace.jsx:14-22 (Workspace) @ c593c4b`) ;
  - la barre latérale écrite directement dans ce composant ;
  - un onglet par défaut selon le rôle (`src/hooks/useWorkspace.js:9 (useWorkspace) @ c593c4b`) ;
  - deux pages qui rendent toutes deux `<Workspace user={user} />` et ne diffèrent que par le rôle passé à `pageUser` (`src/app/admin/page.jsx:6-8 (Page) @ c593c4b` et `src/app/participant/page.jsx:6-8 (Page) @ c593c4b`).
- Ce commit livre à nouveau un projet plus ancien. Son README a une section « Architecture conservée » et parle du « premier ZIP ». Aucun commit ne montre donc le choix d'un composant unique ni de la navigation par onglets : ce choix est antérieur à l'historique git.
- La raison écrite la plus proche est un commentaire de c593c4b dans `src/server/page-access.js`, fichier supprimé depuis : « Garde serveur des pages : masquer un menu ne constitue pas une autorisation. » L'historien en déduit qu'un composant unique, dont les onglets varient selon le rôle, suffit, puisque l'accès est contrôlé par la page serveur.
- La disposition CSS est déjà là dans `src/app/globals.css` à c593c4b :
  - une barre fixe de 250px et une zone principale décalée d'autant ;
  - à 760px ou moins, la barre redevient relative, les mêmes éléments qu'au commit `d8094b8` sont masqués, et les onglets passent en rangée.

**`0eae297 "redesing"` : une couche visuelle ajoutée.**
- Le commit ajoute 110 lignes à la fin de `globals.css`, sous l'en-tête « Direction visuelle : ivoire, forêt et verre dépoli. », sans rien supprimer. Elles redéfinissent `.sidebar` et les points de rupture à 1100px et 760px.
- Il ne touche ni `Workspace` ni les pages connectées. Le choix de surcharger plutôt que de réécrire n'est pas expliqué.

**`eb54a77 "redesign du frontend"` : la barre latérale devient un composant, et les styles sont découpés.**
- **Barre latérale.** Le balisage sort de `Workspace` pour devenir `src/components/Sidebar.jsx:33-79 (Sidebar) @ eb54a77`, un composant piloté par des props (`tabs`, `tab`, `onTab`, `onSignOut`).
  - La liste des onglets reste calculée dans `Workspace`.
  - La raison est écrite en tête du fichier : « Aucune logique métier ».
- **Styles.** `globals.css` passe de 226 à 10 lignes : un commentaire, un `@import` Google Fonts en ligne 2, puis les imports des huit fichiers de `src/app/styles/` (`src/app/globals.css:3-10 (@import) @ eb54a77`), dossier absent jusque-là.
  - Aucun commit ne dit pourquoi. L'historien relève que `scripts/check-structure.mjs` refuse depuis c593c4b tout fichier de plus de 300 lignes, CSS compris.
  - Les feuilles font entre 177 et 299 lignes ; `auth.css` en fait exactement 299.
  - L'historien présente ce lien avec la règle des 300 lignes comme une inférence.
- **Largeur.** La largeur de la barre devient une variable `--sidebar` posée sur `.workspace` (`src/app/styles/sidebar.css:2-16 (.workspace) @ eb54a77`), au lieu d'une valeur écrite en dur dans deux règles.
- **Mobile.** À 760px ou moins, la barre devient une grille à deux rangées : la marque et le profil en haut, les onglets en dessous (`src/app/styles/responsive.css:49-117 (@media 760px) @ eb54a77`).
- Ni `sidebar.css` ni `responsive.css` n'ont changé depuis ce commit.

**`6c6145f "reforme du projet"` : la forme ne change pas.**
- Dans les pages, seul l'import de `pageUser` change ; `src/api/` et `src/server/` sont supprimés.
- Depuis, le commentaire de tête de `Workspace.jsx` (« …restent dans les hooks et src/api ») désigne un dossier qui n'existe plus.

**`d8094b8 "amelioration de la securite"`.** Seul l'en-tête de `globals.css` change : l'`@import` Google Fonts est remplacé par `next/font` (`src/app/globals.css:1-2 (@import) @ d8094b8`).

| Élément | Introduit par | Dernière modification jusqu'à d8094b8 inclus |
|---|---|---|
| `Workspace` unique et onglets selon le rôle | c593c4b | eb54a77 |
| `Sidebar.jsx` | eb54a77 | eb54a77, jamais retouché |
| Pages admin et participant qui rendent `Workspace` | c593c4b | 6c6145f (import) |
| Barre fixe sur bureau, onglets en rangée à 760px ou moins | c593c4b (dans `globals.css`) | eb54a77 (déplacé dans `responsive.css` et `sidebar.css`) |
| Découpage de `styles/` et `@import` | eb54a77 | d8094b8 (lignes 1-2) |

## Where the answers meet

Plusieurs questions passent par les mêmes fonctions. Chaque point reprend une affirmation déjà faite plus haut, avec sa citation.

- **`requireUser`**, atteint par les questions 3, 4 et 5. `src/lib/auth.js:93-103 (requireUser) @ d8094b8` :
  - rejette par un 401 « Veuillez vous connecter. » quand il n'y a pas d'utilisateur valide ;
  - rejette par un 403 quand le rôle exigé ne correspond pas ;
  - ces réponses d'erreur n'ont pas de `Cache-Control` (question 5) ;
  - côté navigateur, seul le chargement du mois redirige sur ce 401 (question 3).
- **`getUserFromToken`**, appelée par `requireUser` et `pageUser` (questions 3 et 4). `src/lib/auth.js:61-85 (getUserFromToken) @ d8094b8` renvoie `null` quand le jeton est absent, quand la session est inconnue ou quand `expires_at` est dépassé.
- **`pageUser`**, atteint par les questions 4, 5 et 6. `src/lib/auth.js:109-114 (pageUser) @ d8094b8` :
  - redirige vers `/connexion` sans session, et vers l'espace du rôle réel avec un mauvais rôle ;
  - son appel à `cookies()` rend aussi dynamique `src/app/espace/page.jsx:5 (Page) @ d8094b8` (question 5) ;
  - le test de fumée vérifie ses redirections 307 (question 6).
- **`proxy`**, atteint par les questions 4, 5 et 6. `src/proxy.js:12-24 (proxy) @ d8094b8` :
  - rejette par un 403 toute requête autre que GET et HEAD dont l'en-tête `Origin` est absent ou non admis ;
  - ne pose aucun en-tête (question 5) ;
  - le test d'intégration le contourne (`tests/integration.test.mjs:19-35 (call) @ d8094b8`), et seul le test de fumée l'exerce (question 6).
- **`reload` de `usePlanning`**, atteint par les questions 3 et 5. `src/hooks/usePlanning.js:19-35 (reload) @ d8094b8` lève une erreur portant le code HTTP si `response.ok` est faux, et envoie `cache: 'no-store'` vers une route qui répond elle-même `Cache-Control: no-store` (`src/app/api/planning/route.js:92 (GET) @ d8094b8`).

## Open questions

- **Balise viewport.** Le code ne déclare aucun viewport (question 2). Ce que Next.js 16.4.5 insère par défaut dans le HTML ne se lit pas dans ce dépôt. Question suivante : quelle balise `<meta name="viewport">` figure dans le HTML que sert `next start` pour `/` et `/participant` ?
- **Budget épuisé pour la question 2** (15 fichiers sur 15). `tokens.css` n'a été lu qu'en partie ; `auth.css` et `PlanningPreview.jsx` n'ont pas été ouverts. Question suivante : comment les pages publiques (`/`, `/connexion`, `/inscription`) et les règles `html`, `body` et `small` de `tokens.css` s'adaptent-elles à la largeur de l'écran ?
- **Doublons de cache et de rendu dynamique, non datés.** La question 5 relève à la fois un `Cache-Control: no-store` côté serveur et un `cache: 'no-store'` côté navigateur, ainsi que deux mécanismes de rendu dynamique (`force-dynamic` et `cookies()`). Aucun historien n'a daté ces doublons. Question suivante : quel commit a introduit chacun d'eux ?

## Prior documents

Aucun document de recherche ni ADR dans le dépôt au commit `d8094b8`.
