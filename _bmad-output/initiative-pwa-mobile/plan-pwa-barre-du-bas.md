---
title: 'Barre de navigation en bas sur téléphone'
type: feature
ticket: ''
created: '2026-12-21'
status: built
baseline_revision: '2a5a2a88a5fe6b3b90193550a0699c30065d45dc'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-ecrans-telephone/epic-ecrans-telephone.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sur téléphone (760 px de large ou moins), la navigation est une rangée d’onglets d’environ 37 px en haut de page, sous l’avatar, la déconnexion et le réglage des notifications. Rien n’y ressemble à une application de téléphone (R5, vision du PRD).

**Approach:** Sous le seuil téléphone, une barre d’icônes fixée en bas remplace cette rangée : une entrée par section du rôle, qui passe par la fonction de navigation unique, et une entrée qui ouvre un panneau de compte. Au-dessus du seuil, rien ne change.

**Décisions du porteur du projet (2026-12-21) :** troisième entrée « Profil » ; libellés courts sous les icônes.

## Boundaries & Constraints

**Always:**
- **Seuil téléphone unique (AD-9) :** 760 px, le seuil actuel. Il est déclaré une fois dans `tokens.css`, par un commentaire de référence, et toute règle téléphone s’écrit `max-width: 760px` (une variable CSS ne vaut rien dans une condition `@media`). Au-dessus du seuil, la barre latérale et les écrans restent tels quels (C3).
- **Entrées de section :**
  - celles de `SECTIONS[role]`, dans cet ordre, avec les icônes de la barre latérale (une seule source des tracés) ;
  - libellés courts, visibles sous l’icône : « Disponibilités » et « Tâches » pour le participant, « Planning » et « Équipe » pour l’administrateur ;
  - l’entrée active porte `aria-current="page"` et le même repère visuel que dans la barre latérale ;
  - un toucher passe uniquement par `model.setTab`, donc par `navigate` avec sa garde ;
  - les entrées sont désactivées quand `navDisabled` est vrai.
- **Entrée « Profil » et panneau de compte :** une troisième entrée, « Profil », avec une icône de compte, ouvre un panneau qui montre l’avatar, le nom, le courriel, le réglage des notifications et « Se déconnecter ». Le panneau :
  - est un `<dialog>` natif ouvert en modal, comme `ConfirmDialog`, sans adresse propre (AD-2) ;
  - se ferme par un bouton « Fermer », par Échap ou par un toucher hors du panneau ; le focus revient alors sur l’entrée ;
  - réutilise `NotificationSetting` (absent sans clé VAPID) et `model.signOut`, avec sa garde et l’oubli de l’appareil.
- **Barre :**
  - fixée en bas, chaque entrée mesure au moins 44 × 44 px (C6) ;
  - `viewportFit: 'cover'` dans le viewport, marge `env(safe-area-inset-bottom)` sous les icônes ;
  - en paysage, marges `env(safe-area-inset-left/right)`, pour qu’aucun contenu ne passe sous l’encoche ;
  - le zoom reste libre ;
  - les couleurs, rayons et ombres viennent de `tokens.css`.
- **Rien n’est caché sous la barre :**
  - le bas de l’espace réserve la hauteur de la barre et de la zone sûre ;
  - les messages (Toast) passent au-dessus de la barre et tiennent dans la largeur de l’écran dès 360 px ;
  - la barre elle-même ne crée aucun défilement horizontal dès 360 px.
- **Haut de l’écran sur téléphone :** les onglets, l’avatar, la déconnexion et le réglage des notifications quittent l’en-tête ; la marque reste.
- **Impression :** la barre et le panneau sont masqués.

**Never:**
- changer les sections, leurs adresses (`viewPath`), `navigate` et sa garde, ou la barre latérale au-dessus de 760 px ;
- mettre le sélecteur de mois dans la barre : il reste dans `MonthBar` ;
- donner une adresse au panneau, ou ajouter une bibliothèque d’icônes ou de composants ;
- faire maintenant ce qui appartient aux stories suivantes :
  - la mise en page à 360 px des écrans participant et administrateur ;
  - la mise à jour au retour et « Réessayer » ;
  - la recette de sortie C9.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Participant, téléphone | 360 à 760 px | Barre : Disponibilités, Tâches, Profil ; section courante active | — |
