/** Smoke HTTP du build : lance et arrête son propre serveur, sans base distante. */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
// Usage : npm run build puis npm run test:http.
// Port fixe et peu courant pour éviter les conflits avec un serveur de dev.
const port = 3187;
const origin = `http://127.0.0.1:${port}`;
const child = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)],
  {
    env: { ...process.env, APP_URL: origin },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
let output = '';
child.stdout.on('data', (chunk) => {
  output += chunk;
});
child.stderr.on('data', (chunk) => {
  output += chunk;
});
try {
  // Attend que le serveur réponde (jusqu’à 40 × 250 ms = 10 s).
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(origin);
      ready = response.ok;
    } catch {
      /* Démarrage en cours. */
    }
    if (ready) break;
    await delay(250);
  }
  assert.ok(ready, 'Le serveur n’a pas démarré : ' + output);
  // En-têtes de sécurité de production : CSP et HSTS en plus des en-têtes de base.
  const home = await fetch(origin + '/');
  const csp = home.headers.get('content-security-policy') ?? '';
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(home.headers.get('strict-transport-security') ?? '', /max-age=\d+/);
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  // Aucun script externe : la CSP (script-src 'self') ne bloque rien dont la page a besoin.
  const homeHtml = await home.text();
  const scripts = [...homeHtml.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length && scripts.every((src) => src.startsWith('/_next/')), scripts.join(', '));
  // Socle PWA : CSP du manifeste et balises d'installation dans la page.
  assert.match(csp, /manifest-src 'self'/);
  assert.match(homeHtml, /<link rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(
    homeHtml,
    /<link rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png" sizes="180x180"/,
  );
  assert.match(homeHtml, /<link rel="icon" href="\/icons\/favicon-32\.png" sizes="32x32"/);
  assert.match(homeHtml, /<meta name="theme-color" content="#1e5443"/);
  // Manifeste et icônes servis sans session (aucun cookie, aucune redirection).
  const manifest = await fetch(origin + '/manifest.webmanifest', { redirect: 'manual' });
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type') ?? '', /^application\/manifest\+json/);
  const app = await manifest.json();
  assert.equal(app.name, 'Planning Serein');
  const iconPaths = [
    ...app.icons.map((icon) => icon.src),
    '/icons/apple-touch-icon.png',
    '/icons/favicon-32.png',
  ];
  for (const path of [...iconPaths, '/favicon.ico']) {
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type') ?? '', /^image\//, path);
  }
  // Polices hébergées par le site (next/font) : préchargées depuis /_next/static/media, rien chez Google.
  assert.match(homeHtml, /<link[^>]+href="\/_next\/static\/media\/[^"]+\.woff2"/);
  assert.doesNotMatch(homeHtml + csp, /fonts\.(googleapis|gstatic)\.com/);
  // Les pages publiques répondent.
  for (const path of ['/', '/connexion', '/inscription']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes('planning'));
  }
  // Les pages protégées redirigent vers la connexion sans session.
  for (const path of ['/admin', '/participant', '/espace']) {
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'), '/connexion');
  }
  assert.equal((await fetch(origin + '/api/auth/me')).status, 401);
  // Une requête venant d'un autre site est refusée (protection CSRF).
  const denied = await fetch(origin + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'https://autre-site.example', 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(denied.status, 403);
  // Un corps invalide est refusé avec 400.
  const invalid = await fetch(origin + '/api/auth/register', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: '{}',
  });
  assert.equal(invalid.status, 400);
  console.log(
    'PASS HTTP : en-têtes de sécurité, manifeste et icônes, pages publiques, redirections, session obligatoire, protection Origin et validation.',
  );
} finally {
  // Arrête toujours le serveur, même si un test échoue.
  child.kill('SIGTERM');
}
