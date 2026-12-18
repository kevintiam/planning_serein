/** Tests purs du socle PWA : champs du manifeste et dimensions réelles des icônes commitées. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import manifest from '../src/app/manifest.js';

const publicDir = new URL('../public/', import.meta.url);

/** Lit largeur et hauteur dans l'en-tête IHDR d'un PNG de public/ (sans dépendance). */
async function pngSize(path) {
  const bytes = await readFile(new URL('.' + path, publicDir));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${path} : pas un PNG`);
  assert.equal(bytes.subarray(12, 16).toString('latin1'), 'IHDR', `${path} : IHDR absent`);
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

test('Manifeste : nom, affichage, portée et adresse de départ', () => {
  const app = manifest();
  assert.equal(app.name, 'Planning Serein');
  assert.equal(app.short_name, 'Planning Serein');
  assert.equal(app.display, 'standalone');
  assert.equal(app.id, '/');
  assert.equal(app.scope, '/');
  assert.equal(app.start_url, '/espace');
});

test('Manifeste : icônes 192 et 512 « any », 512 « maskable »', () => {
  const declared = manifest().icons.map((icon) => `${icon.sizes} ${icon.purpose}`);
  assert.deepEqual(declared.sort(), ['192x192 any', '512x512 any', '512x512 maskable']);
});

test('Icônes : dimensions réelles égales aux tailles déclarées', async () => {
  const icons = [
    ...manifest().icons.map((icon) => ({ src: icon.src, sizes: icon.sizes })),
    // Déclarées dans src/app/layout.jsx (metadata.icons).
    { src: '/icons/apple-touch-icon.png', sizes: '180x180' },
    { src: '/icons/favicon-32.png', sizes: '32x32' },
  ];
  for (const { src, sizes } of icons) {
    assert.equal(await pngSize(src), sizes, src);
  }
});

test('favicon.ico : images 16, 32 et 48 px', async () => {
  const bytes = await readFile(new URL('favicon.ico', publicDir));
  // En-tête ICO : réservé (0), type (1 = icône), nombre d'images ; puis 16 octets par image.
  assert.equal(bytes.readUInt16LE(0), 0);
  assert.equal(bytes.readUInt16LE(2), 1);
  const sizes = [];
  for (let i = 0; i < bytes.readUInt16LE(4); i++) {
    const entry = 6 + i * 16;
    sizes.push(`${bytes[entry]}x${bytes[entry + 1]}`);
  }
  assert.deepEqual(sizes.sort(), ['16x16', '32x32', '48x48']);
});
