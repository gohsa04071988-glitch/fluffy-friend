 /* ============================================================
   Пушистый Друг · pd_contract.js
   Инструмент капитана, не ребёнка и не ревьюера. По умолчанию
   НИЧЕГО не видно на игровой поверхности: кнопка «Скопировать
   контракт кота» появляется в родительской панели (вход-вопрос),
   а плавающий чип — только при ?debug=1 в адресе. Снимает карту
   узлов питомца (id, тег, transform, bbox, fill, родитель) в
   буфер одним тапом; по этой карте эмоции и физика пишутся
   точно по нашему коту, без угадываний.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var chip = null, panelBtn = null;
  var debug = /[?&]debug=1/.test(location.search);

  function petSvg() {
    var ids = ['pdCat', 'pdBCat', 'pdPCat', 'pdGCat', 'pdBedCat'];
    for (var i = 0; i < ids.length; i++) { var e = document.getElementById(ids[i]); if (e) { return e; } }
    var wrap = document.getElementById('pdPet') || document.getElementById('pdBPet') || document.getElementById('pdPPet') || document.getElementById('pdGPet');
    return wrap ? wrap.querySelector('svg') : null;
  }
  function dump() {
    var svg = petSvg();
    if (!svg) { return 'кот не найден в сцене'; }
    var L = ['CAT CONTRACT · viewBox=' + (svg.getAttribute('viewBox') || '?'), ''];
    var list = svg.querySelectorAll('*');
    var n = 0;
    for (var i = 0; i < list.length && n < 90; i++) {
      var e = list[i];
      var b = null;
      try { b = e.getBBox(); } catch (err) {}
      var parent = e.parentNode && e.parentNode.id ? e.parentNode.id : (e.parentNode ? e.parentNode.tagName : '-');
      L.push([
        e.tagName,
        'id=' + (e.id || '-'),
        'parent=' + parent,
        'transform=' + (e.getAttribute('transform') || '-'),
        'fill=' + (e.getAttribute('fill') || '-'),
        'bbox=' + (b ? [b.x, b.y, b.width, b.height].map(function (v) { return Math.round(v); }).join(',') : '-')
      ].join(' | '));
      n++;
    }
    L.push('', 'nodes=' + list.length);
    return L.join('\n');
  }
  function copy(btn) {
    var txt = dump();
    function done(ok) { btn.textContent = ok ? 'Контракт скопирован ✓' : 'Не вышло'; setTimeout(function () { btn.textContent = 'Скопировать контракт кота'; }, 2400); }
    function fb() {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { done(true); }, fb); } else { fb(); }
  }
  function mountChip() {
    if (chip || !debug) { return; }
    chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = 'Контракт кота';
    chip.setAttribute('aria-label', 'Скопировать карту узлов кота (отладка)');
    chip.style.cssText = 'position:fixed;top:max(8px,env(safe-area-inset-top));right:max(110px,calc(110px + env(safe-area-inset-right)));z-index:955;' +
      'min-height:30px;padding:5px 10px;border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,246,233,.92);color:#8A5A2B;' +
      'font:900 10px/1.4 "Trebuchet MS",sans-serif;cursor:pointer;letter-spacing:.04em';
    chip.addEventListener('click', function () { copy(chip); });
    document.body.appendChild(chip);
  }
  function mountPanelBtn() {
    var card = document.querySelector('.pd-pc');
    if (!card || card.querySelector('#pdContractSec')) { return; }
    var sec = document.createElement('div');
    sec.className = 'pd-sec';
    sec.id = 'pdContractSec';
    sec.innerHTML = '<h3>Инструмент капитана</h3>' +
      '<div class="pd-note">Карта узлов кота для сверки эмоций и физики. Ребёнку не показывается.</div>' +
      '<button type="button" id="pdContractCopy" style="margin-top:8px;min-height:40px;padding:8px 14px;border-radius:12px;border:2px solid #E7D2B6;' +
      'background:linear-gradient(180deg,#FFF6E9,#FFEFC9);color:#5A4632;font:900 11px Trebuchet MS,sans-serif;cursor:pointer">Скопировать контракт кота</button>';
    card.appendChild(sec);
    panelBtn = sec.querySelector('#pdContractCopy');
    panelBtn.addEventListener('click', function () { copy(panelBtn); });
  }
  function boot() {
    mountChip();
    if (PD.core) { PD.core.on('parent:open', function () { window.setTimeout(mountPanelBtn, 40); }); }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot, { once: true }); } else { boot(); }
  PD.contract = { dump: dump, stats: function () { return { visible: !!chip, debug: debug }; } };
})();