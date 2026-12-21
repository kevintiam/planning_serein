---
title: 'Export PDF du programme, une page, pour l’administrateur'
type: feature
ticket: ''
created: '2026-12-21'
status: built
baseline_revision: 'f13cfdcc1259e8e17278efb0eaf4909f91bc0d6b'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** L’administrateur refait à la main, dans un traitement de texte, le programme qu’il diffuse à l’équipe (modèle : `Programme-COM-Octobre.pdf`, hors dépôt, à la racine du dossier principal). Planning Serein connaît déjà toutes les tâches, mais ne sait que les imprimer telles qu’à l’écran ou les exporter en `.ics`.

**Approach:** Un bouton « Exporter (PDF) », réservé à l’administrateur, télécharge un PDF d’une seule page au format du modèle. Le tableau a l’année dans la case d’angle, une colonne par date (« Dimanche » / « 04 octobre ») et une ligne par activité. Les cases portent les prénoms en majuscules, un par ligne. Le PDF est produit dans le navigateur, sans nouvelle dépendance, comme l’export `.ics`.

**Décision (porteur du projet, 2026-12-21) :** le PDF couvre **le mois affiché**, une page par mois, comme le modèle. L’export annuel n’est pas retenu.

## Boundaries & Constraints

**Always:**
- **Une seule page A4**, quel que soit le volume :
  - jusqu’à 5 colonnes de dates : portrait ;
  - au-delà : paysage ;
  - puis la taille du texte baisse jusqu’à ce que tout tienne.
- **Colonnes :** les jours qui ont au moins une tâche dans la période, triés.
- **Lignes :** les activités qui ont au moins une tâche, dans l’ordre de `ACTIVITIES`. Libellés en majuscules accentuées : STORIES, PHOTO, SÉLECTION, CRÉATION, RÉDACTION, VIGNETTE, CITATIONS, VIDÉO INVITATION, VALIDATION, PUBLICATION. Un intitulé ancien absent de la liste vient après, en majuscules.
- **Noms :** le prénom (premier mot du nom) en majuscules. Si plusieurs participants de l’équipe partagent ce prénom, on ajoute l’initiale du dernier mot et un point (« KEVIN W. »). Dans une case, les noms sont triés par heure de début, puis par nom.
- **Style du modèle :** bordures noires fines, en-tête orange saumon, lignes alternées gris clair, libellés des lignes en gras, police Helvetica. Titre au-dessus du tableau : nom de l’équipe et mois.
- **Fichier :** nommé `Programme-<Mois>-<AAAA>.pdf`, sans accents (`Programme-Decembre-2026.pdf`). Il exporte les tâches que l’administrateur voit, que le mois soit publié ou non.
- **Code :** modules purs dans `src/domain`, testés par `node:test`. Fichiers ≤ 300 lignes et commentés, en français.

**Never:**
- Ajouter une dépendance npm, une route serveur ou une migration.
- Montrer le bouton à un participant.
- Reproduire le surlignage jaune ou les noms entre parenthèses du modèle : l’application n’a pas cette information.
- Toucher au bouton « Imprimer », à l’export `.ics` ou aux styles d’impression.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Mois type | Tâches sur 4 dimanches, 7 activités | 1 page portrait, 4 colonnes, 7 lignes, comme le modèle | — |
| Plusieurs noms | 3 participants en Stories le même jour | 3 noms empilés, triés par heure puis nom | — |
| Homonymes | « Kevin Tiam » et « Kevin Wamba » | KEVIN T. et KEVIN W. | — |
| Beaucoup de dates | 22 jours avec tâches | Paysage, texte réduit, 1 page | — |
| Caractère hors Latin-1 | Nom avec emoji ou idéogramme | Caractère remplacé par « ? », PDF valide | — |
| Aucune tâche | Mois vide | Bouton absent (comme « Imprimer ») | — |
| Participant | Rôle participant | Aucun bouton PDF | — |

</frozen-after-approval>

## Code Map

