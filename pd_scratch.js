 /* ============================================================
   Пушистый Друг · pd_scratch.js
   Внезапное почёсывание, как у настоящего кота: вдруг зачесался
   бок или ухо. Кот садится, наклоняет голову к боку, ЗАДНЯЯ лапа
   быстро молотит (передние лапы стоят на полу — никакой
   «оторванной лапы»), ухо дёргается, хвост дёргается, затем
   встряска и возврат к делам. Чаще, когда грязный. Только в
   спокойных состояниях мозга и вне эпизода грусти/плача/любви.
   Стоя после мозга в порядке загрузки, на время почёсывания
   поза главная; слой эмоций перебивает его при эпизоде.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, rig = PD.rig, face = PD.face, fx = PD.particles;
  var CALM = { idle: 1, feign: 1, watch: 1, sniff: 1, shift: 1, groom: 1, flop: 1, stretch: 1, sit: 1 };
  var act = 'off', t = 0, next = 18, side = 1, said = false;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function calm() { return !PD.brain || !!CALM[PD.brain.state()]; }
  function upset() { var st = PD.mood && PD.mood.stats ? PD.mood.stats() : null; return !!st && (st.variant === 'sad' || st.variant === 'cry' || st.variant === 'love'); }
  function dirty() { return PD.care ? PD.care.get().dirty : 0; }
  function start() {
    act = 'tilt'; t = 0; said = false;
    side = Math.random() < 0.5 ? -1 : 1;
    if (face) { face.setMood('curious', 1.2); }
  }
  function step(dt, now) {
    if (act === 'off') {
      next -= dt * (1 + dirty() * 1.6);
      if (next <= 0) {
        next = rnd(24, 55);
        if (calm() && !upset() && Math.random() < 0.8) { start(); }
      }
      return;
    }
    t += dt;
    if (!calm() || upset()) { act = 'off'; return; }
    if (act === 'tilt') {
      rig.pose({ ry: 4, sy: 0.96, sx: 1.03, hr: 10 * side, hy: 3, el: 4 * side, er: -2 * side, tr: -8 * side, pl: 0, pr: 0, plY: 0, prY: 0 });
      if (t > 0.28) { act = 'scratch'; t = 0; if (core) { core.emit('scratch', {}); } }
    } else if (act === 'scratch') {
      var beat = Math.sin(t * 34);
      rig.pose({
        ry: 5, sy: 0.94, sx: 1.04, rx: beat * 1.6,
        hr: 14 * side, hy: 4, el: 8 * side, er: -4 * side,
        hl: side < 0 ? -46 + beat * 14 : -6,
        hrr: side > 0 ? 46 - beat * 14 : 6,
        pl: 0, pr: 0, plY: 0, prY: 0,
        tr: -18 * side + beat * 5, tt: 5
      });
      if (face) { face.setMood('content', 0.4); }
      if (!said && t > 0.3) {
        said = true;
        var b = document.getElementById('pdBub') || document.getElementById('pdGBub');
        if (b) { b.textContent = 'Ой, чешется!'; b.classList.add('on'); }
      }
      if (fx && Math.random() < dt * 4) {
        var pet = document.getElementById('pdPet') || document.getElementById('pdGPet');
        if (pet) { fx.burstAt(pet, 'dust', 1); }
      }
      if (t > rnd(0.9, 1.3)) { act = 'shake'; t = 0; }
    } else if (act === 'shake') {
      var w = Math.sin(t * 30);
      rig.pose({ rx: w * 5, ry: w * 2, hr: w * 7, el: -6, er: -6, tr: w * 9, sy: 1, sx: 1, hl: 0, hrr: 0, pl: 0, pr: 0, plY: 0, prY: 0 });
      if (t > 0.34) {
        act = 'off';
        rig.pose({ rx: 0, ry: 0, hr: 0, hy: 0, el: 0, er: 0, tr: 0, hl: 0, hrr: 0, pl: 0, pr: 0, plY: 0, prY: 0, sy: 1, sx: 1 });
        if (face) { face.setMood('idle'); }
      }
    }
  }
  if (core) { core.onFrame(step); }
  PD.scratch = { stats: function () { return { act: act, next: Math.round(next) }; } };
})();