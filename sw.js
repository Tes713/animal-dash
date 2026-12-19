/* Animal Dash 앱 설치용 서비스 워커 (94~)
   - 게임 파일(index.html) : 늘 인터넷에서 새로 받아 옴 → 안 되면 저장해 둔 것으로 켬 (인터넷 없이도 실행)
   - 아이콘 · 앱 정보 · 글꼴 : 저장해 둔 것을 씀
   - version.json · 로그인 · 랭킹 · 대결 서버 : 건드리지 않음 (늘 인터넷) */
var C = "ad-app-1";
var CORE = ["./", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(function (c) {
    return Promise.all(CORE.map(function (u) {
      return fetch(u, { cache: "no-cache" }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
    }));
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C && k.indexOf("ad-") === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function inTime(p, ms) {
  return new Promise(function (ok, no) {
    var t = setTimeout(function () { no(new Error("timeout")); }, ms);
    p.then(function (r) { clearTimeout(t); ok(r); }, function (er) { clearTimeout(t); no(er); });
  });
}

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);

  if (u.origin === self.location.origin) {
    var scope = new URL(self.registration.scope).pathname;
    if (u.pathname.indexOf(scope) !== 0) return;
    var rest = u.pathname.slice(scope.length);
    if (rest === "version.json" || rest === "sw.js") return;
    if (r.mode === "navigate" || rest === "" || rest === "index.html") {
      /* 게임 파일 : 인터넷 먼저 (GitHub 10분 캐시도 건너뜀) → 안 되면 저장본 */
      e.respondWith(caches.open(C).then(function (c) {
        return inTime(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }), 7000).then(function (res) {
          if (res.ok) c.put("./", res.clone());
          if (res.redirected) return res.blob().then(function (b) { return new Response(b, { status: res.status, headers: res.headers }); });
          return res;
        }).catch(function () {
          return c.match("./").then(function (m) { return m || Response.error(); });
        });
      }));
      return;
    }
    /* 아이콘 · 앱 정보 : 저장본 먼저, 뒤에서 새로 받아 둠 */
    e.respondWith(caches.open(C).then(function (c) {
      return c.match(r, { ignoreSearch: true }).then(function (m) {
        var net = fetch(r).then(function (res) { if (res.ok) c.put(r, res.clone()); return res; }).catch(function () { return m || Response.error(); });
        return m || net;
      });
    }));
    return;
  }

  if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
    /* 글꼴 : 한 번 받으면 저장해 두고 씀 */
    e.respondWith(caches.open(C).then(function (c) {
      return c.match(r).then(function (m) {
        if (m) return m;
        return fetch(r).then(function (res) { if (res.ok || res.type === "opaque") c.put(r, res.clone()); return res; });
      });
    }));
  }
});
