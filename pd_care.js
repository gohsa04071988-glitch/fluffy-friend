 /* ============================================================
   Пушистый Друг · pd_care.js
   Забота поверх состояния. Голод падает заметно (.12/с), скука
   .06/с; после еды морда пачкается (+0.06) — кот облизывается
   и умывается сам (мозг), грязь также копится медленно (.0006/с),
   лоток .0015/с. Подъём: забота игрока, кормление мозга, ванна,
   лоток, умывание. Настроение выводится из нужд; эпизоды
   грусти/плача живёт pd_mood (с окном после игры), здесь только
   сигналы и величины. Ничего не наказывает.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, state = PD.state;
  var KEY = 'pdhw:care';
  var S = null, mood = 'ok', saveT = 0, urgentSent = false, dirtySent = false;

  function load() {
    S = state ? state.get() : null;
    if (!S) { return; }
    if (typeof S.dirty !== 'number') { S.dirty = 0.04; }
    if (typeof S.toilet !== 'number') { S.toilet = 0.1; }
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (typeof d.dirty === 'number') { S.dirty = Math.min(d.dirty, 0.5); }
      if (typeof d.toilet === 'number') { S.toilet = Math.min(d.toilet, 0.6); }
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ dirty: S.dirty, toilet: S.toilet })); } catch (e) {} }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function emit(k, d) { if (core) { core.emit(k, d); } }
  function derive() {
    if (!S) { return 'ok'; }
    if (S.toilet > 0.78) { return 'urgent'; }
    if (S.dirty > 0.62) { return 'dirty'; }
    if (S.needs.hunger < 38 || S.needs.fun < 32) { return 'sad'; }
    if (S.needs.energy < 25) { return 'sleepy'; }
    return 'ok';
  }
  function step(dt) {
    if (!S) { load(); if (!S) { return; } }
    S.dirty = clamp(S.dirty + dt * 0.0006, 0, 1);
    S.toilet = clamp(S.toilet + dt * 0.0015, 0, 1);
    S.needs.hunger = clamp(S.needs.hunger - dt * 0.12, 8, 100);
    S.needs.fun = clamp(S.needs.fun - dt * 0.06, 8, 100);
    var m = derive();
    if (m !== mood) { mood = m; emit('care:mood', { mood: m }); }
    if (S.toilet > 0.78 && !urgentSent) { urgentSent = true; emit('toilet:urgent', {}); }
    if (S.toilet < 0.5) { urgentSent = false; }
    if (S.dirty > 0.62 && !dirtySent) { dirtySent = true; emit('dirty:high', {}); }
    if (S.dirty < 0.4) { dirtySent = false; }
    saveT += dt;
    if (saveT > 4) { saveT = 0; save(); }
  }
  function clean(v) { if (!S) { return; } S.dirty = clamp(S.dirty - v, 0, 1); emit('care:clean', { dirty: S.dirty }); save(); }
  function useToilet() { if (!S) { return; } S.toilet = 0; urgentSent = false; emit('toilet:used', {}); save(); }
  load();
  if (core) {
    core.onFrame(step);
    core.on('bowl:meal', function () { if (S) { S.toilet = clamp(S.toilet + 0.12, 0, 1); S.dirty = clamp(S.dirty + 0.06, 0, 1); } });
    core.on('cat:ate', function () { if (S) { S.dirty = clamp(S.dirty + 0.02, 0, 1); } });
    core.on('bowl:filled', function () { if (S) { S.toilet = clamp(S.toilet + 0.05, 0, 1); } });
    core.on('ball:offered', function () { if (S) { S.dirty = clamp(S.dirty + 0.02, 0, 1); } });
    core.on('play:full', function () { if (S) { S.dirty = clamp(S.dirty + 0.04, 0, 1); } });
    core.on('pet', function () { if (S) { S.needs.fun = clamp(S.needs.fun + 4, 8, 100); } });
    core.on('reset', function () { if (S) { S.dirty = 0.04; S.toilet = 0.05; } save(); });
    core.on('destroyed', save);
  }
  PD.care = {
    get: function () { return S ? { dirty: S.dirty, toilet: S.toilet } : { dirty: 0, toilet: 0 }; },
    mood: function () { return mood; },
    clean: clean, useToilet: useToilet,
    stats: function () { return { mood: mood, dirty: +(S ? S.dirty : 0).toFixed(2), toilet: +(S ? S.toilet : 0).toFixed(2) }; }
  };
})();