/* Swing Desk service worker: network first, last good copy offline.
   Every request goes to the network; a successful same-origin response is
   kept, and only when the network fails (a train, a lift, a bad signal) is
   the kept copy served, so the app opens with the last data instead of an
   error. Nothing is served stale while the network works. */
var CACHE = "swingdesk-v2";

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           /* fonts, GitHub API: browser default */
  if (url.pathname.indexOf("/cdn-cgi/") === 0) return;        /* Cloudflare Access login flow */
  /* "no-cache" asks the server whether the page changed instead of taking the
     browser's own copy (GitHub Pages lets it keep one for 10 minutes), so a
     new version shows on the first reload. */
  e.respondWith(fetch(req, { cache: "no-cache" }).then(function (res) {
    if (res && res.ok && res.type === "basic") {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || (req.mode === "navigate" ? caches.match("./", { ignoreSearch: true }) : undefined) ||
        new Response("Offline and not cached yet.", { status: 503, headers: { "Content-Type": "text/plain" } });
    });
  }));
});
