 /* ============================================================
   Пушистый Друг · pd_brain.js
   Фазовый планировщик PLAY → CARE → REST с комнатными сценариями.
   ФИКС ТЕЛА: в фазе PLAY (первые 90с и далее до 120с подряд) тело
   ВСЕГДА четвероногое — никаких сидячих вставок между действиями:
   ходьба→подход→бросок→удар→прыжок→ходьба идут цепочкой, поза
   quad не перекатывается. Сидячее тело только в REST, CARE-сит,
   сне, умывании и по касанию (touchSit). Почёсывание в PLAY не
   переключает тело (extras гейтит по фазе).
   Первый PLAY = 90с просто с мячиком; PLAY 60-90с и не более 120с
   подряд → REST сидя 20-35с с зевком; CARE по комнате: кухня —
   миска (пустая мигает, кот подходит, садится, ждёт насыпки, ест),
   ванная — умывание/лоток-сигнал, игровая — умывание лап,
   спальня — сон, поляна — обнюхивание/бабочка.
   Касание кота = мгновенно садится (0.18с), пауза 2.5с, затем PLAY
   снова в четвероногом теле. Эпизоды грусти/плача/любви уважаются.
   Рамки: кухня [.34,.60] (подход к миске до .30), игровая
   [.22,.85], спальня [.25,.60], ванная/поляна — на месте.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face, fx = PD.particles, state = PD.state;

  var pet = null, sh = null, ballEl = null;
  var x = 0.42, act = 'idle', t = 0, dur = 0, tx = 0.42, from = 0.42, spd = 0, phase = 0;
  var nextAct = 0.5, micro = 0, microKind = '', interest = null, interestTtl = 0;
  var frameId = 0, lastPh = 0, lastNow = 0, ballLastX = null, moodHold = 0, target = 'idle';
  var ballCool = 0, playStreak = 0, pendingWalk = null, playCount = 0;
  var posture = 'quad', dir = 1, arc = 0;
  var ph = 'play', phT = 0, playT = 0, playDur = 90, restDur = 25, roomT = 0, firstBurst = true;
  var careState = '', begSaid = false, bowlPulse = false, touchRest = 0;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function emo() { var st = PD.mood && PD.mood.stats ? PD.mood.stats() : null; return st ? st.variant : ''; }
  function upset() { var e = emo(); return e === 'sad' || e === 'cry'; }
  function inPlay() { return ph === 'play' && touchRest <= 0 && !upset(); }
  function say(txt, h) {
    var b = document.getElementById('pdBub') || document.getElementById('pdGBub') ||
            document.getElementById('pdPBub') || document.getElementById('pdBBub');
    if (!b) { return; }
    b.textContent = txt; b.classList.add('on');
    if (clock) { clock.after('say', function () { b.classList.remove('on'); }, (h || 2.2) * 1000); }
  }
  function calmState() { return act === 'idle' || act === 'sit' || act === 'groom' || act === 'sniff' || act === 'micro'; }
  function roomMode() {
    if (PD.garden && PD.garden.isInside()) { return 'garden'; }
    if (PD.roomBath && PD.roomBath.isInside()) { return 'bath'; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 'bed'; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 'play'; }
    return 'kitchen';
  }
  function bounds(mode) {
    if (mode === 'play') { return [0.22, 0.85]; }
    if (mode === 'bed') { return [0.25, 0.60]; }
    if (mode === 'bath') { return [0.50, 0.62]; }
    if (mode === 'garden') { return [0.30, 0.70]; }
    return [0.34, 0.60];
  }
  function inPlace(mode) { return mode === 'bath' || mode === 'garden'; }
  function sceneRect() { var s = document.getElementById('scene'); return s ? s.getBoundingClientRect() : null; }
  function normX(cx) { var r = sceneRect(); return r && r.width ? (cx - r.left) / r.width : null; }
  function bowl() { return PD.world && PD.world.bowl ? PD.world.bowl() : null; }
  function bind() {
    var ids = ['pdPet', 'pdBPet', 'pdPPet', 'pdGPet', 'pdBedPet'];
    pet = null;
    for (var i = 0; i < ids.length; i++) { var el = document.getElementById(ids[i]); if (el) { pet = el; break; } }
    if (!pet) { sh = null; ballEl = null; return; }
    sh = pet.querySelector('.pd-psh') || pet.querySelector('.pd-gsh');
    ballEl = document.getElementById('pdBall') || document.querySelector('.pd-ball');
    var l = parseFloat(pet.style.left);
    x = isFinite(l) ? l / 100 : 0.42;
    x = clamp(x, bounds(roomMode())[0], bounds(roomMode())[1]);
    act = 'idle'; nextAct = 0.3; spd = 0;
    if (!pet.__pdTouch) {
      pet.__pdTouch = true;
      pet.addEventListener('pointerdown', function () { touchSit(); }, false);
    }
  }
  function touchSit() {
    if (act === 'sleep') { return; }
    posture = 'sit';
    pendingWalk = null;
    spd = 0;
    touchRest = 2.5;
    act = 'sitdown'; t = 0; dur = 0.18; target = 'sit';
    nextAct = rnd(1.2, 2);
  }
  function ballX() {
    if (PD.world && PD.world.ball) { return PD.world.ball().x; }
    if (!ballEl || !ballEl.parentNode) { ballEl = document.getElementById('pdBall') || document.querySelector('.pd-ball'); }
    var r = sceneRect();
    if (!ballEl || !r || !r.width) { return null; }
    var b = ballEl.getBoundingClientRect();
    return (b.left - r.left + b.width / 2) / r.width;
  }
  function bflyX() {
    if (!PD.butterfly || !PD.butterfly.stats) { return null; }
    var st = PD.butterfly.stats();
    return st && st.built && typeof st.x === 'number' ? st.x : null;
  }
  function reportPlay() { if (PD.mood && PD.mood.play) { PD.mood.play(); } }
  function setPulse(on) {
    bowlPulse = on;
    if (PD.world && PD.world.pulse) { PD.world.pulse('bowl', on); }
  }
  function goWalk(nx, next) {
    var b = bounds(roomMode());
    var lo = (next === 'eat' || next === 'beg') ? Math.min(0.30, b[0]) : b[0];
    from = x; tx = clamp(nx, lo, b[1]);
    pendingWalk = { tx: tx, next: next || 'idle' };
    if (act === 'walk') { t = 0; spd = 0; target = pendingWalk.next; return; }
    act = 'stand'; t = 0; dur = 0.22;
  }
  function beginWalk() {
    from = x; tx = pendingWalk ? pendingWalk.tx : x;
    target = pendingWalk ? pendingWalk.next : 'idle';
    pendingWalk = null;
    dir = tx >= x ? 1 : -1;
    act = 'walk'; t = 0; spd = 0;
  }
  function sitDown(next, fast) {
    posture = 'sit';
    act = 'sitdown'; t = 0; dur = fast ? 0.18 : 0.22; target = next || 'idle';
  }
  function goJump(high) {
    var b = bounds(roomMode());
    act = 'jump'; t = 0; dur = high ? 0.72 : 0.55;
    from = x; tx = clamp(x + rnd(-0.10, 0.10), b[0], b[1]);
    dir = tx >= x ? 1 : -1;
    setMood('playful', 1.2);
  }
  function goPounce(nx) {
    var b = bounds(roomMode());
    act = 'pounce'; t = 0; dur = 0.62;
    from = x; tx = clamp(nx, b[0], b[1]);
    dir = tx >= x ? 1 : -1;
    setMood('hunting', 1.2);
    reportPlay();
    say(pick(['Мяч! Мой!', 'Догоню!', 'Прыг!']), 1.5);
  }
  function setMood(m, hold) { if (face && face.setMood) { face.setMood(m, hold || 1.6); } moodHold = hold || 1.6; }
  function microStart(kind) {
    microKind = kind; micro = 0; act = 'micro';
    dur = kind === 'yawn' ? 1.5 : kind === 'stretch' ? 1.3 : kind === 'zoom' ? 1.4 : rnd(0.5, 0.9);
    if (kind === 'alert') { setMood('curious', 1.4); }
    if (kind === 'yawn') { setMood('sleepy', 1.6); }
    if (kind === 'bow') { setMood('playful', 1.4); }
  }
  function startPhase(p) {
    ph = p; phT = 0;
    if (p === 'play') {
      playT = 0;
      playDur = firstBurst ? 90 : rnd(60, 90);
      firstBurst = false;
      posture = 'quad';
      nextAct = 0.2;
    } else if (p === 'rest') {
      restDur = rnd(20, 35);
      sitDown('sit');
      microStart('yawn');
    } else if (p === 'care') {
      careState = '';
      begSaid = false;
      var mode = roomMode();
      if (mode === 'kitchen') {
        var bw = bowl();
        if (bw && bw.food > 0.05) { careState = 'eat'; goWalk(bw.x + 0.13, 'eat'); }
        else { careState = 'beg'; setPulse(true); goWalk((bw ? bw.x : 0.17) + 0.13, 'beg'); }
      } else if (mode === 'bath') {
        if (PD.care && PD.care.get().toilet > 0.6 && core) { core.emit('toilet:urgent', {}); }
        careState = 'wash'; act = 'groom'; t = 0; dur = 2.2;
      } else if (mode === 'bed') {
        careState = 'sleep'; posture = 'sit'; act = 'sleep'; t = 0; dur = 12; setMood('asleep');
      } else if (mode === 'garden') {
        careState = 'wash'; act = 'sniff'; t = 0; dur = 1.6;
      } else {
        careState = 'wash'; act = 'groom'; t = 0; dur = 2.2;
      }
    }
  }
  function careDone() {
    setPulse(false);
    careState = '';
    startPhase('rest');
  }
  function playAct() {
    var mode = roomMode();
    var bx = ballX(), fx2 = bflyX();
    playCount++;
    posture = 'quad';
    if (mode === 'kitchen' && bx != null) {
      var dist = Math.abs(bx - x);
      if (dist > 0.12) { goWalk(clamp(bx, bounds(mode)[0], bounds(mode)[1]), 'idle'); return; }
      if (ballCool <= 0) { goPounce(bx); return; }
      if (playCount % 3 === 0) { goJump(true); say(pick(['Вверх!', 'Хоп!']), 1.1); return; }
      var r = Math.random();
      if (r < 0.4) { microStart('zoom'); }
      else if (r < 0.7) { goWalk(rnd(bounds(mode)[0], bounds(mode)[1]), 'idle'); }
      else { goJump(false); }
      return;
    }
    if (mode === 'garden' && fx2 != null && Math.random() < 0.5) { act = 'stalk'; t = 0; dur = rnd(0.7, 1.1); dir = fx2 >= x ? 1 : -1; setMood('hunting', 1.2); reportPlay(); return; }
    if (inPlace(mode)) {
      var r2 = Math.random();
      if (r2 < 0.4) { microStart('zoom'); }
      else if (r2 < 0.6) { microStart('stretch'); }
      else if (r2 < 0.8) { microStart(pick(['ear', 'tail', 'look', 'alert'])); }
      else { act = 'sniff'; t = 0; dur = 1.4; }
      return;
    }
    if (playCount % 3 === 0) { goJump(true); say(pick(['Вверх!', 'Хоп!']), 1.1); return; }
    var r3 = Math.random();
    if (r3 < 0.4) { microStart('zoom'); }
    else if (r3 < 0.7) { goWalk(rnd(bounds(mode)[0], bounds(mode)[1]), 'idle'); }
    else if (r3 < 0.85) { goJump(Math.random() < 0.4); }
    else { microStart('bow'); }
  }
  function scheduleNext() {
    if (touchRest > 0) { sitDown('sit'); return; }
    if (upset()) {
      posture = 'sit';
      if (Math.random() < 0.6) { sitDown('sit'); }
      else { act = 'groom'; t = 0; dur = rnd(1.6, 2.6); }
      return;
    }
    if (ph === 'play') { playAct(); return; }
    if (ph === 'rest') { sitDown('sit'); return; }
    if (careState === 'beg') {
      posture = 'sit';
      act = 'sit'; t = 0; dur = 30;
      if (face && face.lookAt) { var bw = bowl(); face.lookAt(bw ? bw.x : 0.17, 0.85); }
      if (!begSaid) { begSaid = true; say('Миска пустая… насыпь?', 2.4); }
      return;
    }
    if (careState === 'wash') { act = 'groom'; t = 0; dur = 2.2; return; }
    if (careState === 'sleep') { posture = 'sit'; act = 'sleep'; t = 0; dur = 12; return; }
    if (careState === 'eat') { var bw2 = bowl(); goWalk((bw2 ? bw2.x : 0.17) + 0.13, 'eat'); return; }
    careDone();
  }
  function batBall() {
    if (PD.world) {
      var d2 = (PD.world.ball().x >= x) ? 1 : -1;
      PD.world.nudgeBall(d2 * 0.7, -0.3);
      PD.world.ejectBall();
    }
    if (core) { core.emit('ball:bat', { x: x }); }
    if (PD.audio) { PD.audio.play('pop'); }
    if (fx && pet) { fx.burstAt(pet, 'star', 3); }
    if (state) { state.add('fun', 5); }
    reportPlay();
    playStreak++;
    ballCool = playStreak >= 2 ? rnd(4, 7) : rnd(1.5, 3);
    if (playStreak >= 2) { playStreak = 0; }
  }
  function step(dt, nowParam) {
    var now = (typeof nowParam === 'number' && isFinite(nowParam)) ? nowParam : (performance.now() / 1000);
    if (!isFinite(dt) || dt <= 0) { dt = lastNow ? clamp(now - lastNow, 0.001, 0.05) : 0.016; }
    lastNow = now;
    var mode = roomMode();
    if (!pet || !pet.parentNode) { bind(); if (!pet) { return; } }
    t += dt;
    roomT += dt; phT += dt;
    if (ph === 'play') { playT += dt; posture = 'quad'; }
    if (touchRest > 0) { touchRest -= dt; }
    if (moodHold > 0) { moodHold -= dt; }
    if (ballCool > 0) { ballCool -= dt; }
    if (interestTtl > 0) { interestTtl -= dt; if (interestTtl <= 0) { interest = null; } }
    if (PD.world && PD.world.setCatPos) { PD.world.setCatPos(x, 0.15); }
    var bx = ballX();
    if (bx != null && ballLastX != null && Math.abs(bx - ballLastX) > 0.003 && ph === 'play' && !upset()) {
      interest = bx; interestTtl = 2.2;
    }
    ballLastX = bx;
    var m = PD.care ? PD.care.mood() : 'ok';
    var slow = upset() ? 0.6 : 1;
    var motion = reduced ? 0 : 1;
    if (ph === 'play' && phT >= playDur && roomT >= 90) { startPhase('care'); }
    else if (ph === 'play' && playT >= 120) { startPhase('rest'); }
    else if (ph === 'rest' && phT >= restDur && touchRest <= 0) { startPhase('play'); }
    if (upset() && (act === 'pounce' || act === 'bat' || act === 'stalk' || act === 'jump' || act === 'eat' || act === 'lick')) { sitDown('sit'); }
    arc = 0;

    if (act === 'idle') {
      if (rig) {
        rig.pose({ rx: 0, lean: 0, sx: 1, sy: 1 + Math.sin(now * 1.9) * 0.016 * motion,
          ry: Math.sin(now * 1.9) * 2.4 * motion, pl: 0, pr: 0, plY: 0, prY: 0, hl: 0, hrr: 0,
          tr: Math.sin(now * 1.1) * 8 * motion, tt: Math.sin(now * 2.3) * 3 * motion,
          hr: 0, hx: 0, hy: 0, el: 0, er: 0 });
      }
      nextAct -= dt;
      if (nextAct <= 0) { nextAct = inPlay() ? rnd(0.2, 0.5) : rnd(0.6, 1.2); scheduleNext(); }
    } else if (act === 'stand') {
      var u0 = clamp(t / dur, 0, 1);
      if (rig) { rig.pose({ rx: 0, lean: 0, sy: 0.98 + 0.08 * u0, ry: 2 - 8 * u0, pl: 0, pr: 0, plY: 0, prY: 0, hl: -12 + 12 * u0, hrr: 12 - 12 * u0, tr: 0 }); }
      if (t >= dur) { beginWalk(); }
    } else if (act === 'sitdown') {
      var u1 = clamp(t / dur, 0, 1);
      if (rig) { rig.pose({ rx: 0, lean: 0, sy: 1.06 - 0.08 * u1, ry: -6 + 8 * u1, pl: 0, pr: 0, plY: 0, prY: 0, hl: -12 * u1, hrr: 12 * u1, tr: 0 }); }
      if (t >= dur) {
        if (target === 'sit') { act = 'sit'; t = 0; dur = (ph === 'rest' || careState === 'beg') ? 30 : rnd(2, 3.6); }
        else { act = 'idle'; nextAct = inPlay() ? 0.2 : rnd(0.4, 0.9); if (inPlay()) { posture = 'quad'; } }
      }
    } else if (act === 'micro') {
      micro += dt;
      var p = clamp(micro / dur, 0, 1), s = Math.sin(p * Math.PI);
      if (microKind === 'ear') { rig.pose({ el: -14 * s, er: 4 * s, hr: 3 * s }); }
      else if (microKind === 'tail') { rig.pose({ tr: -30 * s, tt: 8 * s }); }
      else if (microKind === 'shift') { rig.pose({ lean: 4 * s, sx: 1 + 0.03 * s, pl: -6 * s, pr: 6 * s }); }
      else if (microKind === 'look') { rig.pose({ hx: 10 * Math.sin(p * Math.PI * 2), hr: 6 * Math.sin(p * Math.PI * 2) }); }
      else if (microKind === 'alert') { rig.pose({ el: -18 * s, er: -18 * s, hy: -6 * s, sy: 1 + 0.05 * s, tr: 6 * s }); }
      else if (microKind === 'yawn') { rig.pose({ hy: 6 * s, hr: -4 * s, sy: 1 + 0.04 * s, pl: -8 * s, pr: 8 * s }); if (rig.face) { rig.face({ mouth: 'happy' }); } }
      else if (microKind === 'stretch') { rig.pose({ ry: -10 * s, sy: 1 + 0.1 * s, sx: 1 - 0.06 * s, pl: -30 * s, plY: -6 * s, pr: 10 * s, hl: -14 * s, hrr: 10 * s, tr: 14 * s }); }
      else if (microKind === 'bow') { rig.pose({ ry: 10 * s, sy: 0.9, pl: -34 * s, plY: -4 * s, pr: 6 * s, hl: -10 * s, hrr: 16 * s, tr: -20 * s }); }
      else if (microKind === 'zoom') {
        var b = bounds(mode);
        if (!inPlace(mode)) { x = clamp(x + Math.sin(now * 22) * 0.016 * motion, b[0], b[1]); dir = Math.sin(now * 22) >= 0 ? 1 : -1; }
        rig.pose({ ry: -Math.abs(Math.sin(now * 20)) * 6, lean: Math.sin(now * 20) * 6, pl: Math.sin(now * 24) * 32, pr: Math.sin(now * 24 + Math.PI) * 32, hl: Math.sin(now * 24 + Math.PI) * 26, hrr: Math.sin(now * 24) * 26, tr: Math.sin(now * 18) * 20 });
        if (fx && motion && Math.random() < dt * 8) { fx.burstAt(pet, 'dust', 1); }
      }
      if (p >= 1) {
        act = 'idle'; nextAct = inPlay() ? rnd(0.15, 0.4) : rnd(0.5, 1);
        if (inPlay()) { posture = 'quad'; }
        rig.pose({ el: 0, er: 0, hr: 0, hx: 0, hy: 0, lean: 0, tr: 0, tt: 0, pl: 0, pr: 0, plY: 0, prY: 0, sy: 1, sx: 1, ry: 0, hl: 0, hrr: 0 });
        if (rig.face) { rig.face({ mouth: 'small' }); }
      }
    } else if (act === 'walk') {
      var dd = tx - x, dist = Math.abs(dd);
      if (dist < 0.015) {
        x = tx; spd = 0;
        if (target === 'eat') { act = 'eat'; t = 0; dur = 2.4; setMood('eating', 2.6); say('Ням-ням…', 1.6); }
        else if (target === 'beg') { careState = 'beg'; sitDown('sit', true); }
        else if (inPlay()) { posture = 'quad'; playAct(); }
        else { sitDown('idle'); }
      } else {
        var top = 0.30 * slow;
        spd += (top - spd) * (1 - Math.pow(0.004, dt));
        x += Math.sign(dd) * Math.min(spd * dt, dist);
        dir = dd >= 0 ? 1 : -1;
        phase += dt * (7 + spd * 40) * motion;
        var a = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
        if (rig) {
          rig.pose({ rx: 0, ry: -4 - Math.abs(Math.sin(phase * 2)) * 4 * motion,
            lean: Math.sign(dd) * (4 + spd * 8), sx: 1 + spd * 0.03, sy: 1.05 - spd * 0.02,
            pl: a * 30, plY: -Math.max(0, a) * 12, pr: b2 * 30, prY: -Math.max(0, b2) * 12,
            hl: b2 * 26, hrr: a * 26, tr: -Math.sign(dd) * (9 + spd * 16), tt: 0,
            hy: Math.sin(phase * 2) * 1.5 * motion, hr: Math.sign(dd) * 2 });
        }
        if (fx && motion && phase > lastPh + Math.PI) { lastPh = phase; fx.burstAt(pet, 'dust', 1); }
      }
    } else if (act === 'eat') {
      if (rig) { rig.pose({ ry: 8, hy: 10, hx: -8, hr: -6, pl: -6, pr: 6, plY: 2, prY: 2, hl: -8, hrr: 8, tr: -14, sy: 0.96, sx: 1.02 }); }
      if (rig.face) { rig.face({ mouth: 'chew' }); }
      if (fx && Math.random() < dt * 3) { fx.burstAt(pet, 'crumb', 1); }
      if (t >= dur) {
        if (PD.world && PD.world.meal) { PD.world.meal(); }
        if (state) { state.add('hunger', 35); state.care(); }
        setPulse(false);
        if (core) { core.emit('cat:ate', {}); }
        act = 'lick'; t = 0; dur = 1.2;
      }
    } else if (act === 'lick') {
      var lk = Math.sin(t * 8);
      if (rig) { rig.pose({ ry: 4, hy: 6, hr: -4 + lk * 3, pl: -10, pr: 6, plY: 0, prY: 0, hl: -8, hrr: 8, tr: -12, sy: 0.98 }); }
      if (rig.face) { rig.face({ mouth: 'lick' }); }
      if (t >= dur) {
        var d = PD.care ? PD.care.get().dirty : 0;
        if (d > 0.3) { posture = 'sit'; act = 'groom'; t = 0; dur = rnd(1.6, 2.4); setMood('content', 2); say('Умоюсь…', 1.4); }
        else { careDone(); }
      }
    } else if (act === 'jump') {
      var u2 = clamp(t / dur, 0, 1);
      arc = Math.sin(u2 * Math.PI);
      var squash = u2 < 0.16 ? (0.16 - u2) / 0.16 : (u2 > 0.86 ? (u2 - 0.86) / 0.14 : 0);
      x = from + (tx - from) * u2;
      if (rig) {
        rig.pose({ rx: 0, ry: -arc * 52 * motion, sy: 1 + arc * 0.1 - squash * 0.14,
          sx: 1 - arc * 0.06 + squash * 0.1, lean: 0,
          pl: -40 * arc, plY: -14 * arc, pr: -40 * arc, prY: -14 * arc,
          hl: 24 * arc, hrr: 24 * arc, tr: -18 * arc, tt: 0, hy: -6 * arc });
      }
      if (sh) { sh.style.transform = 'translateX(-50%) scale(' + (1 - arc * 0.4).toFixed(2) + ')'; sh.style.opacity = (1 - arc * 0.5).toFixed(2); }
      if (u2 >= 1) { act = 'land'; t = 0; dur = 0.24; if (fx && motion) { fx.burstAt(pet, 'dust', 4); } if (core) { core.emit('cat:jump', {}); } }
    } else if (act === 'land') {
      var q = clamp(1 - t / dur, 0, 1);
      if (rig) { rig.pose({ rx: 0, ry: 2 * q, sy: 1 - 0.1 * q, sx: 1 + 0.08 * q, pl: -6 * q, pr: 6 * q, plY: 0, prY: 0, hl: 0, hrr: 0, tr: 0 }); }
      if (sh) { sh.style.transform = 'translateX(-50%) scale(1)'; sh.style.opacity = 1; }
      if (t >= dur) {
        if (inPlay()) { posture = 'quad'; playAct(); }
        else { sitDown('idle'); }
      }
    } else if (act === 'pounce') {
      var u3 = clamp(t / dur, 0, 1);
      arc = Math.sin(u3 * Math.PI);
      x = from + (tx - from) * u3;
      if (rig) {
        rig.pose({ rx: 0, ry: -arc * 40 * motion, sy: 1 + arc * 0.08, sx: 1 - arc * 0.05,
          lean: Math.sign(tx - from) * 6 * arc, pl: -52 * arc, plY: -16 * arc, pr: -30 * arc, prY: -10 * arc,
          hl: 20 * arc, hrr: 30 * arc, tr: -24 * arc });
      }
      if (sh) { sh.style.transform = 'translateX(-50%) scale(' + (1 - arc * 0.35).toFixed(2) + ')'; }
      if (u3 >= 1) { act = 'bat'; t = 0; dur = 0.42; batBall(); }
    } else if (act === 'bat') {
      var w = Math.sin(t * 26);
      if (rig) { rig.pose({ rx: 0, ry: 3, lean: 4, pl: -20, pr: -64 + w * 22, prY: -18, hl: -10, hrr: 26, tr: -14 }); }
      setMood('playful', 0.6);
      if (t >= dur) { act = 'idle'; nextAct = inPlay() ? rnd(0.15, 0.4) : rnd(0.6, 1.2); if (inPlay()) { posture = 'quad'; } setMood('happy', 1.6); }
    } else if (act === 'stalk') {
      if (rig) { rig.pose({ rx: Math.sin(now * 20) * 3 * motion, ry: 9, sy: 0.85, sx: 1.03, pl: -12, pr: 12, plY: 4, prY: 4, hl: -8, hrr: 8, tr: -6, tt: 7, hy: -3 }); }
      if (t >= dur) { goPounce(bflyX() != null ? bflyX() : x + 0.1); if (core) { core.emit('bfly:pounce', {}); } }
    } else if (act === 'groom') {
      var g = Math.sin(t * 9);
      if (rig) { rig.pose({ rx: 0, ry: 3, lean: -2, pl: -74 + g * 12, plY: -44 + g * 6, pr: 6, prY: 0, hl: -10, hrr: 8, tr: -14 }); }
      if (rig.face) { rig.face({ mouth: 'lick' }); }
      if (t >= dur) {
        if (PD.care) { PD.care.clean(0.12); }
        if (ph === 'care') { careDone(); } else { sitDown('idle'); setMood('content', 1.6); }
      }
    } else if (act === 'sit') {
      if (rig) { rig.pose({ rx: 0, ry: 2 + Math.sin(now * 1.5) * 1.4 * motion, sx: 1.04, sy: 0.98, pl: -4, pr: 4, plY: 2, prY: 2, hl: -12, hrr: 12, tr: -22 + Math.sin(now * 0.8) * 7 * motion }); }
      if (careState === 'beg' && face && face.lookAt) { var bw3 = bowl(); face.lookAt(bw3 ? bw3.x : 0.17, 0.85); }
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.4, 0.9); if (ph === 'play') { posture = 'quad'; } }
    } else if (act === 'sniff') {
      if (rig) { rig.pose({ rx: 0, ry: 4 + Math.sin(now * 13) * 2 * motion, hy: 5, pl: -8, pr: 8, hl: -6, hrr: 6, tr: Math.sin(now * 2) * 8 }); }
      if (t >= dur) {
        if (ph === 'care') { act = 'groom'; t = 0; dur = 1.8; }
        else { act = 'idle'; nextAct = inPlay() ? 0.2 : rnd(0.5, 1); if (inPlay()) { posture = 'quad'; } setMood('curious', 1.4); }
      }
    } else if (act === 'sleep') {
      if (rig) { rig.pose({ rx: 0, ry: 10, sy: 0.82, sx: 1.12, pl: -20, pr: 20, plY: 6, prY: 6, hl: -30, hrr: 30, tr: -34, hy: 8, el: 10, er: 10 }); }
      if (t >= dur) {
        if (state) { state.add('energy', 40); }
        if (core) { core.emit('wake', {}); }
        if (ph === 'care') { careDone(); } else { act = 'idle'; nextAct = 0.6; setMood('sleepy', 2); }
      }
    }
    if (pet) {
      pet.style.left = (x * 100).toFixed(2) + '%';
      pet.style.transform = 'translateX(-50%)';
    }
    if (face && calmState() && act !== 'sleep' && !upset() && careState !== 'beg') {
      var ix = interest != null ? interest : (bx != null ? bx : 0.5 + Math.sin(now * 0.3) * 0.3);
      face.lookAt(ix, 0.5);
    }
  }
  function resetRoom() {
    roomT = 0; firstBurst = true; playT = 0; touchRest = 0; playCount = 0;
    setPulse(false);
    bind();
    startPhase('play');
  }
  function onMove(e) { var nx = normX(e.clientX); if (nx == null) { return; } interest = nx; interestTtl = 1.6; }
  function onTap(e) {
    if (e.target && e.target.closest && e.target.closest('.pd-pet,.pd-bpet,.pd-ppet,.pd-gpet,.pd-parent,.pd-dr,.pd-item')) { return; }
    var nx = normX(e.clientX);
    if (nx == null) { return; }
    interest = nx; interestTtl = 2.4;
  }
  if (core) {
    core.ready(function () { bind(); startPhase('play'); if (!frameId) { frameId = core.onFrame(step); } });
    core.on('room:ready', resetRoom);
    core.on('room:enter', resetRoom);
    core.on('bowl:filled', function () {
      setPulse(false);
      if (ph === 'care' && careState === 'beg') { careState = 'eat'; act = 'eat'; t = 0; dur = 2.4; setMood('eating', 2.6); say('Ням-ням…', 1.6); }
    });
    core.on('bowl:meal', function () { setPulse(false); });
    core.on('ball:throw', function () { if (ph !== 'play' || upset()) { return; } interest = ballX(); interestTtl = 2.5; });
    core.on('ball:move', function () { if (ph !== 'play' || upset()) { return; } interest = ballX(); interestTtl = 2; });
    core.on('ball:offered', function () { if (upset()) { return; } interest = ballX(); interestTtl = 2.5; });
    core.on('sleep', function () { posture = 'sit'; act = 'sleep'; t = 0; dur = 20; say('Баиньки…', 2); });
    core.on('wake', function () { act = 'idle'; nextAct = 0.6; setMood('idle', 1.4); });
    core.on('pet', function () { touchSit(); setMood('affection', 2.2); });
    core.on('reset', function () { x = 0.42; act = 'idle'; nextAct = 1; ballCool = 0; playStreak = 0; resetRoom(); });
    core.on('destroyed', function () { if (frameId) { core.offFrame(frameId); frameId = 0; } pet = null; setPulse(false); });
    core.listen(document, 'pointermove', onMove);
    core.listen(document, 'pointerdown', onTap);
  }
  PD.brain = {
    state: function () { return act; },
    isBusy: function () { return !calmState(); },
    notice: function (nx) { if (upset()) { return; } interest = nx; interestTtl = 2; },
    attach: function () { bind(); },
    destroy: function () { pet = null; act = 'idle'; },
    stats: function () { return { act: act, x: +x.toFixed(2), spd: +spd.toFixed(2), mode: roomMode(), phase: ph, phT: Math.round(phT), playT: Math.round(playT), roomT: Math.round(roomT), posture: posture, dir: dir, arc: +arc.toFixed(2), care: careState, bowlPulse: bowlPulse }; }
  };
})();