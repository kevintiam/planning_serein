---
title: "PRD : Version mobile PWA"
template: prd
version: 1.1.0
status: final
created: "2026-11-22"
updated: "2026-11-23"
---

# PRD : Version mobile PWA

## Table of Contents

- [Document purpose](#document-purpose) : lecteurs, entrées (ticket, recherche sur le code, recherche technique).
- [Vision](#vision) : application ouverte d'un geste, barre d'icônes, notifications.
- [Users and journeys](#users-and-journeys) : participants, administrateur ; UJ-1 rappel et déclaration, UJ-2 planning mis à jour, UJ-3 alerte de conflit, UJ-4 installation.
- [Glossary](#glossary) : indisponibilité, déclaration, tâche, planning, version publiée, conflit, notification, abonnement, session.
- [Features and requirements](#features-and-requirements) : installation FR-1 à FR-4, FR-19 ; navigation et écrans FR-5 à FR-8, FR-16, FR-18 ; version publiée FR-9 ; abonnement FR-10, FR-11, FR-17 ; envoi FR-12 à FR-15.
- [Rules](#rules) : session de 7 jours, une notification par publication, navigateur, droits, texte minimal ; RULE-1 à RULE-5.
- [Non-goals](#non-goals) : stores, hors ligne, autres équipes, e-mail et SMS, aide Android, ordinateur, mot de passe, règles du planning.
- [MVP scope](#mvp-scope) : version 1 (participants, notifications), version 2 (administrateur sur téléphone, FR-9), limites acceptées.
- [Success metrics](#success-metrics) : installation, abonnement, déclarations, plaintes sur le lien ; SM-1 à SM-4, contre-indicateurs.
- [Quality and constraints](#quality-and-constraints) : 44 px, 360 px, 5 minutes, recette sur appareils, doublons ; RULE-6 à RULE-10.
- [Change boundary](#change-boundary) : ce qui reste, change, s'ajoute, ne doit pas changer.
- [Integrations and operations](#integrations-and-operations) : services de notification, envoi planifié, hébergement.
- [Data and compliance](#data-and-compliance) : Ottawa, données personnelles, loi applicable.
- [Decisions](#decisions) : choix retenus et options écartées.
- [Open questions](#open-questions) : loi applicable, toucher sur iPhone, envoi manqué, icône ; OQ-1 à OQ-4.

## Document purpose

Ce PRD fixe ce que la version mobile de Planning Serein doit permettre : le problème, le résultat attendu, les capacités, les règles et les limites. Il ne décrit ni les écrans ni l'architecture.

**Lecteurs**
- Sofia (`bmad-agent-po`), qui en tirera les exigences de l'initiative.
- L'architecte et ceux qui construisent, qui s'appuieront sur les exigences de Sofia : le porteur du projet, avec des agents IA.

**Entrées, sans les répéter ici**
- Le ticket d'initiative : `_bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md`.
- L'état actuel de l'application, au commit d8094b8 : `_bmad-output/initiative-pwa-mobile/research-app-shell-and-client-data-flow/research-app-shell-and-client-data-flow.md`.
- Ce qu'exigent l'installation et les notifications push avec Next.js 16 (novembre 2026) : `_bmad-output/initiative-pwa-mobile/research-pwa-install-and-web-push-for-nextjs-16/research-pwa-install-and-web-push-for-nextjs-16.md`.


## Vision

Planning Serein devient une application qu'on ouvre d'un geste depuis l'écran d'accueil de son téléphone, et qui se comporte comme une application faite par des professionnels : plein écran, une barre d'icônes en bas, et tout tient dans l'écran.

Les participants n'ont plus à « aller rechercher le lien pour se connecter ». Ils indiquent leurs indisponibilités à n'importe quel moment et de n'importe où, en toute simplicité, et l'application les prévient : un rappel le 27 de chaque mois, puis une notification à chaque publication du planning. Pendant que l'administrateur retouche le planning, ils continuent de voir la dernière version publiée.

L'administrateur prépare et corrige le planning sur son téléphone comme sur un ordinateur. Il est prévenu dès qu'une indisponibilité entre en conflit avec une tâche publiée, au lieu de le découvrir par hasard. L'application reste un outil interne à l'équipe, prêt à suivre sa croissance.


## Users and journeys

**Pour qui**
- **Les participants** déclarent chaque mois leurs jours indisponibles et consultent le planning. Aujourd'hui, ils se servent surtout de leur téléphone et se plaignent de devoir « aller rechercher le lien pour se connecter ».
- **L'administrateur**, un seul aujourd'hui, construit et publie le planning mensuel.
- **Taille** : une petite équipe pour l'instant, qui peut s'agrandir.
- **Hors public** : l'application reste à usage interne ; elle n'est pas proposée à d'autres équipes.

**UJ-1. Alex remplit ses indisponibilités, où qu'il soit.**
Alex, participant, a installé l'application sur son téléphone. Il ne l'ouvre guère qu'en fin de mois, si bien que sa session de 7 jours a le plus souvent expiré.
1. Le 27 du mois à 9 h, une notification apparaît sur son écran verrouillé : il doit indiquer ses indisponibilités du mois suivant. Tous les participants la reçoivent, l'administrateur non.
2. Il la touche. Sa session a le plus souvent expiré : il se reconnecte dans l'application, puis arrive directement sur le calendrier du mois suivant.
3. Il touche les jours où il n'est pas disponible. Le mois tient dans la largeur de l'écran, sans défilement de côté.
4. Il touche « Valider le mois », et l'application confirme que sa déclaration est validée.

- **Le moment où il y gagne :** c'est fait en quelques instants, depuis la notification, sans avoir cherché de lien.
- **Variante :** à n'importe quel autre moment, il ouvre l'application depuis son icône et touche « Mes disponibilités » dans la barre du bas.
- **Si ça échoue :** il a oublié son mot de passe, qu'il ne tape qu'une fois par mois ; il le demande à l'administrateur, qui le réinitialise depuis l'application (FR-19).
- **Réalisé par :** FR-3, FR-4, FR-5, FR-6, FR-12, FR-15, FR-16, FR-19.

**UJ-2. Alex apprend que le planning a changé.**
Alex a l'application installée et une session de moins de 7 jours.
1. L'administrateur a retouché le planning de décembre. Pendant ce temps, Alex voyait toujours la dernière version publiée, jamais un planning vide ou à moitié modifié (version 2 ; en version 1, le planning est masqué pendant les retouches, voir « MVP scope »).
2. L'administrateur republie. Tous les utilisateurs, sauf l'administrateur qui en est l'auteur, reçoivent « Le planning de décembre a été mis à jour » ; pour une première publication, « Le planning de décembre est publié ».
3. Alex touche la notification : l'application s'ouvre sur le planning de décembre, sans connexion à refaire.
4. Il voit ses tâches du mois.

- **Le moment où il y gagne :** il connaît son planning à jour sans demander à personne.
- **Si ça échoue :** sa session a expiré ; il se reconnecte et arrive sur le planning.
- **Réalisé par :** FR-4, FR-7, FR-9, FR-13, FR-15, FR-16.

**UJ-3. L'administrateur apprend un conflit sans ouvrir l'application.**
Sam, l'administrateur (prénom donné pour le récit), a publié le planning de décembre.
1. Alex se déclare indisponible le 12, jour où il a une tâche. Le mois repasse en brouillon pour l'administrateur ; les participants gardent la version publiée (version 2 ; en version 1, ils ne voient plus le planning jusqu'à sa republication).
2. Sam reçoit : « Alex s'est déclaré indisponible le 12 : le planning de décembre est à revoir ».
3. Il touche la notification : l'application s'ouvre sur le planning de décembre, la tâche en conflit signalée.
4. Il réattribue la tâche et republie, depuis un ordinateur en version 1, ou aussi depuis son téléphone en version 2 ; l'équipe reçoit la mise à jour (UJ-2).

- **Le moment où il y gagne :** le conflit est réglé le jour même, au lieu d'être découvert par hasard.
- **Réalisé par :** FR-8, FR-9, FR-14, FR-15.

**UJ-4. Alex installe l'application et ne cherche plus jamais le lien.**
Alex vient de créer son compte avec le code d'invitation de Sam, depuis le navigateur de son téléphone.
1. L'application lui propose de l'installer sur son écran d'accueil : un bouton « Installer » sur Android ; sur iPhone, où l'installation n'est jamais automatique, une courte aide qui montre les étapes du menu Partager.
2. Il installe ; l'icône Planning Serein apparaît sur son écran d'accueil. Il l'ouvre : il est déjà connecté.
3. À cette première ouverture, l'application explique à quoi servent les notifications (le rappel du 27, les plannings publiés) et propose de les activer. Il touche le bouton, puis accepte la demande du téléphone.

- **Le moment où il y gagne :** désormais, il ouvre l'application d'un geste, depuis l'icône.
- **Si ça échoue :** il refuse les notifications ; l'application fonctionne quand même, et il pourra les activer plus tard.
- **Réalisé par :** FR-1, FR-2, FR-3, FR-10, FR-11.

## Glossary

- **Équipe** : les utilisateurs qui partagent un planning : un administrateur, des participants, et un code d'invitation.
- **Utilisateur** : toute personne qui a un compte, administrateur ou participant.
- **Administrateur** : l'utilisateur qui construit, corrige et publie le planning de l'équipe. Il ne déclare pas d'indisponibilités.
- **Participant** : l'utilisateur qui déclare ses indisponibilités et reçoit des tâches.
- **Code d'invitation** : le code que l'administrateur transmet pour qu'un participant crée son compte ; en générer un nouveau invalide l'ancien.
- **Mois** : l'unité du planning et des déclarations, par exemple décembre 2026.
- **Indisponibilité** : un jour d'un mois où un participant n'est pas disponible.
- **Déclaration** : l'ensemble des indisponibilités d'un participant pour un mois. Elle est en brouillon tant qu'il ne l'a pas validée, puis validée.
- **Tâche** : un créneau d'un jour donné (heure de début, heure de fin, intitulé) attribué à un participant.
- **Planning** : l'ensemble des tâches de l'équipe pour un mois. Il est en brouillon ou publié ; une modification de l'administrateur ou une déclaration en conflit le remet en brouillon.
- **Publication** : l'action de l'administrateur qui rend le planning d'un mois visible aux participants.
- **Version publiée** : le dernier planning publié d'un mois, que les participants voient pendant que l'administrateur en prépare une nouvelle.
- **Conflit** : une tâche attribuée un jour où son participant s'est déclaré indisponible.
- **Application installée** : Planning Serein ajoutée à l'écran d'accueil d'un téléphone, ouverte en plein écran depuis son icône.
- **Notification** : un message qui apparaît sur le téléphone, même application fermée. Il y en a trois sortes : le rappel mensuel, la notification de publication et l'alerte de conflit.
- **Rappel mensuel** : la notification du 27 qui invite les participants à déclarer leurs indisponibilités du mois suivant (FR-12).
- **Abonnement aux notifications** : l'accord d'un utilisateur pour recevoir des notifications sur un appareil donné. Un utilisateur peut en avoir un par appareil ; un appareil n'est abonné que pour un seul compte à la fois.
- **Session** : la période pendant laquelle un utilisateur reste connecté sans retaper ses identifiants : 7 jours fixes, sans renouvellement.


## Features and requirements

Chaque fonctionnalité deviendra probablement un epic. Elles sont rangées dans l'ordre où elles dépendent les unes des autres.

### 1. Application installable
Réalise UJ-4, et la reconnexion d'UJ-1 et d'UJ-2.
- **FR-1.** Un utilisateur peut installer l'application sur l'écran d'accueil d'un téléphone Android (Chrome) ou d'un iPhone, puis l'ouvrir en plein écran depuis son icône.
- **FR-2.** Un utilisateur qui n'a pas encore installé l'application voit comment le faire : un bouton là où le navigateur le permet, une aide pas à pas sur iPhone. Cette aide n'apparaît plus une fois l'application installée.
- **FR-3.** Sur iPhone et sur Android (Chrome), un utilisateur connecté dans son navigateur au moment de l'installation ouvre l'application installée sans se reconnecter, tant que sa session est valide.
- **FR-4.** Un utilisateur dont la session a expiré se reconnecte dans l'application, puis arrive sur l'écran qu'il voulait ouvrir, par exemple celui qu'indiquait une notification.
- **FR-19.** L'administrateur peut réinitialiser depuis l'application le mot de passe d'un participant, sans e-mail, par exemple avec un mot de passe provisoire que le participant remplace à sa connexion suivante.

### 2. Navigation et écrans adaptés au téléphone
Réalise UJ-1, UJ-2 et UJ-3.
- **FR-5.** Sur téléphone, l'utilisateur passe d'une section à l'autre par une barre d'icônes fixée en bas de l'écran, qui montre les sections de son rôle.
- **FR-6.** Un participant peut déclarer puis valider ses indisponibilités d'un mois sur téléphone, sans défilement horizontal (RULE-7) ; le défilement vertical est permis.
- **FR-7.** Un participant peut consulter le planning publié d'un mois sur téléphone, sans défilement horizontal (RULE-7).
- **FR-8.** L'administrateur peut consulter, préparer, corriger et publier le planning d'un mois sur téléphone, avec les mêmes actions que sur ordinateur, sans défilement horizontal (RULE-7).
- **FR-16.** Quand l'utilisateur revient dans l'application, l'écran affiché se met à jour ; chaque message d'erreur propose de réessayer depuis l'application, qui n'a pas de bouton « recharger ».
- **FR-18.** L'administrateur peut consulter l'écran « Mon équipe » sur téléphone, sans défilement horizontal (RULE-7). Besoin : un administrateur qui travaille partout.

### 3. Version publiée conservée pendant les retouches
Réalise UJ-2 et UJ-3. Change le fonctionnement actuel (voir « Change boundary »).
- **FR-9.** Pendant que l'administrateur modifie un planning déjà publié, ou qu'un conflit le remet en brouillon, les participants continuent de voir la dernière version publiée, jusqu'à la publication suivante.

### 4. Abonnement aux notifications
Réalise UJ-4.
- **FR-10.** À la première ouverture de l'application installée, l'utilisateur voit à quoi servent les notifications et peut les activer d'un bouton. S'il refuse, l'application fonctionne normalement.
- **FR-11.** Un utilisateur peut activer ou désactiver plus tard les notifications depuis l'application, pour chacun de ses appareils, téléphone ou ordinateur.
- **FR-17.** Quand un autre compte se connecte sur un appareil abonné, l'abonnement de l'ancien compte s'arrête ; le nouveau compte ne reçoit de notifications qu'après les avoir activées lui-même. Après une déconnexion, l'appareil ne reçoit plus les notifications de ce compte ; l'expiration de la session, elle, ne les coupe pas, pour que le rappel du 27 arrive. Cas visé : un téléphone prêté ou partagé.

### 5. Envoi des notifications
Réalise UJ-1, UJ-2 et UJ-3.
- **FR-12.** Le 27 de chaque mois à 9 h, heure d'Ottawa, tous les participants abonnés reçoivent le rappel mensuel pour le mois suivant, qu'ils aient validé ou non. Le toucher ouvre la déclaration de ce mois.
- **FR-13.** À chaque publication d'un planning, première ou suivante, tous les utilisateurs abonnés, sauf l'auteur de la publication, reçoivent une notification. La toucher ouvre le planning de ce mois.
- **FR-14.** Quand une déclaration crée un conflit avec le planning publié, l'administrateur reçoit une alerte qui nomme le participant et le jour. La toucher ouvre le planning du mois, avec la tâche en conflit signalée.
- **FR-15.** Les notifications arrivent application fermée : sur Android (Chrome), sur iPhone une fois l'application installée, et sur ordinateur.


## Rules

- **RULE-1.** La session reste fixe à 7 jours, sans renouvellement, dans le navigateur comme dans l'application installée. Au-delà, l'utilisateur se reconnecte (FR-4).
- **RULE-2.** Les notifications de publication partent une fois par publication, jamais à chaque modification ni à chaque remise en brouillon.
- **RULE-3.** Installer l'application n'est jamais obligatoire : tout ce qui se fait aujourd'hui dans le navigateur continue de fonctionner dans le navigateur.
- **RULE-4.** Toucher une notification ouvre un écran mais ne donne aucun droit : l'application vérifie l'identité et le rôle comme pour toute autre visite.
- **RULE-5.** Le texte d'une notification se limite au nécessaire, car il s'affiche sur l'écran verrouillé : le type, le mois et, pour l'alerte de conflit, le nom du participant et le jour.


## Non-goals

- **Pas de publication dans l'App Store ni dans le Play Store** : l'application s'installe depuis le navigateur ; une application native serait un autre projet, avec des comptes développeur et la validation d'Apple.
- **Pas de mode hors ligne** : ni consultation ni saisie sans réseau.
- **Pas d'ouverture à d'autres équipes, ni de vente** : l'outil reste interne.
- **Pas de notifications par e-mail ni par SMS** : seulement des notifications push.
- **Pas d'aide à l'installation sur les navigateurs Android qui n'offrent pas de bouton** : l'aide pas à pas est réservée à l'iPhone (FR-2).
- **Pas d'installation sur ordinateur** : on y utilise le navigateur, où les notifications arrivent aussi (FR-15).
- **Pas de réinitialisation du mot de passe par e-mail ni en libre-service** : c'est l'administrateur qui la fait depuis l'application (FR-19).
- **Pas de changement des règles du planning** (attribution des tâches, détection des conflits), hormis la version publiée conservée (FR-9).


## MVP scope

Aucune date précise n'est fixée.

**Version 1 : ce qui règle le problème des participants**
- L'application installable (FR-1 à FR-4) et la réinitialisation d'un mot de passe oublié par l'administrateur (FR-19).
- La barre d'icônes en bas, les écrans des participants sur téléphone et leur mise à jour (FR-5 à FR-7, FR-16).
- L'abonnement aux notifications (FR-10, FR-11, FR-17), proposé à tous, administrateur compris.
- Le rappel du 27, la notification à chaque publication et l'alerte de conflit pour l'administrateur (FR-12 à FR-14), sur téléphone comme sur ordinateur (FR-15).

**Version 2 : l'administrateur sur téléphone et la version publiée**
- Le planning et « Mon équipe » sur téléphone pour l'administrateur (FR-8, FR-18). D'ici là, il travaille sur ordinateur ; sur téléphone, ses écrans ont déjà la barre du bas et des boutons de 44 px (FR-5, RULE-6).
- La version publiée conservée pendant les retouches (FR-9) : elle change la façon dont le planning est stocké.

Jusqu'à la version 2, deux limites sont acceptées :
- un planning retouché redevient invisible aux participants jusqu'à sa republication, comme aujourd'hui ;
- une déclaration en conflit remet aussi le planning publié en brouillon et le masque aux participants ; l'administrateur en est averti (FR-14) et corrige depuis son ordinateur.

**Hors périmètre** : voir « Non-goals ».


## Success metrics

L'objectif principal est SM-4 : que plus personne ne se plaigne de devoir chercher le lien.

Le porteur du projet mesure lui-même les quatre indicateurs auprès de l'équipe ; l'application n'a pas de fonction de mesure.

- **SM-1. Participants qui ont installé l'application.** Aujourd'hui : 0. Cible : tous, un mois après la sortie de la version 1. Valide FR-1 à FR-3.
- **SM-2. Participants abonnés aux notifications.** Aujourd'hui : 0. Cible : tous, un mois après la sortie. Valide FR-10 et FR-11.
- **SM-3. Participants qui ont validé leur déclaration avant le 1er du mois déclaré.** Aujourd'hui : inconnu. Cible : tous. Valide FR-6 et FR-12.
- **SM-4. Plaintes sur le fait d'« aller rechercher le lien pour se connecter ».** Cible : plus aucune, sur le premier cycle mensuel complet après la sortie de la version 1. Valide FR-1 à FR-5.

**Contre-indicateurs**
- Les participants qui désactivent les notifications ; ils équilibrent SM-2 et RULE-2.
- Les plaintes sur la reconnexion ; elles équilibrent SM-4 et RULE-1.


## Quality and constraints

Ces règles traduisent « une application développée par des professionnels » en seuils vérifiables.

- **RULE-6.** Dès la version 1, sur tous les écrans du téléphone, administrateur compris, tout élément qu'on touche (bouton, jour du calendrier, icône de la barre du bas) mesure au moins 44 × 44 px. Aujourd'hui, la plupart font 32 à 40 px, et « Retirer » n'est qu'un lien texte.
- **RULE-7.** Les écrans adaptés au téléphone par chaque version s'affichent à partir de 360 px de large sans aucun défilement horizontal, ni de la page ni d'un cadre.
- **RULE-8.** Une notification arrive moins de 5 minutes après l'événement qui la déclenche : la publication, la déclaration en conflit, ou 9 h le 27 pour le rappel. Ce délai se mesure pendant les essais de RULE-9.
- **RULE-9.** Une version ne sort qu'après un essai sur de vrais iPhone et Android (Chrome) : application ouverte, en arrière-plan et fermée ; session valide puis expirée ; navigateur toujours fonctionnel (RULE-3). Les faits sur les plateformes tirés de la recherche technique, qui vieillissent en un mois, sont revérifiés avant chaque sortie.
- **RULE-10.** Un envoi en échec est relancé : un doublon vaut mieux qu'une notification perdue. RULE-2 porte sur le déclenchement, pas sur la livraison.

**Plateformes.** L'équipe utilise des iPhone et des Android, avec Chrome. Les notifications s'éprouvent aussi sur ordinateur (FR-15).


## Change boundary

- **Reste tel quel** : l'usage dans le navigateur (RULE-3) ; les rôles, le code d'invitation et la création de compte ; la session de 7 jours (RULE-1) ; les règles du planning (attribution des tâches, détection des conflits, validation des déclarations, fermeture des mois terminés).
- **Change**
  - Sur téléphone, la barre d'icônes en bas remplace la rangée d'onglets (FR-5), et les éléments à toucher grandissent (RULE-6).
  - La connexion ramène à l'écran visé (FR-4), et non plus toujours à l'accueil de l'espace.
  - Les écrans des participants s'adaptent au téléphone et se mettent à jour au retour dans l'application (FR-6, FR-7, FR-16) ; ceux de l'administrateur, en version 2 (FR-8, FR-18).
  - En version 2, un planning retouché reste visible dans sa version publiée (FR-9), au lieu de disparaître jusqu'à sa republication.
- **S'ajoute** : l'installation et son aide (FR-1, FR-2), les notifications et leurs abonnements par appareil (FR-10 à FR-15, FR-17).
- **Ne doit pas changer** : les comptes, déclarations et plannings existants restent valides ; personne n'a rien à recréer.


## Integrations and operations

- **Services de notification** : ce sont les éditeurs de navigateurs (notamment Apple, Google, Mozilla et Microsoft) qui livrent les notifications que l'application leur confie.
- **Envoi automatique** : le rappel du 27 à 9 h (FR-12) suppose un déclenchement planifié qui, d'après la recherche technique, ne se relance pas de lui-même s'il échoue (OQ-3).
- **Hébergement et base de données** : aujourd'hui Vercel et PostgreSQL chez Neon ; l'initiative n'en change pas.


## Data and compliance

- **Lieu** : l'équipe est à Ottawa, au Canada ; l'heure d'Ottawa vaut pour le rappel de 9 h (FR-12).
- **Données personnelles en jeu** : celles d'aujourd'hui (nom, adresse e-mail, indisponibilités, tâches), plus, avec cette initiative, un abonnement aux notifications par appareil.
- **Loi applicable** : à confirmer (OQ-1). [ASSUMPTION: le RGPD européen ne s'applique pas à une équipe à Ottawa sans lien avec l'Europe ; la loi canadienne applicable dépend de la nature de l'organisation (entreprise, association, organisme public)]


## Decisions

- **Session fixe de 7 jours** (RULE-1), même si un participant qui n'ouvre l'application qu'en fin de mois se reconnecte presque à chaque fois ; écartées : une session renouvelée à chaque usage, une session de 30 jours prolongée jusqu'à 90. Le risque est réduit par FR-4 et FR-19.
- **Une notification par publication** (RULE-2) ; écartée : une notification à chaque modification ou remise en brouillon, pour éviter les rafales.
- **Rappel à tous les participants** (FR-12) ; écarté : un rappel aux seuls retardataires.
- **Notifications proposées à la première ouverture** (FR-10) ; écarté : après la première validation du mois.
- **Deux versions** (MVP scope) ; écarté : tout livrer d'un coup.
- **Alerte de conflit dès la version 1** (FR-14), pour qu'un planning masqué par un conflit ne passe pas inaperçu ; écartées : attendre la version 2, ou avancer aussi FR-9.
- **Pas d'indication des changements non publiés** : proposée pour que l'administrateur voie ce qu'il n'a pas encore publié, refusée par l'utilisateur.
- **Notifications coupées à la déconnexion, pas à l'expiration de la session** (FR-17), comme le recommande la recherche technique ; écarté : les laisser continuer après une déconnexion.
- **Installation depuis le navigateur** (Non-goals) ; écartée : la publication dans les stores.
- **Mot de passe oublié réinitialisé par l'administrateur dans l'application** (FR-19) ; écartées : le script lancé par le porteur du projet, une réinitialisation par e-mail.

## Open questions

- **OQ-1. Quelle loi s'applique aux données personnelles de l'équipe ?** Elle dépend de la nature de l'organisation (entreprise, association, organisme public). Responsable : le porteur du projet, avant la sortie de la version 1. Concerne Data and compliance, FR-10 et FR-11.
- **OQ-2. Sur les iPhone de l'équipe, toucher une notification ouvre-t-il le bon écran ?** Le bogue WebKit 268797, encore reproductible sous iOS 27.2.1 le 13 novembre 2026, empêche parfois ce toucher d'ouvrir l'écran visé. Responsable : le porteur du projet, par un essai sur de vrais iPhone avant la sortie de la version 1, puis à chaque mise à jour d'iOS. Concerne FR-4, FR-12 à FR-14, UJ-1 à UJ-3.
- **OQ-3. Jusqu'à quand un rappel du 27 manqué vaut-il encore d'être envoyé, et l'administrateur doit-il savoir qu'un envoi n'est pas parti ?** RULE-10 relance déjà un envoi en échec, mais un passage planifié en échec ne se relance pas de lui-même. Responsable : le porteur du projet pour ces deux choix, l'architecture pour les moyens, avant la construction des notifications. Concerne FR-12, RULE-8 et RULE-10.
- **OQ-4. Quelle icône et quel nom court sous l'icône ?** Ils font la première impression d'une application « développée par des professionnels ». Responsable : le porteur du projet, avec `bmad-ux` s'il le souhaite, avant la sortie de la version 1. Concerne FR-1.
