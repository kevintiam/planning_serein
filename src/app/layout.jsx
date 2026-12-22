/** Mise en page racine (App Router) : langue, titre et icônes, viewport, polices et styles globaux. */
import { Fraunces, Hanken_Grotesk } from 'next/font/google';
import InstallPromptCapture from '../components/InstallPromptCapture.jsx';
import './globals.css';

// Polices téléchargées au moment du build et servies par le site lui-même (/_next/static/media) :
// aucune requête vers Google pendant la visite, et la CSP reste limitée au site.
// Chaque police expose une variable CSS, reprise par --display et --body dans tokens.css.

// Fraunces : titres. Axes SOFT et opsz utilisés par font-variation-settings (tokens.css), italique compris.
const display = Fraunces({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['SOFT', 'opsz'],
  display: 'swap',
  variable: '--font-display',
});

// Hanken Grotesk : texte courant.
const body = Hanken_Grotesk({ subsets: ['latin'], display: 'swap', variable: '--font-body' });

// Titre et description de l'onglet du navigateur et des moteurs de recherche.
// Le lien vers le manifeste (src/app/manifest.js) est ajouté par Next.js.
export const metadata = {
  title: 'Planning Serein',
  description: 'Les disponibilités de chacun, un planning pour tous.',
  icons: {
    // Icône d'onglet : symbole de logo-web.png. L'icône 192 de l'application est dans le manifeste.
    icon: [{ url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    // Icône de l'écran d'accueil de l'iPhone : Safari la préfère aux icônes du manifeste.
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  // Nom affiché sous l'icône sur iPhone.
  appleWebApp: { title: 'Planning Serein' },
};

// Viewport mobile : largeur de l'appareil, zoom laissé libre ; themeColor colore la barre d'Android.
// viewportFit « cover » : la page occupe tout l'écran de l'iPhone, et env(safe-area-inset-*) donne
// les marges de la barre d'accueil et de l'encoche (bottom-bar.css, tokens.css, sidebar.css).
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1e5443',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable}`}>
      <body>
        {/* Invite d'installation d'Android captée pour tout le document ; affichée dans l'espace connecté. */}
        <InstallPromptCapture />
        {children}
      </body>
    </html>
  );
}
