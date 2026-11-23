---
title: 'Réconciliation du socle avec ses entrées'
target: _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md
step: 'Finalize, étape 2'
date: '2026-11-23'
inputs:
  - initiative-pwa-mobile.md (R1-R19, C1-C15)
  - decisions-produit.md (D1-D7)
  - tickets/tickets.toml
  - research-app-shell-and-client-data-flow.md
  - research-pwa-install-and-web-push-for-nextjs-16.md
  - architecture-pwa-mobile/.memlog.md (journal des décisions)
---

# Réconciliation du socle avec ses entrées

Pour vérifier trois faits, le code a été lu sans modification au commit HEAD : `schedule.published_at`, `markDraft` et `taskConflict` dans `src/lib/planning.js`, ainsi que la route `api/declarations`.

**Verdict :** le socle reprend fidèlement les sept décisions validées, mais il laisse non définis plusieurs déclencheurs et cas limites partagés entre epics : l'alerte de conflit, les envois jamais tentés, les 401 reçus par les hooks et le sens du rapprochement des abonnements. Il contient aussi des règles absentes du journal.

## Points, du plus important au moins important

### 1. L'alerte de conflit n'a pas de déclencheur défini, et le socle lu à la lettre contredit R14

- **Entrées :**
  - initiative, R14 : « une déclaration qui *crée* un conflit avec le planning *publié* » ;
  - tickets, epics 3 et 5 : « l'alerte de conflit … garde son déclenchement » ;
  - recherche sur le code, §3 : `save` renvoie `conflict`.
- **Divergence :**
  - AD-5 dit seulement que « la déclaration en conflit » inscrit un envoi.
  - Dans le code, `conflict` est vrai dès qu'une tâche du participant est en conflit après l'enregistrement. Le mois peut ne pas être publié, le conflit peut exister déjà, et une simple dévalidation de la déclaration suffit, sans jour précis (`taskConflict`).
  - Pris à la lettre, le socle alerte donc l'administrateur pour des mois non publiés, et à nouveau à chaque enregistrement.
  - « Publié » change aussi de sens à l'epic 5. En V1, le mois repasse en brouillon au premier conflit, si bien qu'un second conflit ne touche plus un planning publié. En V2, la copie publiée reste.
  - AD-6 ne lie pas l'epic 3. Il ne dit pas non plus que la réponse de `GET /api/planning` garde sa forme, alors que l'epic 5 l'exige dans les tickets : « sans changer leur forme ».
- **Correction minimale (à faire valider) :**
  - dans AD-5, ajouter : « L'alerte `conflit` part quand une déclaration met en conflit une tâche du planning publié : en V1, un mois publié avant l'écriture ; à partir de l'epic 5, une tâche de la copie publiée. Un conflit déjà signalé ne déclenche pas de nouvelle alerte. » ;
  - dans AD-6, ajouter l'epic 3 aux Binds et la puce « la réponse de `GET /api/planning` garde sa forme » ;
  - le jour à nommer après une dévalidation reste à décider par l'epic 3.

### 2. Le passage périodique ne reprend que « les livraisons en échec » : les envois jamais tentés sont perdus, et C8 ne tient pas pour le rappel

- **Entrées :**
  - recherche technique, §3, « Déclenchement des envois » : un traitement séparé lit l'intention, envoie et relance les échecs temporaires ; `after()` n'est pas une file durable ;
  - recherche technique, §3, « Limites de Vercel » : relances sur 429 et 5xx ; un 404 d'Apple peut aussi signaler un chemin invalide ;
  - initiative, C8 et C10 ; décisions D2 et D5.
- **Ce qui manque :**
  - **Envoi jamais tenté.** Si `after()` ne s'exécute pas, par exemple parce que la fonction est interrompue, l'envoi n'a aucune livraison, donc aucune « livraison en échec ». AD-5 ne le reprend pas.
  - **Envoi du rappel.** Rien ne dit que le passage envoie le rappel qu'il vient de créer. S'il attend le passage suivant, le rappel part plus de 5 minutes après 9 h. Si l'appel toutes les 5 minutes n'est pas aligné sur 9 h 00, le rappel peut aussi n'être créé qu'à 9 h 04.
  - **Secours Vercel.** L'heure de la tâche n'est pas fixée. Elle s'exprime en UTC et, sur Hobby, part à une minute quelconque de l'heure : avant 14 h UTC, elle tombe avant 9 h à Toronto en hiver. « Quotidienne, le 27 » est ambigu.
  - **Types d'échec.** Rien ne distingue les échecs temporaires (réseau, 429, 5xx) des refus définitifs (400, 403, 413). Ces derniers seraient relancés toutes les 5 minutes, sans fin.
  - **Code 404.** « 404 supprime la ligne » ignore la nuance de la recherche sur les réponses d'Apple.
  - **C10 et D2.** La règle « aucune alerte à l'administrateur quand un envoi n'est pas parti » n'apparaît pas.
