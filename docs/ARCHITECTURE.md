# Architecture et règles à conserver

## Répartition des responsabilités

| Couche | Responsabilité | Interdit |
|---|---|---|
| `components/*.jsx` | Rendu, champs, interactions visuelles | SQL, fetch |
| `hooks/*.js` | État React, chargement, appels `fetch` vers `/api` | SQL, accès base |
| `proxy.js` | Refus des mutations d'une autre origine (CSRF) | Accès base |
| `app/api/*/route.js` | Session, validation des entrées, règles métier, requêtes Prisma | Interface React |
| `lib/*.js` | Sessions, hachage, client Prisma, filtres du planning, validateurs | JSX |
| `lib/push/` | Notifications : abonnements des appareils, file d'envois (`jobs.js`) et envoi (`sender.js`, seul à importer `web-push`) | Import depuis un composant ou un hook |
| `domain/*.js` | Calculs purs (calendrier, format), liste des activités, sections et libellés de navigation | Cookies, accès réseau, base |
| `public/sw.js` | Service worker : affichage d'un push et ouverture de son adresse | `fetch`, cache, `install`/`activate` |

`useWorkspace` compose `usePlanning`, `useDeclaration`, `usePasswordReset` et `usePushSubscription`.
`useTaskForm` recharge les personnes éligibles quand la date ou l'horaire change.
Un AbortController annule les réponses devenues inutiles.
Côté navigateur, `fetch` n'apparaît que dans les hooks : `npm run check` refuse
un appel `fetch` dans un fichier `.jsx`.

## Modèle de données

