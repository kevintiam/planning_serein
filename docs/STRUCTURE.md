# Structure du projet Planning Serein

Vue d'ensemble des dossiers et fichiers, du chemin suivi par une action,
et de l'endroit où travailler selon ce que l'on veut modifier.

## 1. L'arborescence

```
planning_serein/
├── .env                        ← tes vrais secrets (URL Neon) — jamais commité
├── .env.example                ← modèle des variables d'environnement
├── .gitignore
├── package.json                ← dépendances et commandes npm
├── next.config.mjs             ← config Next.js (en-têtes de sécurité)
├── prisma.config.ts            ← config de la CLI Prisma (lit .env)
├── prettier.config.mjs         ← règles de formatage
├── README.md
│
├── prisma/                     ── BASE DE DONNÉES
│   ├── schema.prisma           ← les tables : Team, User, Session, Declaration,
│   │                              Absence, Task, Schedule, RateLimit
│   └── migrations/
│       ├── 20261108000000_init/migration.sql   ← le SQL qui crée les tables
│       └── 20261218000000_mot_de_passe_provisoire/migration.sql ← colonne users.must_change_password
│
├── src/
│   ├── app/                    ── PAGES ET ROUTES (Next.js App Router)
│   │   ├── layout.jsx          ← squelette HTML commun + polices (next/font)
│   │   ├── globals.css         ← importe tous les styles de styles/
│   │   ├── page.jsx            ← /             accueil public
│   │   ├── connexion/page.jsx  ← /connexion avec un paramètre retour facultatif
│   │   ├── inscription/page.jsx← /inscription
│   │   ├── espace/page.jsx     ← /espace       redirige vers /admin ou /participant
│   │   ├── admin/[[...vue]]/page.jsx       ← /admin/<planning|equipe>/<AAAA-MM>
│   │   │                                      espace administrateur (protégé)
│   │   ├── participant/[[...vue]]/page.jsx ← /participant/<disponibilites|planning>/<AAAA-MM>
│   │   │                                      espace participant (protégé)
│   │   │                                      une adresse incomplète ou invalide redirige
│   │   │                                      vers sa forme complète
│   │   ├── error.jsx           ← page d'erreur
│   │   ├── not-found.jsx       ← page 404
│   │   │
│   │   ├── styles/             ── LE DESIGN
│   │   │   ├── tokens.css      ← couleurs, polices, variables (:root)
│   │   │   ├── controls.css    ← boutons, champs, messages, badges
│   │   │   ├── auth.css        ← accueil / connexion / inscription
│   │   │   ├── sidebar.css     ← barre latérale verte
│   │   │   ├── layout.css      ← en-tête, titres, indicateurs, panneau
│   │   │   ├── calendar.css    ← grilles du calendrier, cases, tâches
│   │   │   ├── panels.css      ← tableau d'équipe, fenêtres (dialogues)
│   │   │   ├── password.css    ← réinitialisation du mot de passe (cibles de 44 px)
│   │   │   └── responsive.css  ← adaptations mobile / tablette
│   │   │
│   │   └── api/                ── ROUTES API (côté serveur)
│   │       ├── auth/register/  ← POST  inscription
│   │       ├── auth/login/     ← POST  connexion
│   │       ├── auth/password/  ← POST  remplacer le mot de passe provisoire
│   │       ├── auth/logout/    ← POST  déconnexion
│   │       ├── auth/me/        ← GET   utilisateur connecté
│   │       ├── planning/       ← GET   données d'un mois
│   │       ├── declarations/   ← PUT   enregistrer ses absences
│   │       ├── available/      ← GET   personnes libres sur un créneau (admin)
│   │       ├── tasks/          ← POST / DELETE  attribuer / retirer une tâche (admin)
│   │       ├── publish/        ← POST  publier le mois (admin)
│   │       ├── invitation/     ← POST  nouveau code d'invitation (admin)
│   │       └── members/[id]/password/ ← POST  réinitialiser le mot de passe d'un participant (admin)
│   │
│   ├── components/             ── L'INTERFACE (affichage uniquement)
│   │   ├── Workspace.jsx       ← l'espace connecté : assemble tout le reste
│   │   ├── Sidebar.jsx         ← barre latérale (logo, onglets, profil)
│   │   ├── MonthBar.jsx        ← titre du mois + flèches ‹ ›
│   │   ├── PlanningCalendar.jsx    ← calendrier des tâches (admin et participant)
│   │   ├── AvailabilityCalendar.jsx← calendrier « je coche mes absences »
│   │   ├── TaskDialog.jsx      ← fenêtre « Attribuer une tâche »
│   │   ├── NobodyAvailable.jsx ← message « personne n'est disponible »
│   │   ├── ConfirmDialog.jsx   ← petite fenêtre de confirmation
│   │   ├── TeamTable.jsx       ← tableau « Mon équipe »
│   │   ├── PasswordResetBox.jsx← confirmation et mot de passe provisoire (affiché une fois)
│   │   ├── AuthForm.jsx        ← formulaire connexion / inscription
│   │   ├── PlanningPreview.jsx ← colonne décorative de l'accueil
│   │   └── Feedback.jsx        ← messages d'erreur / de succès
│   │
│   ├── hooks/                  ── L'ÉTAT ET LES ACTIONS (navigateur ; seuls à faire fetch())
│   │   ├── useWorkspace.js     ← assemble les autres hooks pour Workspace ; seule
│   │   │                          fonction de navigation (garde, puis nouvelle adresse)
│   │   ├── useSessionRequest.js← requêtes protégées et redirection commune sur 401
│   │   ├── useInvitation.js    ← code en mémoire pour l’administrateur qui l’a créé
│   │   ├── usePlanning.js      ← chargement du mois reçu, publier, retirer…
│   │   ├── useDeclaration.js   ← sélection des jours d'absence
│   │   ├── useTaskForm.js      ← formulaire de tâche + personnes libres
│   │   ├── usePasswordReset.js ← réinitialisation par l'admin : confirmer, envoyer, afficher une fois
│   │   └── useAuthForm.js      ← envoi connexion / inscription, changement du mot de passe provisoire
│   │
│   ├── lib/                    ── CODE SERVEUR PARTAGÉ (jamais envoyé au navigateur)
│   │   ├── auth.js             ← sessions, cookie, contrôle des rôles, limite de tentatives
│   │   ├── password-reset.js   ← mot de passe provisoire et réinitialisation (transaction)
│   │   ├── crypto.js           ← bcrypt, jetons aléatoires, empreintes SHA-256
│   │   ├── prisma.js           ← client Prisma (connexion à Neon)
│   │   ├── planning.js         ← dates, filtres Prisma (qui est disponible ?), conflits, verrou
│   │   └── validation.js       ← validateurs (courriel, mot de passe, dates, heures, UUID)
│   │
│   ├── domain/                 ── OUTILS PURS (utilisables partout)
│   │   ├── activities.js       ← liste fixe des activités (menu + contrôle serveur)
│   │   ├── addresses.js        ← vues (resolveView, viewPath) et retour (loginPath, afterLogin)
│   │   ├── calendar.js         ← mois courant (heure d'Ottawa), jours du mois, mois suivant…
│   │   ├── programme.js        ← tableau du programme PDF (dates, activités, prénoms, homonymes)
│   │   ├── pdf.js              ← PDF d'une page écrit à la main (mise en page, téléchargement)
│   │   ├── helvetica.js        ← largeurs des caractères Helvetica (données pour pdf.js)
│   │   └── format.js           ← initiales des avatars
│   │
│   └── proxy.js                ← contrôle de l'en-tête Origin avant toutes les routes /api (CSRF)
│
├── scripts/                    ── COMMANDES OPÉRATEUR ET VÉRIFICATIONS
│   ├── create-admin.mjs        ← npm run admin:create
│   ├── reset-password.mjs      ← npm run password:reset
│   ├── environment.mjs         ← charge .env pour les scripts
│   ├── check-structure.mjs     ← npm run check (300 lignes, commentaires, couches)
│   ├── smoke-http.mjs          ← npm run test:http
│   └── test-prisma-migrations.mjs ← npm run test:migrations
│
├── tests/
│   ├── alias.mjs               ← résout « @/… » et « next/… » pour les tests Node
│   ├── helpers/migrations.mjs  ← applique toutes les migrations, dans l'ordre, à une base jetable
│   ├── calendar.test.mjs       ← tests du calendrier, validation, mots de passe
│   ├── integration.test.mjs    ← scénario complet sur une base PostgreSQL jetable
│   ├── password-reset.test.mjs ← réinitialisation et changement du provisoire (routes, transaction)
│   ├── password-change-hooks.test.mjs ← useAuthForm (étape de changement) et usePasswordReset
│   └── rate-limit.test.mjs     ← limite de tentatives sous requêtes simultanées
│
└── docs/                       ← API.md, ARCHITECTURE.md, INSTALLATION.md, STRUCTURE.md…
```

