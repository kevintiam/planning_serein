---
title: 'Notification de chaque publication du planning'
type: feature
ticket: ''
created: '2026-12-21'
status: built
baseline_revision: 'f13cfdcc1259e8e17278efb0eaf4909f91bc0d6b'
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

**Problem:** Les appareils peuvent s’abonner depuis la story d’activation (commit `f13cfdc`), mais une publication ne prévient encore personne. Pour savoir qu’un planning est publié ou mis à jour, il faut ouvrir l’application (R13, UJ-2).

**Approach:**
- `POST /api/publish` inscrit, dans sa transaction, un envoi `publication` et une livraison par abonnement de l’équipe, auteur exclu. L’envoi part juste après la réponse (`after()`).
- `GET /api/cron/notifications`, appelé chaque heure par cron-job.org, relance ce qui n’est pas parti (AD-5, AD-6, AD-8).
- Décisions du porteur du projet (2026-12-21) :
  - notification push seule, à chaque publication, première ou mise à jour ;
  - échéance d’une notification de publication : 72 h après la publication. `expire_at` vaut publication + 72 h : au-delà, plus de relance, et le TTL des services push s’arrête là.

## Boundaries & Constraints

**Always:**
- **Déclenchement (AD-6, C2) :**
  - dans la transaction de `POST /api/publish`, lire `schedules` après `lockMonth` et avant l’upsert ;
  - l’envoi n’est inscrit que si le mois n’était pas publié au début de la transaction ;
  - republier un mois déjà publié répond comme avant et n’inscrit rien ;
  - aucune autre route n’inscrit d’envoi.
- **Première publication :**
  - nouvelle colonne `schedules.first_published_at`, posée à la première publication et jamais effacée (ni par `markDraft`) ;
  - la migration la remplit avec `published_at` pour les mois déjà publiés ;
  - c’est la seule source du libellé « publié » ou « mis à jour ».
- **Tables (AD-8)**, par une nouvelle migration :
  - `notification_jobs` :
    - `id` ;
    - `cle` unique : `publication:<team_id>:<mois>:<horodatage ISO de la publication>`. L’équipe est ajoutée à la forme d’AD-8 pour que deux équipes ne partagent jamais une clé ;
    - `type` et `audience` (`tous_sauf_auteur`) ;
    - `team_id` et `author_id` ;
    - `payload` (JSON rédigé) ;
    - `created_at` et `expire_at`.

    Création par `INSERT … ON CONFLICT (cle) DO NOTHING`.
  - `notification_deliveries` :
    - `id` et `job_id` (cascade) ;
    - `endpoint` : lien vers `push_subscriptions`, `ON DELETE SET NULL` ;
    - `statut` : `en_attente`, `envoyee`, `echec_temporaire` ou `abandonnee` ;
    - `attempts`, `last_status_code` et `reserved_until` ;
    - `created_at`, `sent_at` et `abandoned_at`.

    Une ligne par abonnement visé, dans la même transaction que l’envoi.
- **Audience :**
  - tous les abonnements des comptes de l’équipe de l’auteur, sauf ceux de l’auteur ;
  - le filtre porte sur `user.id`, jamais sur le rôle ;
  - un abonnement activé après la publication ne la reçoit pas ;
  - au moment de l’envoi, l’abonnement doit encore appartenir à un compte de l’équipe autre que l’auteur (RA P2). Sinon la livraison passe à `abandonnee` sans envoi.
- **Contenu (AD-3, C5) :** `{ type: 'publication', title: 'Planning Serein', body, url, tag }`, rien d’autre.
  - `body` : « Le planning de <monthLabel(mois)> est publié » à la première publication, sinon « Le planning de <monthLabel(mois)> a été mis à jour » ;
  - `url` : `viewPath('participant', 'planning', mois)` ;
  - `tag` : `publication:<mois>`.
- **Envoi (AD-1, AD-3) :**
  - seulement dans `src/lib/push/`, avec `web-push` 4.0.0 en version exacte, importé par `import * as webpush from 'web-push'`, dans des routes en runtime Node ;
  - chaque tentative réserve sa livraison de façon atomique : un seul `UPDATE … RETURNING` sur les livraisons `en_attente` ou `echec_temporaire` dont `reserved_until` est vide ou passé, avec un bail de 2 minutes ;
  - au plus 10 envois simultanés et 10 s par requête ;
  - TTL : les secondes restantes jusqu’à `expire_at`.
