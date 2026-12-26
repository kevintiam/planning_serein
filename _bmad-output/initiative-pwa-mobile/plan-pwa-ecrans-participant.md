---
title: 'Écrans participant sur téléphone et cibles tactiles de 44 px'
type: feature
ticket: ''
created: '2026-12-26'
status: built
baseline_revision: '6380f04667fb1202e4b1a1c0ec80dbe4420e173f'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: []
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-ecrans-telephone/epic-ecrans-telephone.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** À 360 px, « Mes tâches » affiche une grille de 700 px dans un cadre qui défile : activités écrites lettre par lettre, horaires qui débordent (R7, C7). L’indicateur « Mes indisponibilités » est coupé. Sur tous les écrans téléphone, de nombreuses cibles mesurent de 16 à 41 px de haut (C6).

**Approach:** Sous le seuil téléphone, le planning du participant prend une présentation lisible sans défilement horizontal, et une règle commune porte toutes les cibles tactiles à 44 × 44 px. Au-dessus du seuil, rien ne change.

**Décision du porteur du projet (2026-12-26) :** « Mes tâches » devient une liste par jour ; seuls les jours avec une tâche apparaissent, avec l’activité et l’horaire en entier.

## Boundaries & Constraints

**Always:**
- Seuil unique : `@media (max-width: 760px)` (AD-9). Au-dessus, rendu inchangé (C3).
- Dès 360 px, les écrans participant (déclarer, valider, consulter) n’ont aucun défilement horizontal, ni de la page ni d’un cadre, et aucun texte coupé.
- Le rendu téléphone du planning est un composant réutilisable, que l’epic 6 étendra aux actions de l’administrateur (AD-9).
- Cibles d’au moins 44 × 44 px sur tous les écrans téléphone : connexion, inscription, page introuvable, espace des deux rôles, dialogues et messages (C6).
- Le filtre par activité s’applique aussi à la présentation téléphone. L’impression garde la grille du mois.

**Never:**
- Changer les règles de déclaration, de planning ou de publication, l’API, ou les données lues.
- Refaire la mise en page téléphone du planning administrateur ou de « Mon équipe » (epic 6) : seules leurs cibles grandissent.
- Ajouter la mise à jour au retour et « Réessayer » (R16, story suivante), ou une dépendance.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Tâches publiées | Participant, 360 px | Activité, horaire et date lisibles, dans l’ordre des dates | — |
| Deux tâches le même jour | 360 px | Regroupées sous la même date, dans l’ordre des heures | — |
| Tâche aujourd’hui | 360 px | Date du jour repérée | — |
| Mois publié sans tâche | 360 px | Message « Aucune tâche pour vous ce mois-ci. » | — |
| Mois non publié | 360 px | Seul le message « en préparation » existant | — |
| Déclaration | 360 px | Grille de 7 jours entière, en-têtes de 44 px de haut | — |
| Mois au nom long | « septembre 2027 » | Titre entier, flèches et « Aujourd’hui » visibles | — |
| Administrateur | 360 px | Même grille qu’avant, cibles de 44 px | — |
| Ordinateur, impression | Plus de 760 px ou papier | Inchangés | — |

</frozen-after-approval>

## Code Map

