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

- R1 (parent R1 ; décisions D6, D7) : Un utilisateur installe Planning Serein depuis Android avec Chrome ou depuis un iPhone, puis l'ouvre en plein écran depuis l'icône de son écran d'accueil ; le nom sous l'icône est « Planning Serein », l'icône est tirée de `planing-app.png` et l'onglet du navigateur montre `logo-web.png`.
- R2 (parent R2) : Avant installation, un bouton d'installation est proposé là où le navigateur le permet et une aide pas à pas l'est sur iPhone ; ni l'un ni l'autre n'apparaît une fois l'application installée.
- R3 (parent R3) : Sur iPhone et sur Android avec Chrome, un utilisateur connecté dans le navigateur au moment de l'installation ouvre l'application installée sur son espace, sans nouvelle connexion, tant que sa session est valide.
- R4 (parent R4 ; architecture AD-2) : Chaque section et chaque mois de l'espace connecté ont leur adresse (`/participant/disponibilites/AAAA-MM`, `/participant/planning/AAAA-MM`, `/admin/planning/AAAA-MM`, `/admin/equipe/AAAA-MM`) ; ouvrir l'une d'elles affiche cette section et ce mois, changer de section ou de mois change l'adresse et le bouton retour revient à l'écran précédent ; un mois absent ou invalide affiche le mois courant à l'heure d'Ottawa.
- R5 (parent R4 ; architecture AD-2) : Quand la session a expiré, à l'ouverture d'une page comme pendant l'usage, l'utilisateur passe par la connexion puis revient à l'adresse qu'il visait ; une adresse de retour externe, ou d'un autre rôle, mène à son espace par défaut.
- R6 (parent R19 ; architecture AD-7) : Depuis l'application, l'administrateur réinitialise le mot de passe d'un participant sans e-mail ni script ; un mot de passe provisoire lui est affiché une seule fois ; toutes les sessions du participant sont fermées et ses abonnements aux notifications conservés.
- R7 (parent R19 ; architecture AD-7) : À sa connexion suivante avec le mot de passe provisoire, le participant doit choisir un nouveau mot de passe avant d'accéder à son espace.

## Constraints

- C1 (parent C1) : La session reste fixe à sept jours, sans renouvellement, dans le navigateur et dans l'application installée.
- C3 (parent C3) : L'installation reste facultative ; tous les usages actuels du navigateur restent disponibles.
- C4 (parent C4) : Une adresse, qu'elle vienne d'un lien, d'un retour après connexion ou d'une notification, n'accorde aucun droit ; session et rôle sont revérifiés.
- C6 (parent C6) : Les éléments tactiles des écrans de cet epic (aide d'installation, réinitialisation, changement de mot de passe) mesurent au moins 44 × 44 px sur téléphone.
- C9 (parent C9) : Le Done when se vérifie sur un vrai iPhone et un vrai Android avec Chrome ; les faits plateforme de la recherche technique sont revérifiés avant la sortie.
- C12 (parent C12) : Comptes, déclarations et plannings existants restent valides ; rôles, invitation et création de compte sont conservés.
- C16 (architecture AD-1, AD-2, AD-4) : Une seule fonction de navigation applique la garde des changements non enregistrés ; une seule fonction traite les 401 ; ni la connexion, ni l'inscription, ni le changement de mot de passe ne touchent aux abonnements aux notifications.
- C17 (architecture AD-3 ; Consistency Conventions) : La CSP de production déclare `manifest-src 'self'` ; le mois courant est calculé à l'heure `America/Toronto` par une seule fonction de `src/domain/calendar.js`.

## Done when

1. Sur un vrai iPhone et un vrai Android (Chrome), l'application s'installe, s'affiche sous le nom « Planning Serein » avec l'icône du porteur du projet et s'ouvre en plein écran, déjà connectée quand la session du navigateur est valide (R1 à R3).
2. Chaque section et chaque mois s'ouvrent par leur adresse ; une adresse interne ouverte avec une session expirée ramène après reconnexion à cette même adresse ; une adresse externe est refusée (R4, R5, C4).
3. L'administrateur réinitialise le mot de passe d'un participant depuis l'application, sans e-mail ni script ; le participant se reconnecte avec le mot de passe provisoire et doit le remplacer (R6, R7).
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
- architecture — _bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md, AD-1, AD-2, AD-4, AD-7

## Notes

- Decision: 2026-11-23 — Le socle de l'initiative (manifeste, icônes, viewport, outillage de recette) forme les premières stories de cet epic, au lieu d'un epic de socle séparé.
- Decision: 2026-11-23 — Les décisions communes sont tranchées dans l'architecture (AD-1, AD-2, AD-4, AD-7 pour cet epic).
- Decision: 2026-11-23 — Les images de public/ (planing-app.png, icone-notif.png, logo-web.png) sont les icônes du porteur du projet (décisions D3) ; l'application doit les utiliser.
- Assumption: D'après leurs noms, planing-app.png est l'icône de l'application installée, icone-notif.png l'icône des notifications, et logo-web.png le logo et l'icône d'onglet du site ; à confirmer au raffinement de cet epic.
- Decision: 2026-11-23 — Une réinitialisation par l'administrateur (R19) ferme les sessions du participant et conserve ses abonnements aux notifications (architecture AD-7).