- `teams` : nom et condensat du code d'invitation.
- `users` : équipe, identité, mot de passe haché, rôle et `must_change_password`
  (vrai après une réinitialisation par l'administrateur, jusqu'au choix d'un nouveau mot de passe).
- `sessions` : condensats des jetons, expiration, utilisateur.
- `declarations` : une ligne par participant et mois ; validation facultative.
- `absences` : une ligne par participant et journée indisponible.
- `tasks` : date, début, fin, activité et participant.
- `schedules` : état de publication de chaque mois d'équipe ; `first_published_at`, date de la première
  publication, posée une fois et jamais effacée (ni par une remise en brouillon) : seule source du libellé
  « publié » ou « mis à jour ». `published_tasks` : copie JSON des tâches de la dernière publication, gardée
  pendant un brouillon ; seule source des tâches vues par un participant (`publishedTasksOf`).
  `version_published_at` : date de cette copie, gardée elle aussi pendant un brouillon.
- `rate_limits` : compteurs d'authentification partagés entre instances.
- `push_subscriptions` : un abonnement de navigateur aux notifications par ligne : `endpoint` (clé
  primaire), clés `p256dh` et `auth`, compte (`user_id`, suppression en cascade), date d'activation
  (`created_at`) et dernier envoi réussi (`last_success_at`).
- `notification_jobs` : un envoi par ligne : clé unique `cle` (`publication:<équipe>:<mois>:<horodatage ISO>`),
  `type` et `audience` (`tous_sauf_auteur` pour une publication), équipe, auteur (`author_id`, vidé si le compte
  est supprimé), contenu rédigé (`payload`, JSON), `created_at` et échéance `expire_at`.
- `notification_deliveries` : une livraison par abonnement visé : envoi (`job_id`, cascade), `endpoint` (vidé
  quand l'abonnement est supprimé), `statut` (`en_attente`, `envoyee`, `echec_temporaire`, `abandonnee`),
  `attempts`, `last_status_code`, bail `reserved_until`, `created_at`, `sent_at` et `abandoned_at`.
- `_prisma_migrations` : historique interne de Prisma Migrate.

Les clés étrangères `(user_id, team_id)` empêchent l'association d'une absence
à la mauvaise équipe. L'affectation vérifie aussi le rôle participant.
Les requêtes passent par Prisma ; les requêtes SQL brutes (verrou du mois, compteur de tentatives,
inscription d'un envoi par `INSERT … ON CONFLICT (cle) DO NOTHING`, sélection, réservation et abandon des
livraisons, qui comparent à l'heure de la base) utilisent des templates paramétrés `$queryRaw` / `$executeRaw`.

## Authentification et autorisations

- Inscription publique avec code d'équipe à forte entropie.
- Le rôle créé par le serveur est toujours `participant`.
- Les administrateurs sont créés uniquement via le script opérateur.
- Mot de passe : bcrypt (coût 12, sel inclus), après condensation SHA-256 pour dépasser la limite de 72 octets de bcrypt. Seuls les hachages bcrypt sont reconnus : un ancien hachage scrypt ne permet pas de se connecter (voir `REPRISE_BASE_EXISTANTE.md`).
- Session : jeton aléatoire de 32 octets, seul son SHA-256 est stocké en base.
- Cookie HttpOnly, SameSite=Lax, Secure en production, durée 7 jours.
- Les mutations HTTP exigent un en-tête Origin égal à l'origine du site servi ou à
  APP_URL (contrôle fait par `src/proxy.js`).
- Les pages et chaque route administrative vérifient le rôle serveur.
- Les listes participant ne contiennent ni les courriels ni les absences des autres.
- Une réinitialisation de mot de passe révoque toutes les sessions du compte.
- Réinitialisation depuis l'application (`POST /api/members/{id}/password`) : réservée à
  l'administrateur, pour un participant de son équipe. Le mot de passe provisoire (aléa
  `crypto.randomInt`, 16 caractères sans caractères ambigus) est renvoyé une seule fois en
  `no-store`, seul son hachage est stocké. Nouveau hachage, `must_change_password` et suppression
  des sessions sont faits dans une même transaction ; aucune autre donnée du compte ne change.
- Un compte marqué n'obtient aucune session : la connexion répond `{ passwordChangeRequired: true }`.
  `POST /api/auth/password` revérifie le provisoire (mêmes compteurs que la connexion), refuse un
  nouveau mot de passe identique, puis, dans une transaction conditionnée par le hachage vérifié,
  remet l'indicateur à faux et crée la session. Une nouvelle réinitialisation invalide le provisoire
  précédent. Le script opérateur `npm run password:reset` ne modifie pas l'indicateur.

La connexion (et le changement du mot de passe provisoire, qui partage ses compteurs via
`verifyLogin`) limite les tentatives sur 15 minutes : 10 par courriel (force brute
sur un compte) et 100 par adresse IP (même mot de passe essayé sur beaucoup de
comptes). L'IP vient de `x-real-ip`, sinon de la dernière valeur de
`x-forwarded-for` : elle n'est fiable que derrière un proxy de confiance (Vercel,
ou nginx avec `proxy_set_header X-Real-IP $remote_addr`). Sans proxy, seule la
limite par courriel protège réellement.
La création limite les tentatives par courriel et par code d'invitation.
Chaque tentative est comptée par une seule requête SQL atomique
(`INSERT … ON CONFLICT DO UPDATE … RETURNING`) : des requêtes simultanées ne
peuvent pas lire le même compteur et dépasser la limite (`tests/rate-limit.test.mjs`).
Après chaque connexion réussie, les sessions expirées et les compteurs échus sont
supprimés (`purgeExpired`) : les tables restent petites sans tâche planifiée.

En production, `next.config.mjs` ajoute deux en-têtes :
- `Content-Security-Policy` : scripts, styles, polices, requêtes, manifeste
  (`manifest-src 'self'`), service worker (`worker-src 'self'`) et formulaires limités au site lui-même. `'unsafe-inline'`
  reste nécessaire pour les petits scripts en ligne de Next.js, faute de nonce.
- `Strict-Transport-Security` : HTTPS obligatoire pendant 2 ans, sous-domaines inclus.
Ils sont absents en développement, où Next.js a besoin d'eval, d'un websocket et du HTTP.
Le manifeste `src/app/manifest.js`, servi sans session à `/manifest.webmanifest`, rend
le site installable ; ses icônes sont des PNG générés une fois dans `public/icons/`
(depuis `public/planing-app.png`, favicon depuis le symbole de `public/logo-web.png`),
avec `public/favicon.ico` (16, 32 et 48 px, même symbole) ; `tests/manifest.test.mjs`
vérifie les dimensions des PNG et les images du `.ico`.

## Navigation sur téléphone

Le seuil téléphone est unique (architecture AD-9) : 760 px, déclaré une fois dans `tokens.css`. Toute
règle téléphone s'écrit `@media (max-width: 760px)`, car une variable CSS ne vaut rien dans une condition
`@media`. Au-dessus du seuil, la barre latérale (`Sidebar.jsx`) reste seule. En dessous :

- **En haut** : la marque seule. Les onglets, l'avatar, la déconnexion et le réglage des notifications
  quittent l'en-tête (`responsive.css`).
- **Barre du bas** (`BottomBar.jsx`, `bottom-bar.css`) : fixée en bas, une entrée par section de
  `SECTIONS[role]` avec les libellés courts de `navItems` (`src/domain/navigation.js`), puis « Profil ».
  Un toucher de section passe par `model.setTab`, donc par `navigate` et sa garde. Chaque entrée mesure
  au moins 44 × 44 px. Les icônes viennent de `NavIcon.jsx`, seule source des tracés, partagée avec la
  barre latérale.
- **Panneau de compte** (`AccountPanel.jsx`) : `<dialog>` natif ouvert en modal, sans adresse propre
  (AD-2). Il montre l'identité, `NotificationSetting` et « Se déconnecter » (`model.signOut`, avec sa
  garde). « Fermer », Échap ou un toucher hors du panneau le ferment ; le focus revient sur « Profil ».
