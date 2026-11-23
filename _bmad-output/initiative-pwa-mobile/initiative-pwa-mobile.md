---
type: initiative
title: Version mobile PWA
parent: none
sources:
  - _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
  - _bmad-output/initiative-pwa-mobile/decisions-produit.md
companions:
  - _bmad-output/initiative-pwa-mobile/glossary.md
  - _bmad-output/initiative-pwa-mobile/livraison.md
  - _bmad-output/initiative-pwa-mobile/research-app-shell-and-client-data-flow/research-app-shell-and-client-data-flow.md
  - _bmad-output/initiative-pwa-mobile/research-pwa-install-and-web-push-for-nextjs-16/research-pwa-install-and-web-push-for-nextjs-16.md
risk: high
---

# Version mobile PWA

## Description

Permettre aux participants de retrouver Planning Serein depuis l’écran d’accueil de leur téléphone, de déclarer leurs indisponibilités et de recevoir les rappels et changements de planning, sans rechercher le lien du site. L’initiative reprend le PRD final v1.1.0 et les décisions utilisateur du 23 novembre 2026 ; elle couvre l’équipe interne d’Ottawa, participants et administrateur, avec une livraison en deux versions (prd Vision, Users and journeys, MVP scope ; décisions D1 à D3).

## Outcome

Les participants accèdent à leur planning et remplissent leurs déclarations depuis leur téléphone ; sur le premier cycle mensuel complet après la version 1, plus personne ne se plaint de devoir chercher le lien pour se connecter, selon le relevé du porteur du projet (prd SM-4).

## Requirements

- R1 (prd FR-1 ; décisions D3) : Un utilisateur installe Planning Serein depuis Android avec Chrome ou depuis un iPhone, puis l’ouvre en plein écran depuis l’icône de son écran d’accueil ; le nom sous l’icône est exactement « planning serien ».
- R2 (prd FR-2) : Avant installation, un bouton est proposé là où le navigateur le permet et une aide pas à pas est proposée sur iPhone ; cette aide n’apparaît plus une fois l’application installée.
- R3 (prd FR-3) : Sur iPhone et Android avec Chrome, un utilisateur connecté dans le navigateur au moment de l’installation ouvre l’application installée sans nouvelle connexion tant que sa session est valide.
- R4 (prd FR-4) : Après expiration de sa session, un utilisateur se reconnecte dans l’application et retrouve l’écran et le mois qu’il voulait ouvrir, notamment depuis une notification.
- R5 (prd FR-5) : Sur téléphone, une barre d’icônes fixée en bas permet de passer entre les sections autorisées pour le rôle connecté.
- R6 (prd FR-6) : Un participant déclare puis valide les indisponibilités d’un mois depuis son téléphone sans défilement horizontal ; le défilement vertical reste permis.
- R7 (prd FR-7) : Un participant consulte le planning publié d’un mois sur téléphone sans défilement horizontal.
- R8 (prd FR-8) : L’administrateur consulte, prépare, corrige et publie un planning mensuel sur téléphone, avec les mêmes actions que sur ordinateur et sans défilement horizontal.
- R9 (prd FR-9) : Lors de retouches ou d’un conflit qui remet un planning en brouillon, les participants continuent de consulter la dernière version publiée jusqu’à la publication suivante.
- R10 (prd FR-10) : À la première ouverture de l’application installée, l’utilisateur reçoit une explication des notifications et peut les activer par un bouton ; un refus ne bloque aucune fonction de l’application.
- R11 (prd FR-11) : Un utilisateur active ou désactive ultérieurement les notifications depuis l’application, indépendamment pour chacun de ses appareils, téléphone ou ordinateur.
- R12 (prd FR-12) : Le 27 de chaque mois à 9 h, heure d’Ottawa, tous les participants abonnés, y compris ceux qui ont déjà validé, reçoivent le rappel du mois suivant ; le toucher ouvre la déclaration de ce mois. L’administrateur ne reçoit pas ce rappel.
- R13 (prd FR-13 ; prd UJ-2) : À chaque première publication ou republication d’un mois, tous les utilisateurs abonnés sauf l’auteur reçoivent un message distinguant publication et mise à jour ; le toucher ouvre le planning du mois concerné.
- R14 (prd FR-14 ; prd UJ-3) : Une déclaration qui crée un conflit avec le planning publié déclenche une alerte à l’administrateur, nommant le participant et le jour ; le toucher ouvre le planning du mois avec la tâche en conflit signalée.
- R15 (prd FR-15) : Les notifications sont reçues même application fermée sur Android avec Chrome, sur iPhone avec l’application installée, et dans le navigateur sur ordinateur.
- R16 (prd FR-16) : Au retour dans l’application, l’écran affiché s’actualise ; chaque message d’erreur propose de réessayer depuis l’application sans dépendre d’un bouton de rechargement du navigateur.
- R17 (prd FR-17) : Sur un appareil, une connexion à un autre compte arrête l’abonnement de l’ancien compte et le nouveau compte doit consentir lui-même ; la déconnexion coupe les notifications de ce compte sur cet appareil, tandis que l’expiration de la session les laisse actives.
- R18 (prd FR-18) : L’administrateur consulte Mon équipe sur téléphone sans défilement horizontal.
- R19 (prd FR-19) : Depuis l’application, l’administrateur réinitialise le mot de passe d’un participant sans e-mail ni script opérateur, afin que le participant puisse retrouver l’accès à son compte.