| Administrateur, téléphone | 360 à 760 px | Barre : Planning, Équipe, Profil | — |
| Toucher une section | Autre section | Même mois, nouvelle section ; `aria-current` suit | — |
| Section active | Toucher la section courante | Rien ne se passe | Adresse identique : aucune navigation |
| Brouillon non enregistré | `declaration.dirty` | Confirmation ; si refus, rien ne change | Garde existante |
| Chargement | `navDisabled` | Entrées de section désactivées | — |
| Panneau | Toucher « Profil » | Panneau ouvert ; Fermer, Échap ou toucher dehors le ferment | Focus rendu à l’entrée |
| Sans clé VAPID | Prévisualisation | Panneau sans réglage des notifications, déconnexion présente | — |
| Déconnexion | Depuis le panneau, brouillon non enregistré | Même garde que la barre latérale, puis oubli de l’appareil et déconnexion | — |
| Ordinateur | Plus de 760 px | Pas de barre du bas ; barre latérale inchangée | — |
| iPhone installé | Barre d’accueil, paysage | Icônes au-dessus de la zone sûre ; rien sous l’encoche | — |
| Message | Téléphone | Au-dessus de la barre, dans la largeur de l’écran | — |
| Impression | Toute largeur | Ni barre ni panneau | — |

</frozen-after-approval>

## Code Map