- **Rien sous la barre** : `.main-area` réserve `--bottom-bar` (64 px) et la zone sûre. Les messages
  (`toasts.css`) passent au-dessus de la barre, dans la largeur de l'écran.

`viewportFit: 'cover'` (`layout.jsx`) donne accès à `env(safe-area-inset-*)`. La barre du bas laisse
libre la barre d'accueil de l'iPhone. En paysage, `body` s'écarte de l'encoche, et la barre latérale
fixe comme le bandeau du téléphone s'élargissent pour la couvrir. À l'impression, ni barre ni panneau.
`tests/navigation.test.mjs` vérifie les entrées par rôle et lit les feuilles de style.

### Actualisation au retour et « Réessayer »

`useReturnRefresh` relit le mois quand la page redevient visible ou reprend le focus, sans vider l'écran. Rien n'est
relu pendant une action, une navigation ou une saisie non enregistrée, et une réponse arrivée après une plus récente
est ignorée. Chaque erreur de l'espace propose « Réessayer » (`Toast.jsx`, `Feedback.jsx`) : l'action en échec est
rejouée, sauf si elle était déjà enregistrée ; dans ce cas, seul le mois est relu. Dans un formulaire, le bouton d'envoi
sert à réessayer. `src/app/error.jsx` appelle `retry`, qui redemande la page au serveur.

### Écrans du téléphone et cibles tactiles

- **Planning** (`PlanningAgenda.jsx`, `agenda.css`) : une liste par jour remplace la grille du mois
  (`tasksByDay`, `src/domain/calendar.js`). Le participant voit les seuls jours qui ont une tâche ;
  l'administrateur voit tous les jours, avec les personnes disponibles : toucher un jour ouvre
  « Attribuer une tâche », et chaque tâche garde « Retirer ». La page contient les deux
  rendus et la feuille de style choisit : le serveur ignore la largeur de l'écran. L'impression garde la
  grille.
- **« Mon équipe »** (`TeamTable.jsx`, `team.css`) : le même tableau s'affiche en une fiche par personne.
- **Carte d'une tâche** (`TaskCard.jsx`) : partagée par la grille et la liste.
- **Cibles d'au moins 44 × 44 px** (`touch.css`, importée en dernier) : la hauteur vaut pour tous les boutons
  et champs, la largeur seulement pour les boutons réduits à une icône ou à un mot court.