- **Correction minimale :** ajouter à AD-5 les phrases suivantes.
  - « Le passage traite tout envoi non terminé : jamais tenté, partiel ou en échec temporaire, y compris le rappel qu'il vient de créer. »
  - « cron-job.org appelle aussi le passage à 9 h 00 précises (America/Toronto) le 27 ; la tâche Vercel de secours tourne le 27 à 14 h UTC. »
  - « Seuls les échecs réseau, 429 et 5xx sont relancés. Un 410 supprime la ligne ; un 404 aussi, après lecture de la réponse. »
  - « Un échec n'est jamais signalé à l'administrateur (C10, D2). »

### 3. Seules les gardes de page transmettent le retour après reconnexion, pas les 401 reçus par les hooks

- **Entrées :**
  - recherche sur le code, §3, « Session expirée (401) » : seul le chargement du mois redirige, vers `/connexion` sans destination ; ailleurs, l'écran affiche seulement « Veuillez vous connecter. » ;
  - recherche technique, « Ce que montre la combinaison », n° 2 ;
  - initiative, R4 et R16.
- **Divergence :**
  - AD-2 ne fait transmettre `retour` que par `pageUser`.
  - Prenons une application rouverte au 8ᵉ jour. L'epic 4 recharge l'écran (R16), le hook reçoit un 401, et l'utilisateur part vers `/connexion` sans `retour`, ou reste devant un message sans issue. Les epics 1 (R4) et 4 (R16) traiteront ce cas chacun à leur façon.
  - AD-2 ne dit pas non plus quoi faire d'une section absente, invalide ou réservée à l'autre rôle.
  - Le fuseau du « mois courant » n'est pas fixé : l'heure du navigateur (`currentMonth()`) et l'UTC du serveur peuvent ne pas tomber sur le même mois.
- **Correction minimale (à faire valider) :** ajouter à AD-2 :
  - « Tout 401 reçu par un hook mène, par un utilitaire commun, à `/connexion?retour=<adresse courante>`. » ;
  - « Une section absente ou étrangère au rôle affiche la section par défaut du rôle. » ;
  - « Le mois courant s'entend en America/Toronto. »

### 4. AD-4 ne dit pas dans quel sens se fait le rapprochement, ce qui peut abonner un compte sans son consentement (R17)

- **Entrées :**
  - recherche technique, §3, « Stockage des abonnements » : « ne jamais transférer en silence un endpoint d'un compte à un autre » ; à chaque visite, « réenregistrer ou désactiver » ;
  - initiative, R17 ;
  - initiative, Boundaries, touch point « session et connexion », dont l'epic 1 est propriétaire.
- **Divergence :**
  - La phrase « à chaque ouverture, le client rapproche l'état du navigateur et la base » laisse un cas ouvert : le navigateur garde un abonnement, mais aucune ligne n'existe pour le compte connecté. C'est le cas après chaque déconnexion, qui supprime la ligne sans toucher l'abonnement du navigateur, et après chaque changement de compte.
  - Si le rapprochement réenregistre l'abonnement, le compte suivant se retrouve abonné sans l'avoir activé, ce que R17 interdit.
  - Le socle ne dit pas non plus quelle route supprime la ligne, à la déconnexion comme à la connexion d'un autre compte. Aujourd'hui, la déconnexion envoie le corps `'{}'`, et la route ne lit que le cookie : elle ignore l'endpoint. Les routes d'authentification appartiennent à l'epic 1, construit avant l'epic 2.
- **Correction minimale (à faire valider) :** ajouter à AD-4 :
  - « Le rapprochement ne crée ni ne rattache jamais une ligne : seule l'activation par l'utilisateur le fait. Un endpoint détenu par un autre compte est supprimé. » ;
  - « La déconnexion désabonne aussi le navigateur. » ;
  - « Le client transmet son endpoint à la route d'abonnement juste après la connexion et avant la déconnexion. » Ainsi, les routes d'authentification n'ont pas à connaître les abonnements.

### 5. Les risques vérifiés sur le toucher d'une notification iPhone manquent, et rien n'organise leur revérification (C9)

