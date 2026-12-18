---
title: 'Adresses propres de l’espace connecté'
type: feature
ticket: ''
created: '2026-12-18'
status: built
baseline_revision: '84e83ead726cfecc662923ebc52fcf1a69627b22'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-acces-installe/epic-acces-installe.md'
  - '{project-root}/_bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** La section affichée (onglet) et le mois de l’espace connecté sont de l’état local. On ne peut donc ni ouvrir un écran précis par lien, ni revenir en arrière avec le bouton retour, et les notifications (epics 2 et 3) n’auront aucun écran à ouvrir (epic-acces-installe R4, architecture AD-2).

**Approach:** Chaque section et chaque mois ont leur adresse : `/participant/disponibilites/AAAA-MM`, `/participant/planning/AAAA-MM`, `/admin/planning/AAAA-MM`, `/admin/equipe/AAAA-MM`. La page serveur lit l’adresse, ramène toute adresse incomplète ou invalide à sa forme complète et passe section et mois à `Workspace`. Une seule fonction de navigation applique la garde des changements non enregistrés, puis change l’adresse. Le mois courant est calculé à l’heure `America/Toronto`.

## Boundaries & Constraints

**Always:**
- **Une seule source :** l’adresse porte section et mois ; aucun `useState` ne garde de copie.
- **Fonctions pures :** dans `src/domain/`, une seule pour lire une adresse et une seule pour la construire.
- **Une seule fonction de navigation** (C16) : garde, puis `router.push(…, { scroll: false })`. Les onglets, les flèches de mois et « Aujourd’hui » passent par elle. Changer de section garde le mois.
- **Mois courant** (C17) : une seule fonction de `src/domain/calendar.js`, qui reçoit l’instant et calcule à l’heure `America/Toronto`, côté serveur comme côté client. `oldestOpenMonth` ne change pas.
- **Droits** (C4) : `pageUser(rôle)` passe avant toute lecture de l’adresse ; un mauvais rôle garde la redirection actuelle vers l’espace du rôle réel.
- **Inchangé :** les mois terminés restent affichés avec leur avertissement, et l’API garde ses règles.
- **Décision (2026-12-18) — bouton retour :** le bouton retour du navigateur ne demande pas de confirmation, et les jours cochés non enregistrés sont alors perdus. C’est une limite connue et acceptée ; la confirmation protège les onglets, les flèches de mois et « Aujourd’hui ».

**Never:**
- retour après reconnexion, paramètre `retour` ou changement du traitement des 401 (R5, story suivante) ;
- barre du bas, mise en page téléphone (epic 4) ;
- paramètre de tâche en conflit (AD-2 : chemins stricts, sans requête) ;
- changement de `start_url` (`/espace` reste) ;
- copie locale du mois ou de la section ;
- duplication des anciens `page.jsx` (à déplacer, sinon conflit de routes).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Adresse complète | participant, `/participant/planning/2026-11` | « Mes tâches », novembre 2026 | No error expected |
| Mois absent | `/participant/disponibilites` ou `/admin` | Redirection vers la forme complète avec le mois courant d’Ottawa (section par défaut : `disponibilites` ou `planning`) | No error expected |
| Mois invalide | `/admin/equipe/2026-13`, `/admin/equipe/abc` | Redirection vers `/admin/equipe/<mois courant>` | Validation `isValidMonth` |
| Section inconnue ou d’un autre rôle | `/admin/foo/2026-12`, `/participant/equipe/2026-12` | Redirection vers la section par défaut du rôle, mois conservé : `/admin/planning/2026-12`, `/participant/disponibilites/2026-12` | No error expected |
| Segments en trop | `/admin/planning/2026-12/x` | Redirection vers `/admin/planning/2026-12` | No error expected |
| Mauvais rôle ou sans session | participant sur `/admin/…` ; aucune session | Comportement de `pageUser` inchangé : espace du rôle réel, ou `/connexion` | No error expected |
| Changer de section ou de mois | onglet « Mon équipe » sur `/admin/planning/2026-12` ; flèche « Mois suivant » | `/admin/equipe/2026-12` ; `/admin/planning/2027-01` ; le bouton retour revient à l’adresse précédente | No error expected |
| Déclaration modifiée | changement de section ou de mois, confirmation refusée | Adresse et écran inchangés | No error expected |
| Mois courant au changement de mois | instant `2026-12-01T03:00Z` | `2026-11` (encore le 30 novembre à Ottawa) | No error expected |

