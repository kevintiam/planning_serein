# Digest — locator — zone src/components/, src/hooks/ @ d8094b8

Tout a été lu dans git au commit d8094b8, sans l'arbre de travail. La zone compte 17 fichiers au commit : 12 composants .jsx et 5 hooks .js. Elle ne contient aucun fichier CSS ni aucun fichier de test.

## Q1 — Document HTML commun, fichiers statiques, build et exécution
Rien de ce que vise la question ne se trouve dans la zone (voir « Cherché sans résultat »). Seuls points voisins :
- `src/components/NobodyAvailable.jsx:11 (NobodyAvailable) @ d8094b8` : les dates sont formatées avec la locale `'fr-CA'` côté client.
- `src/components/Sidebar.jsx:36 (Sidebar) @ d8094b8` et `src/components/AuthForm.jsx:32 (AuthForm) @ d8094b8` : la marque est dessinée par `<i className="brand-mark">` plus du texte. Aucune image ni aucun fichier statique n'est référencé.

## Q2 — Adaptation à la largeur de l'écran
Aucune règle CSS dans la zone. Elle ne fournit que les classes que la CSS vise, et aucun code JS ne réagit à la largeur.
- Mise en page de l'espace : `src/components/Workspace.jsx:40 (Workspace) @ d8094b8` pose `.workspace`, avec `<Sidebar>` à la ligne 41 et `main.main-area` à la ligne 50. Les blocs internes sont `.page-heading` (60), `.stats` (101) et `.panel` (119).
- Barre latérale et onglets : `src/components/Sidebar.jsx:35 (Sidebar) @ d8094b8` pose `aside.sidebar`. Les onglets sont des `<button>` dans un `<nav>` (45-56), avec `className active` et `aria-current="page"` à la ligne 51. Suivent `.sidebar-note` (59) et `.profile` avec le bouton de déconnexion (67-75).
- Liste des onglets selon le rôle : `src/components/Workspace.jsx:24 (Workspace) @ d8094b8`. L'onglet par défaut est fixé dans `src/hooks/useWorkspace.js:14 (useWorkspace) @ d8094b8`.
- Calendrier du planning : `src/components/PlanningCalendar.jsx:16 (PlanningCalendar) @ d8094b8` pose `.calendar-scroll`, puis `.week-grid` (17) et `.calendar-grid` (22).
  - Les cases sont `.day`, avec les variantes `clickable` et `today` (28).
  - Côté admin, le bouton `.day-title` est étiré sur toute la case par CSS, via `.day-title::after` (commentaires aux lignes 1-2 et 29, bouton à la ligne 31).
  - Le bouton `.remove` est un frère, pas un bouton imbriqué (56).
- Calendrier des disponibilités : `src/components/AvailabilityCalendar.jsx:28 (AvailabilityCalendar) @ d8094b8` pose `.calendar-scroll`.
  - Les en-têtes de `.week-grid` sont des boutons cliquables (30-41).
  - Chaque case est un `<button class="day selectable">` avec `aria-pressed` (49-55).
  - Suivent `.submit-bar` et `.actions` (64-72).
- Fenêtres de dialogue :
  - `src/components/TaskDialog.jsx:22 (TaskDialog) @ d8094b8` : `<dialog>` natif ouvert par `showModal()` (19). La touche Échap est interceptée par `onCancel` (26). Contient un bouton `.close` (31) et `.form-row` pour début et fin (54).
  - `src/components/ConfirmDialog.jsx:19 (ConfirmDialog) @ d8094b8` : `<dialog className="confirm">`, `showModal()` à la ligne 16, `.confirm-actions` à la ligne 30, `autoFocus` sur « Annuler » (32).
- Tableau de l'équipe : `src/components/TeamTable.jsx:9 (TeamTable) @ d8094b8` place `<table>` dans `.table-scroll`.
- Barre du mois : `src/components/MonthBar.jsx:26 (MonthBar) @ d8094b8` pose `.month-bar` et `.month-nav`, avec des flèches en boutons icônes SVG portant un `aria-label` (29, 32).
- Pages publiques : `src/components/AuthForm.jsx:29 (AuthForm) @ d8094b8` pose `main.auth-page` avec `PlanningPreview` et `.auth-card`. `src/components/PlanningPreview.jsx:11 (PlanningPreview) @ d8094b8` pose `aside.welcome-story`.

## Q3 — Obtention et envoi des données
- Chargement du mois, dans `src/hooks/usePlanning.js:19 (usePlanning) @ d8094b8` (`reload`) :
  - Requête `fetch` GET `/api/planning?month=` avec `signal` et `cache: 'no-store'` (21-23).
  - `json().catch(() => ({}))` (25), puis une erreur qui porte `err.status` (26-30).
