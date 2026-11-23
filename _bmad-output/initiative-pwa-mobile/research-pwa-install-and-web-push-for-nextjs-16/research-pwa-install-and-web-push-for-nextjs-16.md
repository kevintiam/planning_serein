---
title: 'Recherche technique : PWA installable et notifications push pour Next.js 16'
type: 'technical'
topic: 'PWA installable et notifications push pour Next.js 16'
decision: "Comment rendre l'application installable sur iPhone et Android et lui faire envoyer des notifications push, dans sa pile actuelle, sans mode hors ligne"
source: 'import : ChatGPT Deep Research, imports/rapport-pwa-push-novembre-2026.md (état des preuves au 2026-11-22, 82 sources), produit depuis brief.md ; 24 affirmations porteuses recoupées par des sources indépendantes le 2026-11-22'
status: complete
preset: 'standard'
validation: 'normal'
created: '2026-11-22'
updated: '2026-11-22'
prior: 'research-app-shell-and-client-data-flow'
claims: {"disputed": 1, "overturned": 2, "unverified": 90, "verified": 22}
---

# Recherche technique : PWA installable et notifications push pour Next.js 16

**Décision servie :** comment rendre l'application installable sur iPhone et Android et lui faire envoyer des notifications push, dans sa pile actuelle (Next.js 16.4.5, Prisma 7 et Neon, Vercel, cookie de session de 7 jours, CSP stricte), sans mode hors ligne.

**Comment lire ce document.**
- **Numérotation.** Les renvois [1] à [82] sont les sources du rapport importé, avec sa numérotation. Les renvois [83] à [103] sont les sources ajoutées pendant la vérification.
- **✓** marque une affirmation recoupée par une source d'un autre éditeur. Sans ✓, l'affirmation repose sur les sources citées par le rapport et n'a pas été recoupée ici.
- **Confiance.** « élevée » est réservée aux affirmations recoupées. Les autres sont au plus « moyenne ».

## Résumé pour la décision

**Ce que disent les preuves :** l'installation ne demande qu'un manifeste, des icônes et le viewport. Les notifications demandent un petit service worker, une table d'abonnements et un envoi en différé.

- **Installer** n'exige plus de service worker, ni sur Chrome et Edge, ni sur Safari ✓ [1][4][92]. Sur iPhone, depuis iOS 26, tout site ajouté à l'écran d'accueil s'ouvre par défaut comme une app web, même sans manifeste ✓ [16][93]. L'iPhone et Firefox n'ont pas d'invite d'installation programmable : il faut une aide manuelle ✓ [19][92].
- **Notifier** passe par un service worker limité aux événements `push` et `notificationclick`, sans cache ✓ [24][95]. L'envoi se fait depuis une fonction Node avec `web-push` 4.0.0, passé en modules ES le 6 novembre 2026 ✓ [37][99].
- **Envoyer de façon fiable** demande d'écrire l'intention d'envoi dans la même transaction que la publication (schéma « outbox ») ✓ [87], puis de la traiter par une tâche planifiée ou une file. `after()` s'exécute après la réponse, dans la même fonction et sous sa durée maximale [46] : ce n'est donc pas une file durable. Vercel Queues est encore en bêta et Vercel Cron ne relance pas un passage en échec ✓ [43][88][100].

**Les trois constats qui pèsent le plus :**
1. **Sur iPhone, le push ne marche que dans l'app installée**, et la permission doit suivre un geste de l'utilisateur ✓ [47][83].
2. **À l'installation, iOS copie les cookies une seule fois**, puis l'app et Safari ont des stockages séparés ✓ [23][89]. Avec la session fixe de 7 jours, l'utilisateur doit se reconnecter dans l'app au 8ᵉ jour ✓ [90].
3. **Le bogue WebKit 268797 est toujours ouvert.** Le 13 novembre 2026, il était signalé comme reproductible sous iOS 27.2.1 : la notification s'affiche, mais le clic ne déclenche pas `notificationclick` dans certains états de l'app ✓ [49][85].

**La plus grosse réserve :**
- Le parcours iPhone (clic, lien profond, session expirée) ne se valide que sur un vrai appareil.
- Aucun retour d'expérience public sur une pile comparable n'a été trouvé.
- L'estimation du rapport (8 à 15 jours) est un jugement sans source.

## Constats

### Prise en charge par plateforme

| Plateforme (novembre 2026) | Installation | Invite programmable | Push | Badge | Boutons d'action |
|---|---|---|---|---|---|
| Chrome Android 158 | WebAPK si services Google, sinon raccourci ✓ [1][92] | `beforeinstallprompt` ✓ [19][94] | oui, avec permission Android 13+ [51][72] | point système, pas de nombre garanti [53][54] | oui [52] |
| Samsung Internet 30/31 | WebAPK Samsung, à tester [1][7][8] | depuis v8 selon MDN, à tester [7][76] | oui selon Samsung, à tester [7][71] | non garanti [53][54] | selon MDN, à tester [52] |
| Firefox Android 160 | raccourci Firefox ; ouverture contestée [1][92] | non ✓ [92] | oui [6][71] | non [54] | non [52] |
| Safari iOS et iPadOS 26–27 | Partager → Ajouter ; app web par défaut ✓ [16][93] | non ✓ [19][92] | oui, app installée, depuis 16.4 ✓ [47][83] | oui, depuis 16.4 [47][54] | non ✓ [52][84] |
| Chrome et Edge 158 (ordinateur) | fenêtre autonome [1][4] | `beforeinstallprompt`, `navigator.install()` [77][78][80] | oui [71] | Windows et macOS [53][54] | oui [52] |
| Safari macOS 27.2 | « Ajouter au Dock » depuis Safari 17 [1][16][23] | non [19] | oui, depuis 16.1 [47][48] | oui, depuis 17 [54] | non [52] |

### 1. Installation sur l'écran d'accueil

**Versions de référence (novembre 2026)**
- Safari 27.2 est sorti le 26 octobre 2026 et iOS 27.2.1 le 9 novembre 2026 ✓ [14][15][85].
- Chrome 158 stable date du 17 novembre [10][11], Edge 158 du 19 novembre [12] et Firefox Android 160.0.1 du 17 novembre [13]. Confiance moyenne.

**Critères des navigateurs**
- **Chrome.** Il faut servir le site en HTTPS (ou sur localhost), avec `name` ou `short_name`, des icônes de 192 et 512 px, `start_url` et `display`. `prefer_related_applications` doit être absent ou faux. Confiance élevée ✓ [1][2][92].
  - L'invite automatique s'appuie aussi sur des signaux d'engagement : au moins un clic ou un toucher, et environ 30 s sur la page [2].
- **Service worker.** Il n'est plus une condition d'installation. Edge le dit expressément [4], MDN l'exclut des conditions [1], et la liste de Chrome ne le mentionne plus [2]. Confiance élevée ✓ [92].
  - L'ancienne règle de décembre 2023, qui exigeait un gestionnaire `fetch` pour l'invite automatique [3], est remplacée. L'installation par le menu s'en passe depuis Chrome 108 sur mobile et 112 sur ordinateur ✓ [3][92].
  - Il ne faut pas ajouter un gestionnaire `fetch` vide pour satisfaire l'ancienne règle [1][2].
- **Champs utiles, non obligatoires :** un `id` stable, `scope: "/"`, `background_color`, `theme_color`, `description`, `screenshots` et une icône `maskable` de 512 px séparée. Safari recommande aussi une variante opaque de 1024 px pour macOS. Confiance moyenne [1][2][17][23][64].

**Android**
- **Chrome Android** installe un WebAPK si les services Google sont présents, sinon un raccourci marqué du logo du navigateur. Confiance élevée ✓ [1][92].
- **Samsung Internet** suit les champs de manifeste de Chromium [1][7]. Sa version diffère selon le magasin : 30.0.5.27 dans le Galaxy Store (23 octobre 2026), 31.0.0.81 sur Google Play (11 novembre 2026). Il faut la relever sur les appareils de recette. Confiance faible [8][9].
- **Firefox Android** propose « Installer » dans son menu et crée un raccourci marqué Firefox, pas un WebAPK ✓ [1][92].
  - **Point contesté :** MDN dit que ce raccourci ouvre le site dans le navigateur [1], une autre source dit qu'il l'ouvre dans l'activité web-app autonome de Firefox [92]. Confiance faible.
  - Écart connu, toujours ouvert : en `display: fullscreen`, les barres système restent visibles [101].
- **Edge Android** crée un raccourci selon MDN. Confiance moyenne [1].

