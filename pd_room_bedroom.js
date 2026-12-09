/* ============================================================
   Пушистый Друг · pd_room_bedroom.js
   Спальня. Рыжик зовёт сюда, когда бодрость на исходе, но ещё не
   сваливается: тут настоящая кровать, ночник и одеяло. Тап по
   ночнику — гаснет свет, в окне луна и светлячки по числу цветов.
   Одеяло натягивается пальцем вверх — кот подбирается под него и
   засыпает по-настоящему, бодрость возвращается быстрее.
   Разбудить можно в любую секунду. Кухню не переписывает.
   Frozen после приёмки.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  if (PD.roomBedroom) { return; }
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face,
      fx = PD.particles, state = PD.state;

  var host = null, n = {}, inside = false, watchId = 0, frameId = 0;
  var pending = false, quiet = false, lastSay = '', binds = [];
  var night = false, blanket = 0, tucked = false, sleeping = false, sleepT = 0;
  var mobileSpin = 0, lampGlow = 1, wakeCool = 0;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var INVITE_AT = 46;

  var SAY = {
    ask: ['Пойдём в спальню? Глазки слипаются…', 'Хочу в кроватку…', 'Пора баиньки, пойдём?'],
    hi: ['Тут мягко…', 'М-м, кроватка…'],
    lamp: ['Ой, темно… уютно', 'Ночничок погас…', 'Свет обратно! Вот так'],
    tuck: ['Укрой меня, пожалуйста', 'Натяни одеяло повыше…'],
    sleep: ['Спокойной ночи… я тут', 'Муррр… баиньки', 'Посплю чуть-чуть…'],
    wake: ['Ой… я тут!', 'Проснулся. Привет!', 'Выспался в кроватке!'],
    full: ['Как хорошо поспал!', 'Бодрый! Пойдём играть?'],
    mobile: ['Звёздочки кружатся…', 'Красиво…']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) {
    if (a.length < 2) { return a[0]; }
    var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8);
    return v;
  }
  function on(t, e, f, o) { if (!t) { return; } t.addEventListener(e, f, o || false); binds.push([t, e, f, o || false]); }
  function offAll() {
    for (var i = 0; i < binds.length; i++) {
      try { binds[i][0].removeEventListener(binds[i][1], binds[i][2], binds[i][3]); } catch (err) {}
    }
    binds.length = 0;
  }
  function say(t, hold) {
    if (!n.bub) { return; }
    lastSay = t; n.bub.textContent = t; n.bub.classList.add('on');
    if (clock) { clock.after('bed:say', function () { if (n.bub) { n.bub.classList.remove('on'); } }, (hold || 2.8) * 1000); }
  }
  function emit(k, d) { if (core) { core.emit(k, d); } }

  function css() {
    if (document.getElementById('pd-bed-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-bed-css';
    s.textContent = [
      '.pd-bed{position:relative;width:100%;height:clamp(380px,63vh,480px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#FFF4E4,#FBE9D2 56%,#F3DCC0);',
      'box-shadow:0 16px 38px rgba(90,70,50,.18),inset 0 2px 0 #fff;touch-action:none;user-select:none;transition:background 1.4s}',
      '.pd-bed.night{background:linear-gradient(180deg,#2B3566,#3A4478 52%,#4A4A78)}',
      '.pd-bwall{position:absolute;left:0;right:0;top:0;height:70%;background:repeating-linear-gradient(90deg,rgba(255,184,138,.14) 0 18px,transparent 18px 46px);transition:opacity 1.4s}',
      '.pd-bed.night .pd-bwall{opacity:.25}',
      '.pd-bfloor{position:absolute;left:0;right:0;top:70%;bottom:0;background:linear-gradient(180deg,#EBD8BA,#DFC9A6);border-top:3px solid #5A4632;transition:filter 1.4s}',
      '.pd-bed.night .pd-bfloor{filter:brightness(.5) saturate(.7)}',
      '.pd-bwin{position:absolute;top:7%;left:7%;width:28%;max-width:124px;aspect-ratio:1.05/1;border:7px solid #fff;border-radius:16px;',
      'background:linear-gradient(180deg,#CFE6F7,#BFD9F2);box-shadow:0 0 0 3px #5A4632;overflow:hidden;transition:background 1.4s;z-index:2}',
      '.pd-bed.night .pd-bwin{background:linear-gradient(180deg,#141C42,#2B3566)}',
      '.pd-bsun{position:absolute;top:12%;right:16%;width:26%;aspect-ratio:1;border-radius:50%;background:#FFD98E;',
      'box-shadow:0 0 18px rgba(255,217,142,.9);transition:1.4s}',
      '.pd-bed.night .pd-bsun{background:#FFF3D0;box-shadow:0 0 16px rgba(255,243,208,.75);transform:translate(-26%,6%) scale(.86)}',
      '.pd-bmoon{position:absolute;top:12%;right:16%;width:26%;aspect-ratio:1;border-radius:50%;background:#2B3566;opacity:0;',
      'transform:translate(-52%,-14%);transition:1.4s}',
      '.pd-bed.night .pd-bmoon{opacity:1}',
      '.pd-bstar{position:absolute;width:3px;height:3px;border-radius:50%;background:#FFF6E0;opacity:0;transition:opacity 1.4s}',
      '.pd-bed.night .pd-bstar{opacity:.9;animation:pdTw 3.6s ease-in-out infinite}',
      '@keyframes pdTw{0%,100%{opacity:.3}50%{opacity:1}}',
      '.pd-fly{position:absolute;font-size:9px;opacity:0;transition:opacity 1.4s;animation:pdFly 7s ease-in-out infinite}',
      '.pd-bed.night .pd-fly{opacity:1}',
      '@keyframes pdFly{0%,100%{transform:translate(0,0)}35%{transform:translate(9px,-8px)}70%{transform:translate(-6px,5px)}}',
      '.pd-bgrass{position:absolute;left:0;right:0;bottom:0;height:24%;background:linear-gradient(180deg,#A8D08C,#8FC98A);transition:filter 1.4s}',
      '.pd-bed.night .pd-bgrass{filter:brightness(.42) saturate(.8)}',
      '.pd-frame{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:min(320px,80%);z-index:4}',
      '.pd-bpet{position:absolute;left:50%;bottom:19%;width:clamp(118px,36%,158px);transform:translateX(-50%);z-index:5;cursor:pointer}',
      '.pd-bpet svg{display:block;width:100%;overflow:visible}',
      '.pd-quilt{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);width:min(292px,73%);height:64px;z-index:6;',
      'border:3px solid #5A4632;border-radius:14px 14px 10px 10px;cursor:grab;touch-action:none;',
      'background:linear-gradient(180deg,#FFD3DC,#F2B6C4);box-shadow:0 -3px 10px rgba(90,70,50,.14)}',
      '.pd-quilt:before{content:"";position:absolute;inset:7px;border-radius:8px;',
      'background:repeating-linear-gradient(45deg,rgba(255,255,255,.5) 0 7px,transparent 7px 14px),',
      'repeating-linear-gradient(-45deg,rgba(255,246,233,.45) 0 7px,transparent 7px 14px)}',
      '.pd-quilt.grab{cursor:grabbing}',
      '.pd-nightstand{position:absolute;right:5%;bottom:12%;width:62px;height:56px;background:linear-gradient(180deg,#E7C79A,#D2A972);',
      'border:3px solid #5A4632;border-radius:6px;z-index:4}',
      '.pd-lamp{position:absolute;right:4%;bottom:calc(12% + 52px);width:84px;height:84px;display:grid;place-items:center;cursor:pointer;z-index:8;touch-action:none}',
      '.pd-lamp i{display:block;position:relative;width:44px;height:48px}',
      '.pd-lamp i:before{content:"";position:absolute;left:2px;top:0;width:40px;height:26px;background:#FFD98E;',
      'border:3px solid #5A4632;border-radius:20px 20px 5px 5px;transition:background .6s,box-shadow .6s;',
      'box-shadow:0 0 22px rgba(255,217,142,.85)}',
      '.pd-lamp i:after{content:"";position:absolute;left:17px;top:24px;width:10px;height:22px;background:#CDE8D5;border:3px solid #5A4632;border-radius:3px}',
      '.pd-bed.night .pd-lamp i:before{background:#8C8FA8;box-shadow:0 0 6px rgba(140,143,168,.4)}',
      '.pd-glow{position:absolute;right:2%;bottom:8%;width:230px;height:230px;border-radius:50%;pointer-events:none;z-index:3;',
      'background:radial-gradient(circle,rgba(255,217,142,.34),rgba(255,217,142,0) 66%);transition:opacity 1.2s}',
      '.pd-bed.night .pd-glow{opacity:.16}',
      '.pd-mobile{position:absolute;left:50%;top:2%;transform:translateX(-50%);width:120px;height:96px;z-index:7;cursor:pointer;touch-action:none}',
      '.pd-mobile .rod{position:absolute;left:58px;top:0;width:3px;height:22px;background:#5A4632}',
      '.pd-mobile .arm{position:absolute;left:14px;top:20px;width:92px;height:3px;background:#5A4632;border-radius:2px}',
      '.pd-mobile .spin{position:absolute;left:0;top:20px;width:120px;height:76px;transform-origin:60px 0}',
      '.pd-mobile .spin b{position:absolute;font-size:17px;display:block;filter:drop-shadow(0 2px 2px rgba(90,70,50,.25))}',
      '.pd-zz{position:absolute;font:900 21px "Trebuchet MS",sans-serif;color:#FFF6E9;opacity:0;transition:.4s;z-index:9;pointer-events:none;',
      'text-shadow:0 2px 6px rgba(0,0,0,.4)}',
      '.pd-zz.on{opacity:.9;animation:pdZzz 2.8s ease-in-out infinite}',
      '@keyframes pdZzz{0%,100%{transform:translateY(0)}50%{transform:translateY(-11px)}}',
      '.pd-bhint{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:400;padding:6px 13px;border-radius:99px;',
      'background:rgba(255,255,255,.92);border:2px solid #E7D2B6;font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#5A4632;white-space:nowrap}',
      '.pd-bexit{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);z-index:410;min-height:36px;padding:7px 15px;',
      'border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-ask{animation:pdbask2 1.5s ease-in-out infinite;border-radius:20px}',
      '@keyframes pdbask2{0%,100%{box-shadow:0 0 0 0 rgba(242,166,90,.75)}55%{box-shadow:0 0 0 15px rgba(242,166,90,0)}}',
      '@media(prefers-reduced-motion:reduce){.pd-bstar,.pd-fly,.pd-zz{animation:none!important}}'
    ].join('');
    document.head.appendChild(s);
  }

  function bedSvg() {
    return '<svg viewBox="0 0 320 140" width="100%" style="display:block;overflow:visible">' +
      '<ellipse cx="160" cy="130" rx="146" ry="10" fill="rgba(90,70,50,.18)"/>' +
      '<rect x="10" y="34" width="18" height="88" rx="7" fill="#D2A972" stroke="#5A4632" stroke-width="3.5"/>' +
      '<rect x="292" y="52" width="18" height="70" rx="7" fill="#D2A972" stroke="#5A4632" stroke-width="3.5"/>' +
      '<path d="M14,60 C14,110 60,122 160,122 C260,122 306,110 306,60 L306,52 L14,52 Z" fill="#E7C79A" stroke="#5A4632" stroke-width="3.5"/>' +
      '<ellipse cx="160" cy="54" rx="146" ry="26" fill="#FFF6E9" stroke="#5A4632" stroke-width="3.5"/>' +
      '<ellipse cx="160" cy="57" rx="126" ry="18" fill="#F3E3CE" stroke="#5A4632" stroke-width="2.5"/>' +
      '<ellipse cx="72" cy="48" rx="44" ry="17" fill="#FFF" stroke="#5A4632" stroke-width="3"/>' +
      '<path d="M40,44 C56,36 88,36 104,44" fill="none" stroke="#E7D2B6" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M24,50 C70,34 250,34 296,50" fill="none" stroke="#FFF" stroke-width="3" opacity=".6" stroke-linecap="round"/>' +
      '</svg>';
  }

  function markup() {
    var stars = '', i;
    for (i = 0; i < 9; i++) {
      stars += '<div class="pd-bstar" style="left:' + rnd(8, 88).toFixed(0) + '%;top:' + rnd(8, 58).toFixed(0) +
        '%;animation-delay:' + rnd(0, 3.4).toFixed(1) + 's"></div>';
    }
    return [
      '<div class="pd-bwall"></div><div class="pd-bfloor"></div>',
      '<div class="pd-bwin"><div class="pd-bsun"></div><div class="pd-bmoon"></div>' + stars +
      '<div class="pd-bgrass"></div><div id="pdFlies"></div></div>',
      '<div class="pd-glow"></div>',
      '<div class="pd-mobile" id="pdMobile" role="button" tabindex="0" aria-label="Карусель">',
      '<div class="rod"></div><div class="arm"></div>',
      '<div class="spin" id="pdSpin"><b style="left:2px;top:16px">⭐</b><b style="left:50px;top:30px">🌙</b>',
      '<b style="left:96px;top:16px">⭐</b><b style="left:26px;top:44px">☁️</b><b style="left:76px;top:44px">☁️</b></div></div>',
      '<div class="pd-frame">' + bedSvg() + '</div>',
      '<div class="pd-bpet" id="pdBedPet" role="button" tabindex="0" aria-label="Рыжик в кроватке"><svg id="pdBedCat" aria-hidden="true"></svg></div>',
      '<div class="pd-quilt" id="pdQuilt" role="button" tabindex="0" aria-label="Одеяло"></div>',
      '<div class="pd-nightstand"></div>',
      '<div class="pd-lamp" id="pdLamp" role="button" tabindex="0" aria-label="Ночник"><i></i></div>',
      '<div class="pd-zz" id="pdBedZz">z z z</div>',
      '<div class="pd-bub" id="pdBedBub" role="status" aria-live="polite"></div>',
      '<div class="pd-bhint" id="pdBedHint">Натяни одеяло вверх — укрой Рыжика</div>',
      '<button class="pd-bexit" id="pdBedExit" type="button">← Обратно в комнату</button>'
    ].join('');
  }

  function flies() {
    if (!n.flies || !state) { return; }
    n.flies.innerHTML = '';
    var count = Math.min(8, state.get().flowers);
    for (var i = 0; i < count; i++) {
      var e = document.createElement('div');
      e.className = 'pd-fly';
      e.textContent = '✨';
      e.style.left = rnd(6, 84).toFixed(0) + '%';
      e.style.bottom = rnd(4, 22).toFixed(0) + '%';
      e.style.animationDelay = rnd(0, 6).toFixed(1) + 's';
      n.flies.appendChild(e);
    }
  }

  function paintQuilt() {
    if (!n.quilt) { return; }
    var lift = blanket * 62;
    n.quilt.style.transform = 'translateX(-50%) translateY(' + (-lift).toFixed(1) + 'px)';
    n.quilt.style.height = (64 + blanket * 16).toFixed(0) + 'px';
  }

  function tuck() {
    if (tucked) { return; }
    tucked = true; blanket = 1; paintQuilt();
    n.quilt.classList.remove('pd-ask');
    n.hint.textContent = 'Спокойной ночи. Разбудить — тап по Рыжику';
    sleeping = true; sleepT = 0;
    emit('sleep', {});
    if (face) { face.setMood('asleep'); }
    if (rig) { rig.pose({ sx: 1.14, sy: 0.74, ry: 12, rx: 3, pl: -30, plY: 10, pr: 30, prY: 10, hl: -40, hrr: 40, tr: -78 }); }
    say(pick(SAY.sleep), 3.0);
    if (clock) { clock.after('bed:zz', function () { if (n.zz) { n.zz.classList.add('on'); } }, 2600); }
    if (!night) { setNight(true); }
  }

  function wake(gentle) {
    if (!sleeping) { return; }
    sleeping = false; tucked = false; blanket = 0.15; paintQuilt();
    if (clock) { clock.cancel('bed:zz'); }
    if (n.zz) { n.zz.classList.remove('on'); }
    emit('wake', {});
    if (face) { face.setMood('sleepy', 2.4); }
    if (rig) { rig.pose({ sx: 1, sy: 0.96, ry: 4, rx: 0, pl: -16, plY: 6, pr: 16, prY: 6, hl: -10, hrr: 10, tr: 14 }); }
    say(gentle ? pick(SAY.wake) : pick(SAY.full), 2.6);
    if (state) { state.care(); state.addFlower(1); }
    if (fx && n.pet) { fx.burstAt(n.pet, 'heart', 4); }
    n.hint.textContent = 'Выспался! Можно обратно играть';
    wakeCool = 3.5;
  }

  function setNight(v) {
    night = !!v;
    host.classList.toggle('night', night);
    if (n.lamp) { n.lamp.setAttribute('aria-pressed', night ? 'true' : 'false'); }
    say(pick(SAY.lamp), 2.2);
    flies();
  }

  function step(dt, now) {
    if (!inside) { return; }
    if (state) { state.decay(dt); }
    if (sleeping) {
      sleepT += dt;
      if (rig) { rig.pose({ sy: 0.74 + Math.sin(now * 1.0) * 0.02, sx: 1.14 }); }
      if (state && state.need('energy') > 94) { wake(false); }
      else if (sleepT > 42) { wake(false); }
    } else if (rig) {
      rig.pose({ ry: Math.sin(now * 1.4) * 1.6 });
      if (wakeCool > 0) { wakeCool -= dt; }
    }
    mobileSpin += dt * (reduced ? 0 : (sleeping ? 6 : 16));
    if (n.spin) { n.spin.style.transform = 'rotate(' + mobileSpin.toFixed(1) + 'deg)'; }
    if (n.zz && n.pet) {
      var r = n.pet.getBoundingClientRect(), h = host.getBoundingClientRect();
      n.zz.style.left = (r.left - h.left + r.width * 0.72) + 'px';
      n.zz.style.top = (r.top - h.top - 6) + 'px';
    }
    if (face && !sleeping) { face.lookAt(0.5, 0.22); }
  }

  function bindQuilt() {
    var el = n.quilt, held = false;
    function move(e) {
      if (!held || tucked) { return; }
      var h = host.getBoundingClientRect();
      var y = clamp((e.clientY - h.top) / h.height, 0.2, 0.95);
      blanket = clamp((0.86 - y) / 0.30, 0, 1);
      paintQuilt();
      if (face) { face.lookAt(0.5, y); }
      if (blanket > 0.82) { held = false; el.classList.remove('grab'); tuck(); }
    }
    on(el, 'pointerdown', function (e) {
      e.stopPropagation();
      if (tucked) { wake(true); return; }
      held = true; el.classList.add('grab');
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      move(e);
    });
    on(el, 'pointermove', move);
    on(el, 'pointerup', function () { held = false; el.classList.remove('grab'); });
    on(el, 'pointercancel', function () { held = false; el.classList.remove('grab'); });
    on(el, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (tucked) { wake(true); } else { tuck(); } }
      if (e.key === 'ArrowUp' && !tucked) { e.preventDefault(); blanket = clamp(blanket + 0.25, 0, 1); paintQuilt(); if (blanket > 0.82) { tuck(); } }
    });
  }

  function enter() {
    var el = document.getElementById('scene');
    if (!el || inside) { return; }
    pending = false;
    if (PD.roomKitchen) { PD.roomKitchen.destroy(); }
    host = el; css();
    host.classList.remove('pd-room', 'pd-bath', 'pd-play');
    host.classList.add('pd-bed');
    host.innerHTML = markup();
    n = { pet: host.querySelector('#pdBedPet'), cat: host.querySelector('#pdBedCat'),
          quilt: host.querySelector('#pdQuilt'), lamp: host.querySelector('#pdLamp'),
          spin: host.querySelector('#pdSpin'), mobile: host.querySelector('#pdMobile'),
          zz: host.querySelector('#pdBedZz'), bub: host.querySelector('#pdBedBub'),
          hint: host.querySelector('#pdBedHint'), exit: host.querySelector('#pdBedExit'),
          flies: host.querySelector('#pdFlies') };
    inside = true; night = false; blanket = 0; tucked = false; sleeping = false; sleepT = 0; wakeCool = 0;
    if (fx) { fx.attach(host); }
    if (rig) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); rig.setMotion(reduced ? 0 : (quiet ? 0.35 : 1)); }
    flies(); paintQuilt(); bindQuilt();
    n.quilt.classList.add('pd-ask');
    on(n.lamp, 'pointerdown', function (e) { e.stopPropagation(); setNight(!night); });
    on(n.lamp, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNight(!night); } });
    on(n.mobile, 'pointerdown', function (e) {
      e.stopPropagation(); mobileSpin += 140;
      if (face && !sleeping) { face.setMood('curious', 2); }
      say(pick(SAY.mobile), 2);
    });
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (sleeping) { wake(true); return; }
      if (!tucked) { say(pick(SAY.tuck), 2.6); n.quilt.classList.add('pd-ask'); return; }
      if (face) { face.setMood('affection', 2); }
      if (fx) { fx.burstAt(n.pet, 'heart', 3); }
    });
    on(n.exit, 'pointerdown', function (e) { e.stopPropagation(); leave(); });
    if (!frameId) { frameId = core.onFrame(step); }
    say(pick(SAY.hi), 2.4);
    emit('room:enter', { room: 'bedroom' });
  }

  function leave() {
    if (!inside) { return; }
    if (sleeping) { emit('wake', {}); sleeping = false; }
    if (clock) { ['bed:say', 'bed:zz'].forEach(clock.cancel); }
    if (frameId) { core.offFrame(frameId); frameId = 0; }
    offAll();
    if (rig) { rig.detach(); }
    if (fx) { fx.destroy(); }
    inside = false;
    var el = host;
    host.classList.remove('pd-bed', 'night');
    host.innerHTML = '';
    n = {}; host = null;
    if (PD.roomKitchen) { PD.roomKitchen.attach(el); }
    emit('room:enter', { room: 'kitchen' });
  }

  function watch() {
    if (inside || !state || !PD.roomKitchen || !PD.roomKitchen.isBuilt()) { return; }
    if (PD.roomBath && PD.roomBath.isInside()) { return; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return; }
    if (PD.brain && (PD.brain.state() === 'sleep' || PD.brain.state() === 'curl')) { return; }
    var e = state.need('energy');
    if (!pending && e < INVITE_AT && e > state.TIRED_AT + 2) {
      pending = true;
      var b = document.getElementById('pdBub');
      if (b) {
        b.textContent = pick(SAY.ask); b.classList.add('on');
        if (clock) { clock.after('bed:ask', function () { b.classList.remove('on'); }, 4400); }
      }
      var pet = document.getElementById('pdPet');
      if (pet) { pet.classList.add('pd-ask'); }
      if (clock) { clock.after('bed:remind', function () { pending = false; }, 24000); }
    }
  }

  function onTap(e) {
    if (!pending || inside) { return; }
    var t = e.target;
    while (t && t !== document.body) {
      if (t.id === 'pdPet') {
        var pet = document.getElementById('pdPet');
        if (pet) { pet.classList.remove('pd-ask'); }
        if (clock) { clock.cancel('bed:remind'); }
        enter();
        return;
      }
      t = t.parentNode;
    }
  }

  if (core) {
    watchId = core.onFrame(watch);
    core.listen(document, 'pointerdown', onTap);
    core.on('flowers', function () { if (inside) { flies(); } });
    core.on('destroyed', function () { if (inside) { leave(); } if (watchId) { core.offFrame(watchId); watchId = 0; } });
  }

  PD.roomBedroom = {
    enter: enter, leave: leave,
    setQuiet: function (v) { quiet = !!v; },
    isInside: function () { return inside; },
    stats: function () { return { night: night, blanket: +blanket.toFixed(2), tucked: tucked, sleeping: sleeping, pending: pending }; }
  };
})();