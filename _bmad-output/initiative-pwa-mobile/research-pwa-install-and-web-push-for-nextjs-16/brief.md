---
type: technical
mode: draft
topic: PWA installable et notifications push pour Next.js 16
decision: Comment rendre l'application installable sur iPhone et Android et lui faire envoyer des notifications push, dans sa pile actuelle, sans mode hors ligne
tool: ChatGPT Deep Research
created: 2026-11-22
status: awaiting-report
prior: research-app-shell-and-client-data-flow (recherche sur le code, commit d8094b8)
---

# Prompt de recherche

À copier tel quel dans ChatGPT Deep Research, de « Tu es chargé » jusqu'à la fin. Rapportez ensuite le rapport ici en disant « traite ce rapport ».

---

Tu es chargé d'une recherche technique approfondie. Toutes les précisions sont ci-dessous : ne pose pas de question de clarification et lance la recherche directement. Rédige le rapport en français ; les sources peuvent être dans n'importe quelle langue.

## La décision à éclairer

Une application web de planification d'équipe existe déjà et fonctionne dans le navigateur. Je dois décider comment en faire une PWA :

1. installable sur l'écran d'accueil des téléphones (iPhone et Android) et ouverte en plein écran ;
2. capable d'envoyer des notifications push, par exemple « le planning du mois est publié » ou un rappel pour déclarer ses disponibilités.

Le mode hors ligne n'est pas demandé : l'application reste utilisable en ligne seulement. Ne traite pas le cache hors ligne, la synchronisation en arrière-plan ni la publication sur les stores (TWA, Capacitor), sauf en une ligne si cela change la réponse à une question ci-dessous.

J'ai besoin de savoir ce qui est vrai aujourd'hui (novembre 2026), preuves à l'appui, pour choisir une approche et estimer le travail. Je ne demande pas un tutoriel.

## La pile technique actuelle (fixe : ne propose pas d'en changer)

- Next.js 16.4.5, App Router, en JavaScript/JSX (pas de TypeScript), React 19.3. Un fichier `src/proxy.js` (convention `proxy` de Next.js 16) refuse les requêtes vers `/api/*` dont l'en-tête Origin n'est pas celui du site.
- Prisma 7 avec une base PostgreSQL hébergée chez Neon.
- Hébergement visé : Vercel.
- Authentification par cookie de session httpOnly, SameSite=Lax, d'une durée fixe de 7 jours, sans renouvellement.
- En production, `next.config.mjs` pose cette Content-Security-Policy : `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`, ainsi que HSTS. Il n'y a ni `worker-src` ni `manifest-src`.
- Aujourd'hui, il n'y a aucun manifeste, aucune icône, aucun service worker, aucun dossier `public/` et aucun viewport déclaré explicitement. Les polices sont auto-hébergées avec `next/font`.
- Deux rôles : un administrateur construit et publie le planning mensuel ; les participants déclarent leurs disponibilités.
- Tests : `node:test` côté serveur, aucun test dans un navigateur.

## Questions de recherche

### A. Installation sur l'écran d'accueil

- **A1.** Quels sont aujourd'hui les critères d'installabilité de Chrome et Edge (Android et ordinateur), de Samsung Internet et de Firefox Android ? Un service worker est-il encore exigé ? Quels champs du manifeste et quelles tailles d'icônes (y compris `maskable`) sont exigés ou recommandés ?
- **A2.** Safari sur iOS et iPadOS, versions actuelles : comment se passe l'ajout à l'écran d'accueil ? Que lit Safari dans le manifeste ? Faut-il encore `apple-touch-icon`, des écrans de démarrage et les balises `apple-mobile-web-app-*` ? Quelle est la situation des web apps d'écran d'accueil dans l'Union européenne (DMA) ?
- **A3.** Invite d'installation : où en est `beforeinstallprompt` selon les navigateurs, et comment les applications guident-elles les utilisateurs d'iPhone, qui n'ont pas d'invite ?
- **A4.** Plein écran (`display: standalone`) : quels réglages faut-il pour le viewport (`viewport-fit=cover`), les zones sûres (`env(safe-area-inset-*)`), `theme-color` et la barre d'état d'iOS ?

