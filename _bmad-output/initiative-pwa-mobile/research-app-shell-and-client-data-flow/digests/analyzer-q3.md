# Digest — analyzer — Q3 échanges réseau côté navigateur @ d8094b8

Tout a été lu par `git show d8094b8:<path> | cat -n` et `git grep -n … d8094b8 -- src`. Rien n'a été exécuté. 14 fichiers ouverts sur 15 : usePlanning, useTaskForm, useDeclaration, useWorkspace, useAuthForm, Feedback, Workspace, TaskDialog, AvailabilityCalendar, error.jsx, proxy.js, lib/auth.js, api/planning/route.js et package.json. Les autres fichiers n'ont été vus que par grep.

## 1. Les appels réseau
Il y a 7 appels `fetch(` dans `src`, tous dans les hooks : `git grep -n "fetch(" d8094b8 -- src`.
- **usePlanning, `reload`** : `GET /api/planning?month=…` avec `{ signal, cache: 'no-store' }`. Si la réponse est correcte, il fait `setData(result)`. Voir `src/hooks/usePlanning.js:19-35 (usePlanning/reload) @ d8094b8`. **load-bearing**
- **usePlanning, `mutate`** : `fetch(url, { method, headers JSON, body: JSON.stringify(body) })`, sans `signal` et sans option de cache. Voir `src/hooks/usePlanning.js:64-73 (usePlanning/mutate) @ d8094b8`. Trois fonctions l'utilisent :
  - `invite` : `POST /api/invitation {}`, puis `setInvitation(result.invitation)`. Voir `src/hooks/usePlanning.js:87-90 (invite) @ d8094b8`.
  - `publish` : `POST /api/publish { month }`. Voir `src/hooks/usePlanning.js:122 (publish) @ d8094b8`.
  - `removeTask` : `DELETE /api/tasks { id }`, seulement si `window.confirm(...)` est accepté. Sinon aucune requête ne part et la fonction renvoie `undefined`. Voir `src/hooks/usePlanning.js:123-127 (removeTask) @ d8094b8`.
- **usePlanning, `logout`** : `POST /api/auth/logout` avec le corps `'{}'`. Le corps de la réponse n'est pas lu. Voir `src/hooks/usePlanning.js:92-108 (logout) @ d8094b8`.
- **useTaskForm, effet de chargement** : `GET /api/available?day&start&end` avec `{ signal: controller.signal, cache: 'no-store' }`, puis `setMembers(result.members)` et `setSummary(result.summary ?? null)`. Voir `src/hooks/useTaskForm.js:25-56 (useTaskForm effect) @ d8094b8`.
- **useTaskForm, `submit`** : `POST /api/tasks` avec `JSON.stringify(form)`. Voir `src/hooks/useTaskForm.js:58-76 (submit) @ d8094b8`.
- **useDeclaration, `save`** : `PUT /api/declarations { month, days, confirm }`. Voir `src/hooks/useDeclaration.js:52-85 (save) @ d8094b8`.
- **useAuthForm, `submit`** : `POST /api/auth/${mode}`, où `mode` vaut `login` ou `register`. Le champ `confirmPassword` est retiré du corps envoyé. Voir `src/hooks/useAuthForm.js:17-43 (submit) @ d8094b8`.
- **Options absentes** : aucun appel ne passe d'option `credentials`, `keepalive` ou `mode`. `git grep -n -E "credentials|keepalive|mode: "` ne trouve rien dans le JS de `src`.

**Qui appelle quoi** :
- `useWorkspace` assemble `usePlanning()` et `useDeclaration(user, planning.month, planning.data, planning.reload)`. Voir `src/hooks/useWorkspace.js:10-12 (useWorkspace) @ d8094b8`.
- `Workspace` ne fait aucun fetch lui-même. Voir `src/components/Workspace.jsx:20 (Workspace) @ d8094b8`.
- Workspace est rendu par `/admin` et `/participant`, qui font d'abord `pageUser(role)` côté serveur. Voir `src/app/admin/page.jsx:7-8` et `src/app/participant/page.jsx:7-8 @ d8094b8` (vus par grep).

