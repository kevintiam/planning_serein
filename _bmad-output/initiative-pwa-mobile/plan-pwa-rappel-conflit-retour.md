---
title: 'Rappel du 27, alerte de conflit, actualisation au retour et « Réessayer »'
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
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-rappel-et-conflit/epic-rappel-et-conflit.md'
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-ecrans-telephone/epic-ecrans-telephone.md'
---

## Intent

**Problem:** Il manquait à la version 1 le rappel mensuel (R12), l’alerte de conflit (R14) et l’actualisation au retour avec « Réessayer » (R16).

**Approach:** Réutiliser la file d’envois existante (AD-5, AD-8) avec deux nouveaux déclencheurs ; relire le mois au retour, sans jamais écraser une saisie ni rejouer une action enregistrée.

## Implementation Notes

- Clés : `rappel:<équipe>:<mois>` (équipe ajoutée, comme pour la publication) et `conflit:<participant>:<jour>:<version>`. La « version vue » d’AD-8 est `schedules.version_published_at`, ajoutée à la migration `20261226000000_version_publiee`, pas encore appliquée.
- Précision d’AD-8 : pas d’alerte si la tâche publiée a déjà été retirée du brouillon, car le toucher n’ouvrirait sur aucune tâche en conflit (R14).
- Dévalider son mois met en conflit toutes ses tâches publiées : une alerte par jour concerné, comme l’écrit AD-8.
- Échéance de l’alerte de conflit, non fixée par l’architecture : 72 h, comme la publication.
- `src/app/error.jsx` appelait `reset`, qui ne redemande rien au serveur : remplacé par `retry`.
- Les formulaires (connexion, attribution d’une tâche) gardent leur bouton d’envoi comme moyen de réessayer.
- Vérifié : `npm run check`, `npm test` (194), `npm run build`, `npm run test:http`, `npm run test:migrations` ; coupures réseau simulées dans Chrome à 360 px.

## Reste à faire hors du code

- Migration en production, puis déploiement ; tâche cron-job.org du 27 à 9 h (docs/INSTALLATION.md).
- Recette C9 sur de vrais iPhone et Android, application ouverte, en arrière-plan et fermée.
- Pas de relecture indépendante.