## 2. Le chemin d'une action

Exemple : l'admin attribue une tâche. Chaque couche n'appelle que celle juste en dessous.

```
 NAVIGATEUR                                  SERVEUR
┌──────────────────┐   ┌───────────────┐        ┌───────────┐   ┌─────────────────────┐   ┌─────────────┐
│ components/      │ → │ hooks/        │ ─HTTP→ │ proxy.js  │ → │ app/api/tasks/      │ → │ lib/        │ → Prisma → Neon
│ TaskDialog.jsx   │   │ useTaskForm   │        │ (Origin,  │   │ route.js            │   │ auth.js     │
│ (affiche)        │   │ (état, fetch) │        │  CSRF)    │   │ (session, données,  │   │ planning.js │
│                  │   │               │        └───────────┘   │  règles, verrou)    │   │ (filtres)   │
└──────────────────┘   └───────────────┘                        └─────────────────────┘   └─────────────┘
```

## 3. Où travailler selon ce que tu veux changer

| Je veux changer… | Fichier(s) |
|---|---|
| Les couleurs, les polices | `src/app/styles/tokens.css` |
| L'apparence d'un bouton ou d'un champ | `src/app/styles/controls.css` |
| L'apparence du calendrier | `src/app/styles/calendar.css` + `PlanningCalendar.jsx` / `AvailabilityCalendar.jsx` |
| Un texte affiché dans l'espace connecté | `src/components/Workspace.jsx` (titres, boutons) |
| La page d'accueil | `src/app/page.jsx` + `PlanningPreview.jsx` |
| Le formulaire de connexion ou d'inscription | `src/components/AuthForm.jsx` |
| La fenêtre « Attribuer une tâche » | `TaskDialog.jsx` (affichage) + `useTaskForm.js` (comportement) |
| Une règle métier (qui est disponible ? quand publier ?) | `src/app/api/*/route.js` et `src/lib/planning.js` |
| La liste des activités proposées | `src/domain/activities.js` |
| Le programme PDF de l'admin (lignes, noms, couleurs, page) | `src/domain/programme.js` (contenu) + `src/domain/pdf.js` (rendu) |
| Les sections de l'espace ou la forme de leurs adresses | `src/domain/addresses.js` |
| Le retour après expiration | `pageUser` dans `src/lib/auth.js`, `useSessionRequest.js` et `useAuthForm.js` |
| La réinitialisation d'un mot de passe par l'admin | `src/lib/password-reset.js`, `usePasswordReset.js` + `PasswordResetBox.jsx` |
| Le changement du mot de passe provisoire | `src/app/api/auth/password/route.js`, `useAuthForm.js` + `AuthForm.jsx` |
| Les formats acceptés (longueur du mot de passe, dates…) | `src/lib/validation.js` |
| Une nouvelle table ou colonne | `prisma/schema.prisma`, puis `npm run db:dev -- --name nom` |
| Une nouvelle route API | un dossier dans `src/app/api/` (`route.js`) + l'appel `fetch` dans un hook de `src/hooks/` |

