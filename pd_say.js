/* ============================================================
   Пушистый Друг · pd_say.js
   Распорядитель речи. Все модули пишут в свои облачка как раньше,
   но перехватывает запись текста и решает: показать или промолчать.
   Приоритеты: нужда > событие > фон. Паузы между репликами,
   ограничение длины по границе слова, повтор не показывается.
   Фразы про нужды глушатся, потому что их показывают значки.
   Ничего не переписывается в модулях.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;

  var last = 0, lastText = '', lastTextAt = -99, scanT = 0;
  var COOL = { 3: 3.5, 2: 6, 1: 14 };
  var MAX = 34;

  function now() { return core ? core.now() : 0; }
  function prio(t) {
    if (/лоток|туалет|приспич|голод|кушать|есть хочу|спать|устал|гряз|мыть|ванн/i.test(t)) { return 3; }
    if (/прыг|поймал|письмо|наклей|цвет|радуг|дожд|снег|ветер|чист|готов|спасиб/i.test(t)) { return 2; }
    return 1;
  }
  function short(t) {
    t = t.replace(/\s+/g, ' ').trim();
    if (t.length <= MAX) { return t; }
    var cut = t.slice(0, MAX);
    var sp = cut.lastIndexOf(' ');
    if (sp > 12) { cut = cut.slice(0, sp); }
    return cut.replace(/[,;:.\-–]+$/, '') + '…';
  }
  function needIconsActive() { return !!(PD.needs && PD.needs.stats().count > 0); }

  function gate(node, val, desc) {
    var t = short(val);
    var p = prio(t);
    var n = now();
    var cool = COOL[p] * (p === 1 && needIconsActive() ? 1.6 : 1);
    var dup = (t === lastText && n - lastTextAt < 20);
    var ok = !dup && (n - last >= cool);
    desc.set.call(node, t);
    if (ok) {
      node.style.visibility = '';
      last = n; lastText = t; lastTextAt = n;
    } else {
      node.style.visibility = 'hidden';
    }
  }

  function hook(node) {
    if (node.__pdSay) { return; }
    var desc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent') ||
               Object.getOwnPropertyDescriptor(Element.prototype, 'textContent');
    if (!desc || !desc.set) { return; }
    node.__pdSay = true;
    Object.defineProperty(node, 'textContent', {
      configurable: true,
      get: function () { return desc.get.call(node); },
      set: function (v) { gate(node, String(v == null ? '' : v), desc); }
    });
  }
  function scan() {
    var list = document.querySelectorAll('.pd-bub');
    for (var i = 0; i < list.length; i++) { hook(list[i]); }
  }
  function step(dt) {
    scanT += dt;
    if (scanT > 1) { scanT = 0; scan(); }
  }

  if (core) {
    core.onFrame(step);
    core.on('room:enter', scan);
    core.on('room:ready', scan);
    core.ready(scan);
  } else { scan(); }

  PD.say = {
    stats: function () { return { last: lastText, ago: +(now() - last).toFixed(1) }; }
  };
})();