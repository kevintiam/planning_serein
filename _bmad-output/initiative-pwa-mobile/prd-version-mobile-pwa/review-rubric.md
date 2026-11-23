# Revue par la grille : PRD « Version mobile PWA » (v1.1.0)

Grille : `rubric-planning.md`. Modèle : `.template.md` (altitude initiative, plafond d'environ 3 000 mots). Journal : `.memlog.md`, lu jusqu'à la ligne 84.

**Verdict.** Le PRD est solide et presque prêt pour Sofia : il ne contient ni contradiction bloquante ni décision inventée, mais trois points sont à régler avant de le figer : le conflit silencieux en version 1, l'appareil partagé, sur lequel le PRD s'écarte de la recherche sans le dire, et le sort des écrans de l'administrateur en version 1.

Aucun constat critique. Trois hauts, six moyens, douze bas, plus dix points à renvoyer aux niveaux inférieurs.

---

## Constats, du plus grave au moins grave

### H1. Haute : en version 1, une déclaration en conflit masque le planning à tous, et personne n'est prévenu
- **Où :** MVP scope (dernier paragraphe), FR-14, UJ-2.
- **Critère :** périmètre honnête (risque connu), prêt à décider.
- **Problème :** dans le code actuel, une déclaration qui crée un conflit remet le mois publié en brouillon (`src/app/api/declarations/route.js:97`, `markDraft`). Les participants ne voient alors plus le planning, et sa publication reste bloquée tant que le conflit dure (`src/components/Workspace.jsx:64`). Le MVP écrit seulement qu'« un planning retouché redevient invisible ». C'est ce que l'utilisateur a accepté (journal, l. 57), mais il pensait aux retouches de l'administrateur. Or l'alerte de conflit (FR-14) n'arrive qu'en version 2, alors que la version 1 rend la déclaration plus facile et plus fréquente (« à n'importe quel moment »). La version 1 multiplie donc le cas que UJ-3 veut supprimer : un planning qui disparaît pour tout le monde sans que l'administrateur le sache. Un participant qui touche une notification de publication peut tomber sur un planning vide.
- **Correction minimale :** ajouter une phrase dans MVP scope : « En version 1, une déclaration en conflit masque aussi le planning publié à tous les participants, sans alerte à l'administrateur (FR-14 arrive en version 2). » Puis la faire confirmer par l'utilisateur. Avancer FR-14 en version 1 changerait le périmètre : c'est une question à lui poser, pas une correction à faire ici.

### H2. Haute : sur l'appareil partagé, la règle de consentement n'est pas écrite, et le PRD contredit la recherche sans le signaler
- **Où :** FR-17, le glossaire (« Abonnement aux notifications »), la décision « Les notifications continuent après une déconnexion ».
- **Critère :** utilisable en aval, périmètre honnête.
- **Problème :** le glossaire définit l'abonnement comme « l'accord d'un utilisateur » pour un appareil donné. FR-17 dit que l'appareil reçoit les notifications du nouveau compte, sans dire si celui-ci doit d'abord donner son accord. Le journal (l. 80) ne retient que « le nouveau compte ». De son côté, la recherche technique, que l'architecte lira, recommande l'inverse : désabonner à la déconnexion et ne jamais faire passer un abonnement d'un compte à un autre sans le dire (R2, §3 « Déconnexion », recommandation 4). Le choix de l'utilisateur ne figure que dans « Decisions ». Faute d'une ligne qui l'impose, l'architecture suivra la recherche, ou bien abonnera en silence le nouveau compte. Cela touche OQ-1, encore ouverte : les alertes de conflit nomment des participants.
- **Correction minimale :** (a) une demi-phrase dans FR-17, à faire trancher par l'utilisateur : le nouveau compte reçoit-il les notifications d'emblée, ou seulement après les avoir activées ? (b) Écrire la décision sur la déconnexion comme une règle, ou comme une phrase de FR-17 : « La déconnexion ne coupe pas les notifications de l'appareil ; ce choix s'écarte volontairement de la recommandation de la recherche technique. »

