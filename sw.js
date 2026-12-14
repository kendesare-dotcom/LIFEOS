/* Network first so updates arrive; cache as offline fallback. */
var CACHE = "lifeos-v8";
var SHELL = ["/", "/styles.css", "/app.js", "/tracker.js", "/config.js", "/consent.js", "/favicon.svg", "/manifest.webmanifest", "/fonts/inter-400.woff", "/fonts/inter-600.woff", "/fonts/digits.woff", "/icon-192.png"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n !== CACHE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("notificationclick", function (e) { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then(function (c) { return c.length ? c[0].focus() : self.clients.openWindow("/"); })); });
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () { return caches.match(req).then(function (hit) { return hit || (req.mode === "navigate" ? caches.match("/") : Response.error()); }); }));
});
