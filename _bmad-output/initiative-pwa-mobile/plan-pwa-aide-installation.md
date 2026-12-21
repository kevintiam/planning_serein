---
title: 'Aide à l’installation de Planning Serein'
type: feature
ticket: ''
created: '2026-12-17'
status: built
baseline_revision: 'f5a8f8d29d410c0bc983578b73542230dd67e9c9'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 1
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-acces-installe/epic-acces-installe.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Le site est installable (socle f5a8f8d), mais rien ne dit à l’utilisateur qu’il peut l’installer, ni comment. Sur iPhone, l’installation n’est jamais proposée automatiquement (epic-acces-installe R2 ; prd FR-2, UJ-4).

**Approach:** Afficher un encart d’installation. Sur Android, il porte un bouton « Installer » qui ouvre l’invite du navigateur (`beforeinstallprompt`) ; sur iPhone, il donne les étapes du menu Partager. L’encart disparaît dès que l’application tourne installée, ou après l’installation. La détection « installée » vit dans un module pur, que l’epic 2 réutilisera (FR-10).

## Boundaries & Constraints

**Always:**
- **Plateformes :**
  - bouton seulement sur Android, quand le navigateur a émis `beforeinstallprompt` ;
  - aide pas à pas seulement sur iPhone ;
  - rien sur ordinateur, ni sur un Android sans événement (non-goals du PRD).
- **Application installée :** rien n’est affiché (`display-mode: standalone` ou `navigator.standalone`).
- **Accès inchangé :** l’installation reste facultative ; aucune fonction n’est bloquée ou masquée (C3).
- **Cibles tactiles :** au moins 44 × 44 px (C6).
- **Rendu serveur :** l’encart ne rend rien côté serveur ; `window` et `navigator` ne sont lus qu’après le montage.
- **Décision (2026-12-17) — emplacement :** seulement dans l’espace connecté (participant et administrateur), pas sur l’accueil public.
- **Décision (2026-12-17) — masquage :** un bouton × masque l’encart pour la visite en cours (`sessionStorage`) ; il revient à la visite suivante.

**Never:**
- service worker, notifications ;
- `navigator.install()` ;
- installation sur ordinateur ;
- aide pour les navigateurs Android sans bouton ;
- iPad ;
- nouvelle dépendance npm ;
- modification de `auth.css` (299 lignes) ou de `panels.css` (296 lignes).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Android, invite disponible | UA Android, `beforeinstallprompt` reçu | Encart avec le bouton « Installer » ; le toucher appelle `prompt()` une seule fois | Après `prompt()`, le bouton disparaît quel que soit le choix ; il revient si le navigateur réémet l’événement |
| Installation acceptée | Événement `appinstalled` | L’encart disparaît | No error expected |
| iPhone dans le navigateur | UA iPhone, non installé | Encart avec « Voir comment installer », qui déplie les 3 étapes | No error expected |
| Application installée | `display-mode: standalone` ou `navigator.standalone === true` | Rien n’est affiché, même si l’événement arrive | No error expected |
| Ordinateur | UA ni Android ni iPhone, avec ou sans événement | Rien n’est affiché | No error expected |
| Android sans événement | UA Android, aucun `beforeinstallprompt` | Rien n’est affiché | No error expected |

</frozen-after-approval>

## Code Map

