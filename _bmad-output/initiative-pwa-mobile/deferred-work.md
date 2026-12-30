# Travail reporté

- source_plan: none
  summary: Aide à l'installation (bouton là où le navigateur le permet, aide pas à pas sur iPhone, masquée une fois installée) et ouverture connectée de l'application installée (epic-acces-installe R2, R3).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; livrable indépendant du socle installable, suivi par epic-acces-installe.
- source_plan: none
  summary: Adresse propre de chaque section et de chaque mois, et retour à l'adresse visée après reconnexion (epic-acces-installe R4, R5).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; livrable indépendant du socle installable, suivi par epic-acces-installe.
- source_plan: none
  summary: Réinitialisation par l'administrateur du mot de passe d'un participant, avec changement obligatoire du mot de passe provisoire (epic-acces-installe R6, R7).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; livrable indépendant du socle installable, suivi par epic-acces-installe.
- source_plan: none
  summary: Notifications de publication, abonnement par appareil, file d'envois avec relance et passage périodique (epic-notifications-publication).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; epic distinct du découpage approuvé dans tickets.toml.
- source_plan: none
  summary: Rappel du 27 à 9 h Ottawa et alerte de conflit à l'administrateur (epic-rappel-et-conflit).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; epic distinct du découpage approuvé dans tickets.toml.
- source_plan: none
  summary: Barre du bas, écrans participant sans défilement horizontal dès 360 px, actualisation au retour et recette de sortie V1 (epic-ecrans-telephone).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; epic distinct du découpage approuvé dans tickets.toml.
- source_plan: none
  summary: Conservation de la dernière version publiée pendant les retouches et conflits (epic-version-publiee, version 2).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; epic distinct du découpage approuvé dans tickets.toml.
- source_plan: none
  summary: Gestion du planning et de Mon équipe par l'administrateur sur téléphone et recette de sortie V2 (epic-administrateur-telephone, version 2).
  evidence: Séparé de la demande « passer à PWA » le 2026-12-17 ; epic distinct du découpage approuvé dans tickets.toml.
- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-socle-installable.md`
  summary: Outillage de recette sur appareils (iPhone et Android avec Chrome), prévu dans le socle de epic-acces-installe.
  evidence: Le socle a été limité le 2026-12-17 au manifeste, aux icônes, au viewport et à la CSP ; l'outillage de recette forme une story suivante de l'epic.
- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-socle-installable.md`
  summary: `npm run test:http` échoue à `scripts/smoke-http.mjs:50` : Next 16.4.5 (build webpack) ne produit plus de préchargement `<link …woff2>` des polices next/font, et l'assertion attend ce préchargement.
  evidence: Même échec au commit de départ 73224bf1f4febaa1dfee84b960952e22ec6eabe2 reconstruit à part ; `.next/server/next-font-manifest.json` a une section `app` vide ; les polices restent servies depuis /_next/static/media.
- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-aide-installation.md`
  summary: Sur Android, une invite `beforeinstallprompt` émise avant l'hydratation (chargement complet de l'espace connecté sur un téléphone lent) serait perdue pour la visite, faute de navigation client qui la fasse réémettre ; le bouton « Installer » n'apparaîtrait pas (la mini-barre native de Chrome reste disponible). Sévérité medium, non vérifiée.
  evidence: Non observé : en headless, la capture du layout a toujours précédé l'événement. À trancher en mesurant sur un vrai Android lent ; la parade (script en ligne avant hydratation) demande de revoir la règle figée « window lu après le montage » du plan.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-retour-connexion.md`
  summary: Effacer le code d’invitation dès l’arrivée sur `/connexion`, et pas seulement après un 401 vu par le navigateur, une déconnexion ou une connexion réussie.
  evidence: Medium, vérifié dans Chrome avec une base PGlite jetable le 2026-12-18. La session de l’administrateur expire, puis il change de mois et la garde serveur l’envoie sur `/connexion?retour=…`. Le bouton retour restaure alors la vue depuis le cache du routeur Next et réaffiche le code, jusqu’au 401 de `/api/planning`. Le défaut existait déjà au commit `ea98ebe`. Correction probable : appeler `clearInvitation()` au montage du formulaire de connexion.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-reinit-mot-de-passe.md`
  summary: À la connexion, ne créer la session que si le hachage vérifié et l’indicateur `must_change_password = false` sont toujours en place, sous verrou de ligne.
  evidence: Gravité faible, constat de revue vérifié dans le code le 2026-12-18. `POST /api/auth/login` lit l’utilisateur, compare avec bcrypt (≈ 0,25 s), puis appelle `createSession` hors transaction. Si `resetPassword` (ou `scripts/reset-password.mjs`) est validé dans cet intervalle, une session est créée après la suppression des sessions, sur un compte marqué. PGlite sérialise les transactions et ne peut pas le reproduire en test. Correction probable : transaction avec `updateMany` conditionné sur `password_hash` et `must_change_password: false`, comme `POST /api/auth/password`, avant `createSession(user.id, tx)`.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-notifications-activation.md`
  summary: Borner toute l’attente de `forgetDevice()` avant la déconnexion, pas seulement le `DELETE` : `getRegistration`, `getSubscription` et `unsubscribe()` n’ont aucun délai, et le commentaire « l’attente est bornée » le laisse croire.
  evidence: Non vérifié (maybe-false, medium si confirmé), revue du 2026-12-21. Aucun blocage n’a été démontré : `unsubscribe()` contacte le service push et pourrait retarder `POST /api/auth/logout` sur un réseau lent ou coupé. À trancher sur un vrai téléphone en se déconnectant réseau coupé, puis lent. Correctif probable : un `Promise.race` avec un délai autour de tout `forgetDevice()`.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-notifications-activation.md`
  summary: Vérifier sur un vrai navigateur à fenêtre et sur appareil l’affichage d’une notification push et l’ouverture de son adresse au toucher (AC3).
  evidence: Non vérifié (maybe-false, high si l’AC3 échoue), revue du 2026-12-21. Dans Chrome sans fenêtre, `ServiceWorker.deliverPushMessage` fait bien arriver deux messages au vrai `sw.js`, sans exception. Mais les notifications y sont inobservables : même un `showNotification` direct donne 0. Le toucher n’est testé que dans `vm`. À trancher avec le bouton « Push » de DevTools dans un Chrome à fenêtre, puis sur iPhone et sur Android lors de la recette C9.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-notifications-envoi-publication.md`
  summary: Vérifier que Fluid compute est actif sur le projet Vercel ; sinon fixer `maxDuration` sur `POST /api/publish` pour que l’envoi immédiat par `after()` ne soit pas coupé à 10 s, et corriger le commentaire « 60 s (maximum du plan Hobby) » de `src/app/api/cron/notifications/route.js`.
  evidence: Non vérifié (maybe-false, medium si confirmé), revue du 2026-12-21. Sans Fluid compute, le plan Hobby coupe une fonction à 10 s par défaut, `after()` compris. Les livraisons non parties attendent alors le passage horaire, et C8 (moins de 5 minutes) n’est plus tenu. Fluid compute est actif par défaut sur les projets créés depuis avril 2025, et le projet date de novembre 2026. À trancher dans Vercel, Settings → Functions.

