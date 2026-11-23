# Livraisons et recette de la version mobile PWA

Source : `_bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md`, sections MVP scope, Users and journeys, Success metrics, Quality and constraints, Non-goals et Decisions. Ce compagnon fixe les deux versions prévues par le PRD ; il ne constitue pas un découpage en epics approuvé.

Les réponses ultérieures du porteur du projet sont conservées dans `decisions-produit.md` (D1 à D5) : elles précisent les décisions ci-dessous.

## Périmètre des versions

| Version | Exigences de l’initiative | Résultat attendu |
|---|---|---|
| Version 1 | R1 à R7, R10 à R17, R19 | Accès installé, parcours participant sur téléphone, récupération du compte par l’administrateur, abonnement par appareil, rappel et notifications de publication et de conflit. |
| Version 2 | R8, R9, R18 | Gestion du planning et de Mon équipe sur téléphone pour l’administrateur ; dernière version publiée conservée pendant la préparation du prochain planning. |

Aucune date de livraison n’est fixée (prd MVP scope). Dès la version 1, la barre du bas et les cibles tactiles d’au moins 44 × 44 px concernent aussi les écrans administrateur ; l’absence de défilement horizontal sur ses écrans planning et Mon équipe relève de la version 2 (prd FR-5, RULE-6, FR-8, FR-18).

Pendant la version 1, toute retouche administrative ou déclaration en conflit qui remet le mois en brouillon masque encore le planning aux participants jusqu’à sa republication. L’alerte de conflit est déjà obligatoire et l’administrateur corrige depuis son ordinateur ; R9 n’est pas avancé dans cette version (prd MVP scope, Decisions).

La version 1 ne peut pas être acceptée sur le seul parcours connecté : un participant qui ouvre l’application mensuellement retrouve généralement une session expirée. La reconnexion vers la destination et la récupération du mot de passe depuis l’application font partie du résultat (prd UJ-1, RULE-1, FR-4, FR-19).

## Parcours à démontrer

| Parcours du PRD | Démonstration attendue |
|---|---|
| UJ-1 | Depuis le rappel, reconnexion si nécessaire, ouverture du mois suivant, sélection des jours et confirmation de validation ; accès direct depuis l’icône et Mes disponibilités à tout autre moment. |
| UJ-2 | Première publication et mise à jour distinguées dans le message, exclusion de l’auteur, ouverture du bon mois et affichage des tâches autorisées ; conservation de la dernière version publiée seulement en version 2. |
| UJ-3 | Nouvelle indisponibilité sur une tâche publiée, alerte nommant le participant et le jour, ouverture sur le conflit, correction et republication ; correction sur ordinateur en version 1 puis aussi sur téléphone en version 2. |
| UJ-4 | Depuis un compte créé par invitation, aide d’installation Android/iPhone, ouverture installée avec la session encore valide, explication des notifications puis consentement explicite ; refus sans blocage. |

L’activation est proposée à la première ouverture installée, pas après la première validation ; le rappel vise tous les participants abonnés, pas seulement les retardataires (prd Decisions).

## Mesure du résultat

Le porteur du projet relève ces données auprès de l’équipe ; l’application n’intègre pas d’outil de mesure (prd Success metrics).

| Indicateur | Point de départ du PRD | Cible et échéance |
|---|---|---|
| SM-1 — Participants ayant installé l’application | 0 | Tous, un mois après la sortie de la version 1. |
| SM-2 — Participants abonnés aux notifications | 0 | Tous, un mois après la sortie. |
| SM-3 — Participants ayant validé avant le premier du mois déclaré | Inconnu | Tous. |
| SM-4 — Plaintes sur la recherche du lien pour se connecter | Non chiffré | Aucune sur le premier cycle mensuel complet après la sortie de la version 1 ; objectif principal. |

Les désactivations de notifications sont suivies en contre-indicateur de SM-2 ; les plaintes sur la reconnexion le sont en contre-indicateur de SM-4 et de la session fixe de sept jours. Aucun seuil supplémentaire n’est inventé (prd Success metrics, RULE-1).

## Recette et décisions avant livraison

- Sur de vrais iPhone et Android avec Chrome : application ouverte, en arrière-plan et fermée ; sessions valides et expirées ; parcours navigateur toujours fonctionnels ; navigation depuis les notifications vers le mois visé (prd RULE-3, RULE-9).
- Sur ordinateur : réception des notifications et activation/désactivation par appareil dans le navigateur ; aucune installation ordinateur n’est exigée (prd FR-11, FR-15, Non-goals).
- Dans les écrans adaptés par la version : largeur de 360 px sans défilement horizontal de page ni de cadre ; sur tous les écrans téléphone dès la version 1, cibles tactiles d’au moins 44 × 44 px (prd RULE-6, RULE-7).
- Réception nominale mesurée à moins de cinq minutes après l’événement ; une relance de livraison peut produire un doublon, sans ajouter un déclenchement par modification ou remise en brouillon. Pour le rappel manqué, la tolérance de rattrapage est définie ci-dessous (prd RULE-2, RULE-8, RULE-10 ; décisions D5).
- Ouverture depuis les notifications : le porteur du projet confirme le bon écran, ce qui résout OQ-2 ; la recette complète avant sortie et à chaque mise à jour iOS reste applicable (décisions D1 ; prd RULE-9).
- Avant chaque sortie : revérifier les faits plateforme utilisés par la recherche technique et exécuter la recette prévue, en complément de la confirmation utilisateur (prd RULE-9 ; décisions D1).
- Rappel manqué : réessayer pendant les 24 heures qui suivent le 27 à 9 h, heure d’Ottawa, puis abandonner ce rappel à l’échéance ; chaque tentative conserve la même échéance. La recette vérifie le rattrapage avant l’échéance et son arrêt une fois les 24 heures écoulées. Aucune alerte n’est envoyée à l’administrateur lorsqu’un envoi n’est pas parti ; l’alerte de conflit métier reste exigée (prd FR-14 ; décisions D2, D5).
- Avant la version 1 : intégrer l’icône réalisée et fournie par le porteur du projet ; le nom sous l’icône est « Planning Serein » (décisions D6). Le choix et la responsabilité d’OQ-4 sont réglés, le fichier reste attendu (décisions D3). Le choix des moyens techniques reste à l’architecture.
- Le sujet juridique OQ-1 est mis de côté à la demande du porteur du projet et retiré des conditions de cette planification (décisions D4).

Les choix VAPID, service worker, stockage des abonnements, reprise des envois et déclenchement planifié restent des décisions d’architecture. Les compagnons de recherche documentent des options ; le PRD conserve l’autorité sur les comportements et les limites.
