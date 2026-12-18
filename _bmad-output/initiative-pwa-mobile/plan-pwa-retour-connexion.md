---
title: 'Retrouver le bon écran après reconnexion'
type: feature
ticket: ''
created: '2026-12-18'
status: built
baseline_revision: 'ea98ebe1402c8ba6298e93c10b5d0ff789c856ed'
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

Une session expirée fait perdre la section et le mois visés. Certaines actions affichent seulement une erreur. Pour R5, les pages et les requêtes protégées renvoient vers la connexion avec le chemin visé. Après authentification, seules les vues du rôle connecté sont admises (AD-2).

## Boundaries & Constraints

- Conserver la session fixe de sept jours, les contrôles serveur, les rôles et l’inscription (C1, C4, C12).
- Partager la construction de l’adresse de connexion et centraliser le traitement des 401 protégés (C16). Garder la navigation et sa confirmation habituelles.
- Transmettre seulement la destination. Aucune sauvegarde implicite, aucune répétition des actions, aucun code d’invitation transmis à un autre compte. Hors périmètre du changement, les mots de passe et les notifications restent inchangés.

## I/O & Edge-Case Matrix

| Situation | Entrée | Résultat attendu |
|---|---|---|
| Lien sans session | Une des quatre vues complètes | `/connexion?retour=` avec chemin encodé, puis même vue et même mois |
| Lien incomplet | Section sans mois ou mois invalide | Forme complète selon les règles d’Ottawa |
| Aucune vue précise | `/espace`, `/admin`, `/participant` | Connexion puis accueil du rôle |
| Expiration en cours d’usage | 401 sur lecture, écriture ou rechargement | Reconnexion vers la vue affichée |
| Retour non admis | Externe, autre rôle, mal formé, répété, avec requête ou fragment | `/espace` |
| Mauvais mot de passe | 401 de connexion | Erreur sur place, destination conservée |
| Autre échec | 403, panne réseau, annulation | Traitement habituel sans redirection |
| Déconnexion volontaire | Sortie du compte | `/connexion` sans retour |

</frozen-after-approval>

## Code Map

- `src/domain/addresses.js` fournit `resolveView`, `viewPath` et `SECTIONS`. `src/lib/auth.js` vérifie la session dans `pageUser`. La réponse de `src/app/api/auth/login/route.js` fournit déjà `user.role`.
- `usePlanning` traite uniquement le 401 du chargement initial. Son invitation survit au remontage du composant. Sur la version de départ, Chrome et PGlite ont confirmé le 18 décembre 2026 qu’après expiration pendant un changement de mois, le participant connecté dans le même onglet voit l’invitation de l’administrateur précédent.

## Tasks & Acceptance

- [x] `src/domain/addresses.js` et `tests/addresses.test.mjs` — construire le lien de connexion, valider strictement le retour avec les vues existantes et tester la matrice, y compris les encodages ambigus.
- [x] `src/lib/auth.js`, `src/app/{admin,participant}/[[...vue]]/page.jsx` — conserver la destination en l’absence de session et vérifier les droits avant tout affichage.
- [x] `src/app/connexion/page.jsx`, `src/components/AuthForm.jsx`, `src/hooks/useAuthForm.js` — transmettre le retour à la connexion et choisir la destination après succès selon le rôle authentifié.
- [x] `src/hooks/useSessionRequest.js`, `usePlanning.js`, `useDeclaration.js`, `useTaskForm.js` — partager les appels protégés, couvrir aussi les disponibilités et la création de tâche, isoler l’invitation lors d’un changement de session.
- [x] `tests/planning-hooks.test.mjs`, `tests/workspace-navigation.test.mjs` — adapter les doubles, distinguer 401 et 403 et vérifier les actions, la connexion et l’inscription.
- [x] `scripts/smoke-http.mjs` — tester les redirections sur le serveur compilé. Vérifier les polices locales effectivement servies pour que le contrôle historique du préchargement ne bloque plus ces tests.
- [x] `docs/STRUCTURE.md` — décrire le retour et le traitement commun des requêtes.

**Critères d’acceptation**

- Étant donné un participant déconnecté qui ouvre ses tâches de novembre, quand il corrige un mot de passe erroné et se connecte, alors il voit « Mes tâches » de novembre.
- Étant donné un administrateur dont la session expire après création d’un code, quand il change de mois et qu’un participant se connecte dans le même onglet, alors ce participant arrive dans son espace sans voir le code.

## Implementation Notes

- Les pages et les requêtes protégées utilisent `loginPath`. La connexion appelle `afterLogin` avec le rôle reçu du serveur et la valeur déjà décodée par Next.js. Le chemin doit correspondre exactement à une vue complète de ce rôle.
- `useSessionRequest` traite les 401 des lectures et écritures de l’espace. La connexion, l’inscription et la sortie volontaire conservent leur comportement propre.
- `useWorkspace` fournit à `usePlanning` le compte vérifié côté serveur. Le nouveau hook `useInvitation` réserve le code à son administrateur entre deux vues. Il l’efface sur un 401 protégé, à la déconnexion et à l’ouverture d’une session, y compris après une redirection serveur.

## Plan Change Log

## Review Triage Log

### Passe 1 (Quick)

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | Un 401 vu par le navigateur affiche « Veuillez vous connecter. » pendant la redirection vers `/connexion` | low | rejeté | Réel : `useSessionRequest` lève l’erreur du serveur après `router.replace`, et `usePlanning`/`useTaskForm` l’affichent. Le message est exact et ne dure que l’aller-retour vers la page de connexion. La correction (promesse jamais résolue ou erreur sentinelle filtrée par chaque appelant) ajoute de la complexité pour un défaut cosmétique. |
| 2 | Après une expiration détectée par la garde serveur, le bouton retour depuis `/connexion` réaffiche le code d’invitation jusqu’au 401 suivant | medium | defer | Confirmé dans Chrome (base PGlite jetable) : la vue administrateur restaurée depuis le cache du routeur montre le code, puis renvoie à la connexion. Déjà présent au commit de départ (`ea98ebe` : `lastInvitation` non effacé lors d’une redirection serveur), donc non causé par ce changement. |

## Verification

- Avant modification, les 52 tests passent. Le contrôle HTTP s’arrête sur le préchargement des polices. Dans Chrome, la reconnexion perd le mois demandé et l’enregistrement d’un brouillon après expiration laisse le participant sur le formulaire de disponibilité.
- `npm run check`, `npm test`, `npm run build`, `npm run test:http` doivent réussir.
- Vérifier les deux parcours et une expiration pendant une action dans Chrome avec une base PGlite jetable.

### Résultats du 18 décembre 2026

- Les quatre commandes réussissent. Le contrôle de structure couvre 93 fichiers et les 63 tests passent. Le serveur compilé redirige les quatre vues et sert les fichiers WOFF2 référencés par le CSS.
- Les 49 vérifications de la recette locale passent dans Chrome 159 sans interface graphique, avec PGlite jetable. Après correction du mot de passe, le participant retrouve « Mes tâches » de novembre 2026. Après expiration au changement de mois, le participant connecté dans le même onglet arrive sur ses disponibilités sans voir le code de l’administrateur. Un autre administrateur ne le voit pas non plus.
- Les expirations pendant l’enregistrement d’un brouillon, la lecture des personnes disponibles et l’attribution d’une tâche ramènent à la vue après connexion sans répéter l’action. Un 403 laisse le brouillon sur place.
