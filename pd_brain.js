 /* ============================================================
   Пушистый Друг · pd_brain.js
   Мозг кота с уважением к эмоциям. Во время эпизода грусти/плача
   кот НЕ играет с мячом, не крадётся на бабочку и не тыгыдычит;
   во время плача не ест (плачущий кот отказывается от еды).
   После удара по мячу интерес пропадает на 6-10с — кот не
   «вечно сам играет». Патруль 4-8с, заметная походка (лапы ±34°
   с подъёмом, задние ±30°, корпус качается, хвост рулит).
   Автокормление при голоде<28 вне плача. Сон при усталости.
   Мяч через API мира: ball:move/throw → погоня, удар →
   nudgeBall/ejectBall, setCatPos каждый кадр. Прыжок дугой,
   микро-жесты, зевок, потягушка. Рамки: кухня [.24,.52],
   игровая [.22,.85], спальня [.25,.60]; ванная/поляна — комната.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face, fx = PD.particles, state = PD.state;

  var pet = null, sh = null, ballEl = null;
  var x = 0.5, act = 'idle', t = 0, dur = 0, tx = 0.5, from = 0.5, spd = 0, phase = 0;
  var nextAct = 1, patrol = 4, micro = 0, microKind = '', interest = null, interestTtl = 0;
  var frameId = 0, lastPh = 0, lastNow = 0, ballLastX = null, moodHold = 0, target = 'idle', ballCool = 0;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function emo() { var st = PD.mood && PD.mood.stats ? PD.mood.stats() : null; return st ? st.variant : ''; }
  function upset() { var e = emo(); return e === 'sad' || e === 'cry'; }
  function say(txt, h) {
    var b = document.getElementById('pdBub') || document.getElementById('pdGBub') ||
            document.getElementById('pdPBub') || document.getElementById('pdBBub');
    if (!b) { return; }
    b.textContent = txt; b.classList.add('on');
    if (clock) { clock.after('say', function () { b.classList.remove('on'); }, (h || 2.2) * 1000); }
  }
  function calmState() { return act === 'idle' || act === 'sit' || act === 'groom' || act === 'sniff' || act === 'micro'; }
  function roomMode() {
    if (PD.garden && PD.garden.isInside()) { return 'skip'; }
    if (PD.roomBath && PD.roomBath.isInside()) { return 'skip'; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 'bed'; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 'play'; }
    return 'kitchen';
  }
  function bounds(mode) {
    if (mode === 'play') { return [0.22, 0.85]; }
    if (mode === 'bed') { return [0.25, 0.60]; }
    return [0.24, 0.52];
  }
  function sceneRect() { var s = document.getElementById('scene'); return s ? s.getBoundingClientRect() : null; }
  function normX(cx) { var r = sceneRect(); return r && r.width ? (cx - r.left) / r.width : null; }
  function bind() {
    var ids = ['pdPet', 'pdBPet', 'pdPPet', 'pdGPet', 'pdBedPet'];
    pet = null;
    for (var i = 0; i < ids.length; i++) { var el = document.getElementById(ids[i]); if (el) { pet = el; break; } }
    if (!pet) { sh = null; ballEl = null; return; }
    sh = pet.querySelector('.pd-psh') || pet.querySelector('.pd-gsh');
    ballEl = document.getElementById('pdBall') || document.querySelector('.pd-ball');
    var l = parseFloat(pet.style.left);
    x = isFinite(l) ? l / 100 : 0.5;
    act = 'idle'; nextAct = rnd(0.6, 1.4); spd = 0;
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
  function goWalk(nx, next) {
    var b = bounds(roomMode());
    from = x; tx = clamp(nx, b[0], b[1]);
    act = 'walk'; t = 0; spd = 0; target = next || 'idle';
  }
  function goJump(high) {
    var b = bounds(roomMode());
    act = 'jump'; t = 0; dur = high ? 0.72 : 0.55;
    from = x; tx = clamp(x + rnd(-0.07, 0.07), b[0], b[1]);
    setMood('playful', 1.2);
  }
  function goPounce(nx) {
    var b = bounds(roomMode());
    act = 'pounce'; t = 0; dur = 0.62;
    from = x; tx = clamp(nx, b[0], b[1]);
    setMood('hunting', 1.2);
    say(pick(['Мяч! Мой!', 'Догоню!', 'Прыг!']), 1.5);
  }
  function setMood(m, hold) { if (face && face.setMood) { face.setMood(m, hold || 1.6); } moodHold = hold || 1.6; }
  function microStart(kind) {
    microKind = kind; micro = 0; act = 'micro';
    dur = kind === 'yawn' ? 1.5 : kind === 'stretch' ? 1.3 : kind === 'zoom' ? 0.9 : rnd(0.5, 0.9);
    if (kind === 'alert') { setMood('curious', 1.4); }
    if (kind === 'yawn') { setMood('sleepy', 1.6); }
    if (kind === 'bow') { setMood('playful', 1.4); }
  }
  function choose() {
    var mode = roomMode();
    var bx = ballX(), fx2 = bflyX();
    var st = state ? state.get() : null;
    var e = emo();
    if (e === 'sad' || e === 'cry') {
      if (Math.random() < 0.6) { act = 'sit'; t = 0; dur = rnd(2.4, 4); }
      else if (Math.random() < 0.5) { act = 'groom'; t = 0; dur = rnd(1.6, 2.6); }
      else { goWalk(rnd(0.26, 0.5), 'idle'); }
      return;
    }
    if (st && st.needs.hunger < 28 && e !== 'cry' && PD.world && PD.world.bowl && PD.world.bowl().food > 0.05 && mode === 'kitchen') {
      goWalk(PD.world.bowl().x + 0.07, 'eat'); return;
    }
    if (st && st.needs.energy < 18) { act = 'sleep'; t = 0; dur = 20; setMood('asleep'); say('Баиньки…', 2); return; }
    if (mode !== 'bed' && ballCool <= 0 && bx != null && Math.abs(bx - x) > 0.04) { goPounce(bx); return; }
    if (mode !== 'bed' && fx2 != null && Math.abs(fx2 - x) < 0.26 && Math.random() < 0.4) { act = 'stalk'; t = 0; dur = rnd(0.7, 1.1); setMood('hunting', 1.2); return; }
    var r = Math.random();
    if (r < 0.42) { goWalk(rnd(0.24, 0.86), 'idle'); }
    else if (r < 0.54) { goJump(Math.random() < 0.4); say(pick(['Вверх!', 'Хоп!']), 1.1); }
    else if (r < 0.68) { microStart(pick(['ear', 'tail', 'shift', 'look', 'alert'])); }
    else if (r < 0.76) { microStart('yawn'); }
    else if (r < 0.84) { microStart('stretch'); }
    else if (r < 0.90) { microStart('bow'); }
    else if (r < 0.96) { act = 'groom'; t = 0; dur = rnd(1.6, 2.6); setMood('content', 2); }
    else { microStart('zoom'); }
  }
  function batBall() {
    if (PD.world) {
      var dir = (PD.world.ball().x >= x) ? 1 : -1;
      PD.world.nudgeBall(dir * 0.9, -0.35);
      PD.world.ejectBall();
    }
    if (core) { core.emit('ball:bat', { x: x }); }
    if (PD.audio) { PD.audio.play('pop'); }
    if (fx && pet) { fx.burstAt(pet, 'star', 3); }
    if (state) { state.add('fun', 5); }
    ballCool = rnd(6, 10);
  }
  function step(dt, nowParam) {
    var now = (typeof nowParam === 'number' && isFinite(nowParam)) ? nowParam : (performance.now() / 1000);
    if (!isFinite(dt) || dt <= 0) { dt = lastNow ? clamp(now - lastNow, 0.001, 0.05) : 0.016; }
    lastNow = now;
    var mode = roomMode();
    if (mode === 'skip') { act = 'idle'; return; }
    if (!pet || !pet.parentNode) { bind(); if (!pet) { return; } }
    t += dt;
    if (moodHold > 0) { moodHold -= dt; }
    if (ballCool > 0) { ballCool -= dt; }
    if (interestTtl > 0) { interestTtl -= dt; if (interestTtl <= 0) { interest = null; } }
    if (PD.world && PD.world.setCatPos) { PD.world.setCatPos(x, 0.15); }
    var bx = ballX();
    if (bx != null && ballLastX != null && Math.abs(bx - ballLastX) > 0.003 && ballCool <= 0 && !upset()) {
      interest = bx; interestTtl = 2.2;
      if (calmState()) { nextAct = Math.min(nextAct, 0.15); }
    }
    ballLastX = bx;
    var fx2 = bflyX();
    if (fx2 != null && Math.abs(fx2 - x) < 0.3 && interest == null && !upset()) { interest = fx2; interestTtl = 0.6; }
    var m = PD.care ? PD.care.mood() : 'ok';
    var slow = upset() ? 0.6 : 1;
    var motion = reduced ? 0 : 1;
    patrol -= dt;
    if (patrol <= 0 && calmState() && !upset()) { patrol = rnd(4, 8); goWalk(rnd(bounds(mode)[0], bounds(mode)[1]), 'idle'); }
    if (upset() && (act === 'pounce' || act === 'bat' || act === 'stalk' || act === 'jump' || act === 'eat')) { act = 'sit'; t = 0; dur = 2; }

    if (act === 'idle') {
      if (rig) {
        rig.pose({ rx: 0, lean: 0, sx: 1, sy: 1 + Math.sin(now * 1.9) * 0.016 * motion,
          ry: Math.sin(now * 1.9) * 2.4 * motion, pl: 0, pr: 0, plY: 0, prY: 0, hl: 0, hrr: 0,
          tr: Math.sin(now * 1.1) * 8 * motion, tt: Math.sin(now * 2.3) * 3 * motion,
          hr: 0, hx: 0, hy: 0, el: 0, er: 0 });
      }
      nextAct -= dt;
      if (nextAct <= 0) { nextAct = rnd(0.8, 2); choose(); }
    } else if (act === 'micro') {
      micro += dt;
      var p = clamp(micro / dur, 0, 1), s = Math.sin(p * Math.PI);
      if (microKind === 'ear') { rig.pose({ el: -14 * s, er: 4 * s, hr: 3 * s }); }
      else if (microKind === 'tail') { rig.pose({ tr: -30 * s, tt: 8 * s }); }
      else if (microKind === 'shift') { rig.pose({ lean: 4 * s, sx: 1 + 0.03 * s, pl: -6 * s, pr: 6 * s }); }
      else if (microKind === 'look') { rig.pose({ hx: 10 * Math.sin(p * Math.PI * 2), hr: 6 * Math.sin(p * Math.PI * 2) }); }
      else if (microKind === 'alert') { rig.pose({ el: -18 * s, er: -18 * s, hy: -6 * s, sy: 1 + 0.05 * s, tr: 6 * s }); }
      else if (microKind === 'yawn') { rig.pose({ hy: 6 * s, hr: -4 * s, sy: 1 + 0.04 * s, pl: -8 * s, pr: 8 * s }); }
      else if (microKind === 'stretch') { rig.pose({ ry: -10 * s, sy: 1 + 0.1 * s, sx: 1 - 0.06 * s, pl: -30 * s, plY: -6 * s, pr: 10 * s, hl: -14 * s, hrr: 10 * s, tr: 14 * s }); }
      else if (microKind === 'bow') { rig.pose({ ry: 10 * s, sy: 0.9, pl: -34 * s, plY: -4 * s, pr: 6 * s, hl: -10 * s, hrr: 16 * s, tr: -20 * s }); }
      else if (microKind === 'zoom') {
        var b = bounds(mode);
        x = clamp(x + Math.sin(now * 22) * 0.012 * motion, b[0], b[1]);
        rig.pose({ ry: -Math.abs(Math.sin(now * 20)) * 6, lean: Math.sin(now * 20) * 5, pl: Math.sin(now * 24) * 30, pr: Math.sin(now * 24 + Math.PI) * 30, tr: Math.sin(now * 18) * 20 });
        if (fx && motion && Math.random() < dt * 8) { fx.burstAt(pet, 'dust', 1); }
      }
      if (p >= 1) { act = 'idle'; nextAct = rnd(0.6, 1.6); rig.pose({ el: 0, er: 0, hr: 0, hx: 0, hy: 0, lean: 0, tr: 0, tt: 0, pl: 0, pr: 0, plY: 0, prY: 0, sy: 1, sx: 1, ry: 0, hl: 0, hrr: 0 }); }
    } else if (act === 'walk') {
      var dd = tx - x, dist = Math.abs(dd);
      if (dist < 0.015) {
        x = tx; spd = 0;
        if (target === 'eat') { act = 'eat'; t = 0; dur = 2.2; setMood('eating', 2.4); say('Ням-ням…', 1.6); }
        else { act = 'idle'; nextAct = rnd(0.6, 1.8); }
      } else {
        var top = 0.30 * slow;
        spd += (top - spd) * (1 - Math.pow(0.004, dt));
        x += Math.sign(dd) * Math.min(spd * dt, dist);
        phase += dt * (7 + spd * 40) * motion;
        var a = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
        if (rig) {
          rig.pose({ rx: 0, ry: -Math.abs(Math.sin(phase * 2)) * 6 * motion,
            lean: Math.sign(dd) * (2 + spd * 9), sx: 1 + spd * 0.03, sy: 1 - spd * 0.02,
            pl: a * 34, plY: -Math.max(0, a) * 12, pr: b2 * 34, prY: -Math.max(0, b2) * 12,
            hl: b2 * 30, hrr: a * 30, tr: -Math.sign(dd) * (9 + spd * 16), tt: 0,
            hy: Math.sin(phase * 2) * 1.5 * motion });
        }
        if (fx && motion && phase > lastPh + Math.PI) { lastPh = phase; fx.burstAt(pet, 'dust', 1); }
      }
    } else if (act === 'eat') {
      if (rig) { rig.pose({ ry: 6, hy: 4, pl: -6, pr: 6, plY: 2, prY: 2, hl: -8, hrr: 8, tr: -14, sy: 0.96, sx: 1.02 }); }
      if (face) { face.setMood('eating'); }
      if (t >= dur) {
        if (PD.world && PD.world.meal) { PD.world.meal(); }
        if (state) { state.add('hunger', 30); state.care(); }
        act = 'idle'; nextAct = rnd(0.8, 1.6); setMood('content', 2);
      }
    } else if (act === 'jump') {
      var u2 = clamp(t / dur, 0, 1);
      var arc = Math.sin(u2 * Math.PI);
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
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.6, 1.6); setMood('idle', 1.4); }
    } else if (act === 'pounce') {
      var u3 = clamp(t / dur, 0, 1);
      var arc2 = Math.sin(u3 * Math.PI);
      x = from + (tx - from) * u3;
      if (rig) {
        rig.pose({ rx: 0, ry: -arc2 * 40 * motion, sy: 1 + arc2 * 0.08, sx: 1 - arc2 * 0.05,
          lean: Math.sign(tx - from) * 6 * arc2, pl: -52 * arc2, plY: -16 * arc2, pr: -30 * arc2, prY: -10 * arc2,
          hl: 20 * arc2, hrr: 30 * arc2, tr: -24 * arc2 });
      }
      if (sh) { sh.style.transform = 'translateX(-50%) scale(' + (1 - arc2 * 0.35).toFixed(2) + ')'; }
      if (u3 >= 1) { act = 'bat'; t = 0; dur = 0.42; batBall(); }
    } else if (act === 'bat') {
      var w = Math.sin(t * 26);
      if (rig) { rig.pose({ rx: 0, ry: 3, lean: 4, pl: -20, pr: -64 + w * 22, prY: -18, hl: -10, hrr: 26, tr: -14 }); }
      setMood('playful', 0.6);
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.7, 1.6); setMood('happy', 1.6); }
    } else if (act === 'stalk') {
      if (rig) { rig.pose({ rx: Math.sin(now * 20) * 3 * motion, ry: 9, sy: 0.85, sx: 1.03, pl: -12, pr: 12, plY: 4, prY: 4, hl: -8, hrr: 8, tr: -6, tt: 7, hy: -3 }); }
      if (t >= dur) { goPounce(bflyX() != null ? bflyX() : x + 0.1); if (core) { core.emit('bfly:pounce', {}); } }
    } else if (act === 'groom') {
      var g = Math.sin(t * 9);
      if (rig) { rig.pose({ rx: 0, ry: 3, lean: -2, pl: -74 + g * 12, plY: -44 + g * 6, pr: 6, prY: 0, hl: -10, hrr: 8, tr: -14 }); }
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.6, 1.6); setMood('content', 1.6); }
    } else if (act === 'sit') {
      if (rig) { rig.pose({ rx: 0, ry: 2 + Math.sin(now * 1.5) * 1.4 * motion, sx: 1.04, sy: 0.98, pl: -4, pr: 4, plY: 2, prY: 2, hl: -12, hrr: 12, tr: -22 + Math.sin(now * 0.8) * 7 * motion }); }
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.5, 1.4); }
    } else if (act === 'sniff') {
      if (rig) { rig.pose({ rx: 0, ry: 4 + Math.sin(now * 13) * 2 * motion, hy: 5, pl: -8, pr: 8, hl: -6, hrr: 6, tr: Math.sin(now * 2) * 8 }); }
      if (t >= dur) { act = 'idle'; nextAct = rnd(0.6, 1.6); setMood('curious', 1.4); }
    } else if (act === 'sleep') {
      if (rig) { rig.pose({ rx: 0, ry: 10, sy: 0.82, sx: 1.12, pl: -20, pr: 20, plY: 6, prY: 6, hl: -30, hrr: 30, tr: -34, hy: 8, el: 10, er: 10 }); }
      if (t >= dur) { if (state) { state.add('energy', 40); } act = 'idle'; nextAct = 0.6; setMood('sleepy', 2); if (core) { core.emit('wake', {}); } }
    }
    if (pet) {
      pet.style.left = (x * 100).toFixed(2) + '%';
      pet.style.transform = 'translateX(-50%)';
    }
    if (face && calmState() && act !== 'sleep' && !upset()) {
      var ix = interest != null ? interest : (bx != null ? bx : 0.5 + Math.sin(now * 0.3) * 0.3);
      face.lookAt(ix, 0.5);
    }
  }
  function rebind() { bind(); }
  function onMove(e) { var nx = normX(e.clientX); if (nx == null) { return; } interest = nx; interestTtl = 1.6; }
  function onTap(e) {
    if (e.target && e.target.closest && e.target.closest('.pd-pet,.pd-bpet,.pd-ppet,.pd-gpet,.pd-parent,.pd-dr,.pd-item')) { return; }
    var nx = normX(e.clientX);
    if (nx == null) { return; }
    interest = nx; interestTtl = 2.4;
    if (calmState() && !upset() && Math.random() < 0.5) { goWalk(nx, 'idle'); setMood('curious', 1.6); }
  }
  if (core) {
    core.ready(function () { bind(); if (!frameId) { frameId = core.onFrame(step); } });
    core.on('room:ready', rebind);
    core.on('room:enter', rebind);
    core.on('ball:throw', function () { if (ballCool > 0 || upset()) { return; } interest = ballX(); interestTtl = 2.5; if (calmState()) { nextAct = 0.1; } });
    core.on('ball:move', function () { if (ballCool > 0 || upset()) { return; } interest = ballX(); interestTtl = 2; if (calmState()) { nextAct = Math.min(nextAct, 0.15); } });
    core.on('ball:hop', function () { if (ballCool > 0 || upset()) { return; } interest = ballX(); interestTtl = 2; if (calmState()) { nextAct = Math.min(nextAct, 0.2); } });
    core.on('ball:offered', function () { if (upset()) { return; } interest = ballX(); interestTtl = 2.5; if (calmState()) { nextAct = 0.1; } });
    core.on('sleep', function () { act = 'sleep'; t = 0; dur = 20; say('Баиньки…', 2); });
    core.on('wake', function () { act = 'idle'; nextAct = 0.6; setMood('idle', 1.4); });
    core.on('pet', function () { setMood('affection', 2.2); nextAct = Math.max(nextAct, 1.2); });
    core.on('reset', function () { x = 0.5; act = 'idle'; nextAct = 1; ballCool = 0; });
    core.on('destroyed', function () { if (frameId) { core.offFrame(frameId); frameId = 0; } pet = null; });
    core.listen(document, 'pointermove', onMove);
    core.listen(document, 'pointerdown', onTap);
  }
  PD.brain = {
    state: function () { return act; },
    isBusy: function () { return !calmState(); },
    notice: function (nx) { if (upset()) { return; } interest = nx; interestTtl = 2; if (calmState()) { nextAct = Math.min(nextAct, 0.2); } },
    attach: rebind,
    destroy: function () { pet = null; act = 'idle'; },
    stats: function () { return { act: act, x: +x.toFixed(2), spd: +spd.toFixed(2), mode: roomMode(), interest: interest, ballCool: +ballCool.toFixed(1) }; }
  };
})();