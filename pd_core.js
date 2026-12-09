/* ============================================================
   Пушистый Друг · pd_core.js
   Ядро: неймспейс PD, один владелец кадра, пауза при скрытой
   вкладке, реестр слушателей, шина событий, идемпотентная очистка.
   Не знает о питомце, комнатах и DOM-экранах.Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.core) { return; }                 /* повторная загрузка не плодит ядро */

  var frames = [];                         /* {fn, id} — подписчики кадра */
  var listeners = [];                      /* [target, type, fn, opts] */
  var bus = {};                            /* имя события -> [обработчики] */
  var raf = 0, running = false, destroyed = false;
  var last = 0, now = 0, loops = 0, seq = 0;
  var MAX_DT = 0.05;                       /* защита от скачка после паузы */

  /* ---- кадр: единственный requestAnimationFrame на всю игру ---- */
  function tick(ts) {
    if (!running) { return; }
    if (!last) { last = ts; }
    var dt = (ts - last) / 1000;
    last = ts;
    if (dt < 0) { dt = 0; }
    if (dt > MAX_DT) { dt = MAX_DT; }
    now += dt;
    for (var i = 0; i < frames.length; i++) {
      try { frames[i].fn(dt, now); } catch (e) { /* один сбойный модуль не валит кадр */ }
    }
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (running || destroyed) { return; }
    running = true; loops++; last = 0;
    raf = requestAnimationFrame(tick);
    emit('resume');
  }

  function stop() {
    if (!running) { return; }
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    emit('pause');
  }

  /* ---- подписка на кадр ---- */
  function onFrame(fn) {
    var id = ++seq;
    frames.push({ fn: fn, id: id });
    return id;
  }
  function offFrame(id) {
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].id === id) { frames.splice(i, 1); return; }
    }
  }

  /* ---- слушатели: всё, что повешено, будет снято при destroy ---- */
  function listen(target, type, fn, opts) {
    if (!target || !target.addEventListener) { return; }
    target.addEventListener(type, fn, opts || false);
    listeners.push([target, type, fn, opts || false]);
  }

  /* ---- шина: модули общаются событиями, а не прямыми ссылками ---- */
  function on(name, fn) {
    (bus[name] || (bus[name] = [])).push(fn);
  }
  function off(name, fn) {
    var a = bus[name]; if (!a) { return; }
    var i = a.indexOf(fn); if (i >= 0) { a.splice(i, 1); }
  }
  function emit(name, data) {
    var a = bus[name]; if (!a) { return; }
    var copy = a.slice();
    for (var i = 0; i < copy.length; i++) {
      try { copy[i](data); } catch (e) { /* обработчик не валит остальных */ }
    }
  }

  /* ---- готовность DOM ---- */
  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else { fn(); }
  }

  /* ---- очистка: идемпотентна, повторный вызов безопасен ---- */
  function destroy() {
    if (destroyed) { return; }
    destroyed = true;
    stop();
    for (var i = 0; i < listeners.length; i++) {
      var L = listeners[i];
      try { L[0].removeEventListener(L[1], L[2], L[3]); } catch (e) {}
    }
    listeners.length = 0;
    frames.length = 0;
    bus = {};
    emit('destroyed');
  }

  /* ---- видимость вкладки: кадр встаёт, когда игра не на экране ---- */
  listen(document, 'visibilitychange', function () {
    if (document.hidden) { stop(); } else { start(); }
  });
  listen(window, 'pagehide', destroy);

  PD.core = {
    onFrame: onFrame,
    offFrame: offFrame,
    listen: listen,
    on: on,
    off: off,
    emit: emit,
    ready: ready,
    start: start,
    stop: stop,
    destroy: destroy,
    now: function () { return now; },
    isRunning: function () { return running; },
    stats: function () {
      return { loops: loops, frames: frames.length, listeners: listeners.length, running: running };
    }
  };
})();