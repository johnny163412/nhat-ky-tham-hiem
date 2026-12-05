// Network first, cache as fallback: new content shows at once online, the last copy works offline.
const CACHE = "nhatky-v31";
const OFFLINE = "nhatky-offline"; // images the reader chose to download (Giới thiệu page); kept across versions
const LIBS = ["https://unpkg.com/leaflet@1.9.4/dist/leaflet.js", "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js", "https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css"];
const SHELL = ["./", "index.html", "style.css", "app.js", "cards.json", "glossary.json", "icon.svg", "manifest.webmanifest", ...LIBS];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== OFFLINE).map(k => caches.delete(k))))
));
self.addEventListener("fetch", e => {
  // our own files and the map library (app.js cannot start without Leaflet); map tiles and Wikipedia would grow the cache without limit
  // audio/: players ask for byte ranges, which the cache cannot store (90 MB anyway); offline the app falls back to the device voice
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || (url.origin !== location.origin && !LIBS.includes(e.request.url)) || url.pathname.includes("/audio/")) return;
  e.respondWith(fetch(e.request)
    // no-store: the offline download keeps its own copy, so do not store a second one here
    .then(r => { if (r.ok && e.request.cache !== "no-store") { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request)));
});
