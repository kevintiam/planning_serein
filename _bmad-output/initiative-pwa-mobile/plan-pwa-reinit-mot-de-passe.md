---
title: 'Réinitialisation du mot de passe d’un participant'
type: feature
ticket: ''
created: '2026-12-18'
status: built
baseline_revision: '049d764fa8e3d0d4b3e25cc519c50ba4c10faf4b'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-acces-installe/epic-acces-installe.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Un participant qui a oublié son mot de passe ne peut retrouver l’accès que par un script d’opérateur (`scripts/reset-password.mjs`), avec un accès à la base. L’administrateur n’a aucun moyen de l’aider depuis l’application (epic-acces-installe R6, R7, Done when 3 ; architecture AD-7).

**Approach:**
- **Réinitialisation (R6) :** depuis « Mon équipe », l’administrateur réinitialise le mot de passe d’un participant de son équipe, après confirmation. Le serveur génère un mot de passe provisoire, marque le compte (nouvelle colonne `must_change_password`) et ferme toutes les sessions du participant. Le mot de passe provisoire n’est affiché qu’une fois.
- **Changement obligatoire (R7) :** une connexion avec le mot de passe provisoire n’ouvre pas de session. Sur la même page `/connexion`, le participant choisit un nouveau mot de passe. La session s’ouvre ensuite, et le `retour` éventuel s’applique.

## Boundaries & Constraints

**Always:**
- **Portée :** seul un administrateur (`requireUser(request, 'admin')`) réinitialise, et seulement un participant de sa propre équipe. Toute autre cible (autre équipe, administrateur, lui-même, identifiant inconnu) reçoit la même réponse 404 « Participant introuvable. ». Un identifiant mal formé reçoit 400.
- **Mot de passe provisoire :** généré côté serveur avec un aléa cryptographique. Il fait 16 caractères, en groupes de 4 séparés par des tirets, avec un alphabet sans caractères ambigus. Il respecte `isValidPassword` et n’expire pas : il reste valable jusqu’à son remplacement ou jusqu’à une nouvelle réinitialisation, qui l’invalide. Il est renvoyé une seule fois (`Cache-Control: no-store`) et n’est jamais stocké en clair.
- **Sessions :** dans la même transaction que le nouveau hachage et l’indicateur, toutes les sessions du participant sont supprimées. Aucune autre donnée du compte ne change (C12, C16, AD-4).
- **Aucune session tant que le changement n’est pas fait :** la connexion avec un mot de passe provisoire valide répond `{ passwordChangeRequired: true }`, sans cookie. La route de changement revérifie le mot de passe provisoire et partage les limites de tentatives de la connexion (`login:<courriel>` et `login-ip:<ip>`). Elle refuse un nouveau mot de passe identique au provisoire. En cas de succès, elle remet l’indicateur à faux et crée la session, puis la redirection passe par `afterLogin(rôle, retour)`.
- **Migration :** une nouvelle migration Prisma ajoute la colonne (`BOOLEAN NOT NULL DEFAULT false`). Les tests et `scripts/test-prisma-migrations.mjs` appliquent toutes les migrations dans l’ordre. La documentation de mise en production rappelle `npm run db:migrate` avant de déployer ce code.
- **Interface :** textes en français, vouvoiement, sans accord genré sur le nom du participant ; cibles d’au moins 44 px (C6). `Workspace.jsx` (267 lignes) ne reçoit que le branchement ; la logique vit dans un hook, l’affichage dans des composants.

