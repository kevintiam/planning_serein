# Relecture à froid : PRD « Version mobile PWA »

**Verdict :** le PRD est exploitable en l'état pour l'essentiel de la version 1, mais trois décisions manquent encore pour en tirer les exigences sans revenir vers l'auteur : le périmètre de la récupération du mot de passe, ce qui déclenche l'alerte de conflit, et ce que la version 1 promet à l'administrateur sur téléphone.

## Besoins, du plus bloquant au moins bloquant

1. **La récupération du mot de passe fait-elle partie de l'initiative, et par quel canal ? (OQ-5, UJ-1 « Si ça échoue », Non-goals, MVP scope)**
   UJ-1 indique que la reconnexion est « le cas le plus courant », et l'oubli du mot de passe est le seul échec qu'il nomme. Pourtant OQ-5 reste ouverte, et le MVP ne dit pas si une fonctionnalité y répondra. Une réinitialisation en libre-service passe en général par un e-mail, alors que les Non-goals excluent toute notification par e-mail. Il me faut savoir si la réponse se trouve dans la version 1, hors initiative (le script de l'opérateur reste en place), ou dans une exception au non-goal sur l'e-mail. Sans cela, je ne peux pas arrêter le périmètre de la version 1.

2. **Qu'est-ce qui déclenche exactement l'alerte de conflit ? (FR-14, UJ-3, FR-9, RULE-2)**
   Le conflit naît-il dès qu'un jour est touché dans une déclaration en brouillon, ou seulement quand le mois est validé ? Si le participant marque trois jours en conflit, l'administrateur reçoit-il une alerte ou trois ? Et s'il coche, décoche puis recoche un jour ? RULE-2 évite les rafales pour les publications, mais rien n'en dit autant pour les alertes. Il manque aussi le cas où le participant retire son indisponibilité : le mois revient-il à l'état publié, et l'alerte est-elle retirée ou suivie d'une autre ? Sans ces réponses, les critères d'acceptation de la version 2 ne peuvent pas être écrits.

3. **Que vaut la version 1 pour l'administrateur sur téléphone ? (FR-5, FR-8, FR-10, RULE-6, RULE-7, MVP scope)**
   FR-5 (la barre du bas « des sections de son rôle ») et RULE-6 (« tout élément ») figurent en version 1, alors que FR-8 renvoie l'administrateur sur ordinateur « d'ici là ». Il me faut savoir si, en version 1, l'administrateur a la barre du bas et des écrans non adaptés, et si RULE-6 et RULE-7 s'appliquent alors à ses écrans. Il faut aussi savoir si FR-10 lui propose les notifications, alors qu'il n'en recevra aucune avant la version 2 (pas de rappel, pas de notification pour ses propres publications). Enfin, RULE-7 (360 px) ne vise que « les écrans de la version 1 » : le même seuil vaut-il pour FR-8 en version 2 ?

4. **Que montre le planning au participant, et pour combien de personnes ? (FR-7, UJ-2 étape 4, Glossary « Planning », Users « Taille »)**
   D'après le glossaire, le planning contient les tâches de toute l'équipe, mais UJ-2 dit seulement qu'Alex « voit ses tâches du mois ». Le participant voit-il toute l'équipe ou seulement ses tâches ? Si c'est toute l'équipe, l'exigence « aucun défilement horizontal à 360 px » ne se vérifie qu'avec un ordre de grandeur. Combien de participants compte l'équipe aujourd'hui, combien de tâches au plus par jour, et jusqu'à quelle taille « prêt à suivre sa croissance » doit-il tenir ?

5. **Quand un autre compte se connecte sur un appareil, l'abonnement est-il transféré ou supprimé ? (FR-17, Decisions « Les notifications continuent après une déconnexion », OQ-1)**
   « Ne reçoit plus que les notifications du nouveau compte » peut vouloir dire deux choses. Soit le nouveau compte est abonné automatiquement, sans avoir rien accepté. Soit l'ancien abonnement est supprimé et le nouveau compte doit activer les notifications lui-même. Les deux lectures sont opposées du point de vue du consentement, et la loi applicable (OQ-1) n'est pas encore connue.

6. **Peut-on gérer tous ses appareils depuis un seul ? (FR-11)**
   « Pour chacun de ses appareils » peut vouloir dire que chaque appareil gère son propre abonnement. Cela peut aussi vouloir dire qu'un utilisateur voit et coupe depuis un appareil les abonnements des autres, par exemple un téléphone perdu. Il faut aussi savoir si l'application installée et le navigateur d'un même téléphone comptent pour un seul appareil ou pour deux.

7. **Que faire si une plateforme rend une exigence impossible ? (OQ-2, FR-3, FR-4, RULE-9)**
   OQ-2 prévoit un essai, mais ne dit pas ce qui se passe s'il échoue. La sortie de la version 1 est-elle bloquée, ou un mode dégradé est-il acceptable sur iPhone (la notification ouvre l'accueil au lieu de l'écran visé) ? La même question vaut pour FR-3 si la session du navigateur n'est pas reprise par l'application installée sur iPhone. Le PRD doit dire quelles exigences ne se négocient pas et lesquelles acceptent un repli.

8. **Quel est le calendrier du cycle mensuel ? (FR-12, SM-3, UJ-3)**
   Le rappel part le 27 pour le mois suivant. SM-3 vise une validation « avant le 1er du mois suivant », sans dire de quel mois il s'agit. Il me manque la date limite de déclaration et le moment habituel de la publication par rapport à cette date. C'est ce qui permet de savoir si les déclarations faites après la publication, donc les conflits de FR-14, sont l'exception ou la règle.

9. **Que deviennent les abonnements d'un utilisateur qui quitte l'équipe ? (Data and compliance, OQ-1)**
   Le PRD ajoute un abonnement par appareil aux données personnelles, mais ne dit pas quand il est supprimé : quand le compte est supprimé, quand la personne quitte l'équipe, ou après un temps sans usage. Il ne dit pas non plus si l'application doit permettre de les supprimer. La réponse à OQ-1 risque d'imposer des exigences ici, et la version 1 doit les connaître avant sa sortie.
