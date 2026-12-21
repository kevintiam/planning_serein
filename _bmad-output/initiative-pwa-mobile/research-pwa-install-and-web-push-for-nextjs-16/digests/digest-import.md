# Digest de l’import : rapport PWA et Web Push (novembre 2026)

Fichier lu : `imports/rapport-pwa-push-novembre-2026.md`, produit par ChatGPT Deep Research, état des preuves au 22 nov. 2026. Le rapport sert d’intermédiaire ; les éditeurs cités sont les sources.
Contenu : **82 sources** (`sources.json`), **115 affirmations** (`claims.json`), dont **25 porteuses**.

**Règles d’extraction.** Le rapport cite par paragraphe. Une affirmation garde ce paquet de renvois. Je ne l’ai réduit que lorsque la phrase nomme l’éditeur ou le sujet et que l’intitulé de la source (section 6) y correspond. Les ids `T3-n` et `T4-n` viennent des cases de tableaux qui ajoutent une information absente des constats. Pour le contrôle « un seul éditeur », les sources sont regroupées ainsi :
- **Apple** : WebKit, Apple Support, Apple Developer et WebKit Bugzilla ;
- **Google** : web.dev, Chrome for Developers, Chrome Releases, DevTools, Android Developers et chromestatus ;
- **Vercel** : la documentation Next.js et la documentation, le changelog et la base de connaissances Vercel ;
- **npm et GitHub d’un même projet** : un seul éditeur ;
- **fiche Google Play de Samsung** : comptée comme Samsung.

MDN et Mozilla Support restent deux éditeurs distincts. Si on les fusionne, A1-6 (porteuse) et T3-6 deviennent aussi des affirmations à un seul éditeur.

## Couverture

| Question | État | Commentaire |
|---|---|---|
| A1 | répondue | Samsung et Firefox Android en confiance moyenne |
| A2 | répondue | |
| A3 | partielle | Edge Android non tranché (faible) ; Samsung à tester ; navigator.install sur Android non trouvé |
| A4 | répondue | rendu de la barre d’état iOS à vérifier sur appareil |
| B1 | répondue | |
| B2 | répondue | compatibilité effective de Serwist avec 16.4.5 non essayée |
| B3 | répondue | |
| C1 | répondue | plafonds Vercel non tranchés |
| C2 | répondue | fréquence du bogue 268797 inconnue |
| C3 | répondue | |
| C4 | répondue | pas de durée universelle d’abonnement |
| C5 | répondue | choix entre Queues bêta et outbox traité par Cron laissé ouvert |
| C6 | partielle | principes seulement ; application aux rôles de l’équipe non documentée |
| D1 | répondue | |
| D2 | partielle | Safari et Chrome WebAPK seulement ; Samsung et Firefox en confiance faible |
| D3 | répondue | |
| D4 | répondue | trajet iOS dépendant du bogue 268797 |
| E1 | répondue | |
| E2 | non répondue | aucun bilan de la même pile ; seulement deux panoramas génériques d’acceptation (E2-3, E2-4) |
| E3 | répondue | |

## Affirmations porteuses (25)

- **Installation**
  - A1-1 : critères Chrome
  - A1-3 : plus de service worker requis
  - A1-6 : Firefox Android installe un raccourci, pas une app autonome
  - T3-1 : WebAPK Chrome Android, installation par menu « depuis 108 »
  - A2-1 : parcours Safari iOS 26/27
- **Invite d’installation**
  - A3-1 : beforeinstallprompt sous Chromium
  - A3-4 : pas d’invite sous Firefox Android et Safari iOS, aide manuelle
- **Worker et envoi**
  - B2-1 : worker manuel
  - B2-2 : Serwist 9.5.15 compatible Turbopack
  - C1-1 : VAPID et clés côté serveur
  - C1-2 : web-push 4.0.0 en ESM
  - C1-3 : runtime Node, alternative @block65
  - C1-6 : Vercel Queues en bêta
