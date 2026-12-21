/**
 * @module lib/validation
 * @description Validateurs des données reçues par les routes API et les scripts.
 * Chaque fonction renvoie true si la valeur est valide, false sinon.
 */

/** Courriel au format valide, 254 caractères max (à passer déjà en minuscules et sans espaces). */
export const isValidEmail = (email) =>
  typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Mot de passe de 12 à 128 caractères. */
export const isValidPassword = (password) =>
  typeof password === 'string' && password.length >= 12 && password.length <= 128;

/** Texte (nom, titre…) de `min` à `max` caractères, à passer déjà sans espaces autour. */
export const isValidText = (text, min = 2, max = 100) =>
  typeof text === 'string' && text.length >= min && text.length <= max;

/** Date « AAAA-MM-JJ » qui existe vraiment (refuse par exemple le 31 février). */
export const isValidDate = (date) => {
  if (typeof date !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(date)) return false;
  // On relit la date : « 2026-02-31 » deviendrait le 3 mars, donc on la refuse.
  const parsed = new Date(`${date}T12:00:00Z`);
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

/** Mois « AAAA-MM » (entre 2000 et 2099) : défini dans le domaine, partagé avec le navigateur (adresses). */
export { isValidMonth } from '../domain/calendar.js';

/** Heure « HH:MM » sur 24 heures. */
export const isValidTime = (time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/** Identifiant UUID (format des clés primaires Prisma). */
export const isValidUuid = (id) =>
  typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/**
 * Services push reconnus (Google, Mozilla, Apple, Microsoft), comparés par suffixe d'hôte. Le serveur
 * n'enverra qu'à ces services : un compte ne peut pas lui faire appeler une adresse arbitraire.
 */
const PUSH_SERVICES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.services.mozilla.com',
  'push.apple.com',
  'notify.windows.com',
];

/** Endpoint d'abonnement : https, 2048 caractères max, sans espace, sur un service push reconnu. */
export const isValidPushEndpoint = (endpoint) => {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  if (!/^https:\/\/\S+$/.test(endpoint)) return false;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  // Ni identifiants ni port explicite : seulement l'adresse publique du service.
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return PUSH_SERVICES.some((host) => url.hostname === host || url.hostname.endsWith('.' + host));
};

/** Clé en base64url (remplissage « = » toléré) qui décode exactement `bytes` octets, sans bits parasites. */
const isBase64UrlKey = (value, bytes) => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+={0,2}$/.test(value)) return false;
  const raw = value.replace(/=+$/, '');
  const decoded = Buffer.from(raw, 'base64url');
  return decoded.length === bytes && decoded.toString('base64url') === raw;
};

/**
 * Abonnement envoyé par le navigateur (PushSubscription.toJSON()) : endpoint valide,
 * clé p256dh de 65 octets et secret auth de 16 octets, en base64url.
 */
export const isValidPushSubscription = (subscription) => {
  const { endpoint, keys } = subscription ?? {};
  return isValidPushEndpoint(endpoint) && isBase64UrlKey(keys?.p256dh, 65) && isBase64UrlKey(keys?.auth, 16);
};

/** Lit une chaîne et retire les espaces autour ; renvoie '' si ce n'est pas une chaîne. */
export const cleanText = (value) => (typeof value === 'string' ? value.trim() : '');
