/* Service worker da Calculadora de Desconto por Item.
   - Mesma origem: rede primeiro (sem cache HTTP), com o cache como reserva
     para funcionar sem internet. Com internet, sempre chega a versão mais
     recente publicada; o cache é atualizado a cada resposta recebida.
   - Outra origem (leitor de OCR no CDN): rede primeiro, cache para usar offline depois.
   - Ao instalar, a versão nova assume na hora (skipWaiting + clients.claim) e
     os caches antigos são apagados; a página recarrega uma vez para usar a
     versão nova. */
var CACHE = "desconto-por-item-v3";
var SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        /* cache: "reload" ignora o cache HTTP ao guardar a versão nova. */
        return cache.addAll(SHELL.map(function (url) {
          return new Request(url, { cache: "reload" });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);

  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(event.request).then(function (response) {
        if (response && (response.ok || response.type === "opaque")) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(event.request).then(function (cached) { return cached || Response.error(); });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request.url, { cache: "no-store", credentials: "same-origin" }).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return response;
    }).catch(function () {
      return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (event.request.mode === "navigate") {
          return caches.match("./index.html").then(function (page) { return page || Response.error(); });
        }
        return Response.error();
      });
    })
  );
});
