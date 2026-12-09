/* ============================================================
   Пушистый Друг · pd_room_play.js
   Игровая. Выброса в кухню больше нет. Кот наигрывается, лежит
   довольный, говорит об этом и подсвечивает дверь кухни —
   уходит игрок, а не таймер. Награды снижены, насыщение видно.
   Пока идёт мини-игра, подсказка и выход комнаты спрятаны.
   ============================================================ */
(function () {
  'use strict';
  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, rig = PD.rig, face = PD.face,
      fx = PD.particles, state = PD.state;

  var host = null, n = {}, inside = false, watchId = 0, frameId = 0;
  var pending = false, quiet = false, lastSay = '', games = {}, active = null, binds = [];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);

  var cat = { x: 0.5, act: 'idle', t: 0, dur: 0, spd: 0, phase: 0, cool: 1.2, pounces: 0, tx: 0.5, from: 0.5, to: 0.5 };
  var feather = { a: 0.22, v: 0, held: false, len: 0.46, ax: 0.60 };
  var ball = { x: 0.22, vx: 0, held: false, rot: 0 };
  var full = false, fullT = 0;

  var SAY = {
    ask: ['Поиграем в игровой?', 'Хочу побегать! Пойдём?', 'Скучно… пойдём играть?'],
    feather: ['Поймаю перо!', 'Ох… качается…', 'Тихо-тихо…'],
    got: ['Поймал!', 'Хи-хи!', 'Ещё разок!'],
    ball: ['Клубок мой!', 'Догоню!'],
    full: ['Наигрался… муррр. Пойдём в кухню?', 'Ух, наигрался! Дверь в кухню светится', 'Всё, наигрался. Пойдём обратно?'],
    hi: ['Здесь игрушки!', 'М-м, перо!']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8); return v; }
  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function say(t, h) {
    if (!n.bub) { return; }
    lastSay = t; n.bub.textContent = t; n.bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (n.bub) { n.bub.classList.remove('on'); } }, (h || 3.2) * 1000); }
  }
  function emit(k, d) { if (core) { core.emit(k, d); } }

  function css() {
    if (document.getElementById('pd-play-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-play-css';
    s.textContent = [
      '.pd-play{position:relative;width:100%;height:clamp(400px,66vh,500px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#FFF8EC,#FFF1DC 54%,#FBE6CC);',
      'box-shadow:0 16px 38px rgba(90,70,50,.18),inset 0 2px 0 #fff;touch-action:none;user-select:none}',
      '.pd-pwall{position:absolute;left:0;right:0;top:0;height:68%;background:repeating-linear-gradient(90deg,rgba(255,184,138,.16) 0 16px,transparent 16px 40px)}',
      '.pd-pfloor{position:absolute;left:0;right:0;top:68%;bottom:0;background:linear-gradient(180deg,#F0DDBF,#E6D0AC);border-top:3px solid #5A4632}',
      '.pd-prug{position:absolute;left:50%;bottom:5%;transform:translateX(-50%);width:74%;height:30%;border-radius:50%;',
      'background:radial-gradient(ellipse at 50% 40%,#FFE1E7,#FFD3DC 62%,#F2B6C4);border:3px solid #5A4632;opacity:.9;z-index:2}',
      '.pd-pwin{position:absolute;top:7%;left:6%;width:22%;max-width:100px;aspect-ratio:1.1/1;background:linear-gradient(180deg,#CFE6F7,#BFD9F2);',
      'border:6px solid #fff;border-radius:14px;box-shadow:0 0 0 3px #5A4632;overflow:hidden;z-index:2}',
      '.pd-pwin i{position:absolute;left:0;right:0;bottom:0;height:28%;background:#8FC98A;display:block}',
      '.pd-pwin u{position:absolute;top:14%;right:18%;width:26%;aspect-ratio:1;border-radius:50%;background:#FFD98E;display:block}',
      '.pd-basket{position:absolute;right:5%;bottom:9%;width:70px;height:50px;background:linear-gradient(180deg,#E7C79A,#D2A972);',
      'border:3px solid #5A4632;border-radius:8px 8px 16px 16px;z-index:3}',
      '.pd-blocks{position:absolute;left:5%;bottom:10%;z-index:3;display:flex;gap:4px;align-items:flex-end}',
      '.pd-blocks i{display:block;width:19px;height:19px;border:3px solid #5A4632;border-radius:5px}',
      '.pd-feather{position:absolute;top:3%;width:6px;transform-origin:50% 0;z-index:7;cursor:grab;touch-action:none}',
      '.pd-feather.grab{cursor:grabbing}',
      '.pd-feather .str{position:absolute;left:2px;top:0;width:2px;background:rgba(90,70,50,.55)}',
      '.pd-feather .tip{position:absolute;left:-27px;width:60px;height:60px;display:grid;place-items:center}',
      '.pd-feather .tip:before{content:"";position:absolute;width:15px;height:36px;border-radius:8px 8px 4px 4px;',
      'background:linear-gradient(180deg,#FF4FA3,#FFC61A);border:2.5px solid #5A4632;transform:rotate(8deg)}',
      '.pd-feather .tip:after{content:"";position:absolute;top:28px;width:11px;height:17px;border-radius:0 0 6px 6px;',
      'background:#35C6E8;border:2.5px solid #5A4632}',
      '.pd-pball{position:absolute;bottom:7%;width:76px;height:76px;margin-left:-38px;display:grid;place-items:center;cursor:grab;z-index:6;touch-action:none}',
      '.pd-pball i{display:block;width:44px;height:44px;border-radius:50%;border:3px solid #5A4632;',
      'background:radial-gradient(circle at 33% 28%,#FFE0C4,#FFB88A 58%,#E08A54)}',
      '.pd-ppet{position:absolute;bottom:8%;width:clamp(126px,42%,182px);transform-origin:50% 100%;z-index:5;cursor:pointer}',
      '.pd-ppet svg{display:block;width:100%;overflow:visible}',
      '.pd-psh{position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);width:66%;height:12px;border-radius:50%;background:rgba(90,70,50,.2);filter:blur(3px);z-index:-1}',
      '.pd-nest{position:absolute;top:7%;right:5%;display:flex;flex-direction:column;gap:8px;z-index:9}',
      '.pd-slot{width:72px;height:72px;border-radius:18px;border:3px solid #5A4632;background:rgba(255,255,255,.94);',
      'display:grid;place-items:center;cursor:pointer;font-size:24px;box-shadow:0 4px 0 rgba(90,70,50,.14);position:relative}',
      '.pd-slot b{position:absolute;bottom:4px;font:900 8.5px/1 "Trebuchet MS",sans-serif;color:#8A7256}',
      '.pd-exit{position:absolute;left:50%;bottom:4px;transform:translateX(-50%);z-index:410;min-height:36px;padding:7px 15px;',
      'border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-stage{position:absolute;inset:0;z-index:20;display:none}',
      '.pd-stage.on{display:block}',
      '.pd-phint{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:400;padding:6px 13px;border-radius:99px;',
      'background:rgba(255,255,255,.94);border:2px solid #FFD3DC;font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#5A4632;white-space:nowrap}',
      '.pd-fullbar{position:absolute;left:50%;top:44px;transform:translateX(-50%);z-index:400;display:none;',
      'padding:6px 14px;border-radius:99px;background:linear-gradient(180deg,#FFEFC9,#FFD98E);border:2px solid #D97E3B;',
      'font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#5A4632;white-space:nowrap;box-shadow:0 4px 12px rgba(217,126,59,.3)}',
      '.pd-fullbar.on{display:block;animation:pdfull 2.2s ease-in-out infinite}',
      '@keyframes pdfull{0%,100%{transform:translateX(-50%) scale(1)}50%{transform:translateX(-50%) scale(1.04)}}',
      '.pd-dr.invite{animation:pdinvite 1.3s ease-in-out infinite}',
      '@keyframes pdinvite{0%,100%{box-shadow:0 0 0 0 rgba(242,166,90,.8),inset 0 -6px 0 rgba(90,70,50,.13)}',
      '55%{box-shadow:0 0 0 12px rgba(242,166,90,0),inset 0 -6px 0 rgba(90,70,50,.13)}}',
      '.pd-ask{animation:pdpass 1.5s ease-in-out infinite;border-radius:20px}',
      '@keyframes pdpass{0%,100%{box-shadow:0 0 0 0 rgba(242,166,90,.75)}55%{box-shadow:0 0 0 15px rgba(242,166,90,0)}}'
    ].join('');
    document.head.appendChild(s);
  }

  function markup() {
    return [
      '<div class="pd-pwall"></div><div class="pd-pfloor"></div><div class="pd-prug"></div>',
      '<div class="pd-pwin"><u></u><i></i></div><div class="pd-basket"></div>',
      '<div class="pd-blocks"><i style="background:#CDE8D5"></i><i style="background:#FFD98E;height:27px"></i><i style="background:#BFD9F2"></i></div>',
      '<div class="pd-feather" id="pdFeather"><div class="str"></div><div class="tip"></div></div>',
      '<div class="pd-pball" id="pdPBall"><i></i></div>',
      '<div class="pd-ppet" id="pdPPet" role="button" tabindex="0" aria-label="Рыжик"><div class="pd-psh"></div><svg id="pdPCat" aria-hidden="true"></svg></div>',
      '<div class="pd-nest" id="pdNest"></div>',
      '<div class="pd-bub" id="pdPBub" role="status" aria-live="polite"></div>',
      '<div class="pd-phint" id="pdPHint">Води перо пальцем — кот прыгнет</div>',
      '<div class="pd-fullbar" id="pdFull">Наигрался — дверь в кухню светится</div>',
      '<div class="pd-stage" id="pdStage"></div>',
      '<button class="pd-exit" id="pdExit" type="button">← Обратно в комнату</button>'
    ].join('');
  }

  function nest() {
    n.nest.innerHTML = '';
    Object.keys(games).forEach(function (id) {
      var g = games[id];
      var b = document.createElement('div');
      b.className = 'pd-slot';
      b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0');
      b.setAttribute('aria-label', g.title);
      b.innerHTML = '<span>' + g.icon + '</span><b>' + g.title + '</b>';
      on(b, 'pointerdown', function (e) { e.stopPropagation(); startGame(id); });
      on(b, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startGame(id); } });
      n.nest.appendChild(b);
    });
  }

  function chrome(show) {
    if (n.hint) { n.hint.style.display = show ? '' : 'none'; }
    if (n.exit) { n.exit.style.display = show ? '' : 'none'; }
    if (n.nest) { n.nest.style.display = show ? '' : 'none'; }
    if (n.fullbar) { n.fullbar.style.display = show && full ? 'block' : 'none'; }
  }

  function startGame(id) {
    var g = games[id];
    if (!g || active) { return; }
    active = id;
    chrome(false);
    n.stage.classList.add('on');
    g.start(n.stage, function (score) {
      if (g.stop) { g.stop(); }
      n.stage.classList.remove('on');
      n.stage.innerHTML = '';
      active = null;
      chrome(true);
      if (state) { state.add('fun', 8 + Math.min(10, (score || 0))); state.care(); }
      if (face) { face.setMood('happy', 2.4); }
      if (fx && n.pet) { fx.burstAt(n.pet, 'star', 4); }
      say('Здорово! Ещё?', 2.4);
      checkFull();
    });
  }

  function featherTip() {
    var h = host.clientHeight, w = host.clientWidth, len = feather.len * h;
    return { x: feather.ax + Math.sin(feather.a) * len / w, y: 0.03 + Math.cos(feather.a) * len / h };
  }

  function place() {
    if (!n.pet) { return; }
    n.pet.style.left = (cat.x * 100) + '%';
    n.pet.style.transform = 'translateX(-50%)';
    var len = feather.len * host.clientHeight;
    n.feather.style.left = (feather.ax * 100) + '%';
    n.feather.style.height = len + 'px';
    n.feather.style.transform = 'rotate(' + (feather.a * 57.3).toFixed(2) + 'deg)';
    n.feather.querySelector('.str').style.height = (len - 26) + 'px';
    n.feather.querySelector('.tip').style.top = (len - 32) + 'px';
    n.ball.style.left = (ball.x * 100) + '%';
    n.ball.firstChild.style.transform = 'rotate(' + ball.rot.toFixed(1) + 'deg)';
  }

  function pounce(tx) {
    cat.act = 'pounce'; cat.t = 0; cat.dur = 0.5;
    cat.from = cat.x; cat.to = clamp(tx, 0.12, 0.88);
    if (face) { face.setMood('playful'); }
    if (fx && n.pet) { fx.burstAt(n.pet, 'dust', 5); }
    say(pick(SAY.got), 1.4);
  }

  /* насыщение видно: кот ложится, плашка горит, дверь кухни пульсирует */
  function setFull(v) {
    full = v;
    if (n.fullbar) { n.fullbar.classList.toggle('on', v && !active); }
    var door = document.querySelector('.pd-dr[data-id="kitchen"]');
    if (door) { door.classList.toggle('invite', v); }
    if (v) {
      cat.act = 'rest'; cat.t = 0;
      if (face) { face.setMood('content'); }
      if (rig) { rig.pose({ rx: 10, ry: 15, sx: 1.08, sy: 0.88, pl: -24, plY: 7, pr: 26, prY: 7, hl: -20, hrr: 20, tr: -12 }); }
      say(pick(SAY.full), 4.0);
      emit('play:full', {});
    } else if (cat.act === 'rest') {
      cat.act = 'idle'; cat.cool = rnd(0.8, 1.6);
      if (face) { face.setMood('idle'); }
    }
  }
  function checkFull() {
    if (!state) { return; }
    var f = state.need('fun');
    if (!full && f > 92) { setFull(true); }
    else if (full && f < 78) { setFull(false); }
  }

  function step(dt, now) {
    if (!inside || active) { return; }
    if (!feather.held) {
      feather.v += -Math.sin(feather.a) * 5.2 * dt;
      feather.v *= Math.pow(0.55, dt);
      feather.a += feather.v * dt;
    }
    if (!ball.held) {
      ball.x = clamp(ball.x + ball.vx * dt, 0.08, 0.92);
      if (ball.x <= 0.08 || ball.x >= 0.92) { ball.vx = -ball.vx * 0.6; }
      ball.vx *= Math.pow(0.32, dt);
      if (Math.abs(ball.vx) < 0.004) { ball.vx = 0; }
      ball.rot += ball.vx * dt * 800;
    }
    var tip = featherTip();
    if (face && cat.act !== 'rest') { face.lookAt(tip.x, tip.y); face.excite(dt * 0.4); }
    if (rig && cat.act === 'idle') {
      var dx = clamp((tip.x - cat.x) * 44, -16, 16);
      rig.pose({ hx: dx, hr: dx * 0.6, hy: clamp((tip.y - 0.6) * 30, -12, 6), el: -12, er: -12, tt: 4 });
    }
    cat.t += dt;
    if (cat.cool > 0) { cat.cool -= dt; }
    fullT += dt;
    if (fullT > 1) { fullT = 0; checkFull(); }

    if (cat.act === 'rest') {
      if (rig) { rig.pose({ ry: 15 + Math.sin(now * 1.6) * 1.6, sy: 0.88 + Math.sin(now * 1.6) * 0.015, tr: -12 + Math.sin(now * 1.1) * 5 }); }
    } else if (cat.act === 'idle') {
      if (rig) { rig.pose({ ry: Math.sin(now * 1.4) * 1.6, sx: 1, sy: 1, rx: 0, pl: 0, pr: 0, plY: 0, prY: 0, hl: 0, hrr: 0 }); }
      var near = Math.abs(tip.x - cat.x) < 0.20 && tip.y > 0.32;
      if (cat.cool <= 0 && !full) {
        if (near) {
          cat.act = 'crouch'; cat.t = 0; cat.dur = rnd(0.7, 1.0); cat.tx = tip.x;
          if (face) { face.setMood('hunting'); }
          if (Math.random() < 0.5) { say(pick(SAY.feather), 1.6); }
        } else if (Math.abs(ball.vx) > 0.08) {
          cat.act = 'run'; cat.t = 0; cat.tx = clamp(ball.x - 0.07, 0.12, 0.88);
          if (Math.random() < 0.4) { say(pick(SAY.ball), 1.4); }
        }
      }
    } else if (cat.act === 'crouch') {
      if (rig) { rig.pose({ sy: 0.86, ry: 8, rx: Math.sin(now * 20) * 4, pl: -8, pr: 8, tt: 8 }); }
      if (cat.t >= cat.dur) { pounce(cat.tx); }
    } else if (cat.act === 'pounce') {
      var u = clamp(cat.t / cat.dur, 0, 1);
      cat.x = cat.from + (cat.to - cat.from) * u;
      if (rig) { rig.pose({ ry: -Math.sin(u * Math.PI) * 36, sy: 1.07, sx: 0.95, pl: -44, plY: -15, pr: -44, prY: -15, hl: 26, hrr: 26, tr: -18, tt: 0 }); }
      if (u >= 1) {
        cat.act = 'land'; cat.t = 0; cat.dur = 0.8; cat.pounces++;
        feather.v += rnd(-1.8, 1.8);
        if (state) { state.add('fun', 4); state.care(); }
        if (fx && n.pet) { fx.burstAt(n.pet, 'star', 3); }
        checkFull();
      }
    } else if (cat.act === 'land') {
      if (rig) { rig.pose({ sy: 0.95, ry: 3, pl: -8, pr: 8 }); }
      if (cat.t >= cat.dur) { cat.act = 'idle'; cat.cool = rnd(0.8, 2.0); if (face) { face.setMood('idle'); } }
    } else if (cat.act === 'run') {
      var d = cat.tx - cat.x, dist = Math.abs(d);
      if (dist < 0.02) {
        ball.vx = (d > 0 ? 1 : -1) * rnd(0.4, 0.7);
        cat.act = 'land'; cat.t = 0; cat.dur = 0.6;
        if (state) { state.add('fun', 3); }
        checkFull();
      } else {
        cat.spd += (0.42 - cat.spd) * (1 - Math.pow(0.005, dt));
        cat.x += Math.sign(d) * Math.min(cat.spd * dt, dist);
        cat.phase += dt * (6 + cat.spd * 34);
        var a = Math.sin(cat.phase), b = Math.sin(cat.phase + Math.PI);
        if (rig) { rig.pose({ ry: -Math.abs(Math.sin(cat.phase * 2)) * 4.4, lean: Math.sign(d) * 4,
          pl: a * 24, plY: -Math.max(0, a) * 8, pr: b * 24, prY: -Math.max(0, b) * 8, hl: b * 26, hrr: a * 26 }); }
      }
    }
    place();
  }

  function bindDrag(el, obj, kind) {
    function move(e) {
      if (!obj.held) { return; }
      var r = host.getBoundingClientRect();
      var x = clamp((e.clientX - r.left) / r.width, 0.05, 0.95);
      if (kind === 'feather') { feather.a = clamp((x - feather.ax) * 2.2, -0.95, 0.95); feather.v = 0; }
      else { ball.vx = (x - ball.x) * 12; ball.x = x; }
      if (full) { setFull(false); }
    }
    on(el, 'pointerdown', function (e) {
      e.stopPropagation(); obj.held = true; el.classList.add('grab');
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      if (full) { setFull(false); }
      move(e);
    });
    on(el, 'pointermove', move);
    on(el, 'pointerup', function (e) { e.stopPropagation(); obj.held = false; el.classList.remove('grab'); });
    on(el, 'pointercancel', function () { obj.held = false; el.classList.remove('grab'); });
  }

  function enter() {
    var el = document.getElementById('scene');
    if (!el || inside) { return; }
    pending = false;
    if (PD.roomKitchen) { PD.roomKitchen.destroy(); }
    host = el; css();
    host.classList.remove('pd-room', 'night', 'pd-bath', 'pd-bed');
    host.classList.add('pd-play');
    host.innerHTML = markup();
    n = { pet: host.querySelector('#pdPPet'), cat: host.querySelector('#pdPCat'),
          feather: host.querySelector('#pdFeather'), ball: host.querySelector('#pdPBall'),
          nest: host.querySelector('#pdNest'), bub: host.querySelector('#pdPBub'),
          hint: host.querySelector('#pdPHint'), stage: host.querySelector('#pdStage'),
          fullbar: host.querySelector('#pdFull'), exit: host.querySelector('#pdExit') };
    inside = true; full = false; fullT = 0;
    cat.x = 0.5; cat.act = 'idle'; cat.cool = 1.0; cat.pounces = 0;
    feather.a = 0.24; feather.v = 0; ball.x = 0.22; ball.vx = 0;
    if (fx) { fx.attach(host); }
    if (rig) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); rig.setMotion(reduced ? 0 : (quiet ? 0.35 : 1)); }
    nest(); chrome(true);
    bindDrag(n.feather, feather, 'feather');
    bindDrag(n.ball, ball, 'ball');
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (full) { setFull(false); say('Ладно, ещё немножко!', 2.2); return; }
      if (face) { face.setMood('affection', 2); }
      say('Муррр… ещё перо!', 2);
      if (fx) { fx.burstAt(n.pet, 'heart', 3); }
    });
    on(n.exit, 'pointerdown', function (e) { e.stopPropagation(); leave(); });
    if (!frameId) { frameId = core.onFrame(step); }
    place();
    say(pick(SAY.hi), 2.4);
    emit('room:enter', { room: 'play' });
  }

  function leave() {
    if (!inside) { return; }
    if (active && games[active] && games[active].stop) { games[active].stop(); }
    active = null;
    var door = document.querySelector('.pd-dr[data-id="kitchen"]');
    if (door) { door.classList.remove('invite'); }
    if (clock) { ['say'].forEach(clock.cancel); }
    if (frameId) { core.offFrame(frameId); frameId = 0; }
    offAll();
    if (rig) { rig.detach(); }
    if (fx) { fx.destroy(); }
    inside = false;
    var el = host;
    host.classList.remove('pd-play');
    host.innerHTML = '';
    n = {}; host = null;
    if (PD.roomKitchen) { PD.roomKitchen.attach(el); }
    emit('room:enter', { room: 'kitchen' });
  }

  function watch() {
    if (inside || !state || !PD.roomKitchen || !PD.roomKitchen.isBuilt()) { return; }
    if (!pending && state.isBored() && !state.isTired()) {
      pending = true;
      var b = document.getElementById('pdBub');
      if (b) { b.textContent = pick(SAY.ask); b.classList.add('on'); if (clock) { clock.after('say', function () { b.classList.remove('on'); }, 4200); } }
      var pet = document.getElementById('pdPet');
      if (pet) { pet.classList.add('pd-ask'); }
      if (clock) { clock.after('play:remind', function () { pending = false; }, 20000); }
    }
  }
  function onTap(e) {
    if (!pending || inside) { return; }
    var t = e.target;
    while (t && t !== document.body) {
      if (t.id === 'pdPet') {
        var pet = document.getElementById('pdPet');
        if (pet) { pet.classList.remove('pd-ask'); }
        if (clock) { clock.cancel('play:remind'); }
        enter(); return;
      }
      t = t.parentNode;
    }
  }

  if (core) {
    watchId = core.onFrame(watch);
    core.listen(document, 'pointerdown', onTap);
    core.on('destroyed', function () { if (inside) { leave(); } if (watchId) { core.offFrame(watchId); watchId = 0; } });
  }

  PD.roomPlay = {
    enter: enter, leave: leave,
    register: function (g) { if (!g || !g.id || !g.start) { return false; } games[g.id] = g; if (inside) { nest(); } return true; },
    setQuiet: function (v) { quiet = !!v; },
    isInside: function () { return inside; },
    stats: function () { return { pounces: cat.pounces, act: cat.act, full: full, games: Object.keys(games), active: active }; }
  };
})();