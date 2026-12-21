# Contrats HTTP

Toutes les réponses sont JSON. En cas d'échec : `{ "error": "Message" }`.
Les sessions sont transmises automatiquement par cookie HttpOnly.
Les mutations (toute méthode autre que GET/HEAD) exigent un en-tête `Origin` égal à
l'origine du site ou à `APP_URL` ; le navigateur le fournit automatiquement.

| Méthode | Route | Accès | Objet / paramètres |
|---|---|---|---|
| POST | `/api/auth/register` | Public avec invitation | name, email, password, invitation |
| POST | `/api/auth/login` | Public | email, password |
| POST | `/api/auth/password` | Public, avec le mot de passe provisoire | email, password (le provisoire), newPassword |
| POST | `/api/auth/logout` | Session éventuelle | objet vide |
| GET | `/api/auth/me` | Connecté | aucun |
| GET | `/api/planning` | Connecté | month=YYYY-MM |
| PUT | `/api/declarations` | Participant | month, days: string[], confirm: boolean |
| GET | `/api/available` | Admin | day=YYYY-MM-DD, start=HH:mm, end=HH:mm |
| POST | `/api/tasks` | Admin | participantId, day, start, end, title |
| DELETE | `/api/tasks` | Admin | id |
| POST | `/api/publish` | Admin | month |
| POST | `/api/invitation` | Admin | objet vide |
| POST | `/api/members/{id}/password` | Admin | objet vide ; `id` = UUID d'un participant de son équipe |
| POST | `/api/push/subscription` | Connecté (tous rôles) | abonnement du navigateur : endpoint, keys.p256dh, keys.auth |
| DELETE | `/api/push/subscription` | Connecté (tous rôles) | endpoint |
| POST | `/api/push/subscription/check` | Connecté (tous rôles) | endpoint |

## Exemple : valider les indisponibilités

```json
{
  "month": "2026-11",
  "days": ["2026-11-02", "2026-11-09"],
  "confirm": true
}
```

L'utilisateur est déduit de la session, pas d'un userId du navigateur.
`days: []` avec `confirm: true` confirme une disponibilité sur tout le mois.
Les années acceptées dans cette version vont de 2000 à 2099.
Un mois terminé (dans tous les fuseaux horaires) est refusé avec 400.

Réponse : `{ "saved": true, "conflict": false }`. `conflict: true` signifie que
la modification rend incompatible une tâche déjà attribuée à ce participant :
le planning du mois repasse alors en brouillon. Sinon, la publication est conservée.

## Exemple : créer une tâche

```json
{
  "participantId": "UUID_DU_PARTICIPANT",
  "day": "2026-11-10",
  "start": "19:00",
  "end": "21:00",
  "title": "Stories"
}
```

L'équipe est déduite de la session. Le serveur revérifie la déclaration,
l'absence et les chevauchements dans une transaction avant l'insertion.
`title` doit faire partie de la liste fixe `src/domain/activities.js` (sinon 400).

## Réinitialisation d'un mot de passe par l'administrateur

`POST /api/members/{id}/password` génère un mot de passe provisoire (16 caractères sans
caractères ambigus, en 4 groupes de 4 séparés par des tirets), marque le compte
(`must_change_password`) et ferme toutes les sessions du participant, dans une même transaction.
Réponse : `{ "password": "K7QM-3TXA-PW9C-HN4E" }`, avec `Cache-Control: no-store`. Seul un
participant de l'équipe de l'administrateur est accepté : une autre équipe, un administrateur,
soi-même ou un identifiant inconnu reçoivent la même réponse 404 « Participant introuvable. ».

Tant que le provisoire n'est pas remplacé, `POST /api/auth/login` répond
`{ "passwordChangeRequired": true }` sans cookie ni session. Le navigateur envoie alors
`POST /api/auth/password` :

```json
{
  "email": "alex@example.org",
  "password": "K7QM-3TXA-PW9C-HN4E",
  "newPassword": "une nouvelle phrase de passe"
}
```

Le serveur revérifie le provisoire, avec les mêmes compteurs que la connexion. En cas de succès,
l'indicateur repasse à faux et la session s'ouvre : même réponse `{ user }` et même cookie que
la connexion. Refus en 400 : nouveau mot de passe de moins de 12 ou de plus de 128 caractères,
identique au provisoire, ou compte sans réinitialisation en attente. La confirmation du nouveau
mot de passe est vérifiée dans le navigateur et n'est pas envoyée.

## Notifications de cet appareil

Ces trois routes posent l'abonnement d'un appareil ; elles n'envoient rien. Toutes leurs réponses,
erreurs comprises, portent `Cache-Control: no-store`. Aucun journal ne contient d'endpoint ni de clé.

`POST /api/push/subscription` reçoit `PushSubscription.toJSON()` du navigateur, après le bouton
« Activer » (jamais sans geste de l'utilisateur) :

```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/…",
  "expirationTime": null,
  "keys": { "p256dh": "BNcR…(65 octets en base64url)", "auth": "tBHI…(16 octets en base64url)" }
}
```

L'abonnement est refusé en 400 « Abonnement aux notifications invalide. », sans rien écrire, si
l'endpoint n'est pas en `https:`, dépasse 2048 caractères, porte un port ou des identifiants, ou n'est
pas sur un service push connu (hôte égal à, ou finissant par, `fcm.googleapis.com`,
`android.googleapis.com`, `push.services.mozilla.com`, `push.apple.com` ou `notify.windows.com`),
si `p256dh` ne fait pas 65 octets ou `auth` 16 octets en base64url, ou si le JSON est illisible.
Réponse : `{ "active": true }`. Un endpoint déjà connu, même d'un autre compte, est rattaché au compte
connecté avec les nouvelles clés (nouvelle activation).

`DELETE /api/push/subscription` (`{ "endpoint": "…" }`) supprime la ligne de cet endpoint pour le compte
connecté seulement ; la ligne d'un autre compte n'est jamais touchée. Réponse : `{ "active": false }`,
même s'il n'y avait rien à supprimer.

`POST /api/push/subscription/check` (`{ "endpoint": "…" }`) rapproche l'abonnement du navigateur du compte
connecté, à chaque chargement de l'espace. Il ne crée jamais de ligne :
- ligne du compte connecté : `{ "active": true }`, rien n'est écrit ;
- ligne d'un autre compte : elle est supprimée, `{ "active": false, "replaced": true }` (l'activation est proposée) ;
- aucune ligne : `{ "active": false }`.

## Codes de statut

- 400 : données invalides (abonnement aux notifications compris), mois terminé pour une déclaration,
  ou changement de mot de passe refusé.
- 401 : session absente ou identifiants incorrects.
- 403 : rôle ou origine refusé.
- 404 : tâche ou participant introuvable dans l'équipe.
- 409 : affectation incompatible, publication bloquée par un conflit, ou inscription déjà existante.
- 429 : trop de tentatives d'authentification (connexion et changement du mot de passe provisoire,
  compteurs communs : 10 par courriel et 100 par IP en 15 minutes).
- 500 : erreur technique masquée au client.

Le code d'invitation retourné lors d'une rotation, comme le mot de passe provisoire d'une
réinitialisation, doit être copié à ce moment-là. Ni l'un ni l'autre n'est récupérable en clair
depuis la base.
