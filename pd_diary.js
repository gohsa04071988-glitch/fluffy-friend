/* ============================================================
   Пушистый Друг · pd_diary.js
   Дневник домика. Слушает шину и записывает только то, что
   правда случилось: заботу, письма Ули, цветы, погоду, сон,
   переходы, прыжки за бабочкой. Хранитbounded ленту, отдаёт её
   книгой с фильтрами и выгрузкой в текст. Книга стоит на полке
   кухни и подсвечивается, когда появилось новое.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state;

  var KEY = 'pdhw:diary', CAP = 140, PAGE = 18;
  var book = null, host = null, ov = null, binds = [], open_ = false;
  var entries = [], lastRead = 0, page = 0, filter = 'all', armed = false, saveT = 0;
  var lastAt = {}, lastFlowers = 0, quiet = false;

  var KIND = {
    care:    { icon: '💛', group: 'care',   label: 'Забота' },
    meal:    { icon: '🍲', group: 'care',   label: 'Кормление' },
    pet:     { icon: '🤍', group: 'care',   label: 'Поглаживание' },
    letter:  { icon: '✉️', group: 'mail',   label: 'Почта' },
    flower:  { icon: '🌸', group: 'nature', label: 'Цветы' },
    weather: { icon: '🌦️', group: 'nature', label: 'Погода' },
    day:     { icon: '🌅', group: 'nature', label: 'Время суток' },
    sleep:   { icon: '😴', group: 'rest',   label: 'Сон' },
    wake:    { icon: '☀️', group: 'rest',   label: 'Проснулся' },
    break:   { icon: '🫧', group: 'rest',   label: 'Отдых' },
    room:    { icon: '🚪', group: 'walk',   label: 'Прогулка' },
    play:    { icon: '🧶', group: 'walk',   label: 'Игра' },
    bfly:    { icon: '🦋', group: 'walk',   label: 'Бабочка' },
    stage:   { icon: '🏡', group: 'home',   label: 'Домик' },
    start:   { icon: '🐾', group: 'home',   label: 'Начало' }
  };
  var GAP = { care: 40, pet: 50, meal: 25, room: 18, weather: 70, day: 60, play: 45, bfly: 50, flower: 4, letter: 2, sleep: 5, wake: 5, break: 5, stage: 2, start: 2 };
  var ROOMS = { kitchen: 'кухню', bath: 'ванную', play: 'игровую', bedroom: 'спальню', garden: 'поляну' };
  var WX = { rain: 'Пошёл дождь — кап-кап по стеклу.', snow: 'Посыпался снег, всё стало белым.',
             wind: 'Поднялся ветер, листья побежали по траве.', cloudy: 'Облака закрыли солнышко.',
             clear: 'Небо очистилось, солнышко вернулось.' };
  var DAY = { morning: 'Наступило утро, светло и тихо.', evening: 'Солнышко село, пришёл вечер.', night: 'Стало темно — ночь у окна.' };

  function played() { return clock ? clock.played() : 0; }
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { return; }
      var d = JSON.parse(raw);
      if (d && Array.isArray(d.entries)) { entries = d.entries.slice(-CAP); }
      if (d && typeof d.lastRead === 'number') { lastRead = d.lastRead; }
      if (d && typeof d.lastFlowers === 'number') { lastFlowers = d.lastFlowers; }
    } catch (e) {}
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, entries: entries.slice(-CAP), lastRead: lastRead, lastFlowers: lastFlowers }));
    } catch (e) {}
  }
  function queueSave() { saveT = 1.2; }

  function add(kind, text) {
    var now = played();
    var gap = GAP[kind] == null ? 20 : GAP[kind];
    if (lastAt[kind] != null && now - lastAt[kind] < gap) { return false; }
    lastAt[kind] = now;
    entries.push({ t: Math.round(now), k: kind, x: text });
    if (entries.length > CAP) { entries = entries.slice(-CAP); }
    queueSave();
    paintBook();
    if (open_) { render(); }
    if (core) { core.emit('diary:entry', { kind: kind }); }
    return true;
  }

  function css() {
    if (document.getElementById('pd-diary-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-diary-css';
    s.textContent = [
     '.pd-book{position:absolute;left:27%;top:calc(27% - 40px);width:56px;height:40px;transform:translateX(-50%);',
      'display:flex;align-items:flex-end;justify-content:center;z-index:307;cursor:pointer;border:none;background:transparent;padding:0}',
      '.pd-book:before{content:"";position:absolute;left:50%;top:50%;width:82px;height:64px;transform:translate(-50%,-50%);',
      'border-radius:50%;background:radial-gradient(circle,rgba(255,217,142,.6),rgba(255,217,142,0) 68%);pointer-events:none;',
      'animation:pdbkg 2.6s ease-in-out infinite}',
      '@keyframes pdbkg{0%,100%{opacity:.45;transform:translate(-50%,-50%) scale(.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.07)}}',
      '.pd-book svg{display:block;overflow:visible;pointer-events:none;transition:transform .18s;filter:drop-shadow(0 3px 4px rgba(90,70,50,.32))}',
      '.pd-book:hover svg{transform:translateY(-4px) rotate(-3deg)}',
      '.pd-book:focus-visible{outline:3px dashed #D97E3B;outline-offset:2px;border-radius:12px}',
      '.pd-book s{position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;',
      'text-decoration:none;font:900 9px/1 "Trebuchet MS",sans-serif;color:#8A5A2B;background:rgba(255,246,233,.94);',
      'padding:4px 8px;border-radius:99px;border:2px solid #E7D2B6;opacity:0;transition:opacity .25s;pointer-events:none}',
      '.pd-book:hover s,.pd-book:focus-visible s,.pd-book.fresh s{opacity:1}',
      '.pd-book.fresh:before{animation-duration:1.1s}',
      '.pd-book em{position:absolute;top:2px;right:2px;min-width:19px;height:19px;border-radius:99px;',
      'background:linear-gradient(180deg,#E8836B,#C4553F);color:#fff;font:900 10px/19px "Trebuchet MS",sans-serif;',
      'font-style:normal;text-align:center;border:2px solid #FFF6E9;box-shadow:0 2px 5px rgba(90,70,50,.3)}',
      '.pd-book.fresh svg{animation:pdbkf 2.3s ease-in-out infinite}',
      '@keyframes pdbkf{0%,100%{filter:drop-shadow(0 0 0 rgba(255,217,142,0))}50%{filter:drop-shadow(0 0 9px rgba(255,217,142,.95))}}',
      '#ovDiary{position:fixed;inset:0;z-index:845;display:none;align-items:flex-start;justify-content:center;padding:16px;',
      'background:rgba(60,44,30,.5);backdrop-filter:blur(5px);overflow:auto}',
      '#ovDiary.on{display:flex}',
      '#ovDiary::-webkit-scrollbar{width:12px}',
      '#ovDiary::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '#ovDiary::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#F2A65A,#D97E3B)}',
      '.pd-dc{width:100%;max-width:520px;background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;',
      'border-radius:22px;padding:0 0 14px;box-shadow:0 24px 60px rgba(40,28,16,.4);color:#5A4632;overflow:hidden;',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;max-height:92vh;display:flex;flex-direction:column}',
      '.pd-dhead{display:flex;align-items:center;gap:10px;padding:14px 14px 12px;border-bottom:3px solid #E7D2B6;',
      'background:linear-gradient(180deg,#FFEFC9,#FFE2B0)}',
      '.pd-dhead h2{font-size:17px;margin:0;flex:1}',
      '.pd-dhead s{text-decoration:none;font:800 10.5px/1.3 inherit;color:#8A5A2B;display:block;margin-top:2px}',
      '.pd-dx{min-width:42px;min-height:42px;border:2px solid #D97E3B;border-radius:13px;background:#FFF6E9;color:#8A5A2B;',
      'font:900 15px inherit;cursor:pointer}',
      '.pd-dx:hover{border-color:#D9534F;color:#D9534F}',
      '.pd-dchips{display:flex;gap:6px;flex-wrap:wrap;padding:11px 14px 0}',
      '.pd-dchip{min-height:36px;padding:7px 12px;border:2px solid #E7D2B6;border-radius:99px;background:#fff;',
      'color:#8A7256;font:900 11px inherit;cursor:pointer}',
      '.pd-dchip.on{background:linear-gradient(180deg,#F7A855,#F2A65A);color:#fff;border-color:#D97E3B}',
      '.pd-dlist{flex:1;overflow:auto;padding:11px 14px 4px;min-height:120px}',
      '.pd-dlist::-webkit-scrollbar{width:12px}',
      '.pd-dlist::-webkit-scrollbar-track{background:#F3E3CE;border-radius:99px}',
      '.pd-dlist::-webkit-scrollbar-thumb{border-radius:99px;border:3px solid #F3E3CE;background:linear-gradient(180deg,#F2A65A,#D97E3B)}',
      '.pd-dlist::-webkit-scrollbar-thumb:hover{background:linear-gradient(180deg,#FF4FA3,#D97E3B)}',
      '.pd-de{display:flex;gap:10px;align-items:flex-start;padding:9px 11px;margin-bottom:7px;border-radius:14px;',
      'background:rgba(255,255,255,.72);border:2px solid #F3E3CE}',
      '.pd-de i{font-size:17px;line-height:1.2;flex:none;font-style:normal}',
      '.pd-de b{display:block;font:900 10px/1.3 inherit;color:#D97E3B;letter-spacing:.03em;text-transform:uppercase}',
      '.pd-de p{margin:2px 0 0;font:700 12.5px/1.45 inherit;color:#5A4632}',
      '.pd-de u{text-decoration:none;font:800 10px/1 inherit;color:#A08A6E;flex:none;padding-top:3px}',
      '.pd-dempty{padding:26px 12px;text-align:center;font:700 12.5px/1.6 inherit;color:#A08A6E}',
      '.pd-dfoot{display:flex;gap:7px;flex-wrap:wrap;padding:10px 14px 0;border-top:2px dashed #E7D2B6;margin-top:6px}',
      '.pd-db{flex:1;min-width:104px;min-height:42px;border:none;border-radius:13px;cursor:pointer;color:#fff;',
      'font:900 11.5px inherit;background:linear-gradient(180deg,#F7A855,#F2A65A);box-shadow:0 3px 0 #D97E3B}',
      '.pd-db:active{transform:translateY(2px);box-shadow:0 1px 0 #D97E3B}',
      '.pd-db.g{background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 3px 0 #3E7A3A}',
      '.pd-db.d{background:linear-gradient(180deg,#E8836B,#D9534F);box-shadow:0 3px 0 #A33B37}',
      '.pd-dnote{padding:8px 14px 0;font:700 10.5px/1.5 inherit;color:#A08A6E}',
      '@media(prefers-reduced-motion:reduce){.pd-book.fresh svg{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function bookSvg() {
    return '<svg viewBox="0 0 44 34" width="40" height="31">' +
      '<path d="M4,6 L22,3 L40,6 L40,30 L22,27 L4,30 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M22,3 L22,27" stroke="#5A4632" stroke-width="2.4"/>' +
      '<path d="M8,11 L18,9.5 M8,16 L18,14.5 M26,9.5 L36,11 M26,14.5 L36,16" stroke="#8FB79E" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M4,6 L22,3 L40,6" fill="none" stroke="#FFF6E9" stroke-width="1.6" opacity=".8"/>' +
      '<circle cx="22" cy="30" r="2.4" fill="#FFB88A" stroke="#5A4632" stroke-width="2"/></svg>';
  }

  function unread() { return Math.max(0, entries.length - lastRead); }

  function paintBook() {
    if (!book) { return; }
    var u = unread();
    var em = book.querySelector('em');
    if (u > 0) {
      if (!em) { em = document.createElement('em'); book.appendChild(em); }
      em.textContent = u > 99 ? '99' : String(u);
      book.classList.add('fresh');
    } else {
      if (em && em.parentNode) { em.parentNode.removeChild(em); }
      book.classList.remove('fresh');
    }
  }

  function mountBook() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    if (!(PD.roomKitchen && PD.roomKitchen.isBuilt())) {
      if (book && book.parentNode) { book.parentNode.removeChild(book); }
      book = null; host = null; return;
    }
    if (host !== el) { if (book && book.parentNode) { book.parentNode.removeChild(book); } book = null; host = el; }
    if (book && book.parentNode === el) { paintBook(); return; }
    css();
    book = document.createElement('button');
    book.type = 'button';
    book.className = 'pd-book';
    book.setAttribute('aria-label', 'Открыть дневник домика');
    book.innerHTML = bookSvg() + '<s>Дневник</s>';
    book.addEventListener('pointerdown', function (e) { e.stopPropagation(); open(); }, false);
    el.appendChild(book);
    paintBook();
  }

  function filtered() {
    if (filter === 'all') { return entries; }
    return entries.filter(function (e) { return KIND[e.k] && KIND[e.k].group === filter; });
  }

  function render() {
    if (!ov) { return; }
    var list = filtered().slice().reverse();
    var total = list.length;
    var slice = list.slice(page * PAGE, page * PAGE + PAGE);
    var s = state ? state.get() : { cares: 0, flowers: 0 };
    var chips = [['all', 'Всё'], ['care', 'Забота'], ['mail', 'Почта'], ['nature', 'Природа'], ['rest', 'Отдых'], ['walk', 'Прогулки'], ['home', 'Домик']];
    var html =
      '<div class="pd-dc" role="dialog" aria-modal="true" aria-label="Дневник домика">' +
      '<div class="pd-dhead"><div style="flex:1"><h2>Дневник домика</h2>' +
      '<s>Забот: ' + s.cares + ' · Цветов: ' + s.flowers + ' · Записей: ' + entries.length + '</s></div>' +
      '<button class="pd-dx" id="pdDx" type="button" aria-label="Закрыть">✕</button></div>' +
      '<div class="pd-dchips">' + chips.map(function (c) {
        return '<button class="pd-dchip' + (filter === c[0] ? ' on' : '') + '" data-f="' + c[0] + '" type="button">' + c[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="pd-dlist" id="pdDList">' +
      (slice.length ? slice.map(function (e) {
        var k = KIND[e.k] || { icon: '•', label: 'Событие' };
        return '<div class="pd-de"><i>' + k.icon + '</i><div style="flex:1"><b>' + k.label + '</b><p>' + e.x + '</p></div><u>' + mmss(e.t) + '</u></div>';
            }).join('') : '<div class="pd-dempty">Тут пока пусто. Погладь Рыжика, насыпь корм или полей поляну — и дневник начнёт заполняться сам.</div>') +
      '</div>' +
      '<div class="pd-dfoot">' +
      (total > (page + 1) * PAGE ? '<button class="pd-db" id="pdDMore" type="button">Показать ещё</button>' : '') +
      (page > 0 ? '<button class="pd-db" id="pdDPrev" type="button">Назад</button>' : '') +
      '<button class="pd-db g" id="pdDExp" type="button">Скачать текстом</button>' +
      '<button class="pd-db d" id="pdDClr" type="button">' + (armed ? 'Точно стереть?' : 'Очистить') + '</button>' +
      '</div>' +
      '<div class="pd-dnote">Время — от начала игры, а не по часам. Дневник хранится только на этом устройстве.</div>' +
      '</div>';
    ov.innerHTML = html;
    offAll();
    on(ov.querySelector('#pdDx'), 'click', close);
    on(ov.querySelector('.pd-dchips'), 'click', function (e) {
      var b = e.target.closest('button'); if (!b) { return; }
      filter = b.getAttribute('data-f'); page = 0; armed = false; render();
    });
    var more = ov.querySelector('#pdDMore');
    if (more) { on(more, 'click', function () { page++; render(); }); }
    var prev = ov.querySelector('#pdDPrev');
    if (prev) { on(prev, 'click', function () { page = Math.max(0, page - 1); render(); }); }
    on(ov.querySelector('#pdDExp'), 'click', exportTxt);
    on(ov.querySelector('#pdDClr'), 'click', function () {
      if (!armed) { armed = true; render(); return; }
      entries = []; lastRead = 0; armed = false; page = 0;
      save(); paintBook(); render();
    });
    on(ov, 'keydown', function (e) { if (e.key === 'Escape') { close(); } });
  }

  function exportTxt() {
    var lines = ['ДНЕВНИК ДОМИКА ЧУДЕС', ''];
    var s = state ? state.get() : null;
    if (s) { lines.push('Забот: ' + s.cares + '   Цветов: ' + s.flowers + '   Записей: ' + entries.length, ''); }
    entries.forEach(function (e) {
      var k = KIND[e.k] || { label: 'Событие' };
      lines.push('[' + mmss(e.t) + '] ' + k.label + ' — ' + e.x);
    });
    if (!entries.length) { lines.push('Пока пусто.'); }
    try {
      var blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'dnevnik-domika.txt';
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    } catch (e) {}
  }

  function open() {
    css();
    if (!ov) {
      ov = document.getElementById('ovDiary');
      if (!ov) { ov = document.createElement('div'); ov.id = 'ovDiary'; document.body.appendChild(ov); }
    }
    ov.classList.add('on');
    open_ = true; page = 0; armed = false;
    lastRead = entries.length;
    save(); paintBook();
    render();
    var b = ov.querySelector('#pdDx');
    if (b) { b.focus({ preventScroll: true }); }
    if (core) { core.emit('diary:open', {}); }
  }
  function close() {
    open_ = false; armed = false;
    offAll();
    if (ov) { ov.classList.remove('on'); ov.innerHTML = ''; }
  }

  function tick(dt) {
    if (saveT > 0) { saveT -= dt; if (saveT <= 0) { save(); } }
  }

  load();
  if (state) { lastFlowers = state.get().flowers; }

  if (core) {
    core.ready(function () { if (clock) { clock.after('diary:book', mountBook, 160); } });
    core.on('room:ready', function () { if (clock) { clock.after('diary:book', mountBook, 160); } });
    core.on('room:enter', function (d) {
      if (clock) { clock.after('diary:book', mountBook, 160); }
      var r = d && d.room;
      if (r && ROOMS[r]) { add('room', 'Рыжик пошёл в ' + ROOMS[r] + '.'); }
    });
    core.on('ui:done', function () { add('start', 'Рыжик вошёл в домик и остался жить.'); });
    core.on('care', function () { add('care', 'Ты позаботился о Рыжике — он это запомнил.'); });
    core.on('pet', function () { add('pet', 'Погладил Рыжика, тот замурчал.'); });
    core.on('bowl:meal', function () { add('meal', 'Рыжик поел из миски. Спасибо!'); });
    core.on('bowl:filled', function () { add('meal', 'Миска снова полная — насыпал корм.'); });
    core.on('guest:gift', function (d) {
      var g = d && d.gift;
      var txt = g === 'flower' ? 'Уля принесла семечко — будет новый цветок.' :
                g === 'sticker' ? 'Уля подарила блестяшку из росинки.' :
                g === 'bond' ? 'Уля написала про дружбу. Стало теплее.' :
                'Уля поделилась хорошим настроением.';
      add('letter', txt);
    });
    core.on('flowers', function (d) {
      var f = d && typeof d.flowers === 'number' ? d.flowers : (state ? state.get().flowers : 0);
      if (f > lastFlowers) { add('flower', 'Раскрылся новый цветок. Их теперь ' + f + '.'); }
      lastFlowers = f;
    });
    core.on('stage', function (d) {
      var st = d && d.stage;
      add('stage', st === 'fluger' ? 'Домик вырос до флюгера — самый большой!' :
                   st === 'veranda' ? 'У домика появилась веранда.' : 'Домик изменился.');
    });
    core.on('weather:change', function (d) {
      var w = d && d.weather;
      if (d && d.kind === 'rainbow') { add('weather', 'После дождя вышла радуга — целых семь цветов!'); return; }
      if (w && WX[w]) { add('weather', WX[w]); }
    });
    core.on('day:part', function (d) { var p = d && d.part; if (p && DAY[p]) { add('day', DAY[p]); } });
    core.on('sleep', function () { add('sleep', 'Рыжик свернулся и уснул. Тихо-тихо.'); });
    core.on('wake', function () { add('wake', 'Рыжик проснулся и потянулся.'); });
    core.on('break:done', function () { add('break', 'Отдохнули вместе с Рыжиком — подышали.'); });
    core.on('ball:offered', function () { add('play', 'Рыжик принёс клубок и положил перед тобой.'); });
    core.on('bfly:pounce', function () { add('bfly', 'Прыгнул за бабочкой. Она ушла вверх, но было весело.'); });
    core.on('reset', function () { entries = []; lastRead = 0; lastFlowers = 0; save(); paintBook(); if (open_) { render(); } });
    core.on('destroyed', function () {
      close(); save();
      if (book && book.parentNode) { book.parentNode.removeChild(book); }
      book = null; host = null;
      if (clock) { clock.cancel('diary:book'); }
    });
    core.onFrame(tick);
  }

  PD.diary = {
    open: open, close: close,
    note: function (kind, text) { return add(KIND[kind] ? kind : 'care', text); },
    setQuiet: function (v) { quiet = !!v; },
    stats: function () { return { entries: entries.length, unread: unread(), open: open_, filter: filter }; }
  };
})();