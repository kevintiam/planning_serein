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

## Codes de statut

- 400 : données invalides, mois terminé pour une déclaration, ou changement de mot de passe refusé.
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