### B. Intégration dans Next.js 16 (App Router)

- **B1.** Quelle est la méthode officielle de Next.js 16 : fichier `app/manifest.js`, export `viewport`, conventions de fichiers `icon` et `apple-icon`, guide officiel « Progressive Web Apps » de Next.js ? Que recommande ce guide pour le service worker et le push ?
- **B2.** Service worker : fichier écrit à la main dans `public/`, ou bibliothèque (Serwist, next-pwa, autres) ? Pour chacune, donne sa compatibilité avec Next.js 16 et Turbopack (le bundler par défaut) et son état de maintenance. Quand le service worker ne sert qu'au push et au clic sur une notification, quelle approche domine ?
- **B3.** Servir le service worker depuis Vercel : en-têtes de cache de `sw.js`, portée (`scope`), mise à jour du service worker (`skipWaiting`, `clients.claim`) et pièges connus.

### C. Notifications push

- **C1.** Protocole Web Push et clés VAPID côté Node :
  - la bibliothèque `web-push` : maintenance et alternatives ;
  - sa compatibilité avec les fonctions Vercel (runtime Node ou Edge) ;
  - l'envoi à de nombreux abonnés : durée maximale des fonctions, envoi par lots, nouvelles tentatives ;
  - le traitement des réponses 404 et 410 pour supprimer les abonnements expirés.
- **C2.** Push sur iPhone et iPad :
  - les conditions : application installée, permission demandée après un geste de l'utilisateur, version minimale ;
  - les limites : taille du contenu, actions de notification, badge avec l'API Badging, absence de push silencieux ;
  - la fiabilité constatée et les problèmes ouverts en 2025 et 2026.

  Qu'est-ce que le « Declarative Web Push » de Safari, et faut-il l'utiliser ?
- **C3.** Permission des notifications sur Android et Chrome : quelles règles encadrent l'affichage de la demande (geste requis, interface « silencieuse ») ? Comment fonctionne la permission de notifications d'Android 13 et plus pour une PWA installée ?
- **C4.** Stockage des abonnements :
  - le modèle de données courant en PostgreSQL : endpoint, clés `p256dh` et `auth`, utilisateur, appareil ;
  - plusieurs appareils par utilisateur ;
  - le désabonnement à la déconnexion ;
  - l'expiration et le renouvellement d'un abonnement (`pushsubscriptionchange`).
- **C5.** Déclenchement côté serveur : faut-il envoyer pendant la requête de publication, après la réponse (`after()` de Next.js, `waitUntil`), ou par une file d'attente ou une tâche planifiée Vercel pour les rappels ? Que fait-on en pratique, et pourquoi ?
- **C6.** Consentement : qu'imposent le RGPD et les recommandations de la CNIL pour les notifications push d'une application professionnelle ?

### D. Sécurité et session

- **D1.** CSP : quelles directives faut-il ajouter ou vérifier (`worker-src`, `manifest-src`, autres) pour le manifeste, le service worker et le push avec la politique ci-dessus ? La politique appliquée au service worker vient-elle des en-têtes de sa propre réponse ? Le push oblige-t-il à ouvrir `connect-src` ?
- **D2.** Cookies dans une application installée :
  - Sur iOS, l'application d'écran d'accueil partage-t-elle les cookies et le stockage de Safari ? Faut-il se reconnecter après l'installation ?
  - Les limites de durée de stockage d'ITP s'appliquent-elles à un cookie httpOnly posé par le serveur dans une web app installée ?
  - Comment cela se passe-t-il sur Android ?
