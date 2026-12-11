// Lamp Bible offline cache. Bump VERSION whenever any app file changes.
const VERSION = "lamp-v9";
const SHELL = ["./", "index.html", "manifest.webmanifest", "kjv.json",
  "apple-touch-icon.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("lamp-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !isFont) return;
  // Dictate (in /dictate/) is a separate app with its own offline cache.
  if (url.origin === location.origin && url.pathname.includes("/dictate/")) return;
  // Pages: network first so updates arrive. If the network answers with anything
  // but the real page (offline, or a sign-in screen in front of the site), keep
  // using the copy saved on this device. "?signin" skips this so you can sign in.
  if (req.mode === "navigate") {
    if (url.searchParams.has("signin")) return;
    e.respondWith(fetch(req).then(r => {
      if (r.ok && r.type === "basic" && !r.redirected) {
        const copy = r.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); return r;
      }
      return caches.match("index.html").then(hit => hit || r);
    }).catch(() => caches.match("index.html")));
    return;
  }
  // Everything else (Bible text, icons, fonts): cache first.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if ((r.ok && r.type === "basic" && !r.redirected) || (isFont && r.type === "opaque")) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return r;
  })));
});
