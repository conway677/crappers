// Keeps a full copy of the app on the phone so it opens without a connection.
const CACHE = 'craps-d712229a', FILES = ["./", "alfa.woff2", "barlow500.woff2", "barlow600.woff2", "barlow700.woff2", "besley.woff2", "bigwin.mp3", "cannon.min.js", "chips.wav", "dice.wav", "dicesfx.js", "f1.mp3", "fonts.css", "index.html", "m2.mp3", "manifest.json", "philosopher.woff2", "pile-180.png", "pile-192.png", "pile-512.png", "play.js", "three.min.js", "voices.js", "win.mp3"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('craps-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))) });