- **Dès 360 px**, aucun défilement horizontal, pour les deux rôles. `tests/planning-agenda.test.mjs`
  et `tests/touch-targets.test.mjs` le contrôlent dans les feuilles ; les tailles rendues se mesurent en recette.

## Notifications par appareil

Un appareil est reconnu par son abonnement de navigateur, pas par sa session (architecture AD-4) :
- **Créer** : seul le bouton « Activer les notifications » (carte de première ouverture de l'application
  installée, ou réglage « Notifications sur cet appareil » du bloc profil ou du panneau de compte) crée ou
  rattache une ligne, via `POST /api/push/subscription`. La permission est demandée au toucher, avant toute attente (exigence
  de Safari sur iPhone), puis `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`.
- **Rapprocher** : à chaque chargement de l'espace, `usePushSubscription` envoie l'endpoint courant à
  `POST /api/push/subscription/check`. La ligne d'un autre compte est supprimée et l'activation est proposée ;
  rien n'est jamais créé ni réabonné en silence. Le résultat est gardé pour le document : changer de
  section ou de mois ne refait pas la vérification.
- **Déconnexion** : avant `POST /api/auth/logout`, `forgetDevice()` (`src/hooks/pushDevice.js`) supprime la
  ligne de cet endpoint pour le compte, puis désabonne le navigateur. Un échec (réseau, 401) est ignoré.
- **Rien d'autre n'y touche** : ni la connexion, ni l'inscription, ni les mots de passe, ni la gestion ou
  l'expiration des sessions. La suppression d'un compte supprime ses abonnements (cascade).
- **Sans clé** : sans `NEXT_PUBLIC_VAPID_PUBLIC_KEY` au build, aucune interface de notification n'apparaît et
  `/sw.js` n'est pas enregistré.

Le serveur n'accepte qu'un endpoint `https:` d'au plus 2048 caractères, sur un service push connu (Google,
Mozilla, Apple, Microsoft) : un compte ne peut pas lui faire appeler une adresse arbitraire lors des envois.
`src/lib/push/` n'est appelé que par les routes API.

`public/sw.js`, écrit à la main, est servi avec `Cache-Control: no-cache` et enregistré avec la portée `/`.
Il affiche `{ title, body, tag }` avec l'icône `/icone-notif.png` et garde `url` ; au toucher, il amène une
fenêtre ouverte à cette adresse, ou en ouvre une. Seul un chemin interne (commençant par `/`, pas `//`, et
de même origine une fois résolu) est suivi ; sinon il ouvre `/espace`.

## Rappel mensuel et alerte de conflit

