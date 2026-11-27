// Service worker: caches the whole guide so it works offline.
const PREFIX = "node-stations-";
const CACHE = PREFIX + "915bc89ba5";
const FILES = [
  "./",
  "app.js",
  "chapters/a-server-without-express.html",
  "chapters/async-javascript.html",
  "chapters/auth-bcrypt-and-jwt.html",
  "chapters/capstone-notes-api.html",
  "chapters/cookies-and-sessions.html",
  "chapters/core-modules.html",
  "chapters/creating-tables.html",
  "chapters/database-design.html",
  "chapters/debugging.html",
  "chapters/deployment.html",
  "chapters/errors-and-validation.html",
  "chapters/group-by-and-joins.html",
  "chapters/hello-express.html",
  "chapters/how-the-web-works.html",
  "chapters/http-deep-dive.html",
  "chapters/interview-prep.html",
  "chapters/javascript-for-the-backend.html",
  "chapters/javascript-from-zero.html",
  "chapters/middleware.html",
  "chapters/modules-and-npm.html",
  "chapters/mvc-and-structure.html",
  "chapters/node-meets-sql.html",
  "chapters/orms-prisma.html",
  "chapters/practice-exercises.html",
  "chapters/rest-apis.html",
  "chapters/security-checklist.html",
  "chapters/sql-from-zero.html",
  "chapters/sql-level-up.html",
  "chapters/start-here.html",
  "chapters/streams-and-blocking.html",
  "chapters/testing-apis.html",
  "chapters/uploads-logs-shutdown.html",
  "chapters/what-is-node-js.html",
  "chapters/your-developer-setup.html",
  "code.css",
  "demos.js",
  "fonts/figtree.woff2",
  "fonts/jbmono-400.woff2",
  "fonts/jbmono-600.woff2",
  "icons/apple-touch-icon.png",
  "icons/favicon-64.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  "index.html",
  "manifest.json",
  "manifest.webmanifest",
  "pwa.js",
  "search.json",
  "style.css",
  "vendor/sql-wasm-inline.js",
  "vendor/sql.js-LICENSE.txt"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))   // only our own old caches
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;

  // Pages: try the network first (to pick up updates), fall back to the cached app shell.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("./", { ignoreSearch: true })));
    return;
  }

  // Everything else: cache first, then network (and remember it).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
    )
  );
});
