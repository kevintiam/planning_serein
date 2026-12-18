/** Tests purs de la détection d'installation : plateforme selon l'user agent, application installée. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { installPlatform, isInstalled } from '../src/domain/installation.js';

// User agents réels des navigateurs visés (et exclus) par l'aide d'installation.
const UA = {
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  // UA réduit de Chrome Android : le modèle est remplacé par « K ».
  androidChromeReduced:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  windowsChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  windowsEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  // iPadOS demande par défaut la version ordinateur (UA Mac) ; l'ancien UA contient « iPad ».
  ipadLegacy:
    'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
};

/** Faux window : média display-mode et navigator.standalone choisis par le test. */
function fakeWindow({ displayStandalone = false, standalone } = {}) {
  return {
    matchMedia: (query) => ({ matches: displayStandalone && query === '(display-mode: standalone)' }),
    navigator: { standalone },
  };
}

test('Plateforme : Android et iPhone reconnus, ordinateur et iPad exclus', () => {
  assert.equal(installPlatform(UA.androidChrome), 'android');
  assert.equal(installPlatform(UA.androidChromeReduced), 'android');
  assert.equal(installPlatform(UA.iphoneSafari), 'iphone');
  assert.equal(installPlatform(UA.iphoneChrome), 'iphone');
  assert.equal(installPlatform(UA.windowsChrome), 'other');
  assert.equal(installPlatform(UA.windowsEdge), 'other');
  assert.equal(installPlatform(UA.macSafari), 'other');
  assert.equal(installPlatform(UA.ipadLegacy), 'other');
  assert.equal(installPlatform(''), 'other');
  assert.equal(installPlatform(undefined), 'other');
});

test('Installée : display-mode standalone ou navigator.standalone (iOS)', () => {
  assert.equal(isInstalled(fakeWindow({ displayStandalone: true })), true);
  assert.equal(isInstalled(fakeWindow({ standalone: true })), true);
});

test('Non installée : onglet du navigateur, ou propriétés absentes', () => {
  assert.equal(isInstalled(fakeWindow()), false);
  assert.equal(isInstalled(fakeWindow({ standalone: false })), false);
  // Navigateur ancien sans matchMedia, et absence de window (rendu serveur).
  assert.equal(isInstalled({ navigator: {} }), false);
  assert.equal(isInstalled(undefined), false);
});
