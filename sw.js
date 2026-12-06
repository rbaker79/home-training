/* Offline support. Keeps a copy of the app's own files so it opens with no signal (e.g. in the gym).
 * Online: always fetches the latest files first, so updates pushed to GitHub show up straight away.
 * Slow or no connection: falls back to the saved copy after a few seconds.
 * Only this site's files are handled; sign-in and cloud saving (Supabase) go straight to the network.
 * When you add a file the app loads, add it to SHELL. tests/offline.test.js checks this.
 */
const VERSION = 'v1';
const CACHE = 'home-training-' + VERSION;
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/exercises.js',
  'js/howto.js',
  'js/timer.js',
  'js/generator.js',
  'js/config.js',
  'js/cloud.js',
  'js/storage.js',
  'js/health.js',
  'js/app.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
];
const NETWORK_WAIT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('home-training-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // Supabase etc.: not touched

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const isPage = req.mode === 'navigate';
    const key = isPage ? './' : req;
    // Ask the network (bypassing the browser's HTTP cache) and save what comes back.
    const fromNetwork = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    });
    fromNetwork.catch(() => {}); // a late network failure after we've answered from the cache is fine
    const saved = () => cache.match(key, { ignoreSearch: true });
    try {
      const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, 'timeout'));
      const first = await Promise.race([fromNetwork, timeout]);
      if (first !== 'timeout') return first;
      return (await saved()) || (await fromNetwork);   // slow network: use the saved copy if we have one
    } catch (e) {
      const hit = await saved();                         // offline
      if (hit) return hit;
      throw e;
    }
  })());
});
