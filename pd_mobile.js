/* ============================================================
   Пушистый Друг · pd_mobile.js
   Мобильный проход поверх готовых модулей, ничего не переписывая.
   iOS-префиксы размывки, учёт выреза и домашней полосы, запрет
   двойного тапа-зума и pull-to-refresh, подписи книги и коробки
   на тач-экране (там нет hover), крупные зоны на узких экранах,
   оверлеи по visualViewport при клавиатуре. Стоит сразу после ядра.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.mobile) { return; }

  var touch = false, raf = 0;

  function detect() {
    touch = (window.matchMedia && window.matchMedia('(hover: none)').matches) ||
            ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    document.documentElement.classList.toggle('pd-touch', touch);
    document.documentElement.classList.toggle('pd-hover', !touch);
  }

  function css() {
    if (document.getElementById('pd-mobile-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-mobile-css';
    s.textContent = [
      /* вырез и домашняя полоса */
      'body{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right));',
      'padding-bottom:max(22px,env(safe-area-inset-bottom));padding-top:max(12px,env(safe-area-inset-top));',
      'overscroll-behavior:none;-webkit-overflow-scrolling:touch}',
      'html{overscroll-behavior:none}',
      /* двойной тап не зумит интерфейс; сцена уже touch-action:none */
      'button,.pd-dr,.pd-slot,.pd-card,.pd-st,.pd-dchip,.pd-achip,.pd-seg button,.pd-tog{touch-action:manipulation}',
      /* долгое нажатие не вызывает меню выделения на рисунках */
      '.pd-room,.pd-bath,.pd-play,.pd-bed,.pd-gd,.pd-pet,.pd-bpet,.pd-ppet,.pd-gpet{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
      /* iOS-размывка оверлеев */
      '.pd-pv,.pd-bg,.pd-pg,#ovBreak,#ovLetter,#ovDiary,#ovAlbum{-webkit-backdrop-filter:blur(5px)}',
      /* высота с учётом панели браузера: --vh ставится из visualViewport */
      '.pd-room,.pd-bath,.pd-play,.pd-bed,.pd-gd{height:clamp(380px,calc(var(--vh,1vh) * 66),500px)}',
      /* на тач-экране подписи видны всегда: hover там не существует */
      '.pd-touch .pd-book s,.pd-touch .pd-tin s{opacity:1}',
      /* узкие экраны: зоны крупнее, зазоры уже */
      '@media (max-width:430px){',
      '.pd-dr{min-width:56px}.pd-doors{gap:4px}',
      '.pd-slot{width:66px;height:66px;font-size:22px}',
      '.pd-agrid{grid-template-columns:repeat(3,1fr)}',
      '.pd-pgrid{grid-template-columns:repeat(4,1fr);gap:6px}',
      '.pd-card{width:min(160px,42vw)}',
      '.pd-bk,.pd-lt,.pd-dc,.pd-ac,.pd-pc{border-radius:18px}',
      '}',
      /* очень узкие: карточки пар в три колонки не лезут — держим 4, но мельче шрифт */
      '@media (max-width:340px){.pd-card{width:44vw}.pd-st b{font-size:8.5px}}',
      /* оверлеи не уезжают под клавиатуру */
      '.pd-pv,#ovBreak,#ovLetter,#ovDiary,#ovAlbum{padding-top:max(16px,env(safe-area-inset-top));padding-bottom:max(16px,env(safe-area-inset-bottom))}',
      /* фокус-кольцо видно и на тач */
      ':focus-visible{outline:3px dashed #D97E3B;outline-offset:2px}'
    ].join('');
    document.head.appendChild(s);
  }

  function vh() {
    var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--vh', (h / 100) + 'px');
  }

  function loop() {
    vh();
    raf = 0;
  }
  function queue() {
    if (!raf) { raf = window.requestAnimationFrame(loop); }
  }

  /* клавиатура и поворот: держим оверлеи в видимой области */
  function bind() {
    vh();
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('orientationchange', queue, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', queue, { passive: true });
      window.visualViewport.addEventListener('scroll', queue, { passive: true });
    }
    /* случайный двойной тап вне сцены не должен зумить страницу */
    var last = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      var inScene = e.target && e.target.closest && e.target.closest('.pd-room,.pd-bath,.pd-play,.pd-bed,.pd-gd');
      if (!inScene && now - last < 320) { e.preventDefault(); }
      last = now;
    }, { passive: false });
    /* жест «назад» браузера не роняет игру: состояние уже в сейве */
    window.addEventListener('pagehide', function () { if (PD.save) { PD.save.write(); } }, { passive: true });
  }

  function boot() {
    detect();
    css();
    bind();
    if (window.matchMedia) {
      var mq = window.matchMedia('(hover: none)');
      var fn = function () { detect(); };
      if (mq.addEventListener) { mq.addEventListener('change', fn); }
      else if (mq.addListener) { mq.addListener(fn); }
    }
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot, { once: true }); }
  else { boot(); }

  PD.mobile = {
    isTouch: function () { return touch; },
    refresh: function () { detect(); vh(); },
    stats: function () { return { touch: touch, vh: document.documentElement.style.getPropertyValue('--vh') }; }
  };
})();