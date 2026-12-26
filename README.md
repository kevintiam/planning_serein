# Planning Serein — Next.js + Prisma + Neon

Projet JavaScript/JSX autonome : inscription, connexion, espaces administrateur et
participant, indisponibilités mensuelles et attribution des tâches.
**Prisma ORM gère désormais les accès à la base Neon/PostgreSQL.**

## Première installation sur une base vide

Prérequis : Node.js 22.13+ (Node 24 conseillé), npm et un projet Neon.
Décompressez le ZIP et ouvrez le dossier dans VS Code.

1. Copiez `.env.example` vers `.env` (lu par Next.js, la CLI Prisma et les scripts).
   - Windows : `Copy-Item .env.example .env`
   - macOS/Linux : `cp .env.example .env`
   - `.env` est ignoré par Git ; `.env.example` est commité et ne doit contenir
     **que des valeurs d'exemple**, jamais vos vraies URL.
2. Dans Neon > Connect, renseignez :
   - `DATABASE_URL` : URL poolée, utilisée par Prisma Client dans l'application.
   - `DATABASE_URL_UNPOOLED` : URL directe, utilisée par Prisma Migrate.
   - `APP_URL=http://localhost:3000` pour le développement.
   - Facultatif, notifications : les trois valeurs affichées par `npm run vapid:keys`
     (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Sans elles,
     aucune interface de notification n'apparaît et rien n'est envoyé. Pour la relance des envois,
     `CRON_SECRET` (secret du passage périodique, généré par une commande `node -e`).
     Voir `docs/INSTALLATION.md`.
3. Lancez :

```bash
npm ci
npm run db:migrate
npm run admin:create
npm run dev
```

`npm ci` génère automatiquement Prisma Client grâce au script `postinstall`.
`admin:create` demande votre nom, courriel, mot de passe masqué et nom d'équipe,
puis affiche le code d'invitation pour les participants.
Ouvrez http://localhost:3000. Aucun compte ChatGPT n'est nécessaire.

**Si votre base contient déjà les données du premier ZIP, lisez d'abord
`docs/REPRISE_BASE_EXISTANTE.md`. N'appliquez pas la migration initiale dessus
comme s'il s'agissait d'une base vide.**

## Architecture

| Dossier | Rôle |
|---|---|
| `src/app` | Pages (App Router) et styles ; les pages protégées vérifient la session côté serveur |
| `src/app/api` | Routes serveur Next.js : session, validation, règles métier et requêtes Prisma |
| `src/components` | Composants JSX d'affichage, sans fetch |
| `src/hooks` | État React et appels réseau (`fetch`) vers les routes API |
| `src/lib` | Code serveur partagé : sessions, mots de passe, client Prisma, filtres du planning, validateurs ; `src/lib/push` : abonnements aux notifications |
| `src/domain` | Calculs purs du calendrier, liste des activités, formatage |
| `src/proxy.js` | Refus des mutations venant d'une autre origine (CSRF), avant toutes les routes `/api` |
| `public` | Icônes, et `sw.js` : service worker des notifications (affichage et ouverture, sans cache) |
| `prisma` | schema.prisma et migrations SQL versionnées |
| `scripts` | Initialisation administrateur, mot de passe et contrôles |
| `tests` | Tests unitaires et intégration Prisma/PostgreSQL (PGlite) |
| `docs` | Guides installation, architecture, API, structure et reprise des données |

Flux : **JSX → hook (fetch) → proxy (Origin) → route Next (session, validation, règles) → Prisma → Neon**.
Tous les fichiers sources sont commentés et limités à 300 lignes.
Les fichiers générés (package-lock.json et Prisma Client) sont exclus de cette
limite ; les JSON ne contiennent pas de commentaires non valides.

## Fichiers Prisma à connaître

- `prisma/schema.prisma` : modèles Team, User, Session, PushSubscription, Declaration,
  Absence, Task, Schedule, RateLimit, NotificationJob et NotificationDelivery, avec relations
  et clés composées.
- `prisma.config.ts` : configuration de la CLI et chargement de `.env`.
- `src/lib/prisma.js` : singleton Prisma Client et adaptateur PostgreSQL.
- `prisma/migrations/20261108000000_init/migration.sql` : tables et contraintes.
- `prisma/migrations/20261218000000_mot_de_passe_provisoire/migration.sql` : colonne
  `users.must_change_password` (mot de passe provisoire à remplacer).
- `prisma/migrations/20261218120000_abonnements_notifications/migration.sql` : table
  `push_subscriptions` (abonnement de chaque appareil aux notifications).
- `prisma/migrations/20261221000000_envois_notifications/migration.sql` : colonne
  `schedules.first_published_at` et tables `notification_jobs` et `notification_deliveries`
  (envois des notifications de publication et leurs livraisons).
- `prisma/migrations/20261226000000_version_publiee/migration.sql` : colonne
  `schedules.published_tasks` et sa date (copie du planning publié, vue par les participants pendant les retouches).

Avant de déployer une version qui contient une nouvelle migration, appliquez `npm run db:migrate`
sur la base de production.

Les opérations métier utilisent `findMany`, `findUnique`, `create`, `update`,
`upsert`, `deleteMany` et `$transaction`. Il n'y a plus de requêtes `pg.query`
dans les services ou les scripts opérateur.
Le pilote `pg` reste une dépendance technique de `@prisma/adapter-pg`.
Quelques requêtes SQL brutes paramétrées (`$queryRaw`, `$executeRaw`) restent nécessaires :
le verrou transactionnel PostgreSQL qui protège les affectations concurrentes
(`src/lib/planning.js`), l'incrément atomique du compteur de tentatives
(`src/lib/auth.js`), qui empêche des requêtes simultanées de contourner la limite, et la file
des notifications (`src/lib/push/`) : inscription par `INSERT … ON CONFLICT (cle) DO NOTHING`
et réservation atomique de chaque livraison (`UPDATE … RETURNING`).

## Commandes

| Commande | Utilité |
|---|---|
| `npm ci` | Installer les versions verrouillées et générer Prisma Client |
| `npm run db:generate` | Régénérer le client après modification du schéma |
| `npm run db:validate` | Valider le schéma Prisma hors ligne |
| `npm run db:migrate` | Appliquer les migrations avec prisma migrate deploy |
| `npm run db:dev -- --name nom_modification` | Créer/appliquer une migration en développement |
| `npm run db:studio` | Ouvrir Prisma Studio pour inspecter les données |
| `npm run admin:create` | Créer l'admin et son équipe via Prisma |
| `npm run password:reset` | Réinitialiser un mot de passe et révoquer ses sessions |
| `npm run vapid:keys` | Générer les clés des notifications (affichées, rien n'est écrit) |
| `npm run dev` | Démarrer Next.js en développement |
| `npm run build` | Générer le client et compiler Next.js |
| `npm start` | Serveur de production à servir derrière HTTPS |
| `npm run check` | Vérifier commentaires, taille et séparation des couches |
| `npm test` | Tests du calendrier et des services via Prisma |
| `npm run test:migrations` | Tester les migrations Prisma sur une base jetable |
| `npm run test:http` | Contrôles HTTP après compilation |
| `npm run format` | Formater les sources JavaScript/JSX |

`db:dev` s'utilise sur une base de développement, jamais sur la production.
Il peut nécessiter une base « shadow » ; consultez la documentation Prisma pour
configurer un rôle ou une base de développement adaptés.

## Parcours de l'application

Le participant s'inscrit avec le code d'équipe et un mot de passe d'au moins
12 caractères. Il est redirigé vers son interface et déclare les jours où il
n'est pas disponible, individuellement ou par jour de semaine. Il peut enregistrer
un brouillon puis valider le mois.

L'admin voit les membres et leurs déclarations. En choisissant une date et un
horaire, il voit uniquement les personnes ayant validé le mois, sans absence
ce jour-là et sans tâche qui chevauche le créneau. La vérification est refaite
côté serveur au moment de l'enregistrement.

Un planning publié reste publié quand un participant modifie sa déclaration, sauf
si la modification rend incompatible une tâche qui lui est déjà attribuée (absence
ce jour-là ou mois dévalidé). Le planning repasse alors en brouillon ; l'admin
résout le conflit puis republie. Pendant ce temps, comme pendant toute retouche, les
participants voient toujours la dernière version publiée. Un mois terminé n'est plus modifiable.
L'admin peut aussi télécharger le programme du mois en PDF d'une page (« Exporter (PDF) »),
au format du document Programme-COM : une colonne par date qui a des tâches, une ligne par
activité, les prénoms en majuscules (initiale du nom en gras pour les homonymes).
Les participants voient uniquement leurs tâches publiées. Une date non cochée
n'est pas disponible avant validation du mois.

## Personnalisation et limites

- Styles : `src/app/styles/*.css` (importés par `globals.css`) ; titre : `src/app/layout.jsx`.
- Interface : `src/components/Workspace.jsx`.
- Activités proposées : `src/domain/activities.js` (menu et contrôle serveur).
- Programme PDF : `src/domain/programme.js` (contenu) et `src/domain/pdf.js` (mise en page).
- Règles métier : `src/app/api/*/route.js` et `src/lib/planning.js`.
- Schéma : `prisma/schema.prisma`.

Les URL Neon réelles restent à fournir : aucune base distante n'est créée ni
connectée automatiquement par la livraison. Les tests utilisent Prisma Client
avec un PostgreSQL embarqué local ; votre connexion Neon doit être vérifiée après
configuration. Les anciennes données du site ChatGPT ne sont pas importées.

Les absences couvrent une journée entière ; les tâches ne traversent pas minuit.
Un compte appartient à une équipe. Aucun email automatique ni vérification de
courriel n'est configuré. Un participant qui a oublié son mot de passe est
réinitialisé par l'administrateur de son équipe depuis « Mon équipe » ; le script
opérateur `password:reset` reste l'outil pour un administrateur.
L'inscription passe par un code d'invitation renouvelable.

Notifications : chaque utilisateur active ou désactive les notifications appareil par appareil
(carte à la première ouverture de l'application installée, réglage « Notifications sur cet appareil »
dans le profil). Chaque publication d'un mois prévient les appareils abonnés de l'équipe, sauf ceux de
l'administrateur qui publie (« Le planning de <mois> est publié », ou « a été mis à jour »). Un envoi
qui échoue est relancé chaque heure par cron-job.org (`GET /api/cron/notifications`, `CRON_SECRET`),
pendant 72 heures. Sur Vercel, les clés et `CRON_SECRET` ne sont déclarés que pour Production :
une prévisualisation n'affiche ni n'envoie rien.

## Références

- https://www.prisma.io/docs/orm/v7
- https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7
- https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining
- https://nextjs.org/docs/app
- https://neon.com/docs/connect/connect-from-any-app