- `src/app/layout.jsx` -- layout racine serveur : seul niveau monté dès le premier chargement et conservé pendant les navigations client (lien accueil → connexion, `router.replace('/espace')` dans `src/hooks/useAuthForm.js:36-37`, redirection de `/espace`). C'est là que l'invite doit être captée.
- `docs/STRUCTURE.md:81-88` -- `src/lib/` est du code serveur, jamais envoyé au navigateur ; les outils purs vont dans `src/domain/` (ex. `calendar.js`, importé par `Workspace.jsx`).
- `src/components/Workspace.jsx:72-121` -- espace connecté, en composant client : `.content` avec `InvitationBox` (l. 121).
- `src/hooks/useDeclaration.js:31-40` -- modèle d'écouteur `window.addEventListener` avec son nettoyage dans `useEffect`.
- `src/hooks/useAuthForm.js:1-9` -- convention des hooks : `'use client'`, commentaire d'en-tête, export nommé.
- `src/components/TaskDialog.jsx:22-33` -- bouton `.close` × et sur-titre `.eyebrow` à imiter.
- `src/app/globals.css:3-13` -- ordre des imports CSS ; `responsive.css` reste en dernier.
- `tests/planning-hooks.test.mjs:9-48` -- faux React, module `react` en `data:` servi au hook visé, `render()` ; chaque fichier de test tourne dans son propre processus.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/installation.js` -- fonctions pures `isInstalled(win)` (`matchMedia('(display-mode: standalone)')` ou `navigator.standalone`) et `installPlatform(userAgent)` → `'android' | 'iphone' | 'other'` -- source unique côté navigateur, réutilisée par FR-10.
- [x] `src/hooks/installPrompt.js` -- magasin client, un par document, sans React. Il expose :
  - `startInstallCapture(win)` : idempotent ; aucun écouteur si l'application est installée ou si la plateforme n'est pas `android`. Sur `beforeinstallprompt`, `preventDefault()` et invite gardée, seulement si l'encart n'est ni masqué ni l'application installée ; sinon l'événement n'est pas touché. Sur `appinstalled`, l'invite est vidée et l'application marquée installée. Renvoie une fonction d'arrêt qui retire les écouteurs et remet l'état à zéro.
  - `subscribe(listener)`, la lecture de l'état, `takePrompt()` (rend l'invite une seule fois) et `markHidden()`.
  -- capte l'invite émise avant l'espace connecté.
- [x] `src/components/InstallPromptCapture.jsx` -- composant client qui appelle `startInstallCapture(window)` dans `useEffect` et ne rend rien.
- [x] `src/app/layout.jsx` -- monter `<InstallPromptCapture />` dans `<body>`.
- [x] `src/hooks/useInstallPrompt.js` -- `mode` (`'none' | 'button' | 'iphone'`) calculé après le montage à partir de la détection et du magasin (abonnement), `install()` (`takePrompt()` puis un seul `prompt()`), `dismiss()` (`sessionStorage` et `markHidden()`).
- [x] `src/components/InstallHelp.jsx` -- encart client avec les textes de Design Notes, le × (`aria-label` « Masquer l’aide d’installation ») et les étapes iPhone dépliables -- affichage seul.
- [x] `src/components/Workspace.jsx` -- `<InstallHelp />` dans `.content`, avant `InvitationBox`.
- [x] `src/app/styles/install.css` (nouveau), importé dans `globals.css` avant `responsive.css` -- encart, 44 px minimum pour ses boutons.
- [x] `tests/installation.test.mjs` -- fonctions pures : UA Android Chrome, iPhone Safari, iPhone CriOS, Windows, Mac, iPad ; installé ou non -- matrice, lignes 4-6.
- [x] `tests/install-prompt.test.mjs` -- vrai magasin et vrai hook, avec faux React, faux `window` et faux `navigator`. Couvrir :
  - chaque ligne de la matrice ;
  - une invite émise **avant** le montage de l'encart (navigation client), qui donne le bouton au montage ;
  - après ×, une nouvelle invite non interceptée (`preventDefault` non appelé) ;
  - la remise à zéro du magasin entre les cas.

**Acceptance Criteria:**
- Given Chrome sur ordinateur avec l'application installable, when on ouvre l'espace connecté, then aucun encart d'installation n'apparaît et la page est inchangée.
- Given l'encart affiché sur un écran de 360 px, when on le mesure, then aucun défilement horizontal n'apparaît et chaque bouton mesure au moins 44 × 44 px.
- Given Chrome Android qui propose l'installation dès l'accueil, when l'utilisateur se connecte sans recharger la page, then le bouton « Installer » apparaît dans l'espace connecté.

## Implementation Notes

- Le sous-agent d'implémentation s'est arrêté sur une erreur d'authentification, après avoir écrit tous les fichiers. L'orchestrateur a relu chaque fichier en entier, formaté `InstallHelp.jsx` avec Prettier (`Workspace.jsx` était déjà non conforme au commit de départ ; laissé tel quel), puis relancé les vérifications.
- `useInstallPrompt` garde deux refs : `deferred` (invite non encore utilisée) et `hidden` (masqué ou installé, pour qu'une nouvelle invite ne réaffiche pas l'encart). Sur ordinateur, ou dans l'application installée, aucun écouteur n'est posé : l'invite native n'est pas interceptée.
- Le × reprend la classe `.close` de `panels.css`, agrandie à 44 × 44 px dans `install.css`.
- Vérification : `npm run check` OK (86 fichiers) ; `npm test` 34/34, dont les 9 cas du hook et les 3 tests purs ; `npm run build` OK.
- Contrôle Chrome headless (script hors dépôt, build de production, base PGlite jetable) :
  - à 360 px, aucun défilement horizontal, `scrollWidth` = `clientWidth` = 360, boutons de 44 px de haut et × de 44 × 44 ;
  - les étapes iPhone se déplient, et le × reste effectif au rechargement de la même visite ;
  - sur Android, Chrome a émis un vrai `beforeinstallprompt` et le bouton « Installer » est apparu ; un seul `prompt()` ;
  - sur ordinateur, ni encart ni interception ;
  - en mode installé (iPhone `navigator.standalone`, Android `display-mode`), aucun encart.
- Couverture de la matrice : lignes 1, 2 et 4 à 6 par `tests/install-prompt.test.mjs` et `tests/installation.test.mjs`. Ligne 3 : le mode `iphone` est testé par le hook ; le dépliage des 3 étapes, qui relève de l'affichage, est vérifié dans Chrome headless (le projet n'a pas de rendu DOM en test).
- Observé hors périmètre (epic 4) : à 360 px, « Se déconnecter » passe sur trois lignes et le libellé « MES INDISPONIBILITÉS » des cartes d'indicateurs déborde.

- Boucle de revue 1 : code annulé (défauts du plan, voir Plan Change Log) ; première implémentation conservée hors dépôt pour la reprise.

- Boucle 1, réimplémentation :
  - Magasin `src/hooks/installPrompt.js` : état figé `{ prompt, hidden, installed }` (invariant : `prompt` vaut null dès que `hidden` ou `installed` est vrai), plus `dismissedThisVisit` et `rememberDismissed` pour que la clé `sessionStorage` vive en un seul endroit.
  - Au démarrage, la capture relit le masquage de la visite.
  - `useInstallPrompt` n'a plus de refs : il s'abonne au magasin.
  - `InstallHelp.jsx` et `install.css` sont repris de la première version.
- Vérification (boucle 1) : `npm run check` OK (88 fichiers) ; `npm test` 36/36, dont les 11 cas du hook et du magasin ; `npm run build` OK ; Prettier conforme sur les nouveaux fichiers.
- Contrôle Chrome headless (script hors dépôt, build de production, base PGlite jetable) : 19/19.
  - Critère 3 : invite captée sur l'accueil, connexion sans rechargement, puis bouton « Installer » dans `/participant` et un seul `prompt()`.
  - À 360 px, aucun défilement ; boutons de 44 px.
  - Sur iPhone, les étapes se déplient.
  - Après ×, aucune interception, même au rechargement.
  - Ordinateur et mode installé : ni encart ni interception.
- Observé dans Chrome 159 : un vrai `beforeinstallprompt` est émis à chaque navigation client (4 entre l'accueil et l'espace). La capture par le layout reste nécessaire pour les navigateurs qui ne l'émettent qu'une fois. Le magasin garde l'invite la plus récente.
- Risque résiduel : la capture démarre dans un `useEffect`, donc une invite émise avant l'hydratation (téléphone lent) serait perdue ; Chrome la réémet à la navigation suivante.
- Couverture de la matrice : lignes 1, 2 et 4 à 6 par les tests du dépôt. Ligne 3 : le mode `iphone` est testé, et le dépliage est vérifié dans Chrome headless.
- Correctifs de revue (passe 2) : `useInstallPrompt` sort aussi si le magasin indique `hidden` ou `installed` (sans test dédié : `install-prompt.test.mjs` est à 297 lignes sur 300) ; commentaire d'en-tête de `installPrompt.js` aligné sur l'observation de Chrome 159. Revérifié : `npm run check` OK, `npm test` 36/36, `npm run build` OK. Le risque de l'invite émise avant l'hydratation est reporté (deferred-work.md).
## Plan Change Log

- **Boucle 1 (revue quick, 2026-12-18)**
  - **Constats déclencheurs :**
    1. `beforeinstallprompt` n'était écouté que par le hook monté dans `Workspace`. Chrome l'émet une fois par document, souvent sur l'accueil ou la connexion, et la connexion se fait par navigation client : le bouton Android n'apparaissait donc jamais après une connexion (parcours UJ-4).
    2. Le module pur était dans `src/lib/`, réservé au serveur par `docs/STRUCTURE.md:81`.
  - **Modifié :** Code Map, Tasks & Acceptance et Design Notes. Ajouts :
    - le magasin `src/hooks/installPrompt.js`, `InstallPromptCapture` monté dans le layout racine, et le module dans `src/domain/` ;
    - un 3e critère d'acceptation, deux cas de test, et la règle « pas d'interception une fois masqué ou installé » (constat 3 de la revue).
  - **État évité :** une invite perdue avant le montage de l'espace connecté ; du code navigateur dans la couche serveur.
  - **KEEP :** l'implémentation précédente est dans `C:/Users/tiamk/AppData/Local/Temp/claude/s/462006692313/scratchpad/impl-aide-installation-v1.diff`. À reprendre telles quelles :
    - `InstallHelp.jsx` : textes, JSX, `aria-*`, `<ol hidden>`, espaces insécables ;
    - `install.css` en entier : 44 px, `.close` en 44 × 44, masqué à l'impression ;
    - l'insertion dans `Workspace.jsx` et l'import CSS avant `responsive.css` ;
    - les regex et les cas des fonctions pures ;
    - `sessionStorage` dans des `try/catch` ;
    - le harnais de test (faux `useState`, `useRef` et `useEffect`, faux `window` avec `dispatch` et `count`) et les 9 cas existants, adaptés au magasin.

## Review Triage Log

**Passe 1 (lentille quick)** : high 1 · medium 1 · low 3 · false 0 · maybe-false 0.

| # | Constat | Verdict | Route | Preuve / action |
|---|---------|---------|-------|-----------------|
| 1 | Invite `beforeinstallprompt` perdue : écoutée seulement après le montage de `Workspace`, alors que Chrome l'émet une fois par document et que la connexion est une navigation client | high | bad_plan | `useAuthForm.js:36-37` (`router.replace('/espace')`, `router.refresh()`), lien client accueil → connexion ; le plan plaçait l'écoute dans le hook de l'encart. Boucle 1. |
| 2 | Module pur placé dans `src/lib/`, réservé au serveur | medium | bad_plan | `docs/STRUCTURE.md:81` (« jamais envoyé au navigateur ») et `:88` (outils purs dans `domain/`) ; seul import client de `src/lib`. Chemin imposé par le plan. Boucle 1. |
| 3 | Après ×, `preventDefault()` reste appelé sur Android sans rien afficher : l'invite native est supprimée pour la visite | low | patch (intégré à la boucle 1) | `onPrompt` appelait `preventDefault()` sans condition. Règle ajoutée au plan. |
| 4 | Aide iPhone affichée dans les navigateurs intégrés aux applis (Facebook, Instagram…), où « Ajouter à l’écran d’accueil » n'existe pas | low | rejet | Rare pour un outil d'équipe interne ouvert depuis un lien ; la correction ajoute une liste d'UA à maintenir. |
| 5 | Focus perdu (retour au `<body>`) quand l'encart disparaît après × ou « Installer » | low | rejet | Rare en usage courant ; la correction ajoute une cible et une gestion de focus. |

**Passe 2 (lentille quick, après la boucle 1)** : high 0 · medium 0 · low 2 · false 0 · maybe-false 1.

| # | Constat | Verdict | Route | Preuve / action |
|---|---------|---------|-------|-----------------|
| 1 | iPhone : si `sessionStorage` est indisponible, le × n'est pas retenu au remontage de `Workspace` (déconnexion puis reconnexion dans le même document), car le hook ne lit pas `getInstallState().hidden` | low | patch | `useInstallPrompt.js` ne teste que `dismissedThisVisit(window)` sur iPhone. Cas presque inatteignable (stockage bloqué = cookie de session bloqué), mais la correction est une seule condition. |
| 2 | Invite émise avant l'hydratation (chargement complet de `/participant` sur téléphone lent) perdue pour la visite : dans l'espace, onglets et mois sont de l'état client, sans navigation qui ferait réémettre l'invite | maybe-false (medium si vrai) | defer | Dépend du moment où Chrome émet `beforeinstallprompt` par rapport à l'hydratation, jamais observé (la capture a toujours précédé l'événement en headless). À trancher sur un vrai Android lent. La parade (script en ligne avant hydratation) contredirait la règle figée « window lu après le montage ». Consigné dans deferred-work.md. |
| 3 | Commentaire d'en-tête de `installPrompt.js` (« une seule fois par document ») contraire à l'observation de Chrome 159 | low | patch | Implementation Notes : 4 émissions réelles entre l'accueil et l'espace. Correction directe du commentaire. |
## Design Notes

**Textes** (vouvoiement, apostrophes typographiques) :
- Titre : « Planning Serein sur votre écran d’accueil ».
- Phrase : « Ouvrez votre planning d’un geste, sans chercher le lien. ».
- Android : bouton `.primary` « Installer ».
- iPhone : bouton « Voir comment installer », qui déplie la liste numérotée :
  1. « Touchez le bouton Partager (le carré avec une flèche), au besoin dans le menu « ⋯ ». »
  2. « Choisissez « Ajouter à l’écran d’accueil ». »
  3. « Laissez « Ouvrir en tant qu’app web » activé, puis touchez « Ajouter ». »

**Capture au niveau de l'application** :
- Chrome émet `beforeinstallprompt` une fois par document, souvent dès l'accueil ou la connexion. Or la connexion reste dans le même document. L'invite est donc captée dès le layout racine, et seul l'affichage est limité à l'espace connecté.
- Conséquence sur les pages publiques d'Android : la mini-barre native y est remplacée par le bouton de l'espace connecté, conformément à la décision d'emplacement.

**Masqué ou installé = pas d'interception** : l'invite native n'est plus bloquée quand rien ne peut l'utiliser.

**Plateformes** :
- **Ordinateur :** Chrome et Edge émettent aussi l'événement. Le filtre Android applique le non-goal.
- **iPhone :** l'UA iPhone couvre Safari, Chrome et Edge iOS.

## Verification

**Commands:**
- `npm run check` -- expected: aucun fichier signalé.
- `npm test` -- expected: tous les tests passent, dont les deux nouveaux fichiers.
- `npm run build` -- expected: compilation réussie.

**Manual checks (if no CLI):**
- `npm run dev`, puis Chrome sur ordinateur : aucun encart ; en émulation iPhone des DevTools (UA iPhone), l’encart iPhone apparaît et se déplie.
