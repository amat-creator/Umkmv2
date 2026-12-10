const CACHE_NAME = 'amat-pro-v6';
const SHARE_CACHE = 'amat-share';
const urlsToCache = [
  './',
  './index.html',
  './js/core.js',
  './js/navigasi.js',
  './js/kasir.js',
  './js/kasbon.js',
  './js/produk.js',
  './js/pelanggan.js',
  './js/dompet.js',
  './js/laporan.js',
  './js/data.js',
  './js/struk.js',
  './js/bagikan.js',
  './style.css',
  './manifest.json',
  './icon-toko.png'
];
// Pustaka dari internet yang juga disimpan agar tampilan tetap jalan saat offline
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/webfonts/fa-solid-900.woff2',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.29/jspdf.plugin.autotable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(urlsToCache.map((u) => new Request(u, { cache: 'reload' })));
      await Promise.all(CDN.map((u) => cache.add(u).catch(() => {})));
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        // hanya hapus cache lama milik aplikasi ini
        names.filter((n) => n.startsWith('amat-pro-') && n !== CACHE_NAME).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

async function terimaBagikan(request) {
  try {
    const data = await request.formData();
    const file = data.get('image');
    if (file && file.size > 0) {
      const cache = await caches.open(SHARE_CACHE);
      await cache.put('./gambar-dibagikan', new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
    }
  } catch (err) {}
  return Response.redirect(new URL('./?shared=1', self.location.href).href, 303);
}

// Online: ambil versi terbaru lalu simpan. Offline: pakai salinan.
async function ambil(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const res = await fetch(request);
    if (res.ok || res.type === 'opaque') cache.put(request, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const salinan = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (salinan) return salinan;
    if (request.mode === 'navigate') return cache.match('./index.html');
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.searchParams.has('share-target')) {
    e.respondWith(terimaBagikan(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  const milikSendiri = url.origin === self.location.origin;
  if (milikSendiri || url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(ambil(e.request));
  }
});
