/* TafelArena offline: Dateien beim ersten Besuch speichern, danach auch ohne Internet spielbar.
   Strategie: erst Netz (höchstens 4 s), sonst gespeicherte Fassung – Änderungen kommen so sofort an.
   Neue Dateien ergänzen: Liste FILES anpassen und VERSION erhöhen. */
const VERSION = 'tafelarena-1';
const FILES = [
  'boss/app.js',
  'boss/assets/arena.webp',
  'boss/assets/dragon-body.webp',
  'boss/assets/dragon-defeated.webp',
  'boss/assets/dragon-eyelids-half.webp',
  'boss/assets/dragon-eyelids.webp',
  'boss/assets/dragon-head.webp',
  'boss/assets/dragon-hit.webp',
  'boss/assets/dragon-jaw.webp',
  'boss/assets/dragon-roar.webp',
  'boss/assets/dragon-wing-left.webp',
  'boss/assets/dragon-wing-right.webp',
  'boss/assets/dragon-wings-down.webp',
  'boss/assets/dragon-wings-up.webp',
  'boss/assets/dragon.webp',
  'boss/assets/fx/class-shield.webp',
  'boss/assets/fx/dragon-fire.webp',
  'boss/assets/fx/icon-bolt.webp',
  'boss/assets/fx/icon-fire.webp',
  'boss/assets/fx/icon-ice.webp',
  'boss/assets/fx/icon-magic.webp',
  'boss/assets/fx/impact-bolt.webp',
  'boss/assets/fx/impact-fire.webp',
  'boss/assets/fx/impact-ice.webp',
  'boss/assets/fx/impact-magic.webp',
  'boss/assets/fx/proj-bolt.webp',
  'boss/assets/fx/proj-fire.webp',
  'boss/assets/fx/proj-ice.webp',
  'boss/assets/fx/proj-magic.webp',
  'boss/fantasy.css',
  'boss/',
  'boss/style.css',
  'brand.css',
  'erklaer/app.js',
  'erklaer/',
  'erklaer/style.css',
  'erklaer/words.js',
  'fussball/app.js',
  'fussball/',
  'fussball/skin.css',
  'fussball/style.css',
  './',
  'jeopardy/app.js',
  'jeopardy/',
  'jeopardy/style.css',
  'wortraten/app.js',
  'wortraten/assets/motiv-01.webp',
  'wortraten/assets/motiv-02.webp',
  'wortraten/assets/motiv-03.webp',
  'wortraten/assets/motiv-04.webp',
  'wortraten/assets/motiv-05.webp',
  'wortraten/assets/motiv-06.webp',
  'wortraten/assets/motiv-07.webp',
  'wortraten/',
  'wortraten/style.css',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
    const late = new Promise(ok => setTimeout(ok, 4000));
    try {
      const res = await Promise.race([net, late.then(() => c.match(r, { ignoreSearch: true }).then(m => m || net))]);
      if (res) return res;
    } catch (err) {}
    return (await c.match(r, { ignoreSearch: true })) || net;
  })());
});
