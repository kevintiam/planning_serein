---
type: epic
title: "Planning Serein s'installe et rouvre le bon écran"
parent: initiative-pwa-mobile
covers: [R1, R2, R3, R4, R19]
sources: []
companions: []
after: []
refined: false
risk: medium
---

# Planning Serein s'installe et rouvre le bon écran

## Description

Version 1. Sur iPhone et sur Android (Chrome), Planning Serein s'installe depuis le navigateur et s'ouvre connectée depuis son icône. Chaque section et chaque mois ont leur propre adresse ; après une reconnexion, l'utilisateur revient à l'adresse interne qu'il visait, avec le contrôle habituel de session et de rôle (C1, C4). L'administrateur réinitialise depuis l'application le mot de passe oublié d'un participant. Les premières stories posent le socle de l'initiative : manifeste, icônes, viewport et outillage de recette.

## Outcome

Un participant ouvre Planning Serein d'un geste depuis l'écran d'accueil de son téléphone et arrive, même après reconnexion, sur l'écran qu'il voulait, sans chercher le lien (prd SM-4).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R1, R2, R3, R4, R19).

## Done when

1. Sur un vrai iPhone et un vrai Android (Chrome), l'application s'installe, s'affiche sous le nom « Planning Serein » avec l'icône du porteur du projet et s'ouvre en plein écran, déjà connectée quand la session du navigateur est valide (R1 à R3).
2. Une adresse interne de section et de mois, ouverte avec une session expirée, ramène après reconnexion à cette même adresse ; une adresse externe est refusée (R4, C4).
3. L'administrateur réinitialise le mot de passe d'un participant depuis l'application, sans e-mail ni script, et le participant se reconnecte (R19).
4. L'aide d'installation s'affiche sur iPhone et disparaît une fois l'application installée ; le navigateur garde tous ses usages (R2, C3).
5. Livré en production sur Vercel, avec la vérification intégrée de ces points.

## Boundaries

- Hors de cet epic : les notifications et leur abonnement (epic-notifications-publication), la barre du bas et la mise en page téléphone (epic-ecrans-telephone).
- Fournit aux epics 2, 3 et 4 les adresses propres des sections et des mois, et le retour après reconnexion.
- Must not change: la durée fixe de 7 jours de la session (C1), les rôles, l'invitation et la création de compte (C12).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md

## Notes

- Decision: 2026-11-23 — Le socle de l'initiative (manifeste, icônes, viewport, outillage de recette) forme les premières stories de cet epic, au lieu d'un epic de socle séparé.
- Decision: 2026-11-23 — Les décisions communes (adresse des écrans, service worker, clés et bibliothèque d'envoi, stockage des abonnements, relance des envois) sont confiées à `bmad-architecture` avant le raffinement de l'epic 1 ; le document d'architecture sera cité ici dès qu'il existe.
- Decision: 2026-11-23 — Les images de public/ (planing-app.png, icone-notif.png, logo-web.png) sont les icônes du porteur du projet (décisions D3) ; l'application doit les utiliser.
- Assumption: D'après leurs noms, planing-app.png est l'icône de l'application installée, icone-notif.png l'icône des notifications, et logo-web.png le logo et l'icône d'onglet du site ; à confirmer au raffinement de cet epic.
- Open question: Quand l'administrateur réinitialise un mot de passe (R19), les appareils du participant gardent-ils leurs notifications, comme à l'expiration de la session, ou les perdent-ils, comme à la déconnexion (R17) ? À régler au raffinement de cet epic, avec epic-notifications-publication.
