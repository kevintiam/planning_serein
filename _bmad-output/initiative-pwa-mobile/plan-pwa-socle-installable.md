---
title: 'Socle PWA : Planning Serein installable'
type: feature
ticket: ''
created: '2026-12-17'
status: built
baseline_revision: '73224bf1f4febaa1dfee84b960952e22ec6eabe2'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-acces-installe/epic-acces-installe.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Sans manifeste ni icônes, Chrome Android ne propose pas l'installation et l'iPhone n'ajoute qu'une capture de page, sans le bon nom (epic-acces-installe R1, C17).

**Approach:** Ajouter un manifeste Next « Planning Serein », des icônes PNG générées une fois depuis `public/planing-app.png`, le favicon, l'apple-touch-icon, le viewport et `manifest-src 'self'` dans la CSP ; vérifier par un test unitaire et le smoke HTTP.

## Boundaries & Constraints

**Always:**
- **Manifeste :** `name` = `short_name` = « Planning Serein » ; `display: 'standalone'`, `id: '/'`, `scope: '/'`, `start_url: '/espace'`.
- **Icônes :** tirées de `planing-app.png`, sans redessin ; les fichiers binaires vont seulement dans `public/`.
- **Existant :** usages du navigateur inchangés (C3) ; manifeste et icônes servis sans session.
- **Décision (2026-12-17) — favicon :** symbole calendrier découpé à gauche de `logo-web.png`, sur fond transparent, plutôt que le logo 3:1 entier, illisible à 16-32 px.

**Never:**
- **Rien des epics suivants :**
  - service worker, `worker-src`, `icone-notif.png` (epic 2) ;
  - aide d'installation, adresses par mois, retour après reconnexion, outillage de recette (stories suivantes de l'epic 1) ;
  - `viewportFit: 'cover'` et safe-area (epic 4).
- **Proscrits :** `user-scalable=no`, toute nouvelle dépendance npm.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Manifeste | `GET /manifest.webmanifest` sans cookie | 200, `application/manifest+json`, champs Always, icônes 192 et 512 `any` et 512 `maskable` | Pas de redirection vers `/connexion` |
| Icônes | `GET` de chaque icône déclarée et de `/favicon.ico` | 200 ; dimensions réelles égales aux `sizes` | No error expected |
| Page de production | `GET /` | `link rel="manifest"`, `apple-touch-icon`, icône et `meta theme-color` ; CSP avec `manifest-src 'self'` | No error expected |
| Sans session | Ouverture de `/espace` | 307 vers `/connexion` (inchangé) | No error expected |

</frozen-after-approval>

## Code Map

- `src/app/layout.jsx:22-25` -- `metadata` (title, description) ; ni `viewport`, ni icône.
- `scripts/check-structure.mjs:14-37` -- lit `src/`, `scripts/`, `tests/` et `prisma/` comme du texte commenté : aucun binaire ni `.json` sous `src/`.
- `next.config.mjs:11-27` -- directives de la CSP de production ; ne rien changer d'autre (en-têtes communs l. 45-58).
- `src/proxy.js:26` -- le matcher `/api/:path*` ignore les fichiers statiques.
- `src/app/espace/page.jsx` -- redirige selon le rôle via `pageUser()`, ou vers `/connexion`.
- `src/app/styles/tokens.css:5,16` -- `--paper: #f3eee4`, `--forest: #1e5443`.
- `public/planing-app.png` -- 1254×1254, opaque ; le symbole tient dans les 57 % centraux, donc sûr en `maskable`.
- `public/logo-web.png` -- 2172×724 (symbole et texte), non carré.
- `scripts/smoke-http.mjs:38-51` -- assertions CSP et HTML à étendre ; modèle de test : `tests/calendar.test.mjs`.

## Tasks & Acceptance

**Execution:**
- [x] `public/icons/`, `public/favicon.ico` -- générer `icon-192.png`, `icon-512.png` et `apple-touch-icon.png` (180 px) depuis `planing-app.png`, puis `favicon-32.png` et `favicon.ico` (16/32/48) depuis le symbole découpé de `logo-web.png` ; outil local hors dépôt, fichiers commités -- tailles exigées par Chrome et iOS.
- [x] `src/app/manifest.js` -- exporter le manifeste : valeurs Always, `lang: 'fr'`, description du layout, `background_color: '#f3eee4'`, `theme_color: '#1e5443'`, icônes 192 `any`, 512 `any` et 512 `maskable` (même fichier) ; avec un commentaire -- installabilité.
- [x] `src/app/layout.jsx` -- ajouter `metadata.icons` (favicon-32 et icon-192, apple-touch-icon), `appleWebApp: { title: 'Planning Serein' }` et `export const viewport` (`device-width`, échelle 1, `themeColor: '#1e5443'`) -- nom sur iPhone, barre Android.
- [x] `next.config.mjs` -- ajouter `manifest-src 'self'` -- C17.
- [x] `tests/manifest.test.mjs` -- vérifier les champs Always ; vérifier les dimensions (en-tête IHDR) de chaque PNG déclaré, de `apple-touch-icon.png` et de `favicon-32.png` -- matrice, lignes 1-2.
- [x] `scripts/smoke-http.mjs` -- vérifier la directive CSP, le manifeste (200, type, nom), chaque icône et `/favicon.ico`, et les balises de `/` -- matrice, lignes 1-3.
- [x] `docs/ARCHITECTURE.md:64-69` -- ajouter une phrase sur le manifeste, `public/icons/` et `manifest-src`.

