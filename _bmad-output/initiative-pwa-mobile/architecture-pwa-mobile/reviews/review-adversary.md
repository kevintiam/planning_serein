---
type: review
lens: adversary
target: _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md
units: epics 1 à 6 (_bmad-output/initiative-pwa-mobile/tickets/tickets.toml)
date: '2026-11-23'
---

# Revue adverse du socle — Version mobile PWA

Méthode : pour chaque paire d'epics qui partagent une donnée, une route ou un chemin d'écriture, j'ai cherché deux constructions qui respectent chacune la lettre de tous les AD, puis le conflit qu'elles produisent une fois assemblées. Code lu en appui : `prisma/schema.prisma`, `src/lib/auth.js`, `src/lib/planning.js`, `src/proxy.js`, `src/app/api/{publish,declarations,planning,tasks,auth/*}`, `src/hooks/{usePlanning,useDeclaration,useWorkspace,useAuthForm}.js`, `src/components/{Workspace,Sidebar,MonthBar,TeamTable}.jsx`, `scripts/reset-password.mjs`.

## Verdict

Le socle ne garde pas encore les six epics compatibles : AD-4, AD-5 et AD-6 nomment les tables et les routes mais laissent ouverts le contrat d'un envoi (unicité, destinataires, échéance, moment où naissent les livraisons), l'identification de l'appareil et le déclencheur de l'alerte de conflit, si bien que des epics conformes à la lettre peuvent envoyer le rappel en rafale, montrer une alerte de conflit aux participants ou effacer les abonnements. Il y a 18 paires à fermer, dont six graves (P1 à P6) à régler avant le raffinement des epics 1 et 2.

## Paires incompatibles, de la plus grave à la moins grave

### P1 — Epics 2 × 3 : le rappel est recréé après la purge (critique)

- **Epic 2, conforme.** L'epic 2 fixe seul la forme de `notification_jobs` et la durée de conservation (Deferred). Il ne pose aucune clé d'unicité. Dans le style de `purgeExpired()` (« les tables restent petites »), il supprime à chaque passage les envois entièrement livrés.
- **Epic 3, conforme.** « Une seule fois par mois » (AD-5) devient : `SELECT` d'un rappel pour `(team_id, mois suivant)`, puis `INSERT` s'il n'existe pas, « dès que l'heure America/Toronto dépasse le 27 à 9 h ». AD-5 ne fixe pas de fin à la fenêtre de création.
- **Conflit.**
  - À 9 h 05, le rappel est livré puis purgé. À 9 h 10, le passage n'en trouve plus et en crée un nouveau : tous les participants abonnés reçoivent un rappel toutes les 5 minutes. Comme la création n'a pas de fin, cela continue après le 28.
  - Même sans purge, cron-job.org et la tâche Vercel peuvent appeler le passage dans la même seconde, le 27. Les deux font un `SELECT` vide, puis chacun fait son `INSERT` : il y a deux rappels, donc deux livraisons par abonnement, puisque « déjà servi » se juge envoi par envoi.
  - « Deux appels rapprochés ne doublent rien » décrit un résultat, pas un mécanisme.
- **Correction : resserrer AD-5 (nouvelle clause « Unicité et conservation »).**
  > Chaque ligne de `notification_jobs` porte une clé `cle`, sous contrainte unique en base. Pour un rappel, `cle` = `rappel:<team_id>:<mois concerné>`. Le passage crée un rappel par `INSERT … ON CONFLICT (cle) DO NOTHING`, seulement entre le 27 à 9 h et le 28 à 9 h, heure `America/Toronto`. Hors de cette fenêtre, il n'en crée aucun. Aucune purge ne supprime un envoi avant son échéance (P3).

### P2 — Epics 2 × 3 : qui choisit les destinataires, et quand naissent les livraisons (haute)

- **Epic 2, conforme.**
  - `inscrireEnvoi(tx, { type, team_id, mois, auteur_id })` s'exécute dans la transaction de publication.
  - Dans `after()`, `envoyer(jobId)` calcule les destinataires (« abonnements de l'équipe sauf l'auteur », R13), crée les livraisons puis envoie.
  - Le texte est rédigé dans `envoyer`, par un `switch (type)`.