## 4. Les règles du projet (vérifiées par `npm run check`)

1. **300 lignes maximum** par fichier.
2. **Au moins un commentaire** par fichier.
3. Les **composants `.jsx` n'appellent jamais le réseau** : le `fetch` se fait dans un hook.

Règle de conception, non vérifiée par le script : **l'adresse porte la section et le mois** de l'espace
connecté (`/admin/equipe/2026-12`, `/participant/planning/2026-11`…). La page serveur les lit et les
passe à `Workspace` ; aucun `useState` n'en garde de copie. Pour changer de section ou de mois, passer
par `navigate` de `useWorkspace.js`, seule fonction qui demande confirmation s'il reste des changements
non enregistrés, puis change l'adresse. Le mois courant vient de `currentMonth()` (`src/domain/calendar.js`),
à l'heure d'Ottawa.

### Retour après expiration de la session

Quand une page demande une connexion, `pageUser` utilise `loginPath` avec le chemin complet de la vue.
Ainsi, `/participant/planning/2026-11` mène à `/connexion?retour=%2Fparticipant%2Fplanning%2F2026-11`.
Les entrées `/espace`, `/admin` et `/participant` mènent à `/connexion` sans destination précise.

Les lectures et écritures protégées de l’espace passent par `useSessionRequest`. Sur un 401, ce hook
appelle `loginPath` avec le chemin affiché. Aucune saisie n’est transmise à la connexion et aucune action
n’est rejouée. Un 403 ou une panne réseau laisse l’utilisateur sur sa vue.