- **Réponses du service push :**
  - 201 → `envoyee` ; poser `sent_at` et `push_subscriptions.last_success_at` ;
  - 404 ou 410 → `abandonnee`, et l’abonnement est supprimé (AD-4) ;
  - 429, 5xx, erreur réseau ou délai dépassé → `echec_temporaire` ;
  - tout autre code (400, 403, 413…) → `abandonnee` ;
  - après `expire_at`, ou si l’`endpoint` est vide, une livraison non terminée passe à `abandonnee` sans envoi ;
  - aucun échec n’est signalé à l’administrateur (C10, D2).
- **Envoi immédiat :**
  - après la validation de la transaction, `after()` lance l’envoi des livraisons de cet envoi ;
  - si `after()` est indisponible (hors contexte de requête, comme dans les tests), une ligne de journal suffit : la publication répond normalement et le passage périodique prendra la livraison ;
  - la réponse de `POST /api/publish` ne change pas.
- **Passage périodique (AD-5) :** `GET /api/cron/notifications`, en runtime Node, avec `Cache-Control: no-store`.
  - sans `CRON_SECRET` configuré : 503, et rien n’est fait ;
  - `Authorization: Bearer <CRON_SECRET>` absent ou faux : 401. La comparaison se fait à temps constant ;
  - il traite par lots toutes les livraisons non terminées, y compris celles jamais tentées, et cesse de lancer des lots après 20 s ;
  - il répond `{ sent, retried, abandoned, remaining }` et reste idempotent ;
  - il purge les envois échus depuis plus de 30 jours.
- **Sans clés :** si `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` ou `VAPID_SUBJECT` manque côté serveur, aucun envoi n’est tenté et les livraisons restent en attente. Les prévisualisations n’envoient donc rien.
- **Journaux :** jamais d’`endpoint`, de clé ni de contenu d’abonnement ; seulement des codes et des compteurs.
- **Exploitation :** `CRON_SECRET` est déclaré pour l’environnement Production seulement, comme les clés VAPID. `docs/INSTALLATION.md` décrit :
  - la génération du secret ;
  - la tâche cron-job.org horaire : GET, en-tête `Authorization`, délai de 30 s, alerte par courriel en cas de désactivation ;
  - l’ordre de déploiement : migration, puis code, puis variables.

**Never:**
- de courriel ni de SMS ;
- de notification pour une modification de tâche, une remise en brouillon ou la republication d’un mois déjà publié ;
- l’alerte de conflit, le rappel du 27 et ses tâches (epic 3), la copie publiée (epic 5) ;
- un envoi depuis un composant, un hook ou `public/sw.js`, ou un second module d’envoi ;
- un changement des contrats de `src/lib/push/subscriptions.js`, `public/sw.js` ou `src/proxy.js`, ou de la réponse de `POST /api/publish` ;
- un envoi qui ne passe pas par la file.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Première publication | Mois jamais publié ; abonnés : participant P, administrateur A2 et l’auteur A | Un envoi ; une livraison pour P et une pour A2, aucune pour A ; « … est publié » ; `first_published_at` posé | — |
| Mise à jour | Mois publié, remis en brouillon, puis republié | Nouvel envoi (nouvelle clé), « … a été mis à jour » | — |
| Republication d’un mois publié | `published_at` non vide au début de la transaction | Réponse inchangée, aucun envoi | — |
| Conflit | Publication refusée (409) | Aucun envoi | Transaction annulée |
| Aucun abonné | Équipe sans abonnement | Envoi créé sans livraison ; rien ne part | — |
| Autre équipe | Abonné d’une autre équipe | Aucune livraison pour lui | — |
| Envoi réussi | 201 | `envoyee`, `last_success_at` posé | — |
| Abonnement disparu | 404 ou 410 | `abandonnee`, abonnement supprimé | Rien n’est signalé |
| Échec temporaire | 429, 5xx, réseau, délai | `echec_temporaire`, reprise au passage suivant | Doublon toléré |
| Échec définitif | 400, 403, 413 | `abandonnee` | Rien n’est signalé |
| Échéance passée | Livraison non terminée après `expire_at` | `abandonnee`, sans envoi | — |
| Déconnexion entre-temps | Abonnement supprimé, ou passé à un autre compte, avant l’envoi | `abandonnee`, sans envoi | — |
| Passages simultanés | Deux appels au passage | Chaque livraison envoyée une fois | Réservation atomique |
| Passage non autorisé | Secret absent ou faux ; `CRON_SECRET` non configuré | 401, ou 503 sans secret configuré ; rien n’est fait | — |
| Sans clés VAPID | Une clé manque côté serveur | Aucun envoi, livraisons en attente | — |
| `after()` indisponible | Hors contexte de requête | Publication 200, livraison en attente | Une ligne de journal |

</frozen-after-approval>