- **Epic 3, conforme.**
  - Dans la transaction de `PUT /api/declarations`, l'epic 3 inscrit `{ type: 'conflit', team_id, mois, auteur_id: <participant> }` : AD-5 dit seulement « inscrivent leur envoi ».
  - Le passage périodique crée `{ type: 'rappel', team_id, mois }`.
- **Conflit.**
  - Avec le code d'envoi de l'epic 2, l'alerte « Alex, absent le 12 » part à tous les participants abonnés, car seul l'auteur est exclu. Le rappel part aussi à l'administrateur. R12, R14 et C5 sont violés.
  - Pour l'éviter, l'epic 3 doit réécrire la règle des destinataires et le `switch` des textes de l'epic 2 : la même logique a alors deux propriétaires.
  - Si `after()` s'arrête entre le commit et la création des livraisons, l'envoi n'a aucune livraison « en échec ». Le passage, qui « relance les livraisons en échec », ne le voit jamais, et la notification est perdue (C10).
- **Correction : nouvel AD-8, « Contrat d'un envoi ».**
  > Une ligne de `notification_jobs` est complète dès sa création. Elle porte :
  > - `type`, `team_id`, `mois` et `cle` ;
  > - `audience` : `equipe_sauf_auteur` pour `publication`, `participants` pour `rappel`, `administrateurs` pour `conflit` ;
  > - `auteur_id`, facultatif ;
  > - `contenu`, le JSON `{ type, title, body, url }` d'AD-3, rédigé par l'epic qui crée l'envoi ;
  > - `expire_at`.
  >
  > Dans la même transaction, `src/lib/push/` crée une livraison `en_attente` par abonnement de l'audience, en revérifiant le rôle et l'équipe de chaque abonné. Le code d'envoi n'a aucune règle propre à un type : il lit `contenu` et les livraisons. Chaque tentative réserve d'abord sa livraison par une mise à jour atomique (`UPDATE … SET tentee_a = now() … RETURNING`). Le passage reprend toute livraison ni réussie ni abandonnée dont la dernière tentative date de plus de 5 minutes.

  Coût accepté : un abonnement activé après la création d'un envoi ne reçoit pas cet envoi.

### P3 — Epics 2 × 3 : relances sans échéance, contre l'abandon du rappel (haute)

- **Epic 2, conforme.** Le passage relance les `notification_deliveries` en `echec` sans regarder l'envoi, puisque C10 ne borne pas la publication. Il relance toute erreur.
- **Epic 3, conforme.** « Il abandonne un rappel 24 h après cette heure » : l'epic 3 passe l'envoi `rappel` au statut `abandonne`.
- **Conflit.**
  - La boucle de l'epic 2 ne lit pas le statut de l'envoi : les livraisons en échec du rappel repartent le 29 ou le 3, ce qui viole C10 et D5.
  - Une réponse définitive (400, 403 sur une clé VAPID changée, 413) est relancée toutes les 5 minutes, sans fin.
- **Correction : resserrer AD-5 (clause « Échéance et relance »).**
  > Chaque envoi reçoit une échéance `expire_at` à sa création :
  > - rappel : le 28 à 9 h, heure `America/Toronto` ;
  > - publication et conflit : une durée finie, fixée par l'epic 2 et à confirmer avec le porteur du projet, puisque C10 ne borne que le rappel.
  >
  > La reprise ne tente aucune livraison d'un envoi échu : elle la marque `abandonnee`. Seules les réponses 429, 5xx et les erreurs réseau sont relancées. Une réponse 404 ou 410 supprime l'abonnement (AD-4). Toute autre réponse abandonne la livraison. Dès l'epic 2, les statuts de livraison sont `en_attente`, `reussie`, `echec` et `abandonnee`.

### P4 — Epics 3 × 5 : le déclencheur de l'alerte de conflit, une fois la copie publiée en place (haute)