Après une connexion réussie, `afterLogin` accepte un seul chemin complet du rôle renvoyé par le serveur,
sans requête ni fragment. Sinon, `/espace` sélectionne l’accueil du compte. La page d’arrivée vérifie
de nouveau la session et le rôle. Un mauvais mot de passe laisse le retour intact. L’inscription mène
à `/espace` et la déconnexion volontaire à `/connexion`.

Le code d’invitation reste en mémoire pendant les changements de vue de son administrateur.
`useInvitation` le réserve à ce compte et l’efface en cas de 401 protégé, de déconnexion, ou dès l’ouverture
de la connexion ou de l’inscription, y compris après une redirection du serveur (le bouton retour ne le
réaffiche donc pas).

### Mot de passe oublié : réinitialisation par l'administrateur

Dans « Mon équipe », l'administrateur réinitialise le mot de passe d'un participant après confirmation.
Le serveur génère un mot de passe provisoire, marque le compte (`must_change_password`) et ferme toutes
ses sessions. Le provisoire n'est affiché qu'une fois, dans l'état de `usePasswordReset` : il disparaît à la
fermeture de la boîte et au changement de section ou de mois. Le tableau n'indique pas qui en a un.

Une connexion avec le provisoire n'ouvre aucune session (`{ passwordChangeRequired: true }`). Sur la même
page `/connexion`, `useAuthForm` garde le provisoire en mémoire et affiche « Choisissez un nouveau mot de
passe ». `POST /api/auth/password` ouvre ensuite la session, puis `afterLogin` applique le `retour`. Un compte
marqué n'ayant jamais de session, `pageUser`, `requireUser` et les routes restent fermés sans nouvelle garde.

## 5. Les commandes du quotidien

| Commande | Quand |
|---|---|
| `npm run dev` | Pour travailler (http://localhost:3000) |
| `npm test` | Après une modification de la logique |
| `npm run check` | Avant de commiter |
| `npm run build` | Pour vérifier que tout compile |
| `npm run test:http` | Après le build, pour tester les redirections, les pages et les ressources locales |
| `npm run format` | Pour réaligner l'indentation |
