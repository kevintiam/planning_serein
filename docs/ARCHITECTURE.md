# Architecture et règles à conserver

## Répartition des responsabilités

| Couche | Responsabilité | Interdit |
|---|---|---|
| `components/*.jsx` | Rendu, champs, interactions visuelles | SQL, fetch |
| `hooks/*.js` | État React, chargement, appels `fetch` vers `/api` | SQL, accès base |
| `proxy.js` | Refus des mutations d'une autre origine (CSRF) | Accès base |
| `app/api/*/route.js` | Session, validation des entrées, règles métier, requêtes Prisma | Interface React |
| `lib/*.js` | Sessions, hachage, client Prisma, filtres du planning, validateurs | JSX |
| `lib/push/` | Notifications : abonnements des appareils (puis, plus tard, file et envoi) | Import depuis un composant ou un hook |
| `domain/*.js` | Calculs purs (calendrier, format), liste des activités | Cookies, accès réseau, base |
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
- `schedules` : état de publication de chaque mois d'équipe.
- `rate_limits` : compteurs d'authentification partagés entre instances.
- `push_subscriptions` : un abonnement de navigateur aux notifications par ligne : `endpoint` (clé
  primaire), clés `p256dh` et `auth`, compte (`user_id`, suppression en cascade), date d'activation
  (`created_at`) et dernier envoi réussi (`last_success_at`, vide pour l'instant).
- `_prisma_migrations` : historique interne de Prisma Migrate.

Les clés étrangères `(user_id, team_id)` empêchent l'association d'une absence
à la mauvaise équipe. L'affectation vérifie aussi le rôle participant.
Les requêtes passent par Prisma ; les deux requêtes SQL brutes (verrou du mois,
compteur de tentatives) utilisent des templates paramétrés `$queryRaw`.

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

## Notifications par appareil

Un appareil est reconnu par son abonnement de navigateur, pas par sa session (architecture AD-4) :
- **Créer** : seul le bouton « Activer les notifications » (carte de première ouverture de l'application
  installée, ou réglage « Notifications sur cet appareil » du bloc profil) crée ou rattache une ligne, via
  `POST /api/push/subscription`. La permission est demandée au toucher, avant toute attente (exigence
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
`src/lib/push/` n'est appelé que par les routes API. Cette version n'envoie encore aucune notification.

`public/sw.js`, écrit à la main, est servi avec `Cache-Control: no-cache` et enregistré avec la portée `/`.
Il affiche `{ title, body, tag }` avec l'icône `/icone-notif.png` et garde `url` ; au toucher, il amène une
fenêtre ouverte à cette adresse, ou en ouvre une. Seul un chemin interne (commençant par `/`, pas `//`, et
de même origine une fois résolu) est suivi ; sinon il ouvre `/espace`.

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
être affichée avec l'ancien état « publié ». La lecture suivante voit le brouillon.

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
déploiement des notifications : sans elle, l'activation et le rapprochement répondent 500.
`npm test` et `npm run test:migrations` appliquent toutes les migrations du dossier, dans l'ordre.
Pour une base existant avant Prisma, suivez `REPRISE_BASE_EXISTANTE.md`.
Ne modifiez pas une migration déjà appliquée.
