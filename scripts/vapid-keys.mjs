/**
 * npm run vapid:keys [-- mailto:vous@exemple.org] : génère une paire de clés VAPID (P-256) pour les
 * notifications, avec node:crypto seulement, et affiche les trois variables à déclarer. Rien n'est écrit
 * sur le disque : copiez-les dans .env (développement) et dans Vercel, environnement Production seulement.
 */
import { generateKeyPairSync } from 'node:crypto';

// Contact de l'exploitant exigé par les services push : mailto: ou adresse https, passé en argument.
const subject = process.argv[2] ?? '';
const validSubject = /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subject) || /^https:\/\/\S+$/.test(subject);

// JWK : x, y et d font toujours 32 octets ; la clé publique « brute » est 0x04 ‖ x ‖ y (65 octets).
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const { x, y } = publicKey.export({ format: 'jwk' });
const { d } = privateKey.export({ format: 'jwk' });
const raw = Buffer.concat([Buffer.from([4]), Buffer.from(x, 'base64url'), Buffer.from(y, 'base64url')]);

console.log('# Clés de notification (VAPID). La clé privée est un secret : jamais dans Git ni dans le code.');
console.log('# Vercel : environnement Production seulement (aucune notification en prévisualisation).');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${raw.toString('base64url')}`);
console.log(`VAPID_PRIVATE_KEY=${d}`);
if (!validSubject) console.log('# À remplacer par votre adresse : mailto:… ou https://…');
console.log(`VAPID_SUBJECT=${validSubject ? subject : 'mailto:exploitant@example.org'}`);
console.log('# Gardez les mêmes clés : en changer oblige chaque appareil à réactiver les notifications.');