**Never:**
- réinitialiser un administrateur, ou réinitialiser par courriel ou en libre-service ;
- changement volontaire de mot de passe hors réinitialisation ;
- afficher dans « Mon équipe » qui a un mot de passe provisoire ;
- garder le mot de passe provisoire affiché après un changement de section ou de mois (il est perdu, comme annoncé) ;
- toucher au script opérateur `scripts/reset-password.mjs`, aux gardes `pageUser` et `requireUser`, ou au proxy CSRF.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Réinitialisation | admin, participant de son équipe | 200 `{ password }`, `no-store` ; hachage changé, indicateur vrai, plus aucune session du participant | No error expected |
| Cible refusée | autre équipe, administrateur, soi-même, id inconnu | rien ne change | 404 « Participant introuvable. » ; id mal formé → 400 |
| Appelant non admin | participant ; aucune session | rien ne change | 403 ; 401 |
| Participant déjà connecté | session ouverte au moment de la réinitialisation | sa requête suivante reçoit 401, ce qui mène à `/connexion?retour=…` (existant) | Fonction 401 existante |
| Connexion avec le provisoire | bon mot de passe provisoire | 200 `{ passwordChangeRequired: true }`, aucun cookie ; écran « Choisissez un nouveau mot de passe » | No error expected |
| Ancien mot de passe | après réinitialisation | 401 « Courriel ou mot de passe incorrect. » | Message existant |
| Changement réussi | provisoire + nouveau (12–128) + confirmation identique | session créée, indicateur faux ; arrivée sur `afterLogin(rôle, retour)` | No error expected |
| Changement refusé | nouveau = provisoire ; longueur invalide ; confirmation différente | rien ne change ; message sur place | 400 « Choisissez un mot de passe différent du mot de passe provisoire. » / « Utilisez de 12 à 128 caractères. » ; confirmation vérifiée dans le navigateur, sans requête |
| Changement sans réinitialisation | compte sans indicateur | rien ne change | 400 « Aucun changement de mot de passe n’est demandé pour ce compte. » |
| Abus | provisoire faux, tentatives répétées | rien ne change | 401 ; 429 avec les limites partagées de la connexion |
| Nouvelle réinitialisation | avant usage du premier provisoire | seul le dernier provisoire fonctionne | No error expected |

</frozen-after-approval>

## Code Map

- `prisma/schema.prisma:27-46` (`User`, `@@map("users")`) ; `prisma/migrations/` ne contient que `20261108000000_init/`. La nouvelle migration se crée avec `npm run db:dev -- --name …`, ou s’écrit à la main sous le même format.
- `tests/helpers/planning-db.mjs:33`, `tests/integration.test.mjs:43`, `tests/rate-limit.test.mjs:18` -- chargent seulement `init/migration.sql`, chemin en dur : à remplacer par toutes les migrations dans l’ordre. `scripts/test-prisma-migrations.mjs:36-37` exige exactement une migration `init`.
- `src/lib/auth.js` -- `createSession(userId, db)` (l. 46-56, accepte une transaction), `requireUser`, `isRateLimited(key, max)`, `clientIp`. `src/lib/crypto.js` -- `hashPassword`, `verifyPassword`, `getDummyHash`. `src/lib/validation.js:46-47` -- `isValidPassword` (12–128), `isValidUuid` (l. 68).
- `scripts/reset-password.mjs:21-27` -- modèle de transaction : `user.update` puis `session.deleteMany({ user_id })`.
- `src/app/api/auth/login/route.js` -- limites `login:`/`login-ip:` (l. 45), 401 l. 58, succès `{ user }` et cookie (l. 67-77). C’est le modèle de la route de changement.
- `src/app/api/invitation/route.js:20-26` -- modèle d’action administrateur qui renvoie un secret en `no-store`.
- `src/app/api/planning/route.js:49-54` -- membres (participants de l’équipe : `id`, `name`, `email`, `role`).
- `src/components/TeamTable.jsx` (props `{ data }`, `member.id` disponible), `ConfirmDialog.jsx` (générique), `InvitationBox.jsx` (pas générique : modèle de présentation avec copie) ; `Workspace.jsx:206` rend `TeamTable`.
- `src/hooks/useSessionRequest.js` -- requêtes protégées, avec la redirection en cas de 401. `src/hooks/useAuthForm.js` + `src/components/AuthForm.jsx` -- modes `login`/`register`, `afterLogin` et `clearInvitation` au montage.
- `tests/planning-hooks.test.mjs` (260 lignes) et `tests/integration.test.mjs` (240) -- presque pleins : nouveaux tests dans de nouveaux fichiers.
- `docs/API.md` (tableau des routes, codes, secret affiché une fois), `docs/STRUCTURE.md`, `docs/ARCHITECTURE.md:131` et `README.md:84` (`db:migrate`).

## Tasks & Acceptance