- source_plan: none
  summary: Écrans participant sans défilement horizontal dès 360 px (déclarer, valider, consulter le planning), éléments tactiles d’au moins 44 × 44 px (epic-ecrans-telephone R6, R7, C6, C7).
  evidence: Séparé le 2026-12-21 de la demande « corrige les fonctionnalités et adapte l’interface au mobile » ; le porteur du projet a choisi de commencer par la barre du bas.

- source_plan: none
  summary: Mise à jour de l’écran au retour dans l’application et bouton « Réessayer » sur chaque message d’erreur (epic-ecrans-telephone R16).
  evidence: Séparé le 2026-12-21 de la demande « corrige les fonctionnalités et adapte l’interface au mobile » ; livrable séparément de la barre du bas.

- source_plan: none
  summary: Version publiée conservée pendant les retouches et les conflits : les participants voient le dernier planning publié jusqu’à la publication suivante (epic-version-publiee R9).
  evidence: Séparé le 2026-12-21 de la demande « corrige les fonctionnalités et adapte l’interface au mobile » ; dépend des écrans téléphone (tickets.toml, epic 5 après epic 4).

- source_plan: none
  summary: Planning et Mon équipe de l’administrateur sur téléphone, avec les mêmes actions que sur ordinateur (epic-administrateur-telephone R8, R18).
  evidence: Séparé le 2026-12-21 de la demande « corrige les fonctionnalités et adapte l’interface au mobile » ; dépend de la barre du bas et de la version publiée (tickets.toml, epic 6).

- source_plan: none
  summary: Correctifs de fiabilité : session créée pendant une réinitialisation de mot de passe, attente non bornée de `forgetDevice()`, invite d’installation Android perdue avant l’hydratation, faille `cross-spawn` (via `prisma` → `@prisma/dev`, Windows seulement).
  evidence: Séparé le 2026-12-21 de la demande « corrige les fonctionnalités et adapte l’interface au mobile » ; chacun est déjà décrit plus haut dans ce fichier, sauf `cross-spawn` (`npm audit`, corrigeable par `npm audit fix`).

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-barre-du-bas.md`
  summary: En paysage, sur les iPhone à encoche (812 à 932 px, au-dessus du seuil téléphone), la barre latérale fixe dépasse la hauteur de l’écran ; le réglage des notifications et « Se déconnecter » sont inaccessibles (pas de défilement dans `.sidebar`).
  evidence: Revue du 2026-12-21, constat 2 (medium). Antérieur à la barre du bas : `sidebar.css` en `position: fixed; inset: 0 auto 0 0`, sans `overflow`, soit environ 600 px de contenu pour 375 à 430 px de haut. Le plan de la barre du bas interdit de changer la barre latérale au-dessus de 760 px. Piste : `overflow-y: auto` sur `.sidebar`, ou un seuil en hauteur (`max-height`) qui bascule vers la barre du bas.

- source_plan: `_bmad-output/initiative-pwa-mobile/plan-pwa-ecrans-participant.md`
  summary: Dans la grille du mois, sur ordinateur aussi, l’activité s’écrit lettre par lettre et les initiales sortent de la pastille.
  evidence: Vu à 1280 px avant et après le changement. L’horaire ne se coupe pas et ne laisse qu’environ 20 px à l’activité ; « .task span » (calendar.css) l’emporte sur `.task-avatar` (tasks.css). Le plan interdisait de changer l’ordinateur. Piste : horaire sous l’activité, et sélecteurs « .task .task-avatar ».

- source_plan: none
  summary: Réglé le 2026-12-26 (branche `fix/petits-defauts`) : activité lettre par lettre dans la grille du mois, barre latérale inaccessible en paysage, session ouverte pendant une réinitialisation, attente non bornée de `forgetDevice()`, faille `cross-spawn` (7.1.2). Le code d’invitation était déjà effacé à l’ouverture de la connexion.
  evidence: Tests ajoutés (`desktop-layout`, `password-reset`, `push-device`). Restent ouverts : invite d’installation Android perdue avant l’hydratation (à mesurer sur un téléphone lent) et `mysql2`, dépendance de l’outil Prisma non utilisée ici (PostgreSQL).
