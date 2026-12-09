/* ============================================================
   Пушистый Друг · sw.js
   Офлайн-оболочка. Прекэшит домик целиком при установке, дальше
   сеть-first с откатом в кэш: правки файлов видны сразу, а без
   сети игра открывается из кэша. Старые версии кэша удаляются.
   Под file:// не регистрируется — там воркер не живёт.
   ============================================================ */
'use strict';

var VERSION = 'pd-domik-v1';
var CORE = [
  './', './index.html', './manifest.json', './icon.svg',
  './pd_core.js', './pd_state.js', './pd_save.js', './pd_clock.js', './pd_selfcheck.js',
  './pd_pet_svg.js', './pd_pet_druzhok.js', './pd_rig.js', './pd_face.js', './pd_particles.js',
  './pd_world.js', './pd_brain.js', './pd_butterfly.js', './pd_room_kitchen.js',
  './pd_room_bath.js', './pd_room_play.js', './pd_mini_bubbles.js', './pd_mini_pairs.js',
  './pd_room_bedroom.js', './pd_doors.js',
  './pd_garden.js', './pd_events.js', './pd_guest.js', './pd_diary.js', './pd_album.js',
  './pd_parent.js', './pd_break.js', './pd_ui.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () { /* отсутствующий файл не валит установку */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (k !== VERSION) { return caches.delete(k); } }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) { return; }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || new Response('<!doctype html><meta charset="utf-8"><title>Домик</title><body style="font-family:sans-serif;padding:24px;background:#FFF6E9;color:#5A4632">Домик ещё не кэширован. Открой его один раз с сетью.</body>', { headers: { 'Content-Type': 'text/html;charset=utf-8' } });
        });
      })
    );
    return;
  }

  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'pd:skip') { self.skipWaiting(); }
  if (e.data === 'pd:stats') {
    caches.open(VERSION).then(function (c) {
      return c.keys();
    }).then(function (keys) {
      if (e.source) { e.source.postMessage({ type: 'pd:stats', cached: keys.length, version: VERSION }); }
    });
  }
});