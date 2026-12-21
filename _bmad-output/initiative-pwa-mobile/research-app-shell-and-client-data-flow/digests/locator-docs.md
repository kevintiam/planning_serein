# Digest — locator — zone docs/ @ d8094b8

Toutes les lectures ont été faites par git (ls-tree, grep, show, log) à ce commit, jamais dans l'arbre de travail.

Le dossier contient 6 fichiers à d8094b8 : API.md, ARCHITECTURE.md, INSTALLATION.md, REPRISE_BASE_EXISTANTE.md, STRUCTURE.md et VERIFICATION.md. Ce sont des documents qui décrivent le système ; ce n'est pas le code. Ce qu'ils affirment reste à vérifier dans les sources.

## Q1 [où] Document HTML commun, fichiers statiques, configuration de build et d'exécution
- `docs/STRUCTURE.md:27 (1. L'arborescence) @ d8094b8` : `src/app/layout.jsx` y est présenté comme le « squelette HTML commun + polices (next/font) ». La ligne 28 indique que `globals.css` importe tous les styles de `styles/`.
- `docs/STRUCTURE.md:10 (1. L'arborescence) @ d8094b8` (lignes 10 à 16) : situe `.env` (secrets, jamais commité), `.env.example`, `package.json` (dépendances et commandes npm), `next.config.mjs` (en-têtes de sécurité), `prisma.config.ts` (lit .env) et `prettier.config.mjs`.
- `docs/ARCHITECTURE.md:71 (Authentification et autorisations) @ d8094b8` (lignes 71 à 75) : les polices Fraunces (titres) et Hanken Grotesk (texte) passent par `next/font/google` dans `src/app/layout.jsx`. Elles sont téléchargées au build, puis servies depuis `/_next/static/media`. Aucune requête ne part vers Google, et un `@import` vers Google Fonts est interdit.
- `docs/INSTALLATION.md:12 (1. Créer la base Neon) @ d8094b8` (lignes 4 à 17) : décrit `DATABASE_URL` (avec pooling) et `DATABASE_URL_UNPOOLED` (connexion directe). `.env` est lu par Next.js, par la CLI Prisma et par les scripts. Il est interdit de mettre ces valeurs dans une variable `NEXT_PUBLIC_*`.
- `docs/INSTALLATION.md:22 (2. Installer et initialiser) @ d8094b8` (lignes 22 à 28) : la suite `npm ci` (qui génère Prisma Client), puis `db:migrate`, `admin:create` et `dev`.
- `docs/INSTALLATION.md:55 (4. Mettre en production) @ d8094b8` (lignes 55 à 71) :
  - `APP_URL` est l'origine exacte, sans slash final.
  - On lance `npm run build` puis `npm start`, et le build a besoin d'Internet pour les polices.
  - Le runtime est Node.js, aucun runtime Edge n'est utilisé (l.67).
  - Pas d'export statique (l.70), et le build n'applique pas les migrations.
- `docs/STRUCTURE.md:151 (5. Les commandes du quotidien) @ d8094b8` (lignes 151 à 157) : `dev`, `test`, `check`, `build`, `format`. Les lignes 95 à 101 associent les scripts à `admin:create`, `password:reset`, `check`, `test:http` et `test:migrations`.
- `docs/ARCHITECTURE.md:110 (Faire évoluer le schéma avec Prisma) @ d8094b8` : `db:dev`, `db:generate`, et `db:migrate` (migrate deploy) en production.
- `docs/VERIFICATION.md:3 (Vérifications de la version Prisma) @ d8094b8` (lignes 3 à 10) : Prisma 7.10.1, ainsi que `db:validate`, `build` et `test:migrations`.