- **Entrées :**
  - recherche technique, « Résumé pour la décision », constats 2 et 3 : cookies copiés une seule fois ✓ ; bogue WebKit 268797 ✓, « Still reproducible on iOS 27.2.1 » ;
  - recherche technique, §3, « Declarative Web Push », et « Carte de péremption » ;
  - initiative, C9 : « les faits plateforme … sont revérifiés ». C9 n'est pas dans les Binds.
- **Divergence :**
  - Le socle présente AD-3 comme la réponse à R4, R12, R13 et R14 (« le toucher ouvre… »). Il ne dit pas que, sur iPhone, `notificationclick` peut ne pas se déclencher.
  - Le seul repli documenté, Declarative Web Push, utilise un autre format de contenu. Un epic qui l'adopterait contredirait AD-3 (« Rien de plus »).
  - Les faits sur lesquels le socle s'appuie ont une date de revérification : Vercel Cron sans relance, `web-push` en ESM, le bogue 268797. Deux tombent en décembre 2026, et le socle n'en garde aucune trace.
- **Correction minimale :**
  - dans Deferred, ajouter : « Risque connu : avec le bogue WebKit 268797, le toucher d'une notification peut rester sans effet sur iPhone. La recette C9 le mesure ; tout repli, comme Declarative Web Push, passe par une révision d'AD-3. » ;
  - ajouter aussi : « Les faits plateforme sont revérifiés avant chaque sortie, d'après la carte de péremption de la recherche. » ;
  - ajouter C9 aux Binds.

### 6. Le socle ne fixe nulle part les destinataires d'un envoi

- **Entrées :**
  - initiative, R12 : « tous les participants abonnés, y compris ceux qui ont déjà validé … L'administrateur ne reçoit pas ce rappel » ;
  - initiative, R13 : « tous les utilisateurs abonnés sauf l'auteur » ;
  - initiative, R14 : l'administrateur ;
  - recherche technique, §3 : « revérifie l'utilisateur au moment de l'envoi » ✓.
- **Divergence :**
  - **Audience.** Le socle confie la forme de `notification_jobs` à l'epic 2, qui ne construit que la publication. Si la règle d'audience (équipe, rôle visé, auteur exclu) manque, l'epic 3 devra reprendre la table, ou les envois partiront à « tous les abonnés de l'équipe ».
  - **Moment.** Le socle ne dit pas si les destinataires sont figés à la création de l'envoi ou relus à chaque relance. Dans le second cas, un abonné tardif peut recevoir une publication ancienne.
  - **Revérification.** Il ne dit pas que l'utilisateur et son rôle sont revérifiés au moment de l'envoi.
  - **Équipe.** Ni AD-7 ni les envois ne sont limités à l'équipe (`team_id`), alors que tout le code existant l'est.
- **Correction minimale :**
  - dans AD-5, ajouter : « Chaque envoi porte son audience : équipe, rôle visé, auteur exclu. Les destinataires sont les abonnements actifs à la création de l'envoi ; l'utilisateur et son rôle sont revérifiés à l'envoi. » ;
  - compléter la convention Autorisation : « … et limitée à l'équipe de l'utilisateur, y compris pour la réinitialisation d'AD-7 ».

### 7. R13 distingue publication et mise à jour, mais rien ne garde la trace d'une publication antérieure, et deux epics pourraient la créer

- **Entrées :**
  - initiative, R13 : « un message distinguant publication et mise à jour » ;
  - initiative, C5 : le type est visible sur l'écran verrouillé ;
  - tickets, epics 2 et 5.
- **Divergence :**
  - `markDraft` remet `published_at` à vide (`Schedule`). Après une retouche, rien n'indique donc que le mois a déjà été publié.
  - L'epic 2 (V1) devra créer cette information, et l'epic 5 en créera une seconde, la copie publiée : deux sources de vérité.
  - Le champ `type` d'AD-3 (`publication`, `rappel`, `conflit`) ne fait pas cette distinction.
- **Correction minimale :**
  - dans AD-6, ajouter : « Un mois déjà publié une fois donne une mise à jour. L'epic 2 conserve cette information, et l'epic 5 la réutilise. » ;
  - dans AD-3, ajouter la valeur `mise-a-jour`, ou préciser que `title` porte la distinction.

### 8. C6 et C7 ne sont pas dans les Binds, et Deferred les confie aux seuls epics 4 et 6, contre C6 et le découpage

- **Entrées :**
  - initiative, C6 : « dès la version 1, tous les éléments tactiles de tous les écrans téléphone, y compris administrateur » ; et C7 ;
  - tickets, epic 4 : « administrateur et écrans des epics 1 et 2 compris » ;
  - recherche technique, recommandation 1 : `viewportFit: 'cover'` et `env(safe-area-inset-*)` ;
  - initiative, Notes : le viewport fait partie du socle de l'epic 1.
