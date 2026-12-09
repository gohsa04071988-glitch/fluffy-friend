/* ============================================================
   Пушистый Друг · pd_brain.js
   Клубок рядом — бьёт лапой, катится — бежит. От беготни кот
   устаёт: копится усталость, растют паузы, на пределе он ложится
   и отдыхает. Облачко общее с бабочкой через один слот таймера,
   поэтому текст больше не мигает. Сон от бодрости, калачик на
   подушке. Пузико без вылета за кадр.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, state = PD.state, clock = PD.clock, rig = PD.rig,
      face = PD.face, world = PD.world, fx = PD.particles;

  var scene = null, pet = null, bub = null, zzz = null, frameId = 0, live = false;
  var cat = { x: 0.5, z: 0.15 }, dest = { x: 0.5, z: 0.15 }, facing = 1;
  var act = 'idle', t = 0, dur = 0, data = null, cool = 1.4, spd = 0, phase = 0, stepAt = 0;
  var wish = null, wishTxt = '', wishAge = 0, wishNext = 8, lastSay = '', lastSayAt = -9;
  var ignore = 0, lift = 0, batCool = 0, chaseCool = 0;
  var fatigue = 0, chain = 0, restT = 0;

  var SAY = {
    hungry: ['Хочу кушать!', 'М-м… покушать?', 'Что-то в животе урчит'],
    empty: ['Миска пустая… насыпь?', 'Насыпь немножко, а?', 'Пусто в миске…'],
    play: ['Поиграем?', 'Клубочек! Давай!', 'Покатаем клубок?'],
    belly: ['Почисти мне пузико…', 'Погладь пузико, муррр', 'Пузико! Почисти?'],
    refuse: ['Накидаешься в клубок — позови, поиграем вместе', 'Я тут полежу. Захочешь по-настоящему — позови'],
    winded: ['Уф… набегался, полежу', 'Ох, устал от клубка…', 'Дай отдышаться немножко'],
    tired: ['Я устал… пойду в лежанку', 'Что-то глазки слипаются…', 'Пойду посплю немножко'],
    chase: ['Догоню!', 'Ой, катится!', 'Мой клубок!'],
    bat: ['Тыц!', 'Хи-хи!', 'Катись!'],
    back: ['Держи! Поиграем ещё?', 'Принёс. Твоя очередь']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function now() { return core ? core.now() : 0; }
  function pick(a) {
    if (a.length < 2) { return a[0]; }
    var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8);
    return v;
  }
  function emit(k, d) { if (core) { core.emit(k, d); } }
  function busy() { return act === 'eat' || act === 'sleep' || act === 'curl' || act === 'wake' || act === 'toBed'; }

  /* одно облачко на всех: общий слот, без мигания и повторов */
  function say(txt, hold) {
    if (!bub || !txt) { return; }
    if (txt === lastSay && now() - lastSayAt < 2.2) { return; }
    lastSay = txt; lastSayAt = now();
    bub.textContent = txt;
    bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (bub) { bub.classList.remove('on'); } }, (hold || 2.8) * 1000); }
  }
  function mood(m, h) { if (face) { face.setMood(m, h); } }
  function look(x, z) { if (face) { face.lookAt(x, 0.70 - z * 0.24); } }
  function pulse(k, on) { if (world) { world.pulse(k, on); } }
  function clearPulse() { ['ball', 'bowl', 'jar'].forEach(function (k) { pulse(k, false); }); }
  function rest() {
    if (rig) { rig.pose({ rx: 0, ry: 0, sx: 1, sy: 1, lean: 0, pl: 0, plY: 0, pr: 0, prY: 0,
      hl: 0, hrr: 0, bs: 1, tr: 0, tt: 0 }); }
  }
  function idle() { act = 'idle'; t = 0; spd = 0; lift = 0; rest(); cool = rnd(0.9, 2.6); }
  function set(n, d, dd) { act = n; t = 0; dur = d || 0; data = dd || null; }
  function go(x, z, next, d) {
    dest.x = clamp(x, 0.09, 0.91); dest.z = clamp(z, 0.05, 0.92);
    act = 'walk'; t = 0; data = { next: next || 'idle', d: d }; look(dest.x, dest.z);
  }
  function drop() { wish = null; clearPulse(); }
  function tire(v) {
    fatigue = clamp(fatigue + v, 0, 100);
    if (state) { state.add('energy', -v * 0.22); }
  }
  function winded() {
    set('winded', rnd(9, 14)); mood('content'); restT = dur; chain = 0;
    if (rig) { rig.pose({ rx: 9, ry: 15, sx: 1.08, sy: 0.88, pl: -24, plY: 7, pr: 26, prY: 7, hl: -22, hrr: 22, tr: -12 }); }
    say(pick(SAY.winded), 3.6);
    if (world) { world.setBallBusy(false); }
  }

  function place() {
    if (!pet || !world) { return; }
    var p = world.project(cat.x, cat.z), top = p.top;
    if (lift && scene) { top -= lift / Math.max(1, scene.clientHeight) * 100; }
    pet.style.left = p.left + '%';
    pet.style.top = top + '%';
    pet.style.transform = 'translate(-50%,-100%) scale(' + p.scale.toFixed(3) + ')';
    pet.style.zIndex = p.layer;
    world.setCatPos(cat.x, cat.z);
    if (zzz && scene) {
      var r = pet.getBoundingClientRect(), h = scene.getBoundingClientRect();
      zzz.style.left = (r.left - h.left + r.width * 0.70) + 'px';
      zzz.style.top = (r.top - h.top - 4) + 'px';
    }
  }

  function wantFood() {
    var b = world.bowl();
    if (world.foodState() === 'empty') {
      wish = 'food'; wishTxt = pick(SAY.empty); wishAge = 0; wishNext = rnd(8, 11);
      clearPulse(); pulse('jar', true); say(wishTxt, 3.4);
      go(b.x + 0.12, b.z, 'askFood');
    } else {
      wish = 'food'; wishTxt = pick(SAY.hungry); wishAge = 0; wishNext = rnd(8, 11);
      clearPulse(); pulse('bowl', true); say(wishTxt, 3.4);
      go(b.x + 0.10, b.z, 'eat');
    }
  }
  function wantPlay() {
    wish = 'play'; wishTxt = pick(SAY.play); wishAge = 0; wishNext = rnd(8, 11);
    clearPulse(); pulse('ball', true); say(wishTxt, 3.4);
    var b = world.ball(); go(clamp(b.x - 0.10, 0.09, 0.91), b.z, 'idle');
  }
  function belly() {
    drop(); set('belly', rnd(9, 13)); mood('content');
    wish = 'belly'; wishTxt = pick(SAY.belly); wishAge = 0; wishNext = rnd(8, 11);
    if (rig) { rig.pose({ rx: -13, ry: 15, sx: 1.12, sy: 0.82, pl: -46, plY: -14,
      pr: 46, prY: -14, hl: -30, hrr: 30, bs: 1.2, tr: -30 }); }
    say(wishTxt, 3.6);
  }
  function rub() {
    drop(); set('rub', rnd(2.6, 3.6)); mood('affection');
    if (rig) { rig.pose({ rx: -13, ry: 15, sx: 1.14, sy: 0.8, pl: -58, plY: -18,
      pr: 58, prY: -18, hl: -42, hrr: 42, bs: 1.24 }); }
    say(pick(['Муррр… ещё…', 'Мур-мур-муррр!', 'Как хорошо… муррр']), 2.8);
    if (fx && pet) { fx.burstAt(pet, 'heart', 4); }
    if (state) { state.care(); }
  }
  function eat() {
    if (world.foodState() === 'empty') { wantFood(); return; }
    drop(); set('eat', rnd(2.8, 3.6)); mood('eating');
    world.meal();
    say(pick(['Ням! Вкусно!', 'М-м-м…', 'Муррр, спасибо!']), 2.5);
  }

  function batNear() {
    var b = world.ball();
    set('bat', 0.46, { side: b.x >= cat.x ? 1 : -1 });
    mood('playful'); look(b.x, b.z);
    batCool = rnd(2.0, 3.6) * (1 + fatigue / 45);
    tire(5);
    if (world) { world.setBallBusy(true); }
  }
  function chase(x, z, deep) {
    if (world) { world.setBallBusy(true); }
    drop(); mood('playful');
    if (Math.random() < 0.4) { say(pick(SAY.chase), 1.5); }
    chaseCool = rnd(1.8, 3.4) * (1 + fatigue / 40);
    chain++;
    go(clamp(x - 0.08, 0.09, 0.91), z, 'crouch', { n: 0, deep: !!deep });
  }
  function feign(x, z) {
    set('feign', rnd(1.1, 2.0)); mood('curious'); look(x, z);
    if (rig) { rig.pose({ sy: 0.94, ry: 4, tt: 4, tr: -6 }); }
    data = { x: x, z: z };
  }
  function refuse() {
    set('refuse', rnd(8, 12)); mood('content'); ignore = dur;
    if (rig) { rig.pose({ rx: 11, ry: 14, sx: 1.06, sy: 0.9, pl: -22, plY: 6, pr: 24, prY: 6, hl: -20, hrr: 20, tr: -14 }); }
    say(pick(SAY.refuse), 4.2);
    if (world) { world.setBallBusy(false); }
  }

  function tired() {
    if (busy() || act === 'sleep') { return; }
    drop(); mood('sleepy'); say(pick(SAY.tired), 3.0);
    var s = world.bedSeat();
    set('toBed', 0); go(s.x, s.z, 'curl');
  }
  function curl() {
    set('curl', 1.3); mood('asleep');
    var s = world.bedSeat();
    cat.x = s.x; cat.z = s.z;
    if (world) { world.carryBall(false); world.setBallBusy(false); }
    emit('sleep', {});
  }
  function sleepNow() {
    set('sleep', rnd(15, 26)); mood('asleep');
    say('Я хочу спать...', 2.5);
    if (clock) { clock.after('brain:zzz', function () { if (zzz) { zzz.classList.add('on'); } }, 2500); }
  }
  function wake(gentle) {
    if (clock) { clock.cancel('brain:zzz'); }
    if (zzz) { zzz.classList.remove('on'); }
    emit('wake', {}); lift = 0; fatigue = 0; chain = 0;
    set('wake', rnd(1.1, 1.7)); mood('sleepy');
    if (rig) { rig.pose({ rx: 0, ry: 4, sx: 1, sy: 0.95, pl: -18, plY: 8, pr: 18, prY: 8, hl: -10, hrr: 10, tr: 14 }); }
    say(gentle ? pick(['Ой… я тут!', 'Проснулся, привет!']) : pick(['Выспался!', 'Как хорошо поспал!']), 2.3);
  }
  function offer() {
    set('offer', rnd(2.2, 3.2)); mood('happy');
    if (world) { world.placeBallFront(); world.setBallBusy(false); }
    rest(); say(pick(SAY.back), 2.8);
    if (fx && pet) { fx.burstAt(pet, 'heart', 3); }
    if (state) { state.care(); }
  }
  function abort() {
    if (act === 'sleep' || act === 'curl') { wake(true); return; }
    if (act === 'idle' || act === 'pet' || act === 'refuse' || act === 'winded') { return; }
    if (clock) { clock.cancel('brain:zzz'); }
    if (zzz) { zzz.classList.remove('on'); }
    if (world) { world.setBallBusy(false); }
    lift = 0; drop(); mood('curious', 1.6); idle();
  }
  function micro() {
    var k = pick(['groom', 'stretch', 'watch', 'sniff', 'flop', 'shift']);
    if (k === 'groom') { set('groom', rnd(1.9, 2.6)); mood('content'); if (rig) { rig.pose({ pl: -70, plY: -42, ry: 4 }); } }
    else if (k === 'stretch') { set('stretch', rnd(1.8, 2.4)); mood('sleepy'); if (rig) { rig.pose({ sy: 0.9, ry: 8, pl: -16, plY: 8, pr: 16, prY: 8, tr: 16 }); } }
    else if (k === 'watch') { set('watch', rnd(2.0, 3.0)); mood('curious'); }
    else if (k === 'sniff') { set('sniff', rnd(1.4, 2.0)); mood('curious'); }
    else if (k === 'shift') { set('shift', rnd(1.0, 1.7)); mood('idle'); if (rig) { rig.pose({ lean: rnd(-4, 4), ry: rnd(-1, 2) }); } }
    else { set('flop', rnd(2.0, 3.0)); mood('content'); if (rig) { rig.pose({ rx: 12, ry: 15, sy: 0.94, pl: -20, pr: 20 }); } }
  }
  function crouch(n) { set('crouch', 0.8, { n: n || 0 }); mood('playful'); if (world) { world.setBallBusy(true); } }

  /* внимание к клубку с учётом усталости */
  function ballAwareness(dt) {
    if (batCool > 0) { batCool -= dt; }
    if (chaseCool > 0) { chaseCool -= dt; }
    if (restT > 0) { restT -= dt; }
    fatigue = clamp(fatigue - dt * 1.7, 0, 100);
    if (!world || busy() || ignore > 0 || act === 'refuse' || act === 'winded') { return; }
    if (state && state.isTired()) { return; }
    if (fatigue > 58 && (act === 'idle' || act === 'feign')) { winded(); return; }
    var b = world.ball();
    if (b.busy && act !== 'idle' && act !== 'feign') { return; }
    var d = Math.abs(b.x - cat.x) + Math.abs(b.z - cat.z);
    var free = act === 'idle' || act === 'feign' || act === 'watch' || act === 'sniff' || act === 'shift';
    if (!free) { return; }
    if (d < 0.22 && batCool <= 0 && fatigue < 70) { batNear(); return; }
    if (b.speed > 0.09 && chaseCool <= 0 && chain < 4 && fatigue < 62) {
      if (Math.random() < 0.7) { chase(b.x, b.z, b.z > 0.55); }
      else { feign(b.x, b.z); chaseCool = rnd(1.2, 2.2); }
      return;
    }
    if (chain >= 4 && b.settled) { chain = 0; chaseCool = rnd(3.5, 6); }
  }

  function step(dt, nowT) {
    if (!live || !world) { return; }
    if (state) { state.decay(dt); }
    t += dt;
    if (cool > 0) { cool -= dt; }
    if (ignore > 0) { ignore -= dt; }
    if (wish) { wishAge += dt; if (wishAge > wishNext) { wishAge = 0; wishNext = rnd(8, 11); say(wishTxt, 3.2); } }
    ballAwareness(dt);

    switch (act) {
      case 'idle':
        if (cool <= 0 && !wish) {
          if (state && state.isTired()) { tired(); }
          else if (state && state.isHungry() && Math.random() < 0.7) { wantFood(); }
          else if (state && state.isBored() && fatigue < 45 && Math.random() < 0.35) { wantPlay(); }
          else if (state && state.get().bond > 24 && Math.random() < 0.28) { belly(); }
          else { micro(); }
          cool = rnd(1.0, 2.8);
        }
        break;

      case 'walk': {
        var dx = dest.x - cat.x, dz = dest.z - cat.z, dist = Math.abs(dx) + Math.abs(dz);
        var run = data && data.next === 'crouch';
        var want = run ? 0.44 : 0.27;
        var target = Math.min(want, dist * 2.4);
        spd += (target - spd) * (1 - Math.pow(0.004, dt));
        if (run) { tire(dt * 3.2); }
        if (dist < 0.015 || (spd < 0.004 && dist < 0.05)) {
          cat.x = dest.x; cat.z = dest.z; spd = 0;
          var nx = data.next;
          if (nx === 'eat') { eat(); }
          else if (nx === 'askFood') { set('askFood', rnd(4, 7)); mood('curious'); pulse('jar', true); }
          else if (nx === 'crouch') { crouch((data.d && data.d.n) || 0); }
          else if (nx === 'curl') { curl(); }
          else if (nx === 'offer') { offer(); }
          else { idle(); }
        } else {
          facing = dx > 0 ? 1 : (dx < 0 ? -1 : facing);
          var m = Math.min(spd * dt, dist);
          cat.x += dx / dist * m; cat.z += dz / dist * m;
          phase += dt * (6 + spd * 34);
          var a = Math.sin(phase), b2 = Math.sin(phase + Math.PI);
          if (rig) {
            rig.pose({ ry: -Math.abs(Math.sin(phase * 2)) * 4.6, lean: facing * (2.5 + spd * 9),
              pl: a * 24, plY: -Math.max(0, a) * 8, pr: b2 * 24, prY: -Math.max(0, b2) * 8,
              hl: b2 * 26, hrr: a * 26, tr: -facing * (8 + spd * 14), sx: 1 + spd * 0.03, sy: 1 - spd * 0.02 });
          }
          if (phase > stepAt) {
            stepAt = phase + Math.PI;
            if (fx && pet && spd > 0.2) { fx.burstAt(pet, 'dust', 2); }
          }
          look(dest.x, dest.z);
        }
        break; }

      case 'bat': {
        var s = data.side, u = t / dur;
        var swing = Math.sin(Math.min(1, u * 1.6) * Math.PI);
        if (rig) {
          if (s > 0) { rig.pose({ pr: -78 * swing, prY: -26 * swing, pl: 6, lean: 3 * swing, ry: 2 }); }
          else { rig.pose({ pl: 78 * swing, plY: -26 * swing, pr: -6, lean: -3 * swing, ry: 2 }); }
        }
        if (u > 0.45 && !data.hit) {
          data.hit = true;
          world.nudgeBall(s * rnd(0.32, 0.55), rnd(-0.08, 0.12));
          if (state) { state.add('fun', 8); state.care(); }
          if (fx && pet) { fx.burstAt(pet, 'star', 2); }
          if (Math.random() < 0.45) { say(pick(SAY.bat), 1.3); }
        }
        if (t >= dur) { world.setBallBusy(false); rest(); idle(); chaseCool = rnd(0.8, 1.6); }
        break; }

      case 'feign':
        if (rig) { rig.pose({ sy: 0.94 + Math.sin(t * 3) * 0.012, tt: 4 + Math.sin(t * 8) * 2 }); }
        if (data) { look(data.x, data.z); }
        if (t >= dur) {
          if (Math.random() < 0.45 && fatigue < 55) { chase(data.x, data.z, data.z > 0.55); }
          else { idle(); }
        }
        break;

      case 'winded':
        if (rig) { rig.pose({ ry: 15 + Math.sin(nowT * 2.4) * 2.2, sy: 0.88 + Math.sin(nowT * 2.4) * 0.02, tr: -12 + Math.sin(t * 1.4) * 4 }); }
        if (t >= dur) { fatigue = 12; chain = 0; mood('idle'); idle(); say('Отдышался. Ну что, ещё?', 2.6); }
        break;

      case 'refuse':
        if (rig) { rig.pose({ ry: 14 + Math.sin(nowT * 1.1) * 1.2, tr: -14 + Math.sin(t * 1.6) * 5 }); }
        if (t >= dur) { ignore = 0; mood('idle'); idle(); say('Ну что, поиграем?', 2.4); }
        break;

      case 'askFood': if (t >= dur) { idle(); } break;

      case 'eat': {
        if (rig) { rig.pose({ ry: 5, sx: 1.01, sy: 0.98 }); }
        world.nudgeBowl(-0.006 * Math.abs(Math.sin(t * 4)));
        if (state) { state.add('hunger', dt * 15); }
        if (fx && pet && Math.random() < dt * 5) { fx.burstAt(pet, 'crumb', 1); }
        if (t >= dur) {
          mood('content', 2.4); idle();
          if (state) { state.care(); }
          say('Муррр… наелся!', 2.2);
        }
        break; }

      case 'crouch':
        if (rig) { rig.pose({ rx: Math.sin(t * 21) * 4.5, sy: 0.85, ry: 9, tt: 7 }); }
        var bq = world.ball(); look(bq.x, bq.z);
        if (face) { face.excite(dt * 0.5); }
        if (t >= dur) {
          set('pounce', 0.5, { f: cat.x, fz: cat.z, tx: clamp(bq.x - 0.07, 0.09, 0.91), tz: bq.z, n: (data && data.n) || 0 });
          mood('playful'); tire(9);
          if (fx && pet) { fx.burstAt(pet, 'dust', 5); }
        }
        break;

      case 'pounce': {
        var p = Math.min(1, t / dur), A = data;
        cat.x = A.f + (A.tx - A.f) * p; cat.z = A.fz + (A.tz - A.fz) * p;
        if (rig) { rig.pose({ ry: -Math.sin(p * Math.PI) * 32, sy: 1.07, sx: 0.95,
          pl: -42, plY: -15, pr: -42, prY: -15, hl: 28, hrr: 28, tr: -20, tt: 0 }); }
        if (p >= 1) {
          set('bat2', 0.34, { n: A.n });
          if (Math.random() < 0.3) { world.sendBallDeep(); }
          else { world.nudgeBall(facing * rnd(0.35, 0.6), rnd(-0.1, 0.15)); }
          if (state) { state.add('fun', 16); }
          if (fx && pet) { fx.burstAt(pet, 'star', 3); }
          say(pick(['Поймал!', 'Хи-хи!', 'Мой клубок!']), 1.6);
        }
        break; }

      case 'bat2':
        if (rig) { rig.pose({ pr: -70 + Math.sin(t * 22) * 20, prY: -24 }); }
        if (t >= dur) {
          var nn = (data && data.n) || 0, q = world.ball();
          if (nn < 2 && q.speed > 0.03 && fatigue < 55 && chain < 4) {
            go(clamp(q.x - 0.08, 0.09, 0.91), q.z, 'crouch', { n: nn + 1 });
          } else {
            world.setBallBusy(false); mood('content', 2.4); idle();
            chaseCool = rnd(2.5, 4.5); chain = 0;
            if (state) { state.care(); }
            say('Наигрался… муррр', 2.3);
          }
        }
        break;

      case 'belly':
        if (rig) { rig.pose({ pl: -46 + Math.sin(t * 3) * 8, pr: 46 + Math.sin(t * 3 + 1) * 8,
          hl: -30 + Math.sin(t * 2.2) * 10, hrr: 30 + Math.sin(t * 2.6) * 10, bs: 1.2 + Math.sin(t * 2) * 0.03 }); }
        if (t >= dur) { drop(); mood('idle'); idle(); say('Полежу ещё…', 2.2); }
        break;

      case 'rub':
        if (rig) { rig.pose({ hl: -42 + Math.sin(t * 16) * 16, hrr: 42 + Math.sin(t * 16 + 2) * 16, bs: 1.24 + Math.sin(t * 7) * 0.04 }); }
        if (fx && pet && Math.random() < dt * 2) { fx.burstAt(pet, 'heart', 1); }
        if (t >= dur) { mood('content', 2); idle(); say('Муррр… спасибо!', 2.3); }
        break;

      case 'curl': {
        var st2 = world.bedSeat(), u2 = Math.min(1, t / dur);
        var ease = 1 - Math.pow(1 - u2, 3);
        lift = st2.lift * ease;
        if (rig) { rig.pose({ rx: 3 * ease, ry: 10 * ease, sx: 1 + 0.16 * ease, sy: 1 - 0.28 * ease,
          pl: -30 * ease, plY: 10 * ease, pr: 30 * ease, prY: 10 * ease,
          hl: -40 * ease, hrr: 40 * ease, tr: -74 * ease, bs: 1 + 0.06 * ease }); }
        if (u2 >= 1) { sleepNow(); }
        break; }

      case 'sleep':
        if (rig) { rig.pose({ sy: 0.72 + Math.sin(nowT * 1.05) * 0.02, sx: 1.16 }); }
        if (t >= dur) { wake(false); }
        break;

      case 'wake':
        if (rig) { rig.pose({ sy: 0.95 + Math.sin(t * 5) * 0.03, sx: 1.02, tr: 14 + Math.sin(t * 9) * 6 }); }
        lift = Math.max(0, lift - dt * 40);
        if (t >= dur) {
          lift = 0;
          if (Math.random() < 0.45) { world.carryBall(true); go(world.FRONT.x, world.FRONT.z, 'offer'); }
          else { idle(); }
        }
        break;

      case 'offer':
        if (rig) { rig.pose({ sy: 1 + Math.sin(nowT * 2.2) * 0.012, tr: Math.sin(t * 6) * 8 }); }
        if (t >= dur) { world.carryBall(false); mood('idle'); idle(); }
        break;

      case 'pet':
        if (rig) { rig.pose({ sy: 1.02, ry: -2, lean: Math.sin(t * 4) * 2 }); }
        if (t >= dur) { idle(); if (wish) { say(wishTxt, 2.8); } }
        break;

      default:
        if (act === 'groom' && rig) { rig.pose({ pl: -70 + Math.sin(t * 12) * 10 }); }
        else if (act === 'sniff' && rig) { rig.pose({ ry: 4 + Math.sin(t * 14) * 2 }); }
        else if (act === 'flop' && rig) { rig.pose({ rx: 12 + Math.sin(t * 1.4) * 1.5 }); }
        if (t >= dur) { idle(); }
        break;
    }
    place();
  }

  function tapPet() {
    if (act === 'sleep' || act === 'curl') { wake(true); return; }
    if (act === 'belly' || wish === 'belly' || act === 'rub') { rub(); return; }
    if (act === 'refuse' || act === 'winded') {
      ignore = 0; restT = 0; fatigue = Math.min(fatigue, 20);
      mood('happy', 2); idle(); say('Ну ладно, давай клубок!', 2.4); return;
    }
    if (busy()) { abort(); }
    set('pet', rnd(1.8, 2.6)); mood('affection'); emit('pet', {});
    say(pick(['Муррр…', 'Хи-хи, щекотно!', 'Ещё погладь…', 'Ты мой друг!']), 2.2);
    if (fx && pet) { fx.burstAt(pet, 'heart', 3); }
    if (state) { state.care(); }
  }

  function attach(o) {
    if (!o || !o.pet || !world) { return false; }
    scene = o.scene; pet = o.pet; bub = o.bubble; zzz = o.zzz;
    pet.style.transformOrigin = '50% 100%';
    live = true;
    if (core) {
      core.listen(pet, 'pointerdown', function (e) { e.stopPropagation(); tapPet(); });
      core.on('ball:tap', function () {
        if (busy() || ignore > 0 || act === 'winded') { return; }
        var b = world.ball();
        if (Math.abs(b.x - cat.x) + Math.abs(b.z - cat.z) < 0.22) { batNear(); }
        else { chase(b.x, b.z, b.z > 0.55); }
      });
      core.on('ball:throw', function () {
        if (!busy() && ignore <= 0 && act !== 'winded' && fatigue < 66) { var b = world.ball(); chase(b.x, b.z, b.z > 0.55); }
      });
      core.on('ball:hurled', function (d) { if (d.count >= 3 && !busy()) { refuse(); } });
      core.on('ball:deep', function (d) { if (!busy() && ignore <= 0 && fatigue < 60) { chase(d.x, d.z, true); } });
      core.on('bowl:tap', function () {
        if (busy()) { return; }
        if (world.foodState() === 'empty') { wantFood(); }
        else if (state.isHungry()) { var b = world.bowl(); go(b.x + 0.10, b.z, 'eat'); }
        else { mood('happy', 1.6); say('Сейчас не хочу кушать', 2); }
      });
      core.on('bowl:filled', function () {
        pulse('jar', false);
        if (act === 'askFood' || state.isHungry()) { var b = world.bowl(); drop(); go(b.x + 0.10, b.z, 'eat'); }
        else { mood('happy', 1.8); say('Спасибо! Потом поем', 2.2); }
      });
      core.on('tired', tired);
      core.on('hungry', function () { if (!busy() && !wish && Math.random() < 0.8) { wantFood(); } });
      core.on('bored', function () { if (!busy() && !wish && ignore <= 0 && fatigue < 45 && Math.random() < 0.5) { wantPlay(); } });
      core.on('world:touch', function (d) { if (d.front && act !== 'idle' && act !== 'pet' && act !== 'sleep') { abort(); } });
      core.on('destroyed', destroy);
      if (!frameId) { frameId = core.onFrame(step); }
    }
    place(); idle();
    return true;
  }

  function destroy() {
    live = false;
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    if (clock) { ['say', 'brain:zzz'].forEach(clock.cancel); }
    clearPulse();
  }

  PD.brain = {
    attach: attach, destroy: destroy, wake: wake, abort: abort, isBusy: busy,
    notice: function (x, z) { look(x, z); },
    say: say,
    state: function () { return act; },
    pos: function () { return { x: cat.x, z: cat.z, scale: world ? world.scaleAt(cat.z) : 1 }; },
    stats: function () { return { act: act, wish: wish, fatigue: Math.round(fatigue), chain: chain,
      spd: +spd.toFixed(2), x: +cat.x.toFixed(2), z: +cat.z.toFixed(2) }; }
  };
})();