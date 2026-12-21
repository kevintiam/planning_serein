# Digest — analyzer — Q2 mise en page selon la largeur de l'écran @ d8094b8

## Mécanisme général
- L'adaptation passe uniquement par le CSS. Les points de rupture sont tous en `max-width` : on part du bureau et on réduit. Il y en a trois : 1100px, 860px et 760px, plus `prefers-reduced-motion`. Ils sont tous dans un seul fichier. `src/app/styles/responsive.css:2 (@media (max-width: 1100px))`, `:25 (@media (max-width: 860px))`, `:49 (@media (max-width: 760px))`, `:216 (@media (prefers-reduced-motion: reduce))` @ d8094b8. Ce sont les seules règles @media du dépôt. **load-bearing**
- `responsive.css` est importé en dernier. À spécificité égale, ses règles l'emportent donc par l'ordre de la source. `src/app/globals.css:3-10 (@import)` @ d8094b8.
- Il n'y a aucune logique JS liée à la largeur. Les composants (Sidebar, calendriers) sont les mêmes à toutes les tailles, seul le CSS les réorganise.
- Le point 860px ne touche que la page d'authentification (`.auth-page`, `.welcome-story`, `.preview-card`). Il ne contient aucune règle de l'espace de travail. `responsive.css:25-47 (@media 860px)` @ d8094b8.

## Barre latérale et navigation par onglets
- Sur bureau :
  - `.workspace` est un conteneur flex qui définit `--sidebar: 268px`. `src/app/styles/sidebar.css:2-6 (.workspace)` @ d8094b8.
  - `.sidebar` est `position: fixed`, collée à gauche sur toute la hauteur, de largeur `var(--sidebar)`, en colonne flex. `sidebar.css:9-16 (.sidebar)` @ d8094b8.
  - `.main-area` est décalée de `margin-left: var(--sidebar)` et mesure `calc(100% - var(--sidebar))`. `src/app/styles/layout.css:3-6 (.main-area)` @ d8094b8. **load-bearing**
- ≤1100px : seule la variable change, `--sidebar: 232px`. Le padding de `.content` passe à 32px 26px 48px (bureau : 44px). `header` passe à `padding-inline: 26px`. `.page-heading` s'empile en colonne. `responsive.css:3-11, 19-22 (@media 1100px)` @ d8094b8.
- ≤760px, la barre latérale devient un en-tête en haut de page. `responsive.css:50-111 (@media 760px)` @ d8094b8. **load-bearing**
  - `.workspace` passe en `display: block` (:50-52).
  - `.sidebar` devient `position: relative; width: 100%`, en grille `1fr auto` (:53-61).
  - Le titre d'équipe, le libellé « ORGANISATION » et la note sont masqués : `.team-title`, `.nav-label`, `.sidebar-note` en `display: none` (:66-70).
  - `nav` occupe toute la 2e rangée et passe en `display: flex`. C'est une barre d'onglets horizontale (:71-79).
  - Chaque `nav button` prend `flex: 1`, centré, `padding: 10px 8px`, `font-size: 13px` (:80-85).
  - `.profile` se place en rangée 1, colonne 2. Le nom et l'email sont masqués, l'avatar passe à 34px. Le bouton « Se déconnecter » passe à `padding: 7px 11px` et `font-size: 12px` (:86-107).
  - `.main-area` reprend `margin-left: 0; width: 100%` (:108-111).
  - `header` passe de `sticky` à `static` (:112-117). Sur bureau il est `position: sticky; top: 0` : `layout.css:8-12 (header)`.
- Les onglets sont les mêmes boutons à toutes les tailles. `aria-current="page"` est posé sur l'onglet actif. `src/components/Sidebar.jsx:45-58 (Sidebar)` @ d8094b8. Les éléments masqués sur mobile sont `Sidebar.jsx:40-44, 59-66, 71-72`.
- Le style actif `nav button.active` n'est pas redéfini sur mobile. `sidebar.css:94-98` @ d8094b8.

## Zone principale (autour des calendriers)
- `.stats` reste en `repeat(3, 1fr)` à toutes les tailles. À ≤760px, seuls l'écart, le padding et les tailles de police baissent. `layout.css:66-71 (.stats)` et `responsive.css:133-148` @ d8094b8.
- La barre du mois :
  - ≤760px : `.month-bar` passe en `flex-wrap: wrap`, `.month-nav` à `width: 100%`, et le `h2` à `flex: 1; min-width: 0`. Sur bureau, le `h2` a `min-width: 190px`. `responsive.css:149-160` et `layout.css:147-151 (.month-nav h2)` @ d8094b8.
  - `.actions:empty` est masqué, et `.actions button` prend `flex: 1` sur toute la largeur. Cela concerne « Publier le planning » et les deux boutons de la barre de validation. `responsive.css:161-163, 189-197` @ d8094b8. Structure : `MonthBar.jsx:26-36`, `AvailabilityCalendar.jsx:64-80`, `Workspace.jsx:126-134`.
