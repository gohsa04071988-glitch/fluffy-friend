/* ============================================================
   Пушистый Друг · pd_world.js
   Геометрия комнаты. Лежанка стоит на полу, банка стоит на полке.
   Миска — четыре порции с замком на кормление. Клубок всегда
   доступен и выкатывается из-за кота сразу.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, fx = PD.particles;

  var Y_FRONT = 0.950, Y_BACK = 0.706, DROP = 0.42;
  var X_MIN = 0.09, X_MAX = 0.91, Z_MIN = 0.05, Z_MAX = 0.92;
  var BED = { x: 0.755, z: 0.885 }, FRONT = { x: 0.50, z: 0.15 };
  var SIDE_L = 0.19, SIDE_R = 0.81, MID = 0.25, HURL = 0.90;
  var PORTIONS = 4, PORTION = 1 / PORTIONS, MEAL_GAP = 20;
  var SHELF_TOP = 27;

  var host = null, n = {}, frameId = 0, built = false, quiet = false, drag = null;
  var cat = { x: 0.5, z: 0.15 };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var ball = { x: 0.80, z: 0.16, vx: 0, vz: 0, hop: 0, vy: 0, rot: 0, squash: 0,
               busy: false, held: false, carried: false, deepSent: false };
  var bowl = { x: 0.17, z: 0.14, vx: 0, rot: 0, food: 0, held: false, lastMeal: -999 };
  var hurl = { count: 0 }, moveT = 0;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function now() { return core ? core.now() : 0; }
  function scaleAt(z) { return 1 - clamp(z, 0, 1) * DROP; }
  function layer(z) { return 200 - Math.round(clamp(z, 0, 1) * 100); }
  function project(x, z) {
    var zz = clamp(z, 0, 1);
    return { left: clamp(x, 0, 1) * 100, top: (Y_FRONT - zz * (Y_FRONT - Y_BACK)) * 100,
             scale: scaleAt(zz), layer: layer(zz) };
  }
  function unproject(px, py) {
    if (!host) { return { x: 0.5, z: 0.15 }; }
    var r = host.getBoundingClientRect();
    return { x: clamp((px - r.left) / r.width, X_MIN, X_MAX),
             z: clamp((Y_FRONT - (py - r.top) / r.height) / (Y_FRONT - Y_BACK), Z_MIN, Z_MAX) };
  }
  function emit(k, d) { if (core) { core.emit(k, d); } }
  function speed() { return Math.abs(ball.vx) + Math.abs(ball.vz); }
  function foodState() { return bowl.food < 0.04 ? 'empty' : bowl.food < 0.7 ? 'some' : 'full'; }
  function portions() { return Math.round(bowl.food / PORTION); }

  function css() {
    if (document.getElementById('pd-world-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-world-css';
    s.textContent =
      '.pd-obj{position:absolute;width:84px;height:84px;transform:translate(-50%,-100%);display:flex;' +
      'align-items:flex-end;justify-content:center;touch-action:none}' +
      '.pd-hit{position:absolute;width:88px;height:88px;transform:translate(-50%,-100%);cursor:grab;touch-action:none;z-index:300}' +
      '.pd-hit.grab{cursor:grabbing}' +
      '.pd-vis{transform-origin:50% 100%;will-change:transform;line-height:0}' +
      '.pd-ball{position:relative;width:50px;height:50px;border-radius:50%;' +
      'background:radial-gradient(circle at 33% 28%,#FFE0C4,#FFB88A 58%,#E08A54);border:3px solid #5A4632;' +
      'box-shadow:0 4px 0 rgba(90,70,50,.14),inset -4px -5px 8px rgba(160,90,40,.28)}' +
      '.pd-ball:before{content:"";position:absolute;inset:5px;border-radius:50%;' +
      'border:2.5px solid rgba(90,70,50,.34);border-left-color:transparent;border-bottom-color:transparent;rotate:24deg}' +
      '.pd-ball:after{content:"";position:absolute;bottom:-8px;right:2px;width:18px;height:9px;' +
      'border:3px solid #5A4632;border-top:none;border-radius:0 0 10px 10px}' +
      '.pd-bowl{position:relative;width:72px;height:34px;background:linear-gradient(180deg,#DFF0E4,#CDE8D5 40%,#A9CFB6);' +
      'border:3px solid #5A4632;border-radius:6px 6px 28px 28px;box-shadow:0 4px 0 rgba(90,70,50,.14);cursor:grab}' +
      '.pd-bowl:before{content:"";position:absolute;left:3px;right:3px;top:2px;height:7px;border-radius:50%;background:#8FB79E;opacity:.5}' +
      '.pd-food{position:absolute;top:-7px;left:6px;right:6px;height:15px;border-radius:9px;transform-origin:50% 100%;' +
      'background:radial-gradient(circle at 30% 30%,#E0A876,#C98A5B 60%,#A96F42);border:2.5px solid #5A4632;transition:opacity .3s,transform .3s}' +
      '.pd-marks{position:absolute;left:5px;bottom:5px;display:flex;gap:3px}' +
      '.pd-marks i{width:5px;height:5px;border-radius:50%;background:rgba(90,70,50,.22);display:block;transition:.25s}' +
      '.pd-marks i.on{background:#C98A5B;box-shadow:0 0 4px rgba(201,138,91,.7)}' +
      /* банка стоит НОГАМИ на полке: низ коробки точно на линии полки */
      '.pd-jarwrap{position:absolute;left:12%;width:78px;height:78px;transform:translateX(-50%);' +
      'display:flex;align-items:flex-end;justify-content:center;cursor:pointer;z-index:305;touch-action:none}' +
      '.pd-jar{position:relative;width:34px;height:38px;background:linear-gradient(180deg,#E4F3E9,#CDE8D5 55%,#A9CFB6);' +
      'border:3px solid #5A4632;border-radius:7px 7px 11px 11px;overflow:hidden;transition:transform .18s}' +
      '.pd-jar i{position:absolute;left:2px;right:2px;bottom:2px;height:64%;display:block;' +
      'background:radial-gradient(circle at 40% 30%,#E0A876,#C98A5B);border-radius:4px}' +
      '.pd-jar b{position:absolute;left:-3px;right:-3px;top:-7px;height:8px;display:block;background:#FFB88A;' +
      'border:3px solid #5A4632;border-radius:4px}' +
      '.pd-jarwrap:hover .pd-jar{transform:translateY(-3px)}' +
      /* лежанка: коробка по высоте рисунка, низ на линии пола */
      '.pd-bedwrap{position:absolute;transform:translate(-50%,-100%);display:flex;align-items:flex-end;' +
      'justify-content:center;pointer-events:none;line-height:0}' +
      '.pd-ask{animation:pdask 1.5s ease-in-out infinite;border-radius:22px}' +
      '@keyframes pdask{0%,100%{box-shadow:0 0 0 0 rgba(242,166,90,.75)}55%{box-shadow:0 0 0 15px rgba(242,166,90,0)}}';
    document.head.appendChild(s);
  }

  function bedSvg() {
    return '<svg viewBox="0 0 280 150" width="280" height="150" style="display:block;overflow:visible">' +
      '<ellipse cx="140" cy="140" rx="128" ry="9" fill="rgba(90,70,50,.2)"/>' +
      '<path d="M10,78 C10,120 62,134 140,134 C218,134 270,120 270,78 L270,58 L10,58 Z" fill="#E9AEBB" stroke="#5A4632" stroke-width="4"/>' +
      '<ellipse cx="140" cy="60" rx="130" ry="38" fill="#FFD3DC" stroke="#5A4632" stroke-width="4"/>' +
      '<ellipse cx="140" cy="64" rx="104" ry="26" fill="#F3E3CE" stroke="#5A4632" stroke-width="3"/>' +
      '<ellipse cx="140" cy="67" rx="92" ry="19" fill="#E7D2B6" opacity=".75"/>' +
      '<path d="M26,58 C46,38 88,32 112,42 C100,58 60,68 32,64 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="3.5"/>' +
      '<path d="M40,52 C58,42 82,40 96,44" fill="none" stroke="#8FB79E" stroke-width="3" stroke-linecap="round"/>' +
      '<ellipse cx="216" cy="50" rx="38" ry="18" fill="#FFF6E9" stroke="#5A4632" stroke-width="3.5"/>' +
      '<path d="M196,46 C206,40 226,40 236,46" fill="none" stroke="#E7D2B6" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M22,54 C64,32 216,32 258,54" fill="none" stroke="#FFF" stroke-width="3.5" opacity=".55" stroke-linecap="round"/>' +
      '</svg>';
  }

  function mk(cls, html, w, h) {
    var wrap = document.createElement('div');
    wrap.className = 'pd-obj';
    if (w) { wrap.style.width = w + 'px'; }
    if (h) { wrap.style.height = h + 'px'; }
    var vis = document.createElement('div');
    vis.className = 'pd-vis';
    vis.innerHTML = cls ? '<div class="' + cls + '">' + (html || '') + '</div>' : (html || '');
    wrap.appendChild(vis);
    host.appendChild(wrap);
    return { wrap: wrap, vis: vis, inner: vis.firstChild };
  }

  function build() {
    css();
    n.bed = mk('', bedSvg(), 280, 150);
    n.bed.wrap.className = 'pd-bedwrap';
    n.bed.wrap.style.width = '280px';
    n.bed.wrap.style.height = '150px';
    n.bowl = mk('pd-bowl', '<div class="pd-food"></div><div class="pd-marks"><i></i><i></i><i></i><i></i></div>');
    n.food = n.bowl.inner.querySelector('.pd-food');
    n.marks = n.bowl.inner.querySelectorAll('.pd-marks i');
    n.ball = mk('pd-ball', '');
    n.ball.wrap.style.pointerEvents = 'none';
    var hit = document.createElement('div');
    hit.className = 'pd-hit';
    hit.setAttribute('role', 'button');
    hit.setAttribute('tabindex', '0');
    hit.setAttribute('aria-label', 'Клубок');
    host.appendChild(hit);
    n.ballHit = { wrap: hit };
    var jw = document.createElement('div');
    jw.className = 'pd-jarwrap';
    jw.style.top = 'calc(' + SHELF_TOP + '% - 78px)';
    jw.setAttribute('role', 'button');
    jw.setAttribute('tabindex', '0');
    jw.setAttribute('aria-label', 'Насыпать полную миску');
    jw.innerHTML = '<div class="pd-jar"><i></i><b></b></div>';
    host.appendChild(jw);
    n.jar = { wrap: jw, vis: jw.firstChild, inner: jw.firstChild };
    built = true;
    place();
  }

  function fill() {
    var was = foodState();
    bowl.food = 1; bowl.lastMeal = -999;
    place();
    emit('bowl:filled', { food: 1, state: 'full', was: was, portions: PORTIONS });
    if (fx && n.bowl) { fx.burstAt(n.bowl.wrap, 'crumb', 6); }
    pulse('jar', false);
  }
  function meal() {
    if (bowl.food <= 0.001) { return false; }
    if (now() - bowl.lastMeal < MEAL_GAP) { return false; }
    bowl.lastMeal = now();
    bowl.food = Math.max(0, bowl.food - PORTION);
    place();
    emit('bowl:meal', { food: bowl.food, portions: portions() });
    if (foodState() === 'empty') { emit('bowl:empty', {}); }
    return true;
  }
  function setFood(v) {
    var t = clamp(v, 0, 1);
    if (t >= bowl.food) { bowl.food = t; place(); return; }
    meal();
  }

  function bindDrag(node, kind) {
    var st = kind === 'ball' ? ball : bowl;
    core.listen(node.wrap, 'pointerdown', function (e) {
      e.stopPropagation();
      st.held = true; node.wrap.classList.add('grab');
      drag = { kind: kind, id: e.pointerId, vx: 0, vz: 0, moved: false };
      if (kind === 'ball') { ball.vx = ball.vz = 0; ball.deepSent = false; }
      try { node.wrap.setPointerCapture(e.pointerId); } catch (err) {}
      emit('world:touch', { x: st.x, z: st.z, front: st.z < 0.4 });
      emit(kind + ':grab', {});
    });
    core.listen(node.wrap, 'pointermove', function (e) {
      if (!drag || drag.kind !== kind || e.pointerId !== drag.id) { return; }
      var p = unproject(e.clientX, e.clientY);
      if (kind === 'bowl') { p.z = clamp(p.z, Z_MIN, 0.34); }
      var dx = p.x - st.x, dz = p.z - st.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.004) { drag.moved = true; }
      drag.vx = dx * 12; drag.vz = dz * 12;
      st.x = p.x; st.z = p.z;
      if (kind === 'ball') { ball.rot += dx * 820; } else { bowl.rot = clamp(dx * 260, -12, 12); }
      place();
    });
    function up() {
      if (!drag || drag.kind !== kind) { return; }
      var moved = drag.moved, vx = drag.vx, vz = drag.vz;
      drag = null; st.held = false; node.wrap.classList.remove('grab');
      if (kind === 'ball') {
        ball.vx = clamp(vx, -1.6, 1.6); ball.vz = clamp(vz, -1.1, 1.1);
        if (!moved) { emit('ball:tap', {}); return; }
        var sp = Math.abs(ball.vx) + Math.abs(ball.vz);
        emit('ball:throw', { vx: ball.vx, vz: ball.vz, speed: sp });
        if (sp > HURL) {
          hurl.count++;
          emit('ball:hurled', { count: hurl.count, speed: sp });
          if (clock) { clock.after('world:hurl', function () { hurl.count = 0; }, 7000); }
        }
      } else {
        bowl.vx = clamp(vx, -0.6, 0.6);
        emit(moved ? 'bowl:moved' : 'bowl:tap', { food: bowl.food, state: foodState() });
      }
    }
    core.listen(node.wrap, 'pointerup', up);
    core.listen(node.wrap, 'pointercancel', up);
    core.listen(node.wrap, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (kind === 'ball') { emit('ball:tap', {}); } else { emit('bowl:tap', { food: bowl.food, state: foodState() }); }
      }
    });
  }

  function stepBall(dt) {
    if (ball.carried) {
      ball.x = clamp(cat.x + 0.07, X_MIN, X_MAX);
      ball.z = clamp(cat.z + 0.02, Z_MIN, Z_MAX);
      ball.hop = 10 + Math.sin(now() * 9) * 2;
      ball.rot += dt * 40;
      return;
    }
    if (ball.held) { return; }
    var over = Math.abs(ball.x - cat.x) < 0.15 && Math.abs(ball.z - cat.z) < 0.15;
    if (over && !ball.busy) {
      var away = ball.x >= cat.x ? 1 : -1;
      if (Math.abs(ball.x - cat.x) < 0.03) { away = cat.x > 0.5 ? -1 : 1; }
      ball.vx = clamp(ball.vx + away * dt * 3.4, -0.75, 0.75);
      if (ball.hop <= 0 && Math.random() < dt * 4) { ball.vy = rnd(40, 70); }
    }
    ball.x += ball.vx * dt; ball.z += ball.vz * dt;
    if (ball.x < X_MIN || ball.x > X_MAX) {
      var hard = Math.abs(ball.vx) > 0.28;
      ball.x = clamp(ball.x, X_MIN, X_MAX);
      ball.vx = -ball.vx * 0.62;
      if (hard) { ball.vz += rnd(0.18, 0.34); ball.vy = Math.max(ball.vy, rnd(55, 95)); emit('ball:wall', {}); }
    }
    if (ball.z < Z_MIN) { ball.z = Z_MIN; ball.vz = Math.abs(ball.vz) * 0.5; }
    if (ball.z > Z_MAX) { ball.z = Z_MAX; ball.vz = -Math.abs(ball.vz) * 0.4; }
    var near = ball.z > 0.68;
    ball.vx *= Math.pow(near ? 0.12 : 0.36, dt);
    ball.vz *= Math.pow(near ? 0.14 : 0.42, dt);
    if (near && !over) { ball.vx += (BED.x - 0.07 - ball.x) * dt * 0.9; }
    if (Math.abs(ball.vx) < 0.004) { ball.vx = 0; }
    if (Math.abs(ball.vz) < 0.004) { ball.vz = 0; }
    if (!reduced && speed() > 0.05 && ball.hop <= 0 && Math.random() < dt * (quiet ? 0.4 : 1.3)) { ball.vy = rnd(45, 95); }
    if (ball.hop > 0 || ball.vy !== 0) {
      ball.vy -= 420 * dt; ball.hop += ball.vy * dt;
      if (ball.hop <= 0) {
        ball.hop = 0;
        if (Math.abs(ball.vy) > 26) { ball.vy = -ball.vy * 0.30; ball.squash = 0.12; emit('ball:hop', {}); }
        else { ball.vy = 0; }
      }
    }
    if (ball.squash > 0) { ball.squash = Math.max(0, ball.squash - dt); }
    ball.rot += (ball.vx * 820 + ball.vz * 260) * dt;
    if (!ball.busy && !over && speed() < 0.03 && ball.hop <= 0) {
      if (Math.abs(ball.x - 0.5) < MID) {
        var target = ball.x < 0.5 ? SIDE_L : SIDE_R;
        ball.vx = clamp(ball.vx + (target - ball.x) * dt * 1.8, -0.18, 0.18);
      }
    }
    moveT -= dt;
    if (speed() > 0.10 && moveT <= 0) { moveT = 0.3; emit('ball:move', { x: ball.x, z: ball.z, speed: speed() }); }
    var settled = speed() < 0.015 && ball.hop <= 0;
    if (settled && ball.z > 0.55 && !ball.deepSent) { ball.deepSent = true; emit('ball:deep', { x: ball.x, z: ball.z }); }
    if (ball.z < 0.45) { ball.deepSent = false; }
  }

  function stepBowl(dt) {
    if (bowl.held) { return; }
    bowl.x = clamp(bowl.x + bowl.vx * dt, X_MIN, X_MAX);
    bowl.vx *= Math.pow(0.2, dt);
    if (Math.abs(bowl.vx) < 0.002) { bowl.vx = 0; }
    bowl.rot *= Math.pow(0.05, dt);
  }

  function place() {
    if (!built) { return; }
    var pd = project(BED.x, BED.z), pw = project(bowl.x, bowl.z), pb = project(ball.x, ball.z);
    n.bed.wrap.style.left = pd.left + '%';
    n.bed.wrap.style.top = pd.top + '%';
    n.bed.wrap.style.zIndex = pd.layer - 2;
    n.bed.vis.style.transform = 'scale(' + pd.scale.toFixed(3) + ')';
    n.bowl.wrap.style.left = pw.left + '%';
    n.bowl.wrap.style.top = pw.top + '%';
    n.bowl.wrap.style.zIndex = 280;
    n.bowl.vis.style.transform = 'scale(' + pw.scale.toFixed(3) + ')';
    n.bowl.inner.style.transform = 'rotate(' + bowl.rot.toFixed(2) + 'deg)';
    n.food.style.opacity = bowl.food < 0.03 ? '0' : (0.4 + bowl.food * 0.6).toFixed(2);
    n.food.style.transform = 'scaleY(' + (0.3 + bowl.food * 0.7).toFixed(2) + ')';
    var p = portions();
    for (var i = 0; i < n.marks.length; i++) { n.marks[i].classList.toggle('on', i < p); }
    n.ball.wrap.style.left = pb.left + '%';
    n.ball.wrap.style.top = pb.top + '%';
    n.ball.wrap.style.zIndex = pb.layer;
    var sq = ball.squash > 0 ? ball.squash / 0.12 : 0;
    n.ball.vis.style.transform = 'translateY(' + (-ball.hop).toFixed(1) + 'px) scale(' +
      (pb.scale * (1 + sq * 0.16)).toFixed(3) + ',' + (pb.scale * (1 - sq * 0.18)).toFixed(3) + ')';
    n.ball.inner.style.transform = 'rotate(' + ball.rot.toFixed(1) + 'deg)';
    n.ballHit.wrap.style.left = pb.left + '%';
    n.ballHit.wrap.style.top = pb.top + '%';
    if (host) { host.style.setProperty('--pd-depth', ball.z.toFixed(3)); }
  }

  function pulse(what, on) { if (n[what]) { n[what].wrap.classList.toggle('pd-ask', !!on); } }

  function attach(el) {
    if (!el || built) { return false; }
    host = el;
    if (getComputedStyle(host).position === 'static') { host.style.position = 'relative'; }
    build();
    bindDrag(n.ballHit, 'ball');
    bindDrag(n.bowl, 'bowl');
    if (core) {
      core.listen(n.jar.wrap, 'pointerdown', function (e) { e.stopPropagation(); fill(); });
      core.listen(n.jar.wrap, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fill(); }
      });
      core.listen(host, 'pointerdown', function (e) {
        var q = unproject(e.clientX, e.clientY);
        emit('world:touch', { x: q.x, z: q.z, front: q.z < 0.4 });
      });
      core.on('hungry', function () { if (foodState() === 'empty') { pulse('jar', true); } });
      core.on('destroyed', destroy);
      if (!frameId) { frameId = core.onFrame(function (dt) { stepBall(dt); stepBowl(dt); place(); }); }
    }
    return true;
  }

  function destroy() {
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    if (clock) { clock.cancel('world:hurl'); }
    ['bed', 'bowl', 'ball', 'ballHit', 'jar'].forEach(function (k) {
      if (n[k] && n[k].wrap.parentNode) { n[k].wrap.parentNode.removeChild(n[k].wrap); }
    });
    n = {}; built = false; host = null; drag = null;
  }

  PD.world = {
    attach: attach, destroy: destroy, project: project, unproject: unproject,
    scaleAt: scaleAt, layer: layer, BED: BED, FRONT: FRONT,
    bedSeat: function () { var s = scaleAt(BED.z); return { x: BED.x, z: BED.z, lift: 30 * s }; },
    ball: function () { return { x: ball.x, z: ball.z, hop: ball.hop, speed: speed(), scale: scaleAt(ball.z),
      settled: speed() < 0.015 && ball.hop <= 0, busy: ball.busy, deep: ball.z > 0.55 }; },
    bowl: function () { return { x: bowl.x, z: bowl.z, food: bowl.food, state: foodState(),
      portions: portions(), scale: scaleAt(bowl.z) }; },
    foodState: foodState, portions: portions, fill: fill, meal: meal, setFood: setFood,
    setBallBusy: function (v) { ball.busy = !!v; if (v) { ball.deepSent = false; } },
    carryBall: function (v) { ball.carried = !!v; if (v) { ball.vx = ball.vz = 0; ball.hop = 0; } },
    nudgeBall: function (vx, vz) { ball.vx += vx || 0; ball.vz += vz || 0; ball.vy = Math.max(ball.vy, 60); ball.deepSent = false; },
    sendBallDeep: function () { ball.vz = rnd(0.5, 0.8); ball.vx = (BED.x - ball.x) * 0.6; ball.vy = 70; },
    placeBallFront: function () {
      ball.carried = false; ball.busy = false; ball.vx = ball.vz = ball.vy = 0; ball.hop = 0;
      ball.z = FRONT.z; ball.x = cat.x > 0.5 ? SIDE_L : SIDE_R; ball.deepSent = false;
      place(); emit('ball:offered', { x: ball.x, z: ball.z });
    },
    ejectBall: function () { ball.vx += (ball.x >= cat.x ? 1 : -1) * 0.5; ball.vy = 70; },
    hurlCount: function () { return hurl.count; },
    setCatPos: function (x, z) { cat.x = x; cat.z = z; },
    nudgeBowl: function (v) { bowl.vx += v; bowl.rot = clamp(v * 40, -12, 12); },
    pulse: pulse, node: function (k) { return n[k] ? n[k].wrap : null; },
    setQuiet: function (v) { quiet = !!v; },
    stats: function () { return { food: +bowl.food.toFixed(2), portions: portions(), state: foodState(),
      ball: { x: +ball.x.toFixed(2), z: +ball.z.toFixed(2) }, hurls: hurl.count }; }
  };
})();