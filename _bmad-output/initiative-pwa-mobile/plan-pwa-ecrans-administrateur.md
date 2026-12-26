---
title: 'Planning et Mon équipe de l’administrateur sur téléphone'
type: feature
ticket: ''
created: '2026-12-26'
status: built
baseline_revision: '6380f04667fb1202e4b1a1c0ec80dbe4420e173f'
route: full
route_source: auto
risk: medium
review: none
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-administrateur-telephone/epic-administrateur-telephone.md'
---

## Intent

**Problem:** Sur téléphone, le planning et « Mon équipe » de l’administrateur défilent de côté (717 et 793 px pour 326 px visibles).

**Approach:** Étendre la liste par jour du participant aux actions de l’administrateur (AD-9), et présenter « Mon équipe » en une fiche par personne.

**Décision du porteur du projet (2026-12-26) :** ces écrans (R8, R18, prévus en version 2) sont avancés, avant le rappel du 27 et l’alerte de conflit. La version publiée conservée (R9, epic 5) n’est pas avancée : une retouche masque encore le planning aux participants jusqu’à la republication.

## Implementation Notes

- Bâti sur le lot `plan-pwa-ecrans-participant.md`, pas encore commité : le `baseline_revision` est le même.
- `PlanningAgenda.jsx` : tous les jours du mois pour l’administrateur ; la ligne du jour ouvre `TaskDialog`. `team.css` et `data-label` : fiches. Aucun changement d’API ni de données.
- Vérifié : `npm run check`, `npm test` (169), `npm run build`, `npm run test:http`. Chrome sans fenêtre, base jetable, 360 et 760 px : aucun cadre défilant, cibles d’au moins 44 px, et parcours attribuer, publier, retirer mené au bout à 360 px. À 1280 px, seul le lissage de texte diffère.
- Pas de relecture indépendante ni d’essai sur de vrais appareils (recette C9).