**Execution:**
- [x] `prisma/schema.prisma`, `prisma/migrations/<horodatage>_mot_de_passe_provisoire/migration.sql` -- colonne `must_change_password`.
- [x] Les trois chargeurs de tests et `scripts/test-prisma-migrations.mjs` -- appliquer et vérifier toutes les migrations dans l’ordre (une seule aide partagée pour les tests).
- [x] `src/lib/auth.js` (ou un module voisin de `src/lib/`) -- génération du provisoire et `resetPassword(adminUser, participantId)`, dans une transaction (hachage, indicateur, suppression des sessions).
- [x] `src/app/api/members/[id]/password/route.js` (nouveau, `POST`) -- R6 selon la matrice.
- [x] `src/app/api/auth/login/route.js` -- provisoire valide → `{ passwordChangeRequired: true }`, sans session.
- [x] `src/app/api/auth/password/route.js` (nouveau, `POST { email, password, newPassword }`) -- R7 selon la matrice ; même cookie et même réponse `{ user }` que la connexion.
- [x] `src/hooks/usePasswordReset.js` (nouveau), `src/hooks/useWorkspace.js` -- cible à confirmer, envoi par `useSessionRequest`, mot de passe affiché, fermeture.
- [x] `src/components/TeamTable.jsx`, nouveaux `PasswordResetBox.jsx` et confirmation par `ConfirmDialog`, `Workspace.jsx` -- un bouton « Réinitialiser le mot de passe » par participant ; confirmation « Réinitialiser le mot de passe de {nom} ? » (« Toutes ses sessions seront fermées. Un mot de passe provisoire vous sera affiché une seule fois ; {nom} devra le remplacer à sa prochaine connexion. ») ; boîte « Mot de passe provisoire de {nom} », avec copie et « Fermer ».
- [x] `src/hooks/useAuthForm.js`, `src/components/AuthForm.jsx` -- étape « Choisissez un nouveau mot de passe » sur `/connexion` (« Votre administrateur a réinitialisé votre mot de passe. Choisissez-en un nouveau pour accéder à votre espace. »), avec nouveau mot de passe et confirmation. Le provisoire reste en mémoire du hook, jamais affiché. Bouton « Enregistrer et continuer ».
- [x] `tests/password-reset.test.mjs` (nouveau) -- routes et transaction, sur PGlite, pour chaque ligne de la matrice.
- [x] `tests/password-change-hooks.test.mjs` (nouveau) -- `useAuthForm` (étape de changement, confirmation, `afterLogin` avec `retour`) et `usePasswordReset`.
- [x] `docs/API.md`, `docs/STRUCTURE.md`, `docs/ARCHITECTURE.md` -- routes, indicateur, ordre de mise en production (`npm run db:migrate` avant le déploiement).

**Acceptance Criteria:**
- Given l’administrateur sur « Mon équipe », when il réinitialise le mot de passe d’un participant et confirme, then le mot de passe provisoire s’affiche une fois, et l’appareil où ce participant était connecté le renvoie à la connexion à sa prochaine action.
- Given ce participant, when il ouvre `/participant/planning/2026-11`, se connecte avec le mot de passe provisoire et choisit un nouveau mot de passe, then « Mes tâches » de novembre 2026 s’affiche.
- Given le nouveau mot de passe choisi, when il se reconnecte plus tard, then le mot de passe provisoire est refusé et le nouveau ouvre directement son espace.

## Implementation Notes

