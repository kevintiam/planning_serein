# Digest — verifier — refs 1 à 16 (Q1) @ d8094b8

Tout a été ouvert par git au commit, sans toucher aux chemins exclus. Les 16 refs sont verified : aucune n'est disputed ni overturned. Quatre citations sont réancrées sur d'autres lignes (refs [9], [14] partie prisma.js, [15], [16]) ; aucune ne change le fond.

- ref=[1] `src/app/layout.jsx:28 (RootLayout) @ d8094b8` — verified. La ligne 28 contient `<html lang="fr" className={`${display.variable} ${body.variable}`}>`. RootLayout est déclaré ligne 26.
- ref=[2] `src/app/layout.jsx:22-25 (metadata) @ d8094b8` — verified. `title: 'Planning Serein'` et `description: 'Les disponibilités de chacun, un planning pour tous.'`.
- ref=[3] `src/app/layout.jsx:10-16 (display) @ d8094b8` — verified. `Fraunces({ subsets: ['latin'], style: ['normal', 'italic'], axes: ['SOFT', 'opsz'], display: 'swap', variable: '--font-display' })`, importé ligne 2 depuis `next/font/google`.
- ref=[4] `src/app/layout.jsx:19 (body) @ d8094b8` — verified. `Hanken_Grotesk({ subsets: ['latin'], display: 'swap', variable: '--font-body' })`.
- ref=[5] `src/app/globals.css:3-10 (@import) @ d8094b8` — verified. Les 8 `@import './styles/*.css'` sont dans l'ordre tokens, controls, auth, sidebar, layout, calendar, panels, responsive. L'en-tête (lignes 1-2) dit que c'est le point d'entrée des styles.
- ref=[6] `git ls-tree d8094b8` (racine) — verified. La racine contient seulement .env.example, .gitignore, README.md, docs/, jsconfig.json, next.config.mjs, package-lock.json, package.json, prettier.config.mjs, prisma.config.ts, prisma/, scripts/, src/, tests/ et les chemins exclus. Ni `public/`, ni `vercel.json`, ni `.nvmrc`, ni `.node-version`, ni `Dockerfile`. Une recherche récursive dans tout l'arbre n'en trouve pas non plus.
- ref=[7] `src/components/Sidebar.jsx:36-38 (Sidebar) @ d8094b8` — verified. `<a href="/espace" className="brand">`, puis `<i className="brand-mark" aria-hidden="true" />` et le texte `planning<span>serein</span>`. Sidebar est déclaré ligne 33.
  - Dans `src/components/`, `git grep` ne trouve ni `<img`, ni `next/image`, ni `backgroundImage`, ni fichier .png/.svg/.jpg/.webp/.ico/.gif. Les seuls `href` pointent vers des routes (`/`, `/espace`, `/connexion`, `/inscription`).
  - Les icônes d'onglets (`NavIcon`, lignes 11-25) sont des `<svg>` dessinés en ligne ; aucun fichier n'est référencé.
  - `src/components/AuthForm.jsx:32-35` dessine la même marque, de la même façon.
- ref=[8] `package.json:7-9 (engines) @ d8094b8` — verified. `"node": ">=22.13.0"` est à la ligne 8.
- ref=[9] `package.json:10-25 (scripts) @ d8094b8` — verified. `dev` = `next dev` (l.11), `build` = `prisma generate && next build` (l.12), `start` = `next start` (l.13), `postinstall` = `prisma generate` (l.25).
- ref=[10] `package.json:28-38 (dependencies) @ d8094b8` — verified. `next` 16.4.5 (l.34), `react` 19.3.1 (l.36), `react-dom` 19.3.1 (l.37), `@prisma/client` 7.10.1 (l.31), `@prisma/adapter-pg` 7.10.1 (l.30). Versions exactes, sans `^`.
- ref=[11] `next.config.mjs:1 (config) @ d8094b8` — verified. Ligne 1 : `/** Configuration Node.js standard : fonctionne sur Vercel ou un serveur Node. */`. L'objet `config` (lignes 39-61) n'a que `poweredByHeader: false` et `headers()` ; ni `output`, ni `images`, ni `env`.
- ref=[12] `src/app/api/auth/login/route.js:12 (runtime) @ d8094b8` — verified. 10 fichiers `route.js` sous `src/app/api` : auth/login:12, auth/logout:6, auth/me:6, auth/register:11, available:8, declarations:16, invitation:7, planning:11, publish:9, tasks:10. Chacun contient `export const runtime = 'nodejs';`.
- ref=[13] `.env.example:3 (DATABASE_URL) @ d8094b8`, `.env.example:5 (DATABASE_URL_UNPOOLED) @ d8094b8`, `.env.example:7 (APP_URL) @ d8094b8` — verified. Ce sont les trois seules variables du fichier ; les deux URL sont des modèles Neon avec `YOUR-ENDPOINT`.
- ref=[14] `src/lib/prisma.js:15-17 (createClient) @ d8094b8` ; `src/proxy.js:18 (proxy) @ d8094b8` ; `next.config.mjs:4 (production) @ d8094b8` ; `src/lib/auth.js:32 (cookieOptions) @ d8094b8` — verified.
  - Correction de lignes : `DATABASE_URL` est lu ligne 15, la ligne 16 est un commentaire, `Number(process.env.DATABASE_POOL_MAX) || 5` est ligne 17.
  - proxy.js:18 est `if (process.env.APP_URL) allowed.push(...)` : APP_URL est bien facultative.
  - Complément : `src/lib/prisma.js:27` lit aussi NODE_ENV, que la claim ne mentionne pas. Aucun autre `process.env` dans `src/`.
- ref=[15] `prisma.config.ts:4-11 (defineConfig) @ d8094b8` ; `scripts/environment.mjs:5-11 (scriptPrisma) @ d8094b8` — verified.
  - `dotenv.config({ path: '.env', quiet: true })` est ligne 4 ; `defineConfig({` commence ligne 5 et contient `url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL` ligne 11.
  - environment.mjs charge `.env` au niveau du module (l.5) ; `scriptPrisma()` (l.10) prend `DATABASE_URL_UNPOOLED || DATABASE_URL` (l.11).
  - `scripts/create-admin.mjs:3` et `scripts/reset-password.mjs:3` importent `scriptPrisma` depuis `./environment.mjs`.
- ref=[16] `tests/alias.mjs:7-11 (registerHooks) @ d8094b8` — verified. Ligne 7 : `import { registerHooks } from 'node:module';`. Ligne 11 : appel à `registerHooks({ resolve(...) })`. Dans `tests/`, `git grep` ne trouve aucune version de Node (`process.version`, `engines`, `>=`, numéro de version).