**iPhone et iPad**
- **Installation sur iOS et iPadOS 26 et 27 :** Partager → Ajouter à l'écran d'accueil → « Ouvrir en tant qu'app web » (activé par défaut) → Ajouter. Tout site ajouté ainsi s'ouvre comme une app web, sans manifeste ni service worker. Confiance élevée ✓ [16][17][93][103].
- **Manifeste et balises Apple.**
  - Safari utilise les icônes et le mode `display` du manifeste quand ils existent.
  - `apple-touch-icon` reste un repli utile, mais n'est plus un préalable.
  - Les écrans de démarrage et les balises `apple-mobile-web-app-*` ne sont pas nécessaires pour installer en plein écran.

  Confiance moyenne [16][17][23][25][26].
- **Union européenne.** Le retrait des apps web d'écran d'accueil envisagé en 2024 a été annulé, et le DMA ne l'imposait pas. Confiance moyenne [18].

**Invite d'installation**
- **`beforeinstallprompt`** est une proposition non officielle que seul Chromium a livrée. Le navigateur peut ne pas l'émettre, et `prompt()` ne s'appelle qu'une fois, après un clic. Confiance élevée ✓ [1][2][19][94].
- **Safari iOS et Firefox** ne l'émettent jamais. Il faut afficher une aide propre au navigateur (sur iPhone, les étapes du menu Partager), seulement tant que l'app n'est pas installée. Confiance élevée ✓ [1][17][19][24][92].
- **Samsung Internet** l'émet depuis la version 8 selon les données de compatibilité de MDN ; il faut le tester sur la version 30 ou 31. Confiance moyenne [76][7].
- **Edge Android** n'est pas tranché : les données agrégées suivent Chromium, mais un ancien commentaire de Microsoft dit que l'événement ne s'y déclenchait pas. Confiance faible [76][79].
- **Chrome et Edge 158 sur ordinateur** publient `navigator.install()` et un élément HTML `install`. Aucune preuve ne les montre sur Android. Confiance moyenne [77][78][80].
- **Navigateurs tiers sur iOS** (Chrome, Edge) : ils permettent l'ajout à l'écran d'accueil depuis leur menu Partager depuis iOS 16.4. Confiance moyenne [1][19].

**Plein écran**
- **`display: standalone`** retire l'interface du navigateur, mais pas les éléments du système [1][20][21].
- **Viewport.** Next.js définit un viewport par défaut, sans que sa documentation en précise le contenu [22]. L'application peut déclarer `export const viewport` dans le layout racine (`width: 'device-width'`, `initialScale: 1`, `viewportFit: 'cover'`, `themeColor`), puis ajouter des marges `env(safe-area-inset-*)` aux barres et boutons fixes. La page `generateViewport` ne mentionne pas `viewportFit` : cette option repose sur [21] et sur une discussion de 2023 [82]. Confiance faible.
- **`theme-color`** suggère une couleur d'interface sans maîtriser la barre d'état d'iOS. À vérifier sur appareil. Confiance faible [1][20][21][22].
- **Zoom.** Il ne faut pas bloquer le zoom avec `user-scalable=no`. Confiance moyenne [21].

### 2. Intégration dans Next.js 16

**Ce que prévoit Next.js**
- **Conventions de fichiers :** `app/manifest.js` (fonction exportée par défaut), les fichiers `icon` et `apple-icon`, et `export const viewport` dans le layout serveur. Un dossier `public/` reste nécessaire pour les icônes référencées par URL et pour le service worker statique. Confiance moyenne [24][25][26].
- **Le guide « PWA » de Next.js** couvre le manifeste, la permission, l'abonnement, `web-push` et VAPID, le service worker (`push`, `notificationclick`), l'aide d'installation sur iOS et les en-têtes du service worker [24].
  - Son stockage d'exemple en mémoire doit être remplacé par la base de données [24].
  - Son code de service worker est dans `lib/service-worker.js`, enregistré avec `new URL('../lib/service-worker.js', import.meta.url)`, donc par le bundler ; seuls ses en-têtes visent `/sw.js` (lu par le vérificateur dans [24]).
  - Ses exemples ne tiennent pas compte du passage de `web-push` 4.0.0 aux modules ES. Confiance moyenne [24][37][38].

**Écrire le service worker ou prendre une bibliothèque**
- **Service worker minimal.** Le parcours Web Push officiel d'Edge n'ajoute au service worker qu'un gestionnaire `push` qui affiche la notification, sans interception `fetch` ni cache. Mécanisme : confiance élevée ✓ [95]. Le rapport en conclut que cette approche « domine » pour ce périmètre ; c'est son jugement. Confiance moyenne [24][32][64].
- **Serwist.**
  - La 9.5.15 a été publiée le 17 novembre 2026, et l'étiquette `preview` pointe sur une 10.0.0 ✓ [28][96].
  - Son mode « configurateur » construit le service worker après Next.js et fonctionne avec Turbopack, selon sa documentation [27]. L'exemple Turbopack cité par Next.js utilise pourtant `@serwist/turbopack`, pas ce mode [24].
  - Un ticket ouvert signale des erreurs de déploiement sur Vercel avec certains assemblages [29].
  - Confiance moyenne.
- **next-pwa.** Le paquet historique est resté en 5.6.0, avec des publications de 2022 ; il repose sur Workbox et webpack. Aucune compatibilité avec Next.js 16 ou Turbopack n'a été trouvée. Confiance moyenne [30][31].

**Servir le service worker depuis Vercel**
- **Portée.** Un fichier `public/sw.js` est servi à `/sw.js`. L'enregistrer avec `scope: '/'` couvre tout le site, sans en-tête `Service-Worker-Allowed`. Confiance moyenne [24][32].
- **En-têtes.** Il faut le servir avec un type JavaScript, sans réécriture vers une page HTML, avec `Cache-Control: no-cache, no-store, must-revalidate` comme le montre Next.js. Après déploiement, vérifier le statut, la portée, le type et les en-têtes. Confiance moyenne [24][32][64].
- **Mise à jour.** `skipWaiting()` et `clients.claim()` accélèrent l'activation d'une nouvelle version, au risque de changer de service worker pendant une session. Confiance moyenne [32][33].

### 3. Notifications push

**Protocole et bibliothèque**
- **VAPID.** Le serveur signe ses envois avec VAPID et chiffre chaque contenu avec les clés `p256dh` et `auth` de l'abonnement. La clé privée reste côté serveur, la clé publique va au navigateur (`applicationServerKey`). Confiance élevée ✓ [34][35][36][97].
- **`web-push` 4.0.0.**
  - Version publiée sur npm le 6 novembre 2026 ; son `package.json` déclare `"type": "module"` et Node 16 ou plus.
  - La version précédente, la 3.6.7, date du 16 janvier 2024. La release GitHub v4.0.0 est datée du 10 novembre.
  - Le README montre encore un `require('web-push')`.
  - Confiance élevée ✓ [37][38][99].
- **Runtime.** `web-push` utilise des API propres à Node : il faut une fonction en runtime Node, pas Edge ✓ [37][98]. Si l'Edge devenait nécessaire, `@block65/webcrypto-web-push` existe, avec un écosystème plus petit [39]. La source de recoupement est un concurrent et peut décrire la version 3.x [98].

**Limites de Vercel**
- **Durée des fonctions.** Elle dépend du plan et de `maxDuration`, et les documents de Vercel ne concordent pas : un tableau ancien donne 800 s, un changelog de juin 2026 annonce jusqu'à 30 minutes. Il ne faut pas dimensionner un envoi massif sur un chiffre unique. Confiance faible [41][42].
- **Envoi massif.** Il faut des lots à concurrence bornée, des délais d'expiration, de nouvelles tentatives espacées sur les codes 429 et 5xx, et un identifiant d'envoi contre les doublons. Confiance moyenne [34][40][41][42][43][47].
- **Codes de réponse.** Sur 410, invalider l'abonnement. Sur 404, examiner la réponse : Apple l'utilise aussi pour un chemin invalide. Confiance moyenne [34][47].

**iPhone et iPad**
- **Conditions.** Depuis iOS et iPadOS 16.4, le Web Push fonctionne dans une app web ouverte depuis l'écran d'accueil. Il faut une permission demandée pendant un geste de l'utilisateur, un abonnement, un service worker et une notification visible à chaque push.
  - D'iOS 16.4 à 18, un manifeste en `display: standalone` ou `fullscreen` était exigé.
  - Depuis iOS 26, tout site ajouté avec « Ouvrir en tant qu'app web » est une app web, avec ou sans manifeste. Le manifeste reste recommandé.
  - Confiance élevée ✓ [16][47][48][83]. Le rapport exigeait encore le manifeste ; la vérification l'a corrigé.