## Code Map

- `.env` -- pointe vers la base Neon de production : ne lancer aucune commande qui s’y connecte (`prisma migrate dev`, `npm run db:dev`, `npm run db:migrate`, `prisma db push`, `npm run dev` avec écriture). Écrire la migration à la main et la valider par `npm run test:migrations` et `npm test` (PGlite).
- `src/app/api/publish/route.js:35-59` -- transaction de publication. Ajouter `tx.schedule.findUnique` après `lockMonth` (l.36). L’upsert ne pose `first_published_at` que s’il est vide. Le booléen `published` (l.35) devient un objet. La réponse `{ published: true }` ne change pas.
- `src/lib/planning.js:77-83` (`markDraft`, seul point qui écrit `published_at: null`, appelé par `tasks/route.js:69,108` et `declarations/route.js:97`) et `:89-91` (`lockMonth`, verrou par équipe et mois) -- à réutiliser, ne pas modifier.
- `prisma/schema.prisma:123-131` (`Schedule`) et `:67-78` (`PushSubscription`) -- `endpoint` est la clé primaire, sans `team_id` : filtrer par `user: { team_id }`. Imiter `Session` pour la cascade et `@@index(map:)`.
- `src/domain/addresses.js:15-17` (`viewPath(role, section, month)`) et `src/domain/calendar.js:54` (`monthLabel(month)`, qui donne « janvier 2027 ») -- à réutiliser.
- `src/lib/push/subscriptions.js` -- ses contrats ne changent pas. Les nouveaux modules d’envoi se placent à côté.
- `next/server` exporte `after`, qui lève une erreur hors contexte de requête (`next/dist/server/after/after.js`). Les tests existants appellent la route directement et doivent rester verts : `tests/integration.test.mjs:188,223`, `tests/planning-integration.test.mjs:37,58,146`.
- `tests/helpers/planning-db.mjs` -- `planningDb()`, `team()` (administrateur et participant avec `.token`), `call()`, `slot()`. Pour fabriquer de faux abonnements, copier `browserSubscription(host)` de `tests/push-subscriptions.test.mjs:36`. Plusieurs fichiers de test frôlent 300 lignes : en créer de nouveaux.
- `src/proxy.js` -- laisse passer GET ; inchangé.
- `scripts/check-structure.mjs` -- 300 lignes au plus, un commentaire par fichier, pas de `fetch(` en `.jsx`.
- Docs et configuration à mettre à jour : `docs/ARCHITECTURE.md:35,113`, `docs/API.md:20,89-,123`, `docs/INSTALLATION.md:35-49,79-84,125-128`, `.env.example:8-14`, `README.md` (vers l.21), `docs/STRUCTURE.md`.
- `public/sw.js` -- attend `{ type, title, body, url, tag }` ; inchangé.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `package-lock.json` -- `npm install web-push@4.0.0 --save-exact` -- AD-3, version de l’architecture.
- [x] `prisma/schema.prisma`, `prisma/migrations/20261221000000_envois_notifications/migration.sql` -- `first_published_at` (avec remplissage), `NotificationJob`, `NotificationDelivery` et leurs relations -- AD-6, AD-8.
- [x] `src/lib/push/jobs.js` -- rédaction du contenu et `enqueuePublication(tx, …)` : l’envoi et ses livraisons, dans la transaction de l’appelant.
- [x] `src/lib/push/sender.js` -- configuration VAPID, réservation, envoi et traitement des réponses, `deliverJob(jobId)`, `deliverPending(deadline)`, purge, `sendSoon(jobId)` (`after()` avec repli). La fonction d’envoi est injectable pour les tests.
- [x] `src/app/api/publish/route.js` -- lecture avant l’upsert, `first_published_at`, inscription, puis `sendSoon` après la validation de la transaction.
- [x] `src/app/api/cron/notifications/route.js` -- le passage périodique.
- [x] `.env.example` -- `CRON_SECRET`, avec sa génération (`node -e` avec `crypto.randomBytes(32)`).
- [x] `tests/notifications-publication.test.mjs`, `tests/notifications-delivery.test.mjs` -- chaque ligne de la matrice, avec un faux service push. Les tests de publication existants restent verts.
- [x] `scripts/smoke-http.mjs` -- `GET /api/cron/notifications` sans secret : 503 ou 401, `no-store`.
- [x] `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/STRUCTURE.md`, `docs/INSTALLATION.md`, `README.md` -- les tables, le passage et ses appelants, `CRON_SECRET`, cron-job.org, l’ordre de déploiement ; retirer « n’envoie encore aucune notification ».