## Constraints

- C1 (prd RULE-1) : La session reste fixe à sept jours, sans renouvellement, dans le navigateur et dans l’application installée.
- C2 (prd RULE-2) : Une publication déclenche une seule notification, jamais une modification ni une remise en brouillon ; les doublons liés à une relance de livraison restent autorisés par C10.
- C3 (prd RULE-3) : L’installation reste facultative et tous les usages existants du navigateur restent disponibles.
- C4 (prd RULE-4) : Ouvrir une notification n’accorde aucun droit ; l’identité et le rôle sont vérifiés comme pour toute autre visite.
- C5 (prd RULE-5) : Le texte visible sur écran verrouillé se limite au type et au mois ; une alerte de conflit peut aussi nommer le participant et le jour.
- C6 (prd RULE-6) : Dès la version 1, tous les éléments tactiles de tous les écrans téléphone, y compris administrateur, mesurent au moins 44 × 44 px.
- C7 (prd RULE-7) : Les écrans adaptés dans chaque version fonctionnent dès 360 px de largeur, sans défilement horizontal de page ni de cadre.
- C8 (prd RULE-8) : Lors de la recette, une notification arrive moins de cinq minutes après la publication, la déclaration en conflit ou 9 h le 27 pour le rappel.
- C9 (prd RULE-9) : Avant chaque sortie, une recette sur de vrais iPhone et Android avec Chrome couvre application ouverte, en arrière-plan et fermée, session valide et expirée, et navigateur fonctionnel ; les faits plateforme issus de la recherche technique sont revérifiés.
- C10 (prd RULE-10 ; décisions D2) : Un envoi en échec est relancé, quitte à produire un doublon plutôt que perdre la notification ; aucune alerte n’est envoyée à l’administrateur lorsqu’un envoi n’est pas parti. La durée de rattrapage d’un déclenchement planifié manqué reste la question OQ-3.
- C11 (prd Integrations and operations) : L’hébergement reste sur Vercel et la base PostgreSQL sur Neon ; les services des navigateurs assurent la livraison des notifications.
- C12 (prd Change boundary) : Les comptes, déclarations et plannings existants restent valides sans recréation ; rôles, invitation, création de compte et règles du planning sont conservés, sauf R9 en version 2.
- C13 (prd MVP scope) : Le périmètre est livré en deux versions, sans date fixée : les exigences affectées à chacune et les limites transitoires sont définies dans livraison.md.
- C14 (prd Success metrics) : Le porteur du projet relève SM-1 à SM-4 et les contre-indicateurs auprès de l’équipe ; aucune fonction de mesure n’est ajoutée à l’application.
- C15 (prd Data and compliance) : Les données traitées comprennent identité, courriel, indisponibilités, tâches et abonnement par appareil ; le droit applicable reste à confirmer en OQ-1 avant la version 1.

## Done when

