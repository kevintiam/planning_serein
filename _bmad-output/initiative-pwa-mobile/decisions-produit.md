---
title: Décisions produit complémentaires
date: "2026-11-23"
source: Réponses du porteur du projet dans la conversation
---

# Décisions produit complémentaires

Ces réponses précisent le PRD v1.1.0 et lèvent les points indiqués ci-dessous. Chaque décision conserve l’identifiant de la question d’origine.

## D1 — Ouverture depuis une notification (OQ-2)

Réponse : « oui les notifications s'ouvrent sur le bon ecran ».

Le porteur du projet confirme l’ouverture du bon écran depuis les notifications. OQ-2 est résolue sur cette confirmation ; la recette complète avant sortie prévue par RULE-9 reste applicable.

## D2 — Envoi non parti et information de l’administrateur (OQ-3)

Réponse : « pas besoin de prevenir l'administrateur ».

L’application n’envoie pas d’alerte à l’administrateur lorsqu’un envoi n’est pas parti. L’alerte métier lorsqu’une déclaration crée un conflit avec une tâche publiée reste exigée par FR-14. La durée de rattrapage du rappel manqué est fixée par D5 ; les relances d’un envoi en échec prévues par RULE-10 sont conservées dans cette limite pour le rappel.

## D3 — Icône et nom sous l’icône (OQ-4)

Réponse : « pour l'icone de lapplication je vais m'en charger et le nom sera planning serien ».

Le nom court sous l’icône était noté **planning serien** ; le porteur du projet a corrigé cette faute de saisie par D6. Le porteur du projet réalise et fournit l’icône ; la fourniture du fichier reste attendue avant la sortie de la version 1. Le choix du nom et la responsabilité de l’icône sont réglés.

## D4 — Sujet juridique mis de côté (OQ-1)

Réponse : « laisse la loi ».

Le porteur du projet demande de laisser ce sujet de côté. L’examen du droit applicable et l’hypothèse correspondante sont retirés des points à traiter et des conditions de cette planification.

## D5 — Rattrapage du rappel pendant 24 heures (OQ-3)

Proposition soumise : réessayer pendant 24 heures lorsqu’un rappel ne peut pas partir à l’heure prévue, puis abandonner ce rappel, sans prévenir l’administrateur. Réponse du porteur du projet : « ok ».

Le rappel reste prévu le 27 à 9 h, heure d’Ottawa. Les nouvelles tentatives de ce rappel manqué sont possibles pendant les 24 heures suivant cette heure prévue ; à l’échéance, ce rappel est abandonné. Chaque tentative utilise la même échéance. Le délai nominal de cinq minutes reste l’objectif de recette ; le rattrapage est la tolérance retenue en cas d’échec du rappel. Les règles des notifications de publication et de conflit restent conservées.

## D6 — Correction du nom sous l’icône (D3)

Question soumise : « planning serien » est-il voulu, ou faut-il écrire « Planning Serein » ? Réponse du porteur du projet, le 2026-11-23 : « c'est une erreur de saisie ».

Le nom court sous l’icône est **Planning Serein**, le nom du produit. Le reste de D3 est inchangé : le porteur du projet réalise et fournit l’icône.

## D7 — Icônes fournies (D3)

Question soumise : les images de `public/` (`planing-app.png`, `icone-notif.png`, `logo-web.png`) sont-elles vos icônes ? Réponse du porteur du projet, le 2026-11-23 : « oui ce sont mes icônes tu dois les utiliser pour la mise à jour de mon application ».

Ces trois fichiers sont les icônes prévues par D3 ; l’application les utilise. Leur rôle respectif reste à confirmer au raffinement de l’epic 1.

## Situation des points d’origine

- OQ-1 : mise de côté par D4.
- OQ-2 : ouverture du bon écran confirmée par D1 ; recette complète avant sortie maintenue.
- OQ-3 : absence d’alerte décidée par D2 et fenêtre de rattrapage décidée par D5.
- OQ-4 : nom et responsabilité de l’icône réglés par D3, nom corrigé par D6, fichiers fournis dans public/ (D7) ; fichier de l’icône encore attendu du porteur du projet avant la sortie.