**Acceptance Criteria:**
- Given un participant abonné, application fermée, when l’administrateur publie le mois, then « Le planning de <mois> est publié » arrive en moins de 5 minutes, et la toucher ouvre `/participant/planning/<mois>`, après reconnexion si besoin. À vérifier en recette sur appareil.
- Given le build de production, when les routes de publication et du passage sont construites, then `web-push` 4.0.0 s’importe et s’exécute sans erreur. Premier usage réel de cette version (revue des versions, l.23).
- Given une livraison en échec temporaire, when cron-job.org appelle le passage avec le bon secret, then elle est renvoyée ; une fois l’échéance passée, elle est abandonnée.

## Implementation Notes

- `src/lib/push/jobs.js` : `publicationPayload(month, first)` et `enqueuePublication(tx, …)` ; insertion par `$queryRaw` `INSERT … ON CONFLICT (cle) DO NOTHING RETURNING id`, puis livraisons par `createMany` (audience : `user: { team_id }`, `user_id ≠ auteur`).
- `src/lib/push/sender.js` : `sweep` (abandon en masse, sans envoi, des livraisons non réservées dont l’envoi est échu ou l’endpoint vide), `candidates` et `reserve` en SQL comparé à `now()` de la base, lots de 10 en parallèle, `withTimeout` (10 s) en plus de l’option `timeout` de web-push. `setTransport({ send, timeoutMs })` sert aux tests.
- Interprétations : tout 2xx vaut `envoyee` (web-push ne résout que les 2xx ; les services répondent 201). Après un échec temporaire, le bail de 2 minutes reste posé : pas de nouvel essai dans le même passage. `retried` compte les échecs temporaires du passage, relancés au suivant. Sans clés VAPID, ni abandon ni envoi (seule la purge a lieu).
- Audience à l’envoi : l’abonnement doit appartenir à un compte de l’équipe de l’envoi autre que l’auteur. Un rattachement à un autre membre non auteur de l’équipe est donc encore servi.
- Migration : `author_id` en `ON DELETE SET NULL` (l’envoi survit à la suppression de l’auteur) ; index unique `(job_id, endpoint)`, index sur `endpoint` (pour le `SET NULL`) et sur `statut` ; contraintes CHECK sur `type`, `audience`, `statut`.
- Route du passage : `maxDuration = 60` pour laisser finir le dernier lot ; secret comparé par `timingSafeEqual` sur des empreintes SHA-256.
- Tests : `tests/helpers/push-service.mjs` (faux service push, clés de test, appel du passage) ; le test d’import de web-push est dans `notifications-publication.test.mjs` pour garder `notifications-delivery.test.mjs` sous 300 lignes.
- Vérifié aussi hors tests, sur le build de production : `next start` sur une base PGlite jetable et un faux service push HTTPS local ; publication → `after()` → web-push 4.0.0 → requête aes128gcm signée VAPID, TTL 259199 s → `envoyee` et `last_success_at` posé ; passage 200 avec le bon secret, 401 sinon.

## Plan Change Log

## Review Triage Log

