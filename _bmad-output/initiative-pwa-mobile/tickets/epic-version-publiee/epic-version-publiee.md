---
type: epic
title: "Les participants gardent la dernière version publiée"
parent: initiative-pwa-mobile
covers: [R9]
sources: []
companions: []
after: []
refined: false
risk: high
---

# Les participants gardent la dernière version publiée

## Description

Version 2. Quand l'administrateur retouche un planning publié, ou qu'un conflit le remet en brouillon, les participants continuent de voir la dernière version publiée jusqu'à la publication suivante. Les plannings existants restent valides (C12), et les notifications de publication et l'alerte de conflit des epics 2 et 3 gardent leur déclenchement. Change la source des données du planning lu par les écrans de l'epic 4, sans changer leur forme.

## Outcome

Pendant les retouches, les participants ne voient jamais un planning vide ou à moitié modifié (prd UJ-2).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R9).

## Done when

1. Pendant une retouche ou après un conflit, un participant voit la dernière version publiée ; il voit la nouvelle à la publication suivante (R9).
2. Les plannings déjà publiés avant cet epic restent visibles sans manipulation (C12).
3. La notification de publication et l'alerte de conflit partent toujours aux mêmes moments (C2).
4. Livré en production sur Vercel, avec la vérification intégrée de ces points.

## Boundaries

- Hors de cet epic : la gestion du planning sur téléphone par l'administrateur (epic-administrateur-telephone) ; l'indication des changements non publiés, refusée (prd Decisions).
- Must not change: les règles d'attribution et de détection des conflits (C12).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-6, AD-8

## Notes

- Waits on epic-notifications-publication because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-rappel-et-conflit because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-ecrans-telephone because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