## 2. Le cache
- **Côté client**, `cache: 'no-store'` n'apparaît que sur les deux GET : `src/hooks/usePlanning.js:23 (reload) @ d8094b8` et `src/hooks/useTaskForm.js:39 (useTaskForm effect) @ d8094b8`. **load-bearing**
- **Côté serveur**, certaines réponses portent l'en-tête `Cache-Control: no-store` :
  - `src/app/api/planning/route.js:92 (GET) @ d8094b8`
  - `src/app/api/available/route.js:63`, `src/app/api/invitation/route.js:26` et `src/app/api/auth/me/route.js:19 @ d8094b8` (vus par grep)
- **Pages** : `export const dynamic = 'force-dynamic'` est déclaré dans `src/app/admin/page.jsx:5` et `src/app/participant/page.jsx:5 @ d8094b8` (vus par grep).
- **Bibliothèques** : aucune bibliothèque de données (SWR, react-query, axios) n'est installée. Les dépendances sont next, react, react-dom, prisma, pg, bcryptjs, dotenv et @inquirer/prompts : `package.json` « dependencies » @ d8094b8.

## 3. L'annulation
- **Planning du mois** : `usePlanning` crée un `AbortController` dans un effet qui dépend de `[reload, router]`. Or `reload` dépend de `[month]` (`src/hooks/usePlanning.js:34`), donc un changement de mois ou un démontage annule la requête précédente (`return () => controller.abort()`). Une `AbortError` est ignorée sans message. `setLoading(false)` n'est pas appelé si la requête a été annulée. Voir `src/hooks/usePlanning.js:38-55 (usePlanning effect) @ d8094b8`. **load-bearing**
- **Personnes disponibles** : `useTaskForm` crée un `AbortController` qui est annulé quand `form.day`, `form.start` ou `form.end` change, ou au démontage. L'`AbortError` est ignorée (`:50`) et `setLoading(false)` n'est appelé que si la requête n'a pas été annulée (`:53`). Voir `src/hooks/useTaskForm.js:25-56 @ d8094b8`.
- **Appels qui ne peuvent pas être annulés** (aucun signal transmis) :
  - le fetch de `mutate` (`src/hooks/usePlanning.js:69`) et son `await reload()` (`:76`) ;
  - `planning.reload()` dans `taskSaved` (`src/hooks/useWorkspace.js:45`) ;
  - `reload()` dans `save` (`src/hooks/useDeclaration.js:66`) ;
  - `logout`, `useTaskForm.submit` et `useAuthForm.submit`.
- **Pas de changement de mois pendant une action** : les boutons de changement de mois sont désactivés si `busy || model.declaration.busy || loading` (`src/components/Workspace.jsx:123 @ d8094b8` et `src/components/MonthBar.jsx:29,32`, vus par grep).

## 4. Le traitement des erreurs
- **Un seul schéma, répété six fois** : `response.json().catch(() => ({}))`, puis `if (!response.ok) throw new Error(result.error || 'La requête a échoué.')`. On le trouve dans :
  - `src/hooks/usePlanning.js:25-27` et `:74-75`
  - `src/hooks/useTaskForm.js:41-42` et `:69-70`
  - `src/hooks/useDeclaration.js:64-65`
  - `src/hooks/useAuthForm.js:33-34`

  Le message affiché est donc le champ `error` du JSON du serveur, ou ce texte de repli. **load-bearing**
- **`logout`** : en cas d'échec, il lance le message fixe `'La déconnexion a échoué.'` sans lire le corps. Voir `src/hooks/usePlanning.js:101 @ d8094b8`.
- **Forme des réponses d'erreur du serveur** : `{ error }` avec un code HTTP :
  - 401 et 403 viennent de `src/lib/auth.js:95-100 (requireUser) @ d8094b8` ;
  - 403 vient de `src/proxy.js:20-21 (proxy) @ d8094b8` ;
  - 400 et 500 viennent par exemple de `src/app/api/planning/route.js:31-32, 94-96 (GET) @ d8094b8` ;
  - les routes renvoient aussi 400, 404, 409, 429 et 500 (vus par grep sur `status: [0-9]+`).