</frozen-after-approval>

## Code Map

- `src/app/admin/page.jsx:5-8`, `src/app/participant/page.jsx:5-8` -- `force-dynamic`, `pageUser(rôle)`, `<Workspace user>`. À déplacer vers `src/app/{admin,participant}/[[...vue]]/page.jsx` ; `params` est une promesse (Next 16).
- `src/lib/auth.js:109-113` -- `pageUser` : `/connexion` sans session ; espace du rôle réel si le rôle ne correspond pas.
- `src/hooks/useWorkspace.js:14,20-37` -- onglet en `useState` (à supprimer) ; `allowLeave()` (`window.confirm` si `declaration.dirty`) protège `changeMonth`, `resetToday` et `signOut`, mais pas `setTab`.
- `src/hooks/usePlanning.js:9,38-55,125-127` -- mois en `useState(currentMonth)` (à remplacer par un paramètre) ; chargement annulable par mois ; `moveMonth` et `todayMonth`. Un 401 mène à `/connexion` (l. 48, inchangé).
- `src/components/Workspace.jsx:56-64,78,86,96-100` -- onglets par rôle (`planning`/`equipe` ; `disponibilites`/`planning`), `onTab={setTab}`, fil d’Ariane et titre. Fichier de 263 lignes, limite 300.
- `src/components/Sidebar.jsx:46-56`, `src/components/MonthBar.jsx:25-74` -- `onTab`, `onMove`, `onToday` ; « Aujourd’hui » désactivé si `month === currentMonth()`.
- `src/domain/calendar.js:5-8,13-15,38-42` -- `currentMonth()` à l’heure de l’appareil (à changer), `oldestOpenMonth` (UTC−12, à garder), `shiftMonth`.
- `src/lib/validation.js:28` -- `isValidMonth` (`/^20\d{2}-(0[1-9]|1[0-2])$/`). Couche serveur : la reprendre ou la déplacer dans `src/domain/` pour l’usage côté client, sans dupliquer la regex.
- `tests/planning-hooks.test.mjs:33-36` -- routeur simulé `{ replace, refresh }`, résolution limitée à `use(Planning|Declaration).js` : ajouter `push` et les hooks concernés.
- `tests/calendar.test.mjs` -- tests de `currentMonth` et `isValidMonth`.
- `docs/STRUCTURE.md:26-36,74-88` -- arborescence de `src/app`, des hooks et de `domain`.

## Tasks & Acceptance

**Execution:**
- [x] `src/domain/calendar.js` -- `currentMonth(now = new Date())` à l’heure `America/Toronto` (`Intl.DateTimeFormat`) ; tous les appelants passent par elle -- C17.
- [x] `src/domain/addresses.js` (nouveau) -- sections par rôle et section par défaut ; `resolveView(role, segments, now)` → `{ section, month, path }` (forme complète, selon la matrice) ; `viewPath(role, section, month)`.
- [x] `src/app/admin/[[...vue]]/page.jsx`, `src/app/participant/[[...vue]]/page.jsx` -- déplacés depuis `page.jsx`. Ordre : `pageUser(rôle)`, puis `resolveView`, puis `redirect(path)` si l’adresse diffère de la forme complète, sinon `<Workspace user section month />`.
- [x] `src/hooks/useWorkspace.js` -- `section` et `month` reçus en paramètres ; une seule fonction `navigate({ section, month })` (garde `allowLeave`, puis `router.push(viewPath(…), { scroll: false })`) ; `setTab`, `changeMonth` et `resetToday` passent par elle.
- [x] `src/hooks/usePlanning.js` -- le mois devient un paramètre ; le chargement suit ce paramètre.
- [x] `src/components/Workspace.jsx`, `Sidebar.jsx`, `MonthBar.jsx` -- prendre `section` et `month` en props et brancher les actions sur `navigate`, sans logique ajoutée.
- [x] `tests/addresses.test.mjs` (nouveau) -- `resolveView` et `viewPath` sur chaque ligne de la matrice concernant les adresses.
- [x] `tests/calendar.test.mjs` -- `currentMonth` à instant injecté, dont `2026-12-01T03:00Z` → `2026-11`.
- [x] `tests/workspace-navigation.test.mjs` (nouveau) -- vrai `useWorkspace` avec faux React et faux routeur : section gardée au changement de mois et inversement, `push` avec `scroll: false`, refus de confirmation donc aucun `push`.
- [x] `tests/planning-hooks.test.mjs` -- adapter le routeur simulé et l’appel de `usePlanning` au mois en paramètre.
- [x] `docs/STRUCTURE.md` -- arborescence (`[[...vue]]`, `domain/addresses.js`) et règle « l’adresse porte section et mois ».

