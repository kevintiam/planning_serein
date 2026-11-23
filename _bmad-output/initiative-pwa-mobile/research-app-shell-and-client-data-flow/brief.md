# Brief

- Commit : `d8094b8e2b737b7d7d6ff35a1614ae0ae2735eba` (court : `d8094b8`). Lire le dépôt à ce commit uniquement.
- Validation : `normal`.
- Budgets : 15 fichiers ouverts au plus par question (analyste) ; 10 commits suivis au plus par question (historien).
- Chemins exclus de toute recherche, relatifs à la racine du dépôt : `_bmad/`, `_bmad-output/`, `.agents/`, `.bob/`, `.claude/`, `.vscode/`, `skills-lock.json`.
  Forme git : `-- . ':(exclude)_bmad' ':(exclude)_bmad-output' ':(exclude).agents' ':(exclude).bob' ':(exclude).claude' ':(exclude).vscode' ':(exclude)skills-lock.json'`

## Questions

1. **[où]** Où sont définis le document HTML commun (langue, métadonnées, polices), les fichiers statiques servis par l'application et la configuration de build et d'exécution (scripts npm, version de Node, runtime, variables d'environnement) ?
2. **[comment]** Comment la mise en page s'adapte-t-elle à la largeur de l'écran : points de rupture, barre latérale et navigation par onglets, grilles des deux calendriers, fenêtres de dialogue, tableau de l'équipe, taille des zones cliquables ?
3. **[comment]** Comment le navigateur obtient-il et envoie-t-il les données : appels réseau des hooks, options de cache, annulation, traitement des erreurs et de l'expiration de session (401), rechargement après une modification, et ce que l'interface affiche quand une requête échoue ?
4. **[comment]** Comment une session naît-elle, se conserve-t-elle, est-elle vérifiée et se termine-t-elle : cookie (options et durée), contrôle sur les pages serveur et les routes API, redirections, contrôle d'origine dans `src/proxy.js` ?
5. **[qu'est-ce qui touche]** Qu'est-ce qui fixe les en-têtes et la mise en cache des réponses : `headers()` de `next.config.mjs` (dont les directives de la Content-Security-Policy), `Cache-Control` des routes API, pages statiques ou dynamiques ?
6. **[comment]** Comment le code est-il testé (tests unitaires, tests d'intégration, test HTTP de fumée, contrôle de structure), et qu'est-ce qui couvre le code exécuté dans le navigateur (hooks, composants, CSS) ?
7. **[pourquoi]** Pourquoi l'interface connectée a-t-elle sa forme actuelle (un seul composant `Workspace`, une barre latérale, des onglets, des styles découpés par vue) ? Suivre l'historique des commits, dont « redesing », « redesign du frontend » et « reforme du projet ».