- **Push iOS**
  - C2-1 : Web Push iOS depuis 16.4
  - C2-6 : pas d’actions de notification sur iOS
  - C2-7 : notification visible obligatoire
  - C2-9 : bogue WebKit 268797
- **Permission, données et envois**
  - C3-1 : permission demandée après un clic
  - C4-1 : table des abonnements
  - C5-1 : outbox dans la même transaction
  - C5-3 : Vercel Cron sans reprise automatique
- **Session et cookies**
  - D2-1 : copie unique des cookies sur iOS
  - D3-1 : reconnexion au huitième jour
  - D4-1 : cookie SameSite=Lax envoyé au clic
- **Estimation**
  - S1-9 : 8 à 15 jours, sans source

## Classes à deux sources reposant sur un seul éditeur

**Porteuses (10)**

| Id | Éditeur |
|---|---|
| A2-1 | Apple |
| B2-2 | Serwist |
| C1-2 | web-push-libs (npm et ticket #772) |
| C1-6 | Vercel |
| C2-1 | Apple |
| C2-6 | MDN BCD |
| C2-7 | Apple |
| C2-9 | WebKit Bugzilla |
| C5-3 | Vercel |
| D2-1 | Apple, une seule page de décembre 2023 |

**Non porteuses (21)**

| Éditeur | Ids |
|---|---|
| MDN | A1-7, A3-7, T3-7, T3-10 |
| Google | A1-9, C3-2, D2-2, E1-3 |
| Microsoft | A1-10 |
| Mozilla | A1-11 |
| Samsung | A1-12 |
| Apple | A2-5, C2-2, C2-11, C2-13, D2-3 |
| Serwist | B2-4, E3-2 |
| next-pwa | B2-5 |
| Vercel | C1-4 |
| web-push-libs | E3-1 |

## Contradictions internes au rapport

1. **Version de Samsung Browser** (A1-12, T3-4, T3-5, avertissement de la section 3) : 30.0.5.27 dans le Galaxy Store [8] contre 31.0.0.81 dans Google Play [9]. Le rapport signale cet écart.
   - Écart non signalé : le texte d’A1 attribue 31.0.0.81 aussi à la documentation Samsung [81], alors que l’entrée [81] indique « depuis 31.0.0.79 ».
2. **Durée des fonctions Vercel** (C1-4, OPEN-4) : [41] (juin 2026, « jusqu’à 30 minutes ») contre [42] (800 s). Signalée.
3. **Badge d’app sur Android** (T3-2) : MDN BCD [54] contre Chrome [53]. Signalée.
4. **Edge Android** : A3-1 range Edge Android parmi les navigateurs qui émettent beforeinstallprompt, alors qu’A3-3 déclare ce point non tranché (confiance faible), dans le même paragraphe.
5. **Versions de Serwist** (E3-2) : npm 9.5.15 contre GitHub 9.5.12. Signalée, attribuée à l’indexation.
6. **Pause de web-push** (E3-1) : la dernière version citée est la 3.6.7 de janvier 2024, mais le rapport évoque une plainte « aucune release depuis trois ans » antérieure à la 4.0.0 de novembre 2026. Entre janvier 2024 et novembre 2026, l’écart reste inférieur à trois ans. Non signalée.
7. **Méthode contre pratique** :
   - La section 6 affirme que [3] sert « uniquement pour la contradiction historique » et qu’aucune ancienne source ne fonde seule une compatibilité de novembre 2026.
   - Pourtant [3] figure dans T3-1 (porteuse, « depuis 108 »), dans E1-1 et dans E1-3.
   - D2-1 (porteuse) ne repose que sur [23], une page de décembre 2023.
8. **Contradictions historiques traitées par le rapport** : A1-3 et A1-8 face à [3] ; A3-7 face à un cours web.dev de 2022 ; A2-4 face aux articles de 2024.

## Points fragiles à vérifier en priorité

1. **Samsung (A1-12)** : trois numéros pour un même navigateur (30.0.5.27, 31.0.0.81, 31.0.0.79) et des fiches de magasins régionales. C’est la base des lignes Samsung du tableau 3.
2. **D2-1 (porteuse)** : le comportement iOS 27 (copie unique des cookies, stockages séparés) ne repose que sur une page WebKit de décembre 2023. La section 6 dit que [59], une page non datée, la recoupe.
3. **T3-1 (porteuse)** : les mentions « depuis 108 » et « WebAPK si GMS » n’apparaissent que dans le tableau. Leur paquet de renvois inclut [3], déclarée historique.
4. **C1-2 et E3-1 (web-push 4.0.0)** :
   - la date (6 nov. 2026, 16 jours avant le rapport) et la migration ESM ne reposent que sur les pages des mainteneurs (npm et ticket #772) ;
   - le README npm montre encore un require ancien, et la plainte des « trois ans » ne colle pas avec la date de la 3.6.7.
5. **Sources Vercel (C5-3, C1-6, C1-4, C5-1)** : toutes viennent de Vercel seul.
   - La sémantique de Cron s’appuie sur un guide Express [44] et sur une page générique sur l’idempotence [45].
   - Le statut bêta de Queues s’appuie sur une page dont la dernière date affichée est le 27 février 2026.
6. **Versions et dates très récentes, chacune à un seul éditeur** :
   - Safari 27.2 sorti le 26 oct. et iOS 27.2.1 le 9 nov. [14,15] ;
   - Chrome 158 stable le 17 nov. et Chrome 159 en diffusion anticipée dès le 18 nov., soit un jour d’écart [10,11] ;
   - brouillon W3C du 16 nov. [55] ;
   - l’URL de [14] dit « webkit-features-for-safari-27-2 », alors que les autres billets WebKit suivent le format « features-in ».
7. **C2-9 (porteuse)** : un seul commentaire de bugtracker, déposé 4 jours après la sortie d’iOS 27.2.1, fonde le risque sur le clic profond.
8. **Contexte non sourcé** : l’en-tête du rapport suppose Next.js 16.4.5, Prisma 7 et Neon, alors que la demande dit seulement « Next.js 16 » et « Prisma/PostgreSQL ». OPEN-6 et B2-2 citent « 16.4.5 ».
9. **C3-2 et A3-5** : Chrome Android 155+ ([50], un seul éditeur) et navigator.install en version 158 sur ordinateur reposent sur des notes très récentes.

## Renvois

**Renvois orphelins.** Aucun : tous les [n] des sections 1 à 5 sont compris entre 1 et 82.

**Sources jamais citées.** Aucune : les 82 sources sont citées.
- Certaines ne le sont qu’à travers une plage de renvois : 20, 21, 22, 36, 56, 57, 60, 63, 65.

**Éléments mentionnés sans entrée dans la liste des sources :**
- le cours web.dev de 2022 (A3-7) ;
- les articles de 2024 sur la bêta européenne (A2-4) ;
- un « autre ancien bogue » d’ouverture à la racine, sans numéro (C2-10) ;
- la plainte « trois ans » (E3-1).

**Renvois dont l’intitulé ne correspond pas clairement à l’affirmation** (à contrôler, sans conclusion de ma part) :
- [6], la page sur le push dans Firefox, est citée pour le push de Samsung (T3-5) ;
- [9], la fiche Play de Samsung Browser, est citée pour la permission Android 13 (C3-4) ;
- [71], la page MDN Push API, est citée pour le piège de proxy.js (C5-4) ;
- [3] est citée pour les tests node:test (E1-1) ;
- la sémantique du code 201 (C2-8) est citée sans la RFC 8030 [34] ;
- [64] (DevTools) est citée pour les boutons persistants sur Android (T3-3).

**Affirmations sans renvoi :**
- C6-3 (le RGPD et le Canada) ;
- S1-9 (l’estimation, ce qui était attendu).
