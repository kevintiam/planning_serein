# Relecture — axe structure (bmad-review, doc_standards)

Modèle retenu : référence / base de données (le lecteur va droit à une question ou une affirmation). 6 114 mots au total (`word_metrics.py`). 15 recommandations : 12 actions (1 CUT, 3 CONDENSE, 6 MOVE, 2 QUESTION) et 3 PRESERVE. Effet net si tout est accepté : environ −26 mots.

| # | Type | Où | Action |
|---|---|---|---|
| 1 | MOVE | §4 « Contrôles qui rejettent une valeur » | Placer juste après « Naissance » : ce sont les cas où la session ne naît pas. |
| 2 | QUESTION | §1, puce `layout.jsx:22-25 (metadata)` | Ajouter un renvoi vers l'absence de viewport (§2, « Cherché sans trouver »). |
| 3 | CONDENSE | §5 « Proxy » | Ne garder que ce qui touche aux en-têtes, renvoi à la §4 pour la règle d'origine ; citations inchangées. |
| 4 | CONDENSE | §5 « Cookie de session », ligne des options | Renvoi à la §4 ; la ligne qui cite login, register et logout reste. |
| 5 | MOVE | §5 « Cache côté navigateur » | Placer juste après « Routes API », à côté du `no-store` serveur qu'il double. |
| 6 | CONDENSE | §3 « Erreurs », première puce | Ordre : schéma, emplacements, variantes ; phrase de provenance raccourcie (« Deux variantes, relevées par le vérificateur : »). |
| 7 | CUT | §6 « Commandes de vérification », dernière phrase | Supprimer « Le dépôt n'a aucune configuration d'intégration continue. », déjà dans « Cherché sans trouver ». |
| 8 | MOVE | §1 « Recherches sans résultat dans la zone racine » | Terminer la §1 par un bloc « Cherché sans trouver », comme les autres sections. |
| 9 | MOVE | §3 puce `useWorkspace.js:10-12` / `Workspace.jsx:20` | En faire la première puce de « Appels réseau ». |
| 10 | MOVE | §2 puce `responsive.css:25-47 (@media 860px)` | En faire une sous-puce de la liste des points de rupture. |
| 11 | MOVE | §6 bloc `npm run test:migrations` | Le placer après `npm run check`, pour suivre l'ordre de la question. |
| 12 | QUESTION | §7 tableau final | Garder en fin de section comme récapitulatif (choix de l'auteur). |
| 13 | PRESERVE | « Where the answers meet » | Seul index transversal par fonction. |
| 14 | PRESERVE | Recoupements courts entre questions | Chacun répond à un point de sa propre question. |
| 15 | PRESERVE | Blocs « Cherché sans trouver », liste « Questions », notes de provenance | Preuves des absences et de la méthode. |

Contraintes respectées : aucune action ne touche une citation, le frontmatter ou les titres, ne fusionne de sections ni n'ajoute de recommandation.
