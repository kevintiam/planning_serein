/**
 * Manifeste de l'application web (servi par Next.js à /manifest.webmanifest, sans session).
 * Il rend Planning Serein installable : Chrome Android propose l'installation et l'écran
 * d'accueil affiche le nom « Planning Serein » et l'icône tirée de public/planing-app.png.
 * Les PNG de public/icons/ sont générés une fois et vérifiés par tests/manifest.test.mjs.
 */
export default function manifest() {
  return {
    // id fixe : l'application installée reste la même si start_url change un jour.
    id: '/',
    name: 'Planning Serein',
    short_name: 'Planning Serein',
    description: 'Les disponibilités de chacun, un planning pour tous.',
    lang: 'fr',
    // /espace redirige selon le rôle, ou vers /connexion sans session.
    start_url: '/espace',
    scope: '/',
    // Plein écran sans barre d'adresse, comme une application.
    display: 'standalone',
    // Couleurs de tokens.css : --paper (écran de lancement) et --forest (barre système).
    background_color: '#f3eee4',
    theme_color: '#1e5443',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      // Même fichier : le symbole tient dans les 57 % centraux, à l'abri du masque d'Android.
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