- **D3.** Face à une session fixe de 7 jours, quels schémas de session les PWA installées utilisent-elles (expiration glissante, renouvellement), et avec quels compromis de sécurité ?
- **D4.** Au clic sur une notification (`notificationclick`, `clients.openWindow`), le cookie SameSite=Lax est-il envoyé, et l'utilisateur arrive-t-il connecté, sur iOS comme sur Android ?

### E. Réalité de mise en œuvre

- **E1.** Tests : comment tester l'installabilité et le push (Playwright et les service workers, permission des notifications, simulation de push, outils de Chrome DevTools) ? Que reste-t-il de l'audit PWA de Lighthouse ? Qu'est-ce qui exige un vrai iPhone ?
- **E2.** Retours d'équipes après 6 à 12 mois : quels pièges ont-elles rencontrés (abonnements qui expirent sans bruit, push iOS non reçus, faible taux d'installation, refus de permission) ? Donne des chiffres quand ils existent.
- **E3.** Santé de l'écosystème : quelle est la cadence de publication de `web-push` et de Serwist sur les 12 derniers mois, qui les soutient, et quel est le risque d'abandon ?

## Règles de preuve (non négociables)

- **Sources.** Chaque affirmation porte sa source : URL, éditeur et date de publication. Sans source, écris « non trouvé » au lieu de supposer.
- **Fraîcheur.**
  - Versions et compatibilité : vérifie l'état de novembre 2026 dans la documentation ou le changelog actuels. Une source de plus d'un mois sur ce point doit être recoupée.
  - Signaux d'écosystème : 6 mois au plus.
  - Panorama : 12 mois au plus.
  - Schémas d'architecture : 2 ans au plus.
- **Deux sources indépendantes au minimum** pour :
  - toute affirmation de version ou de compatibilité d'un navigateur ;
  - toute limite chiffrée (taille, durée, quota) ;
  - toute affirmation qu'une bibliothèque ou une approche est abandonnée ou a échoué.

  Un seul retour d'expérience est une anecdote : dis-le.
- **Problèmes corrigés.** Avant de citer un problème, vérifie qu'il n'a pas été corrigé depuis. Une plainte ancienne contre une version actuelle est une affirmation fausse.
- **Sources primaires d'abord.**
  - Documentation officielle : nextjs.org, vercel.com/docs, developer.mozilla.org, web.dev, developer.chrome.com, webkit.org, developer.apple.com, spécifications du W3C et de l'IETF.
  - Suivi des bugs : GitHub de Next.js et des bibliothèques, WebKit Bugzilla, Chromium Issue Tracker.
  - Les billets de blog et les fils de discussion servent aux retours d'expérience : préfère les bilans après coup aux annonces.
- **Éléments contraires et lacunes.** Rapporte les éléments contraires quand tu en trouves, et admets les lacunes au lieu de les combler.
- **Code.** Les extraits de code sont bienvenus s'ils sont courts et tirés d'une source citée.

## Format du rapport attendu

1. **Résumé pour la décision** : 10 lignes au plus.
2. **Constats par question**, dans l'ordre de A1 à E3. Chaque constat donne :
   - l'affirmation ;
   - ses sources, en renvois [n] ;
   - le niveau de confiance (élevé, moyen ou faible) ;
   - les éléments contraires éventuels.
3. **Tableau de prise en charge par plateforme.**
   - Lignes : Chrome Android, Samsung Internet, Firefox Android, Safari iOS, Safari iPadOS, Chrome et Edge sur ordinateur, Safari macOS.
   - Colonnes : installation, invite d'installation, push, badge, actions de notification.
   - Chaque case donne la version et le renvoi [n].
4. **Tableau comparatif des options** :
   - service worker écrit à la main ou bibliothèque ;
   - `web-push` ou une alternative ;
   - manière de déclencher les envois.
5. **Questions restées sans réponse** ou mal documentées.
6. **Liste des sources numérotées** : [n], titre, éditeur, URL, date de publication, date de consultation.
