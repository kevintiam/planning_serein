---
title: 'Version publiée conservée pendant les retouches'
type: feature
ticket: ''
created: '2026-12-26'
status: built
baseline_revision: '6380f04667fb1202e4b1a1c0ec80dbe4420e173f'
route: full
route_source: auto
risk: high
review: none
review_source: auto
lenses_ran: []
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-version-publiee/epic-version-publiee.md'
---

## Intent

**Problem:** Une retouche ou un conflit masque le planning aux participants jusqu’à la republication (R9).

**Approach:** `POST /api/publish` enregistre une copie des tâches (AD-6) ; les participants ne lisent qu’elle.

**Décision du porteur du projet (2026-12-26) :** passer à la version 2, avant la fin de la version 1 (rappel du 27 et alerte de conflit R12, R14 ; actualisation R16), alors que l’epic attendait `epic-rappel-et-conflit`.

## Implementation Notes

- Forme de la copie (laissée ouverte par l’architecture) : colonne JSON `schedules.published_tasks`, écrite d’un bloc avec la publication. Migration `20261226000000_version_publiee`, **non appliquée en production**.
- `publishedTasksOf` (`src/lib/planning.js`) est la seule lecture côté participant.
- Un mois vidé de ses tâches devient publiable s’il a une version publiée (`canPublish`) : sinon les tâches retirées resteraient affichées.
- Un mois déjà en brouillon à la migration n’a plus sa version publiée en base : il reste en préparation jusqu’à sa publication.
- L’avertissement du participant en conflit dit que la version publiée reste affichée, si elle existe.
- Pour l’alerte de conflit à venir (AD-8) : comparer avec `published_tasks`, pas avec les tâches en cours.
- Vérifié : `npm run check`, `npm test`, `npm run build`, `npm run test:http`, `npm run test:migrations` ; parcours attribuer, publier, retirer dans Chrome à 360 px. Pas de relecture indépendante ni de déploiement.