- **Que devient l'erreur ?** Chaque chaîne de fetch se termine par un `catch` qui appelle `setError(err.message)` : `usePlanning.js:49, :80, :105`, `useTaskForm.js:50, :73`, `useDeclaration.js:81`, `useAuthForm.js:39`. Les erreurs de requête deviennent donc des messages dans l'interface et ne sont pas relancées.
- **Erreur réseau (fetch rejeté)** : elle passe par le même `catch`. `err.status` vaut alors `undefined`, si bien que le message natif du navigateur est affiché via `setError`. Voir `src/hooks/usePlanning.js:45-49 @ d8094b8`.
- **Délai d'attente** : aucun côté client. La recherche de `setTimeout|AbortSignal|timeout|retry` ne trouve que les réglages Prisma côté serveur, `connectionTimeoutMillis: 10_000` et `timeout: 15_000`, dans `src/lib/prisma.js:19,22 @ d8094b8` (vus par grep). Une erreur du serveur revient sous la forme 500 `{ error: 'Erreur serveur' }` (par exemple `src/app/api/planning/route.js:94-96`).

## 5. La session expirée (401)
- **Seul le chargement du mois redirige** : `reload` attache `err.status = response.status` à l'erreur (`src/hooks/usePlanning.js:27-30`). Dans le `catch` de l'effet de chargement, `if (err.status === 401) router.replace('/connexion'); else setError(err.message)` (`src/hooks/usePlanning.js:48`). C'est le seul traitement d'un code HTTP dans `src/hooks` et `src/components` (grep `\.status|403|429|409`). **load-bearing**
- **Ce qui est affiché dans ce cas** : aucun `setError` n'a lieu. `data` a été remis à `null` (`:40`) et `finally` passe `loading` à `false` (`:52`). Workspace rend alors la branche `!data` (`src/components/Workspace.jsx:140-141`) pendant que la redirection se fait.
- **Les autres appels n'ont aucune redirection** : un 401 est alors affiché comme un message, « Veuillez vous connecter. ».
  - `mutate` crée l'erreur sans `status` (`src/hooks/usePlanning.js:75`) et appelle `setError` (`:80`). Si son `await reload()` lance un 401, le `catch` fait aussi `setError` (`:79-80`).
  - Même chose pour `useTaskForm` (GET `:50`, POST `:73`), `useDeclaration.save` (`:81`) et `taskSaved` (dont le rejet remonte dans le `catch` de `useTaskForm.submit`, `src/hooks/useTaskForm.js:71-74`).
- **Quand le serveur renvoie 401 ou 403** :
  - 401 si le cookie `planning_session` est absent, si le jeton est inconnu, ou si `session.expires_at <= new Date()`. Voir `src/lib/auth.js:61-85 (getUserFromToken)` et `:93-97 (requireUser) @ d8094b8`. La session dure 7 jours (`src/lib/auth.js:23`) et rien ne la renouvelle côté client.
  - 403 si le rôle ne correspond pas (`src/lib/auth.js:98-100`).
- **Côté pages** : `pageUser` redirige vers `/connexion` sans session (`src/lib/auth.js:109-111 (pageUser) @ d8094b8`).

## 6. Le rechargement après une modification
- **`mutate`** : si la requête réussit, il fait `await reload()` (sans signal), puis `setMessage(success)`, puis renvoie `result`. Si ce `reload` échoue, `mutate` affiche l'erreur et renvoie `null`, alors que la requête de modification avait déjà réussi. Voir `src/hooks/usePlanning.js:75-81 @ d8094b8`. **load-bearing**
- **Création d'une tâche** :
  - `useTaskForm.submit` fait `await onSaved()` (`src/hooks/useTaskForm.js:71`) ;
  - `onSaved` est `taskSaved`, qui fait `await planning.reload()` puis `setTaskDay('')`, ce qui ferme la fenêtre (`src/hooks/useWorkspace.js:44-47 (taskSaved) @ d8094b8`) ;
  - en cas de succès, `busy` n'est pas remis à `false` (`setBusy(false)` n'est que dans le `catch`, `:74`), car la fenêtre se démonte ;
  - en cas d'échec, la fenêtre reste ouverte avec le message.
- **Déclaration** : `save` fait `await reload()`, puis `setDirty(false)`, puis affiche un message de brouillon ou de validation. Si `result.conflict` est vrai, il affiche aussi un avertissement. Voir `src/hooks/useDeclaration.js:66-79 @ d8094b8`.
  - Le nouveau `data` déclenche l'effet qui repart des absences du serveur : `src/hooks/useDeclaration.js:19-22 @ d8094b8`.
  - Les messages ne sont effacés qu'au changement de mois, pour que le `reload` ne les efface pas : `src/hooks/useDeclaration.js:23-29 @ d8094b8`.
  - Le serveur renvoie `{ saved: true, conflict }` : `src/app/api/declarations/route.js:101 @ d8094b8` (vu par grep).
