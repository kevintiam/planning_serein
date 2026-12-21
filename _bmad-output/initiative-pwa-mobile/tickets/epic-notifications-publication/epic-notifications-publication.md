---
type: epic
title: "Les utilisateurs sont prévenus de chaque publication"
parent: initiative-pwa-mobile
covers: [R10, R11, R13, R15, R17]
sources: []
companions: []
after: []
refined: false
risk: high
---

# Les utilisateurs sont prévenus de chaque publication

## Description

Version 1. À la première ouverture de l'application installée, un utilisateur active les notifications d'un bouton, puis les gère par appareil, téléphone ou ordinateur. Un changement de compte arrête l'abonnement de l'ancien compte, et la déconnexion coupe celui de ce compte sur l'appareil. Chaque publication, première ou suivante, envoie une seule notification (C2) au texte minimal (C5), reçue application fermée sur Android (Chrome), sur iPhone et sur ordinateur, nominalement en moins de 5 minutes (C8), qui ouvre le planning du mois en passant par la reconnexion de l'epic 1 si besoin. Un envoi en échec est relancé, doublon toléré, sans alerte à l'administrateur (C10).

## Outcome

Les utilisateurs apprennent qu'un planning est publié ou mis à jour sans ouvrir l'application ni demander à personne (prd UJ-2, SM-2).

## Requirements

Écrites au raffinement de l'epic, à partir des lignes de l'initiative qu'il couvre (R10, R11, R13, R15, R17).

## Done when

1. Sur un vrai iPhone et un vrai Android (Chrome), et dans un navigateur d'ordinateur, une publication fait arriver une notification application fermée ; la toucher ouvre le planning du bon mois, après reconnexion si la session a expiré (R13, R15).
2. L'auteur de la publication ne la reçoit pas ; une première publication et une mise à jour se distinguent dans le texte (R13).
3. Un refus à la première ouverture ne bloque rien ; l'activation et la désactivation se font plus tard, appareil par appareil (R10, R11).
4. Après une connexion d'un autre compte sur l'appareil, l'ancien compte n'y reçoit plus rien et le nouveau doit activer lui-même ; après une déconnexion, l'appareil ne reçoit plus les notifications de ce compte ; l'expiration de la session ne les coupe pas (R17).
5. Un envoi en échec est relancé ; un doublon est toléré, une notification perdue ne l'est pas (C10).
6. Livré en production sur Vercel, avec la vérification intégrée de ces points.

## Boundaries

- Hors de cet epic : le rappel du 27 et l'alerte de conflit (epic-rappel-et-conflit), la place du réglage dans la barre du bas (epic-ecrans-telephone).
- Fournit à l'epic 3 l'abonnement par appareil et l'envoi avec relance, à l'epic 4 le réglage des notifications, à l'epic 5 le déclenchement par la publication.
- Touch point: services de notification des navigateurs et configuration Vercel (clés d'envoi) — consommés et configurés ; owner: epic-notifications-publication.
- Touch point: passage périodique `GET /api/cron/notifications`, `CRON_SECRET` et tâche cron-job.org horaire — construits et configurés ; owner: epic-notifications-publication (architecture AD-5).
- Must not change: une seule notification par publication, jamais à chaque modification ou remise en brouillon (C2).

## References

- parent — _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md, section Requirements
- delivery — _bmad-output/initiative-pwa-mobile/livraison.md
- prd — _bmad-output/initiative-pwa-mobile/prd-version-mobile-pwa/prd-version-mobile-pwa.md
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-1, AD-2, AD-3, AD-4, AD-5, AD-6, AD-8

## Notes

- Decision: 2026-11-23 — Les décisions communes sont tranchées dans l'architecture (AD-1, AD-2, AD-3, AD-4, AD-5, AD-6, AD-8 pour cet epic).
- Waits on epic-acces-installe because: voir son entrée dans le `tickets.toml` de l'initiative (`needs`).
- Open question: Une prévisualisation Vercel peut-elle envoyer des notifications ou toucher la base de production ? À trancher avant la première story de cet epic (architecture, Deferred).
