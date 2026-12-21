---
type: epic
title: "Le rappel du 27 et l'alerte de conflit arrivent"
parent: initiative-pwa-mobile
covers: [R12, R14]
sources: []
companions: []
after: []
refined: false
risk: high
---

# Le rappel du 27 et l'alerte de conflit arrivent

## Description

Version 1. Le 27 de chaque mois à 9 h, heure d'Ottawa, chaque participant abonné, qu'il ait validé ou non, reçoit le rappel qui ouvre la déclaration du mois suivant ; un rappel manqué est retenté pendant les 24 heures qui suivent, puis abandonné, sans alerte à l'administrateur (C10). Quand une déclaration crée un conflit avec le planning publié, l'administrateur reçoit une alerte nommant le participant et le jour, qui ouvre le planning du mois sur le signalement de conflit existant, sans changer la vue du planning. Texte minimal (C5), délai nominal de 5 minutes (C8), réception application fermée pour ces deux types (R15).

## Outcome

Les participants pensent à déclarer leurs indisponibilités chaque mois, et l'administrateur apprend un conflit le jour même au lieu de le découvrir par hasard (prd UJ-1, UJ-3, SM-3).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R12, R14).

## Done when

1. Le 27 à 9 h, heure d'Ottawa, chaque participant abonné reçoit le rappel, l'administrateur non ; le toucher ouvre la déclaration du mois suivant, après reconnexion si besoin (R12).
2. Un rappel manqué est retenté dans les 24 heures suivant 9 h le 27, puis abandonné à l'échéance (C10).
3. Une déclaration en conflit avec une tâche publiée envoie à l'administrateur une alerte au texte minimal ; la toucher ouvre le planning du mois sur la tâche en conflit (R14, C5).
4. Livré en production sur Vercel, avec la vérification intégrée de ces points, sur iPhone, Android (Chrome) et ordinateur.

## Boundaries

- Hors de cet epic : l'abonnement et l'envoi eux-mêmes (epic-notifications-publication), la conservation de la version publiée (epic-version-publiee).
- Fournit à l'epic 5 le déclenchement par une déclaration en conflit.
- Touch point: étape « rappels dus » du passage périodique, tâche cron-job.org du 27 à 9 h America/Toronto et tâche Vercel de secours `0 14 27 * *` — ajoutées et configurées ; owner: epic-rappel-et-conflit (architecture AD-5).
- Must not change: la vue du planning et la règle de détection des conflits (C12).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-2, AD-3, AD-5, AD-8

## Notes

- Decision: 2026-11-23 — Les décisions communes sont tranchées dans l'architecture (AD-2, AD-3, AD-5, AD-8 pour cet epic).
- Waits on epic-notifications-publication because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Waits on epic-acces-installe because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
