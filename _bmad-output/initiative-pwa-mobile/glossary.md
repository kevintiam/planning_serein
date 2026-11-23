# Vocabulaire de la version mobile PWA

Sources : `_bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md`, section Glossary, et `decisions-produit.md`, D3 pour le nom sous l’icône. Les termes ci-dessous conservent les distinctions nécessaires aux tickets.

| Terme | Sens |
|---|---|
| Équipe | Utilisateurs qui partagent un planning, un administrateur, des participants et un code d’invitation ; l’usage reste interne. |
| Utilisateur | Toute personne qui possède un compte, administrateur ou participant. |
| Administrateur | Utilisateur qui prépare, corrige et publie le planning ; il ne déclare pas d’indisponibilités. Un seul administrateur utilise aujourd’hui l’application, sans nouvelle règle de cardinalité imposée ici. |
| Participant | Utilisateur qui déclare ses indisponibilités et reçoit des tâches. |
| Code d’invitation | Code transmis par l’administrateur pour créer un compte participant ; son renouvellement invalide l’ancien. |
| Mois | Unité du planning et des déclarations, par exemple décembre 2026. |
| Indisponibilité | Journée d’un mois pendant laquelle un participant n’est pas disponible. |
| Déclaration | Ensemble des indisponibilités d’un participant pour un mois ; brouillon avant sa validation, puis validée. |
| Tâche | Créneau d’une journée, avec début, fin et intitulé, attribué à un participant. |
| Planning | Ensemble des tâches de l’équipe pour un mois, en brouillon ou publié ; les retouches administrateur ou une déclaration en conflit le remettent en brouillon. |
| Publication | Action de l’administrateur qui rend le planning du mois visible aux participants. |
| Version publiée | Dernier planning publié d’un mois, conservé côté participant pendant la préparation du suivant à partir de la version 2 ; ce n’est pas le brouillon courant. |
| Conflit du parcours UJ-3 | Tâche attribuée un jour où le participant se déclare indisponible ; cette définition du scénario n’autorise pas à retirer d’autres contrôles de conflit existants (prd Change boundary). |
| Application installée | Planning Serein ajoutée à l’écran d’accueil du téléphone sous le nom exact « planning serien », et ouverte en plein écran depuis son icône. |
| Notification | Message reçu sur l’appareil, même application fermée : rappel mensuel, publication ou alerte de conflit. |
| Rappel mensuel | Notification du 27 à 9 h Ottawa invitant les participants abonnés à déclarer le mois suivant. |
| Abonnement | Accord pour recevoir des notifications sur un appareil ; un utilisateur peut abonner plusieurs appareils, un appareil n’est abonné que pour un compte à la fois. |
| Session | Période fixe de sept jours sans renouvellement pendant laquelle l’utilisateur reste connecté ; elle est distincte de l’abonnement aux notifications. |

Les définitions de version publiée et de conflit se lisent avec les limites transitoires de `livraison.md` et la conservation des règles existantes exigée par le PRD.
