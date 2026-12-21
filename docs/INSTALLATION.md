# Installation détaillée

## 1. Créer la base Neon

1. Connectez-vous à votre compte Neon et créez un projet PostgreSQL.
2. Choisissez une région proche du serveur qui hébergera Next.js.
3. Dans « Connect », choisissez votre base et votre rôle PostgreSQL.
4. Activez le pooling : copiez cette URL dans `DATABASE_URL`.
5. Désactivez le pooling : copiez l'URL directe dans `DATABASE_URL_UNPOOLED`.
6. Gardez les paramètres SSL fournis par Neon. Ne désactivez pas TLS.

Copiez `.env.example` vers `.env` et placez-y ces valeurs. `.env` est lu par
Next.js, la CLI Prisma (`prisma.config.ts`) et les scripts, et il est ignoré par Git.
`.env.example`, lui, est commité : il ne doit contenir que des valeurs d'exemple.
Ne mettez jamais ces valeurs dans une variable `NEXT_PUBLIC_*`, un fichier JSX,
un message public ou le dépôt Git.
L'URL peut contenir un mot de passe encodé : utilisez celle copiée depuis Neon.

## 2. Installer et initialiser

Pour une base existante du premier ZIP, suivez d’abord `REPRISE_BASE_EXISTANTE.md`.
`npm ci` génère Prisma Client ; `db:migrate` lance Prisma migrate deploy.

```bash
npm ci
npm run db:migrate
npm run admin:create
npm run dev
```

Le script `admin:create` utilise une saisie masquée du mot de passe. Il affiche
le code d'invitation une seule fois. Vous pouvez en générer un autre dans
« Mon équipe ». Un courriel existant provoque une erreur, sans élévation de rôle.

### Notifications (facultatif)

Sans clés, l'application fonctionne normalement, sans aucune interface de notification. Pour les activer :

