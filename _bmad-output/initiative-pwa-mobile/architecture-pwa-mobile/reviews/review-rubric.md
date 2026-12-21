---
type: review
lens: rubric
target: _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md
date: '2026-11-23'
---

# Revue par la grille — socle d'architecture « Version mobile PWA »

**Verdict.** Le socle ne peut pas encore servir de base aux six epics. Les couches, le service worker unique, l'outbox transactionnelle, le nommage Prisma et la forme des erreurs reprennent bien le code existant. Il reste toutefois un risque d'exploitation critique : le passage toutes les 5 minutes contre Neon. Cinq points où les epics peuvent diverger sont aussi mal tranchés : l'identification de l'appareil, le déclencheur de l'alerte de conflit, l'heure du rappel, le propriétaire du passage périodique et l'adresse de Mon équipe. Il faut les corriger avant le raffinement de l'epic 1.

Emplacements : « socle » désigne `architecture-pwa-mobile.md` (numéros de ligne de la version du 2026-11-23).

---

## Critique

### C-1 — Le passage toutes les 5 minutes empêche Neon de se mettre en veille et peut suspendre toute l'application

- **Emplacement :** socle, AD-5 « Appelants du passage » (l. 101), Stack « PostgreSQL : Neon (hébergé) » (l. 146), Structural Seed (l. 163).
- **Problème :** chaque passage de `GET /api/cron/notifications` interroge la base pour trouver les livraisons à relancer.
  - Au plan Free, Neon met le calcul en veille après 5 minutes d'inactivité, sans possibilité de désactiver ce délai. Le plan inclut 100 CU-heures par projet et par mois, soit environ 400 h à 0,25 CU.
  - Un appel toutes les 5 minutes garde le calcul allumé en permanence : environ 0,25 × 730 h ≈ 182 CU-h par mois.
  - Le quota serait épuisé vers le 17ᵉ jour du mois. Neon suspend alors le calcul jusqu'à la période suivante (erreur `53000`) : toute l'application tombe, y compris au moment du rappel du 27.
  - Le socle choisit volontairement des offres gratuites (Vercel Hobby, cron-job.org gratuit), mais ne nomme pas le plan Neon. Le README indique d'ailleurs que les URL Neon réelles « restent à fournir ».
- **Correction minimale :**
  - Nommer le plan Neon dans la Stack.
  - Au plan Free, limiter les réveils :
    - un passage par heure en temps normal (≈ 15 CU-h par mois) ;
    - un passage toutes les 5 minutes seulement dans la fenêtre du rappel, du 27 à 9 h au 28 à 9 h ;
    - des relances immédiates, en nombre limité, dans `after()`.
  - Sinon, écrire le passage à un plan payant et son coût.
  - Ajouter la consommation Neon à l'enveloppe opérationnelle.

---

## Haute

### H-1 — AD-4 ne dit pas comment le serveur reconnaît « cet appareil », et le rapprochement transférerait l'abonnement en silence

