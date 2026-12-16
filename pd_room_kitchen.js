/* ============================================================
   Пушистый Друг · pd_room_kitchen.js
   Кухня-гостиная: оболочка, картина, окно, полка, растение,
   значок стадии, облачко, кнопка родителей. Миску, клубок,
   лежанку и банку ставит pd_world. Мозг, двери, бабочка, книга,
   коробка и погода встают САМИ по room:ready — кухня их не
   трогает, поэтому ничего не замерзает и не пропадает.
   Кадрового подписчика у кухни нет: падение на null невозможно.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state, rig = PD.rig;

  var host = null, n = {}, built = false, night = false, binds = [];

  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function say(t, h) {
    if (!n.bub) { return; }
    n.bub.textContent = t; n.bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (n.bub) { n.bub.classList.remove('on'); } }, (h || 2.6) * 1000); }
  }

  function css() {
    if (document.getElementById('pd-kitchen-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-kitchen-css';
    s.textContent = [
      '.pd-room{position:relative;width:100%;height:clamp(400px,66vh,500px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#FFF8EC,#FFF1DC 56%,#F7E7CE);',
      'box-shadow:0 16px 38px rgba(90,70,50,.18),inset 0 2px 0 #fff;touch-action:none;user-select:none}',
      '.pd-wall{position:absolute;left:0;right:0;top:0;height:70%;background:repeating-linear-gradient(90deg,rgba(255,184,138,.14) 0 16px,transparent 16px 40px)}',
      '.pd-floor{position:absolute;left:0;right:0;top:70%;bottom:0;background:linear-gradient(180deg,#F0DDBF,#E6D0AC);border-top:3px solid #5A4632}',
      '.pd-floor:before{content:"";position:absolute;inset:0;opacity:.5;background:repeating-linear-gradient(90deg,rgba(120,90,60,.12) 0 2px,transparent 2px 46px)}',
      '.pd-badge{position:absolute;top:9px;left:9px;z-index:400;display:flex;align-items:center;gap:6px;padding:6px 12px;',
      'border-radius:99px;background:rgba(255,255,255,.94);border:2px solid #E7D2B6;font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#8A5A2B}',
      '.pd-pic{position:absolute;top:8%;left:7%;width:15%;aspect-ratio:1.25/1;background:#FFF6E9;border:5px solid #F2A65A;border-radius:10px;z-index:2;overflow:hidden}',
      '.pd-pic i{position:absolute;left:18%;top:34%;width:34%;aspect-ratio:1;border-radius:50%;background:#F2A65A;display:block}',
      '.pd-pic u{position:absolute;right:14%;top:16%;width:22%;aspect-ratio:1;border-radius:50%;background:#FFD98E;display:block}',
      '.pd-win{position:absolute;top:7%;right:6%;width:24%;max-width:110px;aspect-ratio:1.05/1;background:linear-gradient(180deg,#CFE6F7,#BFD9F2);',
      'border:6px solid #fff;border-radius:14px;box-shadow:0 0 0 3px #5A4632;overflow:hidden;z-index:2}',
      '.pd-win i{position:absolute;left:0;right:0;bottom:0;height:28%;background:#8FC98A;display:block}',
      '.pd-win u{position:absolute;top:14%;left:18%;width:26%;aspect-ratio:1;border-radius:50%;background:#FFD98E;display:block}',
      '.pd-shelf{position:absolute;top:27%;left:6%;width:24%;height:9px;background:linear-gradient(180deg,#E7C79A,#D2A972);',
      'border:2.5px solid #5A4632;border-radius:5px;z-index:3}',
      '.pd-plant{position:absolute;left:4%;top:62%;width:44px;height:52px;z-index:3}',
      '.pd-pet{position:absolute;bottom:8%;left:50%;width:clamp(132px,44%,196px);transform:translateX(-50%);transform-origin:50% 100%;z-index:5;cursor:pointer}',
      '.pd-pet svg{display:block;width:100%;overflow:visible}',
      '.pd-psh{position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);width:66%;height:12px;border-radius:50%;background:rgba(90,70,50,.2);filter:blur(3px);z-index:-1}',
      '.pd-bub{position:absolute;left:50%;top:6%;transform:translateX(-50%);z-index:420;max-width:300px;padding:8px 14px;',
      'border-radius:16px;background:#FFFDF8;border:3px solid #5A4632;font:900 12.5px/1.4 "Trebuchet MS",sans-serif;color:#5A4632;',
      'opacity:0;transition:opacity .25s;pointer-events:none;text-align:center}',
      '.pd-bub.on{opacity:1}',
      '.pd-bub:after{content:"";position:absolute;left:50%;bottom:-11px;transform:translateX(-50%);width:14px;height:14px;',
      'background:#FFFDF8;border-right:3px solid #5A4632;border-bottom:3px solid #5A4632;rotate:45deg}',
      '.pd-parent{position:absolute;bottom:9px;right:9px;z-index:420;min-height:38px;padding:7px 12px;border-radius:12px;',
      'border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-parent:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-room.night{background:linear-gradient(180deg,#2B3566,#3A4478 56%,#4A4A78)}',
      '.pd-room.night .pd-wall{opacity:.25}',
      '.pd-room.night .pd-floor{background:linear-gradient(180deg,#5A5A88,#4A4A72)}',
      '.pd-room.night .pd-win{background:linear-gradient(180deg,#1B2450,#2B3566)}',
      '.pd-room.night .pd-win u{background:#FFF6E9;box-shadow:0 0 18px rgba(255,246,233,.8)}',
      '.pd-room.night .pd-pic,.pd-room.night .pd-shelf,.pd-room.night .pd-plant{filter:brightness(.7)}'
    ].join('');
    document.head.appendChild(s);
  }

  function markup() {
    return [
      '<div class="pd-wall"></div><div class="pd-floor"></div>',
      '<div class="pd-badge" id="pdBadge">🏠 окошко</div>',
      '<div class="pd-pic"><i></i><u></u></div>',
      '<div class="pd-win" id="pdWin"><u></u><i></i></div>',
      '<div class="pd-shelf"></div>',
      '<div class="pd-plant"><svg viewBox="0 0 44 52"><path d="M12,30 L32,30 L29,50 L15,50 Z" fill="#E8836B" stroke="#5A4632" stroke-width="3"/><g fill="#8FC98A" stroke="#5A4632" stroke-width="2.6"><path d="M22,30 C22,14 16,8 12,6 C10,16 14,26 22,30 Z"/><path d="M22,30 C22,12 28,6 32,4 C34,16 30,26 22,30 Z"/><path d="M22,30 C22,18 22,10 22,4 C26,12 26,24 22,30 Z"/></g></svg></div>',
      '<div class="pd-pet" id="pdPet" role="button" tabindex="0" aria-label="Рыжик"><div class="pd-psh"></div><svg id="pdCat" aria-hidden="true"></svg></div>',
      '<div class="pd-bub" id="pdBub" role="status" aria-live="polite"></div>',
      '<button class="pd-parent" id="pdParent" type="button">👤 Для родителей</button>'
    ].join('');
  }

  function badge() {
    if (!n.badge || !state) { return; }
    var st = state.stage();
    n.badge.textContent = st === 'fluger' ? '🏠 флюгер' : st === 'veranda' ? '🏠 веранда' : '🏠 окошко';
  }
  function setNight(v) {
    night = !!v;
    if (host) { host.classList.toggle('night', night); }
  }

  function attach(el) {
    if (!el || built) { return false; }
    host = el; css();
    host.classList.remove('pd-bath', 'pd-play', 'pd-bed', 'pd-gd');
    host.classList.add('pd-room');
    host.innerHTML = markup();
    n = { badge: host.querySelector('#pdBadge'), win: host.querySelector('#pdWin'),
          pet: host.querySelector('#pdPet'), cat: host.querySelector('#pdCat'),
          bub: host.querySelector('#pdBub'), parent: host.querySelector('#pdParent') };
    built = true;
    if (PD.world) { PD.world.attach(host); }
    if (rig && n.cat) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); }
    badge();
    on(n.parent, 'pointerdown', function (e) {
      e.stopPropagation();
      if (PD.parent && PD.parent.open) { PD.parent.open(); }
      else if (PD.selfcheck) { PD.selfcheck.render(); }
    });
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (PD.face) { PD.face.setMood('affection', 2); }
      if (PD.particles) { PD.particles.burstAt(n.pet, 'heart', 3); }
      if (state) { state.care(); }
      say('Муррр… привет!', 2.2);
      if (core) { core.emit('pet', {}); }
    });
    setNight(false);
    say('Я дома! Тут уютно…', 2.6);
    if (core) { core.emit('room:ready', { room: 'kitchen' }); }
    return true;
  }

  function destroy() {
    if (!built) { return; }
    if (clock) { clock.cancel('say'); }
    offAll();
    if (PD.world) { PD.world.destroy(); }
    if (rig) { rig.detach(); }
    built = false; night = false;
    if (host) { host.classList.remove('pd-room', 'night'); host.innerHTML = ''; }
    n = {}; host = null;
  }

  if (core) {
    core.ready(function () {
      var el = document.getElementById('scene');
      if (el && !built) { attach(el); }
    });
    core.on('sleep', function () { setNight(true); });
    core.on('wake', function () { setNight(false); });
    core.on('stage', badge);
    core.on('reset', function () { if (built) { badge(); setNight(false); } });
    core.on('destroyed', destroy);
  }

  PD.roomKitchen = {
    attach: attach, destroy: destroy,
    isBuilt: function () { return built; },
    setQuiet: function () {},
    stats: function () { return { built: built, night: night }; }
  };
})();