- `src/components/Sidebar.jsx` -- `ICONS` (l.5-10) et `NavIcon` (l.12-26), SVG au trait en `currentColor`, à extraire dans un composant partagé avec une icône de compte en plus. `<nav>` de `<button>` avec `active`, `aria-current` et `disabled={tabsDisabled}` (l.58-72). Bloc `.profile` (l.81-92) : avatar, nom, courriel, `NotificationSetting`, « Se déconnecter ».
- `src/components/Workspace.jsx` (278 lignes, limite 300) -- `TAB_LABELS` (l.23-26), `tabs` (l.67), `navDisabled` (l.69), montage de `Sidebar` (l.78-88), dialogues hors de `<main>`. Sortir `TAB_LABELS` dans un module de `src/domain/` pour rester sous 300 lignes.
- `src/hooks/useWorkspace.js` -- `navigate` (l.41-47) et sa garde `allowLeave`, `setTab`, `signOut`, `notifications`. À réutiliser, ne pas modifier.
- `src/domain/addresses.js` -- `SECTIONS` (l.9-12), ordre et section par défaut. Ne pas modifier.
- `src/components/ConfirmDialog.jsx`, `src/app/styles/panels.css` (l.189) -- modèle du `<dialog>` modal.
- `src/components/NotificationSetting.jsx` -- renvoie `null` sans clé ; son commentaire (l.21) suppose que `.profile > button` est le seul bouton de déconnexion de la barre latérale. Garder cette convention.
- `src/app/layout.jsx` (l.38-42) -- viewport sans `viewportFit`. `appleWebApp` n’a pas de `statusBarStyle` : la barre d’état d’iOS reste opaque, donc pas de marge en haut.
- `src/app/styles/responsive.css` (232 lignes) -- à 760 px : `.sidebar` en grille (l.53-62), `nav` en ligne 2 (l.72-86), `.profile` en `display: contents` (l.95-115), `.content` à 24px 16px 40px. `tokens.css` : palette (`--forest`, `--paper`, `--clay`, `--r-*`, `--shadow-*`). `sidebar.css` : style de l’onglet actif.
- `src/app/styles/toasts.css` -- `.toast-container` en `fixed`, `bottom: 28px`, `right: 28px`, `min-width: 320px`, sans règle téléphone. `print.css` (l.21-33) : liste des éléments masqués. `globals.css` : ordre des imports, `responsive.css` en dernier.
- `tests/workspace-navigation.test.mjs` -- banc du vrai `useWorkspace` (runtime React et routeur simulés). Aucun rendu de composant en test : la logique testable va dans des fonctions pures de `src/domain/`.
- `scripts/check-structure.mjs` -- 300 lignes au plus, un commentaire par fichier, pas de `fetch(` dans un `.jsx`.
- Recette visuelle sans outil dans le dépôt : les stories précédentes pilotaient Chrome sans fenêtre (CDP) sur le build de production, avec une base PGlite jetable. Scripts hors dépôt : `C:\Users\tiamk\AppData\Local\Temp\claude\s\871005109878\scratchpad\captures\serveur-demo.mjs` et `captures.mjs`.
- `.env` pointe vers la base de production : ne lancer ni `npm run dev` ni rien qui y écrit.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/navigation.js` -- libellés des sections par rôle (sortis de `Workspace.jsx`) et `navItems(role)` : entrées de la barre dans l’ordre de `SECTIONS`. Fonction pure, testable.
- [x] `src/components/NavIcon.jsx` -- tracés et `NavIcon` extraits de `Sidebar.jsx`, plus l’icône de compte. `Sidebar.jsx` l’importe sans autre changement.
- [x] `src/components/BottomBar.jsx`, `src/components/AccountPanel.jsx` -- la barre et le panneau.
- [x] `src/components/Workspace.jsx` -- monter la barre et le panneau, gérer son ouverture, utiliser `navItems`.
- [x] `src/app/layout.jsx` -- `viewportFit: 'cover'`.
- [x] `src/app/styles/bottom-bar.css` (importée avant `responsive.css`), `tokens.css`, `responsive.css`, `toasts.css`, `print.css` -- barre, panneau, réserve du bas, zone sûre, en-tête allégé, messages au-dessus de la barre, impression.
- [x] `tests/navigation.test.mjs` -- `navItems` pour chaque rôle. Lire les feuilles CSS pour vérifier : barre absente au-dessus de 760 px, entrées d’au moins 44 px, zone sûre, impression, message au-dessus de la barre.
- [x] `docs/ARCHITECTURE.md`, `docs/STRUCTURE.md` -- navigation sur téléphone, seuil unique, nouveaux composants.

**Acceptance Criteria:**
- Given un participant sur un écran de 360 × 740 px, when il touche « Tâches », then le planning du même mois s’affiche, l’entrée devient active, et la page ne défile pas horizontalement à cause de la barre.
- Given un écran de 1280 px de large, when un administrateur ou un participant ouvre l’espace, then la barre latérale s’affiche comme avant, sans barre du bas.
- Given l’application installée sur iPhone, when la barre s’affiche, then ses icônes restent au-dessus de la barre d’accueil et chaque entrée mesure au moins 44 × 44 px. À vérifier en recette sur appareil.

## Implementation Notes

- `src/domain/navigation.js` : `TAB_LABELS` et `sidebarTabs(role)` pour la barre latérale (libellés longs, aussi dans le fil d’Ariane), `SHORT_LABELS` et `navItems(role, current, disabled)` pour la barre du bas. Chaque entrée porte `current` et `disabled` : l’entrée active et la désactivation pendant un chargement sont testées sans rendu.
- `BottomBar.jsx` affiche les entrées de `navItems`, puis « Profil » (`aria-haspopup="dialog"`). Il garde aussi l’ouverture du panneau et la référence de « Profil », pour rendre le focus. Le panneau est rendu à côté de la `<nav>`, pas dedans : masquée au-dessus de 760 px, elle n’emporte pas un panneau modal ouvert. Cela garde `Workspace.jsx` sous 300 lignes après la fusion de l’export PDF. `AccountPanel.jsx` reprend le modèle de `ConfirmDialog` : `showModal()` au montage, `onCancel` empêché puis fermeture par React. Le contenu couvre tout le `<dialog>` (`padding: 0`) : un clic dont la cible est le `<dialog>` lui-même vient du fond. Le focus revient sur « Profil » dans le nettoyage de l’effet, une fois la page sortie de l’inertie.
- `bottom-bar.css` : barre de 64 px (`--bottom-bar`, `tokens.css`) plus la zone sûre ; les entrées s’étirent à 51 px (minimum 50, C6 tenu). Le panneau est une feuille posée en bas, et le réglage des notifications y reprend les couleurs du fond clair.
- Couleurs sur fond forêt partagées par les deux barres : `--on-forest`, `--on-forest-muted`, `--on-forest-line` dans `tokens.css`. `sidebar.css` les utilise, aux mêmes valeurs.
- Zone sûre en paysage : `body` reçoit `padding-inline: env(safe-area-inset-left/right)`. La barre latérale fixe s’élargit d’autant (`sidebar.css`), et le bandeau du téléphone déborde sur ces marges (`responsive.css`). Sans encoche, toutes ces valeurs valent 0 et rien ne change.
- Téléphone : l’ancienne grille de `.sidebar` (onglets, avatar, déconnexion, notifications) est retirée de `responsive.css`. Il reste la marque, et `.main-area` réserve la barre. Le commentaire de `NotificationSetting.jsx` qui citait `.profile > button` (règle supprimée) est mis à jour, et le conteneur propre est gardé.
- Panneau : « Se déconnecter » ferme le panneau avant `model.signOut`, pour qu’un échec reste visible dans le message. L’échec de l’interrupteur des notifications s’affiche dans le panneau (`Feedback`) (revue, constat 1).
- Vérifié : `npm run check`, `npm test` (144 tests), `npm run build` puis `npm run test:http`. Recette Chrome sans fenêtre (CDP) sur le build de production, avec une base PGlite jetable, à 360 × 740, 760 et 1280 px pour les deux rôles. Résultats : pas de défilement horizontal, entrées de 112 × 51 px, toucher d’une section (même mois, `aria-current` qui suit), toucher de la section courante sans effet, panneau modal fermé par Échap, par un toucher dehors et par « Fermer » avec retour du focus, message à 12 px des bords au-dessus de la barre, ni barre ni panneau à l’impression, pas de barre à 1280 px. Zone sûre simulée (`Emulation.setSafeAreaInsetsOverride`, 47/47/21 px) à 844 × 390 et 740 × 360 : le contenu reste hors de l’encoche. Le réglage des notifications du panneau a été contrôlé par un balisage injecté, car ce build n’a pas de clé VAPID.

## Plan Change Log

## Review Triage Log

**Passe 1 (2026-12-21, lentille quick) :** 4 constats. high 0, medium 2, low 2. Routes : patch 3, defer 1.

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | `AccountPanel.jsx` : un échec de « Se déconnecter » (`model.error`) ou de l’interrupteur des notifications (`notifications.error`) ne s’affiche que dans le `Toast` de `.content`, rendu inerte et caché sous la feuille du panneau modal | medium | patch | Confirmé à 360 × 740 : la feuille couvre de 550 à 740 px, et le message va de 600 à 664 px, hors de la couche supérieure. Correctif : le panneau se ferme avant `onSignOut`, et l’échec de la déconnexion s’affiche donc dans le message. L’échec de l’interrupteur s’affiche dans le panneau (`Feedback`). Recette : route de déconnexion forcée à 500, panneau fermé, message « La déconnexion a échoué. » visible, focus sur « Profil » ; puis déconnexion réelle vers `/connexion`. |
| 2 | `sidebar.css` : en paysage, un iPhone à encoche (812 à 932 px, donc au-dessus du seuil) affiche la barre latérale fixe sans défilement ; le réglage des notifications et « Se déconnecter » sortent de l’écran (390 px de haut pour environ 600 px de contenu) | medium | defer | Réel et antérieur au changement : `position: fixed; inset: 0 auto 0 0`, sans `overflow`, et le diff ne fait qu’ajouter la marge de l’encoche. Le corriger change la barre latérale au-dessus de 760 px, ce que l’intention exclut (Never). |
| 3 | `bottom-bar.css` : la réserve (`--bottom-bar`, 64 px) est fixe, mais la barre n’a qu’un `min-height` ; un texte agrandi par le système l’allonge, et le commentaire affirme qu’elle « reste égale à la réserve » | low | patch | Réel seulement avec un texte agrandi (environ +3 px à 130 %). La marge du bas de `.content` (40 px) et l’écart du message (12 px) l’absorbent. Correctif direct : le commentaire décrit cette limite. Borner la hauteur couperait les libellés : rejeté. |
| 4 | Commentaires périmés : `NotificationSetting.jsx` (« seul enfant direct », faux dans le panneau), `notifications.css` (renvoi à `responsive.css`), `docs/STRUCTURE.md` (interrupteur du seul bloc profil) | low | patch | Confirmé : la règle `.profile > button` de `responsive.css` a été supprimée, et `.account-panel-body` a aussi « Fermer » comme enfant direct. Les trois textes sont corrigés. |

## Design Notes

**Pourquoi un `<dialog>` modal :** le panneau n’a pas d’adresse (AD-2). `showModal()` donne gratuitement la couche supérieure (au-dessus de la barre), le piège du focus et Échap, comme les dialogues existants.

**Seuil à 760 px :** c’est déjà le seuil de `responsive.css`, `install.css` et `notifications.css`. Le garder évite de déplacer le basculement des écrans existants.

## Verification

**Commands:**
- `npm run check` -- expected : tous les fichiers conformes.
- `npm test` -- expected : tous les tests passent, nouveaux compris.
- `npm run build` puis `npm run test:http` -- expected : succès.

**Manual checks (if no CLI):**
- Chrome sans fenêtre, sur le build de production et une base PGlite jetable, à 360 × 740, 760 et 1280 px, pour les deux rôles. À vérifier :
  - captures de la barre et du panneau ;
  - `scrollWidth` égal à `innerWidth` à 360 px avec le panneau fermé ;
  - toucher d’une section : même mois, et `aria-current` qui suit ;
  - entrées d’au moins 44 × 44 px (`getBoundingClientRect`) ;
  - pas de barre à 1280 px.
- Sur iPhone et Android, après déploiement : zone sûre, paysage, application installée.