### H3. Haute : les écrans de l'administrateur en version 1 sont sans statut, et RULE-6 contredit le découpage en versions
- **Où :** RULE-6, RULE-7, FR-5, MVP scope.
- **Critère :** utilisable en aval, vérifiable.
- **Problème :** RULE-6 (44 × 44 px) s'applique à « tout élément » sur téléphone, sans préciser la version. Or le planning de l'administrateur sur téléphone n'arrive qu'en version 2 (FR-8). Lue à la lettre, RULE-6 n'est donc pas tenue par la version 1. RULE-7 parle des « écrans de la version 1 » sans les nommer. Dès la version 1, FR-5 donne à l'administrateur une barre du bas qui mène à « Planning mensuel », qui n'est pas adapté (700 px au minimum), et à « Mon équipe », un tableau sans adaptation (R1, §2 « Tableau de l'équipe »). Aucune exigence et aucune version ne couvrent « Mon équipe » sur téléphone. Le journal (l. 38) ne parle que du planning.
- **Correction minimale :** limiter RULE-6 comme RULE-7, aux écrans adaptés par chaque version. Ajouter une ligne dans MVP scope qui dit quelle version couvre « Mon équipe » sur téléphone, ou qu'aucune ne la couvre. C'est à l'utilisateur de le dire.

### M1. Moyenne : la décision sur la session sous-estime le coût accepté
- **Où :** la première ligne de « Decisions » et le second contre-indicateur (« Success metrics »).
- **Critère :** prêt à décider.
- **Problème :** les deux parlent de « reconnexion hebdomadaire » ou « chaque semaine ». Depuis la réconciliation 1 (journal, l. 73), le coût accepté est différent : un participant qui n'ouvre l'application qu'en fin de mois se reconnecte presque à chaque fois, et les sessions longues de 30 ou 90 jours ont été écartées. UJ-1 le dit bien, mais la décision et le contre-indicateur décrivent encore l'état d'avant.
- **Correction minimale :** « Session fixe de 7 jours conservée, même si un participant qui n'ouvre l'application qu'en fin de mois se reconnecte presque à chaque fois ; sessions renouvelées ou longues (30 ou 90 jours) écartées. » Pour le contre-indicateur : « les plaintes sur la reconnexion ».

### M2. Moyenne : un refus de l'utilisateur n'est écrit nulle part, et « Android » n'a pas de navigateur de référence
- **Où :** Non-goals, Decisions, FR-1, FR-3, FR-15, RULE-9.
- **Critère :** périmètre honnête, vérifiable.
- **Problème :** l'utilisateur a refusé toute aide à l'installation sur les navigateurs Android qui n'offrent pas de bouton (journal, l. 76). Seule la formulation de FR-2 le laisse deviner, si bien qu'une epic pourra réinventer cette aide. Par ailleurs, la recherche n'établit le bouton, le plein écran et la session partagée que pour Chrome (R2, §1 et §4 « Cookies dans l'app installée »). Sans navigateur de référence, FR-1 et FR-3 ne se vérifient pas « sur Android », et la cible « tous » de SM-1 est en danger si un participant utilise Firefox.
- **Correction minimale :** ajouter un non-objectif : « Pas d'aide à l'installation sur les navigateurs Android sans bouton. » Puis demander à l'utilisateur quel navigateur l'équipe utilise sur Android. Selon sa réponse, écrire « Android (Chrome) » dans FR-1, FR-3, FR-15 et RULE-9, ou ouvrir une OQ-6 dont il est responsable.