1. La version 1 est disponible en production : installation et ouverture sur iPhone et Android avec Chrome, déclaration et consultation sur téléphone, reconnexion vers l’écran visé et réinitialisation par l’administrateur démontrent UJ-1 et UJ-4 (prd FR-1 à FR-7, FR-16, FR-19 ; MVP scope).
2. Le rappel du 27 à 9 h Ottawa, la publication et le conflit atteignent leurs destinataires autorisés et ouvrent le bon mois, y compris après reconnexion ; les essais constatent un délai inférieur à cinq minutes et les règles de consentement, déconnexion et changement de compte (prd FR-10 à FR-15, FR-17 ; RULE-2, RULE-4, RULE-5, RULE-8).
3. La recette sur de vrais iPhone et Android couvre les états ouverte, arrière-plan et fermée, sessions valides et expirées, largeurs et cibles tactiles ; les notifications sont aussi vérifiées sur ordinateur et le navigateur conserve ses usages existants (prd RULE-3, RULE-6 à RULE-9 ; FR-15).
4. La version 2 est disponible en production : l’administrateur gère le planning et Mon équipe sur téléphone, et les participants conservent la dernière version publiée pendant les retouches et conflits (prd FR-8, FR-9, FR-18 ; MVP scope).
5. Le porteur du projet a relevé SM-1 à SM-4 et les contre-indicateurs : tous les participants ont installé l’application et se sont abonnés aux horizons du PRD, tous valident avant le premier du mois déclaré, et aucune plainte sur la recherche du lien n’est relevée sur le premier cycle complet après la version 1 (prd Success metrics ; détails dans livraison.md).
6. Le droit applicable (OQ-1) est consigné et l’icône fournie par le porteur du projet est intégrée sous le nom « planning serien » avant la sortie de la version 1 ; la durée de rattrapage OQ-3 est tranchée avant la construction des notifications. La confirmation utilisateur sur l’ouverture des notifications (OQ-2) et les choix d’identité (OQ-4) sont consignés, avec la recette complète C9 maintenue (prd Open questions, RULE-9 ; décisions D1 à D3).

## Boundaries

- Version 1 : accès installé, parcours participant, notifications pour les utilisateurs abonnés et récupération du compte par l’administrateur ; version 2 : administration mobile complète et conservation du dernier planning publié. Les affectations exactes figurent dans livraison.md (prd MVP scope).
- Hors périmètre : publication dans l’App Store ou le Play Store, application native, mode hors ligne en lecture ou saisie, commercialisation ou ouverture à d’autres équipes, notifications par e-mail ou SMS, installation sur ordinateur (prd Non-goals).
- Hors périmètre : aide pas à pas pour les navigateurs Android sans bouton d’installation ; l’aide manuelle est réservée à l’iPhone (prd Non-goals, FR-2).
- Hors périmètre : récupération de mot de passe par e-mail ou en libre-service ; indication des changements non publiés refusée dans le PRD (prd Non-goals, Decisions).
- Must not change: les comptes et données existants, les rôles, les invitations, les règles d’affectation et de conflit, la validation des déclarations et la clôture des mois ; seule la visibilité de la version publiée change en version 2 (prd Change boundary).
- Touch point: session et connexion — réutilisation des comptes et contrôles existants, avec retour à la destination et récupération administrateur ; aucun epic n’est encore approuvé (prd FR-3, FR-4, FR-19).
- Touch point: déclaration et planning — conservation des règles métier et des données ; la visibilité publiée évolue avec R9, pas en version 1 (prd Change boundary, MVP scope).
- Touch point: services de navigateur, hébergement Vercel et base Neon — livraison du push et stockage nécessaires, sans changement d’hébergement ; les moyens sont à définir par l’architecture (prd Integrations and operations).
- Le parcours transverse va de l’installation et de l’abonnement à la réception d’un événement, puis à l’ouverture du mois après contrôle de session et de rôle ; il sera réparti entre les epics après validation du découpage (prd UJ-1 à UJ-4).

## References

- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md, Vision, Users and journeys, Features and requirements, Rules, Non-goals, MVP scope, Success metrics, Quality and constraints, Change boundary, Integrations and operations, Data and compliance, Decisions, Open questions.
- décisions — _bmad-output/initiative-pwa-mobile/decisions-produit.md, D1 à D3 : ouverture des notifications, absence d’alerte pour un envoi non parti, nom sous l’icône et fourniture de l’icône.
- glossary — _bmad-output/initiative-pwa-mobile/glossary.md, vocabulaire métier dérivé de prd Glossary.
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md, versions, parcours, mesures et recette dérivés du PRD.
- research — _bmad-output/initiative-pwa-mobile/research-app-shell-and-client-data-flow/research-app-shell-and-client-data-flow.md, flux existants, autorisations, session et limites de preuve au commit d8094b8 ; compagnon adopté sans modification.
- research — _bmad-output/initiative-pwa-mobile/research-pwa-install-and-web-push-for-nextjs-16/research-pwa-install-and-web-push-for-nextjs-16.md, intégration PWA/push, risques de plateforme, questions techniques et carte de péremption ; compagnon adopté sans modification.

## Notes

- Les recherches sont des compagnons techniques datés, pas des décisions produit supplémentaires : le PRD tranche notamment les sept jours fixes et la coupure des notifications à la déconnexion. La recherche du code porte sur d8094b8 et ne décrit pas toutes les modifications locales ultérieures (prd Decisions ; métadonnées des compagnons).
- Decision: 2026-11-23 — Reprise de la session fixe de sept jours décidée dans le PRD ; sessions glissantes et durées prolongées écartées (prd Decisions, RULE-1).
- Decision: 2026-11-23 — Reprise d’un déclenchement par publication, sans notification à chaque modification ni remise en brouillon (prd Decisions, RULE-2).
- Decision: 2026-11-23 — Reprise du rappel à tous les participants abonnés, pas aux seuls retardataires (prd Decisions, FR-12).
- Decision: 2026-11-23 — Reprise de la proposition de notifications à la première ouverture installée, pas après la première validation (prd Decisions, FR-10).
- Decision: 2026-11-23 — Reprise d’une livraison en deux versions, sans tout livrer d’un coup (prd Decisions, MVP scope).
- Decision: 2026-11-23 — Reprise de l’alerte de conflit dès la version 1 ; ni report de R14 ni avancement de R9 (prd Decisions).
- Decision: 2026-11-23 — L’indication des changements non publiés, refusée dans le PRD, reste hors périmètre (prd Decisions).
- Decision: 2026-11-23 — Reprise de la coupure des notifications à la déconnexion, mais pas à expiration de session (prd Decisions, FR-17).
- Decision: 2026-11-23 — Reprise d’une installation depuis le navigateur, sans publication dans les stores (prd Decisions, Non-goals).
- Decision: 2026-11-23 — Reprise de la réinitialisation par l’administrateur dans l’application ; script opérateur et e-mail écartés pour ce parcours (prd Decisions, FR-19).
- Assumption: Le PRD suppose l’absence de lien avec l’Europe pour cette équipe à Ottawa ; cette hypothèse ne constitue pas une validation du droit applicable, laissé ouvert en OQ-1 (prd Data and compliance).
- Open question: OQ-1 (prd OQ-1) — Quelle loi s’applique selon la nature de l’organisation à Ottawa ? Responsable : porteur du projet, avant la sortie de la version 1 ; concerne R10 et R11.
- Open question: OQ-3 (prd OQ-3 ; décisions D2) — Jusqu’à quand rattraper un déclenchement manqué du rappel du 27 ? Responsable : porteur du projet pour la durée, architecture pour les moyens, avant la construction des notifications ; concerne R12, C8 et C10. L’absence d’alerte à l’administrateur est décidée.
- Decision: 2026-11-23 — OQ-2 résolue : le porteur du projet confirme que les notifications ouvrent le bon écran ; la recette complète C9 reste applicable (décisions D1).
- Decision: 2026-11-23 — OQ-3 partiellement résolue : pas d’alerte à l’administrateur lorsqu’un envoi n’est pas parti ; l’alerte de conflit métier R14 est conservée (décisions D2).
- Decision: 2026-11-23 — OQ-4 réglée : le nom sous l’icône est exactement « planning serien » et l’icône sera réalisée et fournie par le porteur du projet avant la sortie de la version 1 (décisions D3).