- Annulation et 401, dans `src/hooks/usePlanning.js:38 (usePlanning) @ d8094b8` :
  - Un `AbortController` est créé à chaque changement de mois (39) et annulé dans le cleanup (54).
  - `AbortError` est ignoré (46).
  - Un 401 déclenche `router.replace('/connexion')` (48) ; les autres erreurs passent par `setError` (49).
  - `setLoading(false)` n'est appelé que si la requête n'a pas été annulée (52).
- Modifications, dans `src/hooks/usePlanning.js:64 (mutate) @ d8094b8` :
  - Requête `fetch` avec méthode et corps JSON (69-73), puis `await reload()` et le message de succès (76-77).
  - En cas d'erreur : `setError`, retour `null` (79-81). Aucun traitement spécifique du 401 ici.
  - Appelants : `invite` → `/api/invitation` (88), `publish` → `/api/publish` (122), `removeTask` → DELETE `/api/tasks` après `window.confirm` (123-126).
- Déconnexion : `src/hooks/usePlanning.js:92 (logout) @ d8094b8` envoie POST `/api/auth/logout` (96).
- Personnes disponibles, dans `src/hooks/useTaskForm.js:25 (useTaskForm) @ d8094b8` :
  - Pas de requête si l'horaire est invalide (33).
  - Sinon GET `/api/available` avec `signal` et `cache: 'no-store'` (39) ; `AbortError` est ignoré (50) et la requête est annulée au changement de date ou d'horaire (55).
  - `submit` envoie POST `/api/tasks` (64), puis `await onSaved()` (71). En cas d'erreur, la fenêtre reste ouverte (57, 73).
- Déclaration, dans `src/hooks/useDeclaration.js:52 (save) @ d8094b8` :
  - PUT `/api/declarations` (59), puis `await reload()` (66).
  - Si `result.conflict`, un avertissement s'affiche (74-78).
  - Effets associés : avertissement `beforeunload` tant que la sélection n'est pas enregistrée (31-40), mois clos (94), messages effacés seulement au changement de mois (25-29).
- Composition : `src/hooks/useWorkspace.js:12 (useWorkspace) @ d8094b8` passe `planning.reload` à `useDeclaration`.
  - `taskSaved` recharge puis ferme la fenêtre (44-47).
  - `allowLeave` demande un `window.confirm` avant de changer de mois ou de se déconnecter (20-34).
- Affichage côté interface :
  - `src/components/Feedback.jsx:7 (Feedback) @ d8094b8` : `role="alert"` pour une erreur (11), `role="status"` pour un succès ou un avertissement (16, 21).
  - `src/components/Workspace.jsx:136 (Workspace) @ d8094b8` affiche « Chargement du mois… ». Sans données (ligne 141), elle affiche « Impossible de charger le planning. Réessayez en rechargeant la page. ». `Feedback` est placé à la ligne 82.
  - `src/components/TaskDialog.jsx:36 (TaskDialog) @ d8094b8` montre l'erreur, puis « Recherche… » ou « Vérification des disponibilités… » pendant le chargement (78, 86-89).
  - `src/components/NobodyAvailable.jsx:26 (NobodyAvailable) @ d8094b8` explique les raisons quand personne n'est disponible.
  - `src/components/AvailabilityCalendar.jsx:23 (AvailabilityCalendar) @ d8094b8` affiche erreur, message et avertissement.

## Q4 — Session
- Connexion et inscription : `src/hooks/useAuthForm.js:28 (useAuthForm) @ d8094b8` envoie POST `/api/auth/${mode}`. Le commentaire de la ligne 35 indique que le cookie est posé par le serveur. Suivent `router.replace('/espace')` et `router.refresh()` (36-37).
- Expiration : `src/hooks/usePlanning.js:48 (usePlanning) @ d8094b8`. Seul le chargement du mois redirige vers `/connexion` sur un 401. Le motif `401` n'apparaît nulle part ailleurs dans la zone.
- Fin de session :
  - `src/hooks/usePlanning.js:92 (logout) @ d8094b8` : POST `/api/auth/logout`, puis `replace('/connexion')` et `refresh()` (102-103).
  - Le déclenchement passe par `src/hooks/useWorkspace.js:32 (useWorkspace) @ d8094b8` (`signOut`) et le bouton de `src/components/Sidebar.jsx:73 (Sidebar) @ d8094b8`.
- `src/components/Workspace.jsx:17 (Workspace) @ d8094b8` : la doc précise que `user` est « fourni par la page serveur (vérifié côté serveur) ».

## Q5 — En-têtes et mise en cache
Seule l'option de cache côté client `cache: 'no-store'` existe dans la zone : `src/hooks/usePlanning.js:23 (usePlanning) @ d8094b8` et `src/hooks/useTaskForm.js:39 (useTaskForm) @ d8094b8`. Les mutations (`mutate`, `save`, `submit`, `logout`) n'ont pas d'option `cache`. Les autres éléments de la question sont absents de la zone (voir « Cherché sans résultat »).

