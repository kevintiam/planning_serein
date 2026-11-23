# Digest — locator — zone tests/ @ d8094b8

Toutes les recherches sont passées par git au commit (git ls-tree, git grep -n -p, git log, git show --stat). Pas de lecture de l'arbre de travail ni de git status.

Contenu de la zone (git ls-tree -r d8094b8 -- tests/) : 4 fichiers.
- tests/alias.mjs (725 o)
- tests/calendar.test.mjs (3379 o)
- tests/integration.test.mjs (12080 o)
- tests/rate-limit.test.mjs (3049 o)

## Q1. Document HTML, fichiers statiques, configuration de build et d'exécution
La zone ne contient que des renvois indirects vers la configuration :
- tests/alias.mjs:5 (commentaire d'en-tête) @ d8094b8 : commande de lancement des tests, « node --import ./tests/alias.mjs --test ».
- tests/alias.mjs:3 (commentaire d'en-tête) @ d8094b8 : l'alias « @/... » vers « src/... » est déclaré dans jsconfig.json.
- tests/alias.mjs:7 et 11 (registerHooks) @ d8094b8 : utilise l'API `registerHooks` de `node:module`, ce qui demande une version de Node récente. La version exacte n'est indiquée nulle part dans la zone.
- tests/integration.test.mjs:3 (commentaire d'en-tête) et tests/rate-limit.test.mjs:4 (commentaire d'en-tête) @ d8094b8 : « Lancer avec : npm test ». integration.test.mjs:3 ajoute que les tests ne touchent jamais à Neon.
- tests/integration.test.mjs:61 (test « Inscription, connexion, rôles, déclarations, tâches et publication ») @ d8094b8 : renvoie au script « npm run admin:create ».
- Variables d'environnement fixées par les tests :
  - tests/integration.test.mjs:45-46 (même test) @ d8094b8 : DATABASE_URL et DATABASE_POOL_MAX='1'.
  - tests/rate-limit.test.mjs:20-22 (test « Limite de tentatives : atomique même avec des requêtes simultanées ») @ d8094b8 : DATABASE_URL et DATABASE_POOL_MAX='5'.
  - tests/integration.test.mjs:48 @ d8094b8 : le commentaire précise que lib/prisma.js lit DATABASE_URL au chargement du module.
- Migration utilisée : tests/integration.test.mjs:43 et tests/rate-limit.test.mjs:18 @ d8094b8 lisent prisma/migrations/20261108000000_init/migration.sql.

## Q2. Mise en page selon la largeur d'écran
Rien dans la zone (voir les recherches sans résultat).

## Q3. Données côté navigateur, hooks, 401
Aucun hook ni code navigateur n'est exercé. Côté serveur seulement :
- tests/integration.test.mjs:19-33 (call) @ d8094b8 : le helper qui « appelle une route comme le ferait le navigateur ».
  - Il construit un NextRequest sur http://localhost, avec content-type application/json et le cookie planning_session.
  - Il renvoie { status, data: response.json(), token }, le token étant lu dans response.cookies.
- Réponses 401 vérifiées (même test) @ d8094b8 :
  - tests/integration.test.mjs:91-92 : /auth/me sans jeton ou avec un mauvais jeton.
  - tests/integration.test.mjs:95-96 : login avec un mauvais mot de passe ou un compte inconnu.
  - tests/integration.test.mjs:125 : jeton réutilisé après logout.
- Rechargement après modification, côté données : tests/integration.test.mjs:185 (monthOf) et :204/209/213/221 @ d8094b8. Ils relisent /api/planning?month=2099-11 et vérifient data.published après chaque changement.

## Q4. Cycle de vie de la session
- tests/integration.test.mjs:24 et :33 (call) @ d8094b8 : nom du cookie, `planning_session`. Les tests lisent seulement sa valeur, jamais ses options.
- tests/integration.test.mjs:50-53 (même test) @ d8094b8 : import direct des routes auth/register, auth/login, auth/logout et auth/me.
- tests/integration.test.mjs:97-110 @ d8094b8 : ménage à la connexion. Une session expirée (prisma.session.create avec expires_at passé) et un compteur échu disparaissent au login. Les sessions valides restent (:110).
- tests/integration.test.mjs:122-125 @ d8094b8 : après logout, le jeton ne fonctionne plus (401).
- tests/integration.test.mjs:83-85 @ d8094b8 : une inscription crée toujours un participant, même avec role: 'admin' dans le corps (201).
- Contrôle de rôle sur les routes API (403) @ d8094b8 :
  - tests/integration.test.mjs:133 : /api/available interdit à un participant.
  - tests/integration.test.mjs:137 : déclaration interdite à l'admin.
- Limite par IP au login :
  - tests/integration.test.mjs:112-120 @ d8094b8 : clé sha256('login-ip:…') à 100 essais, réponse 429 avec x-forwarded-for, 200 sans.
  - tests/rate-limit.test.mjs:53-59 (test « Adresse IP du client : x-real-ip, sinon la dernière valeur de x-forwarded-for ») @ d8094b8 : clientIp de lib/auth.js. Le commentaire de :58 précise que seule la dernière valeur, ajoutée par le proxy, compte.
- Rien dans la zone ne concerne src/proxy.js, le contrôle d'origine ni les redirections de pages.

## Q5. En-têtes et mise en cache
Rien dans la zone.

## Q6. Comment le code est testé
- Lanceur : node:test avec node:assert/strict dans les trois fichiers de test (calendar:2-3, integration:5-6, rate-limit:6-7 @ d8094b8).
- Chargeur : tests/alias.mjs:11-15 (registerHooks, resolve) @ d8094b8.
  - Il réécrit « @/ » vers src/.
  - Il ajoute « .js » à next/<nom>, par exemple next/server vers next/server.js.
- Tests unitaires purs : tests/calendar.test.mjs:1 (commentaire « Tests purs ») @ d8094b8, 5 tests.
  - :9 oldestOpenMonth (fuseaux UTC−12)
  - :18 monthDays, shiftMonth et toggleWeekday
  - :27 isValidDate, isValidMonth, isValidTime, isValidEmail et isValidUuid
  - :41 dailyAvailability
  - :55 hashPassword et verifyPassword (bcrypt, pré-hachage SHA-256 au-delà de 72 octets, :61)
  - Modules ciblés : src/domain/calendar.js, src/lib/validation.js, src/lib/crypto.js et src/lib/planning.js (lignes 4-7).
- Intégration : tests/integration.test.mjs:37 (test « Inscription, connexion, rôles, déclarations, tâches et publication ») @ d8094b8, un seul gros test.
  - Il tourne sur PGlite avec PGLiteSocketServer (:39) et la vraie migration SQL.
  - Il appelle les vrais handlers de routes (:50-59) : register, login, logout, me, planning, declarations, available, tasks, publish et invitation.
  - Sections : Authentification (:76), Disponibilités et déclarations (:127), Tâches (:165), Publication (:184), Invitation (:230).
  - Fermeture dans le finally (:235-238).
- Intégration ciblée : tests/rate-limit.test.mjs:13 (test « Limite de tentatives… ») @ d8094b8.
  - 30 appels simultanés à isRateLimited pour une limite de 10 (:31).
  - Fenêtre de 15 minutes (:35).
  - Un compteur par clé (:43).
- Test HTTP de fumée, contrôle de structure, couverture navigateur (hooks, composants, CSS) : aucun fichier de la zone n'en contient.

## Q7. Pourquoi l'interface a sa forme actuelle (historique)
Seul l'historique de la zone a été suivi. git log d8094b8 -- tests/ donne 5 commits : c593c4b, eb54a77, 6c6145f, 4533b31 et d8094b8.
- 0eae297 « redesing » et fdddbb0 « reforme du projet » sont des ancêtres de d8094b8, mais ils ne touchent pas tests/.
- eb54a77 « redesign du frontend » (2026-11-09) :
  - calendar.test.mjs : ajout du test sur dailyAvailability et d'un test bcrypt avec les anciens hachages scrypt (needsRehash).
  - integration.test.mjs : +38 lignes.
  - Les imports visent encore src/server/crypto.js.
  - Rien sur l'interface.
- 6c6145f « reforme du projet » (2026-11-10) :
  - Ajout de tests/alias.mjs.
  - Les tests importaient des services (src/server/planning-service.js, auth-service.js, database.js, rate-limit.js) ; ils appellent désormais les handlers de routes Next (NextRequest, src/app/api/**/route.js) et des modules src/lib/*.
  - Les tests de needsRehash et scrypt sont retirés.
  - Côté backend, cela renseigne sur le passage de src/server/ à src/app/api et src/lib, mais pas sur Workspace, la barre latérale ou les onglets.
- c593c4b (création des tests), 4533b31 (activités) et d8094b8 (ajout de rate-limit.test.mjs) : rien sur l'interface.

## Recherches sans résultat (git grep sur d8094b8 -- tests/)
- « origin|Origin » : aucun en-tête Origin envoyé, src/proxy.js jamais importé. « proxy » n'apparaît que dans le commentaire rate-limit.test.mjs:58.
- « Max-Age|HttpOnly|SameSite|Secure » : aucune option de cookie vérifiée.
- « next.config|content-security|csp|cache|no-store|dynamic|revalidate » (insensible à la casse) : rien, sauf le commentaire « proxy » déjà cité.
- « Cache-Control|redirect » : rien.
- « react|jsdom|happy-dom|\.css|Workspace|components/|hooks/|use[A-Z]…|fetch\(|window|document|render|AbortController|signal » : rien.
- « @media|breakpoint|viewport|min-width|max-width|lang=|<html|font|metadata|public/|layout|page\.js|redirect\(|getSession|requireUser » : rien.
- « smoke|fumée|structure|spawn|child_process|next build|next start|engines » : rien.
- « process.env » : seulement DATABASE_URL et DATABASE_POOL_MAX ; aucune autre variable.
