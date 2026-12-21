/** Configuration Node.js standard : fonctionne sur Vercel ou un serveur Node. */

// Vaut true pour « next build » et « next start », false pour « next dev ».
const production = process.env.NODE_ENV === 'production';

/**
 * Politique de sécurité du contenu (CSP) : liste ce que le navigateur a le droit de charger.
 * Un script injecté ne peut ni venir d'un autre site, ni envoyer des données ailleurs (connect-src),
 * ni détourner un formulaire (form-action), ni changer l'adresse de base des liens (base-uri).
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js insère de petits scripts en ligne pour afficher les pages : 'unsafe-inline' est requis
  // sans nonce. Aucun script externe n'est autorisé.
  "script-src 'self' 'unsafe-inline'",
  // Styles et polices servis par le site (next/font héberge Fraunces et Hanken Grotesk).
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  // data: : texture SVG de fond définie dans tokens.css.
  "img-src 'self' data:",
  // Les hooks n'appellent que nos propres routes /api.
  "connect-src 'self'",
  // Manifeste de l'application installable (src/app/manifest.js), servi par le site.
  "manifest-src 'self'",
  // Service worker des notifications (public/sw.js), servi par le site.
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * En-têtes réservés à la production : en développement, Next.js a besoin d'eval et d'un
 * websocket pour le rechargement à chaud, et le site est servi en HTTP.
 */
const productionHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  // HSTS : le navigateur n'utilisera plus que HTTPS pour ce domaine et ses sous-domaines, pendant 2 ans.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const config = {
  // Ne pas annoncer « X-Powered-By: Next.js » (moins d'informations pour un attaquant).
  poweredByHeader: false,
  // En-têtes de sécurité ajoutés à toutes les pages et routes.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Le navigateur ne devine pas le type d'un fichier.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Interdit d'afficher l'app dans une iframe (protection contre le clickjacking).
          { key: 'X-Frame-Options', value: 'DENY' },
          // N'envoie que le domaine (pas l'adresse complète) aux autres sites.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Désactive caméra, micro et géolocalisation, inutiles ici.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          ...(production ? productionHeaders : []),
        ],
      },
      {
        // Service worker : le navigateur revalide /sw.js à chaque vérification (no-cache). Une nouvelle
        // version attend la fermeture des fenêtres qu'il contrôle (pas de skipWaiting, voulu par AD-3).
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};
export default config;
