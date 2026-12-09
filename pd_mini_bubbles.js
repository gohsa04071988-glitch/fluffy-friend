/* ============================================================
   Пушистый Друг · pd_mini_bubbles.js
   Мини-игра «Лопни пузыри» для игровой комнаты. Пузыри всплывают,
   палец ведёшь — лопаются со звоном брызг и радужным кольцом.
   Проигрыша нет: улетел пузырь — просто улетел. Двенадцать лопнул
   — салют и возврат к Рыжику. Выйти можно в любую секунду.
   Сама встаёт в гнездо игровой. Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.miniBubbles) { return; }
  var core = PD.core, clock = PD.clock, fx = PD.particles;

  var TARGET = 12, MAX_LIVE = 6, SOFT_CAP = 48;
  var stage = null, done = null, frameId = 0, live = false;
  var bubbles = [], rings = [], popped = 0, elapsed = 0, spawnT = 0, finishing = 0;
  var binds = [], dots = [], hintEl = null, exitEl = null, wrap = null;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var SHEEN = ['#FF4FA3', '#FFC61A', '#35C6E8', '#8FC98A', '#FFB88A', '#BFD9F2'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function on(t, e, f, o) { t.addEventListener(e, f, o || false); binds.push([t, e, f, o || false]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) {
      try { binds[i][0].removeEventListener(binds[i][1], binds[i][2], binds[i][3]); } catch (err) {}
    }
    binds.length = 0;
  }

  function css() {
    if (document.getElementById('pd-bub-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-bub-css';
    s.textContent = [
      '.pd-bg{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 100%,rgba(255,246,233,.94),rgba(232,245,255,.92));',
      'backdrop-filter:blur(3px);overflow:hidden;touch-action:none;user-select:none}',
      '.pd-bb{position:absolute;border-radius:50%;pointer-events:none;will-change:transform;',
      'background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.95),rgba(255,255,255,.35) 42%,rgba(191,217,242,.28) 70%,rgba(255,255,255,.12));',
      'border:2px solid rgba(255,255,255,.85);box-shadow:inset -6px -8px 14px rgba(120,160,190,.22),0 4px 14px rgba(90,120,140,.16)}',
      '.pd-bb i{position:absolute;left:18%;top:14%;width:26%;height:20%;border-radius:50%;background:rgba(255,255,255,.9);display:block;filter:blur(1px)}',
      '.pd-bb u{position:absolute;inset:0;border-radius:50%;display:block;mix-blend-mode:screen;opacity:.55}',
      '.pd-bb b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:20px;display:block}',
      '.pd-ring{position:absolute;border-radius:50%;border:3px solid rgba(255,255,255,.9);pointer-events:none;will-change:transform,opacity}',
      '.pd-bhead{position:absolute;left:50%;top:10px;transform:translateX(-50%);display:flex;gap:5px;z-index:3;',
      'padding:7px 12px;border-radius:99px;background:rgba(255,255,255,.92);border:2px solid #E7D2B6}',
      '.pd-bhead span{width:10px;height:10px;border-radius:50%;background:#F3E3CE;display:block;transition:.25s}',
      '.pd-bhead span.on{background:linear-gradient(180deg,#FF7A6B,#FF4FA3);transform:scale(1.18)}',
      '.pd-bhint{position:absolute;left:50%;top:52px;transform:translateX(-50%);z-index:3;white-space:nowrap;',
      'font:900 12px/1.4 "Trebuchet MS",Segoe UI,sans-serif;color:#5A4632;background:rgba(255,255,255,.86);',
      'padding:5px 12px;border-radius:99px;border:2px solid #CDE8D5}',
      '.pd-bexit{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:4;min-height:38px;padding:8px 16px;',
      'border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;',
      'font:900 11.5px "Trebuchet MS",Segoe UI,sans-serif;cursor:pointer}',
      '.pd-bexit:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-bflash{position:absolute;inset:0;background:radial-gradient(circle at 50% 55%,rgba(255,214,142,.5),rgba(255,255,255,0) 62%);',
      'opacity:0;pointer-events:none;transition:opacity .4s;z-index:2}',
      '.pd-bflash.on{opacity:1}'
    ].join('');
    document.head.appendChild(s);
  }

  function build() {
    css();
    wrap = document.createElement('div');
    wrap.className = 'pd-bg';
    wrap.innerHTML = '<div class="pd-bflash" id="pdBFlash"></div>' +
      '<div class="pd-bhead" id="pdBHead"></div>' +
      '<div class="pd-bhint" id="pdBHint">Веди пальцем по пузырям — лопай!</div>' +
      '<button class="pd-bexit" id="pdBExit" type="button">Хватит, к Рыжику</button>';
    stage.appendChild(wrap);
    hintEl = wrap.querySelector('#pdBHint');
    exitEl = wrap.querySelector('#pdBExit');
    var head = wrap.querySelector('#pdBHead');
    dots = [];
    for (var i = 0; i < TARGET; i++) {
      var d = document.createElement('span');
      head.appendChild(d);
      dots.push(d);
    }
  }

  function spawn() {
    if (bubbles.length >= MAX_LIVE || finishing > 0) { return; }
    var size = rnd(58, 96);
    var el = document.createElement('div');
    el.className = 'pd-bb';
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    var sheen = SHEEN[Math.floor(Math.random() * SHEEN.length)];
    var bonus = Math.random() < 0.18;
    el.innerHTML = '<i></i><u style="background:radial-gradient(circle at 68% 74%,' + sheen +
      ',rgba(255,255,255,0) 62%)"></u>' + (bonus ? '<b>⭐</b>' : '');
    wrap.appendChild(el);
    bubbles.push({
      el: el, x: rnd(0.10, 0.90), y: 1.12, r: size,
      vy: rnd(0.085, 0.145), drift: rnd(-0.05, 0.05),
      ph: rnd(0, 6.28), wob: rnd(0.012, 0.03), bonus: bonus, dead: false
    });
  }

  function ring(x, y, r, color) {
    if (reduced) { return; }
    var e = document.createElement('div');
    e.className = 'pd-ring';
    e.style.width = r + 'px'; e.style.height = r + 'px';
    e.style.borderColor = color;
    e.style.left = '0'; e.style.top = '0';
    wrap.appendChild(e);
    rings.push({ el: e, x: x, y: y, r: r, t: 0, life: 0.42 });
  }

  function pop(b, px, py) {
    if (b.dead) { return; }
    b.dead = true;
    popped++;
    var sheen = b.bonus ? '#FFC61A' : SHEEN[Math.floor(Math.random() * SHEEN.length)];
    ring(px, py, b.r, sheen);
    if (fx) {
      var h = stage.getBoundingClientRect();
      fx.burst(b.bonus ? 'star' : 'spark', px - h.left, py - h.top, b.bonus ? 5 : 3);
      fx.burst('dust', px - h.left, py - h.top, 3);
    }
    if (b.el.parentNode) { b.el.parentNode.removeChild(b.el); }
    for (var i = 0; i < dots.length && i < popped; i++) { dots[i].classList.add('on'); }
    if (b.bonus) { hintEl.textContent = 'Звёздочка! Здорово!'; }
    else if (popped === 1) { hintEl.textContent = 'Лопается! Ещё!'; }
    else if (popped === TARGET - 3) { hintEl.textContent = 'Ещё чуть-чуть…'; }
    if (popped >= TARGET) { finish(true); }
  }

  function hit(px, py) {
    for (var i = bubbles.length - 1; i >= 0; i--) {
      var b = bubbles[i];
      if (b.dead) { continue; }
      var r = b.el.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = px - cx, dy = py - cy;
      if (Math.sqrt(dx * dx + dy * dy) <= r.width * 0.62) { pop(b, cx, cy); return true; }
    }
    return false;
  }

  function finish(full) {
    if (finishing > 0) { return; }
    finishing = full ? 1.25 : 0.5;
    if (full) {
      hintEl.textContent = 'Все пузыри! Молодец!';
      var f = wrap.querySelector('#pdBFlash');
      if (f) { f.classList.add('on'); }
      if (fx) {
        var h = stage.getBoundingClientRect();
        fx.burst('star', h.width * 0.5, h.height * 0.45, 8);
        fx.burst('heart', h.width * 0.5, h.height * 0.55, 5);
      }
    } else {
      hintEl.textContent = 'Хорошо поиграли!';
    }
  }

  function step(dt, now) {
    if (!live) { return; }
    elapsed += dt;
    if (finishing > 0) {
      finishing -= dt;
      if (finishing <= 0) { var p = popped; stop(); if (done) { done(p); } return; }
    } else {
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = rnd(0.42, 0.85); }
      if (elapsed > SOFT_CAP) { finish(false); }
    }

    var w = wrap.clientWidth, h = wrap.clientHeight;
    for (var i = bubbles.length - 1; i >= 0; i--) {
      var b = bubbles[i];
      if (b.dead) { bubbles.splice(i, 1); continue; }
      b.y -= b.vy * dt;
      b.ph += dt * 1.9;
      var x = b.x + Math.sin(b.ph) * b.wob + b.drift * dt;
      b.x = clamp(x, 0.06, 0.94);
      if (b.y < -0.16) {
        if (b.el.parentNode) { b.el.parentNode.removeChild(b.el); }
        bubbles.splice(i, 1);
        continue;
      }
      var sq = 1 + Math.sin(b.ph * 1.4) * 0.035;
      b.el.style.transform = 'translate(' + (b.x * w - b.r / 2).toFixed(1) + 'px,' +
        (b.y * h - b.r / 2).toFixed(1) + 'px) scale(' + sq.toFixed(3) + ',' + (2 - sq).toFixed(3) + ')';
    }
    for (var j = rings.length - 1; j >= 0; j--) {
      var g = rings[j];
      g.t += dt;
      if (g.t >= g.life) {
        if (g.el.parentNode) { g.el.parentNode.removeChild(g.el); }
        rings.splice(j, 1);
        continue;
      }
      var u = g.t / g.life, s = 1 + u * 1.5;
      g.el.style.transform = 'translate(' + (g.x - stage.getBoundingClientRect().left - g.r / 2).toFixed(1) +
        'px,' + (g.y - stage.getBoundingClientRect().top - g.r / 2).toFixed(1) + 'px) scale(' + s.toFixed(2) + ')';
      g.el.style.opacity = (1 - u).toFixed(2);
    }
  }

  function start(host, cb) {
    if (live) { stop(); }
    stage = host; done = cb;
    popped = 0; elapsed = 0; spawnT = 0.2; finishing = 0;
    bubbles = []; rings = [];
    build();
    for (var i = 0; i < 3; i++) { spawn(); }

    function point(e) { hit(e.clientX, e.clientY); }
    on(wrap, 'pointerdown', function (e) {
      if (e.target === exitEl) { return; }
      e.preventDefault();
      point(e);
    });
    on(wrap, 'pointermove', function (e) {
      if (e.pressure > 0 || e.buttons > 0 || e.pointerType === 'touch') { point(e); }
    });
    on(exitEl, 'pointerdown', function (e) { e.stopPropagation(); finish(false); });
    on(exitEl, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(false); }
    });
    on(wrap, 'keydown', function (e) {
      if (e.key === 'Escape') { finish(false); }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (bubbles.length) {
          var b = bubbles[0], r = b.el.getBoundingClientRect();
          pop(b, r.left + r.width / 2, r.top + r.height / 2);
        }
      }
    });
    wrap.setAttribute('tabindex', '0');
    wrap.focus({ preventScroll: true });

    live = true;
    if (core) { frameId = core.onFrame(step); }
    if (clock) { clock.after('bub:hint', function () { if (hintEl && popped === 0) { hintEl.textContent = 'Просто проведи пальцем!'; } }, 4000); }
  }

  function stop() {
    live = false;
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    if (clock) { clock.cancel('bub:hint'); }
    offAll();
    for (var i = 0; i < bubbles.length; i++) { if (bubbles[i].el.parentNode) { bubbles[i].el.parentNode.removeChild(bubbles[i].el); } }
    for (var j = 0; j < rings.length; j++) { if (rings[j].el.parentNode) { rings[j].el.parentNode.removeChild(rings[j].el); } }
    bubbles = []; rings = []; dots = [];
    if (wrap && wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
    wrap = hintEl = exitEl = null;
    stage = null; done = null;
  }

  function register() {
    if (PD.roomPlay && PD.roomPlay.register) {
      PD.roomPlay.register({ id: 'bubbles', title: 'Пузыри', icon: '🫧', start: start, stop: stop });
      return true;
    }
    return false;
  }

  if (!register() && core) { core.ready(function () { register(); }); }
  if (core) { core.on('room:enter', function () { register(); }); core.on('destroyed', stop); }

  PD.miniBubbles = {
    start: start, stop: stop,
    stats: function () { return { popped: popped, live: bubbles.length, elapsed: +elapsed.toFixed(1), running: live }; }
  };
})();