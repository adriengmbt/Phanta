// Garde l'appli sur le téléphone pour qu'elle s'ouvre sans réseau.
// Réseau d'abord (3 s max) pour recevoir les mises à jour, sinon la copie locale.
const CACHE = 'repere-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('repere-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Les temps d'attente viennent d'un autre site : on n'y touche pas.
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;

  const network = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(network.catch(() => {}));

  e.respondWith((async () => {
    const late = new Promise(ok => setTimeout(ok, 3000));
    const first = await Promise.race([network.catch(() => {}), late]);
    if (first && first.ok) return first;
    return (await caches.match(key)) || network;
  })());
});