- **Epic 3, conforme (version 1).**
  - L'epic 3 reprend `broken`, déjà calculé dans `PUT /api/declarations` : la règle de détection reste inchangée (C12).
  - Il inscrit l'alerte quand `broken` est vrai et que le mois était publié au début de la transaction.
  - Comme `markDraft` efface `published_at`, un nouvel enregistrement du même participant ne relance pas l'alerte.
  - Une autre lecture conforme alerte à chaque `broken`, même sur un brouillon que personne n'a vu.
- **Epic 5, conforme.** AD-6 dit qu'« à partir de l'epic 5, les participants lisent toujours la copie publiée ». L'epic 5 redéfinit donc « conflit avec le planning publié » (R14) comme « une copie existe ».
- **Conflit.**
  - Après un premier conflit, la copie existe toujours. Chaque nouvel enregistrement du même participant, toujours en conflit, renvoie une alerte : l'administrateur en reçoit une rafale.
  - Une tâche ajoutée au seul brouillon, absente de la copie, déclenche une alerte « conflit avec le planning publié ».
  - Si l'epic 5 garde `published_at` comme critère, c'est l'inverse. Pendant une retouche, un participant se déclare absent sur une tâche qu'il voit publiée, et l'administrateur n'est pas prévenu.
  - Le point 3 du Done when de l'epic 5 (« partent toujours aux mêmes moments ») ne peut pas se vérifier contre un moment que le socle ne définit pas.
- **Correction : nouvelle clause d'AD-6, « Déclencheur du conflit ».**
  > Une alerte part pour chaque couple (participant, jour) qui, dans la transaction de la déclaration, passe de « sans conflit » à « en conflit » au sens de `taskConflict`, sur une tâche de la version que voient les participants :
  > - avant l'epic 5 : une tâche d'un mois dont `published_at` est rempli au début de la transaction ;
  > - à partir de l'epic 5 : une tâche présente dans la copie publiée.
  >
  > `cle` = `conflit:<team_id>:<participant>:<jour>:<published_at de la version vue>`. Une tâche du seul brouillon ne déclenche rien.

  À noter : en version 2, un deuxième participant en conflit pendant une retouche est alerté, alors qu'il ne l'est pas en version 1. Le point 3 du Done when de l'epic 5 doit se lire à travers cette règle, à confirmer avec le porteur du projet.

### P5 — Epics 1 × 2 : l'appareil est identifié par la session (haute)

- **Epic 2, conforme.**
  - Pour que « la déconnexion supprime la ligne de ce compte pour cet appareil » sans rien demander au client, l'epic 2 relie l'abonnement à la session : colonne `session_hash` vers `sessions`, en `onDelete: Cascade` comme toutes les relations du schéma.
  - La réconciliation met ce lien à jour à chaque ouverture.
- **Epic 1, conforme.**
  - AD-7 : « toutes les sessions du participant sont supprimées ».
  - `purgeExpired()`, appelée après chaque connexion, supprime les sessions expirées.
- **Conflit.**
  - Une réinitialisation supprime en cascade les abonnements du participant, alors qu'AD-7 dit le contraire.
  - La connexion de n'importe qui purge les sessions expirées, et avec elles les abonnements de leurs titulaires. C'est exactement le participant mensuel visé par R4 et R12, et cela contredit AD-4 : « L'expiration de la session ne touche à rien ».
  - Sans cascade (`SET NULL`), la déconnexion ne retrouve plus la ligne après une reconnexion, et l'appareil continue de recevoir les notifications (R17).
- **Correction : resserrer AD-4.**
  > `push_subscriptions` ne référence que `users` : `user_id`, supprimée en cascade avec le compte. Elle n'a aucune colonne ni relation vers `sessions`. L'appareil est identifié par son `endpoint`, que le client envoie lui-même à la réconciliation et à la déconnexion. Aucune suppression de session (expiration, `purgeExpired`, réinitialisation d'AD-7, déconnexion) ne modifie `push_subscriptions` par elle-même.

### P6 — Epics 1 × 2 : plusieurs chemins ouvrent une session, et le consentement se perd (haute)

- **Epic 2, conforme.**
  - L'epic 2 traite « un autre compte se connecte » dans `POST /api/auth/login` : le formulaire joint l'`endpoint` courant.
  - La réconciliation « rapproche » en réenregistrant un abonnement du navigateur absent de la base, comme le conseille la recherche (« réenregistrer ou désactiver »).
- **Epic 1, conforme.**
  - L'epic 1 possède la session et la connexion (touch point de l'initiative).
  - Il garde `POST /api/auth/register`, qui ouvre une session.
  - Pour le changement obligatoire du mot de passe provisoire (AD-7), il ajoute une route qui ouvre une session neuve.
