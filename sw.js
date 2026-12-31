const CACHE_NAME = 'amat-pro-v9';
const SHARE_CACHE = 'kasir-share-cache';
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
  './js/sinkron.js',
  './js/stok.js',
  './kasir/',
  './kasir/index.html',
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
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdn.tailwindcss.com/',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(urlsToCache.map((u) => new Request(u, { cache: 'reload' })));
      await Promise.all(CDN.map((u) =>
        fetch(u, { mode: 'no-cors' }).then((r) => cache.put(u, r)).catch(() => {})));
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

// Gambar / teks dari menu Bagikan diteruskan ke Kasir Struk
async function terimaBagikan(request) {
  try {
    const data = await request.formData();
    const file = data.get('image');
    const teks = [data.get('title'), data.get('text'), data.get('url')].filter(Boolean).join('\n').trim();
    const cache = await caches.open(SHARE_CACHE);
    if (file && file.size > 0) {
      await cache.put('/shared-receipt-image', new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
    } else if (teks) {
      await cache.put('/shared-receipt-text', new Response(teks, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    }
  } catch (err) {}
  return Response.redirect(new URL('./kasir/?shared=1', self.location.href).href, 303);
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
    if (request.mode === 'navigate') {
      return cache.match(new URL(request.url).pathname.includes('/kasir') ? './kasir/index.html' : './index.html');
    }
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
  if (milikSendiri || url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'cdn.tailwindcss.com' || url.hostname === 'www.gstatic.com') {
    e.respondWith(ambil(e.request));
  }
});
