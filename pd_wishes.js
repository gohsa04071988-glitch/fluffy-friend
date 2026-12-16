 /* ============================================================
   Пушистый Друг · pd_wishes.js
   Видимая ребёнку цель и награда. Доска желаний — верхняя полоса
   left 32%, top 3%, штампы 30px с шагом 5 (правый край ~57%) —
   не наезжает на картину (58%), растение, кота и двери.
   Четыре желания: покормить, поиграть, помыть, лоток. Ожидание
   мягко пульсирует, выполнение — штамп-анимация, звон и звёзды.
   Все четыре за день — цветок роста, конфетти и реплика.
   Дневной сброс по дате. Руки-подсказки нет (мешала).
   Доска живёт в сцене и переставляется после смены комнаты.
   Звук только через PD.audio (общий mute сверху). reduced-motion
   уважается. Ничего чужого не пишет.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, fx = PD.particles, state = PD.state;
  var KEY = 'pdhw:wishes';
  var board = null, day = '', done = {}, rewarded = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var WISH = [
    { id: 'feed', title: 'Покормить', icon: '<svg viewBox="0 0 24 24"><path d="M4 11h16l-2.4 8H6.4Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="2"/><ellipse cx="12" cy="11" rx="8" ry="2.6" fill="#C98A5B" stroke="#5A4632" stroke-width="2"/></svg>' },
    { id: 'play', title: 'Поиграть', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#FFB88A" stroke="#5A4632" stroke-width="2"/><path d="M6 9q6 3 12 0M6 15q6-3 12 0" fill="none" stroke="#5A4632" stroke-width="1.6"/></svg>' },
    { id: 'wash', title: 'Помыть', icon: '<svg viewBox="0 0 24 24"><path d="M12 3c3.4 4.6 5.4 7.4 5.4 10a5.4 5.4 0 0 1-10.8 0C6.6 10.4 8.6 7.6 12 3Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="2"/></svg>' },
    { id: 'toilet', title: 'Лоток', icon: '<svg viewBox="0 0 24 24"><path d="M3 10h18l-2 8H5Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="2"/><ellipse cx="12" cy="10" rx="9" ry="2.6" fill="#E7D2B6" stroke="#5A4632" stroke-width="2"/></svg>' }
  ];

  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function load() {
    day = today();
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (d.day === day) { done = d.done || {}; rewarded = !!d.rewarded; } else { done = {}; rewarded = false; }
    } catch (e) { done = {}; rewarded = false; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ day: day, done: done, rewarded: rewarded })); } catch (e) {} }
  function css() {
    if (document.getElementById('pd-wishes-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-wishes-css';
    s.textContent = [
      '.pd-wishes{position:absolute;left:32%;top:3%;z-index:470;display:flex;flex-direction:row;gap:5px;pointer-events:none}',
      '.pd-wishes i{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:rgba(255,251,243,.94);',
      'border:2.5px solid #E7D2B6;box-shadow:0 2px 6px rgba(90,70,50,.18);transition:transform .2s,background .3s,border-color .3s}',
      '.pd-wishes i svg{width:18px;height:18px;display:block;opacity:.55}',
      '.pd-wishes i.wait{animation:pdw 2.2s ease-in-out infinite}',
      '.pd-wishes i.done{background:#CDE8D5;border-color:#5FA855;transform:scale(1.06)}',
      '.pd-wishes i.done svg{opacity:1}',
      '.pd-wishes i.stamp{animation:pdws .5s cubic-bezier(.3,1.6,.4,1)}',
      '@keyframes pdw{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}',
      '@keyframes pdws{0%{transform:scale(.4) rotate(-20deg)}60%{transform:scale(1.25) rotate(6deg)}100%{transform:scale(1.06)}}',
      '@media (prefers-reduced-motion:reduce){.pd-wishes i.wait,.pd-wishes i.stamp{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }
  function mount() {
    var sc = document.getElementById('scene');
    if (!sc) { return; }
    css();
    if (!board || board.parentNode !== sc) {
      if (board && board.parentNode) { board.parentNode.removeChild(board); }
      board = document.createElement('div');
      board.className = 'pd-wishes';
      board.setAttribute('aria-label', 'Желания на сегодня');
      board.innerHTML = WISH.map(function (w) {
        return '<i data-w="' + w.id + '" title="' + w.title + '" aria-label="' + w.title + '">' + w.icon + '</i>';
      }).join('');
      sc.appendChild(board);
    }
    paint();
  }
  function paint() {
    if (!board) { return; }
    var kids = board.children;
    for (var i = 0; i < kids.length; i++) {
      var id = kids[i].getAttribute('data-w');
      kids[i].classList.toggle('done', !!done[id]);
      kids[i].classList.toggle('wait', !done[id] && !reduced);
    }
  }
  function complete(id) {
    if (done[id]) { return; }
    done[id] = true;
    save();
    paint();
    var el = board && board.querySelector('[data-w="' + id + '"]');
    if (el && !reduced) {
      el.classList.add('stamp');
      if (clock) { clock.after('wish:stamp', function () { if (el) { el.classList.remove('stamp'); } }, 600); }
    }
    if (PD.audio) { PD.audio.play('chime'); }
    if (fx && el) { fx.burstAt(el, 'star', 4); }
    if (!rewarded && WISH.every(function (w) { return done[w.id]; })) {
      rewarded = true; save();
      if (state && state.add) { state.add('flowers', 1); }
      if (fx && board) { fx.burstAt(board, 'star', 10); }
      if (PD.audio) { PD.audio.play('chime'); }
      var b = document.getElementById('pdBub') || document.getElementById('pdGBub');
      if (b) { b.textContent = 'Все желания закрыты! Ты супер!'; b.classList.add('on'); }
    }
  }
  function step() {
    if (day !== today()) { day = today(); done = {}; rewarded = false; save(); paint(); }
  }
  load();
  if (core) {
    core.on('room:ready', mount);
    core.on('room:enter', mount);
    core.onFrame(step);
    core.on('bowl:meal', function () { complete('feed'); });
    core.on('ball:bat', function () { complete('play'); });
    core.on('play:full', function () { complete('play'); });
    core.on('care:clean', function (d) { if (d && d.dirty < 0.35) { complete('wash'); } });
    core.on('toilet:used', function () { complete('toilet'); });
    core.on('reset', function () { done = {}; rewarded = false; save(); paint(); });
    core.on('destroyed', function () { if (board && board.parentNode) { board.parentNode.removeChild(board); } board = null; });
  }
  PD.wishes = {
    stats: function () { return { day: day, done: Object.keys(done), rewarded: rewarded }; }
  };
})();