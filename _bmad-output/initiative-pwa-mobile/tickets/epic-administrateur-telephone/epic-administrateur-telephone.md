---
type: epic
title: "L'administrateur gère le planning depuis son téléphone"
parent: initiative-pwa-mobile
covers: [R8, R18]
sources: []
companions: []
after: []
refined: false
risk: medium
---

# L'administrateur gère le planning depuis son téléphone

## Description

Version 2. L'administrateur consulte, prépare, corrige et publie le planning d'un mois, et consulte Mon équipe, sur téléphone, avec les mêmes actions que sur ordinateur, sans défilement horizontal dès 360 px (C7) et avec des éléments tactiles d'au moins 44 × 44 px (C6). L'epic se termine par la recette de sortie de la version 2 sur de vrais iPhone et Android (C9).

## Outcome

L'administrateur prépare et corrige le planning partout, sur téléphone comme sur ordinateur, et la version 2 sort recettée (prd UJ-3, Vision).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R8, R18).

## Done when

1. Sur téléphone, l'administrateur consulte, prépare, corrige et publie un planning avec les mêmes actions que sur ordinateur, sans défilement horizontal dès 360 px (R8, C7).
2. Mon équipe se consulte sur téléphone sans défilement horizontal (R18).
3. La recette de sortie de la version 2 passe sur de vrais iPhone et Android (Chrome), avec les mêmes conditions que la version 1 (C9).
4. La version 2 est livrée en production sur Vercel.

## Boundaries

- Hors de cet epic : la conservation de la version publiée (epic-version-publiee), la navigation du bas déjà livrée (epic-ecrans-telephone).
- Must not change: les actions de l'administrateur sur ordinateur (C3).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-2, AD-6, AD-9

## Notes

- Decision: 2026-11-23 — La recette de sortie de la version 2 est la dernière story de cet epic.
- Waits on epic-ecrans-telephone because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-version-publiee because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
