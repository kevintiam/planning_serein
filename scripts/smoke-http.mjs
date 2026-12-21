/** Smoke HTTP du build : lance et arrête son propre serveur, sans base distante. */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { currentMonth } from '../src/domain/calendar.js';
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
  // Service worker des notifications : servi sans session, en JavaScript, revalidé à chaque fois,
  // autorisé par la CSP, et limité à l'affichage et au toucher (ni fetch, ni cache, ni install/activate).
  assert.match(csp, /worker-src 'self'/);
  const worker = await fetch(origin + '/sw.js', { redirect: 'manual' });
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get('content-type') ?? '', /^(application|text)\/javascript/);
  assert.equal(worker.headers.get('cache-control'), 'no-cache');
  assert.match(worker.headers.get('content-security-policy') ?? '', /worker-src 'self'/);
  const workerSource = await worker.text();
  assert.match(workerSource, /addEventListener\('push'/);
  assert.match(workerSource, /addEventListener\('notificationclick'/);
  assert.doesNotMatch(workerSource, /addEventListener\('(fetch|install|activate)'/);
  // Vérifier les polices référencées par les feuilles de style, même sans balise de préchargement.
  let css = '';
  for (const [, path] of homeHtml.matchAll(/<link[^>]+href="(\/_next\/static\/[^"]+\.css)"/g)) {
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 200, path);
    css += await response.text();
  }
  assert.doesNotMatch(homeHtml + css + csp, /fonts\.(googleapis|gstatic)\.com/);
  const fonts = new Set([...css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => m[1]));
  assert.ok(fonts.size, 'Aucune police WOFF2 dans les feuilles de style');
  for (const path of fonts) {
    assert.match(path, /^\/_next\/static\/media\//);
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 200, path);
    assert.equal(Buffer.from(await response.arrayBuffer()).toString('ascii', 0, 4), 'wOF2', path);
  }
  // Les pages publiques répondent.
  for (const path of ['/', '/connexion', '/inscription']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes('planning'));
  }
  // Sans session, seule la vue complète est transmise à la connexion, sans autre paramètre.
  const month = currentMonth();
  for (const [path, view] of [
    ['/admin'],
    ['/participant'],
    ['/espace'],
    ['/admin/planning/2026-11', '/admin/planning/2026-11'],
    ['/admin/equipe/2026-11', '/admin/equipe/2026-11'],
    ['/participant/disponibilites/2026-11', '/participant/disponibilites/2026-11'],
    ['/participant/planning/2026-11', '/participant/planning/2026-11'],
    ['/participant/planning/2026-11?retour=/admin', '/participant/planning/2026-11'],
    ['/admin/equipe', '/admin/equipe/' + month],
    ['/participant/planning/2026-13', '/participant/planning/' + month],
  ]) {
    const response = await fetch(origin + path, { redirect: 'manual' });
    assert.equal(response.status, 307, path);
    const expected = view ? '/connexion?retour=' + encodeURIComponent(view) : '/connexion';
    assert.equal(response.headers.get('location'), expected, path);
  }
  assert.equal((await fetch(origin + '/api/auth/me')).status, 401);
  // Abonnements aux notifications : session obligatoire, réponses jamais mises en cache.
  for (const [method, path] of [
    ['POST', '/api/push/subscription'],
    ['DELETE', '/api/push/subscription'],
    ['POST', '/api/push/subscription/check'],
  ]) {
    const response = await fetch(origin + path, {
      method,
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 401, `${method} ${path}`);
    assert.equal(response.headers.get('cache-control'), 'no-store', `${method} ${path}`);
  }
  // Passage périodique des notifications : refusé sans le secret (503 si CRON_SECRET n'est pas configuré,
  // 401 sinon), sans toucher à la base, et jamais mis en cache.
  const cron = await fetch(origin + '/api/cron/notifications', { redirect: 'manual' });
  assert.ok([401, 503].includes(cron.status), `GET /api/cron/notifications : ${cron.status}`);
  assert.equal(cron.headers.get('cache-control'), 'no-store');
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
    'PASS HTTP : en-têtes de sécurité, manifeste et icônes, service worker, polices locales, pages publiques, redirections vers la connexion, session obligatoire (notifications comprises), passage périodique refusé sans secret, protection Origin et validation.',
  );
} finally {
  // Arrête toujours le serveur, même si un test échoue.
  child.kill('SIGTERM');
}
