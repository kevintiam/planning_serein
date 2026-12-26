# Vérifications de la version Prisma

- `npm run db:generate` : client Prisma 7.10.1 généré.
- `npm run db:validate` : schéma Prisma valide.
- `npm run check` : 71 fichiers contrôlés, commentés, de 300 lignes maximum.
- `npm test` : 16 tests réussis (sous-tests compris) ; les scénarios d’intégration comportent de nombreuses assertions,
  et `rate-limit.test.mjs` envoie 30 tentatives simultanées pour une limite de 10.
- `npm run test:migrations` : migration initiale appliquée via la CLI Prisma,
  second passage idempotent, comparaison sans différence entre base et schéma.
- `npm run build` : génération du client et compilation Next.js réussies.
- `npm run test:http` : en-têtes de sécurité (CSP, HSTS, aucun script externe),
  polices servies par le site (aucune requête vers Google),
  pages publiques, redirections, protection de session,
  origine des requêtes et validation HTTP vérifiées.

L’intégration utilise le véritable Prisma Client et l’adaptateur PostgreSQL,
connectés à PGlite via un serveur socket local. Dans les tests d'intégration,
les appels ORM ne sont pas simulés.
Les données de test sont fictives et les bases jetables.

Couverture : comptes, sessions, rôle imposé, isolation des équipes, déclarations,
absences, chevauchements, publication (conservée sans conflit, retirée en cas de conflit),
mois terminés refusés, changement d’invitation et limite de tentatives
(y compris sous requêtes simultanées, sur plusieurs connexions PGlite).

- `planning-integration.test.mjs` crée deux équipes et vérifie l'isolation des
  lectures, affectations, suppressions, déclarations, publications et invitations,
  même si le client transmet les identifiants de l'autre équipe. Il vérifie aussi
  deux affectations simultanées qui se chevauchent, l'acceptation d'un créneau
  adjacent, et une publication simultanée à une nouvelle absence.
- `planning-snapshot.test.mjs` force une écriture entre la lecture de publication
  et celle des tâches, avec un double de base qui simule les instantanés PostgreSQL.
  La réponse conserve les seules tâches déjà publiées ; la suivante montre le brouillon à l'administrateur,
  et toujours la version publiée au participant.
- `published-version.test.mjs` vérifie la version publiée conservée : retouche, conflit, mois vidé,
  publication suivante, et reprise des mois déjà publiés par la migration.
- `planning-hooks.test.mjs` remplace les primitives React et le routeur, puis
  exécute les vrais hooks : le code d'invitation reste accessible après un échec
  du rechargement, et le mois précédent reste ouvert jusqu'à 12 h UTC le premier
  jour du mois suivant. Ce test ne remplace pas une vérification dans un navigateur.

PGlite sérialise les transactions, même avec plusieurs connexions socket : les
requêtes simultanées locales ne valident pas l'entrelacement réel de transactions
PostgreSQL indépendantes. Le test d'instantané est une simulation déterministe ;
la concurrence réelle sur Neon n'a pas été testée.

Aucune connexion à votre projet Neon n’a été effectuée : fournissez ses URL dans
.env et vérifiez le parcours complet sur votre environnement.
Les fichiers générés, dont package-lock.json et Prisma Client, sont exclus de la
limite de 300 lignes. node_modules et .next ne sont pas inclus dans le ZIP.
