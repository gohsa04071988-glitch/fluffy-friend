/* ============================================================
   Пушистый Друг · pd_needs.js
   Значки потребностей над головой кота: лоток, тучка грусти,
   миска, капля, zz. Грусть сразу после лотка по важности, чтобы
   её не вытесняли остальные. Максимум два, без цифр. Строка
   живёт в сцене и ставится по rect головы каждый кадр, поэтому
   не уезжает при ходьбе и прыжках. Масштаб через --k.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;
  var bar = null, key = '';

  var ICON = {
    tray: '<svg viewBox="0 0 24 24"><path d="M3 10h18l-2 8H5Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="2"/><ellipse cx="12" cy="10" rx="9" ry="2.6" fill="#E7D2B6" stroke="#5A4632" stroke-width="2"/><circle cx="9" cy="10" r="1" fill="#C9B79C"/><circle cx="14" cy="10.4" r="1" fill="#C9B79C"/></svg>',
    sad: '<svg viewBox="0 0 24 24"><path d="M6 15a4 4 0 0 1 .6-7.9 5 5 0 0 1 9.6-1.2A4.2 4.2 0 0 1 18 15Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="2"/><path d="M9 18.4v2M12.6 18.4v2.6M16 18.4v2" stroke="#35C6E8" stroke-width="2" stroke-linecap="round"/></svg>',
    bowl: '<svg viewBox="0 0 24 24"><path d="M4 11h16l-2.4 8H6.4Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="2"/><ellipse cx="12" cy="11" rx="8" ry="2.6" fill="#C98A5B" stroke="#5A4632" stroke-width="2"/></svg>',
    dirty: '<svg viewBox="0 0 24 24"><path d="M12 3c3.4 4.6 5.4 7.4 5.4 10a5.4 5.4 0 0 1-10.8 0C6.6 10.4 8.6 7.6 12 3Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="2"/><circle cx="17.6" cy="6.4" r="1.7" fill="#8A6A44"/><circle cx="6.6" cy="7.6" r="1.4" fill="#8A6A44"/></svg>',
    zz: '<svg viewBox="0 0 24 24"><path d="M5 9h6l-6 7h6" fill="none" stroke="#8E7BA8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 5h5l-5 6h5" fill="none" stroke="#8E7BA8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var TITLE = { tray: 'Нужен лоток', sad: 'Грустит', bowl: 'Хочет есть', dirty: 'Испачкался', zz: 'Хочет спать' };

  function css() {
    if (document.getElementById('pd-needs-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-needs-css';
    s.textContent = [
      '.pd-needbar{position:absolute;display:flex;gap:calc(6px / var(--k,1));z-index:430;pointer-events:none;transform:translateX(-50%)}',
      '.pd-needbar i{width:calc(28px / var(--k,1));height:calc(28px / var(--k,1));display:grid;place-items:center;',
      'background:rgba(255,251,243,.95);border:2px solid #E7D2B6;border-radius:50%;',
      'box-shadow:0 2px 6px rgba(90,70,50,.22);animation:pdnd 1.8s ease-in-out infinite}',
      '.pd-needbar i svg{width:70%;height:70%;display:block}',
      '.pd-needbar i:nth-child(2){animation-delay:.4s}',
      '@keyframes pdnd{0%,100%{transform:translateY(0)}50%{transform:translateY(calc(-3px / var(--k,1)))}}',
      '@media (prefers-reduced-motion:reduce){.pd-needbar i{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }
  function petWrap() {
    var ids = ['pdPet', 'pdBPet', 'pdPPet', 'pdGPet', 'pdBedPet'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) { return el; }
    }
    return null;
  }
  function want() {
    var out = [];
    var st = PD.state ? PD.state.get() : null;
    var c = PD.care ? PD.care.get() : { dirty: 0, toilet: 0 };
    var m = PD.care ? PD.care.mood() : 'ok';
    if (c.toilet > 0.6) { out.push('tray'); }
    if (m === 'sad') { out.push('sad'); }
    if (st && st.needs.hunger < 38) { out.push('bowl'); }
    if (c.dirty > 0.5) { out.push('dirty'); }
    if (st && st.needs.energy < 25) { out.push('zz'); }
    return out.slice(0, 2);
  }
  function ensure() {
    var sc = document.getElementById('scene');
    if (!sc) { bar = null; return; }
    if (bar && bar.parentNode === sc) { return; }
    if (bar && bar.parentNode) { bar.parentNode.removeChild(bar); }
    css();
    bar = document.createElement('div');
    bar.className = 'pd-needbar';
    sc.appendChild(bar);
    key = '';
  }
  function step() {
    ensure();
    if (!bar) { return; }
    var sc = document.getElementById('scene');
    var pet = petWrap();
    if (!sc || !pet) { bar.style.display = 'none'; return; }
    var list = want();
    var k = list.join(',');
    if (k !== key) {
      key = k;
      bar.innerHTML = list.map(function (id) {
        return '<i title="' + TITLE[id] + '" aria-label="' + TITLE[id] + '">' + ICON[id] + '</i>';
      }).join('');
    }
    if (!list.length) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    var sr = sc.getBoundingClientRect(), pr = pet.getBoundingClientRect();
    var kk = PD.mobile && PD.mobile.scale ? PD.mobile.scale() : 1;
    var lx = (pr.left - sr.left + pr.width / 2) / kk;
    var ly = (pr.top - sr.top) / kk - 40 / kk;
    lx = Math.max(30, Math.min(510, lx));
    ly = Math.max(6, ly);
    bar.style.left = lx.toFixed(1) + 'px';
    bar.style.top = ly.toFixed(1) + 'px';
  }
  if (core) {
    core.onFrame(step);
    core.on('room:enter', function () { bar = null; key = ''; });
    core.on('room:ready', function () { bar = null; key = ''; });
  }
  PD.needs = { stats: function () { return { count: key ? key.split(',').length : 0, icons: key }; } };
})();