- **Contrôle partagé :** `verifyLogin(request, email, password)` et `signedIn(user, token)` dans `src/lib/auth.js` portent les limites `login:`/`login-ip:`, la comparaison bcrypt (factice si le courriel est inconnu) et la réponse `{ user }` + cookie. La connexion et `POST /api/auth/password` les utilisent toutes deux : mêmes compteurs, même cookie, même réponse.
- **Module voisin :** `src/lib/password-reset.js` (`temporaryPassword`, `resetPassword`). Le provisoire compte 16 caractères tirés par `crypto.randomInt` dans 31 symboles (sans 0, O, 1, I, L), en 4 groupes de 4, soit 19 caractères avec les tirets. La portée (équipe, rôle participant) est dans le `updateMany` : pas de relecture. Le hachage est fait avant la transaction.
- **Course au changement :** la mise à jour de `POST /api/auth/password` exige encore le hachage vérifié et l'indicateur vrai. Si une nouvelle réinitialisation passe entre-temps, rien ne change et la réponse est 401 (le hook revient alors à l'étape de connexion).
- **Ordre des contrôles du changement :** les validations (longueur, identique au provisoire) passent avant les limites et ne comptent pas de tentative. « Aucun changement… demandé » n'est révélé qu'après vérification du mot de passe.
- **Interface :** `PasswordResetBox.jsx` reçoit le modèle de `usePasswordReset`, comme `AvailabilityCalendar` reçoit `declaration`. Il rend la confirmation (`ConfirmDialog`) et la boîte du provisoire. `Workspace.jsx` passe de 267 à 274 lignes. `usePasswordReset(view)` n'affiche le provisoire que sur la vue (section + mois) où il a été créé, même si Workspace n'était pas remonté.
- **Styles :** nouveau `src/app/styles/password.css` (cibles de 44 px pour le bouton du tableau, la boîte et les boutons de `ConfirmDialog`, colonne masquée à l'impression). `panels.css` et `auth.css` étaient déjà à 296 et 299 lignes. Effet de bord accepté : les boutons de la confirmation du code d'invitation passent aussi à 44 px.
- **Documentation :** en plus des trois fichiers prévus, `docs/INSTALLATION.md` § 4 nomme la migration à appliquer avant le déploiement.
- **Vérification manuelle remplacée :** sans navigateur disponible, les trois critères ont été rejoués en HTTP sur le build de production (`next start`) avec une base PGlite jetable. Le contrôle visuel à 360 px dans Chrome reste à faire.

## Plan Change Log

## Review Triage Log

### Passe 1 (Quick)

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | Une connexion avec l’ancien mot de passe, en cours pendant la réinitialisation, peut créer une session après la suppression des sessions | low | defer | Réel : la connexion lit l’utilisateur, compare avec bcrypt (≈ 0,25 s), puis crée la session sans revérifier le hachage ni l’indicateur. La fenêtre est très étroite. Le même comportement existe déjà avec le script opérateur (`scripts/reset-password.mjs`), il n’est donc pas introduit par ce changement. La correction (verrou de ligne à la connexion) dépasse un simple correctif. |
| 2 | Après confirmation, la boîte du provisoire apparaît hors de l’écran (en haut du contenu), sans focus ni annonce | medium | patch | Le bouton est dans le tableau, la boîte au-dessus des indicateurs, et `confirm` ferme la fenêtre sans déplacer le focus. Corrigé : défilement au centre, focus sur le conteneur (`tabIndex={-1}`), `aria-live="polite"`. Contrôle Chrome à 360 px : boîte visible, focus dessus, annoncée. |
| 3 | Indications de récupération du mot de passe devenues fausses (`AuthForm`, `README.md`, `docs/INSTALLATION.md`) | low | patch | Correction directe des textes : l’administrateur de l’équipe réinitialise un participant depuis « Mon équipe » ; le script `password:reset` reste pour un administrateur. La nouvelle migration est citée. |

Après correctifs : `npm run check` (103 fichiers), `npm test` 80/80, `npm run test:migrations`, `npm run build` et `npm run test:http` réussis ; Chrome 16/16.

## Design Notes

- **Pourquoi aucune session avant le changement :**
  - un compte marqué n’a jamais de session, donc `pageUser`, `requireUser` et toutes les routes restent fermés sans nouvelle garde ;
  - le `retour` survit, puisque l’on reste sur `/connexion`, dans le même formulaire (revue B-5).
- **Fermeture des sessions :** même transaction que le script opérateur. Les abonnements aux notifications n’existent pas encore (epic 2) ; rien d’autre n’est supprimé.

## Verification

**Commands:**
- `npm run check` -- expected: aucun fichier signalé.
- `npm test` -- expected: tous les tests passent, dont les nouveaux.
- `npm run test:migrations` -- expected: les deux migrations s’appliquent, et un second passage ne change rien.
- `npm run build`, puis `npm run test:http` -- expected: compilation et contrôle HTTP réussis.

**Manual checks (if no CLI):**
- Chrome, build de production, base PGlite jetable : les trois critères, la boîte affichée une fois, l’écran de changement à 360 px.
