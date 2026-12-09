/* ============================================================
   Пушистый Друг · pd_mini_pairs.js
   Найди пару. То же зависание исправлено: колбэк возврата
   сохранялся в stop() и терялся до вызова, комната оставалась
   с оверлеем и без выхода. Теперь колбэк держится до остановки
   и стреляет один раз. Подсказка-показ на старте, мягкий возврат
   без «неправильно», шесть пар и салют.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, fx = PD.particles;

  var PAIRS = 6;
  var stage = null, done = null, live = false, fired = false, wrap = null, gridEl = null,
      hintEl = null, exitEl = null, dots = [], cards = [];
  var open = [], found = 0, tries = 0, lock = false, finishing = 0, binds = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var KIND = [
    { id: 'bear', c: '#F2A65A', svg: '<circle cx="18" cy="13" r="6"/><circle cx="42" cy="13" r="6"/><circle cx="30" cy="30" r="19"/><ellipse cx="30" cy="36" rx="9" ry="7" fill="#FFE4BF"/><circle cx="24" cy="26" r="2.6" fill="#5A4632"/><circle cx="36" cy="26" r="2.6" fill="#5A4632"/><ellipse cx="30" cy="33" rx="3" ry="2.2" fill="#5A4632"/>' },
    { id: 'car', c: '#E8768C', svg: '<path d="M8,36 L12,24 L44,24 L52,36 L52,42 L8,42 Z"/><rect x="17" y="16" width="22" height="10" rx="3"/><circle cx="18" cy="43" r="6" fill="#5A4632"/><circle cx="44" cy="43" r="6" fill="#5A4632"/><circle cx="18" cy="43" r="2.4" fill="#FFF6E9"/><circle cx="44" cy="43" r="2.4" fill="#FFF6E9"/>' },
    { id: 'balloon', c: '#FF4FA3', svg: '<ellipse cx="30" cy="24" rx="15" ry="18"/><path d="M30,42 L27,47 L33,47 Z"/><path d="M30,47 C34,52 26,54 30,58" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="24" cy="18" rx="4" ry="6" fill="#FFF6E9" opacity=".65"/>' },
    { id: 'fish', c: '#35C6E8', svg: '<path d="M12,30 C20,16 40,16 46,30 C40,44 20,44 12,30 Z"/><path d="M46,30 L56,20 L56,40 Z"/><circle cx="22" cy="27" r="3" fill="#5A4632"/><circle cx="23" cy="26" r="1.1" fill="#FFF6E9"/><path d="M30,22 C34,28 34,32 30,38" fill="none" stroke="#5A4632" stroke-width="2" opacity=".5"/>' },
    { id: 'yarn', c: '#8FC98A', svg: '<circle cx="30" cy="30" r="18"/><path d="M16,24 C26,30 34,34 44,26" fill="none" stroke="#5A4632" stroke-width="2.4"/><path d="M14,34 C24,40 34,42 46,34" fill="none" stroke="#5A4632" stroke-width="2.4"/><path d="M22,14 C26,24 28,36 24,46" fill="none" stroke="#5A4632" stroke-width="2.4"/><path d="M44,38 C52,42 54,48 50,54" fill="none" stroke="#5A4632" stroke-width="2.4" stroke-linecap="round"/>' },
    { id: 'star', c: '#FFC61A', svg: '<path d="M30,8 L37,24 L54,26 L41,38 L45,55 L30,46 L15,55 L19,38 L6,26 L23,24 Z"/><circle cx="25" cy="28" r="2" fill="#5A4632"/><circle cx="35" cy="28" r="2" fill="#5A4632"/><path d="M25,35 C28,39 32,39 35,35" fill="none" stroke="#5A4632" stroke-width="2.2" stroke-linecap="round"/>' }
  ];
  var GOOD = ['Пара! Молодец!', 'Нашлась! Умница!', 'Вот они, вместе!', 'Точно! Ещё пару?'];
  var SOFT = ['Ищем дальше…', 'Запомнили — ищем пару!', 'М-м, где же вторая?', 'Ничего, попробуем ещё'];

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function on(t, e, f, o) { t.addEventListener(e, f, o || false); binds.push([t, e, f, o || false]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) {
      try { binds[i][0].removeEventListener(binds[i][1], binds[i][2], binds[i][3]); } catch (err) {}
    }
    binds.length = 0;
  }
  function hint(t) { if (hintEl) { hintEl.textContent = t; } }

  function css() {
    if (document.getElementById('pd-pr-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-pr-css';
    s.textContent = [
      '.pd-pg{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 0%,rgba(255,248,236,.96),rgba(251,235,214,.95));',
      'backdrop-filter:blur(3px);display:flex;flex-direction:column;align-items:center;padding:8px 10px 10px;touch-action:manipulation;user-select:none}',
      '.pd-phead{display:flex;gap:6px;padding:6px 12px;border-radius:99px;background:rgba(255,255,255,.92);border:2px solid #E7D2B6;flex:none}',
      '.pd-phead span{width:11px;height:11px;border-radius:50%;background:#F3E3CE;display:block;transition:.3s}',
      '.pd-phead span.on{background:linear-gradient(180deg,#FFD98E,#F2A65A);transform:scale(1.2);box-shadow:0 0 8px rgba(242,166,90,.6)}',
      '.pd-phint{margin-top:6px;flex:none;font:900 12px/1.4 "Trebuchet MS",Segoe UI,sans-serif;color:#5A4632;',
      'background:rgba(255,255,255,.86);padding:5px 12px;border-radius:99px;border:2px solid #CDE8D5;white-space:nowrap}',
      '.pd-pgrid{flex:1;width:100%;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;align-content:center;',
      'justify-items:center;margin:8px 0;max-width:400px}',
      '.pd-card{position:relative;width:100%;aspect-ratio:1/1;min-width:60px;min-height:60px;border:none;background:none;padding:0;',
      'cursor:pointer;perspective:600px}',
      '.pd-card:focus-visible{outline:3px dashed #D97E3B;outline-offset:3px;border-radius:14px}',
      '.pd-in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .42s cubic-bezier(.3,1.2,.4,1)}',
      '.pd-card.up .pd-in{transform:rotateY(180deg)}',
      '.pd-f,.pd-b{position:absolute;inset:0;backface-visibility:hidden;border-radius:14px;border:3px solid #5A4632;',
      'display:grid;place-items:center;box-shadow:0 4px 0 rgba(90,70,50,.16)}',
      '.pd-b{background-image:radial-gradient(circle at 50% 46%,rgba(255,246,233,.85) 5px,transparent 6px),',
      'radial-gradient(circle at 38% 34%,rgba(255,246,233,.85) 3px,transparent 4px),',
      'radial-gradient(circle at 62% 34%,rgba(255,246,233,.85) 3px,transparent 4px),',
      'radial-gradient(circle at 30% 44%,rgba(255,246,233,.85) 3px,transparent 4px),',
      'radial-gradient(circle at 70% 44%,rgba(255,246,233,.85) 3px,transparent 4px),',
      'linear-gradient(150deg,#FFC98A,#F2A65A 55%,#D97E3B)}',
      '.pd-f{transform:rotateY(180deg);background:linear-gradient(180deg,#FFFBF3,#FFF1DC)}',
      '.pd-f svg{width:76%;height:76%;display:block}',
      '.pd-card.hit .pd-f{border-color:#5FA855;box-shadow:0 0 0 4px rgba(95,168,85,.28),0 4px 0 rgba(90,70,50,.16)}',
      '.pd-card.hit{animation:pdpop .5s ease}',
      '@keyframes pdpop{0%,100%{transform:scale(1)}40%{transform:scale(1.07)}}',
      '.pd-card.hit:after{content:"⭐";position:absolute;top:-6px;right:-4px;font-size:15px;z-index:2}',
      '.pd-card.soft .pd-in{animation:pdwig .4s ease}',
      '@keyframes pdwig{0%,100%{transform:rotateY(180deg)}30%{transform:rotateY(180deg) rotate(-3deg)}70%{transform:rotateY(180deg) rotate(3deg)}}',
      '.pd-pexit{flex:none;min-height:38px;padding:8px 16px;border-radius:99px;border:2px solid #E7D2B6;',
      'background:rgba(255,255,255,.94);color:#8A7256;font:900 11.5px "Trebuchet MS",Segoe UI,sans-serif;cursor:pointer}',
      '.pd-pexit:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-pflash{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .4s;',
      'background:radial-gradient(circle at 50% 50%,rgba(255,214,142,.5),rgba(255,255,255,0) 62%)}',
      '.pd-pflash.on{opacity:1}',
      '@media(prefers-reduced-motion:reduce){.pd-in{transition:none}.pd-card.hit,.pd-card.soft .pd-in{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function build() {
    css();
    wrap = document.createElement('div');
    wrap.className = 'pd-pg';
    wrap.innerHTML = '<div class="pd-pflash" id="pdPFlash"></div>' +
      '<div class="pd-phead" id="pdPHead"></div>' +
      '<div class="pd-phint" id="pdPHint2">Смотри, запомни…</div>' +
      '<div class="pd-pgrid" id="pdPGrid"></div>' +
      '<button class="pd-pexit" id="pdPExit" type="button">Хватит, к Рыжику</button>';
    stage.appendChild(wrap);
    hintEl = wrap.querySelector('#pdPHint2');
    exitEl = wrap.querySelector('#pdPExit');
    gridEl = wrap.querySelector('#pdPGrid');
    var head = wrap.querySelector('#pdPHead');
    dots = [];
    for (var i = 0; i < PAIRS; i++) {
      var d = document.createElement('span');
      head.appendChild(d); dots.push(d);
    }
    var deck = shuffle(KIND.concat(KIND).slice(0));
    cards = [];
    deck.forEach(function (k, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pd-card up';
      b.setAttribute('aria-label', 'Карточка ' + (idx + 1));
      b.innerHTML = '<div class="pd-in"><div class="pd-b"></div><div class="pd-f">' +
        '<svg viewBox="0 0 60 60" fill="' + k.c + '" stroke="#5A4632" stroke-width="2.6" stroke-linejoin="round">' +
        k.svg + '</svg></div></div>';
      gridEl.appendChild(b);
      var card = { el: b, kind: k.id, up: true, hit: false, idx: idx };
      cards.push(card);
      on(b, 'click', function () { flip(card); });
    });
  }

  function flip(c) {
    if (!live || lock || finishing > 0 || c.hit || c.up) { return; }
    c.up = true;
    c.el.classList.add('up');
    open.push(c);
    if (open.length < 2) { hint('Найди такую же!'); return; }
    tries++;
    lock = true;
    var a = open[0], b = open[1];
    if (a.kind === b.kind) {
      a.hit = b.hit = true;
      a.el.classList.add('hit'); b.el.classList.add('hit');
      found++;
      if (dots[found - 1]) { dots[found - 1].classList.add('on'); }
      hint(pick(GOOD));
      if (fx) {
        var h = stage.getBoundingClientRect(), r = b.el.getBoundingClientRect();
        fx.burst('star', r.left - h.left + r.width / 2, r.top - h.top + r.height / 2, 3);
      }
      open = [];
      if (clock) { clock.after('pair:unlock', function () { lock = false; }, 380); }
      if (found >= PAIRS) { finish(true); }
    } else {
      a.el.classList.add('soft'); b.el.classList.add('soft');
      hint(pick(SOFT));
      if (clock) {
        clock.after('pair:close', function () {
          a.up = b.up = false;
          a.el.classList.remove('up', 'soft');
          b.el.classList.remove('up', 'soft');
          open = []; lock = false;
        }, 1050);
      }
    }
  }

  function finish(full) {
    if (finishing > 0 || fired) { return; }
    finishing = full ? 1.4 : 0.45;
    if (full) {
      hint('Все пары найдены! Молодец!');
      var f = wrap.querySelector('#pdPFlash');
      if (f) { f.classList.add('on'); }
      if (fx) {
        var h = stage.getBoundingClientRect();
        fx.burst('star', h.width * 0.5, h.height * 0.42, 9);
        fx.burst('heart', h.width * 0.5, h.height * 0.55, 5);
      }
    } else { hint('Хорошо поиграли!'); }
    if (clock) {
      clock.after('pair:done', function () {
        var score = found + (full && tries <= PAIRS + 2 ? 2 : 0);
        var cb = done;
        stop();
        fired = true;
        if (cb) { cb(score); }
      }, finishing * 1000);
    }
  }

  function start(hostEl, cb) {
    if (live) { stop(); }
    stage = hostEl; done = cb; fired = false;
    found = 0; tries = 0; open = []; lock = true; finishing = 0;
    build();
    live = true;
    on(exitEl, 'click', function (e) { e.stopPropagation(); finish(false); });
    on(wrap, 'keydown', function (e) {
      if (e.key === 'Escape') { finish(false); }
      var cur = null;
      for (var i = 0; i < cards.length; i++) { if (cards[i].el === document.activeElement) { cur = i; } }
      if (cur === null) { return; }
      var nx = -1;
      if (e.key === 'ArrowRight') { nx = cur + 1; }
      if (e.key === 'ArrowLeft') { nx = cur - 1; }
      if (e.key === 'ArrowDown') { nx = cur + 4; }
      if (e.key === 'ArrowUp') { nx = cur - 4; }
      if (nx >= 0 && nx < cards.length) { e.preventDefault(); cards[nx].el.focus(); }
    });
    if (clock) {
      clock.after('pair:peek', function () {
        cards.forEach(function (c) { c.up = false; c.el.classList.remove('up'); });
        lock = false;
        hint('Открывай по две — ищи пару!');
        if (cards[0]) { cards[0].el.focus({ preventScroll: true }); }
      }, reduced ? 900 : 2000);
    }
  }

  function stop() {
    live = false;
    if (clock) { ['pair:unlock', 'pair:close', 'pair:peek'].forEach(clock.cancel); }
    offAll();
    cards = []; dots = []; open = [];
    if (wrap && wrap.parentNode) { wrap.parentNode.removeChild(wrap); }
    wrap = gridEl = hintEl = exitEl = null;
    stage = null;
  }

  function register() {
    if (PD.roomPlay && PD.roomPlay.register) {
      PD.roomPlay.register({ id: 'pairs', title: 'Пары', icon: '🃏', start: start, stop: stop });
      return true;
    }
    return false;
  }
  if (!register() && core) { core.ready(function () { register(); }); }
  if (core) { core.on('room:enter', function () { register(); }); core.on('destroyed', stop); }

  PD.miniPairs = {
    start: start, stop: stop,
    stats: function () { return { found: found, tries: tries, running: live, cards: cards.length }; }
  };
})();