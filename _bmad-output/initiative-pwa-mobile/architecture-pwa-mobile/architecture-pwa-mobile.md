---
name: 'Version mobile PWA'
type: architecture-spine
purpose: build-substrate
altitude: initiative
paradigm: 'architecture en couches (layered), rendu serveur App Router'
scope: "Décisions communes aux six epics de l'initiative initiative-pwa-mobile : adresses des écrans, service worker et envoi, abonnements, envoi fiable, publication, réinitialisation de mot de passe, rendu téléphone"
status: final
created: '2026-11-23'
updated: '2026-11-23'
binds: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, C1, C2, C3, C4, C5, C7, C8, C10, C11, C12]
sources:
  - _bmad-output/initiative-pwa-mobile/initiative-pwa-mobile.md
  - _bmad-output/initiative-pwa-mobile/tickets/tickets.toml
  - _bmad-output/initiative-pwa-mobile/research-app-shell-and-client-data-flow/research-app-shell-and-client-data-flow.md
  - _bmad-output/initiative-pwa-mobile/research-pwa-install-and-web-push-for-nextjs-16/research-pwa-install-and-web-push-for-nextjs-16.md
---

# Architecture Spine — Version mobile PWA

## Design Paradigm

Architecture en couches existante, conservée. Chaque couche ne dépend que de celles en dessous.

| Couche | Emplacement | Rôle |
|---|---|---|
| Pages serveur | `src/app/**/page.jsx` | garde de session et de rôle (`pageUser`), puis rendu |
| Composants | `src/components/` | affichage seulement |
| Hooks client | `src/hooks/` | état de l'écran et appels `fetch` |
| Routes API et tâche périodique | `src/app/api/**/route.js` | contrôle (`requireUser`), transactions Prisma |
| Bibliothèques serveur | `src/lib/` (dont `src/lib/push/`) | authentification, base, règles du planning, notifications |
| Domaine | `src/domain/` | fonctions pures (mois, calendrier, format) |
| Service worker | `public/sw.js` | réception et clic des notifications, hors du bundle |

```mermaid
flowchart TD
  P[Pages serveur] --> C[Composants]
  C --> H[Hooks client]
  H -->|fetch| A[Routes API et tâche périodique]
  A --> L[src/lib : auth, prisma, planning]
  A --> N[src/lib/push : abonnements, file, envoi]
  N --> L
  L --> D[src/domain]
  H --> D
  SW[public/sw.js] -->|ouvre une adresse interne| P
  N -.->|web-push| PS[(Services push des navigateurs)]
  PS -.-> SW
```

## Invariants & Rules

### AD-1 — Couches et module de notifications [ADOPTED]

- **Binds:** all
- **Prevents:** un epic qui envoie depuis un composant ou un hook, ou un second module d'envoi.
- **Rule:** les notifications vivent dans un seul module serveur, `src/lib/push/` : abonnements, file d'envois, envoi. Seules les routes API et la tâche périodique l'appellent ; aucun composant ni hook ne l'importe.

### AD-2 — L'adresse est la seule source de la section et du mois [ADOPTED]

- **Binds:** R4, R5, R12, R13, R14, R16, R18 ; epics 1, 2, 3, 4, 6
- **Prevents:** des liens de notification, un retour après reconnexion et une barre du bas bâtis sur des schémas d'adresse différents ; un écran qui ne suit plus son adresse ; une redirection ouverte.
- **Rule:**
  - **Adresses :** `/participant/disponibilites/AAAA-MM`, `/participant/planning/AAAA-MM`, `/admin/planning/AAAA-MM` et `/admin/equipe/AAAA-MM`. Les pages `src/app/admin/page.jsx` et `src/app/participant/page.jsx` deviennent `src/app/admin/[[...vue]]/page.jsx` et `src/app/participant/[[...vue]]/page.jsx`, qui passent section et mois à `Workspace`.
  - **Une seule source.** L'écran lit la section et le mois dans l'adresse et n'en garde aucune copie locale. Un mois absent ou invalide affiche le mois courant (convention « Mois courant »). Changer de section garde le mois.
  - **Une seule fonction de navigation.** Elle applique la garde des changements non enregistrés, puis `router.push`. La barre du bas et les flèches de mois passent par elle.
  - **Session expirée.** Tout 401, reçu par une garde de page ou par un hook, mène à `/connexion?retour=<chemin courant>` par une seule fonction partagée. La connexion n'accepte `retour` que pour un chemin interne du rôle connecté ; sinon elle mène à `/espace`.
  - **Notifications.** Une adresse de notification est l'un de ces chemins, relatif et strict, sans requête ni fragment.
  - **Réglage des notifications.** C'est un panneau de l'espace connecté, sans adresse propre.

