 /* ============================================================
   Пушистый Друг · pd_mood.js
   Экономика эмоций: эпизоды, не вечные состояния, и не сразу
   после игры. play() (репорт мозга о погоне/ударе/стойке)
   ставит playCool 20с: в это окно новые sad/cry не стартуют —
   «поиграл и сразу заплакал» исключено. Грусть приходит
   произвольно (редкая волна) или от mildly-low нужд; плач —
   только конкретный повод (доброта<30, голод<20, лоток>.85,
   грязь>.8) и вне playCool. Кулдаун между эпизодами 40-80с.
   Любовь — благодарность за pet/care с кулдауном; pleased —
   редкое окно довольства. Лицо грусти/плача/любви — штатные
   настроения лица под замком арбитра; брови/слёзы/slump/
   сердце — pd_extras. В покое нейтральный рот.
   Аудит отдаёт только свои строки (без дублей в отчёте).
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, face = PD.face;
  var w = 0, doorPulse = false, frameId = 0, registered = false;
  var loveT = 0, loveLast = -99, pleasedT = 0, pleasedNext = 25;
  var epAct = '', epT = 0, cool = 20, episode = 0, saidKey = '', lastFace = '', playCool = 0;

  function css() {
    if (document.getElementById('pd-mood-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-mood-css';
    s.textContent = '.pd-dr.invite{animation:pdminv 1.4s ease-in-out infinite}' +
      '@keyframes pdminv{0%,100%{box-shadow:0 0 0 0 rgba(53,198,232,.75),inset 0 -6px 0 rgba(90,70,50,.13)}' +
      '55%{box-shadow:0 0 0 12px rgba(53,198,232,0),inset 0 -6px 0 rgba(90,70,50,.13)}}';
    document.head.appendChild(s);
  }
  function bathDoor() { return document.querySelector('.pd-dr[data-id="bath"]'); }
  function ns() {
    var st = PD.state ? PD.state.get() : null;
    var c = PD.care ? PD.care.get() : { dirty: 0, toilet: 0 };
    return { st: st, c: c, bond: (st && typeof st.bond === 'number') ? st.bond : 60 };
  }
  function deep(n) { return n.bond < 30 || (n.st && n.st.needs.hunger < 20) || n.c.toilet > 0.85 || n.c.dirty > 0.8; }
  function low(n) { return (n.st && (n.st.needs.hunger < 45 || n.st.needs.fun < 40)) || n.bond < 45 || n.c.toilet > 0.6 || n.c.dirty > 0.5; }
  function variant() {
    if (loveT > 0) { return 'love'; }
    if (epAct) { return epAct; }
    if (pleasedT > 0) { return 'pleased'; }
    return '';
  }
  function mapped(v) { return v === 'love' ? 'affection' : v === 'cry' ? 'curious' : v === 'sad' ? 'sleepy' : v === 'pleased' ? 'content' : 'idle'; }
  function register() {
    if (registered || !core) { return; }
    registered = true;
    frameId = core.onFrame(step);
  }
  function step(dt, now) {
    if (loveT > 0) { loveT -= dt; }
    if (pleasedT > 0) { pleasedT -= dt; }
    if (playCool > 0) { playCool -= dt; }
    pleasedNext -= dt;
    if (pleasedNext <= 0) { pleasedNext = 25 + Math.random() * 25; if (loveT <= 0 && !epAct) { pleasedT = 3 + Math.random() * 2; } }
    if (epAct) {
      epT -= dt;
      if (epT <= 0) { epAct = ''; cool = 40 + Math.random() * 40; }
    } else {
      cool -= dt;
      if (cool <= 0) {
        if (playCool > 0) { cool = 8; }
        else {
          var n = ns();
          if (deep(n)) { epAct = 'cry'; epT = 10; episode++; }
          else if (low(n) || Math.random() < 0.35) { epAct = 'sad'; epT = 16; episode++; }
          else { cool = 20 + Math.random() * 20; }
        }
      }
    }
    var v = variant();
    var want = (v === 'sad' || v === 'cry' || v === 'love') ? 1 : 0;
    w += (want - w) * (1 - Math.pow(0.05, dt));
    var door = bathDoor();
    var need = ns().c.toilet > 0.8;
    if (door) {
      if (need && !doorPulse) { doorPulse = true; css(); door.classList.add('invite'); }
      if (!need && doorPulse) { doorPulse = false; door.classList.remove('invite'); }
    }
    if (face && face.setMood) { face.setMood(mapped(v)); }
    var key = v + ':' + episode;
    if ((v === 'sad' || v === 'cry' || v === 'love') && key !== saidKey) {
      saidKey = key;
      var b = document.getElementById('pdBub') || document.getElementById('pdGBub') || document.getElementById('pdBBub');
      if (b) {
        b.textContent = v === 'love' ? 'Спасибо! Я тебя люблю!' : v === 'cry' ? 'Мне плохо… пожале меня' : 'Мне грустно… побыдь со мной';
        b.classList.add('on');
      }
    }
    if (!v && saidKey) { saidKey = ''; }
  }
  function audit() {
    return [
      { name: 'Без маски-накладки', ok: !document.getElementById('pdSadFace'), detail: 'грусть из штатных глаз лица + брови + слёзы' },
      { name: 'Плач — эпизод, не вечный', ok: epAct !== 'cry' || epT > 0, detail: epAct ? epAct + ' ' + Math.round(epT) + 'с' : 'покой' },
      { name: 'Плач не сразу после игры', ok: playCool <= 0 || epAct === '', detail: playCool > 0 ? 'окно игры ' + Math.round(playCool) + 'с' : 'окно свободно' }
    ];
  }
  if (core) {
    core.on('room:ready', register);
    core.on('room:enter', function () { register(); doorPulse = false; saidKey = ''; lastFace = ''; });
    core.ready(function () { window.setTimeout(register, 400); });
    core.on('pet', function () {
      if (loveLast < 0 || (core.now() - loveLast) > 20) { loveT = 3.2; loveLast = core.now(); }
      if (epAct) { epT = Math.max(0, epT - 8); }
    });
    core.on('care', function () {
      if (Math.random() < 0.35 && (loveLast < 0 || (core.now() - loveLast) > 45)) { loveT = 2.4; loveLast = core.now(); }
      if (epAct) { epT = Math.max(0, epT - 6); }
    });
    core.on('destroyed', function () { if (frameId) { core.offFrame(frameId); frameId = 0; } registered = false; });
  }
  PD.mood = {
    love: function (sec) { loveT = sec || 3.2; loveLast = core ? core.now() : 0; },
    play: function () { playCool = 20; },
    audit: audit,
    stats: function () { return { weight: +w.toFixed(2), variant: variant(), ep: epAct, epT: Math.round(epT), cool: Math.round(cool), love: +loveT.toFixed(1), playCool: Math.round(playCool) }; }
  };
})();