**Acceptance Criteria:**
- Given le build de production local, when on ouvre l'onglet Application > Manifest des DevTools de Chrome, then on lit « Planning Serein », les icônes apparaissent et aucune erreur d'installabilité n'est signalée.
- Given un navigateur d'ordinateur, when on parcourt l'accueil, la connexion et un espace connecté, then le comportement est inchangé et l'onglet montre le favicon.

## Implementation Notes

- Icônes générées par Pillow (script hors dépôt, réduction LANCZOS) ; favicon découpé dans `logo-web.png` (zone de 384 px, marge de 8 px), fond transparent conservé.
- `favicon-32` est déclaré après `icon-192` dans `metadata.icons`, pour que Firefox, qui prend la dernière icône, le montre dans l'onglet. Next ajoute de lui-même `mobile-web-app-capable` et `apple-mobile-web-app-status-bar-style=default`.
- Le test unitaire vérifie aussi les entrées 16/32/48 de `favicon.ico`.
- Vérification : `npm ci` OK ; `npm run check` OK (80 fichiers) ; `npm test` 21/21 ; `npm run build` OK (`/manifest.webmanifest` statique).
- `npm run test:http` échoue à `scripts/smoke-http.mjs:50` (préchargement de police `.woff2` absent du HTML), avant les nouvelles vérifications. L'échec est le même au commit de départ, reconstruit à part : Next 16.4.5 en build webpack ne produit pas ce préchargement. Une copie du script sans cette seule ligne affiche `PASS HTTP`, dont toutes les vérifications PWA et le 307 de `/espace`. Hors périmètre de ce plan ; à traiter à part.
- Risques à surveiller sur appareil : le favicon transparent contraste mal sur un onglet sombre ; les coins du symbole tombent près du cercle de sécurité `maskable` (56,8 % de la largeur).

- Correctifs de revue (passe 1) : `icon-192` retirée de `metadata.icons` (seul `favicon-32` reste en `rel="icon"`, conformément à la décision favicon ; le 192 reste dans le manifeste) ; bloc PWA du smoke placé avant l'assertion de police, regex étendues à `sizes` ; doc complétée pour `public/favicon.ico`. Revérifié : `npm run check` OK, `npm test` 21/21, `npm run build` OK, `npm run test:http` exécute et passe toutes les vérifications PWA (l. 49-73) puis échoue l. 75 sur l'assertion de police antérieure (deferred-work.md).

## Plan Change Log

## Review Triage Log

**Passe 1 (lentille quick)** : high 0 · medium 1 · low 3 · false 0 · maybe-false 0.

| # | Constat | Verdict | Route | Preuve / action |
|---|---------|---------|-------|-----------------|
| 1 | `scripts/smoke-http.mjs` : les assertions PWA viennent après l'assertion de police (l. 50), qui échoue ; la commande du dépôt ne les exécute jamais | medium | patch + defer | Confirmé : `npm run test:http` s'arrête l. 50. Patch : bloc PWA placé avant l'assertion de police. Échec de police antérieur au changement (même échec au commit de départ) : consigné dans deferred-work.md. |
| 2 | `src/app/layout.jsx` : `icon-192` (image de `planing-app.png`) déclarée en `rel="icon"` ; un onglet à haute densité ou une tuile peut la préférer au symbole de `logo-web.png`, contre la décision favicon | low | patch | HTML construit : deux `rel="icon"`, 192 puis 32. Correction directe : retirer `icon-192` de `metadata.icons` (le manifeste fournit déjà le 192). |
| 3 | `sizes` des icônes du layout recopiés en dur dans le test, jamais comparés aux balises servies | low | patch | Le smoke ne vérifie que `href`. Correction directe : ajouter `sizes` aux regex du smoke. |
| 4 | `docs/ARCHITECTURE.md` : `public/favicon.ico` (16/32/48) et son test non mentionnés | low | patch | Paragraphe l. 70-73 relu. Correction directe : compléter la phrase. |

## Design Notes

- **`start_url: '/espace'` :** réutilise le contrôle de rôle existant. La preuve de R3 sur appareils reste à la story suivante.
- **PNG commités, vérifiés par IHDR :** évitent de dépendre de `sharp`, qui n'est qu'optionnel et transitif.
- **Pas de service worker :** il n'est pas requis pour l'installation (recherche PWA, §1).

## Verification

**Commands:**
- `npm ci` -- expected: dépendances installées (`node_modules` est absent).
- `npm run check` -- expected: aucun fichier signalé.
- `npm test` -- expected: tous les tests passent, dont `manifest.test.mjs`.
- `npm run build` puis `npm run test:http` -- expected: `PASS HTTP`.
