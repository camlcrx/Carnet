/* Carnet de terrain : fonctionnement hors ligne.
   La page est chargée en priorité depuis GitHub quand il y a du réseau (toujours la dernière version),
   et depuis la copie gardée sur l'appareil quand il n'y en a pas. Les notes, elles, sont dans le téléphone. */
const CACHE = "carnet-v1";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
function fromNetwork(req, c, ms) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout")), ms);
    fetch(req, { cache: "no-store" }).then(r => { clearTimeout(t); if (r && r.ok) { c.put(req, r.clone()); res(r); } else rej(new Error("bad")); }).catch(err => { clearTimeout(t); rej(err); });
  });
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (url.origin !== location.origin && !isFont) return; // l'API de l'IA n'est jamais mise en cache
  const isPage = req.mode === "navigate" || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname));
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (isPage) {
      try { return await fromNetwork(req, c, 4000); }
      catch (_) { return hit || c.match("./index.html"); }
    }
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
