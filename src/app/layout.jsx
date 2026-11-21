/** Mise en page racine (App Router) : langue, titre de l'onglet, polices et styles globaux. */
import { Fraunces, Hanken_Grotesk } from 'next/font/google';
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
export const metadata = {
  title: 'Planning Serein',
  description: 'Les disponibilités de chacun, un planning pour tous.',
};
export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
