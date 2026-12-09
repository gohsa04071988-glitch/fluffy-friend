/* ============================================================
   Пушистый Друг · pd_doors.js
   Двери на задней стене. Переход — обычным нажатием. Удержание
   убрано: оно и блокировало переход, комнаты не открывались.
   Случайные касания предотвращены не удержанием, а тем, что
   полосы дверей разведены с котом, пером, ванной и лежанкой.
   Кадрового тика больше нет — ломаться нечему.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock;

  var SPOT = {
    kitchen: { left: 8,  right: 42, top: 30, h: 22 },
    bath:    { left: 30, right: 34, top: 16, h: 20 },
    play:    { left: 8,  right: 46, top: 30, h: 20 },
    bedroom: { left: 8,  right: 40, top: 26, h: 20 }
  };
  var LIST = [
    { id: 'kitchen', icon: '🍲', name: 'Кухня' },
    { id: 'bath',    icon: '💧', name: 'Ванная' },
    { id: 'play',    icon: '🧶', name: 'Игровая' },
    { id: 'bedroom', icon: '🌙', name: 'Спальня' }
  ];

  var host = null, bar = null, tip = null, fade = null, busy = false, binds = [];

  function on(t, e, f) { t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) {
      try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (err) {}
    }
    binds.length = 0;
  }
  function current() {
    if (PD.roomBath && PD.roomBath.isInside()) { return 'bath'; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 'play'; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 'bedroom'; }
    return 'kitchen';
  }
  function mod(id) {
    if (id === 'bath') { return PD.roomBath; }
    if (id === 'play') { return PD.roomPlay; }
    if (id === 'bedroom') { return PD.roomBedroom; }
    return PD.roomKitchen;
  }
  function available(id) {
    var m = mod(id);
    return !!(m && (id === 'kitchen' ? m.attach : m.enter));
  }

  function css() {
    if (document.getElementById('pd-doors-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-doors-css';
    s.textContent = [
      '.pd-doors{position:absolute;display:flex;gap:5px;z-index:6}',
      '.pd-dr{flex:1;min-width:52px;position:relative;border:3px solid #5A4632;border-radius:44% 44% 7px 7px;',
      'cursor:pointer;padding:0;overflow:hidden;transition:transform .16s,box-shadow .25s,filter .25s;',
      'background:linear-gradient(180deg,#F7E2C4,#E7C79A 62%,#D8B583);',
      'box-shadow:inset 0 -6px 0 rgba(90,70,50,.13),0 3px 0 rgba(90,70,50,.14)}',
      '.pd-dr:before{content:"";position:absolute;left:14%;right:14%;top:16%;height:32%;border-radius:40% 40% 4px 4px;',
      'border:2.5px solid rgba(90,70,50,.26);background:rgba(255,246,233,.32);transition:background .25s}',
      '.pd-dr:hover{transform:translateY(-3px);filter:brightness(1.05)}',
      '.pd-dr:active{transform:translateY(1px)}',
      '.pd-dr:focus-visible{outline:3px dashed #D97E3B;outline-offset:3px}',
      '.pd-dr b{position:absolute;left:50%;top:18%;transform:translateX(-50%);font-size:clamp(13px,3.2vw,17px);line-height:1;z-index:3}',
      '.pd-dr s{position:absolute;left:0;right:0;bottom:4px;text-align:center;text-decoration:none;z-index:3;',
      'font:900 8px/1.2 "Trebuchet MS",Segoe UI,sans-serif;color:#6B5540}',
      '.pd-dr u{position:absolute;right:10%;top:56%;width:6px;height:6px;border-radius:50%;background:#D97E3B;border:2px solid #5A4632;z-index:3}',
      '.pd-dr i{position:absolute;left:0;top:0;bottom:0;width:0%;display:block;z-index:2;',
      'background:linear-gradient(90deg,rgba(90,70,50,.34),rgba(90,70,50,0));transition:width .18s ease}',
      '.pd-dr.on{background:linear-gradient(180deg,#FFEFC9,#FFD98E 60%,#F0BE6A);',
      'box-shadow:0 0 0 3px rgba(242,166,90,.4),0 0 16px rgba(255,217,142,.5),inset 0 -6px 0 rgba(90,70,50,.1)}',
      '.pd-dr.on i{width:18%}',
      '.pd-dr.on s{color:#5A4632}',
      '.pd-dr.opening{transform:translateY(-4px) scale(1.03)}',
      '.pd-dr.opening i{width:70%}',
      '.pd-dr.opening:before{background:rgba(255,246,233,.85)}',
      '.pd-dr.dim{filter:saturate(.7) brightness(.94);cursor:default}',
      '.pd-drfade{position:absolute;inset:0;z-index:500;pointer-events:none;opacity:0;',
      'background:radial-gradient(120% 90% at 50% 60%,#FFF6E9,#F3E3CE);transition:opacity .2s ease}',
      '.pd-drfade.on{opacity:1}',
      '.pd-drtip{position:absolute;transform:translateX(-50%);z-index:7;padding:4px 10px;border-radius:99px;',
      'background:rgba(255,255,255,.94);border:2px solid #E7D2B6;font:900 10px/1.3 "Trebuchet MS",sans-serif;color:#8A7256;',
      'white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .3s}',
      '.pd-drtip.on{opacity:1}',
      '.pd-room.night .pd-dr,.pd-bed.night .pd-dr{filter:brightness(.72) saturate(.85)}',
      '.pd-room.night .pd-dr.on,.pd-bed.night .pd-dr.on{filter:brightness(1.02)}'
    ].join('');
    document.head.appendChild(s);
  }

  function paint() {
    if (!bar) { return; }
    var cur = current(), kids = bar.children;
    for (var i = 0; i < kids.length; i++) {
      var id = LIST[i].id, on_ = id === cur, ok = available(id);
      kids[i].classList.toggle('on', on_);
      kids[i].classList.toggle('dim', !ok);
      kids[i].setAttribute('aria-current', on_ ? 'page' : 'false');
      kids[i].disabled = !ok || busy;
    }
  }

  function clearNodes() {
    offAll();
    if (bar && bar.parentNode) { bar.parentNode.removeChild(bar); }
    if (tip && tip.parentNode) { tip.parentNode.removeChild(tip); }
    if (fade && fade.parentNode) { fade.parentNode.removeChild(fade); }
    bar = null; tip = null; fade = null;
  }

  function mount() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    if (host !== el) { clearNodes(); host = el; }
    if (bar && bar.parentNode === host) { paint(); return; }
    clearNodes();
    css();
    var cur = current(), sp = SPOT[cur] || SPOT.kitchen;

    bar = document.createElement('div');
    bar.className = 'pd-doors';
    bar.style.left = sp.left + '%';
    bar.style.right = sp.right + '%';
    bar.style.top = sp.top + '%';
    bar.style.height = sp.h + '%';
    bar.setAttribute('role', 'navigation');
    bar.setAttribute('aria-label', 'Комнаты домика');

    LIST.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pd-dr';
      b.setAttribute('data-id', d.id);
      b.setAttribute('aria-label', d.name);
      b.innerHTML = '<b>' + d.icon + '</b><u></u><i></i><s>' + d.name + '</s>';
      on(b, 'pointerdown', function (e) { e.stopPropagation(); });
      on(b, 'click', function (e) {
        e.stopPropagation();
        e.preventDefault();
        go(d.id, b);
      });
      bar.appendChild(b);
    });
    host.appendChild(bar);

    tip = document.createElement('div');
    tip.className = 'pd-drtip';
    tip.textContent = 'Нажми на дверь, чтобы пойти';
    tip.style.top = (sp.top + sp.h + 1.5) + '%';
    tip.style.left = (sp.left + (100 - sp.left - sp.right) / 2) + '%';
    host.appendChild(tip);

    fade = document.createElement('div');
    fade.className = 'pd-drfade';
    host.appendChild(fade);

    if (clock) {
      clock.after('doors:tip', function () { if (tip) { tip.classList.add('on'); } }, 800);
      clock.after('doors:tip2', function () { if (tip) { tip.classList.remove('on'); } }, 5600);
    }
    paint();
  }

  function go(id, btn) {
    if (busy || !available(id) || id === current()) { return; }
    busy = true;
    paint();
    if (btn) { btn.classList.add('opening'); }
    if (tip) { tip.classList.remove('on'); }
    if (core) { core.emit('door:travel', { from: current(), to: id }); }

    var swap = function () {
      try {
        var cur = current();
        if (cur !== 'kitchen') {
          var m = mod(cur);
          if (m && m.leave) { m.leave(); }
        }
        if (id !== 'kitchen') {
          var t = mod(id);
          if (t && t.enter) { t.enter(); }
        }
      } catch (err) {
        if (core) { core.emit('door:error', { message: String(err && err.message || err) }); }
      }
      mount();
      if (fade) { fade.classList.remove('on'); }
      busy = false;
      paint();
    };

    if (clock) {
      clock.after('doors:open', function () {
        if (fade) { fade.classList.add('on'); }
        clock.after('doors:swap', swap, 200);
      }, 150);
    } else { swap(); }
  }

  function refresh() {
    if (clock) { clock.after('doors:mount', mount, 30); } else { mount(); }
  }

  if (core) {
    core.ready(refresh);
    core.on('room:ready', refresh);
    core.on('room:enter', refresh);
    core.on('destroyed', function () {
      if (clock) { ['doors:open', 'doors:swap', 'doors:mount', 'doors:tip', 'doors:tip2'].forEach(clock.cancel); }
      clearNodes(); host = null; busy = false;
    });
  }

  PD.doors = {
    go: function (id) { go(id, null); },
    mount: mount, current: current,
    setQuiet: function (v) { if (bar) { bar.style.filter = v ? 'saturate(.8)' : ''; } },
    stats: function () { return { room: current(), mounted: !!bar, busy: busy }; }
  };
})();