- ≤760px, le bouton primaire de `.page-heading` (« Générer un code d'invitation ») passe en `width: 100%`. `responsive.css:127-129` et `Workspace.jsx:76-80` @ d8094b8.

## Grilles des deux calendriers
- Les deux calendriers ont la même structure : `.calendar-scroll`, puis `.week-grid` et `.calendar-grid`. `PlanningCalendar.jsx:16-22 (PlanningCalendar)`, `AvailabilityCalendar.jsx:28-43 (AvailabilityCalendar)` @ d8094b8.
- Règles de base :
  - `.calendar-scroll` a `overflow-x: auto`. `src/app/styles/calendar.css:2-4` @ d8094b8.
  - Les deux grilles ont `grid-template-columns: repeat(7, minmax(0, 1fr)); min-width: 700px`. `calendar.css:6-11 (.week-grid, .calendar-grid)` @ d8094b8. **load-bearing**
  - Une case `.day` a `min-height: 132px; padding: 12px`. `calendar.css:42-49 (.day)` @ d8094b8.
- ≤760px, seul le calendrier qui contient `.selectable` (déclaration des disponibilités) est adapté. `responsive.css:164-184` @ d8094b8. **load-bearing**
  - Il est ciblé par `.calendar-scroll:has(.selectable)` : `min-width: 0`, donc la grille tient dans l'écran.
  - Les boutons de jour de semaine passent à `padding: 10px 4px` et `font-size: 11px`.
  - Les cases passent à `min-height: 64px; padding: 8px`.
  - Le libellé « Disponible / Indisponible » disparaît (`.selectable > span { font-size: 0 }`). Seule la pastille `::before` reste, en 8×8px.
  - L'état reste annoncé par `aria-label` et `aria-pressed`. `AvailabilityCalendar.jsx:53-58` @ d8094b8.
- Le calendrier du planning (admin et participant) ne contient pas `.selectable`. Il garde donc `min-width: 700px` et des cases de 132px, et défile à l'horizontale dans `.calendar-scroll` à toutes les petites largeurs. `PlanningCalendar.jsx:16, 28` @ d8094b8. **load-bearing**
- Calcul de l'analyste à partir des valeurs déclarées, non observé à l'écran (barre de défilement ignorée, 1px de bordure par côté pour `.panel`) :
  - Entre 761px et environ 985px, la place disponible vaut 100vw − 232 − 2×26 − 2, soit moins de 700px. Les **deux** calendriers défilent donc à l'horizontale dans cette plage, car la règle `:has` ne joue qu'à ≤760px.
  - À ≤760px, la place vaut 100vw − 2×16 − 2. Le calendrier du planning défile dès que la largeur est inférieure à environ 734px.

## Fenêtres de dialogue
- Les deux fenêtres sont des `<dialog>` natifs ouverts par `showModal()`. `TaskDialog.jsx:18-22 (TaskDialog)` et `ConfirmDialog.jsx:16-21 (ConfirmDialog, className="confirm")` @ d8094b8.
- `dialog` : `width: min(460px, calc(100% - 32px)); max-height: 90vh; padding: 34px`. Le fond `::backdrop` est assombri et flouté. `src/app/styles/panels.css:96-114 (dialog, dialog::backdrop)` @ d8094b8. **load-bearing**
- `dialog.confirm` : `width: min(400px, calc(100% - 32px)); padding: 28px`. `panels.css:178-181` @ d8094b8.
- ≤760px : `dialog { padding: 28px 22px }`. `responsive.css:211-213` @ d8094b8.
  - Cette règle a la spécificité (0,0,1). Elle est plus faible que `dialog.confirm` (0,1,1), donc la fenêtre de confirmation garde 28px sur les quatre côtés sur mobile. Seule TaskDialog passe à 28px 22px.
- Le bouton de fermeture `.close` est en `position: absolute`, à 16px du haut et de la droite, et mesure 36×36. `panels.css:121-134 (.close)` @ d8094b8.
- Le formulaire de tâche garde « Début » et « Fin » côte à côte (`.form-row` en flex, `gap: 16px`), sans règle mobile. `TaskDialog.jsx:54-63` et `controls.css:124-132 (.form-row)` @ d8094b8.
- `.confirm-actions` est en flex `justify-content: flex-end`, sans `flex-wrap` et sans règle mobile. `panels.css:198-203` @ d8094b8.

## Tableau de l'équipe
- `.table-scroll` est en `overflow: auto` et `table` en `width: 100%`. Le tableau a 3 colonnes (Participant, Déclaration du mois, Jours indisponibles). `panels.css:3-12 (.table-scroll, table)` et `TeamTable.jsx:9-16 (TeamTable)` @ d8094b8.
- `th, td` ont `padding: 16px 24px`, ramené à `14px 16px` à ≤760px. C'est la seule adaptation mobile du tableau. `panels.css:14-20` et `responsive.css:201-204` @ d8094b8.
- Aucune colonne n'est masquée et le tableau n'a pas de `min-width`. Le badge est en `white-space: nowrap`. `controls.css:176-185 (.badge)` @ d8094b8.

## Taille des zones cliquables
- Bouton de base : `padding: 10px 16px; font-size: 14px; line-height: 1.3`, bordure 1px. Cela donne environ 40px de haut (calcul de l'analyste). `controls.css:10-24 (button, .primary, .secondary)` @ d8094b8.
- Flèches de mois : 38×38, sans règle mobile. `layout.css:153-158 (.month-nav button)` @ d8094b8.
- Planning admin : toute la case est cliquable. **load-bearing**
  - `.day-title::after` couvre la case (`position: absolute; inset: 0`), et `.day` est en `position: relative`. `calendar.css:101-106 (.day-title::after)` et `calendar.css:43`.
  - Les tâches laissent passer le clic (`pointer-events: none`). Seul « Retirer » reste cliquable (`pointer-events: auto; z-index: 1`). `calendar.css:126-136`.
  - Structure : `PlanningCalendar.jsx:28-40, 55-63` @ d8094b8.
- « Retirer » est un lien texte : `padding: 0; border: 0; font-size: 12px`, sans règle mobile. `calendar.css:228-238 (.task .remove)` @ d8094b8.
- Calendrier de déclaration ≤760px : chaque case est un bouton de 64px de haut minimum, d'environ 1/7 de la largeur disponible. Les en-têtes de jour font environ 34px de haut (10px + 10px + 11px × 1.3, calcul de l'analyste). `responsive.css:168-177` @ d8094b8.
- Onglets mobiles : environ 37px de haut, car `border: 0` (`sidebar.css:73`) avec `padding: 10px 8px` (`responsive.css:83`). Bouton de déconnexion mobile : environ 32px. `responsive.css:103-107` @ d8094b8.
- Aucune taille ne dépend du type de pointeur, seulement de la largeur.

## Animation
- Sous `prefers-reduced-motion: reduce`, toutes les animations et transitions sont coupées (`!important`). `responsive.css:216-224` @ d8094b8.

## Cherché sans trouver (à d8094b8, chemins exclus du brief retirés)
- Aucune déclaration de viewport dans le code. `git grep -n -i "viewport"` ne trouve rien, et `src/app/layout.jsx:22-25` n'exporte que `metadata` (title, description). Next.js 16.4.5 (`package.json:34`) insère peut-être une balise viewport par défaut, mais c'est le comportement du framework, pas ce code, et l'analyste ne l'a pas vérifié.
- Aucune largeur gérée en JS : `git grep -n -E "matchMedia|innerWidth|resize|useMediaQuery|ResizeObserver" d8094b8 -- src` ne trouve rien.
- Aucune requête sur le type de pointeur ou le survol : `git grep -n -E "pointer: ?coarse|hover: ?hover|any-pointer|touch-action|ontouch" d8094b8 -- src` ne trouve rien.
- Pas d'`overflow` sur `dialog` ni sur `.sidebar` dans le CSS du projet. Le défilement du dialogue dans ses 90vh dépend donc de la feuille de style du navigateur.
- Aucune media query sur la hauteur.
- Pas de `min-width` sur `table` ni de colonne masquée.

**Budget** : 15 fichiers ouverts sur 15 : responsive.css, globals.css, sidebar.css, layout.css, calendar.css, panels.css, controls.css, layout.jsx, Workspace.jsx, Sidebar.jsx, PlanningCalendar.jsx, AvailabilityCalendar.jsx, TaskDialog.jsx, TeamTable.jsx, MonthBar.jsx.
- Lus seulement par `git grep` : ConfirmDialog.jsx (lignes 14-37) et tokens.css (lignes 33-35, 45-74, 123, 151).
- Non ouverts : tokens.css en entier (règles `small`, `html`, `body` à :48, :52, :123), auth.css et PlanningPreview.jsx.