- `src/components/PlanningCalendar.jsx` -- grille du mois. Carte de tâche (`<article className="task">`, `data-activity`) à partager plutôt qu’à recopier.
- `src/components/Workspace.jsx` (299 lignes, limite 300) -- monte `PlanningCalendar` avec `displayedTasks` (filtrées). Aucune ligne libre : le choix du rendu va dans un autre composant.
- `src/app/api/planning/route.js` -- un participant ne reçoit que ses tâches publiées. Ne pas modifier.
- `src/domain/calendar.js` -- `todayKey`, dates à midi pour éviter le fuseau ; accueille le regroupement par jour (fonction pure).
- `src/app/styles/responsive.css` (191 lignes) -- règles téléphone, `.stats`, `.month-nav`, déclaration compacte (`:has(.selectable)`). Dernière feuille importée.
- `src/app/styles/calendar.css` (286), `tasks.css` (219), `panels.css` (296) -- près de la limite : nouvelles règles dans de nouvelles feuilles.
- `src/app/styles/print.css` -- masque les contrôles, remet la grille en pleine largeur.
- `tests/navigation.test.mjs` -- modèle de lecture des feuilles CSS (`rules`, `rule`, `value`), à extraire dans `tests/helpers/`.
- Mesures à 360 px avant changement : flèches 38 × 38, « Aujourd’hui » 36, filtres 28, « Retirer » 37 × 16, en-têtes de semaine 34, boutons 40, « Fermer » 36, liens de connexion 18 à 41, marque 34 à 37.
- `.env` pointe vers la base de production : recette seulement sur base PGlite jetable.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/calendar.js` -- regrouper les tâches par jour, triées par date puis heure, avec un libellé de date lisible.
- [x] `src/components/TaskCard.jsx`, `src/components/PlanningAgenda.jsx`, `src/components/PlanningCalendar.jsx` -- carte partagée, rendu téléphone, et affichage des deux rendus pour le participant (CSS choisit lequel).
- [x] `src/app/styles/agenda.css`, `src/app/styles/touch.css`, `src/app/globals.css` -- rendu téléphone et règle commune des 44 px, importées à la fin.
- [x] `src/app/styles/responsive.css` -- indicateurs et barre du mois à 360 px.
- [x] `tests/planning-agenda.test.mjs`, `tests/touch-targets.test.mjs`, `tests/helpers/css.mjs` -- matrice, cibles, seuil unique, impression.
- [x] `docs/ARCHITECTURE.md`, `docs/STRUCTURE.md` -- rendu téléphone et règle des cibles.

**Acceptance Criteria:**
- Given un participant à 360 px, when il ouvre ses tâches ou sa déclaration, then aucun élément visible ne dépasse son cadre en largeur.
- Given un écran téléphone quelconque de l’application, when on mesure chaque bouton, lien, champ et jour, then tous font au moins 44 × 44 px.
- Given un écran de 1280 px, when on compare les captures avant et après, then elles sont identiques.

## Implementation Notes

- `PlanningCalendar.jsx` rend la liste (`PlanningAgenda.jsx`) et la grille pour le participant ; `agenda.css` choisit. `TaskCard.jsx` est la carte partagée. `touch.css` est importée en dernier.
- `touch.css` ne fixe `min-width` que sur les boutons à icône ou à mot court : posée sur tous, elle écrasait les boutons de `.actions` sous leur texte (vu sur capture, corrigé, testé).
- Le filtre par activité revient à « Toutes » au changement de mois : aucune phrase propre au filtre n’est nécessaire.
- Vérifié : `npm run check`, `npm test` (166), `npm run build`, `npm run test:http`. Chrome sans fenêtre, base PGlite jetable, à 360 et 760 px : aucun débordement sur les écrans participant, aucune cible sous 44 px (dialogues, panneau Profil, message, aide iPhone et code d’invitation compris à 360 px), validation d’un mois menée au bout. Largeur 390 px non mesurée.
- À 1280 px, captures avant et après identiques, à un lissage de texte près sur « Mes tâches » et l’accueil. La capture pleine page relance l’animation des tâches : comparer avec `prefers-reduced-motion`.

## Plan Change Log

## Review Triage Log

**2026-12-26 :** pas de relecteur indépendant lancé (`lenses_ran` vide). Relecture du diff, des captures et des mesures par l’auteur du changement ; deux défauts trouvés et corrigés (boutons d’action écrasés, initiales coupées dans la pastille).

## Verification

**Commands:**
- `npm run check` -- expected : fichiers conformes.
- `npm test` -- expected : tous les tests passent.
- `npm run build` puis `npm run test:http` -- expected : succès.

**Manual checks (if no CLI):**
- Chrome sans fenêtre à 360, 390, 760 et 1280 px, les deux rôles, base PGlite jetable : largeurs, cibles, captures.
- Vrais iPhone et Android : recette de sortie C9.
