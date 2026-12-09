/* ============================================================
   Пушистый Друг · pd_butterfly.js
   Бабочка сама встаёт в активную кухню и уходит вместе с ней.
   Раньше она ждала вызова из комнаты и после возвращения из
   другой комнаты могла не появиться вовсе. Теперь следит за
   событиями входа сама. Поза пишется абсолютными значениями.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face,
      world = PD.world, brain = PD.brain, fx = PD.particles;

  var host = null, bub = null, node = null, vis = null, wingL = null, wingR = null,
      shadow = null, frameId = 0, built = false, quiet = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var B = { x: 0.32, y: 0.26, z: 0.4, mode: 'flutter', t: 0, dur: 0,
            tx: 0.32, ty: 0.26, tz: 0.4, sx: 0, sy: 0, sz: 0, flap: 0, bank: 0 };
  var interest = 0, engaged = false, stance = 0, pounceT = 0, landT = 0, cool = 0;
  var noticePulse = 0, wasNoticed = false, headX = 0, headY = 0, earX = 0, bodyK = 0;
  var nextTease = rnd(7, 12), lastLine = '', lastSayAt = -9, pounceMs = -1, hunts = 0, dodges = 0;

  var LINES = {
    notice: ['Ой… кто это?', 'М-м? Летает…', 'Бабочка!'],
    hunt: ['Сейчас поймаю…', 'Тихо-тихо…', 'Я крадусь…'],
    miss: ['Улетела… ну и ладно', 'Хи-хи, не поймал', 'Прыг! …и мимо'],
    lost: ['Улетела далеко…', 'А, нет её больше', 'Ну и пусть летает'],
    high: ['Высоко… не достану', 'Далеко она…']
  };
  var CALM = { idle: 1, feign: 1, watch: 1, sniff: 1, shift: 1, groom: 1, flop: 1, stretch: 1 };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function now() { return core ? core.now() : 0; }
  function calm() { return !brain || !!CALM[brain.state()]; }
  function pick(a) {
    if (a.length < 2) { return a[0]; }
    var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastLine && i < 8);
    return v;
  }
  function say(txt, hold) {
    if (!bub || !txt) { return; }
    if (txt === lastLine && now() - lastSayAt < 2.4) { return; }
    lastLine = txt; lastSayAt = now();
    bub.textContent = txt; bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (bub) { bub.classList.remove('on'); } }, (hold || 2.6) * 1000); }
  }
  function emit(k, d) { if (core) { core.emit(k, d); } }
  function busy() {
    if (!brain) { return false; }
    var a = brain.state();
    return brain.isBusy() || a === 'eat' || a === 'sleep' || a === 'curl' || a === 'toBed' ||
           a === 'wake' || a === 'refuse' || a === 'winded' || a === 'belly' || a === 'rub' ||
           a === 'walk' || a === 'pounce' || a === 'bat' || a === 'bat2' || a === 'crouch';
  }

  function css() {
    if (document.getElementById('pd-bfly-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-bfly-css';
    s.textContent =
      '.pd-bfly{position:absolute;width:76px;height:76px;margin:-38px 0 0 -38px;display:grid;place-items:center;' +
      'cursor:pointer;touch-action:none;will-change:transform}' +
      '.pd-bfly svg{display:block;overflow:visible;pointer-events:none}' +
      '.pd-bfly-sh{position:absolute;border-radius:50%;background:rgba(90,70,50,.16);filter:blur(2px);pointer-events:none}';
    document.head.appendChild(s);
  }

  function svg() {
    return '<svg viewBox="-44 -34 88 68" width="62" height="48">' +
      '<defs><linearGradient id="pdWg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#FF4FA3"/><stop offset=".55" stop-color="#FF7A6B"/>' +
      '<stop offset="1" stop-color="#FFC61A"/></linearGradient>' +
      '<linearGradient id="pdWg2" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#FFC61A"/><stop offset="1" stop-color="#FF4FA3"/></linearGradient></defs>' +
      '<g id="pdWL">' +
      '<path d="M0,-4 C-13,-27 -35,-25 -33,-8 C-31,3 -14,5 0,2 Z" fill="url(#pdWg)" stroke="#5A4632" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M0,2 C-12,7 -25,15 -19,21 C-13,25 -4,15 0,6 Z" fill="url(#pdWg2)" stroke="#5A4632" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="-22" cy="-13" r="3.1" fill="#FFF6E9" opacity=".92"/>' +
      '<circle cx="-13" cy="-6" r="1.9" fill="#FFF6E9" opacity=".8"/>' +
      '<circle cx="-13" cy="15" r="2" fill="#FFF6E9" opacity=".8"/></g>' +
      '<g id="pdWR">' +
      '<path d="M0,-4 C13,-27 35,-25 33,-8 C31,3 14,5 0,2 Z" fill="url(#pdWg)" stroke="#5A4632" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M0,2 C12,7 25,15 19,21 C13,25 4,15 0,6 Z" fill="url(#pdWg2)" stroke="#5A4632" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<circle cx="22" cy="-13" r="3.1" fill="#FFF6E9" opacity=".92"/>' +
      '<circle cx="13" cy="-6" r="1.9" fill="#FFF6E9" opacity=".8"/>' +
      '<circle cx="13" cy="15" r="2" fill="#FFF6E9" opacity=".8"/></g>' +
      '<ellipse cx="0" cy="0" rx="3.4" ry="11" fill="#5A4632"/>' +
      '<circle cx="0" cy="-11" r="4.1" fill="#5A4632"/>' +
      '<circle cx="1.4" cy="-12.4" r="1.3" fill="#FFF6E9" opacity=".85"/>' +
      '<path d="M-1.6,-14 C-6,-22 -10,-24 -12,-23" fill="none" stroke="#5A4632" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M1.6,-14 C6,-22 10,-24 12,-23" fill="none" stroke="#5A4632" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="-12.6" cy="-23.4" r="1.7" fill="#FF4FA3"/><circle cx="12.6" cy="-23.4" r="1.7" fill="#FF4FA3"/>' +
      '</svg>';
  }

  function build() {
    css();
    shadow = document.createElement('div');
    shadow.className = 'pd-bfly-sh';
    host.appendChild(shadow);
    node = document.createElement('div');
    node.className = 'pd-bfly';
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', 'Бабочка');
    node.innerHTML = svg();
    host.appendChild(node);
    vis = node.firstChild;
    wingL = node.querySelector('#pdWL');
    wingR = node.querySelector('#pdWR');
    built = true;
  }

  function nose() {
    var pet = document.getElementById('pdPet');
    if (!pet || !host) { return { x: 0.5, y: 0.66 }; }
    var r = pet.getBoundingClientRect(), h = host.getBoundingClientRect();
    return { x: (r.left - h.left + r.width * 0.5) / h.width,
             y: (r.top - h.top + r.height * 0.38) / h.height };
  }
  function mode(m, d) { B.mode = m; B.t = 0; B.dur = d || 0; B.sx = B.x; B.sy = B.y; B.sz = B.z; }

  function tease() {
    if (busy()) { nextTease = rnd(6, 10); return; }
    var p = nose();
    B.tx = clamp(p.x + rnd(-0.05, 0.05), 0.08, 0.92);
    B.ty = clamp(p.y - rnd(0.03, 0.08), 0.10, 0.86);
    B.tz = rnd(0.06, 0.18);
    mode('approach', rnd(1.4, 2.0));
    emit('bfly:tease', {});
  }
  function dodge(strong) {
    dodges++;
    B.tx = clamp(B.x + rnd(0.18, 0.34) * (Math.random() < 0.5 ? -1 : 1), 0.08, 0.92);
    B.ty = clamp(rnd(0.10, 0.22), 0.08, 0.4);
    B.tz = rnd(0.45, 0.78);
    mode('dodge', strong ? rnd(1.1, 1.6) : rnd(1.4, 2.0));
    emit('bfly:dodge', {});
  }
  function startPounce() {
    if (clock) { pounceMs = clock.elapsed('bfly:tap'); }
    engaged = false; stance = 0; pounceT = 0.0001; landT = 0;
    hunts++;
    say(pick(['Прыг!', 'Поймаю!', 'Хи-хи!']), 1.4);
    if (face) { face.setMood('playful'); face.excite(0.6); }
    dodge(true);
    if (fx) { var pet = document.getElementById('pdPet'); if (pet) { fx.burstAt(pet, 'dust', 5); } }
    emit('bfly:pounce', { ms: pounceMs });
  }
  function cancelHunt() {
    engaged = false; stance = 0; pounceT = 0; landT = 0; bodyK = 0;
    if (rig) { rig.tremble(0); rig.pose({ rx: 0, ry: 0, sx: 1, sy: 1, pl: 0, plY: 0, pr: 0, prY: 0, hl: 0, hrr: 0, lean: 0 }); }
  }

  function stepButterfly(dt, t) {
    B.t += dt;
    var u = B.dur > 0 ? clamp(B.t / B.dur, 0, 1) : 1;
    var ease = u * u * (3 - 2 * u);
    if (B.mode === 'flutter') {
      B.x += Math.sin(t * 0.42) * dt * 0.06 + Math.sin(t * 0.17 + 1.3) * dt * 0.035;
      B.y += Math.sin(t * 0.63 + 0.7) * dt * 0.05;
      B.z += Math.sin(t * 0.23) * dt * 0.10;
      B.x = clamp(B.x, 0.08, 0.92); B.y = clamp(B.y, 0.10, 0.56); B.z = clamp(B.z, 0.15, 0.7);
      nextTease -= dt;
      if (nextTease <= 0) { nextTease = rnd(10, 17); tease(); }
    } else if (B.mode === 'approach') {
      B.x = B.sx + (B.tx - B.sx) * ease;
      B.y = B.sy + (B.ty - B.sy) * ease - Math.sin(u * Math.PI) * 0.06;
      B.z = B.sz + (B.tz - B.sz) * ease;
      if (u >= 1) { mode('hover', 0.8); }
    } else if (B.mode === 'hover') {
      B.x = B.tx + Math.sin(t * 3.1) * 0.014;
      B.y = B.ty + Math.sin(t * 4.3) * 0.012;
      if (u >= 1) { dodge(false); nextTease = rnd(10, 17); }
    } else {
      B.x = B.sx + (B.tx - B.sx) * ease;
      B.y = B.sy + (B.ty - B.sy) * ease - Math.sin(u * Math.PI) * 0.05;
      B.z = B.sz + (B.tz - B.sz) * ease;
      if (u >= 1) { mode('flutter', 0); }
    }
    B.flap += dt * (B.mode === 'hover' ? 9 : 13);
    var f = 0.28 + Math.abs(Math.cos(B.flap)) * 0.72;
    if (wingL) { wingL.setAttribute('transform', 'scale(' + f.toFixed(3) + ' 1)'); }
    if (wingR) { wingR.setAttribute('transform', 'scale(' + f.toFixed(3) + ' 1)'); }
    B.bank += ((B.tx - B.x) * 40 - B.bank) * (1 - Math.pow(0.01, dt));
  }

  function attention(dt) {
    var p = nose();
    var dx = B.x - p.x, dy = B.y - p.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var near = clamp(1 - dist / 0.85, 0, 1);
    var far = clamp(1 - B.z / 1.1, 0, 1);
    var want = clamp(near * (0.55 + far * 0.45) + (B.mode === 'hover' ? 0.35 : 0), 0, 1);
    if (busy()) { want = 0; }
    interest += (want - interest) * (1 - Math.pow(want > interest ? 0.008 : 0.2, dt));

    var noticed = interest > 0.30;
    if (noticed && !wasNoticed) {
      noticePulse = 0.32;
      if (Math.random() < 0.75) { say(pick(LINES.notice), 2.0); }
      if (face) { face.setMood('curious'); face.excite(0.35); }
      emit('bfly:notice', {});
    }
    if (!noticed && wasNoticed && interest < 0.16) {
      if (Math.random() < 0.5) { say(pick(B.z > 0.5 ? LINES.high : LINES.lost), 2.2); }
      if (face) { face.setMood('idle'); face.lookAt(null); }
      emit('bfly:lost', { z: B.z });
    }
    wasNoticed = noticed;
    if (noticePulse > 0) { noticePulse -= dt; }
    if (face && interest > 0.05) { face.lookAt(B.x, B.y); face.excite(dt * interest * 1.6); }

    var k = 1 - Math.pow(0.02, dt);
    var tx = interest > 0.05 ? clamp(dx * 46, -17, 17) : 0;
    var ty = interest > 0.05 ? clamp(dy * 34, -15, 7) : 0;
    headX += (tx - headX) * k;
    headY += (ty - headY) * k;
    earX += ((interest > 0.05 ? clamp(dx * 20, -9, 9) : 0) - earX) * k;
    bodyK += ((calm() && interest > 0.05 ? interest : 0) - bodyK) * k;

    if (rig && !engaged && pounceT <= 0 && landT <= 0) {
      var perk = -6 - interest * 12;
      var snap = noticePulse > 0 ? -6 * (noticePulse / 0.32) : 0;
      rig.pose({ hx: headX, hr: headX * 0.62, hy: headY + snap,
                 el: perk + earX, er: perk + earX * 0.7, tr: -headX * 0.35, ts: 1 + interest * 1.6 });
      if (calm()) { rig.pose({ lean: headX * 0.16, sy: 1 - bodyK * 0.04, ry: bodyK * 2 }); }
      rig.tremble(interest * 7);
    }
    if (!engaged && interest > 0.50 && !busy() && calm() && cool <= 0 &&
        B.mode !== 'dodge' && pounceT <= 0 && landT <= 0) {
      engaged = true; stance = 0;
      if (face) { face.setMood('hunting'); }
      say(pick(LINES.hunt), 1.9);
      emit('bfly:stance', {});
    }
    if (engaged && (interest < 0.24 || !calm())) { cancelHunt(); cool = rnd(2.5, 5); }
    if (cool > 0) { cool -= dt; }
  }

  function poseOverlay(dt, t) {
    if (!rig) { return; }
    if (engaged) {
      if (!calm()) { cancelHunt(); return; }
      stance += dt;
      var wig = Math.sin(t * 19) * (2.4 + stance * 1.8);
      rig.pose({ rx: wig, ry: 9, sy: 0.86, sx: 1.03, lean: headX * 0.1,
                 pl: -12, plY: 4, pr: 12, prY: 4, hl: -8, hrr: 8, tr: -6,
                 hx: headX, hr: headX * 0.5, hy: headY - 3, el: -18 + earX, er: -18 + earX * 0.7 });
      rig.tremble(9);
      if (stance >= 1.1) { startPounce(); }
      return;
    }
    if (pounceT > 0) {
      if (!calm()) { pounceT = 0; landT = 0; return; }
      pounceT += dt;
      var u = clamp(pounceT / 0.5, 0, 1), arc = Math.sin(u * Math.PI);
      rig.pose({ rx: 0, ry: -arc * 40, sy: 1 + arc * 0.08, sx: 1 - arc * 0.05, lean: 0,
                 pl: -46 * arc, plY: -16 * arc, pr: -46 * arc, prY: -16 * arc,
                 hl: 26 * arc, hrr: 26 * arc, tr: -20 * arc,
                 hx: headX * 0.5, hr: 0, hy: -10 * arc, el: -20, er: -20 });
      rig.tremble(0);
      if (u >= 1) {
        landT = 1.4; pounceT = 0; cool = rnd(7, 13);
        if (face) { face.setMood('happy', 1.6); }
        say(pick(LINES.miss), 2.3);
        if (fx) { var pet = document.getElementById('pdPet'); if (pet) { fx.burstAt(pet, 'dust', 4); } }
      }
      return;
    }
    if (landT > 0) {
      landT -= dt;
      var q = clamp(landT / 1.4, 0, 1);
      if (calm()) { rig.pose({ rx: 0, ry: 3 * q, sy: 1 - 0.06 * q, sx: 1 + 0.03 * q, pl: -8 * q, plY: 0, pr: 8 * q, prY: 0, hl: 0, hrr: 0, tr: 0, lean: 0 }); }
      if (landT <= 0) {
        if (calm()) { rig.pose({ ry: 0, sy: 1, sx: 1, pl: 0, pr: 0 }); }
        if (face) { face.setMood('idle'); }
      }
    }
  }

  function place() {
    if (!built || !host) { return; }
    var s = 1 - B.z * 0.42;
    node.style.left = (B.x * 100).toFixed(2) + '%';
    node.style.top = (B.y * 100).toFixed(2) + '%';
    node.style.zIndex = String(240 - Math.round(B.z * 100));
    vis.style.transform = 'scale(' + s.toFixed(3) + ') rotate(' + clamp(B.bank, -18, 18).toFixed(1) + 'deg)';
    vis.style.opacity = (0.72 + (1 - B.z) * 0.28).toFixed(2);
    var gy = world ? world.project(B.x, B.z).top : 90;
    var lift = clamp((gy / 100 - B.y), 0, 1);
    shadow.style.left = (B.x * 100).toFixed(2) + '%';
    shadow.style.top = gy.toFixed(2) + '%';
    shadow.style.width = (26 * s).toFixed(1) + 'px';
    shadow.style.height = (7 * s).toFixed(1) + 'px';
    shadow.style.margin = (-3 * s).toFixed(1) + 'px 0 0 ' + (-13 * s).toFixed(1) + 'px';
    shadow.style.opacity = Math.max(0, (0.5 * (1 - lift * 1.4) * (1 - B.z * 0.5))).toFixed(2);
  }

  function step(dt, t) {
    if (!built) { return; }
    stepButterfly(dt, t);
    attention(dt);
    poseOverlay(dt, t);
    place();
  }

  function tap() {
    if (clock) { clock.mark('bfly:tap'); }
    if (engaged) { startPounce(); return; }
    interest = Math.max(interest, 0.62);
    noticePulse = 0.32;
    if (face) { face.setMood('curious'); face.excite(0.4); }
    say(pick(LINES.notice), 1.8);
    dodge(false);
    nextTease = rnd(9, 15);
  }

  function attach(el, bubble) {
    if (!el || built) { return false; }
    host = el;
    bub = bubble || document.getElementById('pdBub');
    build();
    if (core) {
      core.listen(node, 'pointerdown', function (e) { e.stopPropagation(); tap(); });
      core.listen(node, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); }
      });
      var pet = document.getElementById('pdPet');
      if (pet) {
        core.listen(pet, 'pointerdown', function () {
          if (engaged) { if (clock) { clock.mark('bfly:tap'); } startPounce(); }
        });
      }
      if (!frameId) { frameId = core.onFrame(step); }
    }
    place();
    return true;
  }

  function destroy() {
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    if (node && node.parentNode) { node.parentNode.removeChild(node); }
    if (shadow && shadow.parentNode) { shadow.parentNode.removeChild(shadow); }
    node = vis = wingL = wingR = shadow = null;
    built = false; host = null;
    engaged = false; interest = 0; wasNoticed = false; pounceT = 0; landT = 0;
    headX = headY = earX = bodyK = 0;
  }

  /* сама встаёт в активную кухню и уходит, когда кухня ушла */
  function ensure() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    var kitchen = !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
    if (kitchen && !built) { attach(el, document.getElementById('pdBub')); }
    else if (!kitchen && built) { destroy(); }
    else if (kitchen && built && node && node.parentNode !== el) { destroy(); attach(el, document.getElementById('pdBub')); }
  }

  if (core) {
    core.ready(function () { if (clock) { clock.after('bfly:ensure', ensure, 60); } else { ensure(); } });
    core.on('room:ready', function () { if (clock) { clock.after('bfly:ensure', ensure, 60); } });
    core.on('room:enter', function () { if (clock) { clock.after('bfly:ensure', ensure, 60); } });
    core.on('sleep', function () { cancelHunt(); interest = 0; wasNoticed = false; });
    core.on('destroyed', function () { if (clock) { clock.cancel('bfly:ensure'); } destroy(); });
  }

  PD.butterfly = {
    attach: attach, destroy: destroy, tease: tease, ensure: ensure,
    setQuiet: function (v) { quiet = !!v; },
    stats: function () {
      return { built: built, mode: B.mode, z: +B.z.toFixed(2), interest: +interest.toFixed(2),
        engaged: engaged, noticed: wasNoticed, hunts: hunts, dodges: dodges,
        lastTapMs: pounceMs < 0 ? null : +pounceMs.toFixed(1) };
    }
  };
})();