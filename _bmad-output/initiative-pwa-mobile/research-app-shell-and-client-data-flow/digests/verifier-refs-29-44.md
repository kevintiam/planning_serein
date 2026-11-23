# Digest — verifier — refs 29-44 (Q3, Q4) @ d8094b8

Bilan : 15 verified, 1 disputed (ref 32), aucun overturned, aucun unverified.

- [29] verified. L.21-24 `fetch(`/api/planning?month=${encodeURIComponent(month)}`, { signal, cache: 'no-store' })` ; l.32 `setData(result)`.
- [30] verified. `cache: 'no-store'` (option fetch) seulement à usePlanning.js:23 et useTaskForm.js:39, les deux seuls GET côté client. Côté serveur, en-tête `Cache-Control: no-store` dans me:19, available:63, invitation:26, planning:92.
- [31] verified. L.39 `new AbortController()` dans un effet `[reload, router]` ; l.46 AbortError ignorée ; l.52 `if (!controller.signal.aborted) setLoading(false)`. Le nettoyage l.54 s'exécute au démontage et à chaque changement de mois, avant l'effet suivant.
- [32] **disputed**. Citations à lire : `src/hooks/usePlanning.js:25-30 (reload) @ d8094b8`, `src/hooks/usePlanning.js:74-75 (mutate) @ d8094b8`, `src/hooks/useTaskForm.js:41-42 (useTaskForm) @ d8094b8`, `src/hooks/useTaskForm.js:69-70 (submit) @ d8094b8`, `src/hooks/useDeclaration.js:64-65 (save) @ d8094b8`, `src/hooks/useAuthForm.js:33-34 (submit) @ d8094b8`. Les six emplacements sont exacts et seuls dans `src`, mais la forme n'est pas identique : dans `reload`, pas de `throw new Error(...)` direct (l.27 `const err = new Error(...)`, l.29 `err.status = response.status`, l.30 `throw err`), variante qui porte le code HTTP ; useTaskForm.js:69-70 et useAuthForm.js:33-34 lisent `data.error`, pas `result.error`.
- [33] verified. L.48 `if (err.status === 401) router.replace('/connexion');`, alimenté par l.29. Aucune autre ligne de src/hooks ou src/components ne lit un code HTTP. Le `router.replace('/connexion')` de la l.102 suit une déconnexion réussie.
- [34] verified. L.76 `await reload()`, l.77 `setMessage`, l.78 `return result` ; si `reload()` lève, catch l.79-81 `setError; return null` alors que la modification a réussi (l.75). Un 401 pendant ce rechargement affiche un message au lieu de rediriger.
- [35] verified. `disabled={busy || model.declaration.busy || loading}` ; `busy` vient de usePlanning (useWorkspace.js:23) ; MonthBar applique `disabled` aux deux flèches (MonthBar.jsx:29,32).
- [36] verified. L.138 « Chargement du mois… », l.141 « Impossible de charger le planning. Réessayez en rechargeant la page. », un seul `<p>`, sans bouton.
- [37] verified. Sur 401 : l.40 `setData(null)`, l.48 `router.replace('/connexion')` sans `setError`, l.52 `setLoading(false)` → branche `!data` jusqu'à la fin de la navigation.
- [38] verified. Commentaire `/** Assemblage des vues. Les appels API restent dans les hooks et src/api. */` ; `git ls-tree d8094b8 -- src/api` vide.
- [39] verified. `randomBytes(32).toString('base64url')` ; `createHash('sha256').update(value).digest('hex')`.
- [40] verified. `db.session.create({ data: { token_hash: sha256(token), user_id: userId, expires_at: new Date(Date.now() + SESSION_DURATION_MS) } })`, durée 7 jours (l.23), `return token` ; `db = prisma` accepte une transaction.
- [41] verified. Options confirmées ; `cookieOptions(0)` appelé à logout/route.js:24 ; ni `domain` ni `expires` ; nom `'planning_session'` (l.20), sans préfixe `__Host-`.
- [42] verified. L.62 `if (!token) return null` ; l.81 `if (!session || session.expires_at <= new Date()) return null` ; l.83-84 renvoie l'objet utilisateur.
- [43] verified. L.96 401 ; l.98-100 403 seulement si un rôle est passé et ne correspond pas.
- [44] verified. L.14 GET/HEAD ; l.17-18 `allowed = [request.nextUrl.origin]` + APP_URL si définie ; l.20-21 403 ; `matcher: '/api/:path*'` (l.26).