- **Emplacement :** socle, AD-4 (l. 84-87) ; code : `src/app/api/auth/logout/route.js:21` (seule la session est supprimée, corps vide), `src/hooks/useAuthForm.js` (la connexion n'envoie que le courriel et le mot de passe).
- **Problème :**
  - Le serveur ne connaît un appareil que par l'`endpoint`, que seul le navigateur détient. AD-4 exige pourtant deux suppressions sans dire comment les faire :
    - celle de la ligne de l'ancien compte quand un autre compte se connecte ;
    - celle de la ligne de ce compte et de cet appareil à la déconnexion.
  - La règle « à chaque ouverture, le client rapproche… par la même route d'abonnement » conduit naturellement à un upsert sur `endpoint`. Cet upsert réattribuerait l'abonnement au nouveau compte sans son consentement, ce qui contredit R17 et la recherche (« ne jamais transférer en silence un `endpoint` »).
  - La connexion et la déconnexion appartiennent à l'epic 1, l'abonnement à l'epic 2 : chacun peut construire son propre mécanisme.
- **Correction minimale :** écrire dans AD-4 les règles suivantes.
  - L'appareil est identifié par son `endpoint`.
  - La connexion reçoit l'`endpoint` courant, s'il existe. Elle supprime les lignes de cet `endpoint` qui appartiennent à un autre compte, et le client appelle `unsubscribe()`.
  - La déconnexion transmet l'`endpoint`, dans le corps de `/api/auth/logout` ou par un `DELETE /api/push` envoyé juste avant.
  - La route d'abonnement ne transfère jamais un `endpoint` détenu par un autre compte : elle le refuse ou l'ignore.
  - Le rapprochement à l'ouverture ne réactive que pour le même compte.
  - Nommer l'epic qui modifie la connexion et la déconnexion (l'epic 2, sur les routes de l'epic 1).

### H-2 — Le déclencheur de l'alerte de conflit n'est pas défini, et le drapeau existant alerterait à chaque enregistrement

- **Emplacement :** socle, AD-5 « File » (l. 94), AD-6 (l. 113) ; code : `src/app/api/declarations/route.js:96-98`.
- **Problème :**
  - AD-5 parle de « la déclaration en conflit ». Le seul signal existant est `broken = tasks.some(taskConflict)`, calculé après l'écriture. Il vaut `true` dans trois cas :
    - le mois n'a jamais été publié ;
    - le conflit existait déjà ;
    - le participant réenregistre son brouillon sans rien changer.
  - Brancher l'alerte sur ce drapeau enverrait une alerte à chaque enregistrement, ce qui contredit R14 (« crée un conflit avec le planning publié ») et UJ-3 (« nouvelle indisponibilité sur une tâche publiée »).
  - L'epic 5 change aussi le sens de « publié » : le brouillon de travail et la copie publiée coexistent. Rien ne garantit que les epics 3 et 5 retiennent la même définition.
- **Correction minimale :** définir le déclencheur dans AD-5. Par exemple : une tâche du planning publié qui n'était pas en conflit avant l'écriture le devient après, comparaison faite dans la même transaction sous `lockMonth`.
  - En V1, « publié » signifie `published_at` non nul avant l'écriture.
  - À partir de l'epic 5, il désigne la copie publiée.
  - Un mois jamais publié ou un conflit déjà signalé n'envoie pas d'alerte.

### H-3 — L'heure du rappel ne respecte pas C8 par construction, et le secours Vercel n'est pas calé

- **Emplacement :** socle, AD-5 (l. 97-101), Deferred (l. 219).
- **Problème :**
  - Avec un passage toutes les 5 minutes à un moment quelconque, le rappel est créé entre 9 h 00 et 9 h 05. S'y ajoutent l'envoi et la latence des services push : le délai nominal de moins de 5 minutes (C8) n'est donc pas garanti.
  - Les tâches planifiées Vercel du plan Hobby ont trois limites :
    - au plus une exécution par jour ;
    - une précision de ± 59 minutes ;
    - une expression en UTC, sans fuseau horaire.
  - Une expression `0 13 27 * *` tomberait avant 9 h en heure normale de l'Est : le passage ne ferait rien et le secours serait inutile l'hiver.
  - Le socle ne fixe ni l'expression ni le produit. Les Cron Jobs sont désormais « legacy », remplacés par Vercel Schedules, encore en bêta. La formule « quotidienne, le 27 » se contredit.
- **Correction minimale :**
  - Ajouter un appel exact : une tâche cron-job.org dédiée, le 27 à 9 h 00 dans le fuseau America/Toronto (cron-job.org règle le fuseau par tâche, à confirmer à la configuration). Le passage périodique ne sert plus qu'au rattrapage.
  - Écrire l'expression de secours, par exemple `0 14 27 * *` dans `vercel.json` (Cron Jobs). Elle tombe toujours après 9 h à Toronto (entre 9 h et 10 h 59) et dans la fenêtre de 24 h.

### H-4 — Le passage périodique et ses appelants n'ont pas de propriétaire, alors que l'epic 2 en a besoin

- **Emplacement :** socle, AD-5 (« Binds : epics 2, 3, 5 », l. 91 et 97-101), Deferred « Fréquence minimale de cron-job.org… dans l'epic 3 » (l. 219) ; tickets.toml, epic 2 (« un envoi en échec est relancé ») ; initiative, Touch point (« déclenchement planifié du 27… owner: epic-rappel-et-conflit »).
- **Problème :**
  - Pour livrer C10, l'epic 2 doit relancer les publications en échec, donc disposer d'un appelant périodique.
  - Le socle place la mise en place de cron-job.org dans l'epic 3, construit après l'epic 2.
  - L'epic 2 inventera donc sa propre relance (Vercel quotidien, boucle dans `after()`…), puis l'epic 3 en ajoutera une seconde. C'est exactement la divergence qu'AD-5 prétend empêcher.
- **Correction minimale :** attribuer à l'epic 2 la route `GET /api/cron/notifications`, sa garde `CRON_SECRET` et l'appelant cron-job.org de relance. L'epic 3 n'y ajoute que la création et l'abandon du rappel, ainsi que l'appel exact et le secours Vercel de H-3.

### H-5 — `/admin/equipe` sans mois contredit l'écran existant, qui dépend du mois

- **Emplacement :** socle, AD-2 (l. 63-64) ; code : `src/components/TeamTable.jsx:4` (« Tableau de l'équipe pour le mois affiché »), `src/components/Workspace.jsx` (la `MonthBar` reste affichée sur l'onglet `equipe`).
- **Problème :**
  - Mon équipe affiche les déclarations, les absences et la charge du mois choisi. Pourtant AD-2 lui donne une adresse sans mois, alors que la règle s'intitule « une adresse par section et par mois » et que « changer de mois change l'adresse ».
  - Sur cet onglet, la règle est inapplicable :
    - soit le changement de mois ne se reflète pas dans l'adresse ;
    - soit le mois disparaît, ce qui change le comportement.
  - Les epics 1 (adresses), 4 (barre du bas) et 6 (Mon équipe sur téléphone) trancheront chacun de leur côté.
- **Correction minimale :** adopter `/admin/equipe/AAAA-MM`. Sinon, décider explicitement que Mon équipe suit le mois courant, retirer la barre de mois de cet onglet et faire valider ce changement par le porteur du projet.

---

## Moyenne

### M-1 — R13 (« publication » ou « mise à jour ») n'est pas réalisable avec le schéma actuel

- **Emplacement :** socle, AD-5, AD-6, Capability Map R13 (l. 205) ; code : `src/lib/planning.js:77-81` (`markDraft` remet `published_at` à `null`).
- **Problème :**
  - Après une remise en brouillon, rien en base ne dit qu'un mois a déjà été publié. La republication ne se distingue donc pas de la première publication.
  - Le socle ne dit pas où vit ce fait : une colonne de `schedules`, l'historique de `notification_jobs` (que la durée de conservation, différée, pourrait purger) ou la copie de l'epic 5.
  - Il ne prévoit pas non plus le remplissage initial des mois déjà publiés (C12).
- **Correction minimale :** décider dans AD-6 d'une colonne de `schedules`, par exemple `first_published_at`, posée par `POST /api/publish` et remplie à la migration de l'epic 2. Le type `publication` porte alors une variante « mise à jour ».

### M-2 — Destinataires, moment de leur choix et portée d'équipe ne sont pas fixés

- **Emplacement :** socle, AD-5 « File »/« Livraisons » (l. 94-96), Conventions « Autorisation » (l. 134), AD-7 (l. 121-124), Deferred « Forme exacte des tables » (l. 214).
- **Problème :**
  - Le module partagé `src/lib/push/` doit servir trois règles de destinataires :
    - tous les abonnés de l'équipe sauf l'auteur pour la publication ;
    - les participants abonnés seulement pour le rappel ;
    - l'administrateur pour le conflit.
  - Le socle ne dit pas si les livraisons sont créées dans la transaction ou au moment de l'envoi. Cela décide ce que reçoit un appareil qui s'abonne ou se déconnecte entre-temps (R17).
  - Il ne ratifie pas la règle existante de portée d'équipe : `team_id` dans chaque requête et clé composite `(user_id, team_id)`. Il ne dit pas non plus que la réinitialisation d'AD-7 vise seulement un participant de la même équipe.
  - L'epic 2 conçoit la table avant que l'epic 3 n'en connaisse les besoins.
- **Correction minimale :** écrire dans AD-5 les règles suivantes.
  - Chaque job porte `team_id`, son type et l'auteur éventuel.
  - Les livraisons sont créées au moment de l'envoi, d'après une règle de destinataires par type, toujours limitée à l'équipe.
  - La réinitialisation et les routes push filtrent par `team_id`.

### M-3 — La politique d'échec est incomplète

- **Emplacement :** socle, AD-4 (l. 86), AD-5 (l. 95-100).
- **Problème :**
  - `after()` n'est pas durable : la recherche le rappelle, et la durée est plafonnée à 300 s sur Hobby. Une livraison restée « en attente » parce que la fonction s'est arrêtée n'est pas « en échec ». Le passage tel qu'il est écrit ne la reprend jamais.
  - Rien n'est dit sur plusieurs points :
    - les autres réponses du service push : 400, 403 (clés VAPID différentes), 413, 429 ;
    - la borne de relance des publications et des conflits, qui pourraient être relancés indéfiniment ;
    - le `TTL` et l'`urgency` de web-push. Le défaut de quatre semaines laisserait un rappel arriver bien après la fenêtre de 24 h.
  - L'epic 2 fixe les statuts avant que l'epic 3 n'ait besoin d'un état « abandonné ».
- **Correction minimale :**
  - Le passage relance toute livraison non réussie, en attente depuis plus de N minutes ou en échec.
  - Une réponse 404 ou 410 supprime l'abonnement ; les autres réponses 4xx sont des échecs définitifs ; 429 et 5xx sont relancés.
  - Le statut `abandonne` est prévu dès l'epic 2.
  - Le `TTL` du rappel est de 24 h au plus, les autres types restent bornés.

### M-4 — Le rappel « une seule fois par mois » n'a pas de mécanisme d'unicité

- **Emplacement :** socle, AD-5 (l. 99-101).
- **Problème :**
  - Deux appelants peuvent passer en même temps (Vercel peut aussi appeler deux fois un même passage). Une vérification suivie d'une insertion laisse passer un doublon.
  - L'expression « une fois par mois » ne précise pas que c'est par équipe, alors que le diagramme rattache le job à une équipe.
  - Une clé unique `(team_id, type, mois)` interdirait la republication. Le mécanisme ne peut donc pas être laissé implicite à l'epic 2.
- **Correction minimale :** prévoir un index unique partiel sur `(team_id, month)` quand `type = 'rappel'`, avec `INSERT … ON CONFLICT DO NOTHING`, sur le modèle du compteur `rate_limits` existant.

### M-5 — Le retour après reconnexion ne couvre que les gardes de page, pas les 401 des hooks

- **Emplacement :** socle, AD-2 (l. 65) ; code : `src/hooks/usePlanning.js:48` (`router.replace('/connexion')` sans `retour`), `src/lib/auth.js:109-112` (`pageUser(role)` ne connaît pas le chemin demandé).
- **Problème :**
  - Une session qui expire pendant que l'application est ouverte ou en arrière-plan produit un 401 dans un hook. C'est le cas typique de la mise à jour au retour (R16, epic 4). L'utilisateur perd alors l'écran visé (R4).
  - Par ailleurs, une page serveur App Router n'a pas accès à son propre chemin : « `pageUser` transmet ce `retour` » suppose de changer sa signature, que le socle ne fixe pas.
- **Correction minimale :**
  - Fixer `pageUser(role, retour)`, où `retour` est construit par la page attrape-tout à partir de ses paramètres.
  - Fixer aussi que tout 401 côté client mène à `/connexion?retour=<adresse courante>`, au moyen d'un seul assistant partagé dans `src/domain`. Ce même assistant valide le `retour`.

### M-6 — AD-6 formule C2 de façon contraire à R14, et la publication n'est pas idempotente

- **Emplacement :** socle, AD-6 (l. 109-115) ; code : `src/app/api/publish/route.js:44-48` (un mois déjà publié est republié sans contrôle).
- **Problème :**
  - « Une remise en brouillon n'envoie jamais de notification » interdit, à la lettre, l'alerte de conflit, qui accompagne justement une remise en brouillon (R14).
  - Par ailleurs, un second `POST /api/publish` sur un mois déjà publié réécrit `published_at` et inscrirait un second envoi `publication`. Cela arrive après une réponse perdue et le bouton « Réessayer » de R16, surtout sur téléphone (epics 4 et 6). Le résultat contredit C2, qui ne tolère que les doublons de relance.
- **Correction minimale :**
  - Écrire « … n'envoie jamais de notification de publication ».
  - Ajouter qu'une publication d'un mois déjà publié ne fait rien, sans job.

### M-7 — Le report de la mise en page téléphone laisse les epics 1 et 2 construire des écrans sans règle commune

- **Emplacement :** socle, Deferred « Mise en page téléphone… aucun autre epic ne la construit » (l. 212).
- **Problème :**
  - L'epic 1 pose le viewport dans ses premières stories, et les epics 1 et 2 construisent des écrans téléphone : aide d'installation, réinitialisation, explication et réglage des notifications. Tous sont soumis à C6 et C7 dès la V1.
  - Sans viewport commun (`viewportFit: 'cover'`, marges `env(safe-area-inset-*)`), la barre du bas de l'epic 4 ne tombera pas juste sur iPhone.
  - Sans jeton commun de cible tactile de 44 px, l'epic 4 devra reprendre les écrans déjà livrés.
- **Correction minimale :** décider dans le socle de deux éléments partagés :
  - l'`export const viewport` du layout racine ;
  - deux jetons dans `tokens.css` (cible tactile minimale et point de rupture téléphone), imposés à tout nouvel écran.

### M-8 — L'observabilité repose sur des journaux conservés une heure

- **Emplacement :** socle, Conventions « Journalisation » (l. 136), Deferred « statuts de livraison, durée de conservation » (l. 214).
- **Problème :**
  - Sur Vercel Hobby, les journaux d'exécution ne sont conservés qu'une heure. Un rappel du 27 manqué ne pourra pas être diagnostiqué après coup.
  - La recette doit pourtant constater le délai de C8 et le rattrapage puis l'abandon de C10.
  - Personne n'est désigné pour suivre les échecs de cron-job.org.
- **Correction minimale :**
  - Les livraisons conservent leur statut, le nombre de tentatives, le dernier code HTTP et les horodatages de création, d'envoi et d'abandon. La forme exacte reste à l'epic 2, mais ces champs sont obligatoires.
  - Activer l'alerte d'échec de cron-job.org vers le porteur du projet. Ce n'est pas une alerte à l'administrateur de l'application : C10 est respectée.

### M-9 — Secrets et environnements : la question ouverte est juste, mais incomplète

- **Emplacement :** socle, Conventions « Secrets » (l. 135), Deferred « Environnements de prévisualisation » (l. 218).
- **Problème :** rien n'est dit sur les points suivants.
  - Des clés VAPID distinctes selon l'environnement.
  - La rotation des clés VAPID, qui invalide tous les abonnements.
  - L'interdiction d'envoyer hors production, par exemple avec `VERCEL_ENV`, si une prévisualisation partage la base.
  - Le refus du passage quand `CRON_SECRET` est absent.
  - La présence du secret chez un tiers (cron-job.org).
  - Le développement local (clés de développement, envoi sur `localhost`).
  - Par ailleurs, la question ouverte figure sous Deferred, sans propriétaire nommé.
- **Correction minimale :**
  - Les clés VAPID sont générées une fois par environnement et ne sont jamais changées sans réabonnement prévu.
  - L'envoi n'a lieu qu'en production.
  - Le passage refuse toute requête si `CRON_SECRET` est absent.
  - Déplacer la question des prévisualisations dans une rubrique « Questions ouvertes », avec un propriétaire (epic 2) et une échéance.

### M-10 — `web-push` 4.0.0 est retenu sans l'essai que la recherche demande

- **Emplacement :** socle, Stack (l. 147), AD-3 (l. 74) ; recherche PWA, « Questions ouvertes » (compatibilité de bout en bout de `web-push` 4.0.0 avec Next.js 16.4.5 sur Vercel : « un prototype technique »).
- **Problème :**
  - La version 4.0.0 est bien la dernière (`npm view` : `latest = 4.0.0`, publiée le 2026-11-06). Elle a seulement 17 jours et passe aux modules ES ; le README et le guide Next.js montrent encore `require`.
  - Le socle l'adopte sans essai ni solution de repli.
- **Correction minimale :**
  - Exiger comme première story de l'epic 2 un essai réel d'import ES et d'envoi depuis une route Node sur Vercel.
  - Nommer le repli : la 3.6.7 en CommonJS, ou `@block65/webcrypto-web-push` cité par la recherche.

---

## Basse

### B-1 — Versions à préciser

- **Emplacement :** socle, Stack (l. 141-149).
- **Problème :**
  - Next.js 16.4.6 est publié depuis le 2026-11-09, alors que 16.4.5 reste épinglé.
  - L'étiquette `latest` du paquet `prisma` pointe sur `8.0.0-rc.35`, publié le 2026-11-23 : un `npm i prisma` sans version installerait une version candidate.
  - Les « tâches planifiées Vercel » ne précisent pas s'il s'agit des Cron Jobs (legacy) ou de Schedules (bêta).
- **Correction minimale :**
  - Écrire « 16.4.5 conservée, ou 16.4.6 » avec la raison.
  - Écrire « Prisma 7.10.1 épinglé, jamais `@latest` ».
  - Nommer le produit Vercel retenu.

### B-2 — Le point « fréquence de cron-job.org » peut être tranché dès maintenant

- **Emplacement :** socle, Deferred (l. 219).
- **Problème :**
  - Le plan gratuit permet une exécution par minute au plus, avec un délai de 30 s et une lecture de 64 Ko de réponse au plus. Le report n'est donc pas nécessaire.
  - En revanche, le délai de 30 s n'est pas reporté sur le passage.
- **Correction minimale :**
  - Remplacer la ligne différée par ces limites.
  - Exiger que le passage réponde en moins de 30 s, en traitant par lots.

### B-3 — Manifeste : emplacement et portée non fixés

- **Emplacement :** socle, Structural Seed (`public/ … manifest et icônes`, l. 185), Deferred (l. 213).
- **Problème :**
  - La recherche et la convention Next.js placent le manifeste dans `app/manifest.js`.
  - `scope`, `start_url` et `id` ne sont pas fixés. Or l'ouverture d'une notification dans l'application installée sur Android suppose que les adresses d'AD-2 et `/connexion` soient dans la portée.
- **Correction minimale :**
  - Écrire `src/app/manifest.js`, avec `scope: '/'`, un `id` stable et `start_url: '/espace'`.
  - Garder les icônes dans `public/`.

### B-4 — Le « mois courant » n'a pas de fuseau horaire

- **Emplacement :** socle, AD-2 (l. 64), Conventions « Dates et heures » (l. 132) ; code : `src/domain/calendar.js` (`currentMonth()` en heure locale).
- **Problème :** le dernier soir du mois, une page serveur en UTC et le navigateur en heure de Toronto ne calculent pas le même mois par défaut.
- **Correction minimale :** fixer le mois courant en America/Toronto, avec une seule fonction pure dans `src/domain`.

### B-5 — AD-7 : l'obligation de changer le mot de passe n'a pas de point d'application

- **Emplacement :** socle, AD-7 (l. 123).
- **Problème :**
  - Le socle ne dit pas si `requireUser` et `pageUser` bloquent un compte au mot de passe provisoire, ou si seul l'écran de connexion le fait.
  - Il ne dit pas non plus comment `retour` survit à l'écran de changement.
  - Le mot de passe provisoire doit aussi respecter `isValidPassword` (12 caractères au moins).
- **Correction minimale :** préciser qu'une colonne sur `users` déclenche une redirection serveur vers l'écran de changement, en conservant `retour`.

### B-6 — Couverture des contraintes

- **Emplacement :** socle, frontmatter `binds` (l. 11).
- **Problème :**
  - C3 figure dans `binds` sans qu'aucune AD ne s'y rattache.
  - C6, C7, C9, C13, C14 et C15 n'y figurent pas. Deux d'entre elles touchent pourtant l'architecture :
    - C14 : aucune fonction de mesure, la table des livraisons n'en est pas une ;
    - C15 : la durée de conservation des `endpoint`.
- **Correction minimale :**
  - Rattacher C3 à AD-3 (pas de `fetch` ni de cache, le navigateur reste inchangé).
  - Ajouter C14 et C15 aux conventions, chacune en une ligne.

### B-7 — Conventions existantes non reprises

- **Emplacement :** socle, Consistency Conventions (l. 126-137) et AD-1.
- **Problème :** le socle omet plusieurs règles en vigueur.
  - `npm run check` : 300 lignes au plus, un commentaire par fichier, aucun `fetch` dans les fichiers JSX.
  - Le nommage des index Prisma (`map: "…_idx"`).
  - `Cache-Control: no-store` sur les GET d'API.
  - `export const runtime = 'nodejs'` sur chaque route.
  - Par ailleurs, AD-1 pourrait être vérifiée automatiquement.
- **Correction minimale :**
  - Citer ces règles dans les conventions.
  - Étendre `scripts/check-structure.mjs` pour refuser tout import de `@/lib/push` depuis `src/components` et `src/hooks`.

### B-8 — Détails du service worker

- **Emplacement :** socle, AD-3 (l. 73-75).
- **Problème :**
  - « Focaliser ou ouvrir » laisse une fenêtre déjà ouverte sur le mauvais écran.
  - Le socle ne dit pas que `sw.js` ignore le type du contenu. Sans cette précision, l'epic 3 pourrait le modifier.
  - La mise à jour du service worker (`skipWaiting`, `clients.claim`) n'est pas décrite.
  - Le risque du bogue WebKit 268797 sur le clic, relevé par la recherche, n'est pas reporté.
- **Correction minimale :**
  - Écrire « focalise une fenêtre existante et la navigue vers `url`, sinon en ouvre une ».
  - Préciser que `sw.js` ne dépend pas de `type`.
  - Ajouter une ligne sur la mise à jour du service worker.
  - Renvoyer le bogue 268797 à la recette C9.

### B-9 — L'ordre des migrations en production n'est pas fixé

- **Emplacement :** socle, enveloppe opérationnelle (absente) ; code : `package.json` (`build` n'exécute pas `prisma migrate deploy`), `docs/ARCHITECTURE.md` (« En production, utilisez uniquement `npm run db:migrate` »).
- **Problème :**
  - Chaque epic ajoute des tables, et l'epic 5 ajoute un remplissage de données (C12).
  - Le socle ne dit pas que la migration est appliquée à la main avant le déploiement du code qui en dépend.
- **Correction minimale :** ratifier la règle existante et l'ordre « migration, puis déploiement » dans une ligne « Déploiement ».

### B-10 — L'admissibilité au plan Vercel Hobby n'est pas vérifiée

- **Emplacement :** socle, Stack « Hébergement : Vercel, plan Hobby » (l. 148).
- **Problème :**
  - Le PRD (C11) ne fixe que Vercel, pas le plan.
  - Le plan Hobby est réservé à un usage personnel non commercial et impose les limites relevées en H-3 et M-8.
- **Correction minimale :** confirmer avec le porteur du projet que l'usage de l'équipe est admis sur Hobby, ou noter la bascule vers Pro et ses effets : tâches planifiées à la minute, journaux conservés un jour.

---

## Vérifications faites

- **Code lu :**
  - `prisma/schema.prisma` : nommage conforme au socle ;
  - `src/lib/auth.js`, `src/lib/planning.js`, `src/proxy.js` : GET laissé passer, conforme à AD-5 ;
  - `next.config.mjs` : `default-src 'self'` couvre déjà les directives d'AD-3 ;
  - les routes `publish`, `declarations`, `planning`, `tasks`, `auth/*` : forme `{ error }` et `console.error(… error.code || error.name)`, conformes ;
  - les hooks `usePlanning`, `useAuthForm`, `useWorkspace` et les composants `Workspace` et `TeamTable` : identifiants d'onglets `disponibilites`, `planning` et `equipe`, conformes à AD-2 ;
  - `docs/ARCHITECTURE.md` : la révocation des sessions lors d'une réinitialisation est conforme à AD-7.
- **Versions :** `npm view` du 2026-11-23 :
  - web-push `latest` 4.0.0, publié le 2026-11-06 ;
  - next `latest` 16.4.6 ; 16.4.5 est installé ;
  - prisma `latest` 8.0.0-rc.35 et `prev` 7.10.1 ; 7.10.1 est installé ;
  - react 19.3.1.
- **Fournisseurs :**
  - Vercel Cron Jobs (« legacy ») : Hobby, une exécution par jour, ± 59 min — https://vercel.com/docs/cron-jobs/usage-and-pricing ;
  - Vercel Schedules (bêta) : Hobby, toutes les 15 min au plus, 5 000 exécutions par période — https://vercel.com/docs/schedules/limits ;
  - Vercel Functions : Hobby, 300 s au plus — https://vercel.com/docs/functions/limitations ;
  - journaux Vercel : Hobby, 1 h — https://vercel.com/docs/logs/runtime ;
  - Neon Free : 100 CU-h par projet, veille après 5 min non désactivable, suspension au dépassement — https://neon.com/docs/introduction/plans ;
  - cron-job.org : une exécution par minute au plus, délai de 30 s — https://cron-job.org/faq/.