- **Autres plateformes Apple.** Safari sur macOS reçoit le Web Push depuis Safari 16.1 [47][48]. Aucun compte Apple Developer n'est nécessaire [47]. Confiance moyenne.
- **Taille du contenu.** Apple limite le contenu chiffré à 4 Ko, et la RFC ne garantit que 4 096 octets. Il faut envoyer un titre, une phrase courte et une URL, puis charger les données privées après une ouverture authentifiée. Confiance moyenne [34][35][47].
- **Badge.** L'API Badging fonctionne sur l'icône de l'app installée depuis iOS 16.4. Confiance moyenne [47][54].
- **Pas de boutons d'action.** Les boutons d'action personnalisés des notifications ne sont pas pris en charge sur Safari iOS : il faut prévoir un seul clic principal. Confiance élevée ✓ [52][84].
- **Pas de push silencieux.** Si le service worker n'affiche pas de notification, Safari retire la permission. Confiance élevée ✓ [47][48][83].
- **Bogue WebKit 268797.**
  - Il est au statut NEW, avec un commentaire du 13 novembre 2026 : « Still reproducible on iOS 27.2.1 ».
  - Dans certains états de l'app, la notification s'affiche, l'app revient au premier plan, mais `notificationclick` ne se déclenche pas et le lien profond échoue. D'autres essais du même fil réussissent.
  - Confiance élevée sur l'existence du problème ✓ [49][85], faible sur sa fréquence.
- **Declarative Web Push.**
  - Disponible depuis iOS et iPadOS 18.4, il place le texte visible et une URL de navigation dans le contenu du push, que Safari peut afficher sans service worker [48][73].
  - Chrome et Firefox ne le partagent pas : le service worker standard reste la base. Un essai complémentaire, avec repli, est possible.
  - Des signalements de 2026 décrivent des échecs de navigation quand l'app est suspendue [49].
  - Confiance moyenne.

**Permission**
- **Moment de la demande.** Il faut afficher une explication liée à une action (« Me prévenir de la publication »), puis demander la permission au clic, et gérer les états `granted`, `denied` et `default`. Installer l'app ne donne pas la permission. Confiance élevée ✓ [47][50][71][72][83].
- **Chrome Android 155 et plus** affiche une invite de notification plus légère, qui peut se terminer sur `default` sans réponse. Confiance moyenne [50].
- **Geste requis.** Le geste de l'utilisateur est une règle stricte sur Safari. Sur Android, c'est la voie recommandée, sans que chaque appel hors geste échoue. Confiance moyenne [50][71][72].
- **Android 13 et plus** demande aussi une permission de notification à l'application native qui affiche la notification (Chrome, le WebAPK ou Samsung Internet). Le WebAPK ne l'obtient pas d'office à l'installation. Confiance moyenne [51][72].

**Stockage des abonnements**
- **Modèle.** Une ligne par `endpoint` unique, avec :
  - la clé étrangère vers l'utilisateur ;
  - `p256dh` et `auth` ;
  - `expirationTime`, qui peut être vide ;
  - un libellé d'appareil facultatif ;
  - les dates de création, de dernière utilisation et d'invalidation.

  Un compte a une ligne par appareil et par navigateur. On dédoublonne par `endpoint` (upsert) et on revérifie l'utilisateur au moment de l'envoi. Confiance élevée ✓ [55][71][86].
- **Confidentialité.** L'`endpoint` est une URL sensible : il ne doit apparaître ni dans les journaux ni pour d'autres rôles. Confiance moyenne [55][71].
- **Déconnexion.** À la déconnexion, il faut invalider côté serveur l'abonnement de cet appareil. Il ne faut jamais transférer en silence un `endpoint` d'un compte à un autre sur un téléphone partagé. Confiance moyenne [34][47][55][71].
- **Expiration.** L'événement `pushsubscriptionchange` existe, mais son déclenchement varie selon les navigateurs. À chaque visite, il faut comparer `getSubscription()`, la permission et la ligne en base, puis réenregistrer ou désactiver. Confiance moyenne [34][47][55][71].

**Déclenchement des envois**
- **Outbox.** Le schéma recommandé enregistre la publication et une intention d'envoi dans la même transaction. Un traitement séparé lit l'intention, envoie par lots, garde les résultats et relance les échecs temporaires. L'interface répond dès la transaction validée. Un message peut partir deux fois : le traitement doit être idempotent. Confiance élevée ✓ [41][42][43][44][45][46][87].
- **Envoi pendant la requête.** Envoyer à tous pendant la requête de publication risque le dépassement de délai. `after()` et `waitUntil()` s'exécutent après la réponse, mais dans la même fonction et sous sa durée [46]. Le document en déduit que ce n'est pas une file durable ; la page ne le dit pas. Confiance moyenne [41][42][43].
- **Vercel Queues** est en bêta sur tous les plans, avec livraison au moins une fois et nouvelles tentatives, mais sans file d'échecs intégrée. Confiance élevée ✓ [43][100][102].
- **Vercel Cron.** À chaque échéance, Cron envoie une requête GET au chemin configuré, sur le déploiement de production. Un passage en échec ou hors délai n'est pas relancé, et un même passage peut être appelé deux fois. Confiance élevée ✓ [44][45][88].
- **Proxy de l'application.** Le rapport affirmait que `src/proxy.js` bloquerait un appel Cron. C'est faux, l'erreur venant d'une description simplifiée dans le brief : au commit d8094b8, le proxy laisse passer GET et HEAD sans contrôle (voir « Documents antérieurs »). Un appel Cron passe donc. Une requête entrante d'une autre méthode sans en-tête Origin du site serait refusée.

**Consentement**
- **RGPD.** Si le RGPD s'applique, il faut documenter :
  - la finalité et la base juridique ;
  - l'information des personnes ;
  - un contenu minimal sur l'écran verrouillé ;
  - la durée de conservation des `endpoint` ;
  - les droits et une désactivation simple.

  La permission du navigateur est une exigence technique, distincte de la base juridique. Confiance moyenne [47][69][70].
- **Avis de service.** Un avis de planning ou un rappel de service peut relever de l'exécution du contrat ou de l'intérêt légitime. La CNIL distingue ces messages de la prospection, et l'EDPB rappelle que le consentement d'un salarié à son employeur peut ne pas être libre. Confiance moyenne [69][70].
- **Hypothèse non sourcée du rapport.** Le rapport date ses preuves « à l'heure d'Ottawa » et écrit, sans source, que le RGPD ne s'applique pas du seul fait d'un usage au Canada. Le droit applicable dépend du lieu de l'équipe ; c'est une question ouverte.

### 4. Sécurité et session

**Content-Security-Policy**
- **Manifeste et service worker.** `default-src 'self'` sert de repli pour `manifest-src` et `worker-src` : un manifeste et un `/sw.js` de la même origine ne sont pas bloqués. Ajouter `manifest-src 'self'; worker-src 'self'` rend l'intention explicite sans rien relâcher. Confiance moyenne [56][57][58].
- **Politique du service worker.** Il reçoit sa propre CSP par les en-têtes de la réponse `/sw.js` [24][58].
- **Abonnements et envois.** `connect-src 'self'` suffit aux requêtes d'abonnement du navigateur. L'envoi VAPID part de la fonction serveur : il ne passe pas par la CSP de la page. Confiance moyenne [34][35][36][58].
- **Icônes et polices.** `img-src 'self' data:` accepte les icônes locales, et `next/font` reste compatible avec `font-src 'self'`. Confiance moyenne [24][56][57][58].

**Cookies dans l'app installée**
- **iOS.** Depuis iOS et iPadOS 17.2, l'ajout à l'écran d'accueil copie une fois les cookies de Safari dans l'app. Aucune autre donnée n'est partagée ensuite. Un utilisateur connecté dans Safari peut donc démarrer connecté, mais une reconnexion ultérieure dans Safari ne profite pas à l'app. Confiance élevée ✓ [23][89]. Aucune source ne rapporte de test propre à iOS 27.
- **Android.** Le WebAPK de Chrome utilise le profil Chrome et partage ses cookies [72]. Rien de récent ne documente Samsung Internet ni Firefox. Confiance moyenne pour Chrome, faible pour les autres.
- **ITP.** L'exemption de WebKit pour le domaine propre d'une app installée ne change pas la date d'expiration d'un cookie httpOnly posé par le serveur : c'est l'application qui la décide. Les limites d'ITP sur les cookies écrits en JavaScript ne s'appliquent pas à ce cookie. Confiance moyenne [14][23][59].

