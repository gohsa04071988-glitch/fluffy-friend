 /* ============================================================
   Пушистый Друг · pd_boot.js
   Сторож загрузки. Пустой экран — поднимает кухню или сюжет
   без двойного attach. Раскладку НЕ пишет сам: делегирует
   pd_extras.layout (единственный писатель), чтобы два модуля
   не переписывали стили друг друга и двери не тряслись.
   Аудит раскладки тоже делегируется. Стоит последним.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var tries = 0;

  function visible() {
    var s = document.querySelectorAll('.screen.on');
    for (var i = 0; i < s.length; i++) { if (getComputedStyle(s[i]).display !== 'none') { return true; } }
    return false;
  }
  function show(id) {
    var all = document.querySelectorAll('.screen');
    for (var i = 0; i < all.length; i++) { all[i].classList.remove('on'); }
    var el = document.getElementById(id);
    if (el) { el.classList.add('on'); }
    var b = document.getElementById('boot');
    if (b && b.parentNode) { b.parentNode.removeChild(b); }
  }
  function wake() { if (PD.core && PD.core.start) { PD.core.start(); } }
  function layout() { if (PD.extras && PD.extras.layout) { PD.extras.layout(); } }
  function fail(msg) {
    show('scHome');
    var home = document.getElementById('scHome');
    if (home) {
      home.innerHTML = '<div style="padding:28px;text-align:center;font:700 14px/1.6 Trebuchet MS,sans-serif;color:#5A4632">' +
        '<b style="display:block;font-size:18px;margin-bottom:8px">Домик не проснулся</b>Причина: ' +
        String(msg).replace(/</g, '&lt;') + '<br><br>Обнови страницу. Если повторится — пришли этот текст капитану.</div>';
    }
  }
  function audit() {
    if (PD.extras && PD.extras.audit) { return PD.extras.audit(); }
    return [];
  }
  function lift() {
    tries++;
    if (PD.mobile && PD.mobile.refresh) { PD.mobile.refresh(); }
    if (visible()) { wake(); layout(); return; }
    var scene = document.getElementById('scene');
    try {
      if (PD.roomKitchen && PD.roomKitchen.isBuilt && PD.roomKitchen.isBuilt()) {
        show('scHome'); wake();
        if (PD.core) { PD.core.emit('room:ready', { room: 'kitchen' }); }
      } else if (PD.roomKitchen && scene) {
        PD.roomKitchen.attach(scene); show('scHome'); wake();
      } else if (PD.ui && PD.ui.showStory) { PD.ui.showStory(); wake(); }
      else { fail('модули кухни и оболочки не ответили'); return; }
    } catch (e) {
      try { if (PD.ui && PD.ui.showStory) { PD.ui.showStory(); wake(); } else { fail(e && e.message || e); } }
      catch (e2) { fail(e2 && e2.message || e2); }
      return;
    }
    if (PD.mobile && PD.mobile.refresh) { PD.mobile.refresh(); }
    layout();
    if (!visible() && tries < 4) { window.setTimeout(lift, 400); }
    else if (!visible()) { fail('экраны остались скрыты после подъёма'); }
  }
  function start() { window.setTimeout(lift, 500); }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start, { once: true }); }
  else { start(); }
  if (PD.core) {
    PD.core.on('room:enter', layout);
    PD.core.on('room:ready', layout);
  }
  PD.boot = { lift: lift, layout: layout, audit: audit, stats: function () { return { tries: tries, visible: visible() }; } };
})();