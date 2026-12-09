/* ============================================================
   Пушистый Друг · pd_face.js
   Выражение. Мозг говорит «радость» — файл сам решает, что при
   этом делают глаза, рот, уши и хвост. Владеет только головой:
   корпус и лапы не трогает, ими правит мозг через риг.
   Против фальши: интервалы случайные, уши живут вразнобой,
   взгляд скачками и голова отстаёт, моргание неровное, иногда
   двойное, иногда медленное — кошачий знак доверия.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.face) { return; }
  var core = PD.core, rig = PD.rig, clock = PD.clock;

  /* настроение → лицо. Корпуса тут нет намеренно. */
  var MOODS = {
    idle:      { eyes: 'open',   mouth: 'smile', el: 0,   er: 0,   ts: 1.0, purr: 0, bl: .55, ar: .25 },
    curious:   { eyes: 'wide',   mouth: 'small', el: -9,  er: -7,  ts: 1.7, purr: 0, bl: .6,  ar: .7 },
    happy:     { eyes: 'happy',  mouth: 'happy', el: -4,  er: -3,  ts: 2.1, purr: 0, bl: 1,   ar: .6 },
    content:   { eyes: 'sleepy', mouth: 'smile', el: 5,   er: 4,   ts: .65, purr: 1, bl: 1,   ar: .15 },
    affection: { eyes: 'happy',  mouth: 'small', el: 6,   er: 5,   ts: .5,  purr: 1, bl: 1,   ar: .1 },
    playful:   { eyes: 'wide',   mouth: 'happy', el: -8,  er: -6,  ts: 2.8, purr: 0, bl: .8,  ar: .85 },
    hunting:   { eyes: 'wide',   mouth: 'small', el: -12, er: -11, ts: 3.4, purr: 0, bl: .45, ar: 1 },
    eating:    { eyes: 'happy',  mouth: 'chew',  el: -3,  er: -2,  ts: 1.9, purr: 0, bl: .9,  ar: .4 },
    sleepy:    { eyes: 'sleepy', mouth: 'small', el: 9,   er: 8,   ts: .45, purr: 0, bl: .5,  ar: .08 },
    asleep:    { eyes: 'closed', mouth: 'small', el: 11,  er: 10,  ts: .3,  purr: .3, bl: .4, ar: 0 },
    startled:  { eyes: 'wide',   mouth: 'small', el: -15, er: -14, ts: 3.8, purr: 0, bl: .35, ar: 1 }
  };

  var mood = 'idle', prevEyes = 'open';
  var arousal = .25, interest = null, wander = { x: 0, y: 0 };
  var gaze = { x: 0, y: 0 }, head = { x: 0, y: 0 };
  var sacT = 0, blinkT = 1.8, blinkLeft = 0, blinkKind = 'normal', dblLeft = 0;
  var earL = 0, earR = 0, flickL = 0, flickR = 0, flickT = 2.4;
  var frameId = 0, seed = Math.random() * 100;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function nz(t, s) { return Math.sin(t * .7 + s) * .5 + Math.sin(t * 1.31 + s * 2.3) * .3 + Math.sin(t * 2.17 + s * .7) * .2; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function setMood(name, hold) {
    if (!MOODS[name]) { return; }
    mood = name;
    var m = MOODS[name];
    prevEyes = m.eyes;
    arousal = m.ar;
    if (rig) {
      rig.face({ eyes: m.eyes, mouth: m.mouth });
      rig.pose({ ts: m.ts, purr: m.purr, bl: m.bl });
      rig.tremble(name === 'hunting' ? 7 : 0);
    }
    if (core) { core.emit('face:mood', { mood: name }); }
    if (hold && clock) { clock.after('face:mood', function () { setMood('idle'); }, hold * 1000); }
  }

  /* точка внимания в долях сцены: 0..1, центр морды примерно .5/.62 */
  function lookAt(nx, ny) { interest = (nx == null) ? null : { x: nx, y: ny }; }
  function excite(v) { arousal = clamp(arousal + v, 0, 1); }

  function blink(kind) {
    if (!rig || mood === 'asleep') { return; }
    blinkKind = kind || 'normal';
    blinkLeft = blinkKind === 'slow' ? rnd(.34, .52) : rnd(.085, .135);
    rig.face({ eyes: 'closed' });
  }
  function slowBlink() { blink('slow'); }

  /* ---- взгляд: скачок, удержание, голова догоняет позже ---- */
  function stepGaze(dt, t) {
    sacT -= dt;
    if (sacT <= 0) {
      var bx, by;
      if (interest) {
        bx = clamp((interest.x - .5) * 2.4, -1, 1);
        by = clamp((interest.y - .62) * 2.4, -1, 1);
        sacT = rnd(.22, .7);
      } else {
        /* без цели глаза гуляют: чаще по горизонтали, изредка вверх */
        bx = clamp(wander.x + rnd(-.55, .55), -1, 1);
        by = clamp(wander.y + rnd(-.3, .3), -.8, .8);
        wander.x = bx; wander.y = by;
        sacT = rnd(.5, 1.9);
        if (Math.random() < .18) { bx = 0; by = 0; sacT = rnd(.9, 2.2); }   /* смотрит в упор */
      }
      var jump = Math.abs(bx - gaze.x) + Math.abs(by - gaze.y);
      gaze.x = bx; gaze.y = by;
      /* на большом скачке кошка моргает — так гасится смаз */
      if (jump > .8 && Math.random() < .45 && blinkLeft <= 0) { blink('normal'); }
    }
    /* микротремор взгляда: живой глаз не стоит колом */
    var jx = nz(t * 3.1, seed) * .035, jy = nz(t * 2.7, seed + 9) * .028;
    var dilate = 1 + arousal * .34 + (mood === 'hunting' ? .08 : 0);
    if (rig) {
      rig.track((gaze.x + jx) * 4.6, (gaze.y + jy) * 3.2, dilate);
    }
    /* голова отстаёт от глаз — это и читается как живое */
    var k = 1 - Math.pow(.06, dt);
    head.x += (gaze.x - head.x) * k;
    head.y += (gaze.y - head.y) * k;
    if (rig) {
      rig.pose({ hx: head.x * 5.2, hr: head.x * 3.4, hy: head.y * 2.4 + nz(t * .9, seed + 3) * .5 });
    }
  }

  /* ---- моргание: неровное, иногда двойное, иногда медленное ---- */
  function stepBlink(dt) {
    if (blinkLeft > 0) {
      blinkLeft -= dt;
      if (blinkLeft <= 0) {
        if (blinkKind === 'normal' && dblLeft <= 0 && Math.random() < .16) {
          dblLeft = rnd(.07, .12);
        } else if (rig) { rig.face({ eyes: prevEyes }); }
      }
      return;
    }
    if (dblLeft > 0) {
      dblLeft -= dt;
      if (dblLeft <= 0) { blink('normal'); dblLeft = -1; }
      return;
    }
    if (dblLeft < 0) { dblLeft = 0; }
    blinkT -= dt;
    if (blinkT <= 0) {
      if (mood === 'asleep') { blinkT = rnd(2, 4); return; }
      if ((mood === 'content' || mood === 'affection') && Math.random() < .5) { blink('slow'); }
      else { blink('normal'); }
      /* интервал гуляет широко: ровный ритм выдаёт куклу */
      blinkT = rnd(1.9, 6.4) * (mood === 'hunting' ? 1.9 : 1) * (arousal > .7 ? .7 : 1);
    }
  }

  /* ---- уши: независимо, с редким одиночным дёрганьем ---- */
  function stepEars(dt, t) {
    var m = MOODS[mood];
    flickT -= dt;
    if (flickT <= 0) {
      flickT = rnd(2.6, 8.5);
      if (Math.random() < .5) { flickL = rnd(-9, -4); } else { flickR = rnd(-9, -4); }
    }
    flickL += (0 - flickL) * (1 - Math.pow(.002, dt));
    flickR += (0 - flickR) * (1 - Math.pow(.002, dt));
    var tl = m.el + nz(t * .55, seed + 1) * 2.2 + flickL;
    var tr = m.er + nz(t * .48, seed + 7) * 2.2 + flickR;
    /* ухо поворачивается к тому, что интересно */
    if (interest) { var turn = clamp((interest.x - .5) * 8, -6, 6); tl -= turn * .4; tr += turn * .4; }
    earL = tl; earR = tr;
    if (rig) { rig.pose({ el: earL, er: earR }); }
  }

  function step(dt, now) {
    var t = now || 0;
    arousal += (MOODS[mood].ar - arousal) * (1 - Math.pow(.35, dt));
    stepGaze(dt, t);
    stepBlink(dt);
    stepEars(dt, t);
  }

  /* ---- события шины: лицо реагирует само, мозг не дёргает параметры ---- */
  if (core) {
    frameId = core.onFrame(step);
    core.on('pet', function () { setMood('affection', 3.2); slowBlink(); });
    core.on('care', function () { setMood('happy', 2.4); });
    core.on('sleep', function () { setMood('asleep'); });
    core.on('wake', function () { setMood('sleepy', 2.2); });
    core.on('low', function () { if (mood === 'idle') { setMood('curious', 2); } });
    core.on('destroyed', destroy);
  }

  function destroy() {
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    interest = null;
  }

  PD.face = {
    setMood: setMood, lookAt: lookAt, excite: excite,
    blink: blink, slowBlink: slowBlink, destroy: destroy,
    moods: Object.keys(MOODS),
    current: function () { return mood; },
    stats: function () {
      return { mood: mood, arousal: +arousal.toFixed(2), gaze: +gaze.x.toFixed(2),
        watching: !!interest, blinkIn: +blinkT.toFixed(2) };
    }
  };
})();