- **Code d'invitation** : `confirmInvite` fait `await planning.invite()` puis `setInviteAsked(false)` sans regarder le résultat. La fenêtre se ferme même en cas d'erreur. Voir `src/hooks/useWorkspace.js:39-42 @ d8094b8`.
- **Connexion et inscription** : `router.replace('/espace')` puis `router.refresh()` (`src/hooks/useAuthForm.js:36-37`).
- **Déconnexion** : `router.replace('/connexion')` puis `router.refresh()` (`src/hooks/usePlanning.js:102-103`).
- **Changement de mois** : l'effet remet `data`, `error` et `message` à zéro et passe en chargement (`src/hooks/usePlanning.js:40-43`).

## 7. Ce que l'interface affiche quand une requête échoue
- **`Feedback`** : `error` s'affiche dans `<p className="notice error" role="alert">`, `message` dans `notice success` avec `role="status"`, `warning` dans `notice amber` avec `role="status"`. Voir `src/components/Feedback.jsx:7-26 (Feedback) @ d8094b8`.
- **Espace (Workspace)** :
  - `<Feedback error={model.error} message={model.message} />` (`src/components/Workspace.jsx:82`) ;
  - pendant le chargement, « Chargement du mois… » avec `role="status"` (`:136-139`) ;
  - si `data` est vide, « Impossible de charger le planning. Réessayez en rechargeant la page. » (`:140-141`). Il n'y a pas de bouton pour réessayer ;
  - les indicateurs sont masqués sans `data` (`:100`) ;
  - les boutons sont désactivés pendant `busy` ou `loading` (`:48, :77, :123, :130`).
- **Fenêtre « Attribuer une tâche » (TaskDialog)** :
  - `<Feedback error={error} />` (`src/components/TaskDialog.jsx:36`) ;
  - pendant la recherche, « Recherche… » et « Vérification des disponibilités… » (`:78, :86-89`) ;
  - si le GET `/api/available` échoue : `members` vaut `[]` (`useTaskForm.js:27`) et `summary` vaut `null`. La liste de sélection s'affiche avec le texte d'aide « 0 personne disponible sur ce créneau. » (`TaskDialog.jsx:65-89`) et le bouton d'envoi reste désactivé tant que `!form.participantId` (`:93`) ;
  - la fermeture (bouton × et touche Échap) est bloquée pendant `busy` (`:26-31`).
- **Calendrier des disponibilités (AvailabilityCalendar)** :
  - Feedback reçoit `error`, `message` et `warning` de la déclaration. Si le mois est terminé, l'avertissement est remplacé par le texte « mois terminé » (`src/components/AvailabilityCalendar.jsx:23-27`) ;
  - `locked = busy || closed` désactive toute la grille (`:13`) ;
  - le bouton de validation affiche « Enregistrement… » (`:77`).
- **Fenêtre de confirmation (ConfirmDialog)** : boutons désactivés et libellé « Veuillez patienter… » pendant `busy` (`src/components/ConfirmDialog.jsx:25-36 @ d8094b8`, vu par grep).
- **Formulaire de connexion (AuthForm)** : `<Feedback error={error} />` et un bouton « Veuillez patienter… » (`src/components/AuthForm.jsx:43, :115-116 @ d8094b8`, vu par grep).
- **`error.jsx`** : c'est la page d'erreur générique de Next.js, avec « Une erreur est survenue. » et un bouton « Réessayer » qui appelle `reset` (`src/app/error.jsx:4-14 (ErrorPage) @ d8094b8`). Les erreurs de fetch des hooks n'y arrivent pas, puisqu'elles sont attrapées (section 4).
- **Ce que le code permet, sans l'avoir exécuté : une réponse correcte mais non JSON**. `.catch(() => ({}))` donne alors `{}`.
  - Dans `reload`, cela fait `setData({})` (`usePlanning.js:25, :32`). Ensuite `data?.tasks.some(...)` (`Workspace.jsx:34`) lit `.some` sur `undefined`, une erreur de rendu que seule `error.jsx` récupérerait.
  - Dans useTaskForm, on obtient `setMembers(undefined)` (`:46`), puis `members.length` est lu dans `TaskDialog.jsx:65`.