1. Lancez `npm run vapid:keys -- mailto:vous@exemple.org` (ou une adresse `https://` de l'exploitant).
   Le script, sans dépendance (`node:crypto`), affiche `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT`, sans rien écrire sur le disque.
2. Copiez-les dans `.env` pour le développement. `VAPID_PRIVATE_KEY` est un secret : jamais dans Git,
   dans le code ni dans une variable `NEXT_PUBLIC_*`. La clé publique, elle, est destinée au navigateur.
3. Relancez le serveur ou refaites le build : la clé publique est inscrite dans le code au build.

Gardez ensuite les mêmes clés : en changer oblige chaque appareil à réactiver les notifications.
Les notifications exigent HTTPS (ou `localhost`). Sur iPhone, elles ne fonctionnent que dans
l'application installée sur l'écran d'accueil. Cette version enregistre les abonnements des appareils ;
l'envoi à la publication arrive avec l'étape suivante.

## 3. Vérifier le parcours

1. Connectez-vous avec l'administrateur.
2. Dans une fenêtre privée, créez Alice avec le code d'équipe.
3. Sélectionnez tous les lundis comme indisponibles et validez le mois.
4. Créez Bob, ne cochez aucune date et validez le mois.
5. Dans le compte admin, ouvrez un lundi : Bob apparaît, Alice est masquée.
6. Ouvrez un mardi : les deux personnes apparaissent.
7. Attribuez une tâche à Bob de 19h à 21h.
8. Un autre créneau chevauchant cet horaire ne doit plus proposer Bob.
9. Publiez le mois : Bob voit sa tâche dans son espace.
10. Avec Bob, cochez un autre jour comme indisponible : le planning reste publié.
11. Avec Bob, cochez le jour de sa tâche : le planning retourne en brouillon, un
    avertissement l'explique à Bob, et l'admin voit la tâche en conflit.

## 4. Mettre en production

Le projet se déploie sur un hébergeur Next.js Node compatible PostgreSQL
(par exemple Vercel, ou un serveur Node derrière un reverse proxy HTTPS).

- Définissez `DATABASE_URL`, `DATABASE_URL_UNPOOLED` et `APP_URL` dans les secrets
  de l'hébergeur. `APP_URL` est l'origine publique exacte, sans slash final.
- Appliquez `npm run db:migrate` avec la connexion de production, une seule fois
  par migration, avant de servir la nouvelle version. C'est le cas de
  `20261218000000_mot_de_passe_provisoire` (réinitialisation par l'administrateur) :
  sans cette colonne, la connexion de la nouvelle version échoue. C'est aussi le cas de
  `20261218120000_abonnements_notifications` (table `push_subscriptions`) : sans elle,
  l'activation des notifications et le rapprochement à l'ouverture de l'espace échouent.
- Notifications : cette version enregistre les abonnements mais n'envoie encore rien. Ne déclarez
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT` (voir « Notifications ») en
  Production qu'au déploiement de l'envoi des notifications à la publication (étape suivante) ;
  d'ici là, sans clé, aucune interface de notification n'apparaît. Ce jour-là, déclarez-les pour
  l'environnement **Production** seulement, puis redéployez : la clé publique est lue au build.
  `CRON_SECRET`, ajouté par la même étape, suivra la même règle.
- Prévisualisations Vercel : ni notifications, ni base de production. Ne déclarez pour Preview aucune
  clé de notification : une prévisualisation n'affiche alors aucune interface de notification et
  n'envoie rien. Donnez à Preview un `DATABASE_URL` et un `DATABASE_URL_UNPOOLED` pointant vers une
  branche Neon (Neon > Branches), jamais vers la base de production.
- Exécutez `npm run build`, puis `npm start` si l'hébergeur ne le fait pas. Le build
  a besoin d'Internet : `next/font` y télécharge les polices, ensuite servies par le site.
- Utilisez HTTPS : les cookies de production sont Secure, et l'en-tête HSTS
  impose HTTPS au domaine **et à ses sous-domaines** pendant 2 ans. Si un
  sous-domaine doit rester en HTTP, retirez `includeSubDomains` dans `next.config.mjs`.
- Hors Vercel, placez Next.js derrière un reverse proxy qui transmet l'IP réelle
  (nginx : `proxy_set_header X-Real-IP $remote_addr;`). Sinon la limite de
  connexion par IP peut être contournée ; la limite par courriel reste active.
- Sur Vercel, gardez le runtime Node.js. Aucun runtime Edge n'est utilisé.
- Ne publiez jamais `.env`, les logs sensibles ou les fichiers de test locaux.

Ne lancez pas un export statique : l'authentification et les API nécessitent Node.
Le build ne doit pas appliquer automatiquement les migrations.

## 5. Maintenance

- `npm run password:reset` réinitialise un compte avec accès opérateur à la base.
- Les migrations ne détruisent pas les tables existantes.
- Configurez sauvegardes et récupération selon votre offre Neon.
- Les sessions expirées et les vieux compteurs de tentatives sont supprimés
  automatiquement à chaque connexion réussie ; aucune tâche planifiée n'est nécessaire.
- Pour empêcher de nouvelles inscriptions, remplacez le code d'invitation et
  ne distribuez pas le nouveau code.

## Dépannage

| Symptôme | Vérification |
|---|---|
| DATABASE_URL manque | Nom du fichier `.env` (pas `.env.example`), puis redémarrage du serveur |
| Connexion PostgreSQL refusée | URL, SSL, projet Neon actif et réseau de l'hébergeur |
| Relation « users » inexistante | Exécuter `npm run db:migrate` sur la même base |
| Origine refusée | APP_URL doit correspondre exactement au protocole, hôte et port |
| Impossible de rester connecté en production | HTTPS obligatoire pour le cookie Secure |
| Aucun participant proposé | Mois validé, pas d'absence et pas de chevauchement |
| Mauvais mot de passe | Participant : réinitialisation par l'administrateur de son équipe dans « Mon équipe » ; administrateur : script `password:reset`, puis nouvelle connexion |
| Inscription refusée | Code valide et courriel non déjà utilisé |
| Aucun réglage « Notifications sur cet appareil » | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` absente au build (normal en prévisualisation) : l'ajouter puis redéployer |
| « Bloquées dans les réglages de votre navigateur » | Permission refusée : la rétablir dans les réglages du site, puis réactiver |
| « Installez l'application… » sur iPhone | Ajouter Planning Serein à l'écran d'accueil et l'ouvrir depuis l'icône |
| « Erreur serveur » à l'activation des notifications | Migration `20261218120000_abonnements_notifications` non appliquée : `npm run db:migrate` |

## Limites de vérification de la livraison

Les tests exécutés couvrent les services via Prisma Client sur PostgreSQL embarqué PGlite ainsi
que le calendrier et les mots de passe. Ils ne simulent pas des connexions
concurrentes à une vraie instance Neon. Testez la connexion de votre projet,
l'hébergement HTTPS et le parcours complet dans votre navigateur après installation.
