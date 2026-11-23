# Digest — verifier — refs 17-28 et 45-52 (Q2, Q5) @ d8094b8

Bilan : les 20 refs sont verified. Citations à corriger pour [19], [24] et [26].

- [17] verified. `git grep -n "@media"` (hors exclusions) ne trouve que responsive.css:2, :25, :49 (max-width) et :216 (prefers-reduced-motion: reduce). Aucun `matchMedia`, `@container` ni `media=`.
- [18] verified. layout.css:3-6 : `margin-left: var(--sidebar); width: calc(100% - var(--sidebar));`. `--sidebar` 268px (sidebar.css:3), 232px à ≤1100px (responsive.css:4), `margin-left: 0` à ≤760px (responsive.css:108-111).
- [19] verified, plage resserrée : `src/app/styles/responsive.css:53-85 (@media 760px) @ d8094b8`. 53-61 : `.sidebar { position: relative; width: 100%; display: grid; grid-template-columns: 1fr auto; … }` (par défaut `position: fixed`, sidebar.css:9-13). 71-85 : `.sidebar nav { grid-column: 1 / -1; grid-row: 2; display: flex; … }` et `.sidebar nav button { flex: 1; … }`.
- [20] verified. Symbole exact `.week-grid, .calendar-grid` (calendar.css:6-11). Utilisé par PlanningCalendar.jsx:17,22 et AvailabilityCalendar.jsx:30,43.
- [21] verified. Ligne 165 : `.calendar-scroll:has(.selectable) :is(.week-grid, .calendar-grid) { min-width: 0; }`, seule règle qui annule les 700px. 174-177 `.day { min-height: 64px; padding: 8px; }`. 178-180 `.selectable > span { font-size: 0; }`. Seul AvailabilityCalendar.jsx:55 porte `selectable`.
- [22] verified. PlanningCalendar.jsx ne contient pas `selectable` ; il garde min-width 700px (calendar.css:10), `.day` 132px (calendar.css:44), `overflow-x: auto` (calendar.css:2-4). Aucune @media ne le vise.
- [23] verified. `width: min(460px, calc(100% - 32px)); max-height: 90vh; padding: 34px;` puis `dialog::backdrop { background: #0d292280; backdrop-filter: blur(4px); }`.
- [24] verified, recalée : `src/app/styles/calendar.css:102-106 (.day-title::after) @ d8094b8` (la ligne 101 est un commentaire). `content: ''; position: absolute; inset: 0;` ; `.day` en `position: relative` (calendar.css:43) ; `.day-title` rendu seulement en admin (PlanningCalendar.jsx:30-40).
- [25] verified avec précisions : gap 16px→8px, padding de `.stats article` `20px 22px 22px`→`14px 12px 16px 14px`, polices 12→10px, 44→32px, 34→22px, letter-spacing 0.1em→0.06em. Les « marges » sont du padding : `margin-bottom: 24px` (layout.css:70) ne change pas. Grille toujours `repeat(3, 1fr)` (layout.css:68).
- [26] verified après recalage : `src/app/styles/responsive.css:149-155 (.month-bar) @ d8094b8` (`.month-bar { flex-wrap: wrap; padding: 16px; }`, `.month-nav { width: 100%; }`) et `src/app/styles/responsive.css:192-197 (.actions) @ d8094b8` (`.actions { width: 100%; }`, `.actions button { flex: 1; }`). 149-163 ne contient pour `.actions` que `.actions:empty { display: none; }` (161-163). La règle vaut aussi pour `.submit-bar` (AvailabilityCalendar.jsx:72).
- [27] verified. `dialog { padding: 28px 22px; }` (0,0,1) < `dialog.confirm { … padding: 28px; }` (0,1,1) (panels.css:178-181).
- [28] verified. Base `th, td { padding: 16px 24px; }` (panels.css:14-16), mobile `th, td { padding: 14px 16px; }`.
- [45] verified. Un seul objet `source: '/:path*'` (l.46), quatre en-têtes, l.56 `...(production ? productionHeaders : [])`.
- [46] verified. `const production = process.env.NODE_ENV === 'production';` au niveau du module ; `productionHeaders` (33-37) contient CSP et HSTS.
- [47] verified. Les 10 directives exactement, jointes par `'; '`.
- [48] [49] [50] verified. `{ headers: { 'Cache-Control': 'no-store' } }` sur les réponses de succès (me:19, available:53-64, planning:74-93).
- [51] [52] verified. `export const dynamic = 'force-dynamic';`.