**Durée de la session**
- **Session fixe de 7 jours.** L'utilisateur doit se reconnecter au 8ᵉ jour, même si l'icône, le service worker et l'abonnement restent en place. Une notification ne renouvelle pas le cookie. Confiance élevée ✓ [60][61][62][90].
- **Session glissante.** La renouveler à chaque activité, avec une limite absolue, réduit les reconnexions. En contrepartie, une session volée reste utilisable plus longtemps et la révocation se complique. OWASP et NIST recommandent de combiner une limite d'inactivité et une limite absolue côté serveur. Confiance moyenne [60][90].
- **Garder la durée fixe** suppose un écran de reconnexion clair, qui ramène ensuite à une destination interne validée. Confiance moyenne [60][61][62].

**Clic sur une notification**
- **Cookie envoyé.** `clients.openWindow()` ouvre une navigation GET de premier niveau vers le même site : le cookie SameSite=Lax non expiré du conteneur de l'app est envoyé. Sur iOS, c'est le cookie copié à l'installation ; sur Android, celui du profil Chrome. Confiance élevée ✓ [23][61][62][72][91].
  - Ce n'est vrai que si `notificationclick` se déclenche, ce que le bogue 268797 ne garantit pas sur iOS 27.2.1 [49].
- **Pas une autorisation.** L'URL de la notification sert à naviguer, pas à autoriser : le serveur revérifie l'identité et le rôle. Si la session a expiré, il faut rediriger vers la connexion avec une destination interne contrôlée, pour éviter une redirection ouverte. Confiance moyenne [61][62].

### 5. Mise en œuvre et écosystème

**Tests**
- **Côté serveur, avec `node:test` :** l'autorisation, la transaction publication et outbox, le dédoublonnage, les réponses 404, 410, 429 et 5xx, l'expiration et les secrets. Confiance moyenne [63][64][65].
- **Avec Playwright Chromium :**
  - le manifeste, l'enregistrement du service worker, la permission accordée ou refusée, l'abonnement et la navigation au clic ;
  - `browserContext.serviceWorkers()` n'existe que sous Chromium ;
  - les push simulés de DevTools testent le gestionnaire, pas la livraison réelle.

  Confiance moyenne [63][64].
- **Lighthouse.** Sa catégorie PWA est retirée : un « score PWA » n'est pas un critère de livraison. Le panneau Application de DevTools montre le manifeste et les service workers, et simule un push. Confiance moyenne [64][65].
- **Recette sur un vrai iPhone ou iPad :** installation, permission, appareil verrouillé, app ouverte ou fermée, réception, clic, cookie avant et après expiration, désabonnement. Le simulateur et Playwright WebKit ne remplacent pas la chaîne APNs. Web Inspector, depuis un Mac, inspecte l'app installée. Confiance moyenne [47][49][66].

**Retours d'expérience**
- **Aucun bilan public** chiffré sur une pile comparable, après 6 à 12 mois, n'a été trouvé [49]. Cette question du brief reste sans réponse.
- **Taux d'acceptation de la permission.**
  - Web Almanac 2025 : 16 % sur mobile et 6 % sur ordinateur, sur son échantillon [67].
  - Une analyse indépendante de juillet 2026 : 19,9 % en moyenne par site, sur des sites non représentatifs [68].
  - Aucun de ces chiffres ne vaut pour une application professionnelle. Confiance faible pour la transposition.
- **Mesures internes à prévoir :** appareils abonnés et actifs, réponses 410, acceptation par service push, clics, taux d'installation. Confiance moyenne [34][47][49][50][55].

**Santé des dépendances**
- **`web-push`** a eu une longue pause entre la 3.6.7 (janvier 2024) et la 4.0.0 (novembre 2026). Son mainteneur est actif. Le risque actuel tient à l'intégration en modules ES, pas à un abandon. Confiance élevée ✓ [37][38][99].
- **Serwist** publie souvent (plusieurs 9.5.x en novembre 2026) ✓ [28][96]. Aucun risque d'abandon chiffré n'a été trouvé [27][29][75].

## Ce que montre la combinaison

1. **Sur iPhone, permission, session et clic forment un seul parcours.**
   - Le push n'existe que dans l'app installée ✓ [47][83], qui reçoit une copie unique des cookies ✓ [23][89], et la session fixe expire au 8ᵉ jour ✓ [90].
   - L'utilisateur se reconnecte donc dans l'app, et se reconnecter dans Safari ne l'aide pas.
   - Une notification reçue après l'expiration mène à la page de connexion, si le clic se déclenche, ce que le bogue 268797 ne garantit pas ✓ [49].
   - La durée de session, la demande de permission et la gestion des liens profonds se décident ensemble, et ne se valident que sur appareil.
2. **La recherche sur le code confirme ce risque.** Elle a montré qu'au commit d8094b8, seul le chargement du mois redirige vers la connexion après un 401 ; ailleurs, l'écran affiche « Veuillez vous connecter. ». Un clic sur une notification avec une session expirée tombera dans ce cas.
3. **L'outbox est le dénominateur commun des deux voies d'envoi.**
   - Vercel Queues est en bêta, sans file d'échecs ✓ [100][102], et Cron ne relance pas un passage en échec ✓ [88] : dans les deux cas, il faut une intention d'envoi idempotente en base ✓ [87].
   - Le proxy laisse passer les GET de Cron (§3) ; une autre méthode demanderait une exception.
4. **La CSP actuelle n'a rien à relâcher.** La recherche sur le code notait l'absence de `worker-src` et `manifest-src`. Le repli sur `default-src 'self'` couvre un manifeste et un service worker de même origine [56][57][58].
5. **Une question ouverte de la recherche sur le code est en partie levée.** Elle ne savait pas si Next.js sert un viewport par défaut ; la documentation dit qu'il en définit un, sans en donner le contenu [22]. Il reste à lire la balise réellement servie.
6. **Le choix du service worker est entre deux formes simples, pas entre une forme simple et Serwist.** Un fichier statique `public/sw.js` n'a aucun lien avec le build. Le guide Next.js enregistre plutôt un fichier de `lib/` par le bundler [24]. Les deux se passent de cache, donc de Serwist, pour ce périmètre ✓ [95].

## Éléments contraires

La contre-expertise automatique (red team) n'a pas été lancée : elle est désactivée par défaut. Les désaccords trouvés entre sources sont les suivants :
- **Firefox Android :** ouverture dans le navigateur [1] ou dans une activité web-app autonome [92]. Contesté.
- **Durée maximale des fonctions Vercel :** 800 s [42] ou jusqu'à 30 minutes [41].
- **Badge sur Android :** les données de MDN déclarent l'API [54], Chrome décrit un rendu différent, un point système [53].
- **`beforeinstallprompt` sur Edge Android :** données agrégées [76] contre un ancien commentaire de Microsoft [79].
- **Version de Serwist :** npm affiche 9.5.15 [28][96], la liste des releases GitHub s'arrête à 9.5.12 [75].
- **Version de Samsung Internet :** 30.0.5.27 dans le Galaxy Store [8], 31.0.0.81 sur Google Play [9].
- **Règle de Chrome sur le gestionnaire `fetch` :** le billet de 2023 [3] est remplacé par les pages de 2024 et 2026 [1][2] ✓ [92].

## Recommandations

Chacune sert la décision et indique ce qu'elle alimente : l'architecture (Winston, `bmad-architecture`), le PRD et les estimations (John, `bmad-agent-pm`), ou les exigences de l'initiative (Sofia, `bmad-agent-po`).

1. **Installation sans service worker.**
   - À faire : `app/manifest.js`, icônes 192, 512 et `maskable`, `export const viewport` avec `viewportFit: 'cover'` et des marges `env(safe-area-inset-*)`, et une aide d'installation pour iPhone et Firefox.
   - Confiance élevée (A1, A2 et A3 recoupés). Alimente : architecture, premières stories.
2. **Service worker limité à `push` et `notificationclick`, sans cache ni Serwist**, en fichier statique ou par le bundler comme dans le guide Next.js.
   - Confiance élevée pour le mécanisme, moyenne pour le choix entre les deux formes. Alimente : architecture.
3. **`web-push` 4.0.0 dans une fonction en runtime Node**, avec un premier essai d'import en modules ES et d'envoi réel.
   - Confiance élevée pour la version et le runtime, mais l'intégration avec ce dépôt n'a pas été testée. Alimente : un prototype technique (spike).
