/* ============================================================
   Пушистый Друг · pd_mobile.js
   Экран под пользователя: сцена 540×460 масштабируется --k под
   viewport, поля тёплые, на телефоне первый тап просит полный
   экран и горизонталь. Текст интерфейса контр-масштабируется.
   Мигающая рамка вокруг кота убрана, кот +15% с ногами на полу.
   РАСКЛАДКУ НЕ ПИШЕТ: единственный писатель — pd_extras.layout;
   mobile только делегирует, чтобы два модуля не качали двери.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core;

  var DW = 540, DH = 460;
  var stage = null, chip = null, touch = false, k = 1, asked = false, raf = 0;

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
      'html,body{height:100%;overscroll-behavior:none}',
      'body{padding:max(6px,env(safe-area-inset-top)) max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left));-webkit-overflow-scrolling:touch}',
      'body:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.5;',
      'background:radial-gradient(circle at 12% 20%,rgba(255,184,138,.16) 0 6px,transparent 7px),',
      'radial-gradient(circle at 78% 64%,rgba(143,201,138,.14) 0 5px,transparent 6px),',
      'radial-gradient(circle at 40% 86%,rgba(191,217,242,.16) 0 6px,transparent 7px);',
      'background-size:180px 180px,220px 220px,260px 260px}',
      '.wrap{max-width:none;position:relative;z-index:1}',
      '#scHome.on{display:flex;align-items:center;justify-content:center;min-height:calc(100vh - 12px);min-height:calc(100dvh - 12px)}',
      '#pdStage{position:relative;flex:none}',
      '#scene{position:absolute!important;left:0;top:0;width:' + DW + 'px!important;height:' + DH + 'px!important;transform:scale(var(--k,1));transform-origin:0 0}',
      'button,.pd-dr,.pd-slot,.pd-card,.pd-st,.pd-dchip,.pd-achip,.pd-seg button,.pd-tog{touch-action:manipulation}',
      '.pd-room,.pd-bath,.pd-play,.pd-bed,.pd-gd{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}',
      '.pd-pv,.pd-bg,.pd-pg,#ovBreak,#ovLetter,#ovDiary,#ovAlbum{-webkit-backdrop-filter:blur(5px)}',
      '.pd-touch .pd-book s,.pd-touch .pd-tin s{opacity:1}',
      '#pdPet.pd-ask,#pdBPet.pd-ask,#pdPPet.pd-ask,#pdGPet.pd-ask,#pdBedPet.pd-ask,.pd-pet.pd-ask{animation:none!important;box-shadow:none!important}',
      '#pdPet svg,#pdBPet svg,#pdPPet svg,#pdGPet svg,#pdBedPet svg{transform:scale(1.15);transform-origin:50% 100%}',
      '#scene .pd-bub{font-size:calc(12.5px / var(--k,1));max-width:calc(300px / var(--k,1))}',
      '#scene [class*="hint"]{font-size:calc(11.5px / var(--k,1))}',
      '#scene [class*="exit"]{font-size:calc(11.5px / var(--k,1));min-height:calc(38px / var(--k,1))}',
      '#scene .pd-pbtn2{font-size:calc(11px / var(--k,1));min-height:calc(38px / var(--k,1))}',
      '#scene .pd-book s,#scene .pd-tin s{font-size:calc(9.5px / var(--k,1))}',
      '#scene .pd-dr s{font-size:calc(9px / var(--k,1))}',
      '#scene .pd-slot b{font-size:calc(9px / var(--k,1))}',
      '#scene .pd-fullbar{font-size:calc(11.5px / var(--k,1))}',
      '.pd-fs{position:fixed;right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));z-index:955;',
      'min-width:42px;min-height:42px;border-radius:14px;border:2px solid #E7D2B6;background:rgba(255,246,233,.92);color:#8A5A2B;font:900 16px/1 "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-fs:hover{border-color:#F2A65A;color:#5A4632}',
      '@media (max-width:430px){.pd-dr{min-width:56px}.pd-doors{gap:4px}.pd-slot{width:66px;height:66px}}',
      ':focus-visible{outline:3px dashed #D97E3B;outline-offset:2px}'
    ].join('');
    document.head.appendChild(s);
  }

  function fit() {
    var vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    var vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    var nk = Math.max(0.5, Math.min(2.6, Math.min(vw / DW, vh / DH)));
    if (Math.abs(nk - k) > 0.0005) {
      k = nk;
      document.documentElement.style.setProperty('--k', k.toFixed(4));
      document.documentElement.style.setProperty('--vh', (vh / 100) + 'px');
      if (stage) {
        stage.style.width = Math.round(DW * k) + 'px';
        stage.style.height = Math.round(DH * k) + 'px';
      }
    }
  }
  function queue() { if (!raf) { raf = window.requestAnimationFrame(function () { raf = 0; fit(); }); } }

  function wrapScene() {
    var sc = document.getElementById('scene');
    var home = document.getElementById('scHome');
    if (!sc || !home || stage) { return; }
    stage = document.createElement('div');
    stage.id = 'pdStage';
    home.insertBefore(stage, sc);
    stage.appendChild(sc);
    fit();
  }

  function layout() { if (PD.extras && PD.extras.layout) { PD.extras.layout(); } }

  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function setFull(on) {
    var el = document.documentElement;
    if (on) {
      var p = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
      if (p && p.then) {
        p.then(function () {
          if (touch && screen.orientation && screen.orientation.lock) { screen.orientation.lock('landscape').catch(function () {}); }
        }).catch(function () {});
      }
    } else {
      if (document.exitFullscreen) { document.exitFullscreen().catch(function () {}); }
      else if (document.webkitExitFullscreen) { document.webkitExitFullscreen(); }
      if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch (e) {} }
    }
  }
  function paintChip() { if (chip) { chip.textContent = isFull() ? '⤡' : '⛶'; chip.setAttribute('aria-label', isFull() ? 'Выйти из полного экрана' : 'На весь экран'); } }
  function mountChip() {
    if (chip) { return; }
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'pd-fs';
    chip.addEventListener('click', function () { setFull(!isFull()); });
    document.body.appendChild(chip);
    paintChip();
    document.addEventListener('fullscreenchange', paintChip);
    document.addEventListener('webkitfullscreenchange', paintChip);
    if (touch) {
      var once = function () {
        if (asked) { return; }
        asked = true;
        document.removeEventListener('pointerdown', once, true);
        if (!isFull()) { setFull(true); }
      };
      document.addEventListener('pointerdown', once, true);
    }
  }

  function boot() {
    detect(); css(); wrapScene(); mountChip(); fit(); layout();
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('orientationchange', queue, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', queue, { passive: true });
      window.visualViewport.addEventListener('scroll', queue, { passive: true });
    }
    var last = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      var inScene = e.target && e.target.closest && e.target.closest('#scene');
      if (!inScene && now - last < 320) { e.preventDefault(); }
      last = now;
    }, { passive: false });
    window.addEventListener('pagehide', function () { if (PD.save) { PD.save.write(); } }, { passive: true });
    if (window.matchMedia) {
      var mq = window.matchMedia('(hover: none)');
      var fn = function () { detect(); queue(); };
      if (mq.addEventListener) { mq.addEventListener('change', fn); } else if (mq.addListener) { mq.addListener(fn); }
    }
    if (core) {
      core.on('room:enter', function () { queue(); layout(); });
      core.on('room:ready', function () { queue(); layout(); });
      core.on('ui:done', queue);
    }
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot, { once: true }); }
  else { boot(); }

  PD.mobile = {
    isTouch: function () { return touch; },
    scale: function () { return k; },
    fullscreen: function (on) { setFull(on); },
    refresh: function () { detect(); wrapScene(); fit(); layout(); },
    stats: function () { return { touch: touch, k: +k.toFixed(3), full: isFull() }; }
  };
})(); 