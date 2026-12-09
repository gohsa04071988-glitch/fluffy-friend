/* ============================================================
   Пушистый Друг · pd_parent.js
   Взрослая панель за арифметическим замком. Цифры потребностей
   живут только здесь — на детском экране их нет. Тайминг сна,
   напоминание об отдыхе, тихий режим, проверка, сейв, сброс.
   Кнопка входа ставится в любую активную комнату сама.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.parent) { return; }
  var core = PD.core, state = PD.state, save = PD.save, clock = PD.clock;

  var scrim = null, card = null, btn = null, open_ = false, unlocked = false;
  var frameId = 0, binds = [], gateA = 0, gateB = 0, tries = 0;
  var breakMin = 20, host = null;

  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} }
    binds.length = 0;
  }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mmss(s) {
    s = Math.max(0, Math.round(s || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function room() {
    if (PD.roomBath && PD.roomBath.isInside()) { return 'Ванная'; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 'Игровая'; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 'Спальня'; }
    return 'Кухня';
  }
  function loadBreak() { try { var v = parseInt(localStorage.getItem('pdhw:break'), 10); if (isFinite(v)) { breakMin = v; } } catch (e) {} }
  function storeBreak() { try { localStorage.setItem('pdhw:break', String(breakMin)); } catch (e) {} }

  function css() {
    if (document.getElementById('pd-parent-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-parent-css';
    s.textContent = [
      '.pd-pv{position:fixed;inset:0;z-index:900;display:none;align-items:flex-start;justify-content:center;',
      'padding:16px;background:rgba(60,44,30,.5);backdrop-filter:blur(4px);overflow:auto}',
      '.pd-pv.on{display:flex}',
      '.pd-pv::-webkit-scrollbar{width:12px}',
      '.pd-pv::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '.pd-pv::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#F2A65A,#D97E3B)}',
      '.pd-pc{width:100%;max-width:520px;background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;',
      'border-radius:24px;padding:16px;box-shadow:0 24px 60px rgba(40,28,16,.4);color:#5A4632;',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;max-height:92vh;overflow:auto}',
      '.pd-pc::-webkit-scrollbar{width:12px}',
      '.pd-pc::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '.pd-pc::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#F2A65A,#D97E3B)}',
      '.pd-pc::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#FF4FA3,#D97E3B)}',
      '.pd-ph{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}',
      '.pd-ph h2{font-size:18px;margin:0}',
      '.pd-px{min-width:44px;min-height:44px;border:2px solid #E7D2B6;border-radius:14px;background:#fff;color:#8A7256;',
      'font:900 16px inherit;cursor:pointer}',
      '.pd-px:hover{border-color:#D9534F;color:#D9534F}',
      '.pd-sec{border:2px solid #E7D2B6;border-radius:16px;padding:12px;margin-bottom:11px;background:rgba(255,255,255,.66)}',
      '.pd-sec h3{font-size:12.5px;margin:0 0 9px;color:#8A7256;text-transform:uppercase;letter-spacing:.05em}',
      '.pd-bar{margin-bottom:9px}',
      '.pd-bar b{display:flex;justify-content:space-between;font:800 12px inherit;margin-bottom:4px}',
      '.pd-bar u{text-decoration:none;color:#D97E3B}',
      '.pd-track{height:9px;border-radius:99px;background:#F3E3CE;overflow:hidden;border:1.5px solid #E7D2B6}',
      '.pd-fill{height:100%;border-radius:99px;transition:width .3s}',
      '.pd-kv{display:flex;flex-wrap:wrap;gap:7px}',
      '.pd-chip{padding:5px 10px;border-radius:99px;background:#FFF6E9;border:2px solid #E7D2B6;font:800 11px inherit;color:#6B5540}',
      '.pd-chip u{text-decoration:none;color:#D97E3B}',
      '.pd-ctl{margin-bottom:11px}',
      '.pd-ctl label{display:flex;justify-content:space-between;font:800 12px inherit;margin-bottom:5px}',
      '.pd-ctl label u{text-decoration:none;color:#D97E3B}',
      '.pd-pc input[type=range]{-webkit-appearance:none;width:100%;height:8px;border-radius:99px;outline:none;',
      'background:linear-gradient(90deg,#E7D2B6,#F2A65A)}',
      '.pd-pc input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;',
      'background:#fff;border:3px solid #D97E3B;cursor:pointer}',
      '.pd-pc input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #D97E3B;cursor:pointer}',
      '.pd-seg{display:flex;gap:6px;flex-wrap:wrap}',
      '.pd-seg button{flex:1;min-width:62px;min-height:42px;border:2px solid #E7D2B6;border-radius:12px;background:#fff;',
      'color:#8A7256;font:900 12px inherit;cursor:pointer}',
      '.pd-seg button.on{background:linear-gradient(180deg,#F7A855,#F2A65A);color:#fff;border-color:#D97E3B}',
      '.pd-tog{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:46px;padding:8px 12px;',
      'border:2px solid #E7D2B6;border-radius:14px;background:#fff;cursor:pointer;font:800 12.5px inherit;width:100%;color:#5A4632}',
      '.pd-tog i{width:46px;height:26px;border-radius:99px;background:#E7D2B6;position:relative;transition:.22s;flex:none}',
      '.pd-tog i:after{content:"";position:absolute;left:3px;top:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:.22s}',
      '.pd-tog.on i{background:linear-gradient(90deg,#8FC98A,#5FA855)}',
      '.pd-tog.on i:after{left:23px}',
      '.pd-acts{display:flex;gap:7px;flex-wrap:wrap}',
      '.pd-act{flex:1;min-width:120px;min-height:44px;border:none;border-radius:13px;cursor:pointer;color:#fff;',
      'font:900 12px inherit;background:linear-gradient(180deg,#F7A855,#F2A65A);box-shadow:0 3px 0 #D97E3B}',
      '.pd-act:active{transform:translateY(2px);box-shadow:0 1px 0 #D97E3B}',
      '.pd-act.g{background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 3px 0 #3E7A3A}',
      '.pd-act.d{background:linear-gradient(180deg,#E8836B,#D9534F);box-shadow:0 3px 0 #A33B37}',
      '.pd-note{font:700 11.5px/1.5 inherit;color:#8A7256;margin-top:8px}',
      '.pd-gate{text-align:center;padding:6px 0}',
      '.pd-gate p{font:800 13px/1.5 inherit;color:#8A7256;margin:0 0 12px}',
      '.pd-q{font:900 30px inherit;color:#5A4632;margin-bottom:12px}',
      '.pd-gate input{width:130px;height:52px;text-align:center;font:900 22px inherit;color:#5A4632;',
      'border:3px solid #E7D2B6;border-radius:14px;background:#fff;outline:none}',
      '.pd-gate input:focus{border-color:#F2A65A}',
      '.pd-err{font:800 12px inherit;color:#D9534F;min-height:18px;margin-top:9px}',
      '.pd-pbtn2{position:absolute;bottom:9px;right:9px;z-index:420;min-height:38px;padding:7px 12px;border-radius:12px;',
      'border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-pbtn2:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-out{margin-top:9px;font:700 11px/1.55 inherit;color:#6B5540;background:#FFF6E9;border:2px dashed #E7D2B6;',
      'border-radius:12px;padding:9px;white-space:pre-wrap;word-break:break-word}'
    ].join('');
    document.head.appendChild(s);
  }

  function mountBtn() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    if (host !== el) { if (btn && btn.parentNode) { btn.parentNode.removeChild(btn); } btn = null; host = el; }
    if (el.querySelector('#pdParent')) { if (btn && btn.parentNode) { btn.parentNode.removeChild(btn); } btn = null; return; }
    if (btn && btn.parentNode === el) { return; }
    css();
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pd-pbtn2';
    btn.textContent = '👤 Для родителей';
    on(btn, 'pointerdown', function (e) { e.stopPropagation(); open(); });
    el.appendChild(btn);
  }

  function bar(name, v, color) {
    return '<div class="pd-bar"><b>' + name + '<u>' + Math.round(v) + '</u></b>' +
      '<div class="pd-track"><div class="pd-fill" style="width:' + clamp(v, 0, 100) + '%;background:' + color + '"></div></div></div>';
  }

  function body() {
    var s = state ? state.get() : { needs: { hunger: 0, fun: 0, energy: 0 }, bond: 0, cares: 0, flowers: 0 };
    var cs = core ? core.stats() : null, ks = clock ? clock.stats() : null;
    var sv = save ? save.stats() : null;
    var stage = state ? state.stage() : 'okoshko';
    var stageName = stage === 'fluger' ? 'флюгер' : stage === 'veranda' ? 'веранда' : 'окошко';
    return '' +
      '<div class="pd-sec"><h3>Состояние Рыжика</h3>' +
      bar('Сытость', s.needs.hunger, 'linear-gradient(90deg,#FFB88A,#D97E3B)') +
      bar('Настроение', s.needs.fun, 'linear-gradient(90deg,#FF7A6B,#FF4FA3)') +
      bar('Бодрость', s.needs.energy, 'linear-gradient(90deg,#BFD9F2,#35C6E8)') +
      '<div class="pd-kv">' +
      '<span class="pd-chip">Привязанность <u>' + Math.round(s.bond) + '</u></span>' +
      '<span class="pd-chip">Забот <u>' + s.cares + '</u></span>' +
      '<span class="pd-chip">Цветов <u>' + s.flowers + '</u></span>' +
      '<span class="pd-chip">Домик <u>' + stageName + '</u></span>' +
      '<span class="pd-chip">Комната <u>' + room() + '</u></span>' +
      '<span class="pd-chip">Играет <u>' + mmss(ks ? ks.played : 0) + '</u></span>' +
      '</div></div>' +

      '<div class="pd-sec"><h3>Сон и отдых</h3>' +
      '<div class="pd-ctl"><label>Кот устанет через<u id="pdSlV">' + (state ? state.sleepMinutes() : 18) + ' мин</u></label>' +
      '<input type="range" id="pdSleep" min="5" max="45" step="1" value="' + (state ? state.sleepMinutes() : 18) + '"></div>' +
      '<div class="pd-ctl"><label>Напоминание об отдыхе для ребёнка</label>' +
      '<div class="pd-seg" id="pdBreak">' +
      [0, 15, 20, 30].map(function (m) {
        return '<button type="button" data-m="' + m + '" class="' + (breakMin === m ? 'on' : '') + '">' + (m === 0 ? 'выкл' : m + ' мин') + '</button>';
      }).join('') + '</div></div>' +
      '<button class="pd-tog' + (s.quiet ? ' on' : '') + '" id="pdQuiet" type="button">Тихий режим — меньше движения и частиц<i></i></button>' +
      '<div class="pd-note">Сон приходит от бодрости, а не от клубка. Цифры видит только взрослый.</div></div>' +

      '<div class="pd-sec"><h3>Проверка и память</h3>' +
      '<div class="pd-acts">' +
      '<button class="pd-act g" id="pdCheck" type="button">Проверить игру</button>' +
      '<button class="pd-act" id="pdSave" type="button">Проверить сейв</button>' +
      '<button class="pd-act" id="pdStory" type="button">История заново</button>' +
      '<button class="pd-act d" id="pdReset" type="button">Сбросить прогресс</button>' +
      '</div><div class="pd-out" id="pdOut">Нажми «Проверить игру» — покажу cycles, слушателей, таймеры и круг сейва.</div></div>' +

      '<div class="pd-sec"><h3>Диагностика</h3><div class="pd-kv">' +
      '<span class="pd-chip">Цикл <u>' + (cs ? cs.loops : '—') + '</u></span>' +
      '<span class="pd-chip">Кадр <u>' + (cs ? cs.frames : '—') + '</u></span>' +
      '<span class="pd-chip">Слушатели <u>' + (cs ? cs.listeners : '—') + '</u></span>' +
      '<span class="pd-chip">Таймеры <u>' + (ks ? ks.slots : '—') + '</u></span>' +
      '<span class="pd-chip">Частицы <u>' + (PD.particles ? PD.particles.count() : '—') + '</u></span>' +
      '<span class="pd-chip">Записей <u>' + (sv ? sv.writes : '—') + '</u></span>' +
      '<span class="pd-chip">Бабочка <u>' + (PD.butterfly && PD.butterfly.stats().built ? 'да' : 'нет') + '</u></span>' +
      '</div>' + (sv && sv.error ? '<div class="pd-note" style="color:#D9534F">Память: ' + sv.error + '</div>' : '') +
      '</div>';
  }

  function out(t) { var e = card && card.querySelector('#pdOut'); if (e) { e.textContent = t; } }

  function bindBody() {
    var sl = card.querySelector('#pdSleep');
    on(sl, 'input', function () {
      var v = parseInt(sl.value, 10);
      card.querySelector('#pdSlV').textContent = v + ' мин';
      if (state) { state.setSleepMinutes(v); }
      if (save) { save.write(); }
    });
    on(card.querySelector('#pdBreak'), 'click', function (e) {
      var b = e.target.closest('button'); if (!b) { return; }
      breakMin = parseInt(b.getAttribute('data-m'), 10);
      storeBreak();
      Array.prototype.forEach.call(card.querySelectorAll('#pdBreak button'), function (x) {
        x.classList.toggle('on', parseInt(x.getAttribute('data-m'), 10) === breakMin);
      });
      if (core) { core.emit('parent:break', { minutes: breakMin }); }
      out(breakMin ? 'Напоминание об отдыхе: каждые ' + breakMin + ' минут активной игры.' : 'Напоминание выключено.');
    });
    on(card.querySelector('#pdQuiet'), 'click', function () {
      var q = !(state && state.get().quiet);
      if (state) { state.get().quiet = q; }
      this.classList.toggle('on', q);
      if (PD.roomKitchen) { PD.roomKitchen.setQuiet(q); }
      if (PD.roomBath) { PD.roomBath.setQuiet(q); }
      if (PD.roomPlay) { PD.roomPlay.setQuiet(q); }
      if (PD.roomBedroom) { PD.roomBedroom.setQuiet(q); }
      if (PD.butterfly) { PD.butterfly.setQuiet(q); }
      if (PD.doors) { PD.doors.setQuiet(q); }
      if (save) { save.write(); }
    });
    on(card.querySelector('#pdCheck'), 'click', function () {
      if (!PD.selfcheck) { out('Модуль проверки не загружен.'); return; }
      var rows = PD.selfcheck.run(), ok = 0, txt = '';
      rows.forEach(function (r) { if (r.ok) { ok++; } txt += (r.ok ? '✓ ' : '✕ ') + r.name + ' — ' + r.detail + '\n'; });
      out('Пройдено ' + ok + ' из ' + rows.length + '\n' + txt);
    });
    on(card.querySelector('#pdSave'), 'click', function () {
      if (!save) { out('Память не загружена.'); return; }
      var v = save.verify();
      out((v.ok ? '✓ ' : '✕ ') + v.detail + '\nЗаписей: ' + save.stats().writes + ', источник: ' + save.stats().source);
    });
    on(card.querySelector('#pdStory'), 'click', function () {
      close();
      if (PD.ui && PD.ui.replay) { PD.ui.replay(); }
    });
    on(card.querySelector('#pdReset'), 'click', function () {
      if (!this.getAttribute('data-armed')) {
        this.setAttribute('data-armed', '1');
        this.textContent = 'Точно сбросить?';
        out('Нажми ещё раз, чтобы стереть прогресс. Отменить — закрыть панель.');
        return;
      }
      if (save) { save.wipe(); }
      if (state) { state.reset(); }
      if (PD.world) { PD.world.setFood(0); }
      if (clock) { clock.resetPlayed(); }
      this.removeAttribute('data-armed');
      this.textContent = 'Сбросить прогресс';
      out('Прогресс стёрт. Рыжик начал заново.');
      refresh();
    });
  }

  function gate() {
    gateA = rnd(6, 9); gateB = rnd(6, 9);
    card.innerHTML =
      '<div class="pd-ph"><h2>Для родителей</h2><button class="pd-px" id="pdClose" type="button" aria-label="Закрыть">✕</button></div>' +
      '<div class="pd-sec pd-gate"><p>Взрослый вход. Реши пример:</p>' +
      '<div class="pd-q">' + gateA + ' × ' + gateB + ' = ?</div>' +
      '<input id="pdAns" type="number" inputmode="numeric" autocomplete="off" aria-label="Ответ">' +
      '<div class="pd-err" id="pdErr"></div>' +
      '<div class="pd-acts" style="margin-top:10px"><button class="pd-act" id="pdOk" type="button">Войти</button></div></div>';
    on(card.querySelector('#pdClose'), 'click', close);
    var inp = card.querySelector('#pdAns');
    function tryIt() {
      var v = parseInt(inp.value, 10);
      if (v === gateA * gateB) { unlocked = true; render(); return; }
      tries++;
      card.querySelector('#pdErr').textContent = 'Не сходится. Попробуй ещё раз.';
      gateA = rnd(6, 9); gateB = rnd(6, 9);
      card.querySelector('.pd-q').textContent = gateA + ' × ' + gateB + ' = ?';
      inp.value = '';
      inp.focus();
    }
    on(card.querySelector('#pdOk'), 'click', tryIt);
    on(inp, 'keydown', function (e) { if (e.key === 'Enter') { tryIt(); } });
    setTimeout(function () { inp.focus(); }, 30);
  }

  function render() {
    card.innerHTML =
      '<div class="pd-ph"><h2>Для родителей</h2><button class="pd-px" id="pdClose" type="button" aria-label="Закрыть">✕</button></div>' +
      body();
    on(card.querySelector('#pdClose'), 'click', close);
    bindBody();
  }

  function refresh() {
    if (!open_ || !unlocked || !card) { return; }
    var sec = card.querySelector('.pd-sec');
    if (!sec) { return; }
    var s = state ? state.get() : null;
    if (!s) { return; }
    var fills = card.querySelectorAll('.pd-fill');
    var vals = [s.needs.hunger, s.needs.fun, s.needs.energy];
    for (var i = 0; i < fills.length && i < 3; i++) {
      fills[i].style.width = clamp(vals[i], 0, 100) + '%';
      var u = fills[i].parentNode.previousElementSibling.querySelector('u');
      if (u) { u.textContent = Math.round(vals[i]); }
    }
    var chips = card.querySelectorAll('.pd-chip u');
    var ks = clock ? clock.stats() : null;
    if (chips.length >= 6) {
      chips[0].textContent = Math.round(s.bond);
      chips[1].textContent = s.cares;
      chips[2].textContent = s.flowers;
      chips[4].textContent = room();
      chips[5].textContent = mmss(ks ? ks.played : 0);
    }
  }

  function open() {
    css();
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.className = 'pd-pv';
      card = document.createElement('div');
      card.className = 'pd-pc';
      scrim.appendChild(card);
      document.body.appendChild(scrim);
      scrim.addEventListener('pointerdown', function (e) { if (e.target === scrim) { close(); } });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open_) { close(); } });
    }
    offAll();
    scrim.classList.add('on');
    open_ = true;
    if (unlocked) { render(); } else { gate(); }
    if (core && !frameId) { frameId = core.onFrame(refresh); }
    if (core) { core.emit('parent:open', {}); }
  }

  function close() {
    open_ = false;
    offAll();
    if (scrim) { scrim.classList.remove('on'); }
    if (core && frameId) { core.offFrame(frameId); frameId = 0; }
    if (save) { save.write(); }
    if (core) { core.emit('parent:close', {}); }
  }

  loadBreak();
  if (core) {
    core.ready(function () { if (clock) { clock.after('parent:btn', mountBtn, 80); } else { mountBtn(); } });
    core.on('room:ready', function () { if (clock) { clock.after('parent:btn', mountBtn, 80); } });
    core.on('room:enter', function () { if (clock) { clock.after('parent:btn', mountBtn, 80); } });
    core.on('destroyed', function () { close(); if (btn && btn.parentNode) { btn.parentNode.removeChild(btn); } btn = null; });
  }

  PD.parent = {
    open: open, close: close,
    breakMinutes: function () { return breakMin; },
    setBreak: function (m) { breakMin = clamp(m | 0, 0, 120); storeBreak(); if (core) { core.emit('parent:break', { minutes: breakMin }); } },
    stats: function () { return { open: open_, unlocked: unlocked, tries: tries, breakMin: breakMin }; }
  };
})();