4. **Table d'abonnements par `endpoint`**, avec réconciliation à chaque visite, invalidation sur 410 et désabonnement à la déconnexion.
   - Confiance élevée pour le modèle, moyenne pour l'entretien. Alimente : architecture (schéma Prisma).
5. **Envois par outbox.**
   - L'intention d'envoi est écrite dans la transaction de publication, puis traitée par une route Cron en GET, compatible avec le proxy actuel.
   - Vercel Queues ne serait retenue qu'en acceptant la bêta. Pas d'envoi massif dans la requête, ni dans `after()`.
   - Confiance élevée pour les mécanismes ; le choix entre Cron et Queues est ouvert. Alimente : architecture, estimation.
6. **Permission demandée au clic sur un bouton contextuel.** Sur iPhone, seulement dans l'app installée, après l'aide d'installation. Pas de boutons d'action ; un seul clic principal.
   - Confiance élevée. Alimente : UX (Sally, `bmad-agent-ux-designer`) et exigences.
7. **Décider de la politique de session avant de livrer le push.** Garder 7 jours fixes, avec reconnexion dans l'app et retour à la destination, ou passer à une session glissante avec limite absolue.
   - Confiance élevée pour les conséquences ; le choix relève du produit et de la sécurité. Alimente : PRD, architecture.
8. **Recette sur appareils réels**, iPhone en tête :
   - app ouverte, suspendue et fermée ;
   - clic et lien profond ;
   - session expirée.

   S'y ajoutent `node:test` côté serveur et Playwright Chromium pour le service worker. Confiance élevée pour la nécessité, à cause du bogue 268797. Alimente : estimation et plan de test.
9. **Consentement.** Il faut documenter la finalité et la base juridique des notifications de service. Confiance moyenne : sources uniques, non recoupées, et droit applicable à préciser. Alimente : exigences.
10. **Estimation.** Le rapport avance 8 à 15 jours pour une personne qui connaît l'application, davantage si la recette sur appareils et le suivi des envois sont à créer. Confiance faible : c'est un jugement sans source. Il faudra l'estimer à partir des stories.

## Questions ouvertes