## Contrôles qui rejettent une valeur ou lèvent une erreur sur le chemin
- `src/hooks/usePlanning.js:26-30 (reload)` : lève une `Error` avec `status` si `!response.ok`.
- `src/hooks/usePlanning.js:46` : ignore une `AbortError`. `:48` : un 401 redirige vers `/connexion`.
- `src/hooks/usePlanning.js:75 (mutate)` : lève une erreur si `!response.ok`, sans `status`.
- `src/hooks/usePlanning.js:101 (logout)` : lève une erreur si `!response.ok`.
- `src/hooks/usePlanning.js:124 (removeTask)` : si `window.confirm` est refusé, aucune requête.
- `src/hooks/useWorkspace.js:20-21 (allowLeave)` : `window.confirm` quand `declaration.dirty` est vrai. Ce contrôle protège `changeMonth` et `signOut` (`:29-34`).
- `src/hooks/useDeclaration.js:31-40` : prévient le navigateur avant de quitter la page (`beforeunload`) quand `dirty` est vrai. `:65` : lève une erreur si `!response.ok`.
- `src/hooks/useTaskForm.js:33-36` : pas de requête si `!form.day || !form.start || form.end <= form.start`. `:42` et `:70` : lève une erreur si `!response.ok`. `:50` : ignore une `AbortError`.
- `src/hooks/useAuthForm.js:24-26` : en inscription, lève une erreur côté client si les deux mots de passe diffèrent, avant tout fetch. `:34` : lève une erreur si `!response.ok`.
- `src/components/TaskDialog.jsx:93` : envoi désactivé sans participant choisi. `:26-29` : touche Échap ignorée pendant `busy`.
- `src/components/AvailabilityCalendar.jsx:13, :73, :76` : grille et boutons verrouillés si `busy`, si le mois est terminé (`closed`) ou si la déclaration est déjà validée (`confirmed`).
- `src/proxy.js:14-21 (proxy)` : laisse passer GET et HEAD. Pour les autres méthodes, renvoie 403 « Origine de la requête refusée. » si l'en-tête `Origin` est absent ou différent de `request.nextUrl.origin` et de `APP_URL`. La règle s'applique à `/api/:path*` (`:26`).
- `src/lib/auth.js:95-96 (requireUser)` : 401 sans utilisateur valide. `:98-100` : 403 si le rôle est mauvais. `:81 (getUserFromToken)` : une session expirée donne `null`.
- `src/app/api/planning/route.js:31-32 (GET)` : 400 « Mois invalide. ». `:94-96` : 500 « Erreur serveur ».

## Cherché sans le trouver @ d8094b8
- **Délai d'attente ou nouvelle tentative côté client** : `git grep -i -E "setTimeout|AbortSignal|timeout|retry|navigator.onLine|visibilitychange|setInterval" d8094b8 -- src` ne trouve que `src/lib/prisma.js`.
- **Option `credentials`, `keepalive` ou `mode` sur fetch** : aucune.
- **Traitement des codes 403, 409 ou 429 dans les hooks ou composants** : aucun. Seul 401 est traité, et seulement dans l'effet de chargement de `usePlanning`.
- **Redirection sur 401 pour les modifications** (`mutate`), pour `/api/available`, pour `/api/declarations` et pour `taskSaved` : aucune.
- **Bibliothèque de récupération de données ou de cache** dans `package.json` : aucune.
- **`global-error.jsx` ou `loading.jsx`** sous `src/app` : absents. Il n'y a que `src/app/error.jsx`.
- **Répertoire `src/api`** : absent (`git ls-tree -d d8094b8 -- src/api` est vide), alors que le commentaire `src/components/Workspace.jsx:2` dit « Les appels API restent dans les hooks et src/api ».
- **Fichiers non ouverts** (budget restant : 1) : `AuthForm.jsx`, `MonthBar.jsx`, `ConfirmDialog.jsx`, `prisma.js`, `src/app/{admin,participant,espace}/page.jsx` et les autres routes API, cités seulement par les lignes trouvées au grep.