### AD-3 — Service worker statique et envoi web-push [ADOPTED]

- **Binds:** R10, R13, R14, R15 ; C5 ; epics 2, 3
- **Prevents:** deux service workers, deux formats de contenu ou deux bibliothèques d'envoi entre les epics 2 et 3 ; une notification qui en remplace une autre.
- **Rule:**
  - **Service worker.** Un seul `public/sw.js`, écrit à la main, servi à `/sw.js` sans cache (`Cache-Control: no-cache`), portée `/`. Il ne gère que `push` (afficher) et `notificationclick` (focaliser ou ouvrir l'adresse reçue), sans `fetch` ni cache.
  - **Envoi.** Par `web-push`, importé par `import * as webpush from 'web-push'` (exports nommés seulement), dans des routes en runtime Node, jamais Edge.
  - **Contenu**, en JSON : `{ type, title, body, url, tag }`.
    - `type` vaut `publication`, `rappel` ou `conflit` ;
    - `url` suit AD-2 ;
    - `tag` vaut `publication:<mois>`, `rappel:<mois>` ou `conflit:<participant>:<jour>`.
    - Rien de plus (C5).
  - **CSP.** La CSP de production déclare `worker-src 'self'` et `manifest-src 'self'`.

### AD-4 — L'appareil est reconnu par son abonnement, pas par la session [ADOPTED]

- **Binds:** R10, R11, R17, R19 ; epics 1, 2, 3
- **Prevents:** deux propriétaires d'un même abonnement ; un compte réabonné en silence (R17) ; des abonnements effacés par la gestion des sessions.
- **Rule:**
  - **La table.** `push_subscriptions` a une ligne par abonnement de navigateur : `endpoint` unique, clés `p256dh` et `auth`, `user_id` (lien vers `users` seulement), date d'activation, date du dernier envoi réussi. Aucune suppression de session ne touche cette table.
  - **Créer.** Une ligne ne se crée que par une activation explicite (un bouton), via la route d'abonnement.
  - **Rapprocher.** À chaque chargement de l'espace, le client envoie l'`endpoint` courant :
    - s'il appartient au compte connecté, la ligne est confirmée ;
    - s'il appartient à un autre compte, cette ligne est supprimée et le client propose l'activation.

    Le rapprochement ne crée jamais de ligne. Le changement de compte se traite là, et nulle part ailleurs : ni la connexion, ni l'inscription, ni le changement de mot de passe ne touchent les abonnements.
  - **Déconnexion.** Avant de se déconnecter, le client supprime la ligne de cet `endpoint` pour le compte, puis résilie l'abonnement du navigateur. L'expiration de la session ne touche à rien.
  - **Abonnement disparu.** Une réponse 404 ou 410 du service push supprime la ligne.

### AD-5 — File d'envois, envoi immédiat et passage périodique [ADOPTED]

- **Binds:** R12, R13, R14 ; C8, C10 ; epics 2, 3, 5
- **Prevents:** une publication sans notification (ou l'inverse), un envoi jamais tenté qui reste en plan, deux mécanismes de relance, un rappel décalé d'une heure au changement d'heure, une base Neon qui ne se met jamais en veille.
- **Rule:**
  - **Inscription.** La publication et la déclaration en conflit inscrivent leur envoi (AD-8) dans la transaction même de leur écriture.
  - **Envoi immédiat** juste après la réponse (`after()`).
  - **Passage périodique.** `GET /api/cron/notifications`, exigeant `Authorization: Bearer <CRON_SECRET>`, idempotent. Il :
    - traite toutes les livraisons non terminées, jamais tentées comprises ;
    - crée le rappel dû (AD-8) ;
    - répond en moins de 30 s, en traitant par lots et en s'arrêtant avant la limite.
  - **Appelants :**
    - cron-job.org toutes les heures ;
    - une tâche cron-job.org dédiée, le 27 à 9 h 00 `America/Toronto` ;
    - une tâche planifiée Vercel de secours, `0 14 27 * *` (UTC).

    Deux appels rapprochés ne doublent rien. `src/proxy.js` reste inchangé : il laisse passer GET.
  - **Propriété.** L'epic 2 possède la route, `CRON_SECRET`, la tâche cron-job.org horaire et la relance. L'epic 3 ajoute l'étape « rappels dus », la tâche cron-job.org du 27 à 9 h et la tâche Vercel de secours.

### AD-6 — La publication est le seul point qui publie [ADOPTED]

- **Binds:** R9, R13, R14 ; C2, C12 ; epics 2, 3, 5, 6
- **Prevents:** deux chemins de publication entre les epics 2 et 5 ; une seconde notification quand on rejoue la publication ; un libellé « publié » ou « mis à jour » calculé de deux façons ; une lecture des tâches qui contourne la copie publiée.
- **Rule:**
  - **Un seul point de publication.** Seule `POST /api/publish` publie. Dans une transaction, sous le verrou du mois, elle :
    - marque le mois publié ;
    - à partir de l'epic 5, enregistre la copie du planning publié ;
    - inscrit l'envoi `publication`, mais seulement si le mois n'était pas publié au début de la transaction. Rejouer la publication n'envoie rien.
  - **Première publication.** `schedules.first_published_at` est posée à la première publication et n'est jamais effacée. C'est la seule source du libellé « publié » ou « mis à jour ».
  - **Une seule fonction de lecture.** Une seule fonction de `src/lib/planning.js` donne les tâches qu'un participant voit :
    - avant l'epic 5, les tâches d'un mois publié ;
    - à partir de l'epic 5, la copie publiée.
  - **Les mois déjà publiés** reçoivent leur copie à la migration (C12).
  - **Pas de notification** pour une modification de tâche ou une remise en brouillon (C2).

### AD-7 — Réinitialisation de mot de passe par l'administrateur [ADOPTED]

- **Binds:** R19, R17 ; C1 ; epics 1, 2
- **Prevents:** des epics 1 et 2 qui traitent différemment les sessions et les abonnements après une réinitialisation.
- **Rule:**
  - L'administrateur obtient un mot de passe provisoire, affiché une seule fois.
  - Le participant doit le changer à sa connexion suivante.
  - Toutes les sessions du participant sont supprimées ; ses abonnements sont conservés (AD-4).

### AD-8 — Le contrat d'un envoi

- **Binds:** R12, R13, R14 ; C5, C10 ; epics 2, 3, 5
- **Prevents:** un rappel recréé ou envoyé en rafale, une alerte de conflit montrée aux participants ou un rappel à l'administrateur, une relance sans fin, deux appelants qui envoient la même livraison.
- **Rule:**
  - **Les envois.** Chaque ligne de `notification_jobs` porte :
    - une clé `cle` unique : `rappel:<mois>`, `publication:<mois>:<horodatage de publication>` ou `conflit:<participant>:<jour>:<version vue>` ;
    - son `type` ;
    - son `audience` : `participants` pour le rappel, `tous_sauf_auteur` pour la publication, `administrateur` pour le conflit ;
    - son contenu déjà rédigé (AD-3) ;
    - son échéance `expire_at`.

    On crée un envoi par `INSERT … ON CONFLICT (cle) DO NOTHING`, et aucun envoi n'est purgé avant son échéance.
  - **Les livraisons.** Elles sont créées dans la même transaction que l'envoi : une ligne de `notification_deliveries` par abonnement visé à ce moment.
    - Statuts : `en_attente`, `envoyee`, `echec_temporaire`, `abandonnee`.
    - Chaque tentative réserve sa livraison de façon atomique (`UPDATE … WHERE statut … RETURNING`).
    - Seuls 429, 5xx et les erreurs réseau sont relancés ; 404 et 410 abandonnent la livraison et suppriment l'abonnement (AD-4).
    - Après `expire_at`, une livraison est abandonnée.
    - Aucun échec n'est signalé à l'administrateur (D2).
  - **Le rappel.** Il n'est créé qu'entre le 27 à 9 h 00 et le 28 à 9 h 00 `America/Toronto`, avec `expire_at` au 28 à 9 h 00. Il vise les participants abonnés, qu'ils aient validé ou non.
  - **L'alerte de conflit.** Il en part une par participant et par jour qui devient en conflit, au cours de l'enregistrement, avec une tâche de la version que voient les participants :
    - avant l'epic 5, un mois publié ;
    - à partir de l'epic 5, la copie publiée.

    Rien ne part sur un mois non publié ni pour un conflit déjà connu.

### AD-9 — Un seul seuil téléphone et un rendu du planning partagé

- **Binds:** R5, R6, R7, R8, R18 ; C6, C7 ; epics 4, 6
- **Prevents:** deux seuils « téléphone », ou deux epics qui réécrivent tour à tour `PlanningCalendar`.
- **Rule:**
  - Le seuil « téléphone » est défini une seule fois, dans `src/app/styles/tokens.css`, et tous les écrans l'utilisent.
  - L'epic 4 construit le rendu téléphone du planning, côté participant, comme un composant réutilisable.
  - L'epic 6 l'étend avec les actions de l'administrateur, sans le réécrire.

## Consistency Conventions

| Concern | Convention |
|---|---|
| Nommage des données | modèles Prisma en PascalCase, tables en snake_case au pluriel (`@@map`), champs en snake_case, comme l'existant |
| Mois | chaîne `AAAA-MM` partout : adresses, API, base |
| Mois courant | calculé à l'heure `America/Toronto` par une seule fonction de `src/domain/calendar.js`, côté serveur comme côté client |
| Dates et heures | stockées en `timestamptz` (UTC) ; l'heure métier est `America/Toronto` |
| Erreurs d'API | JSON `{ error: '<message en français>' }` avec le code HTTP, comme l'existant |
| Autorisation | chaque route revérifie session et rôle (`requireUser`) ; ouvrir une notification ne donne aucun droit (C4) |
| Secrets | variables d'environnement Vercel : `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` et `CRON_SECRET` côté serveur, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` côté navigateur |
| Journalisation | `console.error` avec un contexte court, sans endpoint ni clé d'abonnement |
| Recette navigateur | l'outillage posé par l'epic 1 est réutilisé par tous les epics |

## Stack

| Name | Version |
|---|---|
| Node.js | 24.x (à fixer dans `engines`) |
| Next.js (App Router, JavaScript) | 16.4.5 |
| React | 19.3.1 |
| Prisma (client et CLI) | 7.10.1 |
| web-push | 4.0.0 |
| PostgreSQL | Neon, offre gratuite (100 CU-h par mois, veille après 5 min) |
| Hébergement | Vercel, plan Hobby |
| Planificateur externe | cron-job.org, gratuit (une exécution par minute au plus, délai de 30 s) |

## Structural Seed

```mermaid
flowchart LR
  subgraph Appareils
    T[Téléphone : app installée + sw.js]
    O[Ordinateur : navigateur + sw.js]
  end
  subgraph Vercel [Vercel Hobby, production]
    APP[Next.js : pages, API, /api/cron/notifications]
    VC[Tâche Vercel de secours, 0 14 27 * * UTC]
  end
  CJ[cron-job.org : toutes les heures, et le 27 à 9 h Toronto] -->|GET + Bearer CRON_SECRET| APP
  VC -->|GET + Bearer CRON_SECRET| APP
  T <-->|HTTPS| APP
  O <-->|HTTPS| APP
  APP <--> DB[(Neon PostgreSQL, offre gratuite)]
  APP -->|web-push, VAPID| PUSH[(Apple, Google, Mozilla, Microsoft)]
  PUSH --> T
  PUSH --> O
```

```mermaid
erDiagram
  USER ||--o{ PUSH_SUBSCRIPTION : "possède"
  NOTIFICATION_JOB ||--o{ NOTIFICATION_DELIVERY : "se livre en"
  PUSH_SUBSCRIPTION ||--o{ NOTIFICATION_DELIVERY : "reçoit"
  TEAM ||--o{ NOTIFICATION_JOB : "concerne"
  SCHEDULE ||--o| PUBLISHED_COPY : "à partir de l'epic 5"
```

```text
public/
  sw.js                        # AD-3
  manifest et icônes           # epic 1 (icônes D7)
src/app/
  participant/[[...vue]]/      # AD-2
  admin/[[...vue]]/            # AD-2
  api/push/                    # activation, rapprochement, suppression (AD-4)
  api/cron/notifications/      # passage périodique (AD-5)
src/lib/push/                  # AD-1 : abonnements, file, envoi
```

## Capability → Architecture Map

| Capability / Area | Lives in | Governed by |
|---|---|---|
| R1, R2 installation et aide | `public/`, manifeste, layout | epic 1 ; Deferred |
| R3, R4 ouverture connectée, retour au bon écran | gardes de page, fonction 401 partagée, `/connexion?retour=` | AD-2, C1, C4 |
| R5, R6, R7, R16 écrans téléphone | `src/app/*/[[...vue]]`, composants, hooks | AD-2, AD-9 |
| R8, R18 administrateur sur téléphone | mêmes pages, rendu partagé du planning | AD-2, AD-9 |
| R9 version publiée conservée | `api/publish`, fonction de lecture des tâches, copie publiée | AD-6 |
| R10, R11, R17 abonnement par appareil | `api/push`, `src/lib/push`, `public/sw.js` | AD-3, AD-4 |
| R12 rappel du 27 | `api/cron/notifications`, `src/lib/push` | AD-5, AD-8 |
| R13 notification de publication | `api/publish`, `src/lib/push` | AD-5, AD-6, AD-8 |
| R14 alerte de conflit | `api/declarations`, `src/lib/push` | AD-5, AD-8 |
| R15 réception application fermée | `public/sw.js`, services push | AD-3 |
| R19 réinitialisation par l'administrateur | route API administrateur, `src/lib/auth` | AD-7 |
| Exploitation | cron-job.org, Vercel, Neon, variables d'environnement | AD-5, Stack, conventions « Secrets » et « Journalisation » |

## Deferred

- **Mise en page téléphone** (barre du bas, calendriers à 360 px, cibles de 44 px, mise à jour au retour) : epics 4 et 6, dans le cadre d'AD-2 et AD-9.
- **Manifeste, icônes et aide d'installation** : epic 1. Le rôle de chaque image de `public/` reste à confirmer au raffinement de l'epic 1.
- **Colonnes exactes des tables et forme des routes** : epic 2, dans le cadre d'AD-4, AD-5 et AD-8. Il fixe aussi la conservation des envois après leur échéance.
- **Forme de la copie publiée** (table ou colonne JSON) : epic 5, dans le cadre d'AD-6.
- **Outillage de recette navigateur** (choix et mise en place) : epic 1, réutilisé ensuite.
- **Textes des notifications** : epics 2 et 3, dans la limite de C5.
- **Surveillance de cron-job.org**, qui désactive une tâche après plus de 25 échecs, et du quota Neon : epic 2, qui possède le planificateur.
- **Passage aux Vercel Schedules** : la tâche de secours utilise Vercel Cron Jobs, que Vercel classe en « legacy ». En cas de migration, il faudra préciser `requestMethod: "GET"`, car Schedules appelle en POST par défaut.
- **Risque iPhone** : le bogue WebKit 268797 peut empêcher le toucher d'ouvrir le bon écran. Aucun repli d'architecture n'est prévu ; Declarative Web Push est écarté par AD-3. La recette de chaque sortie (C9) le vérifie, et la recherche technique fixe sa prochaine revérification au 2026-12-13.
- **Environnements de prévisualisation** : question ouverte. Il faut décider si une prévisualisation Vercel peut envoyer des notifications ou toucher la base de production, avant la première story de l'epic 2.
