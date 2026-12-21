---
title: 'Activation des notifications par appareil'
type: feature
ticket: ''
created: '2026-12-18'
status: built
baseline_revision: '2064690fa7fd67e6a8a3a15209a37c71b9e103f2'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/initiative-pwa-mobile/tickets/epic-notifications-publication/epic-notifications-publication.md'
  - '{project-root}/_bmad-output/initiative-pwa-mobile/architecture-pwa-mobile/architecture-pwa-mobile.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Planning Serein ne peut prévenir personne : aucun appareil n’est abonné aux notifications. Les envois de l’epic 2 (publication) et de l’epic 3 (rappel, conflit) ont besoin d’abord d’un abonnement par appareil, donné par consentement explicite (initiative R10, R11, R17 ; architecture AD-1, AD-3, AD-4).

**Approach:**
- **R10 :** à la première ouverture de l’application installée, une carte explique les notifications, avec « Activer les notifications » et « Plus tard ». Un refus ne bloque rien.
- **R11 :** dans le bloc profil de la barre latérale, le réglage « Notifications sur cet appareil » active ou désactive cet appareil seul. Il est disponible partout où le navigateur le permet, ordinateur compris.
- **R17 :** à chaque chargement de l’espace, l’abonnement du navigateur est rapproché du compte connecté. Un abonnement d’un autre compte est supprimé et l’activation est proposée. La déconnexion supprime l’abonnement de cet appareil. L’expiration de la session ne touche à rien.
- **Ce que pose la story :** `public/sw.js`, la table `push_subscriptions`, les routes `api/push` et `src/lib/push/`. Aucun envoi : la file, `web-push` et le passage périodique viennent à la story suivante.

## Boundaries & Constraints

**Always:**
- **Table (AD-4) :** `push_subscriptions` a une ligne par abonnement. Colonnes : `endpoint` unique, `p256dh`, `auth`, `user_id` (lien vers `users`, suppression en cascade), `created_at` (activation) et `last_success_at` (vide). Elle arrive par une nouvelle migration. Rien dans la connexion, l’inscription, le changement ou la réinitialisation du mot de passe, ni dans la gestion des sessions, ne touche cette table.
- **Routes** (toutes avec `requireUser`, tous rôles, `runtime = 'nodejs'`, `Cache-Control: no-store`, erreurs `{ error }` en français) :
  - `POST /api/push/subscription` crée la ligne, ou la rattache au compte connecté si l’`endpoint` existe déjà (activation explicite) ;
  - `DELETE /api/push/subscription` supprime seulement la ligne de cet `endpoint` pour le compte connecté ;
  - `POST /api/push/subscription/check` fait le rapprochement : il confirme, supprime la ligne d’un autre compte, et ne crée jamais de ligne.
- **Validation serveur :**
  - `endpoint` en `https:`, d’au plus 2048 caractères, sur un service push connu : suffixes `fcm.googleapis.com`, `android.googleapis.com`, `push.services.mozilla.com`, `push.apple.com`, `notify.windows.com`. Cela évite qu’un compte fasse appeler une adresse arbitraire par le serveur lors des envois.
  - `p256dh` en base64url de 65 octets, `auth` en base64url de 16 octets.
  - Sinon : 400 « Abonnement aux notifications invalide. », sans rien écrire.
- **Service worker (AD-3) :** un seul `public/sw.js`, écrit à la main, enregistré avec la portée `/`. Il n’a que deux gestionnaires :
  - `push` affiche `{ title, body, tag }` avec l’icône `/icone-notif.png` et garde `url` ;
  - `notificationclick` amène une fenêtre existante à `url`, ou en ouvre une. Seul un chemin de même origine commençant par `/` (pas `//`) est suivi ; sinon il ouvre `/espace`.
  - Ni `fetch`, ni cache, ni `install`/`activate`.
  - `/sw.js` est servi avec `Cache-Control: no-cache`. La CSP de production gagne `worker-src 'self'`.