**Passe 1 (2026-12-21, lentille quick) :** 8 constats du relecteur, plus 1 signalé par l’implémenteur (#9). high 0, medium 1, low 6, false 1, maybe-false 1. Routes : patch 4, defer 1, rejet 4.

| # | Constat | Verdict | Route | Preuve |
|---|---------|---------|-------|--------|
| 1 | `jobs.js` : l’adresse `/participant/planning/<mois>` mène un administrateur destinataire vers `/admin` au mois courant (`pageUser`, `auth.js:170`) ; après reconnexion, `afterLogin` donne `/espace` | low | rejet | Réel, mais inaccessible aujourd’hui : `admin:create` crée une équipe par administrateur, aucune route ne change un rôle, et l’unique administrateur est l’auteur, exclu. Le correctif demande une adresse par rôle ou une redirection qui garde le mois. À revoir quand une équipe pourra avoir plusieurs administrateurs, ou à l’epic 3 (alerte de conflit à l’administrateur). |
| 2 | `sender.js:213-214` : une erreur locale de web-push (`VAPID_SUBJECT` sans `mailto:`/`https:`, clé invalide, chiffrement) rejette sans `statusCode` ; elle est relancée 72 h sans aucune ligne de journal | medium | patch | Confirmé dans `node_modules/web-push/src/web-push-lib.js:333-339` : `generateRequestDetails` lève, et `sendNotification` rejette cette erreur telle quelle. Une configuration VAPID fausse resterait invisible. Correctif : journaliser `error.code \|\| error.name` dans ce `catch`, sans endpoint ; la suite reste inchangée. |
| 3 | `publish/route.js` sans `maxDuration` : sans Fluid compute, Vercel Hobby coupe à 10 s, `after()` compris ; commentaire « 60 s (maximum du plan Hobby) » de la route du passage | maybe-false | defer | Le projet date de novembre 2026, et Fluid compute est actif par défaut sur les projets Vercel créés depuis avril 2025 : 300 s par défaut et au plus sur Hobby (revue des versions, l.28). Le réglage réel du projet n’est pas lisible depuis le dépôt. À trancher dans Vercel, Settings → Functions. Medium si Fluid compute est désactivé. |
| 4 | `cron/notifications/route.js:24` : pire cas vers 30 s (dernier lot à 19,9 s + 10 s, plus purge et comptage), au-delà du délai de 30 s de cron-job.org et d’AD-5 | low | rejet | Réel en théorie, rare : il faut 20 s de travail continu dans un passage horaire d’une seule équipe. Le passage finit quand même (`maxDuration` 60), et cron-job.org ne désactive qu’après plus de 25 échecs. Le correctif change les budgets de 20 s et 10 s fixés dans la partie figée du plan. |
| 5 | `jobs.js` et `run` : la relance d’un ancien envoi « est publié » peut remplacer sur l’appareil un « a été mis à jour » plus récent (même `tag`) | low | rejet | Réel, rare : il faut un échec temporaire puis une republication avant que la relance aboutisse. Les deux textes mènent au même planning. Le correctif ajoute l’abandon des livraisons d’envois antérieurs du même mois. |
| 6 | Migration et ordre de déploiement : une publication par l’ancien code, entre la migration et le déploiement, ne pose pas `first_published_at` ; la mise à jour suivante dit « est publié » | low | patch | Confirmé : le remplissage ne tourne qu’à la migration, et `first = !before?.first_published_at` (`publish/route.js:57`). Correctif direct : dans `docs/INSTALLATION.md`, ne pas publier entre la migration et le déploiement du code. |
| 7 | `notifications-publication.test.mjs:178,190` : le test exige que la migration soit la dernière du dossier | low | patch | Confirmé (`names.at(-1)`). La prochaine migration (epic 3 ou 5) fera échouer `npm test`. Correctif : retrouver la migration par son nom et appliquer celles qui la précèdent. |
| 8 | Critère 1 (réception en moins de 5 min, toucher qui ouvre le bon mois) non démontré | false | rejet | Le plan le confie à la recette sur appareil après déploiement (Verification → Manual checks). Le contenu, l’adresse et le clic du service worker sont couverts par des tests. Le cas de l’administrateur relève du #1. |
| 9 | `jobs.js:30` : « Le planning de avril 2027 », « de août », « de octobre » (signalé par l’implémenteur) | low | patch | Confirmé : `monthLabel` donne « avril 2027 ». Faute visible par tous les destinataires trois mois par an. Correctif : « d’ » devant un mois qui commence par une voyelle. |

## Design Notes

**Pourquoi `ON DELETE SET NULL` sur `endpoint` :** une déconnexion ou un 404/410 supprime l’abonnement. La livraison reste, avec son statut et ses compteurs, comme le demande la surveillance (revue de l’architecture, M-8). Au traitement suivant, elle passe à `abandonnee`.

**Réservation (forme indicative) :**
```sql
UPDATE notification_deliveries SET attempts = attempts + 1, reserved_until = now() + interval '2 minutes'
WHERE id = $1 AND statut IN ('en_attente', 'echec_temporaire')
  AND (reserved_until IS NULL OR reserved_until < now())
RETURNING id;
```
Une livraison réservée par une fonction arrêtée en cours de route redevient disponible après 2 minutes.

**Repli de `after()` :** C8 (moins de 5 minutes) repose sur l’envoi immédiat. Le passage horaire ne sert qu’au rattrapage : une relance peut attendre jusqu’à une heure.

## Verification

**Commands:**
- `npm run check` -- expected : tous les fichiers conformes.
- `npm test` -- expected : tous les tests passent, nouveaux compris, avec les tests de publication existants inchangés.
- `npm run test:migrations` -- expected : 4 migrations appliquées, idempotentes, schéma conforme.
- `npm run build` puis `npm run test:http` -- expected : succès ; `web-push` est construit sans erreur, et le passage refuse les appels sans secret.

**Manual checks (if no CLI):**
- Recette sur appareil, après déploiement avec les clés et `CRON_SECRET` : publication reçue en moins de 5 minutes, application fermée, sur iPhone, Android et ordinateur ; toucher qui ouvre le bon mois ; auteur exclu ; texte « mis à jour » après une republication.