- `Programme-COM-Octobre.pdf` (dossier principal, non suivi) -- modèle visuel à reproduire.
- `src/domain/activities.js` -- `ACTIVITIES`, ordre des lignes ; ne pas modifier.
- `src/domain/ics.js:66-77` -- `downloadIcs` : modèle de téléchargement Blob + lien ; ne pas modifier.
- `src/domain/calendar.js` -- `monthDays`, `monthLabel` ; jours lus avec l’heure `T12:00:00` pour éviter les décalages de fuseau.
- `src/components/Workspace.jsx:42-48, 172-192` (278 lignes) -- `handleExportIcs` et barre du mois. Le bouton s’ajoute à côté d’« Exporter (.ics) », sous `admin`. Rester ≤ 300 lignes : la logique va dans le domaine.
- `src/app/api/planning/route.js:84-93` -- forme d’une tâche côté client : `{ id, participant_id, day, start, end, title, name }`. `data.members` donne `{ id, name }` pour l’administrateur.
- `scripts/check-structure.mjs` -- ≤ 300 lignes, un commentaire par fichier, pas de `fetch(` en `.jsx`.
- `tests/notifications-domain.test.mjs` -- modèle de test pur (`node:test`, `assert/strict`).

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/programme.js` -- `programmeGrid({ tasks, members, month })` → `{ year, title, columns, rows }` ; `displayNames(members)` ; `programmeFilename(month)` -- modèle du tableau, indépendant du rendu.
- [x] `src/domain/pdf.js` -- `tablePdf(grid)` → `Uint8Array` : PDF 1.4 écrit à la main (Helvetica et Helvetica-Bold, `WinAnsiEncoding`, tables de largeurs pour couper et centrer, échappement de `\`, `(`, `)`), une page A4, orientation et taille de texte automatiques ; `downloadPdf(filename, bytes)`.
- [x] `src/components/Workspace.jsx` -- bouton « Exporter (PDF) » pour l’administrateur, message « Programme exporté en PDF. ».
- [x] `tests/programme.test.mjs` -- chaque ligne de la matrice : colonnes, lignes, noms, homonymes, intitulé ancien, page unique, paysage, caractère remplacé, en-tête `%PDF-` et table `xref` aux bons décalages.
- [x] `docs/STRUCTURE.md`, `README.md` -- mentionner les deux modules et l’export PDF.

**Acceptance Criteria:**
- Given le planning de décembre affiché par l’administrateur, when il touche « Exporter (PDF) », then un fichier `Programme-Decembre-2026.pdf` se télécharge et s’ouvre sur une seule page lisible au format du modèle.
- Given un mois de 4 dimanches, when on compare le PDF au modèle, then on retrouve la case d’angle avec l’année, l’en-tête orange, les lignes alternées et les prénoms en majuscules.

## Implementation Notes

- **Mise en œuvre directe**, sans sous-agent : c'était annoncé au porteur du projet quand il a choisi de garder le plan entier. Le contexte de la session évite une reprise à froid.
- **Fichiers :**
  - `src/domain/programme.js` : `programmeGrid`, `displayNames`, `programmeFilename`, `canExportProgramme`. `canExportProgramme` est ajoutée pour tester les lignes « Participant » et « Aucune tâche » de la matrice.
  - `src/domain/pdf.js` : `tablePdf`, `downloadPdf`, `winAnsi`.
  - `src/domain/helvetica.js` (nouveau) : tables de largeurs séparées pour garder `pdf.js` lisible. Les valeurs viennent des métriques Base14 de PyMuPDF ; la plage 0x80–0x9F suit l'AFM d'Adobe.
  - `src/components/Workspace.jsx` (297 lignes), `tests/programme.test.mjs` (12 tests), `README.md`, `docs/STRUCTURE.md`.
- **Encodage :** le `TextDecoder('windows-1252')` de Node 24.7 décode 0x80–0x9F comme Latin-1, ce qui donnait un tiret long en « ? ». La plage 0x80–0x9F est donc écrite en dur.
- **Noms :** quand l'initiale est elle aussi partagée, on écrit le nom de famille entier (« MARC TREMBLAY » / « MARC THÉRIAULT »). Un nom n'est jamais coupé en fin de ligne : à 23 colonnes, le « M. » de « JULIEN M. » passait seul à la ligne (vu dans le navigateur, corrigé, test ajouté). Le dédoublonnage dans une case se fait par participant, pas par texte affiché.
- **Hors code :** Prettier a réaligné un bloc `<Toast>` mal indenté depuis le commit de départ. Le contrôle `npx prettier --check src tests` échoue déjà au départ (fins de ligne CRLF de la copie Windows, et 5 fichiers non formatés que ce travail ne touche pas). Ce contrôle a donc été fait sur les fichiers modifiés.
- **Environnement :** la copie a ses propres `node_modules` (`npm ci`). Le dossier principal porte un client Prisma généré pour une autre branche (migration `20261221000000_envois_notifications`), qui faisait échouer les tests d'intégration en P2022.
- **Essai de bout en bout :** base PGlite jetable, `next dev`, Edge sans fenêtre.
  - Administrateur, novembre 2026 (5 dimanches, homonymes JULIEN M./G.) : `Programme-Novembre-2026.pdf` réellement téléchargé, 1 page A4 portrait.
  - Décembre 2026 (23 jours) : 1 page en paysage.
  - Janvier 2027 sans tâche : pas de bouton.
  - Participant : pas de bouton.
  - Le message « Programme exporté en PDF. » s'affiche.
- **Avant la pull request :** le commit a été replacé sur `origin/main` (b71cbac). Le commit de départ `f13cfdc` (activation des notifications, autre session) n'est pas sur GitHub et ne doit pas partir avec cette branche. Deux conflits ont été résolus en gardant `main` : la ligne `notifications.js` de STRUCTURE.md et `model.notifications.error` dans `<Toast>`.

## Plan Change Log

## Review Triage Log

**Passe 1 (lentille quick)** : high 0 · medium 0 · low 3 · false 1 · maybe-false 0. Aucun correctif, aucun report.

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | Le PDF ignore le filtre d'activité de l'écran (`Workspace.jsx`, `handleExportPdf` lit `data.tasks`) | false | rejeté | Le document est le programme du mois, au format du modèle. La règle figée « exporte les tâches que l'administrateur voit, que le mois soit publié ou non » parle de ce que le rôle permet de voir, pas du filtre d'affichage. L'export `.ics` du même écran ignore aussi le filtre. |
| 2 | Les tâches en conflit sont exportées sans marque, et le bouton reste actif | low | rejeté | La règle figée dit d'exporter le brouillon comme le reste. À l'écran, un avis signale le conflit à côté du bouton et « Publier » est bloqué. Bloquer ou marquer serait un choix produit qui ajoute une branche. Signalé au porteur du projet. |
| 3 | Largeur de colonne unique : un nom très long réduit tout le tableau | low | rejeté | Mesuré : 5 dimanches avec MARC TREMBLAY / MARC THÉRIAULT donnent 9 pt au lieu de 12, sans réduction d'échelle. Les 3,3 pt n'arrivent qu'avec 23 dates et un homonyme écrit en entier. Des largeurs par colonne ajouteraient de la logique. Signalé au porteur du projet. |
| 4 | Deux prénoms entièrement hors Windows-1252 s'impriment tous deux « ? », sans initiale | low | rejeté | Il faudrait deux prénoms en écriture non latine dans la même équipe. Le correctif lierait `programme.js` à l'encodage du PDF. |

## Design Notes

PDF minimal valide : en-tête `%PDF-1.4`, objets catalogue → pages → page → flux de contenu → deux polices standard, table `xref` aux décalages exacts, `trailer`. Les textes passent en octets Windows-1252 : les accents français y sont, et un caractère absent devient « ? ». La largeur d’un texte se mesure avec les métriques AFM d’Helvetica (normal et gras), pour couper ou réduire.

## Verification

**Commands:**
- `npm test` -- expected : tous les tests passent, dont `tests/programme.test.mjs`.
- `npm run check` -- expected : aucun fichier > 300 lignes, commentaires présents.
- `npx prettier --check src tests` -- expected : aucun écart.

**Manual checks (if no CLI):**
- Générer un PDF de démonstration (4 dimanches, homonymes) et l’ouvrir : une page, rendu proche de `Programme-COM-Octobre.pdf`.
