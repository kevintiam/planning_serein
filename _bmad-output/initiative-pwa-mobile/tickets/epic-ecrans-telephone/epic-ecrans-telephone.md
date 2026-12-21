---
type: epic
title: "L'application se manie comme une application de téléphone"
parent: initiative-pwa-mobile
covers: [R5, R6, R7, R16]
sources: []
companions: []
after: []
refined: false
risk: medium
---

# L'application se manie comme une application de téléphone

## Description

Version 1. Sur téléphone, une barre d'icônes fixée en bas mène aux sections du rôle et au réglage des notifications. Un participant déclare, valide et consulte le planning sans défilement horizontal dès 360 px de large (C7). L'écran se met à jour au retour dans l'application, et chaque erreur propose de réessayer. Tous les éléments tactiles des écrans téléphone, ceux de l'administrateur et ceux des epics 1 et 2 compris, mesurent au moins 44 × 44 px (C6). L'epic se termine par la recette de sortie de la version 1 sur de vrais iPhone et Android (C9).

## Outcome

Les participants utilisent Planning Serein sur leur téléphone comme une application faite par des professionnels, et la version 1 sort recettée (prd Vision, SM-4).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R5, R6, R7, R16).

## Done when

1. Sur téléphone, la barre du bas montre les sections du rôle connecté et y mène (R5).
2. Dès 360 px, un participant déclare, valide et consulte le planning sans défilement horizontal, ni de la page ni d'un cadre (R6, R7, C7).
3. Au retour dans l'application, l'écran se met à jour ; chaque message d'erreur propose de réessayer (R16).
4. Tous les éléments tactiles des écrans téléphone mesurent au moins 44 × 44 px, écrans administrateur compris (C6).
5. La recette de sortie de la version 1 passe sur de vrais iPhone et Android (Chrome) : application ouverte, en arrière-plan et fermée, session valide puis expirée, navigateur intact, notifications reçues aussi sur ordinateur, faits plateformes revérifiés (C9).
6. La version 1 est livrée en production sur Vercel.

## Boundaries

- Hors de cet epic : la mise en page téléphone des écrans planning et Mon équipe de l'administrateur (epic-administrateur-telephone) ; seuls leurs éléments tactiles passent à 44 px ici.
- Fournit à l'epic 6 la navigation du bas et la présentation du planning sur téléphone.
- Must not change: les règles de déclaration et de planning, et l'usage dans le navigateur (C3, C12).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-2, AD-9

## Notes

- Decision: 2026-11-23 — La recette de sortie de la version 1 est la dernière story de cet epic.
- Waits on epic-acces-installe because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-notifications-publication because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-rappel-et-conflit because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
