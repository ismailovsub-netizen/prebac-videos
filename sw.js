// Keeps the app on the device. Videos are saved separately by app.js, so an app update never deletes them.
// build.py writes the version.
const CACHE = 'prebac-videos-262189af6f';
const MEDIA = 'prebac-videos-media';
const FILES = ['./', 'index.html', 'app.js', 'videos.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('prebac-videos-') && k !== CACHE && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  // The page's own address can hold a video name after the #, so look at the path only.
  e.respondWith(new URL(e.request.url).pathname.endsWith('.mp4') ? video(e.request)
    : caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
// Safari only plays video that answers range requests, which a cached response does not do by itself.
async function video(request) {
  const hit = await (await caches.open(MEDIA)).match(request.url);
  if (!hit) return fetch(request);
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range || (!range[1] && !range[2])) return hit;
  const blob = await hit.blob(), size = blob.size;
  const start = range[1] ? +range[1] : Math.max(0, size - range[2]);
  const end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}` } });
}
