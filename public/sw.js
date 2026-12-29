/* Rally co-driver — service worker: aplikacija radi i bez interneta (osim nove rute i pretrage). */
var VERSION = 'suvozac-v22';
var SHELL = ['./', 'index.html', 'style.css', 'ui.js', 'app.js', 'privacy.js', 'pacenotes.js', 'laps.js', 'i18n.js', 'voice.js', 'stages.js', 'vendor/identity.js', 'manifest.webmanifest', 'voices/voices.json',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon.svg', 'icons/apple-touch-icon.png',
  'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-ext-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-latin-ext-600-normal.woff2',
  'fonts/barlow-latin-700-normal.woff2', 'fonts/barlow-latin-ext-700-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-ext-700-normal.woff2',
  'fonts/barlow-condensed-latin-800-italic.woff2', 'fonts/barlow-condensed-latin-ext-800-italic.woff2'];
var TILES = 'suvozac-tiles';
var MAX_TILES = 3000;

/* Snimci glasa se čuvaju jedan po jedan i nikad ne smeju da spreče novu verziju: ako neki ne uspe ili je mreža spora,
   nova verzija se svejedno uključi, a taj snimak se sačuva kad ga aplikacija prvi put učita. */
function cacheVoices(c) {
  var all = c.match('voices/voices.json').then(function (r) { return r.json(); }).then(function (packs) {
    var files = []; Object.keys(packs).forEach(function (l) { packs[l].forEach(function (k) { files.push('voices/' + l + '/' + k + '.mp3'); }); });
    return Promise.all(files.map(function (f) { return c.add(f).catch(function () {}); }));
  }).catch(function () {});
  return Promise.race([all, new Promise(function (res) { setTimeout(res, 15000); })]);
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL).then(function () { return cacheVoices(c); }); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== TILES; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // pločice mape: mreža, pa keš (pregledani delovi mape rade i bez signala)
  if (url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(TILES).then(function (c) {
        c.put(e.request, copy);
        c.keys().then(function (k) { if (k.length > MAX_TILES) for (var i = 0; i < k.length - MAX_TILES; i++) c.delete(k[i]); });
      });
      return res;
    }).catch(function () { return caches.match(e.request); }));
    return;
  }
  if (url.origin !== location.origin) return; // rute i pretraga idu direktno na mrežu
  if (/\/sw\.js$/.test(url.pathname)) return; // sam sebe nikad ne čuva
  if (url.pathname.indexOf('/api/') === 0 || url.pathname.indexOf('/.netlify/') === 0) return; // server i nalozi: uvek mreža
  // probni linkovi (deploy preview, adresa sa "--") traže Netlify prijavu: stranica uvek ide prvo na mrežu,
  // inače bi se posle isteka prijave zauvek otvarala stara verzija iz keša
  if (e.request.mode === 'navigate' && location.hostname.indexOf('--') > 0) {
    e.respondWith(fetch(e.request).catch(function () { return caches.match('./'); }));
    return;
  }
  // fajlovi aplikacije: odmah iz keša (brže otvaranje), a nova verzija se preuzima u pozadini
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(e.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(e.request).then(function (res) {
        if (res.ok) c.put(e.request, res.clone());
        return res;
      }).catch(function () { return hit; });
      if (hit) { e.waitUntil(net); return hit; }
      return net;
    });
  }));
});