## Q2 [comment] Mise en page selon la largeur de l'écran
- `docs/STRUCTURE.md:38 (1. L'arborescence) @ d8094b8` (lignes 38 à 46) : la répartition des styles :
  - `tokens.css`
  - `controls.css`
  - `auth.css`
  - `sidebar.css` (« barre latérale verte »)
  - `layout.css`
  - `calendar.css` (grilles, cases, tâches)
  - `panels.css` (« tableau d'équipe, fenêtres (dialogues) »)
  - `responsive.css` (« adaptations mobile / tablette », l.46)
- `docs/STRUCTURE.md:62 (1. L'arborescence) @ d8094b8` (lignes 62 à 69) : `Sidebar.jsx` (« logo, onglets, profil »), `PlanningCalendar.jsx`, `AvailabilityCalendar.jsx`, `TaskDialog.jsx`, `ConfirmDialog.jsx` et `TeamTable.jsx`.
- `docs/STRUCTURE.md:130 (3. Où travailler selon ce que tu veux changer) @ d8094b8` (lignes 130 à 132) : renvoie à `tokens.css`, `controls.css` et `calendar.css` pour l'apparence.

La documentation ne donne aucun point de rupture ni aucune largeur. Elle ne décrit pas comment la barre latérale ou les onglets se comportent sur mobile, ni la taille des zones cliquables.

## Q3 [comment] Données côté navigateur
- `docs/ARCHITECTURE.md:8 (Répartition des responsabilités) @ d8094b8` : les hooks portent l'état React, le chargement et les appels `fetch` vers `/api`. Les composants `.jsx` n'ont pas le droit de faire `fetch` (l.7).
- `docs/ARCHITECTURE.md:14 (Répartition des responsabilités) @ d8094b8` (lignes 14 à 18) :
  - `useWorkspace` compose `usePlanning` et `useDeclaration`.
  - `useTaskForm` recharge les personnes éligibles quand la date ou l'horaire change.
  - « Un AbortController annule les réponses devenues inutiles ».
  - `npm run check` refuse un `fetch` dans un fichier `.jsx`.
- `docs/STRUCTURE.md:74 (1. L'arborescence) @ d8094b8` (lignes 74 à 79) : les hooks (« seuls à faire fetch() ») sont `useWorkspace`, `usePlanning` (mois, chargement, publier, retirer), `useDeclaration`, `useTaskForm` et `useAuthForm`.
- `docs/STRUCTURE.md:72 (1. L'arborescence) @ d8094b8` : `Feedback.jsx` affiche les messages d'erreur et de succès. La ligne 67 présente `NobodyAvailable.jsx`.
- `docs/STRUCTURE.md:119 (2. Le chemin d'une action) @ d8094b8` : un schéma montre le trajet composant → hook (état, fetch) → proxy.js → route → lib.
- `docs/API.md:3 (Contrats HTTP) @ d8094b8` (lignes 3 à 6) : toutes les réponses sont en JSON, et un échec renvoie `{ "error": "Message" }`. La session passe automatiquement par un cookie HttpOnly, et le navigateur fournit l'en-tête Origin.
- `docs/API.md:37 (Exemple : valider les indisponibilités) @ d8094b8` : la réponse est `{ saved, conflict }`.
- `docs/API.md:57 (Codes de statut) @ d8094b8` (lignes 57 à 65) : les codes 400, 401, 403, 404, 409, 429 et 500. Pour le 500, l'erreur technique est masquée au client.
- `docs/INSTALLATION.md:47 (3. Vérifier le parcours) @ d8094b8` : en cas de conflit, un avertissement s'affiche pour le participant.

La documentation ne dit rien sur les options de cache de `fetch`, sur le traitement d'un 401 côté navigateur (redirection quand la session expire), sur la politique de rechargement après une modification, ni sur les nouvelles tentatives.

## Q4 [comment] Cycle de vie de la session
- `docs/ARCHITECTURE.md:43 (Authentification et autorisations) @ d8094b8` (lignes 43 à 49) :
  - Le jeton fait 32 octets et seul son SHA-256 est stocké en base.
  - Le cookie est HttpOnly, SameSite=Lax, Secure en production, et dure 7 jours (l.44).
  - Les mutations exigent un Origin égal à l'origine servie ou à APP_URL, contrôlé par `src/proxy.js` (l.45-46).
  - Les pages et chaque route admin vérifient le rôle côté serveur (l.47).
  - Une réinitialisation du mot de passe révoque les sessions (l.49).
- `docs/ARCHITECTURE.md:51 (Authentification et autorisations) @ d8094b8` (lignes 51 à 62) :
  - La connexion est limitée à 10 tentatives par courriel et 100 par IP sur 15 minutes. L'IP vient de `x-real-ip`, sinon de `x-forwarded-for`.
  - Le compteur est atomique.
  - `purgeExpired` s'exécute après chaque connexion réussie.
- `docs/ARCHITECTURE.md:24 (Modèle de données) @ d8094b8` : la table `sessions` contient les condensats, l'expiration et l'utilisateur.
- `docs/STRUCTURE.md:32 (1. L'arborescence) @ d8094b8` (lignes 32 à 34) : `/espace` redirige vers `/admin` ou `/participant`, deux pages protégées.
- `docs/STRUCTURE.md:82 (1. L'arborescence) @ d8094b8` : `lib/auth.js` gère les sessions, le cookie, les rôles et la limite de tentatives. La ligne 93 décrit `proxy.js` comme le « contrôle de l'en-tête Origin avant toutes les routes /api (CSRF) ».
- `docs/API.md:10 (Contrats HTTP) @ d8094b8` (lignes 10 à 13) : les routes register, login, logout (« session éventuelle ») et me (« connecté »). Le 401 correspond à une session absente, le 403 à un rôle ou une origine refusés (l.60-61).
- `docs/INSTALLATION.md:90 (Dépannage) @ d8094b8` (lignes 90 et 91) : « Origine refusée » se règle en vérifiant APP_URL, et HTTPS est obligatoire pour le cookie Secure.
- `docs/VERIFICATION.md:13 (Vérifications de la version Prisma) @ d8094b8` : `test:http` vérifie les redirections, la protection de session et l'origine des requêtes.

La documentation ne parle pas d'un renouvellement glissant de la session. Elle ne détaille pas l'effacement du cookie à la déconnexion, ni le matcher exact de `proxy.js`.

## Q5 [qu'est-ce qui touche] En-têtes et mise en cache
- `docs/ARCHITECTURE.md:64 (Authentification et autorisations) @ d8094b8` (lignes 64 à 69) : en production seulement, `next.config.mjs` ajoute deux en-têtes. Ils sont absents en développement, où Next.js a besoin d'eval, d'un websocket et du HTTP.
  - Une CSP qui limite les scripts, styles, polices, requêtes et formulaires au site lui-même, avec `'unsafe-inline'` faute de nonce.
  - Un HSTS de 2 ans, sous-domaines inclus.
- `docs/INSTALLATION.md:61 (4. Mettre en production) @ d8094b8` (lignes 61 à 63) : HSTS avec `includeSubDomains` dans `next.config.mjs`.
- `docs/STRUCTURE.md:14 (1. L'arborescence) @ d8094b8` : `next.config.mjs` porte les « en-têtes de sécurité ».
- `docs/VERIFICATION.md:11 (Vérifications de la version Prisma) @ d8094b8` : `test:http` vérifie la CSP, le HSTS et l'absence de script externe.
- `docs/INSTALLATION.md:70 (4. Mettre en production) @ d8094b8` : pas d'export statique, car l'authentification et les API nécessitent Node.

La documentation ne donne pas la liste littérale des directives de la CSP. Elle ne mentionne aucun `Cache-Control` ni `no-store`, aucun `dynamic` ou `revalidate`, et aucun autre en-tête (X-Frame-Options, Referrer-Policy, Permissions-Policy).

## Q6 [comment] Tests
- `docs/STRUCTURE.md:99 (1. L'arborescence) @ d8094b8` (lignes 99 à 107) : les scripts `check-structure.mjs`, `smoke-http.mjs` et `test-prisma-migrations.mjs`, puis les fichiers de test :
  - `tests/alias.mjs` (résout `@/…` et `next/…` pour les « tests Node »)
  - `calendar.test.mjs` (calendrier, validation, mots de passe)
  - `integration.test.mjs` (base PostgreSQL jetable)
  - `rate-limit.test.mjs`
- `docs/STRUCTURE.md:143 (4. Les règles du projet (vérifiées par npm run check)) @ d8094b8` (lignes 143 à 147) : 300 lignes au plus, au moins un commentaire par fichier, et pas de `fetch` dans un `.jsx`.
- `docs/VERIFICATION.md:5 (Vérifications de la version Prisma) @ d8094b8` (lignes 5 à 24) :
  - `check` contrôle 67 fichiers.
  - `npm test` donne 8 tests réussis, et rate-limit envoie 30 tentatives simultanées pour une limite de 10.
  - `test:migrations` vérifie qu'un second passage ne change rien et que base et schéma sont identiques.
  - `test:http` couvre les en-têtes, les polices, les pages publiques, les redirections, la session, l'origine et la validation.
  - L'intégration utilise le vrai Prisma Client sur PGlite, par un serveur socket local.
  - La couverture porte sur les comptes, sessions, équipes, déclarations, publication et la limite de tentatives. La concurrence réelle sur Neon n'est pas simulée.
- `docs/INSTALLATION.md:96 (Limites de vérification de la livraison) @ d8094b8` (lignes 96 à 101) : les tests couvrent les services via Prisma sur PGlite, le calendrier et les mots de passe. Le parcours complet est à tester soi-même dans le navigateur.
- `docs/ARCHITECTURE.md:60 (Authentification et autorisations) @ d8094b8` : renvoie à `tests/rate-limit.test.mjs`.

La documentation ne mentionne aucun test des hooks, des composants ni du CSS, et aucun test de bout en bout dans un navigateur. Le nom du lanceur de tests n'apparaît pas.

## Q7 [pourquoi] Forme de l'interface connectée
- `docs/STRUCTURE.md:61 (1. L'arborescence) @ d8094b8` (lignes 60 à 72) : `Workspace.jsx` est « l'espace connecté : assemble tout le reste », et `Sidebar.jsx` regroupe logo, onglets et profil. Les composants sont décrits comme « affichage uniquement ».
- `docs/STRUCTURE.md:38 (1. L'arborescence) @ d8094b8` : les styles sont découpés par vue.
- `docs/STRUCTURE.md:133 (3. Où travailler selon ce que tu veux changer) @ d8094b8` : les textes de l'espace connecté se trouvent dans `Workspace.jsx`.
- `docs/ARCHITECTURE.md:14 (Répartition des responsabilités) @ d8094b8` : `useWorkspace` compose les autres hooks.

Historique de docs/ (3 commits suivis) :
- Seuls c593c4b (« Initialisation du projet »), eb54a77 (« redesign du frontend ») et d8094b8 modifient docs/.
- `docs/STRUCTURE.md` a été créé dans eb54a77. Il décrivait déjà Workspace, Sidebar avec onglets et les 8 fichiers de `styles/`, mais avec une couche `src/api/client.js` (« le SEUL fichier qui fait fetch() ») et un dossier `src/server/*`.
- d8094b8 a remplacé ces deux couches par des hooks qui font eux-mêmes `fetch`, par `lib/` et par `proxy.js`. Le tableau des couches de ARCHITECTURE.md a été réécrit en même temps.
- Les commits 0eae297 (« redesing »), 6c6145f et fdddbb0 (« reforme du projet ») ne touchent pas docs/.

Aucun document de docs/ ne donne la raison d'un Workspace unique, de la barre latérale, des onglets ou du découpage des styles.

## Recherches sans résultat (git grep -n -i -p -E sur d8094b8 -- docs/)
- `responsive|mobile|tablette|breakpoint|point de rupture|@media|largeur|onglet|tactile|zone cliquable` : seulement STRUCTURE.md:46 et :62, sans aucune valeur.
- `cache|Cache-Control|no-store|dynamic|force-dynamic` : aucune occurrence.
- `lang|métadonn|metadata|public/|favicon|engines|nvmrc` : aucune occurrence. Aucune version de Node n'est indiquée.
- `401|expir|redirect` : rien sur la façon dont le navigateur réagit à un 401.
- `redesign|redesing|reforme|refonte|pourquoi` : aucune justification du design.
- `vitest|jest|node --test|composant|hook` : aucun test côté navigateur.
- `git log d8094b8 -- docs/` : seulement les 3 commits listés en Q7.
