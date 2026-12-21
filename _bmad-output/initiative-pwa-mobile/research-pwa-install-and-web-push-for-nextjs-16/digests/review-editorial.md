# Relecture — lentilles structure puis prose (bmad-review, doc_standards)

Lecture : ce document doit permettre à l'architecte et au PM de décider comment livrer l'installation et le push, et à un lecteur de vérifier une affirmation à sa source.

Modèle de structure : stratégique, en pyramide (conclusion d'abord, groupes MECE, preuves en appui). Volume : 9 193 mots au total (`word_metrics.py`), dont 3 099 pour les Sources et 730 pour la carte de péremption, générées par script et hors relecture. Le corps compte environ 5 364 mots. Les deux passes ont tourné l'une après l'autre dans ce contexte (consigne small).

| Pass | Original Text | Revised Text | Changes |
|---|---|---|---|
| structure | §Constats › « Prise en charge par plateforme » (211 mots), placé après la §5 | MOVE en tête de §Constats, avant la §1 | Le tableau est la vue d'ensemble des §1 et §3 : la carte avant le détail (aucun mot en plus ni en moins) |
| structure | §1 › iPhone et iPad › « Versions de référence » (versions de Chrome, Edge et Firefox sous l'iPhone) | MOVE dans un bloc « Versions de référence » en tête de la §1 | Les versions de Chrome, Edge et Firefox ne relèvent pas du bloc iPhone (0 mot) |
| structure | §3 › Limites de Vercel › puce « Vercel Queues » | MOVE dans « Déclenchement des envois », juste avant « Vercel Cron » | Les deux voies d'envoi se lisent côte à côte (0 mot) |
| structure | §Combinaison, point 3, dernière sous-puce (« Le proxy existant… ») | CONDENSE : « Le proxy laisse passer les GET de Cron (§3) ; une autre méthode demanderait une exception. » | Répète la §3 (environ −10 mots) |
| structure | §Recommandations, point 10 « Estimation » | QUESTION : le garder ? C'est un constat plus qu'une recommandation, mais il porte la consigne « estimer à partir des stories » | Choix de l'auteur (0 mot) |
| structure | §Éléments contraires | PRESERVE | Index des désaccords, exigé par la synthèse, même si chaque point figure aussi dans les constats |
| structure | « Comment lire ce document » avant le résumé | PRESERVE | Indispensable pour lire ✓ et les niveaux de confiance du résumé |
| prose | « web apps d'écran d'accueil » (§1, Union européenne) | « apps web d'écran d'accueil » | Même terme que dans le reste du document (« app web ») |
| prose | « Le rapport exigeait encore le manifeste ; corrigé à la vérification. » (§3, iPhone et iPad) | « Le rapport exigeait encore le manifeste ; la vérification l'a corrigé. » | Fragment sans sujet |
| prose | « Le mécanisme est en confiance élevée ✓ [95]. » (§2) | « Mécanisme : confiance élevée ✓ [95]. » | Tournure maladroite ; reprend la forme des autres mentions de confiance |
| prose | « Alimente : un spike technique. » (Recommandations, point 3) ; « Pour y répondre : un spike. » (Questions ouvertes) | « un prototype technique (spike) » à la première occurrence, « un prototype technique » à la seconde | Anglicisme non défini pour un lecteur non technique |
| prose | « si le clic se déclenche ✓ [49] » (§Combinaison, point 1) | « si le clic se déclenche, ce que le bogue 268797 ne garantit pas ✓ [49] » | Le renvoi ne dit pas pourquoi le clic peut échouer |

Bilan : 12 lignes (5 de structure qui demandent une action, 2 PRESERVE, 5 de prose). Si tout est accepté, le document perd environ 10 mots, soit 0,2 % du corps. Aucune ligne ne touche un renvoi, le frontmatter, les tableaux générés, ni le niveau de confiance d'une affirmation. Aucun objectif de longueur n'était fixé.

```json
[
 {"lens":"structure","location":"Constats › Prise en charge par plateforme","trigger_condition":"vue d'ensemble placée après le détail","guard_snippet":"MOVE en tête de Constats","potential_consequence":"le lecteur lit 3 300 mots avant la carte de synthèse"},
 {"lens":"structure","location":"§1 › iPhone et iPad › Versions de référence","trigger_condition":"versions de Chrome, Edge et Firefox rangées sous l'iPhone","guard_snippet":"MOVE dans un bloc Versions de référence en tête de §1","potential_consequence":"versions introuvables pour qui cherche Android ou l'ordinateur"},
 {"lens":"structure","location":"§3 › Limites de Vercel › Vercel Queues","trigger_condition":"une voie d'envoi séparée de l'autre (Cron)","guard_snippet":"MOVE dans Déclenchement des envois, avant Vercel Cron","potential_consequence":"comparaison Cron / Queues dispersée"},
 {"lens":"structure","location":"Combinaison, point 3","trigger_condition":"répète le constat sur le proxy de la §3","guard_snippet":"CONDENSE en une phrase avec renvoi à la §3","potential_consequence":"redondance"},
 {"lens":"structure","location":"Recommandations, point 10","trigger_condition":"constat plus que recommandation","guard_snippet":"QUESTION : garder ou déplacer","potential_consequence":"aucune si gardé"},
 {"lens":"prose","location":"§1 Union européenne","trigger_condition":"« web apps » au lieu de « apps web »","guard_snippet":"« apps web d'écran d'accueil »","potential_consequence":"terminologie flottante"},
 {"lens":"prose","location":"§3 iPhone et iPad","trigger_condition":"fragment sans sujet","guard_snippet":"« la vérification l'a corrigé »","potential_consequence":"lecture hachée"},
 {"lens":"prose","location":"§2 Service worker minimal","trigger_condition":"tournure « est en confiance élevée »","guard_snippet":"« Mécanisme : confiance élevée »","potential_consequence":"forme incohérente"},
 {"lens":"prose","location":"Recommandations 3 ; Questions ouvertes","trigger_condition":"anglicisme « spike » non défini","guard_snippet":"« prototype technique (spike) »","potential_consequence":"terme opaque pour le PM"},
 {"lens":"prose","location":"Combinaison, point 1","trigger_condition":"renvoi sans raison","guard_snippet":"nommer le bogue 268797","potential_consequence":"lecteur renvoyé à la source sans contexte"}
]
```
