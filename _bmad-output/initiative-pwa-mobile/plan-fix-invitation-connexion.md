---
title: 'Effacer le code d’invitation dès l’arrivée sur la connexion'
type: bugfix
ticket: ''
created: '2026-12-18'
status: built
baseline_revision: '665c53e2e599e8fd35431bcf50530d2f6e09313c'
route: oneshot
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

**Problem:** Quand la garde serveur détecte l’expiration de la session (`pageUser` → `/connexion?retour=…`), le code d’invitation reste en mémoire. Le bouton retour depuis `/connexion` restaure la vue administrateur depuis le cache du routeur Next et réaffiche ce code jusqu’au 401 suivant (constat vérifié dans Chrome, `deferred-work.md`, source `plan-pwa-retour-connexion.md`).

**Approach:** `useAuthForm` efface le code d’invitation (`clearInvitation`) dès le montage du formulaire, en connexion comme en inscription, et non plus seulement après une connexion réussie. Un test vérifie qu’un code généré disparaît à l’ouverture du formulaire.

</frozen-after-approval>

## Implementation Notes

Route oneshot : une dizaine de lignes dans `src/hooks/useAuthForm.js` et un test dans `tests/planning-hooks.test.mjs`.

- `useAuthForm` appelle `clearInvitation()` dans un `useEffect` au montage, en connexion comme en inscription. L’appel fait après une connexion réussie est retiré, puisque le montage le couvre déjà.
- Le test « Après renvoi serveur… » simule maintenant le montage (`effect()`) et vérifie que le code a disparu avant toute saisie. Retirer l’effet fait échouer ce test (2 échecs), donc il vérifie bien la correction.
- Vérifié : `npm run check` (93 fichiers), `npm test` 63/63, `npm run build`. Dans Chrome, avec une base PGlite jetable, 16/16 : après une expiration détectée par la garde serveur, le bouton retour depuis `/connexion` ne réaffiche plus le code, puis ramène à la connexion.

## Plan Change Log

## Review Triage Log

- low, patch : la ligne du test renommé dépassait `printWidth: 110` (Prettier). Fichier reformaté ; Prettier conforme.
- low, patch : dans le test, `login.submit` écrivait dans les cases d’état prises par `usePlanning` (tableau d’état partagé). Ordre rétabli : montage, `effect()`, `submit`, puis rendu du planning. Le code absent ensuite prouve toujours l’effacement au montage, puisque `submit` n’efface plus rien.
- low, patch : `docs/STRUCTURE.md` et la JSDoc de `clearInvitation` citaient encore « nouvelle authentification ». Ils citent maintenant l’ouverture de la connexion ou de l’inscription.
- low, patch : le commentaire de `useAuthForm` disait « clôt la session précédente », alors que seule la mémoire du code est vidée. Commentaire corrigé.
- Après correctifs : `npm run check` OK, `npm test` 63/63, `npm run build` OK.

## Verification

**Commands:**
- `npm run check` -- expected: aucun fichier signalé.
- `npm test` -- expected: tous les tests passent, dont le nouveau.
- `npm run build` -- expected: compilation réussie.

**Manual checks (if no CLI):**
- Dans Chrome, avec une base jetable : code généré, session expirée, changement de mois, puis bouton retour depuis `/connexion`. Aucun code ne doit s’afficher.
