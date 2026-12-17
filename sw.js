 /* ============================================================
   Пушистый Друг · sw.js
   Сервис-воркер доставки свежей сборки. Документы, скрипты и
   стили — network-first (сеть, потом кэш), чтобы правки с Pages
   доходили сразу; звук/картинки/шрифты — stale-while-revalidate.
   Версия кэша меняется вместе со сборкой: старые кэши удаляются,
   воркер пропускает ожидание и забирает клиентов сразу.
   Офлайн: документ из кэша, иначе честный offline-ответ.
   ============================================================ */
(function () {
  'use strict';
  var VERSION = 'pdhw-2026-12-17a';
  var CORE = VERSION + '-core';
  var ASSETS = VERSION + '-assets';
  var PRECACHE = ['index.html', 'manifest.json', 'icon.svg'];

  self.addEventListener('install', function (e) {
    e.waitUntil(
      caches.open(CORE).then(function (c) {
        return Promise.all(PRECACHE.map(function (u) {
          return c.add(u).catch(function () {});
        }));
      }).then(function () { return self.skipWaiting(); })
    );
  });

  self.addEventListener('activate', function (e) {
    e.waitUntil(
      caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k !== CORE && k !== ASSETS) { return caches.delete(k); }
        }));
      }).then(function () { return self.clients.claim(); })
    );
  });

  function isCode(req) {
    var d = req.destination;
    return d === 'document' || d === 'script' || d === 'style' || d === 'worker';
  }
  function isAsset(req) {
    var d = req.destination;
    return d === 'audio' || d === 'image' || d === 'font' || d === 'track';
  }

  self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') { return; }
    var url = new URL(req.url);
    if (url.origin !== self.location.origin) { return; }

    if (isCode(req)) {
      e.respondWith(
        fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CORE).then(function (c) { c.put(req, copy); });
          }
          return res;
        }).catch(function () {
          return caches.match(req).then(function (hit) {
            if (hit) { return hit; }
            if (req.destination === 'document') {
              return caches.match('index.html').then(function (idx) {
                return idx || new Response('<!doctype html><meta charset="utf-8"><title>Офлайн</title><body style="font-family:sans-serif;padding:24px">Домик офлайн: обнови страницу, когда появится сеть.', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
              });
            }
            return Response.error();
          });
        })
      );
      return;
    }

    if (isAsset(req)) {
      e.respondWith(
        caches.open(ASSETS).then(function (c) {
          return c.match(req).then(function (hit) {
            var net = fetch(req).then(function (res) {
              if (res && res.ok) { c.put(req, res.clone()); }
              return res;
            }).catch(function () { return hit; });
            return hit || net;
          });
        })
      );
      return;
    }

    e.respondWith(
      fetch(req).catch(function () { return caches.match(req); })
    );
  });
})();