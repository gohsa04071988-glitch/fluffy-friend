/* ============================================================
   Пушистый Друг · pd_guest.js
   Улитка Уля приносит почту. Ползёт по полу активной комнаты,
   оставляет след, кот провожает её головой. Над раковиной
   светится конверт — тап открывает письмо с подарком: цветок,
   настроение или наклейка. Не запирает: уйдёт сама, письмо
   подождёт до следующего раза. Комнаты не переписываются.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state, face = PD.face, fx = PD.particles;

  var host = null, snail = null, env = null, trail = [], frameId = 0, watchId = 0;
  var mode = 'away', x = -0.12, y = 0.9, t = 0, wait = 0, nextAt = 0, bob = 0;
  var ov = null, binds = [], quiet = false, unread = null, delivered = 0, lastSay = '';
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var LETTERS = [
    { t: 'Привет из-под лопуха!', b: 'Я ползла к тебе целых три листика. Принесла семечко — посади его на поляне, и будет новый цветок.', g: 'flower' },
    { t: 'Дождик был тёплый', b: 'Сидела под листом и слушала капли. Хочу поделиться хорошим настроением — держи немножко.', g: 'fun' },
    { t: 'Нашла блестяшку', b: 'На тропинке лежала росинка, а в ней — целое солнце. Отдаю тебе, мне не жалко.', g: 'sticker' },
    { t: 'Как ты там?', b: 'Рыжик, я видела из травы, как ты умываешься. Очень аккуратно. За это — подарок дружбы.', g: 'bond' },
    { t: 'Ветер принёс запах', b: 'Пахнет цветами и молоком. Значит, у вас всё хорошо. Пусть будет ещё лучше.', g: 'fun' },
    { t: 'Долгая дорога', b: 'Ползла мимо забора и считала доски. Их семнадцать! А тебе — цветок за терпение.', g: 'flower' }
  ];
  var GIFT = {
    flower: 'Подарок: новый цветок на поляне 🌸',
    fun: 'Подарок: хорошее настроение ✨',
    bond: 'Подарок: дружба стала крепче 💛',
    sticker: 'Подарок: блестяшка в альбом ⭐'
  };
  var HELLO = ['Ой, улитка!', 'Почта! Уля пришла!', 'Здравствуй, Уля…'];
  var BYE = ['Пока, Уля!', 'Приходи ещё!', 'Спасибо, улитка!'];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8); return v; }
  function played() { return clock ? clock.played() : 0; }
  function on(t2, e, f) { if (!t2) { return; } t2.addEventListener(e, f, false); binds.push([t2, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function inGame() {
    if (PD.garden && PD.garden.isInside()) { return true; }
    if (PD.roomBath && PD.roomBath.isInside()) { return true; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return true; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return true; }
    return !!(PD.roomKitchen && PD.roomKitchen.isBuilt());
  }
  function blocked() {
    if (PD.parent && PD.parent.stats().open) { return true; }
    if (PD.break && PD.break.stats().shown) { return true; }
    if (PD.brain && (PD.brain.state() === 'sleep' || PD.brain.state() === 'curl')) { return true; }
    return false;
  }
  function say(txt, hold) {
    var b = document.getElementById('pdBub') || document.getElementById('pdGBub') ||
            document.getElementById('pdPBub') || document.getElementById('pdBBub') ||
            document.getElementById('pdBedBub');
    if (!b || !txt) { return; }
    lastSay = txt; b.textContent = txt; b.classList.add('on');
    if (clock) { clock.after('say', function () { b.classList.remove('on'); }, (hold || 2.6) * 1000); }
  }

  function css() {
    if (document.getElementById('pd-guest-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-guest-css';
    s.textContent = [
      '.pd-snail{position:absolute;width:86px;height:70px;margin:-70px 0 0 -43px;z-index:150;cursor:pointer;touch-action:none}',
      '.pd-snail svg{display:block;width:100%;height:auto;overflow:visible;pointer-events:none}',
      '.pd-snail:focus-visible{outline:3px dashed #D97E3B;outline-offset:3px;border-radius:14px}',
      '.pd-slime{position:absolute;height:5px;border-radius:50%;pointer-events:none;z-index:140;',
      'background:linear-gradient(90deg,rgba(205,232,213,.75),rgba(191,217,242,.5))}',
      '.pd-env{position:absolute;width:52px;height:44px;margin:-46px 0 0 -26px;z-index:160;cursor:pointer;touch-action:none;',
      'animation:pdenv 1.9s ease-in-out infinite}',
      '@keyframes pdenv{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-7px) rotate(4deg)}}',
      '.pd-env svg{display:block;width:100%;height:auto;overflow:visible;pointer-events:none;',
      'filter:drop-shadow(0 0 10px rgba(255,217,142,.9))}',
      '#ovLetter{position:fixed;inset:0;z-index:840;display:none;align-items:center;justify-content:center;padding:16px;',
      'background:radial-gradient(120% 90% at 50% 40%,rgba(255,246,233,.95),rgba(205,232,213,.94));backdrop-filter:blur(5px)}',
      '#ovLetter.on{display:flex}',
      '.pd-lt{width:100%;max-width:420px;background:linear-gradient(180deg,#FFFBF3,#FFF3E2);border:3px solid #5A4632;',
      'border-radius:22px;padding:20px 18px 16px;box-shadow:0 24px 60px rgba(90,70,50,.32);position:relative;overflow:hidden;',
      'font-family:"Trebuchet MS","Segoe UI",Verdana,sans-serif;color:#5A4632}',
      '.pd-lt:before{content:"";position:absolute;left:0;right:0;top:0;height:8px;',
      'background:repeating-linear-gradient(90deg,#FFB88A 0 14px,#CDE8D5 14px 28px,#BFD9F2 28px 42px)}',
      '.pd-seal{position:absolute;top:14px;right:14px;width:44px;height:44px;border-radius:50%;',
      'background:radial-gradient(circle at 34% 30%,#E8836B,#C4553F);border:3px solid #5A4632;display:grid;place-items:center;',
      'font-size:19px;box-shadow:0 3px 0 rgba(90,70,50,.2)}',
      '.pd-lt h2{font-size:clamp(18px,4.6vw,23px);margin:12px 46px 8px 0;line-height:1.2}',
      '.pd-lt p{font:700 13.5px/1.6 inherit;color:#6B5540;margin-bottom:12px}',
      '.pd-gift{padding:10px 12px;border-radius:14px;background:linear-gradient(180deg,#FFF6E9,#FFEFC9);',
      'border:2px dashed #D97E3B;font:900 12.5px/1.4 inherit;color:#8A5A2B;margin-bottom:14px}',
      '.pd-sign{font:700 11.5px/1.4 inherit;color:#A08A6E;margin-bottom:12px}',
      '.pd-ltgo{width:100%;min-height:50px;border:none;border-radius:16px;cursor:pointer;color:#fff;',
      'font:900 14px inherit;background:linear-gradient(180deg,#9BD694,#5FA855);box-shadow:0 4px 0 #3E7A3A}',
      '.pd-ltgo:active{transform:translateY(3px);box-shadow:0 1px 0 #3E7A3A}',
      '.pd-ltskip{width:100%;min-height:40px;margin-top:8px;border:2px solid #E7D2B6;border-radius:14px;background:#fff;',
      'color:#8A7256;font:900 11.5px inherit;cursor:pointer}',
      '.pd-ltskip:hover{border-color:#F2A65A;color:#5A4632}',
      '@media(prefers-reduced-motion:reduce){.pd-env{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function snailSvg() {
    return '<svg viewBox="0 0 86 70">' +
      '<ellipse cx="44" cy="64" rx="30" ry="5" fill="rgba(60,80,60,.2)"/>' +
      '<path d="M10,58 C6,50 14,44 24,44 L62,44 C72,44 78,50 76,58 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<path d="M70,46 C76,38 80,34 82,30" fill="none" stroke="#5A4632" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M62,46 C66,38 68,34 70,30" fill="none" stroke="#5A4632" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="82" cy="28" r="4" fill="#FFF6E9" stroke="#5A4632" stroke-width="2.6"/>' +
      '<circle cx="70" cy="28" r="4" fill="#FFF6E9" stroke="#5A4632" stroke-width="2.6"/>' +
      '<circle cx="83" cy="28" r="1.6" fill="#5A4632"/><circle cx="71" cy="28" r="1.6" fill="#5A4632"/>' +
      '<path d="M74,54 q4,3 8,0" fill="none" stroke="#5A4632" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="38" cy="36" r="24" fill="#FFB88A" stroke="#5A4632" stroke-width="3.4"/>' +
      '<path d="M38,36 C38,24 50,22 52,32 C54,44 40,48 32,42 C22,34 26,18 40,16 C56,14 64,28 60,42"' +
      ' fill="none" stroke="#D97E3B" stroke-width="3.4" stroke-linecap="round"/>' +
      '<circle cx="30" cy="26" r="4" fill="#FFE4BF" opacity=".8"/>' +
      '</svg>';
  }

  function envSvg() {
    return '<svg viewBox="0 0 52 44">' +
      '<rect x="3" y="6" width="46" height="32" rx="5" fill="#FFF6E9" stroke="#5A4632" stroke-width="3"/>' +
      '<path d="M3,10 L26,26 L49,10" fill="none" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="26" cy="30" r="6" fill="#E8836B" stroke="#5A4632" stroke-width="2.4"/>' +
      '<path d="M23,30 h6 M26,27 v6" stroke="#FFF6E9" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';
  }

  function floorY() {
    if (PD.garden && PD.garden.isInside()) { return 0.92; }
    if (PD.roomBath && PD.roomBath.isInside()) { return 0.95; }
    if (PD.roomPlay && PD.roomPlay.isInside()) { return 0.93; }
    if (PD.roomBedroom && PD.roomBedroom.isInside()) { return 0.94; }
    if (PD.world) { return PD.world.project(0, 0.10).top / 100; }
    return 0.92;
  }

  function spawn() {
    var el = document.getElementById('scene');
    if (!el) { return; }
    css();
    host = el;
    if (!snail) {
      snail = document.createElement('div');
      snail.className = 'pd-snail';
      snail.setAttribute('role', 'button');
      snail.setAttribute('tabindex', '0');
      snail.setAttribute('aria-label', 'Улитка Уля с письмом');
      snail.innerHTML = snailSvg();
      host.appendChild(snail);
      on(snail, 'pointerdown', function (e) { e.stopPropagation(); tap(); });
      on(snail, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    }
    if (!env) {
      env = document.createElement('div');
      env.className = 'pd-env';
      env.setAttribute('role', 'button');
      env.setAttribute('tabindex', '0');
      env.setAttribute('aria-label', 'Открыть письмо');
      env.innerHTML = envSvg();
      env.style.display = 'none';
      host.appendChild(env);
      on(env, 'pointerdown', function (e) { e.stopPropagation(); openLetter(); });
      on(env, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLetter(); } });
    }
    x = -0.12; t = 0; wait = 0; bob = 0;
    y = floorY();
    mode = 'in';
    if (!unread) { unread = LETTERS[Math.floor(Math.random() * LETTERS.length)]; }
    say(pick(HELLO), 2.6);
    if (face) { face.setMood('curious', 2.6); }
    if (core) { core.emit('guest:arrive', {}); }
  }

  function despawn() {
    if (snail && snail.parentNode) { snail.parentNode.removeChild(snail); }
    if (env && env.parentNode) { env.parentNode.removeChild(env); }
    for (var i = 0; i < trail.length; i++) { if (trail[i].el.parentNode) { trail[i].el.parentNode.removeChild(trail[i].el); } }
    trail = []; snail = null; env = null; host = null;
    mode = 'away';
    nextAt = played() + rnd(240, 420);
  }

  function slime() {
    if (!host || reduced || quiet) { return; }
    if (trail.length > 16) {
      var o = trail.shift();
      if (o.el.parentNode) { o.el.parentNode.removeChild(o.el); }
    }
    var e = document.createElement('div');
    e.className = 'pd-slime';
    e.style.width = rnd(10, 18).toFixed(0) + 'px';
    e.style.left = (x * 100) + '%';
    e.style.top = (y * 100) + '%';
    host.appendChild(e);
    trail.push({ el: e, life: 3.2 });
  }

  function tap() {
    if (mode === 'wait') { openLetter(); return; }
    if (face) { face.setMood('curious', 1.8); }
    say('Ползёт… подожди немножко', 2.0);
  }

  function openLetter() {
    if (!unread) { return; }
    ov = document.getElementById('ovLetter');
    if (!ov) { ov = document.createElement('div'); ov.id = 'ovLetter'; document.body.appendChild(ov); }
    css();
    ov.innerHTML =
      '<div class="pd-lt" role="dialog" aria-modal="true" aria-label="Письмо от улитки">' +
      '<div class="pd-seal">🐌</div>' +
      '<h2>' + unread.t + '</h2>' +
      '<p>' + unread.b + '</p>' +
      '<div class="pd-gift">' + GIFT[unread.g] + '</div>' +
      '<div class="pd-sign">С теплом, улитка Уля. Ползла мимо забора.</div>' +
      '<button class="pd-ltgo" id="pdLtOk" type="button">Спасибо, Уля!</button>' +
      '<button class="pd-ltskip" id="pdLtLater" type="button">Прочитаю потом</button>' +
      '</div>';
    ov.hidden = false;
    ov.classList.add('on');
    offAll();
    on(ov.querySelector('#pdLtOk'), 'click', accept);
    on(ov.querySelector('#pdLtLater'), 'click', closeLetter);
    on(ov, 'keydown', function (e) { if (e.key === 'Escape') { closeLetter(); } });
    var b = ov.querySelector('#pdLtOk');
    if (b) { b.focus({ preventScroll: true }); }
    if (core) { core.emit('guest:letter', { title: unread.t }); }
  }

  function closeLetter() {
    if (ov) { ov.classList.remove('on'); ov.hidden = true; ov.innerHTML = ''; }
    offAll();
    if (snail) {
      on(snail, 'pointerdown', function (e) { e.stopPropagation(); tap(); });
      on(snail, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    }
    if (env) {
      on(env, 'pointerdown', function (e) { e.stopPropagation(); openLetter(); });
      on(env, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLetter(); } });
    }
  }

  function accept() {
    var g = unread ? unread.g : 'fun';
    if (state) {
      if (g === 'flower') { state.addFlower(1); }
      else if (g === 'fun') { state.add('fun', 18); }
      else if (g === 'bond') { state.add('energy', 6); state.care(); }
      else { state.add('fun', 10); state.care(); }
      state.care();
    }
    delivered++;
    if (core) { core.emit('guest:gift', { gift: g, delivered: delivered }); }
    unread = null;
    closeLetter();
    if (fx && snail) { fx.burstAt(snail, 'heart', 5); fx.burstAt(snail, 'star', 4); }
    if (face) { face.setMood('happy', 2.6); }
    say(pick(BYE), 2.4);
    mode = 'out'; t = 0;
    if (env) { env.style.display = 'none'; }
  }

  function step(dt, now) {
    if (mode === 'away' || !snail || !host) { return; }
    if (!snail.parentNode) { despawn(); return; }
    y = floorY();
    t += dt;

    if (mode === 'in') {
      x += dt * 0.045;
      if (Math.random() < dt * 3.2) { slime(); }
      if (x >= 0.40) { x = 0.40; mode = 'wait'; wait = 0; if (env) { env.style.display = ''; } say('Мне письмо! Открой конверт', 3.0); }
    } else if (mode === 'wait') {
      wait += dt;
      if (wait > 55) { mode = 'out'; t = 0; if (env) { env.style.display = 'none'; } say('Подожду до следующего раза…', 2.6); }
        } else if (mode === 'out') {
      x -= dt * 0.05;
      if (Math.random() < dt * 3.2) { slime(); }
      if (x < -0.16) { despawn(); return; }
    }
    bob = reduced ? 0 : Math.sin(now * 3.4) * 1.6;
    snail.style.left = (x * 100) + '%';
    snail.style.top = (y * 100) + '%';
    snail.style.transform = 'translateY(' + bob.toFixed(1) + 'px) scaleX(' + (mode === 'out' ? -1 : 1) + ')';
    if (env && env.style.display !== 'none') {
      env.style.left = (x * 100) + '%';
      env.style.top = ((y * 100) - 9) + '%';
    }
    for (var i = trail.length - 1; i >= 0; i--) {
      var s = trail[i];
      s.life -= dt;
      if (s.life <= 0) {
        if (s.el.parentNode) { s.el.parentNode.removeChild(s.el); }
        trail.splice(i, 1); continue;
      }
      s.el.style.opacity = (s.life / 3.2 * 0.7).toFixed(2);
    }
    if (face && mode !== 'out') { face.lookAt(x, y - 0.06); }
    if (PD.brain && PD.brain.notice && mode === 'in') { PD.brain.notice(x, 0.12); }
  }

  function watch() {
    if (mode !== 'away' || !inGame() || blocked()) { return; }
    if (!nextAt) { nextAt = played() + rnd(75, 130); return; }
    if (played() >= nextAt) { spawn(); }
  }

  function rehost() {
    if (mode === 'away') { return; }
    var el = document.getElementById('scene');
    if (!el) { despawn(); return; }
    if (snail && snail.parentNode !== el) {
      el.appendChild(snail);
      if (env) { el.appendChild(env); }
      host = el;
      for (var i = 0; i < trail.length; i++) { if (trail[i].el.parentNode) { trail[i].el.parentNode.removeChild(trail[i].el); } }
      trail = [];
    }
  }

  if (core) {
    core.ready(function () { nextAt = played() + rnd(75, 130); });
    core.on('room:enter', rehost);
    core.on('room:ready', rehost);
    core.on('reset', function () { despawn(); unread = null; delivered = 0; nextAt = played() + rnd(75, 130); });
    core.on('destroyed', function () {
      closeLetter(); despawn();
      if (frameId) { core.offFrame(frameId); frameId = 0; }
      if (watchId) { core.offFrame(watchId); watchId = 0; }
    });
    frameId = core.onFrame(step);
    watchId = core.onFrame(watch);
  }

  PD.guest = {
    summon: function () { if (mode === 'away' && inGame()) { spawn(); return true; } return false; },
    openLetter: openLetter,
    setQuiet: function (v) { quiet = !!v; },
    stats: function () {
      return { mode: mode, x: +x.toFixed(2), delivered: delivered,
        unread: unread ? unread.t : null, nextIn: nextAt ? Math.max(0, Math.round(nextAt - played())) : null,
        trail: trail.length };
    }
  };
})();