- **Conflit.**
  - B s'inscrit, ou change son mot de passe provisoire, sur l'appareil de A : rien n'est supprimé. A reçoit encore ses notifications chez B, y compris l'alerte qui nomme un participant si A est l'administrateur.
  - A se déconnecte : la ligne est supprimée, mais l'abonnement du navigateur reste. La réconciliation de B trouve un abonnement accordé sans ligne et le réenregistre au nom de B, qui n'a jamais consenti (R17).
- **Correction : resserrer AD-4.**
  > Le changement de compte se traite uniquement dans la route d'abonnement, appelée à chaque montage de `Workspace`, quel que soit le chemin qui a ouvert la session (connexion, inscription ou changement de mot de passe). Une ligne de cet `endpoint` au nom d'un autre compte y est supprimée.
  >
  > La réconciliation ne crée jamais de ligne : seule l'activation, sur un geste de l'utilisateur, en crée une. Si le navigateur a un abonnement sans ligne au nom du compte connecté, le client le résilie (`unsubscribe()`) et le réglage affiche « désactivé ».
  >
  > La déconnexion envoie l'`endpoint`, supprime la ligne, résilie l'abonnement du navigateur, puis supprime la session. Parmi les routes `api/auth/*`, seule `logout` appelle `src/lib/push/`.

  Coût accepté : un `endpoint` renouvelé par le navigateur apparaît comme « désactivé », et l'utilisateur doit réactiver les notifications. C'est le contre-indicateur de SM-2 à suivre.

### P7 — Epics 1 × 4 : section et mois, entre l'adresse et l'état local (moyenne)

- **Epic 1, conforme.**
  - La page `[[...vue]]` passe `section` et `mois` comme valeurs initiales.
  - `usePlanning` et `useWorkspace` gardent leur `useState`. Chaque changement est recopié dans l'adresse par `router.replace`, via `changeMonth`, qui applique `allowLeave`.
- **Epic 4, conforme.**
  - La barre du bas utilise `<Link href="/participant/planning/2026-12">`, ce qui respecte AD-2 (« changer d'onglet change l'adresse »).
  - La mise à jour au retour passe par `reload()`.
- **Conflit.**
  - Un `<Link>` redessine la page avec de nouveaux paramètres, mais `useState` ignore les nouvelles props : l'adresse dit « planning » et l'écran montre toujours les disponibilités.
  - Si `Workspace` est remonté, la sélection non enregistrée est perdue sans la garde, car `beforeunload` ne se déclenche pas lors d'une navigation côté client.
  - La mise à jour au retour fait de même, par l'effet de `useDeclaration`, qui remet `days` et `dirty` à zéro.
  - Comme l'epic 1 utilise `replace` et l'epic 4 `push`, le bouton retour d'Android se comporte différemment selon le bouton touché.
