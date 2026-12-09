/* ============================================================
   Пушистый Друг · pd_room_kitchen.js
   Комната «Вид Б»: дальняя стенка, сходящийся пол, окно с
   поляной. Собирает сцену и подключает мир, риг, лицо, частицы,
   мозг и бабочку. Бабочка подключается сама: если её файл ещё
   не в списке скриптов, комната догрузит его из своей папки.
   Править index.html не нужно. Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, state = PD.state, save = PD.save, clock = PD.clock,
      rig = PD.rig, face = PD.face, world = PD.world, brain = PD.brain, fx = PD.particles;

  var host = null, n = {}, built = false, quiet = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  function css() {
    if (document.getElementById('pd-room-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-room-css';
    s.textContent = [
      '.pd-room{position:relative;width:100%;height:clamp(380px,63vh,480px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#FFFBF2,#FFF6E9 52%,#FBEBD6);',
      'box-shadow:0 16px 38px rgba(90,70,50,.18),inset 0 2px 0 #fff;touch-action:none;user-select:none;cursor:pointer}',
      '.pd-room.quiet{filter:saturate(.76)}',
      '.pd-room .pd-p{z-index:300}',
      '.pd-back{position:absolute;left:0;right:0;top:0;height:70.6%;background:linear-gradient(180deg,#FFFBF2,#FDF2E2)}',
      '.pd-sidewall{position:absolute;top:0;height:70.6%;width:9%;background:linear-gradient(90deg,rgba(214,190,158,.34),rgba(214,190,158,0))}',
      '.pd-sidewall.r{right:0;transform:scaleX(-1)}',
      '.pd-wains{position:absolute;left:0;right:0;top:56%;height:14.6%;background:repeating-linear-gradient(90deg,#F7E7D0 0 22px,#F1DCC0 22px 24px);opacity:.72}',
      '.pd-base{position:absolute;left:0;right:0;top:70.6%;height:4px;background:#E7D2B6;box-shadow:0 1px 0 #cbb694}',
      '.pd-floor{position:absolute;left:0;right:0;top:70.6%;bottom:0;background:linear-gradient(180deg,#EFDFC6,#E5D0B2)}',
      '.pd-floor svg{position:absolute;inset:0;width:100%;height:100%}',
      '.pd-win{position:absolute;top:6%;right:6%;width:32%;max-width:130px;aspect-ratio:1.1/1;',
      'background:linear-gradient(180deg,#CFE6F7,#BFD9F2);border:7px solid #fff;border-radius:16px;',
      'box-shadow:0 0 0 3px #5A4632,0 6px 14px rgba(90,70,50,.14);overflow:hidden;transition:background 1.2s;z-index:2}',
      '.pd-room.night .pd-win{background:linear-gradient(180deg,#4E5C8A,#7C86AE)}',
      '.pd-sun{position:absolute;top:9%;left:11%;width:26%;aspect-ratio:1;border-radius:50%;background:#FFD98E;',
      'box-shadow:0 0 18px rgba(255,217,142,.9);transition:1.2s}',
      '.pd-room.night .pd-sun{background:#FFF3D0;transform:translate(36%,10%) scale(.82)}',
      '.pd-cl{position:absolute;background:#fff;border-radius:20px;opacity:.92}',
      '.pd-cl.a{width:42%;height:13%;top:38%;left:-45%;animation:pdDr 31s linear infinite}',
      '.pd-cl.b{width:28%;height:10%;top:60%;left:-30%;animation:pdDr 43s linear infinite 9s}',
      '@keyframes pdDr{to{transform:translateX(380%)}}',
      '.pd-room.night .pd-cl{opacity:.3}',
      '.pd-meadow{position:absolute;left:0;right:0;bottom:0;height:26%;background:linear-gradient(180deg,#A8D08C,#8FC98A)}',
      '.pd-flw{position:absolute;bottom:4%;font-size:10px}',
      '.pd-beam{position:absolute;top:12%;right:5%;width:46%;height:74%;pointer-events:none;z-index:1;',
      'background:linear-gradient(200deg,rgba(255,226,164,.34),rgba(255,226,164,0) 62%);transform:skewX(-16deg);transition:opacity 1.2s}',
      '.pd-room.night .pd-beam{opacity:.2}',
      '.pd-mote{position:absolute;width:4px;height:4px;border-radius:50%;background:rgba(255,242,210,.95);pointer-events:none;animation:pdFl 11s ease-in-out infinite}',
      '@keyframes pdFl{0%,100%{transform:translate(0,0);opacity:.25}50%{transform:translate(-13px,-20px);opacity:.9}}',
      '.pd-shelf{position:absolute;top:27%;left:6%;width:24%;height:9px;background:#E7D2B6;border:3px solid #5A4632;border-radius:5px;z-index:2}',
      '.pd-pic{position:absolute;top:8%;left:7%;width:15%;aspect-ratio:1.25/1;background:#fff;border:4px solid #D97E3B;border-radius:7px;overflow:hidden;z-index:2}',
      '.pd-pic:before{content:"";position:absolute;left:12%;bottom:16%;width:34%;height:34%;border-radius:50%;background:#F2A65A}',
      '.pd-pic:after{content:"";position:absolute;right:10%;top:14%;width:22%;height:22%;border-radius:50%;background:#FFD98E}',
      '.pd-plant{position:absolute;top:52%;left:3%;width:36px;height:46px;z-index:2}',
      '.pd-pot{position:absolute;bottom:0;left:5px;width:26px;height:18px;background:#FFB88A;border:3px solid #5A4632;border-radius:4px 4px 9px 9px}',
      '.pd-lf{position:absolute;bottom:16px;left:15px;width:12px;height:23px;background:#8FC98A;border:2.5px solid #5A4632;',
      'border-radius:12px 12px 4px 4px;transform-origin:50% 100%;animation:pdSw 6.1s ease-in-out infinite alternate}',
      '.pd-lf.a{rotate:-33deg;left:5px;height:19px;animation-delay:.9s}',
      '.pd-lf.b{rotate:31deg;left:23px;height:18px;animation-delay:1.7s}',
      '@keyframes pdSw{from{rotate:-3.5deg}to{rotate:3.5deg}}',
      '.pd-rug{position:absolute;bottom:4%;left:50%;transform:translateX(-50%);width:52%;height:24px;background:#FFD3DC;',
      'border:2.5px solid #5A4632;border-radius:14px;opacity:.85;z-index:3}',
      '.pd-pet{position:absolute;width:clamp(132px,44%,196px);transform-origin:50% 100%;cursor:pointer;touch-action:none}',
      '.pd-pet svg{display:block;width:100%;overflow:visible}',
      '.pd-sh{position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);width:66%;height:12px;border-radius:50%;',
      'background:rgba(90,70,50,.2);filter:blur(3px);z-index:-1}',
      '.pd-bub{position:absolute;top:12px;left:50%;max-width:88%;transform:translate(-50%,10px) scale(.93);background:#fff;',
      'border:4px solid #5A4632;border-radius:22px;padding:12px 21px;font:900 clamp(16px,4.4vw,21px)/1.25 "Trebuchet MS",Segoe UI,sans-serif;',
      'color:#5A4632;text-align:center;box-shadow:0 8px 20px rgba(90,70,50,.18);opacity:0;',
      'transition:.26s cubic-bezier(.2,1.3,.4,1);z-index:400;pointer-events:none}',
      '.pd-bub.on{opacity:1;transform:translate(-50%,0) scale(1)}',
      '.pd-bub:after{content:"";position:absolute;bottom:-13px;left:50%;margin-left:-9px;width:16px;height:16px;background:#fff;',
      'border-right:4px solid #5A4632;border-bottom:4px solid #5A4632;rotate:45deg;border-radius:0 0 5px 0}',
      '.pd-zzz{position:absolute;font:900 21px "Trebuchet MS",sans-serif;color:#5A4632;opacity:0;transition:.4s;z-index:390;pointer-events:none}',
      '.pd-zzz.on{opacity:.8;animation:pdZz 2.6s ease-in-out infinite}',
      '@keyframes pdZz{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
      '.pd-badge{position:absolute;top:9px;left:9px;z-index:400;padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.92);',
      'border:2px solid #E7D2B6;font:900 10.5px/1.4 "Trebuchet MS",sans-serif;color:#8A7256}',
      '.pd-pbtn{position:absolute;bottom:9px;right:9px;z-index:420;min-height:38px;padding:7px 12px;border-radius:12px;',
      'border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-pbtn:hover{border-color:#F2A65A;color:#5A4632}',
      '@media(prefers-reduced-motion:reduce){.pd-cl,.pd-mote,.pd-lf,.pd-zzz{animation:none!important}}'
    ].join('');
    document.head.appendChild(s);
  }

  function floorSvg() {
    var lines = '', i;
    for (i = 0; i <= 12; i++) {
      var xf = i / 12 * 100, xb = 26 + i / 12 * 48;
      lines += '<line x1="' + xf.toFixed(2) + '" y1="100" x2="' + xb.toFixed(2) + '" y2="0" stroke="rgba(138,114,86,.16)" stroke-width=".5"/>';
    }
    for (i = 1; i <= 5; i++) {
      var z = i / 6, y = (1 - z) * 100, inset = z * 26;
      lines += '<line x1="' + inset.toFixed(2) + '" y1="' + y.toFixed(2) + '" x2="' + (100 - inset).toFixed(2) +
        '" y2="' + y.toFixed(2) + '" stroke="rgba(138,114,86,.10)" stroke-width=".4"/>';
    }
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + '</svg>';
  }

  function markup() {
    return [
      '<div class="pd-back"></div>',
      '<div class="pd-sidewall"></div><div class="pd-sidewall r"></div>',
      '<div class="pd-wains"></div><div class="pd-base"></div>',
      '<div class="pd-floor">' + floorSvg() + '</div>',
      '<div class="pd-win"><div class="pd-sun"></div><div class="pd-cl a"></div><div class="pd-cl b"></div>',
      '<div class="pd-meadow" id="pdMeadow"></div></div>',
      '<div class="pd-beam"></div>',
      '<div class="pd-mote" style="top:32%;right:22%"></div>',
      '<div class="pd-mote" style="top:46%;right:33%;animation-delay:2.7s"></div>',
      '<div class="pd-mote" style="top:58%;right:17%;animation-delay:5.1s"></div>',
      '<div class="pd-pic"></div><div class="pd-shelf"></div>',
      '<div class="pd-plant"><div class="pd-lf a"></div><div class="pd-lf b"></div><div class="pd-lf"></div><div class="pd-pot"></div></div>',
      '<div class="pd-rug"></div>',
      '<div class="pd-badge" id="pdBadge">🏠 окошко</div>',
      '<div class="pd-bub" id="pdBub" role="status" aria-live="polite"></div>',
      '<div class="pd-zzz" id="pdZzz">z z z</div>',
      '<div class="pd-pet" id="pdPet" role="button" tabindex="0" aria-label="Погладить Рыжика">',
      '<div class="pd-sh"></div><svg id="pdCat" aria-hidden="true"></svg></div>',
      '<button class="pd-pbtn" id="pdParent" type="button">👤 Для родителей</button>'
    ].join('');
  }

  function paintStage() {
    if (!n.badge || !state) { return; }
    var s = state.stage();
    n.badge.textContent = s === 'fluger' ? '🏡 флюгер' : s === 'veranda' ? '🏠 веранда' : '🏠 окошко';
    if (!n.meadow) { return; }
    n.meadow.innerHTML = '';
    var f = state.get().flowers, kinds = ['🌼', '🌸', '🌷'];
    for (var i = 0; i < Math.min(9, f); i++) {
      var e = document.createElement('div');
      e.className = 'pd-flw';
      e.textContent = kinds[i % 3];
      e.style.left = (5 + i * 10) + '%';
      n.meadow.appendChild(e);
    }
  }

  function setQuiet(v) {
    quiet = !!v;
    if (host) { host.classList.toggle('quiet', quiet); }
    if (rig) { rig.setMotion(quiet ? 0.35 : (reduced ? 0 : 1)); }
    if (fx) { fx.setQuiet(quiet); }
    if (world) { world.setQuiet(quiet); }
    if (PD.butterfly) { PD.butterfly.setQuiet(quiet); }
    if (state) { state.get().quiet = quiet; }
  }

  /* бабочка подключается сама; index.html править не нужно */
  function mountButterfly() {
    if (PD.butterfly) { PD.butterfly.attach(host, n.bub); PD.butterfly.setQuiet(quiet); return; }
    if (document.getElementById('pd-bfly-script')) { return; }
    var s = document.createElement('script');
    s.id = 'pd-bfly-script';
    s.src = 'pd_butterfly.js';
    s.onload = function () {
      if (PD.butterfly && built) { PD.butterfly.attach(host, n.bub); PD.butterfly.setQuiet(quiet); }
    };
    s.onerror = function () { /* бабочки нет — комната живёт дальше без неё */ };
    document.body.appendChild(s);
  }

  function attach(el) {
    if (!el || built) { return false; }
    css();
    host = el;
    host.classList.add('pd-room');
    host.innerHTML = markup();
    n = {
      badge: host.querySelector('#pdBadge'), meadow: host.querySelector('#pdMeadow'),
      bub: host.querySelector('#pdBub'), zzz: host.querySelector('#pdZzz'),
      pet: host.querySelector('#pdPet'), cat: host.querySelector('#pdCat'),
      parent: host.querySelector('#pdParent')
    };
    built = true;

    if (save) { save.apply(); }
    if (fx) { fx.attach(host); }
    if (world) { world.attach(host); }
    if (rig) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); rig.setMotion(reduced ? 0 : 1); }
    if (brain) { brain.attach({ scene: host, pet: n.pet, bubble: n.bub, zzz: n.zzz }); }
    mountButterfly();
    paintStage();

    if (core) {
      core.on('sleep', function () { host.classList.add('night'); });
      core.on('wake', function () { host.classList.remove('night'); });
      core.on('flowers', paintStage);
      core.on('stage', paintStage);
      core.on('restored', paintStage);
      core.on('reset', function () { paintStage(); if (world) { world.setFood(0); } });
      core.on('destroyed', destroy);

      core.listen(n.parent, 'pointerdown', function (e) {
        e.stopPropagation();
        if (PD.parent && PD.parent.open) { PD.parent.open(); }
        else if (PD.selfcheck) { PD.selfcheck.render(); }
      });
      core.listen(n.pet, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          n.pet.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }
      });
      /* палец ведёт взгляд, но пока кот выслеживает бабочку — не мешаем */
      core.listen(host, 'pointermove', function (e) {
        if (!face) { return; }
        if (PD.butterfly && PD.butterfly.stats().engaged) { return; }
        var r = host.getBoundingClientRect();
        face.lookAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      });
      core.listen(host, 'pointerleave', function () {
        if (face && !(PD.butterfly && PD.butterfly.stats().engaged)) { face.lookAt(null); }
      });
      core.start();
      core.emit('room:ready', {});
    }

    if (state && state.get().quiet) { setQuiet(true); }
    if (clock) {
      clock.after('room:hello', function () {
        if (n.bub) {
          n.bub.textContent = state && state.get().cares > 0 ? 'Ты вернулся! Муррр…' : 'Привет! Я так ждал!';
          n.bub.classList.add('on');
          clock.after('room:hello2', function () { n.bub.classList.remove('on'); }, 2800);
        }
        if (face) { face.setMood('happy', 2.4); }
      }, 600);
      clock.every('room:save', function () { if (save) { save.write(); } }, 12000);
    }
    return true;
  }

  function destroy() {
    if (clock) { ['room:hello', 'room:hello2', 'room:save'].forEach(clock.cancel); }
    if (PD.butterfly) { PD.butterfly.destroy(); }
    if (brain) { brain.destroy(); }
    if (rig) { rig.detach(); }
    if (world) { world.destroy(); }
    if (fx) { fx.destroy(); }
    if (host) { host.innerHTML = ''; host.classList.remove('pd-room', 'night', 'quiet'); }
    n = {}; host = null; built = false;
  }

  function boot() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    ['scStory', 'scPick', 'scParent'].forEach(function (id) {
      var s = document.getElementById(id); if (s) { s.classList.remove('on'); }
    });
    var home = document.getElementById('scHome');
    if (home) { home.classList.add('on'); }
    var b = document.getElementById('boot');
    if (b && b.parentNode) { b.parentNode.removeChild(b); }
    attach(el);
  }

  if (core) { core.ready(boot); }
  else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else { boot(); }

  PD.roomKitchen = {
    attach: attach, destroy: destroy, setQuiet: setQuiet,
    node: function (k) { return n[k] || null; },
    isBuilt: function () { return built; }
  };
})();