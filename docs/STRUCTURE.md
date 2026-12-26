# Structure du projet Planning Serein

Vue d'ensemble des dossiers et fichiers, du chemin suivi par une action,
et de l'endroit où travailler selon ce que l'on veut modifier.

## 1. L'arborescence

```
planning_serein/
├── .env                        ← tes vrais secrets (URL Neon, clé privée VAPID, CRON_SECRET) — jamais commité
├── .env.example                ← modèle des variables d'environnement
├── .gitignore
├── package.json                ← dépendances et commandes npm
├── next.config.mjs             ← config Next.js (en-têtes de sécurité, /sw.js sans cache)
├── prisma.config.ts            ← config de la CLI Prisma (lit .env)
├── prettier.config.mjs         ← règles de formatage
├── README.md
│
├── prisma/                     ── BASE DE DONNÉES
│   ├── schema.prisma           ← les tables : Team, User, Session, PushSubscription,
│   │                              Declaration, Absence, Task, Schedule, RateLimit,
│   │                              NotificationJob, NotificationDelivery
│   └── migrations/
│       ├── 20261108000000_init/migration.sql   ← le SQL qui crée les tables
│       ├── 20261218000000_mot_de_passe_provisoire/migration.sql ← colonne users.must_change_password
│       ├── 20261218120000_abonnements_notifications/migration.sql ← table push_subscriptions
│       ├── 20261221000000_envois_notifications/migration.sql ← schedules.first_published_at,
│       │                          tables notification_jobs et notification_deliveries
│       └── 20261226000000_version_publiee/migration.sql ← schedules.published_tasks (copie publiée), version_published_at
│
├── public/
│   ├── sw.js                   ← service worker (écrit à la main) : affiche un push, ouvre son adresse
│   └── icone-notif.png, icons/ ← icône des notifications, icônes de l'application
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
│   │   │   ├── notifications.css ← carte de première ouverture et réglage du profil
│   │   │   ├── bottom-bar.css  ← barre du bas et panneau de compte (téléphone)
│   │   │   ├── responsive.css  ← adaptations mobile / tablette (seuil téléphone : 760 px)
│   │   │   ├── agenda.css      ← planning en liste par jour (téléphone)
│   │   │   ├── team.css        ← « Mon équipe » en fiches (téléphone)
│   │   │   └── touch.css       ← cibles tactiles de 44 px (téléphone), importée en dernier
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
│   │       ├── members/[id]/password/ ← POST  réinitialiser le mot de passe d'un participant (admin)
│   │       ├── push/subscription/       ← POST / DELETE  activer / oublier cet appareil (tous rôles)
│   │       ├── push/subscription/check/ ← POST  rapprocher l'abonnement du compte connecté
│   │       └── cron/notifications/      ← GET   passage périodique : relance des notifications
│   │                                       (cron-job.org, chaque heure, Bearer CRON_SECRET)
│   │
│   ├── components/             ── L'INTERFACE (affichage uniquement)
│   │   ├── Workspace.jsx       ← l'espace connecté : assemble tout le reste
│   │   ├── MonthStats.jsx      ← les trois indicateurs du mois
│   │   ├── Sidebar.jsx         ← barre latérale (logo, onglets, profil), au-dessus de 760 px
│   │   ├── BottomBar.jsx       ← barre du bas du téléphone (sections, « Profil » et son panneau)
│   │   ├── AccountPanel.jsx    ← panneau de compte du téléphone (notifications, déconnexion)
│   │   ├── NavIcon.jsx         ← icônes de navigation (seule source des tracés)
│   │   ├── MonthBar.jsx        ← titre du mois + flèches ‹ ›
│   │   ├── PlanningCalendar.jsx    ← calendrier des tâches (admin et participant)
│   │   ├── PlanningAgenda.jsx  ← planning en liste par jour (téléphone)
│   │   ├── TaskCard.jsx        ← carte d'une tâche, partagée par la grille et la liste
│   │   ├── AvailabilityCalendar.jsx← calendrier « je coche mes absences »
│   │   ├── TaskDialog.jsx      ← fenêtre « Attribuer une tâche »
│   │   ├── NobodyAvailable.jsx ← message « personne n'est disponible »
│   │   ├── ConfirmDialog.jsx   ← petite fenêtre de confirmation
│   │   ├── TeamTable.jsx       ← tableau « Mon équipe »
│   │   ├── PasswordResetBox.jsx← confirmation et mot de passe provisoire (affiché une fois)
│   │   ├── NotificationOffer.jsx  ← carte « Activer les notifications » (application installée)
│   │   ├── NotificationSetting.jsx← réglage « Notifications sur cet appareil » du profil
│   │   ├── AuthForm.jsx        ← formulaire connexion / inscription
│   │   ├── PlanningPreview.jsx ← colonne décorative de l'accueil
│   │   └── Feedback.jsx        ← messages d'erreur / de succès
│   │
│   ├── hooks/                  ── L'ÉTAT ET LES ACTIONS (navigateur ; seuls à faire fetch())
│   │   ├── useWorkspace.js     ← assemble les autres hooks pour Workspace ; seule
│   │   │                          fonction de navigation (garde, puis nouvelle adresse)
│   │   ├── useReturnRefresh.js ← relit le mois au retour dans l’application
│   │   ├── useSessionRequest.js← requêtes protégées et redirection commune sur 401
│   │   ├── useInvitation.js    ← code en mémoire pour l’administrateur qui l’a créé
│   │   ├── usePlanning.js      ← chargement du mois reçu, publier, retirer…
│   │   ├── useDeclaration.js   ← sélection des jours d'absence
│   │   ├── useTaskForm.js      ← formulaire de tâche + personnes libres
│   │   ├── usePasswordReset.js ← réinitialisation par l'admin : confirmer, envoyer, afficher une fois
│   │   ├── usePushSubscription.js ← notifications : rapprochement, activer, désactiver, « Plus tard »
│   │   ├── pushDevice.js       ← service worker, abonnement du navigateur, oubli à la déconnexion
│   │   └── useAuthForm.js      ← envoi connexion / inscription, changement du mot de passe provisoire
│   │
│   ├── lib/                    ── CODE SERVEUR PARTAGÉ (jamais envoyé au navigateur)
│   │   ├── auth.js             ← sessions, cookie, contrôle des rôles, limite de tentatives
│   │   ├── password-reset.js   ← mot de passe provisoire et réinitialisation (transaction)
│   │   ├── crypto.js           ← bcrypt, jetons aléatoires, empreintes SHA-256
│   │   ├── prisma.js           ← client Prisma (connexion à Neon)
│   │   ├── planning.js         ← dates, filtres Prisma (qui est disponible ?), conflits, verrou
│   │   ├── push/subscriptions.js ← abonnements des appareils (seules les routes API l'appellent)
│   │   ├── push/jobs.js        ← file d'envois : texte de la notification de publication, inscription
│   │   ├── push/sender.js      ← envoi (seul à importer web-push), relance, purge, envoi immédiat (after)
│   │   └── validation.js       ← validateurs (courriel, mot de passe, dates, heures, UUID, abonnement)
│   │
│   ├── domain/                 ── OUTILS PURS (utilisables partout)
│   │   ├── publication.js      ← quand le bouton « Publier » est possible (canPublish)
│   │   ├── reminder.js         ← fenêtre du rappel : du 27 à 9 h au 28 à 9 h, heure d’Ottawa
│   │   ├── activities.js       ← liste fixe des activités (menu + contrôle serveur)
│   │   ├── addresses.js        ← vues (resolveView, viewPath) et retour (loginPath, afterLogin)
│   │   ├── navigation.js       ← libellés des sections, entrées de la barre du bas (navItems)
│   │   ├── calendar.js         ← mois courant (heure d'Ottawa), jours du mois, mois suivant…
│   │   ├── notifications.js    ← clé VAPID décodée, état du réglage et de la carte
│   │   └── format.js           ← initiales des avatars
│   │
│   └── proxy.js                ← contrôle de l'en-tête Origin avant toutes les routes /api (CSRF)
│
├── scripts/                    ── COMMANDES OPÉRATEUR ET VÉRIFICATIONS
│   ├── create-admin.mjs        ← npm run admin:create
│   ├── reset-password.mjs      ← npm run password:reset
│   ├── vapid-keys.mjs          ← npm run vapid:keys (clés des notifications, affichées seulement)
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
│   ├── push-subscriptions.test.mjs ← routes /api/push : activation, rapprochement, désactivation
│   ├── notifications-publication.test.mjs ← publication : envoi inscrit, auteur exclu, « publié » / « mis à jour »
│   ├── notifications-reminder-conflict.test.mjs ← rappel du 27 et alerte de conflit
│   ├── return-refresh.test.mjs ← actualisation au retour et « Réessayer »
│   ├── published-version.test.mjs ← version publiée gardée pendant une retouche ou un conflit, migration
│   ├── desktop-layout.test.mjs ← tâches lisibles dans une case étroite, barre latérale qui défile
│   ├── notifications-delivery.test.mjs ← envoi (faux service push), relance, échéance, passage périodique
│   ├── helpers/push-service.mjs ← faux abonnements, clés VAPID de test, faux service push
│   ├── push-device.test.mjs    ← usePushSubscription, pushDevice et déconnexion (banc helpers/push-browser.mjs)
│   ├── notifications-domain.test.mjs ← clé VAPID, état du réglage et de la carte
│   ├── service-worker.test.mjs ← public/sw.js : affichage d'un push, ouverture au toucher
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
| Les libellés des sections, la barre du bas ou le panneau de compte | `src/domain/navigation.js`, `BottomBar.jsx`, `AccountPanel.jsx`, `bottom-bar.css` |
| Le retour après expiration | `pageUser` dans `src/lib/auth.js`, `useSessionRequest.js` et `useAuthForm.js` |
| La réinitialisation d'un mot de passe par l'admin | `src/lib/password-reset.js`, `usePasswordReset.js` + `PasswordResetBox.jsx` |
| Le changement du mot de passe provisoire | `src/app/api/auth/password/route.js`, `useAuthForm.js` + `AuthForm.jsx` |
| Les notifications d'un appareil (carte, réglage, abonnement) | `usePushSubscription.js`, `pushDevice.js`, `NotificationOffer.jsx` / `NotificationSetting.jsx`, `src/lib/push/` |
| Ce que fait une notification reçue ou touchée | `public/sw.js` |
| Le texte d'une notification de publication | `src/lib/push/jobs.js` (`publicationPayload`) |
| L'envoi, la relance ou la purge des notifications | `src/lib/push/sender.js`, `src/app/api/cron/notifications/route.js` |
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

Autre règle de conception : **un seul seuil téléphone**, 760 px (déclaré dans `tokens.css`). Toute règle
téléphone s'écrit `@media (max-width: 760px)` ; voir « Navigation sur téléphone » dans `ARCHITECTURE.md`.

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

### Notifications par appareil

Avec `NEXT_PUBLIC_VAPID_PUBLIC_KEY` au build, `usePushSubscription` enregistre `/sw.js` et, une fois par
chargement de l'espace, envoie l'abonnement du navigateur à `/api/push/subscription/check` : la ligne d'un
autre compte est retirée et l'activation est proposée. Seuls les boutons « Activer les notifications »
(carte de la première ouverture de l'application installée) et l'interrupteur « Notifications sur cet
appareil » (bloc profil, ou panneau de compte sur téléphone ; les deux rôles, ordinateur compris) créent une ligne. « Plus tard » est retenu dans
`localStorage`, par compte. La déconnexion supprime la ligne de l'appareil, puis le désabonne, sans jamais
bloquer. Les composants n'importent jamais `src/lib/push/` : tout passe par les routes `/api/push`.

À chaque publication (`POST /api/publish`), si le mois n'était pas publié, la transaction inscrit un envoi et
une livraison par appareil abonné de l'équipe, sauf ceux de l'auteur (`src/lib/push/jobs.js`). L'envoi part
juste après la réponse (`after()`, `src/lib/push/sender.js`) ; ce qui échoue ou n'a pas eu le temps de partir
est relancé chaque heure par `GET /api/cron/notifications` (cron-job.org), pendant 72 heures.

## 5. Les commandes du quotidien

| Commande | Quand |
|---|---|
| `npm run dev` | Pour travailler (http://localhost:3000) |
| `npm test` | Après une modification de la logique |
| `npm run check` | Avant de commiter |
| `npm run build` | Pour vérifier que tout compile |
| `npm run test:http` | Après le build, pour tester les redirections, les pages et les ressources locales |
| `npm run format` | Pour réaligner l'indentation |