- **Sans clé :** sans `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, aucune interface de notification n’apparaît et le service worker n’est pas enregistré. Les clés sont générées par `npm run vapid:keys` (`node:crypto`, sans dépendance). Ce script affiche les trois variables `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` et `VAPID_SUBJECT`, sans rien écrire sur le disque.
- **Prévisualisations Vercel (décision du porteur du projet, 2026-12-18) :** ni notifications, ni base de production. Les clés de notification, puis `CRON_SECRET`, ne sont déclarées que pour l’environnement Production. Une prévisualisation n’affiche donc aucune interface de notification et n’envoie rien. Son `DATABASE_URL` pointe vers une branche Neon, jamais vers la base de production. `docs/INSTALLATION.md` le prescrit.
- **Activation :** au toucher, la permission est demandée tout de suite, sans attente préalable (exigence iPhone), puis `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` est appelé, puis la route d’activation.
- **Déconnexion :** avant `POST /api/auth/logout`, l’appareil supprime sa ligne, puis appelle `unsubscribe()`. Un échec de l’une ou l’autre étape (réseau, 401) n’empêche jamais la déconnexion et ne redirige pas.
- **Journaux :** aucun journal ne contient d’`endpoint` ni de clé.
- **Interface :** textes en français et vouvoiement. Cibles d’au moins 44 px (C6). `Workspace.jsx` (274 lignes) ne reçoit que le branchement.

**Never:**
- envoyer une notification, ajouter `web-push`, une file d’envois ou `/api/cron/*` ;
- créer une ligne ailleurs que par le bouton, ou réabonner en silence ;
- importer `src/lib/push/` depuis un composant ou un hook (AD-1) ;
- montrer la carte hors de l’application installée ;
- toucher `src/proxy.js` ou la durée des sessions.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Activation | Session valide, abonnement valide | Ligne créée pour le compte, `{ active: true }` | — |
| Endpoint d’un autre compte, activé par le bouton | Ligne existante pour B, A active | Ligne rattachée à A, clés mises à jour | — |
| Abonnement invalide | `http:`, hôte inconnu, plus de 2048 caractères, clés de mauvaise longueur, JSON illisible | Rien n’est écrit | 400 « Abonnement aux notifications invalide. » |
| Sans session | Cookie absent ou expiré | Rien n’est écrit | 401 ; le client passe par la reconnexion |
| Rapprochement, même compte | Ligne à A, A connecté | `{ active: true }`, rien n’est écrit | — |
| Rapprochement, autre compte | Ligne à B, A connecté | Ligne de B supprimée, `{ active: false, replaced: true }`, la carte est proposée | — |
| Rapprochement, inconnu | Aucune ligne | `{ active: false }`, aucune ligne créée | — |
| Désactivation | A désactive | Ligne de A supprimée, `unsubscribe()` ; une ligne de B n’est jamais supprimée par `DELETE` | Erreur affichée, état inchangé |
| Déconnexion | A abonné | Ligne supprimée et navigateur désabonné, puis déconnexion | Échec ignoré, la déconnexion continue |
| Expiration, connexion, réinitialisation | Comptes abonnés | Lignes intactes | — |
| Permission refusée | `denied` | « Bloquées dans les réglages de votre navigateur », sans bouton | Rien n’est bloqué |
| Non pris en charge | Pas de `PushManager` | Une ligne d’explication, sur iPhone : « Installez l’application… » | — |

</frozen-after-approval>

## Code Map

- `.env` -- pointe vers la base Neon de production : ne lancer aucune commande qui s’y connecte (`prisma migrate dev`, `npm run db:dev`, `npm run db:migrate`, `prisma db push`, `npm run dev` avec écriture). Écrire `migration.sql` à la main et le valider par `npm run test:migrations` et `npm test` (bases PGlite jetables).
- `prisma/schema.prisma` -- `User` (l. 27-49) : ajouter la relation ; modèle `Session` (l. 52-61, cascade, `@@index(map:)`) à imiter. Migrations : `20261108000000_init`, `20261218000000_mot_de_passe_provisoire`.
- `src/lib/auth.js:150` -- `requireUser(request, role?)` → `{ user }` ou `{ error }`.
- `src/app/api/members/[id]/password/route.js` -- modèle de route (try/catch, `console.error` court, `request.json().catch(() => null)`).
- `src/lib/validation.js` -- validateurs purs ; y ajouter celui de l’abonnement.
- `src/proxy.js` -- contrôle `Origin` sur `/api/*` non-GET : les appels du hook passent, ne pas modifier.
- `next.config.mjs:11-29` (tableau CSP), `:45-62` (`headers()`, une entrée `'/:path*'`) -- ajouter `worker-src 'self'` et une entrée `'/sw.js'`.
- `src/domain/installation.js:11-17` -- `isInstalled(win)`, déjà prévu pour les notifications ; réutiliser.
- `src/hooks/useSessionRequest.js` -- `request(url, options)`, redirection sur 401 ; modèle d’appel dans `usePasswordReset.js`.
- `src/hooks/usePlanning.js:89-106` -- `logout()` : `fetch` direct ; y placer l’oubli de l’appareil avant le `fetch`.
- `src/hooks/useWorkspace.js` (76 lignes) -- composer le hook des notifications.
- `src/components/Sidebar.jsx:78-87` (bloc `.profile`, 90 lignes) -- emplacement du réglage ; `src/app/styles/responsive.css:86-110` -- bloc profil à 760 px.
- `src/components/InstallHelp.jsx`, `Workspace.jsx:127` -- modèle et emplacement de la carte.
- `tests/password-reset.test.mjs:15-47` -- appel direct d’une route avec `NextRequest` et cookie ; `tests/helpers/planning-db.mjs` (`planningDb()`), `tests/helpers/migrations.mjs`.
- `scripts/smoke-http.mjs:41-64` -- vérifications CSP et manifeste, à étendre à `/sw.js`.
- `scripts/check-structure.mjs` -- commentaire en tête, ≤ 300 lignes, pas de `fetch(` en `.jsx` ; `public/` n’est pas contrôlé.

## Tasks & Acceptance

**Execution:**
- [x] `prisma/schema.prisma`, `prisma/migrations/20261218120000_abonnements_notifications/migration.sql` -- modèle `PushSubscription` (`@@map("push_subscriptions")`, index `user_id`) -- AD-4.
- [x] `src/lib/validation.js` -- `isValidPushSubscription({ endpoint, keys })` selon les règles ci-dessus.
- [x] `src/lib/push/subscriptions.js` -- `activateSubscription(user, sub)` (upsert sur `endpoint`), `reconcileSubscription(user, endpoint)` → `{ active, replaced? }`, `removeSubscription(user, endpoint)`.
- [x] `src/app/api/push/subscription/route.js` (POST, DELETE), `src/app/api/push/subscription/check/route.js` (POST) -- minces, au-dessus de `src/lib/push`.
- [x] `public/sw.js`, `next.config.mjs` -- service worker et en-têtes.
- [x] `src/domain/notifications.js` -- pur : `applicationServerKey(base64url)` → `Uint8Array` ; `notificationView({ supported, iphone, permission, active, installed, dismissed, replaced })` → `{ status, offer }`.
- [x] `src/hooks/pushDevice.js`, `src/hooks/usePushSubscription.js` -- enregistrement, `getSubscription()`, rapprochement au montage, `enable`, `disable`, `dismissOffer` (choix « Plus tard » gardé en `localStorage` par compte), `forgetDevice()` (`fetch` simple, erreurs ignorées).
- [x] `src/hooks/usePlanning.js`, `src/hooks/useWorkspace.js` -- `logout()` appelle d’abord `forgetDevice()` ; exposer `notifications`.
- [x] `src/components/NotificationOffer.jsx`, `src/components/NotificationSetting.jsx`, `Sidebar.jsx`, `Workspace.jsx`, `src/app/styles/notifications.css` (+ import dans `globals.css`) -- la carte R10 et le réglage R11, pour les deux rôles.
- [x] `scripts/vapid-keys.mjs`, `package.json` (`vapid:keys`), `.env.example` -- les clés et `VAPID_SUBJECT` (`mailto:` ou URL https de l’exploitant).
- [x] `tests/push-subscriptions.test.mjs`, `tests/notifications-domain.test.mjs`, `scripts/smoke-http.mjs` -- chaque ligne de la matrice ; plus `/sw.js` : 200, type JavaScript, `no-cache`, CSP avec `worker-src 'self'`.
- [x] `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/STRUCTURE.md`, `docs/INSTALLATION.md`, `README.md` -- routes, table, `public/sw.js`, variables, `npm run vapid:keys` et rappel de `npm run db:migrate` avant le déploiement.

**Acceptance Criteria:**
- Given un participant qui ouvre pour la première fois l’application installée, when la carte apparaît et qu’il touche « Activer les notifications » puis accepte, then le réglage indique « activées » et une ligne existe pour son compte ; « Plus tard » fait disparaître la carte, qui ne revient pas pour ce compte sur cet appareil.
- Given A abonné sur un appareil, when B s’y connecte, then la ligne de A disparaît et la carte est proposée à B ; when A se déconnecte, then sa ligne disparaît et le navigateur n’est plus abonné.
- Given un service worker enregistré, when un message push `{ title, body, url, tag }` arrive, then la notification s’affiche, et la toucher ouvre `url`.

## Implementation Notes

- 2026-12-21, sous-agent d’implémentation ; vérifié ensuite par l’orchestrateur : `check` 119 fichiers, `npm test` 110/110, `test:migrations` 3 migrations, `build` et `test:http` réussis.
- `push_subscriptions` : `endpoint` est la clé primaire (donc unique), sans colonne `id`, puisque le plan énumère les colonnes. La future table des envois la référencera.
- Une réactivation d’un endpoint déjà connu remet `created_at` à maintenant et `last_success_at` à vide.
- `public/sw.js` revérifie l’origine après résolution du chemin, pour qu’une adresse comme `/\exemple.org` mène à `/espace`.
- Rapprochement : une fois par chargement du document et par compte (`reconcileOnce`), car `Workspace` est remonté à chaque navigation. En cas d’échec réseau, l’état affiché est « désactivées » et la carte peut apparaître ; réactiver est sans risque.
- Une clé VAPID changée entraîne, au toucher seulement, le désabonnement puis le réabonnement du navigateur.
- Ajoutés hors de la liste du plan : `tests/push-device.test.mjs` et son banc `tests/helpers/push-browser.mjs` (faux navigateur), et `tests/service-worker.test.mjs`, qui exécute le vrai `sw.js` dans `vm` à la place de la simulation par DevTools.
- À 760 px, `.profile` passe en `display: contents` ; le réglage occupe une 3ᵉ ligne sous les onglets, sur toute la largeur.
- Non vérifié sur appareil : invite de permission native, `pushManager.subscribe` réel auprès de FCM ou d’Apple, push réel. La recette Chrome a tourné sur une base PGlite jetable, jamais sur Neon.
- `Workspace.jsx` n’était déjà pas conforme à Prettier (bloc Toast) : il n’a pas été reformaté. `next dev` a écrit un `AGENTS.md` à la racine pendant la recette ; il a été supprimé.
- Déploiement : appliquer la migration en production avant le code. Ne déclarer les clés VAPID en Production qu’avec la story d’envoi, sinon les abonnés ne reçoivent rien.

## Plan Change Log

## Review Triage Log

**Passe 1 (2026-12-21, lentille quick) :** 11 constats. high 0, medium 2, low 5, false 2, maybe-false 2. Routes : patch 4, defer 2, rejet 5.

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | `usePushSubscription.disable()` : la carte R10 revient juste après une désactivation volontaire dans l’application installée | medium | patch | `notificationView` renvoie `offer: installed && (!dismissed \|\| replaced)` ; `disable()` laisse `dismissed` à faux. Correctif : une désactivation réussie retient « Plus tard » pour ce compte. |
| 2 | `notificationView` : `replaced` passe avant « Plus tard », contre l’AC1 | false | rejet | La ligne figée « Rapprochement, autre compte » de la matrice exige que la carte soit proposée ; l’AC1 décrit le cas ordinaire. |
| 3 | `NotificationOffer.jsx` : la carte promet à l’administrateur les notifications de publication, qu’il ne reçoit pas (auteur exclu, AD-8) | low | patch | Un seul administrateur par équipe, et c’est lui qui publie. Correctif : texte propre à l’administrateur, sans promesse de publication. |
| 4 | `usePlanning.logout()` : si `POST /api/auth/logout` échoue après `forgetDevice()`, le réglage affiche « Activées » à tort | low | rejet | Réel mais rare (échec du POST de déconnexion), corrigé au prochain remontage ; le correctif demande de relier l’état du hook à la déconnexion. |
| 5 | `pushDevice.forgetDevice()` : seul le DELETE est borné ; `getRegistration`, `getSubscription` et `unsubscribe()` ne le sont pas | maybe-false | defer | Aucun blocage démontré. À trancher sur un vrai téléphone, réseau coupé ou lent, au moment de la déconnexion. Medium si confirmé. |
| 6 | `dismissOffer()` après un rapprochement en échec : `rememberCheck` empêche de le relancer avant un rechargement | low | rejet | Exige un échec réseau, puis « Plus tard », plus une ligne laissée par un autre compte ; dure jusqu’au rechargement. Le correctif ajoute une branche. |
| 7 | `sw.js` : `matchAll` sans `includeUncontrolled`, donc une 2ᵉ fenêtre s’ouvre pendant la session où le service worker a été enregistré | low | rejet | Normal sans `clients.claim` (interdit par le plan) ; l’adresse est tout de même ouverte. Le correctif exige un repli, car `navigate()` échoue sur une fenêtre non contrôlée. |
| 8 | AC3 vérifié seulement dans `vm`, sans vrai navigateur | maybe-false | defer | Vérifié dans Chrome sans fenêtre (`ServiceWorker.deliverPushMessage`) : les deux messages atteignent le vrai `sw.js`, sans exception. L’affichage est inobservable dans ce mode (même un `showNotification` direct donne 0). Affichage et toucher restent pour la recette sur appareil. |
| 9 | `docs/INSTALLATION.md` dit de déclarer les clés VAPID en Production sans attendre l’envoi | medium | patch | Avec des clés, la carte promet des notifications que cette version n’envoie pas. Correctif : ne déclarer les clés qu’avec la story d’envoi. |
| 10 | `AGENTS.md` présent dans le diff, contrairement aux notes | false | rejet | Le fichier n’existe pas dans l’arbre. C’était un fichier temporaire écrit par Next.js 16 (détection d’agent) pendant la vérification, présent quand le diff a été écrit. |
| 11 | `next.config.mjs` : « une nouvelle version est prise sans attendre » est inexact | low | patch | Sans `skipWaiting`, une nouvelle version attend la fermeture des fenêtres contrôlées. Correction directe du commentaire. |

## Design Notes

Ordre d’activation, imposé par Safari (la permission doit être demandée pendant le geste) :

```js
async function enable() {
  const permission = await Notification.requestPermission(); // aucune attente avant
  if (permission !== 'granted') return refresh(permission);
  const registration = await navigator.serviceWorker.ready;
  const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await request('/api/push/subscription', { method: 'POST', body: JSON.stringify(sub.toJSON()), … });
}
```

`pushsubscriptionchange` est trop variable selon les navigateurs. Le rapprochement à chaque visite le remplace : la recherche le recommande et AD-4 l’exige.

## Verification

**Commands:**
- `npm run check` -- expected: tous les fichiers conformes.
- `npm test` -- expected: tous les tests passent, nouveaux compris.
- `npm run test:migrations` -- expected: 3 migrations appliquées, idempotentes, schéma conforme.
- `npm run build` puis `npm run test:http` -- expected: succès, `/sw.js` vérifié.

**Manual checks (if no CLI):**
- Chrome sur une base jetable (outillage de l’epic 1), en mode installé émulé avec la permission accordée : la carte, l’activation, le rapprochement après un changement de compte, la désactivation, la déconnexion. Un push est simulé par le protocole DevTools pour vérifier l’affichage et l’ouverture de `url`. À 360 px, rien ne déborde.