### M3. Moyenne : RULE-8 oublie l'alerte de conflit
- **Où :** RULE-8.
- **Critère :** vérifiable.
- **Problème :** le délai de 5 minutes ne vaut qu'« après la publication » ou « après 9 h ». L'alerte de conflit (FR-14) n'a pas de seuil. De plus, « arrive » dépend des services d'Apple et de Google, dont « Integrations and operations » dit que ce sont eux qui livrent.
- **Correction minimale :** écrire « après l'événement qui la déclenche (publication, déclaration en conflit, 9 h le 27) », à confirmer par l'utilisateur, puisque cela étend une règle qu'il a acceptée. Ajouter que le délai se mesure lors des essais de RULE-9.

### M4. Moyenne : OQ-3 confie à l'architecture des choix qui reviennent à l'utilisateur
- **Où :** OQ-3.
- **Critère :** périmètre honnête (les questions ouvertes doivent correspondre à l'enjeu).
- **Problème :** RULE-10 répond déjà au principe : on relance, quitte à envoyer un doublon. La réconciliation (point 5) a relevé deux autres arbitrages de produit, qui n'ont pas été tranchés : jusqu'à quand un rappel du 27 manqué vaut-il encore d'être envoyé, et l'administrateur doit-il savoir qu'un envoi n'est pas parti ? Le journal (l. 81) n'enregistre que le choix du doublon.
- **Correction minimale :** réécrire OQ-3 pour qu'elle cite RULE-10 et ne laisse au porteur du projet que ces deux choix. Les moyens d'y répondre vont à l'architecture.

### M5. Moyenne : SM-4, l'objectif principal, n'a pas de fenêtre de mesure et cite des mots qui ne sont pas dans le journal
- **Où :** SM-4. Aussi OQ-4.
- **Critère :** vérifiable, mérité.
- **Problème :** SM-1 et SM-2 se lisent « un mois après la sortie ». SM-4 n'a ni fenêtre d'observation ni valeur de départ. Le libellé cite « je ne retrouve pas le lien », des mots absents du journal ; l'utilisateur a dit « aller rechercher le lien pour se connecter » (l. 15). OQ-4 cite de même « application pro », alors que l'utilisateur a dit « comme une application développée par des professionnels » (l. 13). Le fond figure bien dans le journal, seule la formulation est inventée : la gravité reste moyenne.
- **Correction minimale :** demander à l'utilisateur la fenêtre d'observation, par exemple le premier cycle mensuel complet après la sortie de la version 1. Reprendre ses mots exacts entre guillemets, ou retirer les guillemets.

### M6. Moyenne : FR-6 ne dit pas si le défilement vertical est permis
- **Où :** FR-6. Voir aussi UJ-1 (étape 3) et la Vision (« tout tient dans l'écran »).
- **Critère :** vérifiable.
- **Problème :** « le mois entier visible » peut se lire « sans aucun défilement ». Il faudrait alors une hauteur d'écran de référence, que le PRD ne donne pas. FR-7 et FR-8 n'interdisent, eux, que le défilement horizontal. Deux personnes qui testent FR-6 peuvent arriver à des verdicts opposés.
- **Correction minimale :** soit aligner FR-6 sur FR-7 (« sans aucun défilement horizontal »), soit fixer une hauteur de référence, par exemple 360 × 640 px, si l'utilisateur veut vraiment que tout le mois tienne à l'écran.

### B1. Basse : une phrase cassée dans UJ-2, un double signe dans UJ-3
- **Où :** UJ-2, étape 2 ; UJ-3, phrase d'entrée.
- **Problème :** dans UJ-2, un séparateur manque avant « L'administrateur », et la phrase finit par « .. ». Elle dit aussi « Tous les utilisateurs reçoivent », puis « L'administrateur […] ne la reçoit pas ». Dans UJ-3, « (prénom donné pour le récit),, » porte deux virgules.
- **Correction :** « Tous les utilisateurs, sauf l'administrateur qui en est l'auteur, reçoivent « Le planning de décembre a été mis à jour » ; pour une première publication, « Le planning de décembre est publié ». » Retirer la virgule en trop dans UJ-3.

### B2. Basse : UJ-2 mêle la version 1 et la version 2
- **Où :** UJ-2, étape 1.
- **Problème :** « Alex voyait toujours la dernière version publiée » décrit FR-9, qui n'arrive qu'en version 2, alors que le reste du parcours est en version 1.
- **Correction :** ajouter « (version 2 ; en version 1, le planning est masqué pendant les retouches, voir MVP scope) ».

### B3. Basse : quelques termes ne suivent pas le glossaire
- **Où :** RULE-2, UJ-1 (« Variante »), RULE-5, FR-14, Data and compliance, OQ-5, le glossaire.
- **Problème :**
  - « retrait de publication » (RULE-2), « repasse en brouillon » et « retouché » désignent le même passage, qui n'est défini nulle part ;
  - « touche les disponibilités » (UJ-1) va contre le terme « Indisponibilité » du glossaire ; l'onglet s'appelle « Mes disponibilités » ;
  - RULE-5 dit « notifications de planning », le glossaire « notification de publication » ;
  - « le prénom du participant » (RULE-5, UJ-3), « nomme le participant » (FR-14) et « nom » (Data) se contredisent, alors que le compte n'a qu'un seul champ de nom (R1, §4 `getUserFromToken`) ;
  - « opérateur » (OQ-5) n'est pas défini ;
  - FR-17 implique qu'un appareil n'est abonné que pour un compte à la fois, ce que le glossaire ne dit pas.
- **Correction :** définir « Retrait de publication », ou s'en tenir à « repasse en brouillon ». Citer le libellé « Mes disponibilités ». Écrire « notification de publication ». Choisir entre « nom » et « prénom ». Écrire « le porteur du projet » au lieu d'« opérateur », si c'est bien lui. Ajouter au glossaire qu'un appareil n'est abonné que pour un seul compte à la fois.

### B4. Basse : Change boundary est incomplète et se contredit sur un point
- **Où :** Change boundary.
- **Problème :** « S'ajoute » cite « FR-10 à FR-15 » et laisse de côté FR-16 et FR-17. « Reste tel quel : l'usage dans le navigateur […] sur téléphone » contredit « Change : sur téléphone, la barre d'icônes […] remplace la rangée d'onglets », puisque la barre apparaît aussi dans le navigateur.
- **Correction :** écrire « FR-10 à FR-15, FR-17 » et ajouter FR-16 sous « Change ». Remplacer par « L'usage dans le navigateur reste possible, sur ordinateur comme sur téléphone (RULE-3) ».

### B5. Basse : RULE-6 décrit mal l'état actuel
- **Où :** RULE-6.
- **Problème :** « entre 32 et 40 px » n'est pas exact : « Retirer » est un simple lien texte de 12 px, sans marge (R1, §2).
- **Correction :** « Aujourd'hui, la plupart mesurent entre 32 et 40 px, et « Retirer » n'est qu'un lien texte. »

### B6. Basse : quelques mots vagues
- **Où :** FR-8 (« comme sur ordinateur »), FR-10 (« d'un geste », alors que UJ-4 décrit deux touchers), RULE-10 (« mieux vaut »), SM-3 (« avant le 1er du mois suivant »).
- **Correction :** écrire « avec les mêmes actions que sur ordinateur » ; « d'un bouton » ; « un envoi en échec est relancé, même au risque d'un doublon » ; « avant le 1er du mois déclaré ».

### B7. Basse : OQ-2 est imprécise sur le bogue et cite trop peu d'exigences
- **Où :** OQ-2.
- **Problème :** « Un bogue d'iOS 27.2.1 » : il s'agit du bogue WebKit 268797, ouvert depuis 2024 et signalé encore reproductible sous iOS 27.2.1 le 13 novembre 2026 (R2). La ligne « Concerne » oublie FR-4, FR-14, UJ-2 et UJ-3, qui passent tous par le toucher d'une notification.
- **Correction :** préciser l'identité du bogue et compléter la ligne « Concerne ».

### B8. Basse : Integrations and operations contient une liste incomplète et une déduction non marquée
- **Où :** Integrations and operations.
- **Problème :** la liste des services de notification oublie Microsoft, pour Edge sur ordinateur (R2, tableau des plateformes). « Chez l'hébergeur » présuppose un choix d'architecture. « Hébergement et base de données : inchangés » est une déduction : le journal ne contient aucune décision à ce sujet.
- **Correction :** écrire « notamment » ou ajouter Microsoft. Écrire « suppose un déclenchement planifié ». Écrire « aujourd'hui Vercel et Neon ; l'initiative ne prévoit pas d'en changer [ASSUMPTION] », ou le faire confirmer.

### B9. Basse : la mesure des indicateurs est généralisée au-delà du journal
- **Où :** Success metrics, deuxième paragraphe.
- **Problème :** « Le porteur du projet mesure lui-même ces indicateurs » vaut pour les quatre indicateurs. Le journal (l. 82) ne le dit que de SM-1 et SM-2.
- **Correction :** écrire « SM-1 et SM-2 » et demander à l'utilisateur comment il lira SM-3 et SM-4.

### B10. Basse : l'hypothèse sur l'administrateur n'est marquée qu'à un endroit
- **Où :** UJ-1, étape 1, face à FR-12 et au glossaire.
- **Problème :** « l'administrateur ne reçoit pas le rappel » est marqué [ASSUMPTION] dans UJ-1. FR-12 et le glossaire, que l'utilisateur a validés (l. 43 : « à tous les participants » ; « Il ne déclare pas »), l'énoncent pourtant comme un fait.
- **Correction :** soit retirer la marque, si la validation du glossaire vaut confirmation, soit poser la question en une ligne à l'utilisateur avant de figer le PRD.

### B11. Basse : le document dépasse son plafond, par des redites
- **Où :** tout le document.
- **Problème :** il compte environ 3 260 mots hors balisage (3 524 au total), pour un plafond d'environ 3 000. Les parcours en prennent 775. « Decisions » (165 mots) répète RULE-1, RULE-2, FR-9, FR-10, FR-12, le MVP et les non-objectifs. « Change boundary » (189 mots) répète les exigences. « Minimisation » répète RULE-5.
- **Correction :** réduire chaque décision à l'option écartée et à sa raison, en renvoyant à l'id. Supprimer la ligne « Minimisation ». Alléger les lignes « Le moment où il y gagne » et « Où » qui répètent la Vision. Cela suffit pour revenir sous le plafond.

### B12. Basse : quelques détails de forme
- **Où :** Decisions, Vision, l'ordre des ids.
- **Problème :**
  - la décision « Pas d'indication de changements non publiés » ne dit ni ce que cette indication aurait fait, ni qu'elle a été refusée par l'utilisateur ;
  - « prêt à suivre sa croissance » (Vision) ne s'appuie sur aucune capacité ; l'utilisateur a accepté la Vision telle quelle (l. 41), elle reste donc, simple remarque ;
  - FR-16 est rangée entre FR-7 et FR-8, et RULE-10 vient avant RULE-9 ; c'est sans conséquence, les ids restant stables ;
  - la table des matières est vide, ce qui est prévu pour l'étape 6 et n'est pas compté ici.
- **Correction :** écrire « … (proposée pour que l'administrateur voie ce qu'il n'a pas encore publié), refusée par l'utilisateur ». Ranger RULE-9 avant RULE-10.

---

## À renvoyer (ce n'est pas une correction ici)

Ces points ajouteraient du détail d'un niveau inférieur :

- **FR-14 → epic « Envoi des notifications ».** Qu'est-ce qui déclenche l'alerte : l'enregistrement d'un brouillon ou la validation ? Une alerte par jour en conflit, ou une par déclaration ? Comment éviter une rafale d'alertes ?
- **FR-10 → epic « Abonnement aux notifications ».** Que montre l'explication à l'administrateur ? Il ne reçoit ni le rappel ni ses propres publications, et en version 1 il ne reçoit rien du tout.
- **FR-2 → epic « Application installable ».** Sur iPhone, Safari ne sait pas que l'application est installée : où l'aide cesse-t-elle d'apparaître ?
- **FR-16 → epic « Navigation et écrans adaptés au téléphone ».** Quelles erreurs proposent « réessayer » ? Un mauvais mot de passe, par exemple ?
- **FR-15 sur ordinateur → epic 5 et plan d'essai.** « Application fermée » veut dire onglet fermé : le navigateur doit rester lancé.
- **Abonnement qui expire sans prévenir → architecture.** La recherche demande de le vérifier à chaque visite (R2, §3 « Expiration »).
- **9 h à Ottawa → architecture.** Un déclenchement planifié en UTC doit tenir compte de l'heure d'été.
- **Abonnements d'un participant qui quitte l'équipe → architecture, avec OQ-1.** Combien de temps les garde-t-on, et quand les supprime-t-on ?
- **FR-9 → architecture.** Il faut stocker la version publiée et reprendre les plannings existants (« Ne doit pas changer »).
- **FR-17 → architecture, après la réponse de l'utilisateur à H2.** Comment reconnaît-on qu'un appareil est abonné, d'un compte à l'autre ?

---

## La grille, critère par critère

| Critère | Note | En bref |
|---|---|---|
| 1. Prêt à décider | correct | La thèse est claire (SM-4 et la Vision) et les décisions citent leurs alternatives. Mais le compromis sur la session décrit l'état d'avant (M1), et la conséquence d'un conflit en version 1 n'est pas dite (H1). |
| 2. Mérité | correct | Ni personas décoratives ni liste d'exigences générique : les règles ont des seuils. Il reste des redites (B11), une formule de Vision générique (B12) et deux citations reformulées (M5). |
| 3. Vérifiable | correct | La plupart des exigences et des règles se vérifient. Les manques : FR-6 (M6), « Android » (M2), RULE-8 (M3), la fenêtre de SM-4 (M5) et quelques mots vagues (B6). |
| 4. Périmètre honnête | correct | Six non-objectifs, deux hypothèses marquées, cinq questions ouvertes avec responsable, échéance et portée. Mais un refus de l'utilisateur n'est pas écrit (M2), un risque de la version 1 n'est pas nommé (H1), OQ-3 a le mauvais responsable (M4), et une déduction n'est pas marquée (B8). |
| 5. Utilisable en aval | mince | Les ids se résolvent tous. Mais les écrans de l'administrateur n'ont pas de statut en version 1 (H3), FR-17 contredit la recherche sans le dire (H2), quelques termes flottent (B3) et le document dépasse son plafond (B11). |

## Le « done when » du modèle

- **Chaque exigence est vérifiable à son altitude et se rattache à un parcours ou à un besoin :** oui, sauf FR-6 (M6) et FR-17 (H2). FR-17 se rattache à un besoin, le téléphone partagé, et non à un parcours ; cela suffit.
- **Chaque étape de parcours qui demande le produit a son exigence :** oui. L'échec d'UJ-1 (mot de passe oublié) reste en OQ-5, ce qui est voulu.
- **Les non-objectifs et le hors-périmètre sont explicites :** en partie. Il manque le refus de l'aide sur Android (M2) et le sort de « Mon équipe » (H3).
- **Les indicateurs ont leurs contre-indicateurs :** oui, mais l'un d'eux décrit l'état d'avant (M1).
- **La forme convient au produit :** oui. L'entrée par parcours a été choisie par l'utilisateur (l. 24) ; les parcours sont lourds (24 % du texte), mais justifiés par deux rôles.
- **L'utilisateur se souvient de chaque décision, et rien n'a été inventé pour remplir une section :** presque. Trois écarts : des formulations entre guillemets absentes du journal (M5), le mot « inchangés » (B8) et une mesure généralisée (B9). La conséquence d'un conflit en version 1 n'a pas été soumise telle quelle (H1).