## Q6 — Tests et couverture du code navigateur
Aucun fichier de test dans la zone, et aucune référence à `test`, `vitest`, `jest` ou `describe(`. Les 12 composants et 5 hooks n'ont pas de test à côté d'eux.

## Q7 — Forme de l'interface connectée (historique de la zone)
- Commits qui touchent la zone, du plus ancien au plus récent : c593c4b « Initialisation du projet », 0eae297 « redesing », eb54a77 « redesign du frontend », 6c6145f « reforme du projet », 4533b31 « ajout des activites », d8094b8 « amelioration de la securite ». Aucun message de commit n'a de corps.
- Dès l'origine, `Workspace` est un composant unique :
  - `src/components/Workspace.jsx:26 (Workspace) @ c593c4b` contient la barre `aside.sidebar` écrite en ligne et les onglets (`setTab`, ligne 37).
  - `src/hooks/useWorkspace.js:9 (useWorkspace) @ c593c4b` porte l'onglet par défaut selon le rôle.
- 0eae297 « redesing », dans la zone : seulement `AuthForm.jsx` (+2) et `PlanningPreview.jsx` (+18). Hors zone, non fouillé : son `--stat` montre aussi `src/app/globals.css` (+110).
- eb54a77 « redesign du frontend » touche 17 fichiers de la zone (+458 / −81) :
  - La barre latérale écrite en ligne est extraite dans le nouveau `src/components/Sidebar.jsx` (79 lignes) ; `Workspace` lui passe `tabs`, `tab`, `onTab` et `onSignOut`.
  - Ajout de `ConfirmDialog.jsx`, qui remplace le `window.confirm` d'`invite` dans `usePlanning`. Le hook gagne `askInvite`, `cancelInvite` et `confirmInvite`.
  - Ajout de `NobodyAvailable.jsx` et du compteur `dailyAvailability` dans `PlanningCalendar`, plus des commentaires de documentation.
- 6c6145f « reforme du projet » :
  - Les hooks n'importent plus `planningApi` et `authApi` (`../api/planning.js`, `../api/auth.js`) ; ils appellent `fetch` directement (`usePlanning`, `useAuthForm`, `useTaskForm`, `useDeclaration`).
  - `AuthForm` passe de `FormData` à des champs contrôlés par `useState`.
  - Effet visible au commit : le commentaire de `src/components/Workspace.jsx:2 @ d8094b8` dit encore « Les appels API restent dans les hooks et src/api », alors que les hooks n'importent plus `src/api`.
- d8094b8 « amelioration de la securite », dans la zone : prop `warning` dans `Feedback`, avertissement de conflit et mois clos dans `useDeclaration` et `AvailabilityCalendar`.
- Intention écrite dans le code au commit :
  - `src/hooks/useWorkspace.js:6 (useWorkspace) @ d8094b8` : « Workspace.jsx ne fait qu'afficher ce que ce hook renvoie ».
  - `src/components/Sidebar.jsx:1 @ d8094b8` : « Aucune logique métier ».
  - `src/components/AuthForm.jsx:2 @ d8094b8` : « aucun appel réseau, toute la logique est dans le hook ».
  - `src/components/Workspace.jsx:14 (Workspace) @ d8094b8` décrit le contenu de l'espace : barre latérale, en-tête, indicateurs, onglets, fenêtres.
- Styles découpés par vue : aucun fichier de style ni import CSS dans la zone, donc pas de réponse depuis la zone.

## Cherché sans résultat (au commit d8094b8, chemins src/components et src/hooks)
- Q1 : `git grep -n -i -E "metadata|next/font|lang=|process\.env"` n'a donné aucun résultat (seul `'fr-CA'` est apparu, par une autre recherche). Aucun fichier `.css`, statique ni de configuration dans `git ls-tree`.
- Q2 : `git grep -n -i -E "matchMedia|innerWidth|resize|media"` et `git grep -n -E "import .*\.css|style="` : aucun résultat.
- Q5 : `git grep -n -i -E "Cache-Control|headers\(|origin|csrf"` : aucun résultat. Seul `headers: { 'Content-Type': ... }` apparaît dans les requêtes `fetch`.
- Q4 : `git grep -n -i -E "cookie|session"` n'a trouvé que les commentaires de `useAuthForm.js:35` et `usePlanning.js:28/47`. Rien sur les options du cookie, `proxy.js` ou le contrôle d'origine.
- Q6 : `git ls-tree` filtré sur `test|spec` et `git grep -n -i -E "test|vitest|jest|describe\("` : aucun résultat.
