/* ============================================================
   Пушистый Друг · pd_clock.js
   Время игры. Именованные таймеры живут на кадре PD.core, а не
   на setTimeout: вкладку свернули — всё встало само, ничего не
   висит и не стреляет по скрытой игре. Активное время считается
   только пока игра на экране. Метки — для замера отклика.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.clock) { return; }
  var core = PD.core;

  var slots = {};                 /* имя -> {left, total, fn, repeat} */
  var marks = {};                 /* имя -> отметка реального времени */
  var played = 0, minuteAcc = 0, frameId = 0, fired = 0;

  function emit(n, d) { if (core) { core.emit(n, d); } }

  /* ---- именованные таймеры: одно имя — один таймер, повтор заменяет ---- */
  function after(name, fn, ms) {
    if (!name || typeof fn !== 'function') { return; }
    cancel(name);
    var sec = Math.max(0, (ms || 0) / 1000);
    slots[name] = { left: sec, total: sec, fn: fn, repeat: false };
  }
  function every(name, fn, ms) {
    if (!name || typeof fn !== 'function') { return; }
    cancel(name);
    var sec = Math.max(0.05, (ms || 1000) / 1000);
    slots[name] = { left: sec, total: sec, fn: fn, repeat: true };
  }
  function cancel(name) { if (slots[name]) { delete slots[name]; } }
  function has(name) { return !!slots[name]; }
  function list() { return Object.keys(slots); }
  function clearAll() { slots = {}; }

  /* ---- активное время: тикает только вместе с кадром ---- */
  function played_() { return played; }
  function resetPlayed() { played = 0; minuteAcc = 0; emit('clock:reset', {}); }
  function addPlayed(sec) { played = Math.max(0, played + (sec || 0)); }

  /* ---- метки реального времени: замер отклика, а не игрового времени ---- */
  function mark(name) { marks[name] = (window.performance && performance.now) ? performance.now() : Date.now(); }
  function elapsed(name) {
    if (!(name in marks)) { return -1; }
    var t = (window.performance && performance.now) ? performance.now() : Date.now();
    return t - marks[name];
  }

  /* ---- один подписчик кадра обходит все таймеры ---- */
  function step(dt) {
    played += dt;
    minuteAcc += dt;
    if (minuteAcc >= 60) { minuteAcc -= 60; emit('clock:minute', { played: played }); }

    var due = [];
    for (var k in slots) {
      var s = slots[k];
      s.left -= dt;
      if (s.left <= 0) { due.push(k); }
    }
    for (var i = 0; i < due.length; i++) {
      var name = due[i], t = slots[name];
      if (!t) { continue; }                       /* отменён внутри обхода */
      if (t.repeat) { t.left += t.total; } else { delete slots[name]; }
      fired++;
      try { t.fn(); } catch (e) {
        emit('clock:error', { name: name, message: e && e.message ? e.message : String(e) });
      }
    }
  }

  if (core) {
    frameId = core.onFrame(step);
    core.on('destroyed', destroy);
  }

  function destroy() {
    clearAll();
    marks = {};
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
  }

  PD.clock = {
    after: after,
    every: every,
    cancel: cancel,
    has: has,
    list: list,
    clearAll: clearAll,
    played: played_,
    resetPlayed: resetPlayed,
    addPlayed: addPlayed,
    mark: mark,
    elapsed: elapsed,
    destroy: destroy,
    stats: function () { return { slots: list().length, fired: fired, played: Math.round(played) }; }
  };
})();