**Acceptance Criteria:**
- Given un participant connecté, when il ouvre `/participant/planning/2026-11` dans un nouvel onglet, then « Mes tâches » de novembre 2026 s’affiche.
- Given l’administrateur sur `/admin/planning/2026-12`, when il ouvre « Mon équipe », passe au mois suivant puis touche deux fois le bouton retour, then il revient à `/admin/equipe/2026-12` puis à `/admin/planning/2026-12`, chaque fois avec l’écran correspondant.
- Given l’application installée ouverte sur `/espace`, when la session est valide, then elle arrive sur la forme complète de l’espace du rôle, avec le mois courant.

## Implementation Notes

- **`isValidMonth`** est maintenant défini une seule fois, dans `src/domain/calendar.js`. `src/lib/validation.js` le réexporte, comme `planning.js` réexporte `oldestOpenMonth`. Les routes API gardent donc leurs imports, et le domaine n'importe rien de `src/lib/`.
- **`currentMonth(now)`** utilise `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).formatToParts`. Le formateur est créé une seule fois. `MonthBar` (« Aujourd'hui » désactivé), `resetToday` et `resolveView` passent tous par cette fonction. Le mois est le même au rendu serveur et à l'hydratation.
- **Pages `[[...vue]]`** (déplacées par `git mv`) : `pageUser`, puis `resolveView`, puis une redirection si `view.redirect` est vrai, c'est-à-dire si l'adresse n'a pas exactement deux segments égaux à `[section, month]`. Cette règle est calculée dans `resolveView` (correctif de revue). La comparaison se fait segment par segment, pas sur un chemin recollé : un segment encodé contenant `/` ne peut pas passer pour la forme complète.
- **`/espace`** et la redirection de `pageUser` en cas de mauvais rôle sont inchangées (`/admin` ou `/participant`, puis une redirection de plus vers la forme complète), comme le prévoient les Design Notes.
- **`navigate(target)`** dans `useWorkspace` complète la cible avec la section et le mois actuels. Si la cible est l'adresse actuelle, rien ne se passe : ni confirmation, ni entrée d'historique en double (par exemple, un clic sur l'onglet actif). Sinon, `allowLeave()` puis `router.push(viewPath(…), { scroll: false })`. `setTab`, `changeMonth` et `resetToday` passent par elle, et `navigate` est exposée pour la barre du bas (epic 4).
- **`usePlanning(month)`** ne renvoie plus `month`, `moveMonth` ni `todayMonth`. `Workspace` reçoit `section` et `month` de la page et les passe à `Sidebar` (prop `tab` renommée `section`) et à `MonthBar`.
- **Tests** : `tests/workspace-navigation.test.mjs` charge le vrai `useWorkspace`, avec les vrais `usePlanning` et `useDeclaration`. La déclaration est rendue modifiée par son vrai `toggle`. J'ai vérifié par mutation (garde retirée) que le test échoue. `tests/planning-hooks.test.mjs` vérifie aussi que le rechargement appelle `/api/planning?month=2026-11`, le mois passé en paramètre.
- **Vérification :**
  - `npm run check` OK (91 fichiers) ;
  - `npm test` 50/50 ;
  - `npm run build` OK, routes `/admin/[[...vue]]` et `/participant/[[...vue]]` listées ;
  - Prettier conforme sur les nouveaux fichiers. `MonthBar.jsx` et `Workspace.jsx` étaient déjà non conformes au commit de départ, et il reste le même nombre d'écarts (7 et 14).
- **`npm run test:http`** échoue toujours sur l'assertion de préchargement des polices `woff2`. L'échec est connu et antérieur à ce changement (deferred-work.md, ligne 31). Une copie hors dépôt, sans cette seule assertion, passe entièrement, y compris les 307 vers `/connexion` sans session.
- **Contrôle en build de production** (script hors dépôt : base PGlite jetable, Chrome headless par CDP) : 35/35 vérifications réussies.
  - **HTTP** : toutes les lignes de la matrice sur les adresses (sans session, mois absent, mois invalide, section inconnue ou d'un autre rôle, segments en trop, mauvais rôle) et les quatre formes complètes servies en 200.
  - **Critère 1** : « Mes tâches » de novembre 2026 dans un nouvel onglet.
  - **Critère 2** : « Mon équipe », puis mois suivant, puis deux fois retour ramènent à `/admin/equipe/2026-12` puis à `/admin/planning/2026-12`, chaque fois avec le bon onglet, le bon titre et le bon mois.
  - **Critère 3** : `/espace` mène à `/participant/disponibilites/2026-12`.
  - **Déclaration modifiée** : confirmation refusée (trois demandes, adresse et jour coché inchangés), puis acceptée (section changée, mois gardé).
  - **« Aujourd'hui »** mène au mois courant, puis le bouton est désactivé.
  - Aucune erreur JavaScript ni d'hydratation.
- **Comportement observé, prévu par les Design Notes (remontage) :** chaque changement d'adresse recharge les données du mois. Dans Chrome, un changement de section remplace le nœud `.workspace` et fait un appel à `/api/planning`. Les messages et le filtre d'activité sont donc perdus en changeant de section ou de mois. Le code d'invitation est conservé depuis les correctifs de revue (voir ci-dessous).
- **Correctifs de revue (passe 1) :**
  - **Navigation en transition.** `navigate` fait `router.push` dans `startTransition` (`useTransition`). `useWorkspace` renvoie `loading: planning.loading || pending`. Dès le clic, « Chargement du mois… » s'affiche et les flèches, « Aujourd'hui » et les onglets se désactivent. Deux clics rapides ne visent donc plus deux fois le même mois depuis l'ancienne adresse.
  - **Onglets désactivés.** Prop `tabsDisabled` de `Sidebar`, avec la même condition que les flèches de mois (`navDisabled = busy || declaration.busy || loading`).
  - **Code d'invitation conservé au remontage.** Il est gardé dans une variable de module de `usePlanning.js`, écrite seulement par `invite()`. L'état `invitation` est initialisé depuis elle. La variable est effacée à la déconnexion et sur un 401 au chargement, pour qu'un autre compte connecté dans le même onglet ne voie jamais le code. La destination du 401 est inchangée.
  - **Règle de redirection dans le domaine.** `resolveView` renvoie `redirect` ; les deux pages font `if (view.redirect) redirect(view.path)`. Le cas est testé pour chaque ligne de la matrice.
  - **Onglets tirés de `SECTIONS`.** `tabs` est construit à partir de `SECTIONS[user.role]` et d'une table `TAB_LABELS` par rôle, dans `Workspace.jsx`.
  - **Case du jour à l'heure d'Ottawa.** `todayKey(now)` calcule la date à l'heure `America/Toronto`, et `currentMonth(now)` en dérive (seule source, C17).
  - **Tests ajoutés :**
    - faux `useTransition`, avec vérification que `router.push` est fait dans la transition, et que `loading` suit `pending` ;
    - code d'invitation gardé après un remontage simulé, puis effacé après la déconnexion ;
    - `todayKey` à instant injecté ;
    - `redirect` sur chaque ligne de la matrice.
  - **Revérifié :** seulement les tests qui couvrent les fichiers modifiés (`addresses`, `calendar`, `workspace-navigation`, `planning-hooks`), 25/25. La vérification complète est faite par l'orchestrateur.

## Plan Change Log

## Review Triage Log

### Passe 1 (Quick)

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | Navigation sans état d’attente : ancien mois et flèches actives pendant l’aller-retour serveur ; deux clics rapides ne font avancer que d’un mois | medium | patch | `changeMonth` part de la prop `month`, qui ne change qu’au rendu de la nouvelle page (`force-dynamic`, `pageUser` en base) ; `loading` ne passe à vrai qu’après le remontage. Corrigé par `useTransition` ; contrôle Chrome : contrôles désactivés et « Chargement du mois… » dès le clic, triple clic = une seule entrée d’historique. |
| 2 | Onglets actifs pendant `busy` / `declaration.busy` : faux avertissement « modifications perdues » pendant un enregistrement, puis perte des messages | medium | patch | `Sidebar.jsx` : aucun `disabled` sur les onglets, alors que les flèches l’ont (`Workspace.jsx`) ; `dirty` reste vrai jusqu’après `reload()` (`useDeclaration.js:66-67`). Corrigé par `tabsDisabled = navDisabled`. |
| 3 | Code d’invitation (affiché une fois) perdu à tout changement de section ou de mois | medium | patch | `create-router-cache-key.js` : clé `nom|valeur|type`, donc tout changement de paramètre de `[[...vue]]` remonte `Workspace`. Corrigé par une variable de module écrite par `invite()`, effacée à la déconnexion et au 401 ; contrôle Chrome : code gardé après changement d’onglet puis de mois. |
| 4 | Règle de redirection copiée dans les deux pages, sans test dans le dépôt | low | patch | La comparaison des segments était dans chaque `page.jsx` ; le test « Segments en trop » ne vérifiait que `path`. Correction directe : `resolveView` renvoie `redirect`, testé sur chaque ligne de la matrice. |
| 5 | Identifiants de section en double (`SECTIONS` et `tabs` de `Workspace`) | low | patch | Deux listes non reliées ; une divergence mènerait à une redirection silencieuse et à un fil d’Ariane `undefined`. Correction directe : `tabs` tiré de `SECTIONS` et d’une table de libellés. |
| 6 | Case du jour à l’heure de l’appareil, « Aujourd’hui » à l’heure d’Ottawa | low | patch | `todayKey()` utilisait `getFullYear/getMonth/getDate` locaux ; divergence près d’un changement de mois hors heure de l’Est. Correction directe : `todayKey(now)` à l’heure d’Ottawa, `currentMonth` en dérive. |

## Design Notes

- **Redirection vers la forme complète :**
  - toute adresse affichée est complète, donc le bouton retour et les futurs liens de notification restent stables ;
  - `/espace`, `/admin` et `/participant` continuent de fonctionner, avec une redirection de plus ;
  - le smoke HTTP (307 vers `/connexion` sans session) reste vrai, puisque `pageUser` passe avant.
- **Remontage :** changer de paramètre de `[[...vue]]` peut remonter `Workspace` (review P7). D’où la garde avant tout `push`, et un rechargement des données du mois à chaque changement de section, accepté.
- **Exemple :**
  ```js
  resolveView('admin', ['foo', '2026-12'], now) // { section: 'planning', month: '2026-12', path: '/admin/planning/2026-12' }
  resolveView('participant', undefined, now)    // { section: 'disponibilites', month: <courant>, path: '/participant/disponibilites/<courant>' }
  ```

## Verification

**Commands:**
- `npm run check` -- expected: aucun fichier signalé.
- `npm test` -- expected: tous les tests passent, dont les nouveaux.
- `npm run build` -- expected: compilation réussie ; routes `/admin/[[...vue]]` et `/participant/[[...vue]]` listées.

**Manual checks (if no CLI):**
- Build de production avec une base de test jetable : ouvrir chaque forme d’adresse de la matrice, changer de section et de mois, puis vérifier le bouton retour.
