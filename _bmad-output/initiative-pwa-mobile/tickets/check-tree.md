# Vérification Tree et Dependencies : découpage « Version mobile PWA »

- Date : 2026-11-23
- Objet : `tickets/tickets.toml` (brouillon, 6 epics, aucun fichier d'epic écrit), contrôlé avec `initiative-pwa-mobile.md`, le PRD v1.1.0, `decisions-produit.md`, `livraison.md` et le code de `src/`.
- Règles appliquées : sections **Tree** et **Dependencies** de `validate-checks.md`. Les points qui portent sur les fichiers d'epic (Outcome, Done when, Boundaries, lignes Requirements des epics) ne s'appliquent pas encore.
- Ce fichier est un rapport de contrôle, pas un ticket.

## Synthèse

| Classe | Nombre |
|---|---|
| fix | 6 |
| suggest | 6 |
| ask | 5 |

## État de l'outil

`tickets.py status` sur l'initiative : 6 epics dans l'ordre 1 → 6, chaque `after` vise un epic antérieur ; `order_conflict`, `unpinned_after` et `undeclared_after` sont vides, aucun cycle n'est signalé. Les `folder` sont à `null`, ce qui est normal tant que les epics ne sont pas écrits. Le dossier `tickets/` ne contient aucune feuille.

## Couverture des exigences

| Epic | Version | covers | Conforme à livraison.md |
|---|---|---|---|
| 1 epic-acces-installe | V1 | R1, R2, R3, R4, R19 | oui |
| 2 epic-notifications-publication | V1 | R10, R11, R13, R15, R17 | oui |
| 3 epic-rappel-et-conflit | V1 | R12, R14 | oui |
| 4 epic-ecrans-telephone | V1 | R5, R6, R7, R16 | oui |
| 5 epic-version-publiee | V2 | R9 | oui |
| 6 epic-administrateur-telephone | V2 | R8, R18 | oui |

R1 à R19 sont chacune portées par un seul epic. Tous les ids existent dans l'initiative et il n'y a pas de doublon. Deux exigences sont pourtant réalisées par plusieurs epics sans que la part de chacun soit dite : R4 et R15 (voir S1).

## Contraintes sans id

| Contrainte | Porteur dans le brouillon | État |
|---|---|---|
| C1 session fixe | epic 1, implicitement | à nommer (S6) |
| C2 une notification par publication | epic 2 ; l'epic 5 doit la préserver | implicite (S6) |
| C3 navigateur conservé | tous | recette C9 (A1) |
| C4 aucun droit par la notification | epic 1 (destination contrôlée), epics 2 et 3 | implicite (S6) |
| C5 texte minimal sur l'écran verrouillé | epics 2 et 3 | implicite (S6) |
| **C6 44 × 44 px partout dès la V1** | **epic 4, explicitement**, administrateur compris | porté ; à étendre aux écrans des epics 1 et 2 et à rappeler dans l'epic 6 (S5) |
| **C7 360 px sans défilement horizontal** | **epics 4 et 6, explicitement** | porté pour les écrans participant et administrateur ; les écrans téléphone créés par les epics 1 et 2 ne sont pas nommés (S5) |
| C8 moins de 5 minutes en recette | epics 2 et 3 | implicite (S6) ; dépend du déclenchement choisi (A2) |
| **C9 recette sur appareils avant chaque sortie** | **aucun** : l'epic 1 fournit seulement « l'outillage de recette » | **non porté (A1)** |
| **C10 relance, rattrapage 24 h, pas d'alerte d'échec** | rattrapage de 24 h : **epic 3, explicitement** ; relance générale : epic 2, cité seulement dans le `needs` de l'epic 3 | partiellement porté (F4) |
| C11 Vercel et Neon | epics 2 et 3 | touch point sans propriétaire nommé (F6) |
| C12 données existantes valides | epic 5, explicitement ; epic 1 pour R19 | conforme |
| C13 deux versions | epics 5 et 6 marqués V2 ; epics 1 à 4 sans mention | F5 |
| C14 aucune fonction de mesure | tous | conforme |
| C15 données, abonnement par appareil | epic 2 | conforme |

## Graphe des dépendances

Arêtes : 2→1, 3→2, 3→1, 4→1, 4→2, 5→2, 5→3, 6→4.

Paires sans chemin de dépendance : (3,4), (3,6), (4,5), (5,6). Dans le code, trois de ces paires partagent des fichiers : S2 pour (3,4) et (3,6), S3 pour (4,5), S4 pour (5,6).

Chaque `after` correspond à un vrai prérequis ou à un partage de code : application installée et adresses (epic 1), abonnements et envoi (epic 2), déclencheurs dans les routes `publish` et `declarations` que l'epic 5 modifie, navigation du bas (epic 4).

## Constats

### fix

**F1. Le socle n'est pas désigné comme « premières stories » de l'epic 1.** (Tree, point a)
- Constat : la description de l'epic 1 se termine par « Socle de l'initiative : manifeste, icônes, viewport, outillage de recette. » Rien n'indique que le socle ouvre l'epic, ce que la règle exige quand aucun epic de socle n'est prévu.
- Correction : écrire « Ses premières stories posent le socle de l'initiative : manifeste, icônes, viewport et outillage de recette sur appareils. » À l'écriture de l'epic 1, consigner une ligne `Decision:` datée qui place le socle dans ses premières stories.

**F2. Les passages de relais ne figurent que dans les `needs`, pas dans les descriptions.** (Dependencies, Handoffs)
- Constat : seule la paire 2 → 3 est écrite des deux côtés (« Fournit l'abonnement et l'envoi que l'epic 3 réutilise » et « Réutilise l'abonnement et l'envoi de l'epic 2 »). Les autres relais sont absents des descriptions.
- Correction : ajouter une phrase par epic.

| Epic | Phrase à ajouter |
|---|---|
| 1 | « Fournit aux epics 2, 3 et 4 l'adresse propre de chaque section et de chaque mois, le retour à cette adresse après reconnexion et la détection de l'application installée. » |
| 2 | « S'appuie sur l'application installée et l'adresse du planning d'un mois (epic 1) ; fournit à l'epic 4 le réglage par appareil à placer dans la navigation du bas, et à l'epic 5 le déclenchement par publication qu'il doit conserver. » |
| 3 | « S'appuie sur les adresses de la déclaration et du planning d'un mois (epic 1) ; fournit à l'epic 5 le déclenchement de l'alerte de conflit qu'il doit conserver. » |
| 4 | « S'appuie sur les adresses de l'epic 1 et place le réglage des notifications de l'epic 2 ; fournit à l'epic 6 la navigation du bas et la présentation du planning sur téléphone. » |
| 5 | « Conserve les déclenchements de la notification de publication (epic 2) et de l'alerte de conflit (epic 3). » |
| 6 | « S'appuie sur la navigation du bas et la présentation du planning sur téléphone de l'epic 4. » |

Si S2, S3 ou S4 sont acceptés, compléter ces phrases avec les nouveaux relais.

**F3. Il manque l'adresse du planning dans le `needs` de l'epic 3 sur l'epic 1.** (Dependencies, Needs)
- Constat : R14 ouvre « le planning du mois avec la tâche en conflit signalée », mais le `needs` ne cite que « l'adresse propre de la déclaration d'un mois ».
- Correction : `needs = "les adresses propres de la déclaration et du planning d'un mois"`.

**F4. La relance générale (C10) n'est pas écrite dans l'epic qui la fournit.**
- Constat : l'epic 3 attend de l'epic 2 « l'envoi avec relance », mais la description de l'epic 2 ne parle ni de relance ni de doublon toléré. Elle ne dit pas non plus qu'aucune alerte d'échec ne part vers l'administrateur.
- Correction : ajouter à l'epic 2 « Chaque envoi en échec est relancé, un doublon étant préféré à une perte, sans alerte à l'administrateur pour un envoi non parti (C10). » Le rattrapage limité à 24 heures reste dans l'epic 3.

**F5. La version des epics 1 à 4 n'est pas indiquée.** (C13)
- Constat : les epics 5 et 6 commencent par « Version 2 : ». Les epics 1 à 4 ne portent aucune mention, alors que livraison.md les place en V1.
- Correction : préfixer leurs descriptions par « Version 1 : ».

**F6. Les Boundaries de l'initiative sont antérieures au découpage.** (Tree : unités touchées et propriétaires)
- Constat : « Touch point: session et connexion » et « Touch point: déclaration et planning » sont en réalité modifiés par des epics, et un touch point se limite à consommer ou configurer. Les epics concernés : R4, R19 et R17 pour la session ; déclencheurs et R9 pour le planning. La première ligne dit aussi « aucun epic n'est encore approuvé ». Le parcours transverse « sera réparti entre les epics après validation du découpage ».
- Correction, une fois le découpage approuvé :
  - session et connexion : périmètre des epics 1 (R3, R4, R19) et 2 (R17) ;
  - déclaration et planning : périmètre des epics 2 (déclenchement à la publication), 3 (déclenchement de l'alerte) et 5 (R9, stockage de la version publiée), sans changer les règles métier ;
  - touch point services de navigateur, Vercel et Neon : propriétaires epics 2 et 3, moyens fixés par la maison retenue en A2 ;
  - parcours transverse : installation (1), abonnement (2), événement (2 pour la publication, 3 pour le rappel et le conflit), puis ouverture après contrôle de session et de rôle (1, vérifiée par 2 et 3).

### suggest

**S1. R4 et R15 sont partagées sans répartition.** (Tree, exigences partagées ; Dependencies, Needs)
- R4 exige le retour à l'écran visé « notamment depuis une notification ». Les notifications n'existent qu'à partir de l'epic 2, donc l'epic 1 ne peut pas exécuter ce contrôle.
  - Proposition : l'epic 1 livre le retour à toute adresse interne contrôlée après reconnexion, vérifié par un lien direct ouvert avec une session expirée.
  - Les epics 2 (publication) et 3 (rappel, conflit) vérifient le parcours depuis leurs notifications. C'est ce que demande le Done when n° 2 : « y compris après reconnexion ».
- R15 (réception application fermée sur Android, iPhone et ordinateur) n'est citée que par l'epic 2, mais vaut aussi pour le rappel et l'alerte.
  - Proposition : l'epic 2 livre le canal et le vérifie pour la publication ; l'epic 3 vérifie la réception de ses deux types sur les trois plateformes.
- Raison : la règle demande de dire quelle part chaque epic livre, et le contrôle de chaque part doit pouvoir s'exécuter dans l'epic qui la porte.

**S2. Collision possible entre les epics 3 et 4, et entre les epics 3 et 6, sans chemin de dépendance.** (Dependencies, Collisions)
- Si le « signalement de la tâche en conflit » à l'ouverture depuis l'alerte (R14) passe par l'adresse et la vue planning, il modifie `PlanningCalendar.jsx`, `Workspace.jsx` et peut-être `usePlanning.js`. L'epic 4 refait ces fichiers pour le téléphone, et l'epic 6 la vue administrateur.
- Proposition, au choix :
  - ajouter `{ epic = 3, needs = "le signalement de la tâche en conflit à l'ouverture du planning du mois" }` dans le `after` de l'epic 4 (l'epic 6 en hérite par l'epic 4) ;
  - ou écrire dans l'epic 3 qu'il réutilise le signalement existant (« Disponibilité à revoir », avis de conflit) sans toucher à la vue planning.
- Raison : les deux epics partagent des fichiers sans chemin entre eux. Si A1 retient l'epic 4 pour la recette V1, l'`after` sur l'epic 3 devient de toute façon nécessaire.

**S3. Collision entre les epics 4 et 5, sans chemin de dépendance.** (Dependencies, Collisions)
- L'epic 5 change ce que voit le participant : la réponse de `src/app/api/planning/route.js`, le message « Le planning est en préparation » de `Workspace.jsx` (condition `!admin && !data.published`) et les données de `usePlanning.js`. L'epic 4 refait les mêmes écrans et hooks (R7, R16).
- Proposition : ajouter `{ epic = 4, needs = "l'écran planning du participant sur téléphone et son actualisation au retour" }` dans le `after` de l'epic 5.
- Raison : les fichiers sont partagés. Comme la V2 suit la V1, l'ajout ne retarde rien.

**S4. Collision entre les epics 5 et 6, sans chemin de dépendance.** (Dependencies, Collisions)
- L'epic 5 change l'état brouillon ou publié côté administrateur : bouton de publication désactivé par `data?.published`, indicateur « Publié/Brouillon », routes `publish` et `planning`. L'epic 6 doit offrir sur téléphone « les mêmes actions que sur ordinateur » dans `Workspace.jsx` et `MonthBar.jsx`.
- Proposition : ajouter `{ epic = 5, needs = "les actions de publication et l'état brouillon/publié après conservation de la version publiée" }` dans le `after` de l'epic 6, ou l'inverse avec une justification.
- Raison : les fichiers sont partagés, et R8 doit suivre les actions de bureau telles que l'epic 5 les modifie.

**S5. C6 et C7 ne visent pas tous les écrans concernés.** (point c)
- L'epic 4 porte C6 et C7 pour les écrans participant et la barre du bas. Aucun epic ne nomme le contrôle à 360 px et 44 px des écrans téléphone créés en V1 par les epics 1 et 2 : reconnexion, mot de passe provisoire et réinitialisation, aide d'installation, explication et réglage des notifications. L'epic 6 ne rappelle pas C6 pour les écrans administrateur qu'il refait.
- Proposition :
  - epic 4 : « le contrôle 360 px et 44 × 44 px couvre aussi les écrans téléphone ajoutés par les epics 1 et 2 » ;
  - epic 6 : « en conservant des éléments tactiles d'au moins 44 × 44 px (C6) ».
- Raison : C6 vise « tous les écrans téléphone dès la V1 ». L'epic 4 attend déjà les epics 1 et 2, il peut donc faire ce contrôle.

**S6. Plusieurs contraintes ne sont portées qu'implicitement : C1, C2, C4, C5, C8.**
- Proposition :
  - epic 1 : « session de sept jours inchangée (C1) ; retour vers une destination interne contrôlée, identité et rôle revérifiés (C4) » ;
  - epic 2 : « une seule notification par publication (C2) » ;
  - epics 2 et 3 : « texte limité au type et au mois, plus le participant et le jour pour le conflit (C5) ; délai nominal inférieur à 5 minutes mesuré en recette (C8) ».
- Raison : chaque contrainte doit avoir un epic responsable identifiable. Le contrôle Set de chaque epic en aura besoin.

### ask

**A1. Aucun epic ne porte la recette C9.** (point c)
- Constat : l'epic 1 fournit « l'outillage de recette », mais aucun epic ne porte la recette sur de vrais iPhone et Android avant chaque sortie (ouverte, arrière-plan et fermée ; session valide et expirée ; navigateur fonctionnel), ni la revérification des faits plateforme. Le Done when n° 3 de l'initiative n'a donc pas de responsable.
- Question : la livraison en production de chaque epic V1 est-elle une « sortie » soumise à la recette C9 complète, ou seules la fin de la V1 et celle de la V2 le sont-elles ?
- Option par défaut :
  - chaque epic éprouve sur appareils ce qu'il livre ;
  - l'epic 4 porte la recette complète et la revérification avant la sortie V1, ce qui demande l'epic 3 dans son `after` (voir S2) ;
  - l'epic 6 porte celles de la V2, ce qui demande l'epic 5 dans son `after` (voir S4).
- Autre option : une entrée de sortie dédiée par version.

**A2. Plusieurs décisions partagées n'ont pas de maison.** (Tree ; point b, constat sans arbitrage)

| Décision | Epics qui l'adoptent | Situation dans le brouillon |
|---|---|---|
| Adresse propre de chaque section et mois, destination de retour contrôlée, paramètre de la tâche en conflit | 1, 2, 3, 4, 6 | Écrite dans la description de l'epic 1, qui ouvre l'initiative. Conforme si elle devient une entrée d'ouverture de l'epic 1 que les autres épinglent. |
| Forme du service worker (`public/sw.js` ou fichier du bundler), clés VAPID (variables Vercel), bibliothèque d'envoi (`web-push` 4.0.0 en modules ES, runtime Node) | 2, 3 | Implicitement dans l'epic 2, qui n'est pas l'epic d'ouverture : **non conforme en l'état**. |
| Modèle des abonnements (ligne par `endpoint`, réconciliation, invalidation sur 410, désabonnement à la déconnexion et au changement de compte) et reprise des envois (outbox, Cron ou Queues, idempotence, relance, fenêtre de 24 h, fréquence compatible avec C8) | 2, 3, 5 (écriture dans la transaction de publication) | Implicitement dans l'epic 2 : **non conforme en l'état**. Le premier epic qui en a besoin, l'epic 2, posséderait aussi la configuration planifiée (`vercel.json`, absent aujourd'hui). |

- À savoir avant de répondre :
  - `livraison.md` (dernier paragraphe) et la Boundary « services de navigateur » confient déjà VAPID, le service worker, le stockage des abonnements, la reprise et le déclenchement planifié à l'architecture.
  - Il n'existe encore aucun document d'architecture de l'initiative. `docs/ARCHITECTURE.md` décrit l'application actuelle et ne figure pas dans `companions:`.
- Question : ces décisions vont-elles dans une architecture ou dans des entrées de l'epic 1 que les autres attendent ?
  - Architecture : `bmad-architecture` avant le découpage de l'epic 2, document ajouté à `companions:`, epics citant ses sections.
  - Entrées d'ouverture de l'epic 1 : les epics 2, 3 et 5 les attendent, et `livraison.md` est à amender.

**A3. Les icônes de `public/` sont-elles celles de D3 ?** (Dependencies, Needs)
- Constat : l'epic 1 dépend d'une entrée fournie par le porteur du projet, l'icône (D3, Done when n° 6). `public/` contient déjà trois fichiers non suivis par git : `planing-app.png` (1254 × 1254, fond opaque), `icone-notif.png` (1254 × 1254, monochrome) et `logo-web.png`.
- Question : sont-ce les fichiers définitifs ?
  - Si oui, l'entrée de l'epic 1 est disponible, `icone-notif.png` devient une entrée de l'epic 2, et la mention « fichier encore attendu » de D3 et de livraison.md est périmée.
  - Sinon, l'epic 1 doit nommer cette livraison comme prérequis réalisé par le porteur du projet.

**A4. Interface entre R19 et R17 non définie.** (Dependencies, Handoffs)
- Constat : la réinitialisation par l'administrateur (epic 1) révoque toutes les sessions du compte, selon `docs/ARCHITECTURE.md`. Les règles d'abonnement (epic 2) distinguent la déconnexion, qui coupe les notifications, de l'expiration, qui les garde. Aucun des deux epics ne dit ce que la réinitialisation fait aux abonnements du participant.
- Question : après une réinitialisation, les appareils du participant gardent-ils leurs notifications, comme après une expiration, pour que le rappel du 27 arrive ? Ou sont-ils coupés, comme après une déconnexion ?

**A5. Orthographe du nom sous l'icône.** (hors Tree et Dependencies)
- Constat : R1, D3 et le Done when n° 6 fixent « exactement « planning serien » », alors que le produit s'appelle Planning Serein. La réponse d'origine contient d'autres fautes de frappe.
- Question : confirmer « planning serien » ou corriger en « planning serein » avant d'intégrer le manifeste dans l'epic 1.

## Points conformes

- Toutes les exigences R1 à R19 ont un epic responsable, et la répartition V1/V2 correspond à livraison.md.
- Chaque `after` nomme ce qu'il attend, vise un epic antérieur, et ne se contente pas de répéter l'ordre. `tickets.py status` ne signale ni cycle ni `order_conflict`.
- Les ressources partagées sont possédées par le premier epic qui en a besoin :
  - epic 1 : manifeste, icônes, viewport, outillage de recette, adresses ;
  - epic 2 : service worker, clés, abonnements, envoi ;
  - les autres epics attendent ces propriétaires.
- Les fichiers partagés sont modifiés dans l'ordre d'un chemin de dépendance :
  - schéma Prisma : 1, 2, 3, 5 ;
  - `next.config.mjs` (CSP) et `layout.jsx` : 1, 2 ;
  - `Sidebar.jsx` et `Workspace.jsx` : 1, 2, 4 ;
  - `TeamTable.jsx` : 1, 4, 6 ;
  - routes de connexion et de déconnexion : 1, 2 ;
  - `publish` et `declarations` : 2 et 3, puis 5.
- Seuls les fichiers tickets.toml et le présent rapport se trouvent dans `tickets/` ; aucun fichier d'epic n'est écrit.
- Observation, non comptée : l'epic 2 place d'abord le réglage des notifications dans la navigation actuelle, puis l'epic 4 le déplace dans la barre du bas. Construire l'epic 4 avant l'epic 2 éviterait ce déplacement, mais retarderait les notifications. C'est un choix d'ordre, pas un défaut.