- **Divergence :**
  - Deferred dit : « les epics 4 et 6 les décident seuls ; aucun autre epic ne la construit ». Pourtant, les epics 1 et 2 construisent des écrans téléphone : aide d'installation, explication des notifications, réinitialisation, changement imposé du mot de passe.
  - La formule laisse croire que les cibles de 44 px côté administrateur attendent l'epic 6, en V2, alors que C6 les exige dès la V1.
  - Le viewport de l'epic 1 et la barre du bas de l'epic 4 dépendent tous deux des zones sûres de l'écran, et aucun epic n'en est chargé.
- **Correction minimale :**
  - ajouter C6 et C7 aux Binds ;
  - réécrire la ligne de Deferred : « L'epic 4 fixe la mise en page téléphone et l'applique en V1 à tous les écrans, y compris l'administration et les écrans des epics 1 et 2 (C6). L'epic 6 adapte l'administration à 360 px (C7). L'epic 1 fixe `viewport-fit`, et la barre du bas de l'epic 4 en tient compte. »

### 9. Des règles du socle n'apparaissent pas dans le journal des décisions

- **Entrée :** comparaison du socle avec `.memlog.md`.
- **Ajouts non validés :**
  - **AD-3, format du contenu.** Le socle fixe `{ type, title, body, url }`, avec trois valeurs de `type` et « Rien de plus ». Le journal dit seulement « titre, phrase courte, adresse interne ». « Rien de plus » interdit en outre un identifiant d'envoi (`tag`), qui permettrait de fusionner les doublons de C10. Or C5 ne limite que le texte visible.
  - **AD-3, en-tête de `/sw.js`.** Le socle fixe `Cache-Control: no-cache`. La recherche indique `no-cache, no-store, must-revalidate`.
  - **AD-1, AD-4 et AD-5, noms et livraisons.** Le socle nomme `src/lib/push/`, `push_subscriptions`, `notification_jobs` et `notification_deliveries`, et prévoit « une ligne par envoi et par abonnement ». Le journal ne mentionne que les livraisons réussies.
  - **AD-2.** « Les gardes de page transmettent ce retour » n'apparaît pas dans le journal.
  - **Conventions.** Aucune ligne du tableau ne figure dans le journal. La ligne « Dates et heures stockées en timestamptz » contredit en outre les colonnes existantes : `day` est de type date, `start_time` et `end_time` de type time, et C12 les protège.
  - **Deferred.** « Aucun autre epic ne la construit » n'apparaît pas dans le journal (voir le point 8).
  - **Schéma des entités.** Le lien `TEAM → NOTIFICATION_JOB` n'apparaît pas dans le journal.
- **Correction minimale :**
  - faire valider ces lignes en un seul passage, ou les marquer [PROPOSED] ;
  - corriger dès maintenant la convention des dates : « les instants en timestamptz ; les jours et horaires du planning gardent leur type ».

### 10. Écarts mineurs avec l'initiative : planificateur externe, mesure, sources

- **Entrées :**
  - initiative, Boundaries : « déclenchement planifié du 27 sur Vercel », dont l'epic 3 est propriétaire ;
  - initiative, C11 et C14 ;
  - decisions-produit.md ;
  - recherche technique, §5, « Mesures internes à prévoir ».
- **Divergence :**
  - **Planificateur.** L'appelant principal est désormais cron-job.org, validé dans le journal (AD-5). L'initiative attend pourtant toujours un déclenchement par Vercel, et le socle ne signale pas qu'il la remplace. De plus, un service tiers détient `CRON_SECRET`.
  - **Mesure.** C14 interdit d'ajouter une fonction de mesure, mais il n'est pas lié. La recherche propose de suivre les clics, les installations et les 410 : un epic pourrait les ajouter.
  - **Sources.** `decisions-produit.md` manque aux `sources` du socle, qui cite pourtant D7.
- **Correction minimale :**
  - ajouter une ligne dans Stack ou dans Deferred : « Remplace le touch point de l'initiative : déclenchement par cron-job.org, avec Vercel en secours ; mettre l'initiative à jour » ;
  - lier C14 dans la convention Journalisation : « aucun suivi de clic ni d'installation » ;
  - ajouter `decisions-produit.md` aux sources.

## Écart sans correction

L'envoi immédiat par `after()` s'écarte de la recommandation 5 de la recherche technique : « ni dans `after()` ». L'utilisateur a validé ce choix (journal, AD-5), et la file d'envois couvre le risque de perte. Aucune correction n'est demandée.