- **Fiabilité du clic sur iOS 27** (bogue 268797) et date d'un correctif. Pour y répondre : une recette sur iPhone dans les trois états de l'app, et le suivi du ticket [49].
- **Firefox Android, plein écran ou navigateur.** Pour y répondre : un essai sur appareil.
- **Samsung Internet** (version installée, `beforeinstallprompt`, badge, boutons d'action). Pour y répondre : un essai sur appareil Samsung.
- **Durée maximale des fonctions** sur le compte Vercel du projet. Pour y répondre : lire la configuration du plan au déploiement [41][42].
- **`beforeinstallprompt` sur Edge Android.** Pour y répondre : un essai sur appareil.
- **Taux d'installation et d'acceptation** pour une application d'équipe comparable. Aucune source n'existe : il faudra les mesurer en interne.
- **Durée de vie d'un abonnement et fiabilité de `pushsubscriptionchange`.** Aucune durée universelle n'existe : la réconciliation à chaque visite y répond en pratique.
- **Compatibilité de bout en bout** de `web-push` 4.0.0 avec Next.js 16.4.5 sur Vercel. Pour y répondre : un prototype technique.
- **Droit applicable** (RGPD ou autre) selon le lieu de l'équipe. Pour y répondre : la personne qui porte le produit.

## Documents antérieurs

- `_bmad-output/initiative-pwa-mobile/research-app-shell-and-client-data-flow/research-app-shell-and-client-data-flow.md`, une recherche sur le code au commit d8094b8. Elle fonde ici :
  - le comportement du proxy (GET et HEAD passent sans contrôle, `src/proxy.js:14`) ;
  - la redirection sur 401 limitée au chargement du mois ;
  - l'absence de manifeste, de service worker, de `public/` et de viewport déclaré.

## Sources

Confiance de la source : « élevée » pour une source primaire à jour (documentation officielle, spécification, registre) ; « moyenne » pour une source secondaire, d'un éditeur intéressé ou non datée ; « faible » pour une source ancienne, citée pour l'historique, ou d'un concurrent. Les sources [1] à [82] ont été consultées par le rapport ; [83] à [103] par les vérificateurs, le 2026-11-22.

| # | Source et sections qui la citent | Éditeur | Publication | Consultation | Confiance |
|---|---|---|---|---|---|
| [1] | Making PWAs installable —  ; Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme ; Éléments contraires | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) | maj. 2026-10-06 | 2026-11-22 | élevée |
| [2] | What does it take to be installable? — 1. Installation sur l'écran d'accueil ; Éléments contraires | [Google/web.dev](https://web.dev/articles/install-criteria) | maj. 2024-09-19 | 2026-11-22 | élevée |
| [3] | Revisiting Chrome’s installability criteria — 1. Installation sur l'écran d'accueil ; Éléments contraires | [Chrome for Developers](https://developer.chrome.com/blog/update-install-criteria) | 2023-12-05 | 2026-11-22 | faible (historique) |
| [4] | Get started developing a PWA — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [Microsoft Learn/Edge](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/) | maj. 2025-11-07 | 2026-11-22 | élevée |
| [6] | Web Push notifications in Firefox — Prise en charge par plateforme | [Mozilla Support](https://support.mozilla.org/en-US/kb/push-notifications-firefox) | maj. début nov. 2026 (page : « deux semaines ») | 2026-11-22 | élevée |
| [7] | Progressive Web App — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [Samsung Developer](https://developer.samsung.com/automation/progressive-web-app.html) | s.d. | 2026-11-22 | moyenne |
| [8] | Samsung Browser — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme ; Éléments contraires | [Samsung Galaxy Store](https://galaxystore.samsung.com/prepost/000005006635) | version 30.0.5.27 datée du 2026-10-23 | 2026-11-22 | moyenne |
| [9] | Samsung Browser — 1. Installation sur l'écran d'accueil ; Éléments contraires | [Google Play/Samsung](https://play.google.com/store/apps/details?id=com.sec.android.app.sbrowser) | mise à jour affichée le 2026-11-11, nouveautés v31.0.0.81 | 2026-11-22 | moyenne |
| [10] | Chrome Releases: November 2026 — 1. Installation sur l'écran d'accueil | [Google Chrome Releases](https://chromereleases.googleblog.com/2026/11/) | 2026-11-17 | 2026-11-22 | élevée |
| [11] | Chrome for Android Update — 1. Installation sur l'écran d'accueil | [Google Chrome Releases](https://chromereleases.googleblog.com/2026/11/chrome-for-android-update_0145322301.html) | 2026-11-18 | 2026-11-22 | élevée |
| [12] | Microsoft Edge release notes for Stable Channel — 1. Installation sur l'écran d'accueil | [Microsoft Learn](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-relnote-stable-channel) | 2026-11-19 | 2026-11-22 | élevée |
| [13] | Firefox for Android 160.0.1 release notes — 1. Installation sur l'écran d'accueil | [Mozilla](https://www.firefox.com/en-US/firefox/android/160.0.1/releasenotes/) | 2026-11-17 | 2026-11-22 | élevée |
| [14] | WebKit Features for Safari 27.2 — 1. Installation sur l'écran d'accueil ; 4. Sécurité et session | [WebKit/Apple](https://webkit.org/blog/18515/webkit-features-for-safari-27-2/) | 2026-10-26 | 2026-11-22 | élevée |
| [15] | Apple security releases — 1. Installation sur l'écran d'accueil | [Apple Support](https://support.apple.com/en-ca/100100) | s.d. (iOS/iPadOS 27.2.1 publié le 2026-11-09) | 2026-11-22 | moyenne |
| [16] | WebKit Features in Safari 26.0 — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; 3. Notifications push ; Prise en charge par plateforme | [WebKit/Apple](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) | sept. 2025 | 2026-11-22 | élevée |
| [17] | Turn a website into an app in Safari on iPhone — 1. Installation sur l'écran d'accueil | [Apple Support](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26) | s.d. (guide iOS 26) | 2026-11-22 | moyenne |
| [18] | EU Citizens Q&A – DMA — 1. Installation sur l'écran d'accueil | [Commission européenne](https://digital-markets-act.ec.europa.eu/citizens-and-whistleblower-portal/eu-citizens-qa_en) | s.d. (décision confirmée le 2024-03-01) | 2026-11-22 | moyenne |
| [19] | Window: beforeinstallprompt event — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) | maj. 2026-10-26 | 2026-11-22 | élevée |
| [20] | Designing Websites for iPhone X — 1. Installation sur l'écran d'accueil | [WebKit/Apple](https://webkit.org/blog/7929/designing-websites-for-iphone-x/) | 2017 | 2026-11-22 | faible (2017) |
| [21] | meta name=viewport — 1. Installation sur l'écran d'accueil | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport) | s.d. | 2026-11-22 | moyenne |
| [22] | generateViewport — 1. Installation sur l'écran d'accueil ; Ce que montre la combinaison | [Next.js/Vercel](https://nextjs.org/docs/app/api-reference/functions/generate-viewport) | maj. 2026-06-09 | 2026-11-22 | élevée |
| [23] | WebKit Features in Safari 17.2 — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; 4. Sécurité et session ; Prise en charge par plateforme ; Ce que montre la combinaison | [WebKit/Apple](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/) | déc. 2023 | 2026-11-22 | élevée |
| [24] | How to build a PWA with Next.js — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; 2. Intégration dans Next.js 16 ; 4. Sécurité et session ; Ce que montre la combinaison | [Next.js/Vercel](https://nextjs.org/docs/app/guides/progressive-web-apps) | maj. 2026-07-30 | 2026-11-22 | élevée |
| [25] | manifest.json — 1. Installation sur l'écran d'accueil ; 2. Intégration dans Next.js 16 | [Next.js/Vercel](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest) | maj. 2026-03-03 | 2026-11-22 | élevée |
| [26] | favicon, icon, and apple-icon — 1. Installation sur l'écran d'accueil ; 2. Intégration dans Next.js 16 | [Next.js/Vercel](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/app-icons) | maj. 2026-03-03 | 2026-11-22 | élevée |
| [27] | Configurator mode — 2. Intégration dans Next.js 16 ; 5. Mise en œuvre et écosystème | [Serwist](https://serwist.pages.dev/docs/next/config) | s.d. | 2026-11-22 | moyenne |
| [28] | npm Serwist organization/packages — 2. Intégration dans Next.js 16 ; 5. Mise en œuvre et écosystème ; Éléments contraires | [Serwist sur npm](https://www.npmjs.com/org/serwist?activeTab=packages) | mi-nov. 2026 (@serwist/next 9.5.15 signalé) | 2026-11-22 | moyenne |
| [29] | createSerwistRoute crashes at runtime on Vercel — 2. Intégration dans Next.js 16 ; 5. Mise en œuvre et écosystème | [dépôt Serwist (GitHub)](https://github.com/serwist/serwist/issues/360) | s.d. (ouvert, activité jusqu’en nov. 2026) | 2026-11-22 | moyenne |
| [30] | next-pwa — 2. Intégration dans Next.js 16 | [npm](https://www.npmjs.com/package/next-pwa) | 2022 (5.6.0, fiche indexée) | 2026-11-22 | moyenne (état ancien) |
| [31] | Releases — 2. Intégration dans Next.js 16 | [shadowwalker/next-pwa (GitHub)](https://github.com/shadowwalker/next-pwa/releases) | 2022-12-18 (dernière release affichée) | 2026-11-22 | moyenne (état ancien) |
| [32] | ServiceWorkerContainer.register — 2. Intégration dans Next.js 16 | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register) | s.d. | 2026-11-22 | moyenne |
| [33] | skipWaiting / Clients.claim — 2. Intégration dans Next.js 16 | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/skipWaiting ; https://developer.mozilla.org/en-US/docs/Web/API/Clients/claim) | s.d. | 2026-11-22 | moyenne |
| [34] | RFC 8030, Generic Event Delivery Using HTTP Push — 3. Notifications push ; 4. Sécurité et session ; 5. Mise en œuvre et écosystème | [IETF/RFC Editor](https://www.rfc-editor.org/rfc/rfc8030) | déc. 2016 | 2026-11-22 | élevée |
| [35] | RFC 8291, Message Encryption for Web Push — 3. Notifications push ; 4. Sécurité et session | [IETF/RFC Editor](https://www.rfc-editor.org/rfc/rfc8291) | nov. 2017 | 2026-11-22 | élevée |
| [36] | RFC 8292, Voluntary Application Server Identification (VAPID) for Web Push — 3. Notifications push ; 4. Sécurité et session | [IETF/RFC Editor](https://www.rfc-editor.org/rfc/rfc8292) | nov. 2017 | 2026-11-22 | élevée |
| [37] | web-push — Résumé pour la décision ; 2. Intégration dans Next.js 16 ; 3. Notifications push ; 5. Mise en œuvre et écosystème | [npm](https://www.npmjs.com/package/web-push) | 2026-11-06 (version 4.0.0) | 2026-11-22 | moyenne |
| [38] | support ESM — 2. Intégration dans Next.js 16 ; 3. Notifications push ; 5. Mise en œuvre et écosystème | [web-push-libs GitHub](https://github.com/web-push-libs/web-push/issues/772) | 2026-11-06 (annonce de la 4.0.0 par le mainteneur) | 2026-11-22 | moyenne |
| [39] | webcrypto-web-push — 3. Notifications push | [dépôt block65 (GitHub)](https://github.com/block65/webcrypto-web-push) | s.d. (releases visibles 2026) | 2026-11-22 | moyenne |
| [40] | Functions API Reference — 3. Notifications push | [Vercel](https://vercel.com/docs/functions/functions-api-reference) | s.d. (fiche indexée début 2026) | 2026-11-22 | moyenne |
| [41] | Vercel Functions can now run up to 30 minutes — 3. Notifications push ; Éléments contraires ; Questions ouvertes | [Vercel Changelog](https://vercel.com/changelog/vercel-functions-can-now-run-up-to-30-minutes) | 2026-06-15 | 2026-11-22 | élevée |
| [42] | Vercel Functions Limits — 3. Notifications push ; Éléments contraires ; Questions ouvertes | [Vercel](https://vercel.com/docs/functions/limitations) | s.d. (tableau plus ancien indexé en 2026) | 2026-11-22 | moyenne |
| [43] | Vercel Queues — Résumé pour la décision ; 3. Notifications push | [Vercel](https://vercel.com/docs/queues) | 2026-02-27 (dernière date affichée) | 2026-11-22 | élevée |
| [44] | How to ship an Express app on Vercel (section Cron) — 3. Notifications push | [Vercel](https://vercel.com/kb/guide/ship-a-express-app-on-vercel) | maj. 2026-06-15 | 2026-11-22 | élevée |
| [45] | What Is API Idempotency? — 3. Notifications push | [Vercel](https://vercel.com/i/what-is-idempotency) | vers juil. 2026 | 2026-11-22 | élevée |
| [46] | after — Résumé pour la décision ; 3. Notifications push | [Next.js/Vercel](https://nextjs.org/docs/app/api-reference/functions/after) | maj. 2026-02-27 | 2026-11-22 | élevée |
| [47] | Sending web push notifications in web apps and browsers — Résumé pour la décision ; 3. Notifications push ; 5. Mise en œuvre et écosystème ; Prise en charge par plateforme ; Ce que montre la combinaison | [Apple Developer](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) | s.d. | 2026-11-22 | moyenne |
| [48] | WebKit Features in Safari 18.4 — 3. Notifications push ; Prise en charge par plateforme | [WebKit/Apple](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/) | 2025 | 2026-11-22 | élevée |
| [49] | Bug 268797 – notificationclick events in serviceworkers not firing — Résumé pour la décision ; 3. Notifications push ; 4. Sécurité et session ; 5. Mise en œuvre et écosystème ; Ce que montre la combinaison ; Questions ouvertes | [WebKit Bugzilla](https://bugs.webkit.org/show_bug.cgi?id=268797) | 2024 (rapport initial) ; signalement du 2026-11-13 sous iOS 27.2.1 | 2026-11-22 | élevée |
| [50] | Lighter notification prompts on Android — 3. Notifications push ; 5. Mise en œuvre et écosystème | [Chrome for Developers](https://developer.chrome.com/blog/notification-prompts-android) | 2026-07-22 | 2026-11-22 | élevée |
| [51] | Notification runtime permission — 3. Notifications push ; Prise en charge par plateforme | [Android Developers](https://developer.android.com/develop/ui/compose/notifications/notification-permission) | s.d. | 2026-11-22 | moyenne |
| [52] | browser-compat-data: Notification/actions and showNotification/options_actions_parameter — 3. Notifications push ; Prise en charge par plateforme | [MDN Browser Compat Data](https://github.com/mdn/browser-compat-data/blob/main/api/Notification.json ; https://github.com/mdn/browser-compat-data/blob/main/api/ServiceWorkerRegistration.json) | s.d. (données courantes) | 2026-11-22 | moyenne |
| [53] | Badging for app icons — Prise en charge par plateforme ; Éléments contraires | [Chrome for Developers](https://developer.chrome.com/docs/capabilities/web-apis/badging-api) | s.d. | 2026-11-22 | moyenne |
| [54] | browser-compat-data: Navigator/setAppBadge — 3. Notifications push ; Prise en charge par plateforme ; Éléments contraires | [MDN Browser Compat Data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json) | s.d. (données courantes) | 2026-11-22 | moyenne |
| [55] | Push API (W3C Working Draft) — 3. Notifications push ; 5. Mise en œuvre et écosystème | [W3C](https://www.w3.org/TR/2026/WD-push-api-20261116/) | 2026-11-16 | 2026-11-22 | élevée |
| [56] | CSP worker-src — 4. Sécurité et session ; Ce que montre la combinaison | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/worker-src) | s.d. | 2026-11-22 | moyenne |
| [57] | CSP manifest-src — 4. Sécurité et session ; Ce que montre la combinaison | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/manifest-src) | s.d. | 2026-11-22 | moyenne |
| [58] | Content-Security-Policy: CSP in workers — 4. Sécurité et session ; Ce que montre la combinaison | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) | s.d. | 2026-11-22 | moyenne |
| [59] | Tracking Prevention in WebKit — 4. Sécurité et session | [WebKit/Apple](https://webkit.org/tracking-prevention/) | s.d. | 2026-11-22 | moyenne |
| [60] | Session Management Cheat Sheet — 4. Sécurité et session | [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) | s.d. | 2026-11-22 | moyenne |
| [61] | Set-Cookie — 4. Sécurité et session | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) | s.d. | 2026-11-22 | moyenne |
| [62] | Clients.openWindow() — 4. Sécurité et session | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/API/Clients/openWindow) | s.d. | 2026-11-22 | moyenne |
| [63] | Service Workers / BrowserContext — 5. Mise en œuvre et écosystème | [Playwright](https://playwright.dev/docs/service-workers ; https://playwright.dev/docs/api/class-browsercontext) | s.d. | 2026-11-22 | moyenne |
| [64] | Debug Progressive Web Apps — 1. Installation sur l'écran d'accueil ; 2. Intégration dans Next.js 16 ; 5. Mise en œuvre et écosystème | [Chrome DevTools](https://developer.chrome.com/docs/devtools/progressive-web-apps) | s.d. | 2026-11-22 | moyenne |
| [65] | PWA testing in Lighthouse is deprecated — 5. Mise en œuvre et écosystème | [Chrome for Developers](https://developer.chrome.com/docs/lighthouse/pwa/pwa-cross-browser) | s.d. | 2026-11-22 | moyenne |
| [66] | Enabling Web Inspector — 5. Mise en œuvre et écosystème | [WebKit/Apple](https://webkit.org/web-inspector/enabling-web-inspector/) | maj. 2025-03-19 | 2026-11-22 | élevée |
| [67] | The 2025 Web Almanac: PWA — 5. Mise en œuvre et écosystème | [HTTP Archive](https://almanac.httparchive.org/en/2025/pwa) | 2026 (publié en 2026) | 2026-11-22 | moyenne |
| [68] | When Websites Ask to Send Notifications, Ignoring Is the Most Common Response — 5. Mise en œuvre et écosystème | [BinaryBriefing](https://binarybriefing.com/data-brief/website-notification-permission-behavior-crux) | août 2026 (analyse de données de juillet 2026) | 2026-11-22 | moyenne |
| [69] | Communications par voie électronique aux prospects et clients — 3. Notifications push | [CNIL](https://www.cnil.fr/fr/communication-electronique-quelles-regles) | 2026-06-10 | 2026-11-22 | élevée |
| [70] | Consent under GDPR: When to act and what to do — 3. Notifications push | [European Data Protection Board](https://www.edpb.europa.eu/system/files_en?file=2026-11%2Fedpb_guidelines-at-a-glance_consent-regulation_en.pdf) | nov. 2026 | 2026-11-22 | élevée |
| [71] | Push API — 3. Notifications push ; Prise en charge par plateforme | [MDN contributors](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) | s.d. | 2026-11-22 | moyenne |
| [72] | WebAPKs on Android — 3. Notifications push ; 4. Sécurité et session ; Prise en charge par plateforme | [Google/web.dev](https://web.dev/articles/webapks) | s.d. | 2026-11-22 | moyenne |
| [73] | Meet Declarative Web Push — 3. Notifications push | [WebKit/Apple](https://webkit.org/blog/16535/meet-declarative-web-push/) | 2025 | 2026-11-22 | élevée |
| [75] | Releases — 5. Mise en œuvre et écosystème ; Éléments contraires | [Serwist GitHub](https://github.com/serwist/serwist/releases) | 2026-07-22 (dernière release indexée : 9.5.12) | 2026-11-22 | moyenne |
| [76] | browser-compat-data: Window/beforeinstallprompt — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme ; Éléments contraires | [MDN Browser Compat Data](https://github.com/mdn/browser-compat-data/blob/main/api/Window.json) | s.d. (données courantes) | 2026-11-22 | moyenne |
| [77] | Chrome 158 Release Notes — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [Chrome Platform Status/Google](https://chromestatus.com/release-notes/158) | 2026-11-17 | 2026-11-22 | élevée |
| [78] | Microsoft Edge 158 web platform release notes — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [Microsoft Learn](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/release-notes/158) | 2026-11-19 | 2026-11-22 | élevée |
| [79] | Web Install Feedback (commentaire sur Android) — 1. Installation sur l'écran d'accueil ; Éléments contraires | [Microsoft Edge Explainers (GitHub)](https://github.com/MicrosoftEdge/MSEdgeExplainers/issues/660) | s.d. (discussion ancienne, date exacte du commentaire non vérifiée) | 2026-11-22 | faible (ancien) |
| [80] | Installing web applications — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/pwa/install-web-app) | maj. 2026-11-08 | 2026-11-22 | élevée |
| [82] | Support viewport-fit custom metadata viewport property —  ; 1. Installation sur l'écran d'accueil | [discussion avec un mainteneur Next.js (GitHub vercel/next.js)](https://github.com/vercel/next.js/discussions/46542) | 2023-02-27 au 2023-03-02 | 2026-11-22 | faible (2023) |
| [83] | Web push for iOS —  ; Résumé pour la décision ; 3. Notifications push ; Prise en charge par plateforme ; Ce que montre la combinaison | [OneSignal](https://documentation.onesignal.com/docs/en/web-push-for-ios) | s.d. | 2026-11-22 | moyenne |
| [84] | Does Web Push Notification Actions work on iOS 16.4 ? — 3. Notifications push ; Prise en charge par plateforme | [Apple Developer Forums](https://developer.apple.com/forums/thread/726793) | 2023-03 (dernière réponse 2024-11) | 2026-11-22 | faible |
| [85] | Apple Releases iOS 27.2.1 With Bug Fixes — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; 3. Notifications push | [MacRumors](https://macrumors.com/2026/11/09/apple-releases-ios-27-2-1-with-bug-fixes) | 2026-11-09 | 2026-11-22 | moyenne |
| [86] | Web Push Notifications in Production: Architecture, Failures & Scale — 3. Notifications push | [SuprSend](https://www.suprsend.com/post/web-push-notifications-production-architecture) | 2026-06-23 | 2026-11-22 | moyenne |
| [87] | Pattern: Transactional outbox — Résumé pour la décision ; 3. Notifications push ; Ce que montre la combinaison | [microservices.io (Chris Richardson)](https://microservices.io/patterns/data/transactional-outbox.html) | s.d. | 2026-11-22 | élevée |
| [88] | Vercel Cron Jobs — Résumé pour la décision ; 3. Notifications push ; Ce que montre la combinaison | [Encore](https://encore.dev/articles/vercel-cron-jobs) | 2026-11-18 | 2026-11-22 | moyenne |
| [89] | iOS PWA Compatibility — Résumé pour la décision ; 4. Sécurité et session ; Ce que montre la combinaison | [firt.dev (Maximiliano Firtman)](https://firt.dev/notes/pwa-ios/) | maj. 2026-10-13 | 2026-11-22 | moyenne |
| [90] | SP 800-63B-4, Digital Identity Guidelines: Authentication — Résumé pour la décision ; 4. Sécurité et session ; Ce que montre la combinaison | [NIST](https://pages.nist.gov/800-63-4/sp800-63b.html) | 2025-08 | 2026-11-22 | élevée |
| [91] | Cookies: HTTP State Management Mechanism (draft-ietf-httpbis-rfc6265bis-22) — 4. Sécurité et session | [IETF HTTP WG](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis) | 2025-12-01 | 2026-11-22 | élevée |
| [92] | PWA Installability Criteria: Every Browser in 2026 — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme ; Éléments contraires | [progressivewebapps.com](https://progressivewebapps.com/fundamentals/installability/) | maj. 2026-09 | 2026-11-22 | moyenne |
| [93] | iOS 26 and iPadOS 26: Changed web app behaviour on the home screen — Résumé pour la décision ; 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [heise online](https://heise.de/-10749652) | 2025-10-10 | 2026-11-22 | moyenne |
| [94] | Manifest Incubations — 1. Installation sur l'écran d'accueil ; Prise en charge par plateforme | [W3C WICG](https://wicg.github.io/manifest-incubations/) | s.d. | 2026-11-22 | élevée |
| [95] | Re-engage users with push messages — Résumé pour la décision ; 2. Intégration dans Next.js 16 ; Ce que montre la combinaison | [Microsoft Learn (Edge)](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/push) | maj. 2026-09-02 | 2026-11-22 | élevée |
| [96] | @serwist/next, données du paquet — 2. Intégration dans Next.js 16 ; 5. Mise en œuvre et écosystème ; Éléments contraires | [jsDelivr](https://data.jsdelivr.com/v1/packages/npm/@serwist/next) | lu le 2026-11-22 | 2026-11-22 | élevée |
| [97] | web-push, README — 3. Notifications push | [web-push-libs (GitHub)](https://github.com/web-push-libs/web-push) | lu le 2026-11-22 | 2026-11-22 | élevée |
| [98] | @pushforge/builder 2.0.4, README — 3. Notifications push | [PushForge (via jsDelivr)](https://cdn.jsdelivr.net/npm/@pushforge/builder@2.0.4/README.md) | s.d. | 2026-11-22 | faible |
| [99] | web-push 4.0.0 — Résumé pour la décision ; 3. Notifications push ; 5. Mise en œuvre et écosystème | [ReversingLabs (secure.software)](https://secure.software/npm/packages/web-push/4.0.0) | vers le 2026-11-06 | 2026-11-22 | élevée |
| [100] | Serverless Background Jobs and Message Queues in 2026 — Résumé pour la décision ; 3. Notifications push ; Ce que montre la combinaison | [Upstash](https://upstash.com/blog/serverless-background-jobs-and-message-queues-every-major-option-in-2026) | 2026-07-10 | 2026-11-22 | moyenne |
| [101] | Bug 1902265 (Firefox for Android, display: fullscreen) — 1. Installation sur l'écran d'accueil | [Mozilla Bugzilla](https://bugzilla.mozilla.org/show_bug.cgi?id=1902265) | s.d. (ouvert) | 2026-11-22 | moyenne |
| [102] | Vercel Queues, concepts — 3. Notifications push ; Ce que montre la combinaison | [Vercel](https://vercel.com/docs/queues/concepts) | maj. 2026-09-10 | 2026-11-22 | élevée |
| [103] | Turn a website into an app in Safari (guide iOS 27) —  ; 1. Installation sur l'écran d'accueil | [Apple Support](https://support.apple.com/en-us/guide/iphone/iphea86e5236/27/ios/27) | s.d. | 2026-11-22 | élevée |

## Carte de péremption

Calculée par `recon_kit.py staleness` (sortie complète : `digests/staleness-output.json`) sur 108 affirmations. Les questions ouvertes et l'estimation n'y figurent pas. Chaque fenêtre vient des seuils de fraîcheur du pack technique.

La date de référence d'une affirmation est la plus récente de ses sources datées, vérification comprise. Une page évolutive non datée, même lue le 22 novembre 2026, ne compte pas. « Déjà dépassée » signifie donc que la preuve datée la plus récente est plus ancienne que la fenêtre. La plupart de ces affirmations s'appuient sur des RFC ou des billets WebKit de 2023 à 2025.

| Classe | Fenêtre | Affirmations | Déjà dépassées |
|---|---|---|---|
| prise en charge des plateformes | 1 mois | 37 | 17 |
| versions et compatibilité | 1 mois | 15 | 5 |
| état des bibliothèques et services | 6 mois | 9 | 3 |
| limites chiffrées | 6 mois | 2 | 1 |
| réglementaire | 12 mois | 4 | 1 |
| autres | 12 mois | 6 | 1 |
| schémas de conception | 24 mois | 22 | 2 |
| sécurité | 24 mois | 13 | 2 |

**Affirmations porteuses**

| À revérifier le | Affirmation | Classe | Preuve datée la plus récente | Déjà dépassée |
|---|---|---|---|---|
| 2023-04-01 | pas de boutons d'action sur iOS (C2-6) | prise en charge des plateformes | 2023-03-01 | oui |
| 2025-02-01 | push iOS dans l'app installée (C2-1) | prise en charge des plateformes | 2025-01-01 | oui |
| 2025-02-01 | pas de push silencieux sur iOS (C2-7) | prise en charge des plateformes | 2025-01-01 | oui |
| 2025-11-10 | iOS 26 et 27 : app web par défaut (A2-1) | prise en charge des plateformes | 2025-10-10 | oui |
| 2026-11-06 | critères d'installation de Chrome (A1-1) | prise en charge des plateformes | 2026-10-06 | oui |
| 2026-11-06 | pas de service worker pour installer (A1-3) | prise en charge des plateformes | 2026-10-06 | oui |
| 2026-11-06 | Firefox Android : raccourci, ouverture contestée (A1-6) | prise en charge des plateformes | 2026-10-06 | oui |
| 2026-11-06 | Chrome Android : WebAPK, menu sans `fetch` depuis 108 (T3-1) | versions et compatibilité | 2026-10-06 | oui |
| 2026-11-13 | cookies copiés une fois sur iOS (D2-1) | prise en charge des plateformes | 2026-10-13 | oui |
| 2026-11-26 | `beforeinstallprompt` propre à Chromium (A3-1) | prise en charge des plateformes | 2026-10-26 | non |
| 2026-11-26 | pas d'invite sur iPhone ni Firefox (A3-4) | prise en charge des plateformes | 2026-10-26 | non |
| 2026-12-13 | bogue WebKit 268797 (C2-9) | prise en charge des plateformes | 2026-11-13 | non |
| 2026-12-18 | Vercel Cron sans relance (C5-3) | prise en charge des plateformes | 2026-11-18 | non |
| 2027-01-10 | Vercel Queues en bêta, sans file d'échecs (C1-6) | état des bibliothèques et services | 2026-07-10 | non |
| 2027-05-06 | `web-push` exige le runtime Node (C1-3) | état des bibliothèques et services | 2026-11-06 | non |
| 2027-05-22 | Serwist 9.5.15 et Turbopack (B2-2) | état des bibliothèques et services | 2026-11-22 | non |
| 2027-05-22 | `web-push` 4.0.0 en modules ES (C1-2) | état des bibliothèques et services | 2026-11-22 | non |
| 2027-08-01 | reconnexion au 8ᵉ jour (D3-1) | sécurité | 2025-08-01 | non |
| 2027-12-01 | cookie Lax envoyé au clic (D4-1) | sécurité | 2025-12-01 | non |
| 2028-06-15 | outbox transactionnelle (C5-1) | schémas de conception | 2026-06-15 | non |
| 2028-07-22 | permission au clic (C3-1) | schémas de conception | 2026-07-22 | non |
| 2028-11-13 | service worker minimal (B2-1) | schémas de conception | 2026-11-13 | non |
| 2028-11-16 | table d'abonnements par `endpoint` (C4-1) | schémas de conception | 2026-11-16 | non |
| 2028-11-22 | VAPID et chiffrement (C1-1) | sécurité | 2026-11-22 | non |

**Échéances.**
- 32 affirmations ont déjà dépassé leur date. La plus ancienne date de revérification est le 2017-07-01.
- La prochaine échéance est le 2026-11-23. Viennent ensuite le bogue WebKit 268797 (2026-12-13) et Vercel Cron (2026-12-18).
- Les versions de navigateurs vieillissent en un mois : le mode Refresh les reprend en premier.