Mêmes file, envoi et relance que la publication (section suivante) ; seuls changent le déclencheur et l'audience.
- **Rappel** (`enqueueDueReminders`, `dueReminder` dans `src/domain/reminder.js`) : le passage périodique inscrit,
  du 27 à 9 h au 28 à 9 h (heure d'Ottawa), un envoi par équipe pour le mois suivant, à tous les participants
  abonnés, qu'ils aient validé ou non. Clé `rappel:<équipe>:<mois>`, échéance fixe le 28 à 9 h : ensuite, le rappel
  est abandonné. Trois appelants, sans doublon : cron-job.org chaque heure, une tâche cron-job.org dédiée le 27 à
  9 h, et la tâche Vercel de secours (`vercel.json`, le 27 à 14 h UTC).
- **Alerte de conflit** (`enqueueConflicts`) : `PUT /api/declarations` compare, sous le verrou du mois, les conflits
  avant et après l'écriture. Chaque jour devenu en conflit donne une alerte aux administrateurs, si la tâche est à la
  fois dans la version publiée et encore au planning (sinon il n'y aurait rien à montrer). Clé
  `conflit:<participant>:<jour>:<version_published_at>` : refaire le même conflit sur la même version n'alerte pas
  deux fois. Échéance : 72 h. Le texte nomme le participant et le jour, ni l'activité ni l'horaire (C5).

## Notification de chaque publication

`POST /api/publish` est le seul point qui publie, et le seul qui inscrit un envoi « publication » (architecture AD-5, AD-6, AD-8) :
- **Inscription** : dans sa transaction, après le verrou du mois, la route lit `schedules`. Si le mois n'était pas
  publié, `enqueuePublication` (`src/lib/push/jobs.js`) crée l'envoi (`INSERT … ON CONFLICT (cle) DO NOTHING`) et une
  livraison par abonnement des comptes de l'équipe, sauf ceux de l'auteur (filtre sur le compte, jamais sur le
  rôle). Republier un mois déjà publié, modifier une tâche ou remettre en brouillon n'inscrit rien. Un abonnement
  activé après la publication ne la reçoit pas.
- **Contenu** : `{ type: 'publication', title: 'Planning Serein', body, url, tag }` ; `body` dit « est publié » si
  `first_published_at` était vide, sinon « a été mis à jour » ; `url` vaut `/participant/planning/<mois>`, `tag`
  `publication:<mois>`. Échéance : 72 h après la publication.
- **Envoi immédiat** : après la validation de la transaction, `sendSoon` (`src/lib/push/sender.js`) confie à `after()`
  l'envoi des livraisons de cet envoi, juste après la réponse (inchangée). Hors contexte de requête (tests), une
  ligne de journal suffit : le passage périodique les reprendra.
- **Passage périodique** : `GET /api/cron/notifications`, appelé chaque heure par cron-job.org avec
  `Authorization: Bearer <CRON_SECRET>` (comparaison à temps constant ; 503 sans `CRON_SECRET` configuré, 401 sinon).
  Il traite par lots toutes les livraisons non terminées, sans lancer de lot après 20 s, puis purge les envois
  échus depuis plus de 30 jours (leurs livraisons suivent). `src/proxy.js` laisse passer GET.
- **Réservation** : chaque tentative réserve sa livraison par un seul `UPDATE … RETURNING` (statut non terminé, bail
  vide ou passé) et pose un bail de 2 minutes : deux passages simultanés n'envoient jamais la même livraison, et
  celle d'une fonction arrêtée redevient disponible à la fin du bail. Après un échec temporaire, le bail reste
  posé : la livraison n'est pas retentée dans le même passage.
- **Avant l'envoi** : une livraison dont l'échéance est passée, dont l'abonnement a été supprimé (endpoint vide) ou
  n'appartient plus à un compte de l'équipe visé par l'audience, est abandonnée sans envoi.
- **Envoi** : `web-push` 4.0.0 (`import * as webpush`), runtime Node, au plus 10 envois simultanés, 10 s par requête,
  TTL = secondes restantes jusqu'à l'échéance. Réponses : 2xx (201) → `envoyee`, `sent_at` et
  `push_subscriptions.last_success_at` ; 404 ou 410 → `abandonnee` et abonnement supprimé ; 429, 5xx, erreur réseau
  ou délai dépassé → `echec_temporaire`, relancé au passage suivant (un doublon est toléré) ; tout autre code →
  `abandonnee`. Aucun échec n'est signalé à l'administrateur.
- **Sans clés** : si `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` ou `VAPID_SUBJECT` manque côté serveur, rien
  n'est tenté et les livraisons restent en attente (cas des prévisualisations).
- **Journaux** : codes et compteurs seulement ; jamais d'endpoint, de clé ni de contenu d'abonnement.

Les polices (Fraunces pour les titres, Hanken Grotesk pour le texte) sont chargées
par `next/font/google` dans `src/app/layout.jsx` : téléchargées au build, puis
servies par le site depuis `/_next/static/media`. Aucune requête ne part vers Google
pendant la visite. Un `@import` CSS vers Google Fonts ne doit pas revenir : il était
supprimé au build de production.
Le code doit être transmis à des personnes autorisées ; il n'expire pas mais peut
être remplacé. Sa rotation n'affecte pas les membres déjà inscrits.

## Disponibilité et concurrence

Disponible = participant de l'équipe + mois validé + absence inexistante ce jour
+ aucune tâche chevauchant les horaires demandés.
Deux tâches adjacentes (19h–20h et 20h–21h) sont autorisées.

La création de tâche refait la vérification serveur, même après affichage de la
liste. Une requête manipulée ne peut contourner cette règle.
Toutes les mutations de planning et de disponibilité prennent le même verrou
transactionnel PostgreSQL `teamId:month`. Ce verrou utilise
`pg_advisory_xact_lock` et est compatible avec le pool Neon en mode transaction.
Une erreur annule toute la transaction.

La lecture mensuelle utilise une transaction `RepeatableRead` : publication,
déclarations, absences, tâches et relations des participants proviennent du même
instantané PostgreSQL. Une tâche ajoutée pendant cette lecture ne peut donc pas
être affichée avec l'ancien état « publié ». La lecture suivante voit le brouillon (administrateur).

**Version publiée conservée (AD-6).** Une retouche ou un conflit remet le mois en brouillon pour
l'administrateur seulement : les participants gardent la copie de la dernière publication, jusqu'à la
suivante. Un mois vidé de ses tâches se publie donc aussi, s'il a déjà une version publiée (`canPublish`,
`src/domain/publication.js`) : sinon les tâches retirées resteraient affichées. Pour un participant,
`published` signifie « une version publiée existe » ; pour l'administrateur, « aucune retouche depuis ».

Un brouillon ne rend personne disponible. Confirmer un mois sans aucune absence
signifie « disponible tous les jours de ce mois ».
Modifier une déclaration ne touche pas la publication, sauf si une tâche déjà
attribuée à ce participant devient incompatible (absence ce jour-là ou mois
dévalidé, même définition `taskConflict` que l'écran admin et la publication).
Le planning repasse alors en brouillon, la réponse indique `conflict: true`, et
l'admin doit résoudre la tâche avant de publier à nouveau. Le planning n'est
jamais republié automatiquement. Ainsi, publié implique toujours sans conflit.

Un mois terminé n'est plus modifiable par les participants. « Terminé » signifie
terminé dans tous les fuseaux horaires (référence UTC−12, `oldestOpenMonth`) :
l'heure du serveur ne ferme jamais trop tôt le mois en cours d'un participant.
Cette fonction pure est définie dans `src/domain/calendar.js` et partagée avec
le navigateur pour que le calendrier applique la même règle.

Le nouveau code d'invitation est conservé dans l'état React dès la réussite de
sa création, avant le rechargement du planning. Un échec de ce rechargement
affiche un avertissement sans masquer le code ni présenter la création comme échouée.

## Faire évoluer le schéma avec Prisma

Modifiez `prisma/schema.prisma`, puis sur une base de développement :

```bash
npm run db:dev -- --name description_modification
npm run db:generate
```

Inspectez le SQL généré et conservez les migrations dans le dépôt. En production,
utilisez uniquement `npm run db:migrate` (Prisma migrate deploy).
Ordre de mise en production : appliquez `npm run db:migrate` sur la base de production
**avant** de déployer le code qui utilise la nouvelle colonne. Par exemple, la migration
`20261218000000_mot_de_passe_provisoire` (colonne `users.must_change_password`) doit précéder
le déploiement de la réinitialisation par l'administrateur : sans elle, la connexion échoue.
De même, `20261218120000_abonnements_notifications` (table `push_subscriptions`) doit précéder le
déploiement des notifications : sans elle, l'activation et le rapprochement répondent 500. Et
`20261221000000_envois_notifications` (`schedules.first_published_at`, tables `notification_jobs` et
`notification_deliveries`) doit précéder l'envoi à la publication : sans elle, la publication répond 500.
De même, `20261226000000_version_publiee` (`schedules.published_tasks` et `version_published_at`) doit précéder la version qui conserve le
planning publié : sans elle, la lecture du planning et la déclaration répondent 500.
`npm test` et `npm run test:migrations` appliquent toutes les migrations du dossier, dans l'ordre.
Pour une base existant avant Prisma, suivez `REPRISE_BASE_EXISTANTE.md`.
Ne modifiez pas une migration déjà appliquée.