- **Correction : resserrer AD-2.**
  > L'adresse est la seule source de la section et du mois. `Workspace` les lit dans les paramètres de la page, sans copie dans un état local.
  >
  > Tout changement de section ou de mois (barre latérale, barre du bas, flèches, « Aujourd'hui ») passe par une seule fonction de `useWorkspace`. Elle applique la garde des modifications non enregistrées, puis appelle `router.push`. Aucun composant ne pose de lien interne vers une section.
  >
  > Une adresse incomplète est réécrite par `router.replace` sous sa forme complète : section par défaut du rôle et mois courant. La mise à jour au retour ne remplace pas une déclaration modifiée et non enregistrée.

### P8 — Epics 1 × 4, avec l'epic 2 : un 401 sans `retour` (moyenne)

- **Epic 1, conforme.** AD-2 dit que seules « les gardes de page (`pageUser`) transmettent ce `retour` » : l'epic 1 transforme `pageUser(role)` en `pageUser(role, chemin)`.
- **Epic 4, conforme.** La mise à jour au retour lance `reload()` sur `visibilitychange`. Sur un 401, le code existant `router.replace('/connexion')` reste en place.
- **Epic 2, conforme.** Dans le service worker, `notificationclick` fait `client.focus()`, puis `client.navigate(url)`.
- **Conflit.**
  - Une notification touchée au huitième jour ramène l'application au premier plan. `visibilitychange` lance `reload()`, qui reçoit un 401 et part vers `/connexion` sans destination.
  - Cela se fait en course avec `navigate(url)`, qui mène à `/connexion?retour=…`. Si le 401 gagne, l'utilisateur arrive sur `/espace` après la reconnexion (R4).
  - Le même cas se produit au simple retour dans l'application reprise, et pour toute mutation, qui affiche « Veuillez vous connecter. » sans lien.
- **Correction : resserrer AD-2.**
  > Toute réponse 401 reçue par un hook (chargement, mise à jour au retour ou mutation) mène à `/connexion?retour=<chemin courant>` par une seule fonction partagée. Aucun code ne navigue vers `/connexion` sans `retour`. Le service worker navigue lui-même vers l'adresse reçue, par `client.navigate` ou `openWindow`.

### P9 — Epics 2 × 3 : à qui appartient le passage périodique (moyenne)

- **Epic 2, conforme.**
  - L'epic 2 doit livrer la relance (point 5 du Done when), et AD-5 la place dans le passage périodique.
  - Mais le déclenchement planifié appartient à l'epic 3 (touch point), et la vérification de cron-job.org est reportée à l'epic 3 (Deferred).
  - L'epic 2 crée donc la route sans appelant, ou relance dans `after()`.
- **Epic 3, conforme.** Comme propriétaire du déclenchement planifié, l'epic 3 configure cron-job.org et la tâche Vercel. Il le fait à nouveau si l'epic 2 l'a déjà fait.
- **Conflit.**
  - Entre la sortie de l'epic 2 et celle de l'epic 3, rien n'appelle la route. Une notification de publication en échec n'est jamais relancée, alors que l'epic 2 est déclaré livré (C10).
  - Sinon, le même planificateur est configuré deux fois, et `CRON_SECRET` a deux propriétaires.
- **Correction : resserrer AD-5 et déplacer la ligne cron-job.org du Deferred.**
  > L'epic 2 crée `GET /api/cron/notifications`, `CRON_SECRET` et l'appel de cron-job.org toutes les 5 minutes, et vérifie la fréquence offerte en gratuit. L'epic 3 n'ajoute que l'étape « rappels dus » et la tâche Vercel de secours.
  >
  > Le passage enchaîne ses étapes dans un ordre fixe : créer les rappels dus, reprendre les livraisons dues, abandonner les livraisons échues. Chaque étape est idempotente, et chaque epic ajoute la sienne sans toucher aux autres.

### P10 — Epics 2 × 4, avec l'epic 6 : une publication rejouée (moyenne)

- **Epic 2, conforme.** Chaque `POST /api/publish` réussi inscrit un envoi `publication`, comme le dit AD-6. La route actuelle republie un mois déjà publié sans le vérifier.
- **Epic 4, conforme.** « Chaque erreur propose de réessayer » : le bouton rejoue la requête qui a échoué.
- **Epic 6.** L'epic 6 amène la publication sur téléphone, donc sur réseau mobile.
- **Conflit.** Si la réponse se perd après le commit, « Réessayer » crée une seconde publication, et donc une seconde notification « mise à jour » pour tous. Le doublon toléré par C2 ne couvre que la relance d'une livraison.
- **Correction : resserrer AD-6.**
  > `POST /api/publish` est idempotent. Si `published_at` est déjà rempli, c'est-à-dire si rien n'a été modifié depuis la dernière publication, la route répond 200 `{ published: true }` sans rien écrire, sans envoi et sans copie. Seul le passage de brouillon à publié inscrit un envoi.

### P11 — Epics 1 × 4 et 6 : Mon équipe n'a pas de mois (moyenne)

- **Ce que dit AD-2.** L'adresse `/admin/equipe` n'a pas de mois, mais AD-2 exige aussi que « changer de mois change l'adresse ».
- **Ce que fait le code.** Dans `Workspace`, `MonthBar` s'affiche sur Mon équipe, et `TeamTable` montre les déclarations du mois affiché.
- **Epic 1, conforme.** Sur Mon équipe, l'epic 1 garde le mois dans un état local : c'est la seule façon de conserver la navigation entre les mois.
- **Epic 4, conforme.** La barre du bas mène à `/admin/equipe`.
- **Epic 6, conforme.** Sur téléphone, l'epic 6 masque la navigation entre les mois, puisque l'adresse n'en porte pas.
- **Conflit.**
  - Depuis `/admin/planning/2027-01`, toucher Mon équipe montre les déclarations du mois courant. L'administrateur croit que celles de janvier manquent.
  - Le retour après expiration de la session perd le mois.
  - Si l'epic 6 retire la navigation entre les mois, il change l'écran sur ordinateur (C3).
- **Correction : resserrer AD-2.**
  > Les adresses sont `/participant/disponibilites/AAAA-MM`, `/participant/planning/AAAA-MM`, `/admin/planning/AAAA-MM` et `/admin/equipe/AAAA-MM`. Changer de section conserve le mois affiché.

### P12 — Epics 4 × 6 : une présentation téléphone partagée, décidée deux fois (moyenne)

- **Ce que dit le socle.** Le Deferred dit que « les epics 4 et 6 les décident seuls ».
- **Epic 4, conforme.** Pour le planning des participants à 360 px, l'epic 4 transforme `PlanningCalendar` en liste des jours, sous son propre seuil (par exemple 640 px), avec des règles CSS posées sur des classes partagées. Ce composant sert aussi à l'administrateur, par la prop `admin`.
- **Epic 6, conforme.** L'epic 6 donne à l'administrateur un seuil de 768 px et restructure le même composant.
- **Conflit.**
  - Dès la version 1, l'écran téléphone de l'administrateur change avec l'epic 4, hors de son périmètre, et peut perdre l'action « toucher un jour pour attribuer une tâche ».
  - L'epic 6 réécrit ensuite ce que l'epic 4 a livré aux participants : c'est une régression après la recette de la version 1.
  - Entre 640 et 768 px, ni la barre du bas ni la mise en page de l'administrateur ne correspondent.
- **Correction : nouvel AD-9, qui remplace la première ligne du Deferred.**
  > Un seul seuil « téléphone », défini comme jeton par l'epic 4, sert à la barre du bas, aux calendriers et à Mon équipe. L'epic 4 ne change la présentation téléphone que pour les vues participant (`admin=false`) et la taille des cibles tactiles. La vue administrateur garde toutes ses actions. L'epic 6 étend la présentation de l'epic 4 à l'administrateur, sans modifier le rendu des participants.

### P13 — Epics 2 × 5 : trois sources pour « déjà publié » (basse)

- **Epic 2, conforme.** L'epic 2 choisit entre « publication » et « mise à jour » (R13) selon qu'un envoi `publication` antérieur existe pour l'équipe et le mois. Il ne peut pas s'appuyer sur `schedules`, puisque `markDraft` efface `published_at`.
- **Epic 5, conforme.** Dans la même transaction (AD-6), l'epic 5 déduit « déjà publié » de la copie. La migration (C12) donne une copie aux mois déjà publiés.
- **Conflit.**
  - Prenons un mois publié avant l'epic 2, puis republié : l'epic 2 l'annonce comme une « publication », l'epic 5 comme une « mise à jour ».
  - Avec la purge de l'epic 2 (P1), le libellé change aussi avec le temps.
  - La démonstration d'UJ-2 ne donne donc pas le même résultat d'une version à l'autre.
- **Correction : resserrer AD-6.**
  > `schedules.first_published_at` est posé par `POST /api/publish` à la première publication et n'est jamais effacé : `markDraft` n'y touche pas. La migration de l'epic 2 le remplit depuis `published_at`. C'est la seule source pour choisir entre « publication » et « mise à jour » : ni l'historique des envois ni la copie publiée n'en servent.

### P14 — Epics 2 × 3 : le service worker regroupe les notifications (basse)

- **Epic 2, conforme.** Le service worker appelle `showNotification(title, { body, tag: type })`, pour qu'un doublon dû à C10 remplace l'original.
- **Epic 3, conforme.** Deux participants créent un conflit à quelques minutes d'écart : deux alertes `conflit` partent.
- **Conflit.**
  - Sur l'écran verrouillé de l'administrateur, la seconde alerte remplace la première : le premier participant et son jour disparaissent (R14).
  - AD-3 (« rien de plus ») interdit d'ajouter un champ `tag` au contenu pour l'éviter.
- **Correction : resserrer AD-3.**
  > Le service worker déduit `tag` du contenu :
  > - pour `publication` et `rappel`, `tag` = `${type}:${url}` ;
  > - pour `conflit`, `tag` = `${type}:${url}:${body}`, pour que chaque couple participant-jour reste affiché.

### P15 — Epics 1 × 3 : la forme exacte d'une adresse de notification (basse)

- **Epic 3, conforme.**
  - Pour « ouvrir sur la tâche en conflit » (point 3 du Done when), l'adresse devient `/admin/planning/2026-12?tache=<id>` ou `…#conflit`.
  - Autre lecture conforme : une adresse absolue, construite avec `APP_URL`.
- **Epic 1, conforme.**
  - Le validateur de `retour` n'accepte que les formes exactes d'AD-2, pour éviter une redirection ouverte, et refuse toute requête.
  - Le fragment n'arrive jamais au serveur.
- **Conflit.**
  - Après reconnexion, `?tache=` est refusé et l'utilisateur arrive sur `/espace`.
  - Le fragment est perdu lors de la redirection faite par le serveur.
  - Une adresse absolue est refusée par un service worker qui exige un chemin commençant par `/`.
- **Correction : resserrer AD-2 et AD-3.**
  > Une adresse de notification est exactement l'un des chemins d'AD-2 : relative, commençant par `/`, sans origine, sans requête ni fragment. Ouvrir « sur la tâche en conflit » veut dire ouvrir le planning du mois, où le signalement existant suffit. Le validateur de `retour` et le service worker acceptent ces formes, et elles seules.

### P16 — Epics 4 × 5 : par où se lisent les tâches d'un participant (basse)

- **Epic 4, conforme.** Pour la liste « Mes tâches » sur téléphone, ou pour savoir s'il faut mettre l'écran à jour au retour, l'epic 4 ajoute une lecture légère : `GET /api/planning/mes-taches`, ou une lecture Prisma dans la page `[[...vue]]`. AD-1 ne l'interdit pas.
- **Epic 5, conforme.** AD-6 dit que « les participants lisent la copie » : l'epic 5 modifie `GET /api/planning`.
- **Conflit.**
  - La liste sur téléphone continue de lire les tâches du brouillon : le participant voit un planning à moitié modifié, sur les écrans mêmes de R7 (R9 n'est pas tenue).
  - L'export `.ics` lit une source, l'écran en lit une autre.
- **Correction : resserrer AD-6.**
  > Les tâches visibles d'un participant ne se lisent que par une fonction de `src/lib/planning.js`, appelée par `GET /api/planning` et par toute autre lecture. L'epic 5 ne modifie que cette fonction.

### P17 — Epics 2 × 4 : le réglage des notifications, section ou panneau (basse)

- **Epic 2, conforme.** L'epic 2 fait du réglage par appareil deux pages, `/participant/notifications` et `/admin/notifications`. AD-2 ne dit pas que sa liste d'adresses est complète.
- **Epic 1, conforme (construit avant).** Le validateur de `retour` et la page attrape-tout ne connaissent que les quatre adresses.
- **Epic 4, conforme.** La barre du bas traite le réglage comme une icône qui ouvre un panneau.
- **Conflit.**
  - Si la session expire sur la page de réglage, l'utilisateur revient sur `/espace`.
  - La même fonction a deux points d'entrée : la page de l'epic 2 et le panneau de l'epic 4. Les cibles de 44 px et la garde de navigation sont à faire deux fois.
- **Correction : resserrer AD-2.** Il faut trancher entre deux formulations ; la première est la plus simple.
  > Les adresses d'AD-2 sont les seules. Le réglage des notifications est un composant unique de l'epic 2, ouvert en panneau depuis la barre latérale et la barre du bas, sans adresse propre.

  Autre formulation : ajouter son adresse à la liste.

### P18 — Epics 1 × 4 : l'horloge du « mois courant » (basse)

- **Epic 1, conforme.** Un mois absent de l'adresse (« affiche le mois courant ») est résolu sur le serveur, dans la page `[[...vue]]`. Vercel y calcule en UTC.
- **Epic 4, conforme.** « Aujourd'hui » et son état désactivé utilisent `currentMonth()`, à l'heure de l'appareil.
- **Epic 3.** Le passage calcule le « mois suivant » à l'heure de Toronto.
- **Conflit.** Le dernier jour du mois, dès 19 h à Ottawa en hiver (20 h en été), le serveur est déjà au mois suivant, alors que l'appareil reste au mois en cours. `/participant/disponibilites` ouvre alors le mois suivant, et « Aujourd'hui », resté actif, mène à un autre mois.
- **Correction : resserrer les Consistency Conventions (ligne « Mois »).**
  > Le « mois courant » est le mois civil à l'heure `America/Toronto`. Il est calculé par une seule fonction de `src/domain/calendar.js`, qui reçoit l'instant en paramètre, côté serveur comme côté client. La clôture des mois (`oldestOpenMonth`, UTC−12) ne change pas (C12).

## Synthèse des modifications du socle

| AD ou section | Paires | Changement |
|---|---|---|
| AD-2 | P7, P8, P11, P15, P17 | L'adresse est la seule source de la section et du mois, par une seule fonction de navigation. Tout 401 mène à la connexion avec `retour`. Mon équipe reçoit un mois. Une adresse de notification est un chemin strict. La liste des adresses est complète. |
| AD-3 | P14, P15 | Le service worker déduit `tag` du contenu. L'`url` est un chemin relatif strict. |
| AD-4 | P5, P6 | L'appareil est identifié par son `endpoint`, sans aucun lien aux sessions. Le changement de compte se traite dans la seule route d'abonnement. La réconciliation ne crée jamais de ligne. La déconnexion résilie aussi l'abonnement du navigateur. |
| AD-5 | P1, P3, P9 | Clé `cle` unique et fenêtre de création du rappel. Échéance `expire_at` et liste des codes relancés. L'epic 2 possède la route et cron-job.org ; le passage a des étapes ordonnées. |
| AD-6 | P4, P10, P13, P16 | Déclencheur précis de l'alerte de conflit, avant et après l'epic 5. Publication idempotente. `first_published_at`. Une seule fonction de lecture des tâches d'un participant. |
| Nouvel AD-8 | P2 | Contrat d'un envoi : `audience`, `contenu` rédigé à la création, livraisons créées dans la transaction, réservation atomique de chaque tentative. |
| Nouvel AD-9 | P12 | Un seul seuil « téléphone » ; l'epic 4 ne touche que les vues participant, l'epic 6 étend ce rendu sans le modifier. |
| Consistency Conventions | P18 | Le mois courant se calcule à l'heure `America/Toronto`, par une seule fonction. |
| Deferred | P2, P9, P12 | La « forme exacte des tables » est désormais encadrée par AD-8. La vérification de cron-job.org passe à l'epic 2. La ligne « les epics 4 et 6 les décident seuls » est remplacée par AD-9. |
