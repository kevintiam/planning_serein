/*
 * Service worker de Planning Serein (architecture AD-3), écrit à la main et servi tel quel à /sw.js,
 * hors du bundle, sans cache HTTP (next.config.mjs). Portée « / ».
 * Deux gestionnaires seulement : « push » affiche la notification reçue, « notificationclick » ouvre
 * son adresse. Ni fetch, ni cache, ni install/activate : aucune page n'est interceptée ni gardée hors ligne.
 * Contenu attendu (JSON) : { type, title, body, url, tag }.
 */

// Adresse ouverte quand le message n'en donne pas une adresse interne valable.
const FALLBACK = '/espace';

/** Chemin interne strict : commence par « / » (pas « // ») et reste sur ce site ; sinon /espace. */
function internalUrl(url) {
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
    try {
      // « /\exemple.org » commence par « / » mais mène ailleurs : l'origine résolue est revérifiée.
      const resolved = new URL(url, self.location.origin);
      if (resolved.origin === self.location.origin) return resolved.href;
    } catch {
      /* Adresse illisible : repli sur /espace. */
    }
  }
  return new URL(FALLBACK, self.location.origin).href;
}

// Réception : une notification est toujours affichée (userVisibleOnly), même si le contenu est illisible.
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  const text = (value) => (typeof value === 'string' ? value : '');
  const options = {
    body: text(message.body),
    icon: '/icone-notif.png',
    lang: 'fr',
    // L'adresse est gardée telle quelle ; elle n'est suivie qu'après contrôle, au toucher.
    data: { url: text(message.url) },
  };
  // Même tag : la nouvelle notification remplace l'ancienne au lieu de s'empiler.
  if (text(message.tag)) options.tag = message.tag;
  event.waitUntil(self.registration.showNotification(text(message.title) || 'Planning Serein', options));
});

// Toucher : une fenêtre déjà ouverte est amenée au premier plan puis conduite à l'adresse, sinon une
// fenêtre s'ouvre. Le navigateur n'accorde qu'une interaction (focus ou ouverture) par toucher.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = internalUrl(event.notification.data?.url);
  event.waitUntil(
    (async () => {
      // Seules les fenêtres contrôlées par ce service worker peuvent changer d'adresse (navigate).
      const [client] = await self.clients.matchAll({ type: 'window' });
      if (!client) return self.clients.openWindow(target);
      const focused = await client.focus();
      if (focused.url !== target) await focused.navigate(target);
    })(),
  );
});
