/* ============================================================
   Пушистый Друг · pd_garden.js
   Поляна за окном. Вход — тап по окну кухни. Лейка водится
   пальцем, бутоны раскрываются, цветы идут в счёт дома.
   Кот живёт сам: бродит, нюхает, умывается, валяется, прыгает
   за бабочкой и провожает лейку головой. Не зависит от того,
   раскрыты цветы или нет. Комнаты не переписываются.
   ============================================================ */
(function () {
  'use strict';

  var PD = window.PD || (window.PD = {});
  var core = PD.core, clock = PD.clock, state = PD.state, rig = PD.rig,
      face = PD.face, fx = PD.particles;

  var host = null, n = {}, inside = false, frameId = 0, gateId = 0, binds = [];
  var flowers = [], can = { x: 0.2, y: 0.58, held: false }, drops = [];
  var cat = { x: 0.5, act: 'idle', t: 0, dur: 0, tx: 0.5, from: 0.5, spd: 0, phase: 0,
              cool: 0.8, target: null, stepAt: 0, side: 1 };
  var bf = { x: 0.5, y: 0.3, dodge: 0 };
  var headX = 0, headY = 0, earX = 0, lastSay = '', quiet = false, gate = null, hinted = false;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var PETALS = ['#FF4FA3', '#FFC61A', '#FFB88A', '#BFD9F2', '#FFD3DC', '#8FC98A'];

  var SAY = {
    hi: ['Поляна! Тут мои цветы', 'М-м, пахнет травой…'],
    water: ['Пей, цветочек!', 'Ой, растёт!', 'Лей ещё, мне нравится'],
    bloom: ['Раскрылся! Красота!', 'Ещё один цветок!', 'Муррр, цветёт!'],
    sniff: ['Как пахнет…', 'М-м…', 'А этот ещё спит'],
    roll: ['Трава щекочет!', 'Хи-хи, хорошо!', 'Поваляюсь немножко'],
    groom: ['Умоюсь…', 'Лапка мягкая'],
    bfly: ['Поймаю!', 'Прыг!', 'Ой, улетела…'],
    can: ['Лейка! Я помогу', 'Поливай, я смотрю']
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pick(a) { var v, i = 0; do { v = a[Math.floor(Math.random() * a.length)]; i++; } while (v === lastSay && i < 8); return v; }
  function on(t, e, f) { if (!t) { return; } t.addEventListener(e, f, false); binds.push([t, e, f]); }
  function offAll() { for (var i = 0; i < binds.length; i++) { try { binds[i][0].removeEventListener(binds[i][1], binds[i][2]); } catch (e) {} } binds.length = 0; }
  function say(t, h) {
    if (!n.bub) { return; }
    lastSay = t; n.bub.textContent = t; n.bub.classList.add('on');
    if (clock) { clock.after('say', function () { if (n.bub) { n.bub.classList.remove('on'); } }, (h || 2.4) * 1000); }
  }

  function css() {
    if (document.getElementById('pd-garden-css')) { return; }
    var s = document.createElement('style');
    s.id = 'pd-garden-css';
    s.textContent = [
      '.pd-gd{position:relative;width:100%;height:clamp(400px,66vh,500px);border-radius:26px;overflow:hidden;',
      'border:3px solid #5A4632;background:linear-gradient(180deg,#DCEEFB 0%,#CFE6F7 34%,#BFD9F2 46%);',
      'box-shadow:0 16px 38px rgba(70,90,110,.2),inset 0 2px 0 #fff;touch-action:none;user-select:none}',
      '.pd-gsun{position:absolute;top:7%;right:9%;width:64px;height:64px;border-radius:50%;',
      'background:radial-gradient(circle at 36% 32%,#FFF3D0,#FFD98E 62%,#F7B75C);box-shadow:0 0 34px rgba(255,217,142,.85)}',
      '.pd-gcl{position:absolute;background:#fff;border-radius:24px;opacity:.92}',
      '.pd-gcl.a{width:34%;height:11%;top:14%;left:-36%;animation:gdr 38s linear infinite}',
      '.pd-gcl.b{width:24%;height:9%;top:26%;left:-26%;animation:gdr 52s linear infinite 11s}',
      '@keyframes gdr{to{transform:translateX(420%)}}',
      '.pd-hill{position:absolute;left:-6%;right:-6%;top:38%;height:22%;border-radius:50% 50% 0 0;',
      'background:linear-gradient(180deg,#A8D08C,#8FC98A);border-top:3px solid #5A4632}',
      '.pd-hill.far{top:33%;height:16%;background:linear-gradient(180deg,#C6E3B0,#A8D08C);opacity:.85;border:none}',
      '.pd-grass{position:absolute;left:0;right:0;top:46%;bottom:0;background:linear-gradient(180deg,#8FC98A,#6FB56C)}',
      '.pd-grass:before{content:"";position:absolute;inset:0;opacity:.5;',
      'background:repeating-linear-gradient(96deg,rgba(60,110,60,.18) 0 2px,transparent 2px 13px)}',
      '.pd-fence{position:absolute;left:0;right:0;top:44%;height:26px;z-index:2;opacity:.9}',
      '.pd-fl{position:absolute;transform-origin:50% 100%;z-index:4;pointer-events:none;will-change:transform}',
      '.pd-fl svg{display:block;overflow:visible}',
      '.pd-gpet{position:absolute;bottom:9%;width:clamp(120px,38%,168px);transform-origin:50% 100%;z-index:5;cursor:pointer}',
      '.pd-gpet svg{display:block;width:100%;overflow:visible}',
      '.pd-gsh{position:absolute;bottom:-4px;left:50%;transform:translateX(-50%);width:64%;height:11px;border-radius:50%;',
      'background:rgba(40,70,40,.24);filter:blur(3px);z-index:-1}',
      '.pd-can{position:absolute;width:84px;height:84px;display:grid;place-items:center;cursor:grab;z-index:9;touch-action:none}',
      '.pd-can.grab{cursor:grabbing}',
      '.pd-can svg{display:block;overflow:visible;pointer-events:none}',
      '.pd-gdrop{position:absolute;width:4px;height:9px;border-radius:2px;pointer-events:none;z-index:8;',
      'background:linear-gradient(180deg,rgba(190,225,245,.95),rgba(120,180,220,.5))}',
      '.pd-gbfly{position:absolute;width:34px;height:26px;z-index:6;pointer-events:none}',
      '.pd-ghint{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:400;padding:6px 13px;border-radius:99px;',
      'background:rgba(255,255,255,.94);border:2px solid #8FC98A;font:900 11px/1.4 "Trebuchet MS",sans-serif;color:#3F6B3E;white-space:nowrap}',
      '.pd-gexit{position:absolute;left:50%;bottom:5px;transform:translateX(-50%);z-index:410;min-height:38px;padding:8px 16px;',
      'border-radius:99px;border:2px solid #E7D2B6;background:rgba(255,255,255,.94);color:#8A7256;font:900 11px "Trebuchet MS",sans-serif;cursor:pointer}',
      '.pd-gexit:hover{border-color:#F2A65A;color:#5A4632}',
      '.pd-winhit{position:absolute;z-index:8;cursor:pointer;border-radius:16px;border:none;background:transparent;padding:0}',
      '.pd-winhit:after{content:"🌿";position:absolute;right:-4px;bottom:-6px;font-size:15px;',
      'filter:drop-shadow(0 2px 3px rgba(90,70,50,.35));animation:gwp 2.4s ease-in-out infinite}',
      '@keyframes gwp{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.1)}}',
      '.pd-winhit:focus-visible{outline:3px dashed #D97E3B;outline-offset:2px}',
      '@media(prefers-reduced-motion:reduce){.pd-gcl,.pd-winhit:after{animation:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function flowerSvg(petal, open) {
    var s = 0.34 + open * 0.66;
    return '<svg viewBox="-24 -60 48 62" width="46" height="60">' +
      '<path d="M0,0 C-2,-18 2,-30 0,-40" fill="none" stroke="#4E8B4C" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M0,-16 C-11,-20 -14,-12 -3,-11 Z" fill="#8FC98A" stroke="#4E8B4C" stroke-width="2.4"/>' +
      '<path d="M0,-26 C11,-30 14,-22 3,-21 Z" fill="#8FC98A" stroke="#4E8B4C" stroke-width="2.4"/>' +
      '<g transform="translate(0 -42) scale(' + s.toFixed(3) + ')">' +
      [0, 60, 120, 180, 240, 300].map(function (a) {
        return '<ellipse cx="0" cy="-11" rx="7.5" ry="11" fill="' + petal + '" stroke="#5A4632" stroke-width="2.4" transform="rotate(' + a + ')"/>';
      }).join('') +
      '<circle cx="0" cy="0" r="6.5" fill="#FFD98E" stroke="#5A4632" stroke-width="2.4"/>' +
      '<circle cx="-2" cy="-2" r="2" fill="#FFF6E9" opacity=".8"/></g></svg>';
  }

  function canSvg() {
    return '<svg viewBox="0 0 70 60" width="62" height="54">' +
      '<path d="M14,24 L46,24 L44,52 L16,52 Z" fill="#CDE8D5" stroke="#5A4632" stroke-width="3.2" stroke-linejoin="round"/>' +
      '<path d="M46,28 L62,18 L64,23 L48,34 Z" fill="#BFD9F2" stroke="#5A4632" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M20,24 C22,12 40,12 42,24" fill="none" stroke="#5A4632" stroke-width="3.2" stroke-linecap="round"/>' +
      '<ellipse cx="30" cy="24" rx="16" ry="4.5" fill="#A9CFB6" stroke="#5A4632" stroke-width="2.6"/>' +
      '<path d="M20,34 L40,34" stroke="#8FB79E" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  function fenceSvg() {
    var p = '';
    for (var i = 0; i < 16; i++) {
      p += '<path d="M' + (i * 34 + 8) + ',26 L' + (i * 34 + 8) + ',6 L' + (i * 34 + 16) + ',0 L' + (i * 34 + 24) + ',6 L' + (i * 34 + 24) + ',26 Z" fill="#F3E3CE" stroke="#5A4632" stroke-width="2.4"/>';
    }
    return '<svg viewBox="0 0 540 28" width="100%" height="26" preserveAspectRatio="none">' + p +
      '<path d="M0,14 L540,14" stroke="#5A4632" stroke-width="2.4"/></svg>';
  }

  function markup() {
    return [
      '<div class="pd-gsun"></div><div class="pd-gcl a"></div><div class="pd-gcl b"></div>',
      '<div class="pd-hill far"></div><div class="pd-hill"></div>',
      '<div class="pd-grass"></div>',
      '<div class="pd-fence">' + fenceSvg() + '</div>',
      '<div id="pdFls"></div>',
      '<div class="pd-gbfly" id="pdGB"><svg viewBox="-20 -14 40 28"><g>' +
      '<path d="M0,-2 C-6,-13 -17,-12 -16,-4 C-15,2 -7,3 0,1 Z" fill="#FF4FA3" stroke="#5A4632" stroke-width="2"/>' +
      '<path d="M0,-2 C6,-13 17,-12 16,-4 C15,2 7,3 0,1 Z" fill="#FFC61A" stroke="#5A4632" stroke-width="2"/>' +
      '<ellipse cx="0" cy="0" rx="2" ry="6" fill="#5A4632"/></g></svg></div>',
      '<div class="pd-gpet" id="pdGPet" role="button" tabindex="0" aria-label="Рыжик на поляне"><div class="pd-gsh"></div><svg id="pdGCat" aria-hidden="true"></svg></div>',
      '<div class="pd-can" id="pdCan" role="button" tabindex="0" aria-label="Лейка">' + canSvg() + '</div>',
      '<div class="pd-bub" id="pdGBub" role="status" aria-live="polite"></div>',
      '<div class="pd-ghint" id="pdGHint">Води лейкой над бутонами — они раскроются</div>',
      '<button class="pd-gexit" id="pdGExit" type="button">← Обратно в домик</button>'
    ].join('');
  }

  function seed() {
    if (!n.fls) { return; }
    n.fls.innerHTML = '';
    flowers = [];
    var have = state ? state.get().flowers : 0;
    var total = Math.max(6, Math.min(12, have + 4));
    for (var i = 0; i < total; i++) {
      var el = document.createElement('div');
      el.className = 'pd-fl';
      n.fls.appendChild(el);
      var bloomed = i < have;
      flowers.push({
        el: el, x: clamp(0.08 + (i / total) * 0.84 + rnd(-0.02, 0.02), 0.06, 0.94),
        y: rnd(0.60, 0.86), petal: PETALS[i % PETALS.length],
        open: bloomed ? 1 : rnd(0.05, 0.22), water: 0, bloomed: bloomed, ph: rnd(0, 6.28)
      });
    }
    paintFlowers();
  }

  function paintFlowers() {
    for (var i = 0; i < flowers.length; i++) {
      var f = flowers[i];
      f.el.innerHTML = flowerSvg(f.petal, f.open);
      f.el.style.left = (f.x * 100) + '%';
      f.el.style.top = (f.y * 100) + '%';
      f.el.style.zIndex = String(4 + Math.round(f.y * 10));
    }
  }

  function water(px, py) {
    if (!host) { return; }
    var h = host.getBoundingClientRect();
    var lx = (px - h.left) / h.width, ly = (py - h.top) / h.height;
    var hit = false;
    for (var i = 0; i < flowers.length; i++) {
      var f = flowers[i];
      if (f.bloomed) { continue; }
      if (Math.abs(f.x - lx) < 0.07 && Math.abs(f.y - ly) < 0.13) {
        f.water = clamp(f.water + 0.035, 0, 1);
        f.open = clamp(0.1 + f.water * 0.9, 0, 1);
        f.el.innerHTML = flowerSvg(f.petal, f.open);
        hit = true;
        if (f.water >= 1) {
          f.bloomed = true; f.open = 1;
          f.el.innerHTML = flowerSvg(f.petal, 1);
          if (state) { state.addFlower(1); state.care(); state.add('fun', 6); }
          if (fx) { fx.burstAt(f.el, 'star', 4); }
          say(pick(SAY.bloom), 2.4);
          if (face) { face.setMood('happy', 2); }
          goWalk(f.x, 'sniff', f);
        }
      }
    }
    if (hit && Math.random() < 0.3) { say(pick(SAY.water), 1.6); }
    if (!reduced && Math.random() < 0.55) {
      var e = document.createElement('div');
      e.className = 'pd-gdrop';
      e.style.left = (lx * 100 + rnd(-1.4, 1.4)) + '%';
      host.appendChild(e);
      drops.push({ el: e, y: ly, v: rnd(0.8, 1.2), end: Math.min(0.93, ly + rnd(0.1, 0.2)) });
    }
  }

  function stepDrops(dt) {
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i];
      d.y += d.v * dt;
      if (d.y >= d.end) {
        if (d.el.parentNode) { d.el.parentNode.removeChild(d.el); }
        drops.splice(i, 1); continue;
      }
      d.el.style.top = (d.y * 100).toFixed(2) + '%';
    }
  }

  /* ---------- собственная жизнь кота на траве ---------- */
  function goWalk(x, next, target) {
    cat.from = cat.x;
    cat.tx = clamp(x, 0.10, 0.90);
    cat.act = 'walk'; cat.t = 0; cat.spd = 0;
    cat.next = next || 'idle'; cat.target = target || null;
    cat.side = cat.tx >= cat.x ? 1 : -1;
  }
  function setAct(a, d, target) {
    cat.act = a; cat.t = 0; cat.dur = d || 0; cat.target = target || null;
  }
  function nearestFlower(any) {
    var best = null, bd = 9;
    for (var i = 0; i < flowers.length; i++) {
      if (!any && !flowers[i].bloomed) { continue; }
      var d = Math.abs(flowers[i].x - cat.x);
      if (d < bd) { bd = d; best = flowers[i]; }
    }
    return best;
  }
  function choose() {
    var r = Math.random();
    var nearBfly = Math.abs(bf.x - cat.x) < 0.26 && bf.dodge <= 0;
    if (nearBfly && r < 0.22) { setAct('stalk', rnd(0.7, 1.0)); if (face) { face.setMood('hunting'); } return; }
    if (can.held && r < 0.34) { goWalk(clamp(can.x + (can.x > cat.x ? -0.12 : 0.12), 0.1, 0.9), 'watch'); return; }
    if (r < 0.44) { goWalk(rnd(0.12, 0.88), 'idle'); return; }
    var f = nearestFlower(true);
    if (f && r < 0.66) {
      if (Math.abs(f.x - cat.x) > 0.07) { goWalk(f.x + (f.x > cat.x ? -0.05 : 0.05), 'sniff', f); }
      else { setAct('sniff', rnd(1.4, 2.3), f); if (face) { face.setMood('content'); } say(pick(SAY.sniff), 1.8); }
      return;
    }
    if (r < 0.78) { setAct('groom', rnd(1.8, 2.6)); if (face) { face.setMood('content'); } return; }
    if (r < 0.90) { setAct('roll', rnd(2.0, 3.0)); if (face) { face.setMood('happy', 2); } say(pick(SAY.roll), 2.0); return; }
    setAct('sit', rnd(1.8, 3.0)); if (face) { face.setMood('idle'); }
  }

  function lookAt(x, y, dt) {
    var k = 1 - Math.pow(0.02, dt);
    var tx = clamp((x - cat.x) * 46, -16, 16);
    var ty = clamp((y - 0.60) * 30, -13, 9);
    headX += (tx - headX) * k;
    headY += (ty - headY) * k;
    earX += (clamp((x - cat.x) * 20, -9, 9) - earX) * k;
    if (face) { face.lookAt(x, y); }
  }

  function stepCat(dt, now) {
    cat.t += dt;
    if (cat.cool > 0) { cat.cool -= dt; }

    var interestX = bf.x, interestY = bf.y;
    if (can.held) { interestX = can.x; interestY = can.y; }
    if (cat.act === 'sniff' && cat.target) { interestX = cat.target.x; interestY = cat.target.y - 0.10; }
    if (cat.act === 'walk') { interestX = cat.tx; interestY = 0.62; }
    lookAt(interestX, interestY, dt);

    var head = { hx: headX, hr: headX * 0.6, hy: headY, el: -8 + earX, er: -8 + earX * 0.7 };

    if (cat.act === 'idle') {
      if (rig) {
        rig.pose({ rx: 0, lean: 0, sx: 1, sy: 1 + Math.sin(now * 1.7) * 0.012,
          ry: Math.sin(now * 1.7) * 2.2, pl: 0, pr: 0, plY: 0, prY: 0, hl: 0, hrr: 0,
          tr: Math.sin(now * 0.9) * 6, tt: 0 });
        rig.pose(head);
        rig.tremble(Math.abs(bf.x - cat.x) < 0.3 ? 4 : 0);
      }
      if (cat.cool <= 0) { choose(); }
    } else if (cat.act === 'walk') {
      var dd = cat.tx - cat.x, dist = Math.abs(dd);
      if (dist < 0.018) {
        cat.x = cat.tx; cat.spd = 0;
        var nx = cat.next || 'idle';
        if (nx === 'sniff') { setAct('sniff', rnd(1.4, 2.3), cat.target); if (face) { face.setMood('content'); } say(pick(SAY.sniff), 1.8); }
        else if (nx === 'watch') { setAct('watch', rnd(1.6, 2.6)); say(pick(SAY.can), 1.8); }
        else { setAct('idle', 0); cat.cool = rnd(0.5, 1.5); }
      } else {
        cat.spd += (0.26 - cat.spd) * (1 - Math.pow(0.004, dt));
        var m = Math.min(cat.spd * dt, dist);
        cat.x += Math.sign(dd) * m;
        cat.phase += dt * (6 + cat.spd * 36);
        var a = Math.sin(cat.phase), b = Math.sin(cat.phase + Math.PI);
        if (rig) {
          rig.pose({ rx: 0, ry: -Math.abs(Math.sin(cat.phase * 2)) * 4.4, lean: cat.side * (2 + cat.spd * 8),
            sx: 1 + cat.spd * 0.03, sy: 1 - cat.spd * 0.02,
            pl: a * 24, plY: -Math.max(0, a) * 8, pr: b * 24, prY: -Math.max(0, b) * 8,
            hl: b * 26, hrr: a * 26, tr: -cat.side * (8 + cat.spd * 14), tt: 0 });
          rig.pose(head);
          rig.tremble(0);
        }
        if (cat.phase > cat.stepAt) {
          cat.stepAt = cat.phase + Math.PI;
          if (fx && n.pet && !reduced) { fx.burstAt(n.pet, 'dust', 2); }
        }
      }
    } else if (cat.act === 'sniff') {
      if (rig) {
        rig.pose({ rx: 0, lean: cat.target ? (cat.target.x > cat.x ? 3 : -3) : 0,
          ry: 7 + Math.sin(now * 13) * 2.2, sy: 0.97, sx: 1.01,
          pl: -8, pr: 8, plY: 0, prY: 0, hl: -6, hrr: 6, tr: Math.sin(now * 2) * 8 });
        rig.pose({ hx: headX, hr: headX * 0.5, hy: headY + 9, el: -4 + earX, er: -4 + earX * 0.7 });
        rig.tremble(3);
      }
      if (cat.t >= cat.dur) {
        if (state) { state.add('fun', 2); }
        setAct('idle', 0); cat.cool = rnd(0.6, 1.6);
        if (face) { face.setMood('idle'); }
      }
    } else if (cat.act === 'groom') {
      var g = Math.sin(cat.t * 9);
      if (rig) {
        rig.pose({ rx: 0, ry: 3, sx: 1, sy: 0.99, lean: -2,
          pl: -74 + g * 12, plY: -44 + g * 6, pr: 6, plY: -44 + g * 6, prY: 0,
          hl: -10, hrr: 8, tr: -14 + Math.sin(now * 1.4) * 6 });
        rig.pose({ hx: -8, hr: -6, hy: 4, el: -10, er: -6 });
        rig.tremble(0);
      }
      if (cat.t >= cat.dur) { setAct('idle', 0); cat.cool = rnd(0.6, 1.6); if (face) { face.setMood('idle'); } }
    } else if (cat.act === 'roll') {
      var w = Math.sin(cat.t * 4.2);
      if (rig) {
        rig.pose({ rx: -12 + w * 7, ry: 16, sx: 1.12, sy: 0.82, lean: w * 4,
          pl: -52 + w * 12, plY: -16, pr: 52 + w * 12, prY: -16,
          hl: -34 + w * 10, hrr: 34 + w * 10, bs: 1.2, tr: -30 + w * 10 });
        rig.pose({ hx: w * 6, hr: w * 5, hy: 6, el: -14, er: -14 });
        rig.tremble(5);
      }
      if (fx && n.pet && !reduced && Math.random() < dt * 3) { fx.burstAt(n.pet, 'dust', 2); }
      if (cat.t >= cat.dur) {
        if (state) { state.add('fun', 4); state.care(); }
        setAct('idle', 0); cat.cool = rnd(0.7, 1.8);
        if (face) { face.setMood('content', 1.6); }
        if (rig) { rig.pose({ rx: 0, ry: 0, sx: 1, sy: 1, bs: 1, pl: 0, pr: 0, plY: 0, prY: 0, hl: 0, hrr: 0 }); }
      }
    } else if (cat.act === 'sit') {
      if (rig) {
        rig.pose({ rx: 0, ry: 6 + Math.sin(now * 1.5) * 1.4, sx: 1.04, sy: 0.94,
          pl: -4, pr: 4, plY: 4, prY: 4, hl: -12, hrr: 12, tr: -22 + Math.sin(now * 0.8) * 7 });
        rig.pose(head);
        rig.tremble(2);
      }
      if (cat.t >= cat.dur) { setAct('idle', 0); cat.cool = rnd(0.5, 1.4); }
    } else if (cat.act === 'watch') {
      if (rig) {
        rig.pose({ rx: 0, ry: 2, sx: 1, sy: 1, lean: headX * 0.14,
          pl: -6, pr: 6, plY: 0, prY: 0, hl: 0, hrr: 0, tr: Math.sin(now * 3) * 10 });
        rig.pose({ hx: headX, hr: headX * 0.6, hy: headY - 3, el: -14 + earX, er: -14 + earX * 0.7 });
        rig.tremble(4);
      }
      if (!can.held || cat.t >= cat.dur) { setAct('idle', 0); cat.cool = rnd(0.4, 1.2); }
    } else if (cat.act === 'stalk') {
      if (rig) {
        rig.pose({ rx: Math.sin(now * 20) * 4, ry: 9, sy: 0.85, sx: 1.03, lean: headX * 0.1,
          pl: -12, pr: 12, plY: 4, prY: 4, hl: -8, hrr: 8, tr: -6, tt: 7 });
        rig.pose({ hx: headX, hr: headX * 0.5, hy: headY - 3, el: -18 + earX, er: -18 + earX * 0.7 });
        rig.tremble(9);
      }
      if (cat.t >= cat.dur) {
        setAct('jump', 0.5);
        cat.from = cat.x; cat.tx = clamp(bf.x, 0.12, 0.88);
        bf.dodge = 1.4;
        say(pick(SAY.bfly), 1.5);
        if (face) { face.setMood('playful'); }
        if (fx && n.pet) { fx.burstAt(n.pet, 'dust', 5); }
      }
    } else if (cat.act === 'jump') {
      var u = clamp(cat.t / cat.dur, 0, 1), arc = Math.sin(u * Math.PI);
      cat.x = cat.from + (cat.tx - cat.from) * u;
      if (rig) {
        rig.pose({ rx: 0, ry: -arc * 40, sy: 1 + arc * 0.08, sx: 1 - arc * 0.05, lean: 0,
          pl: -46 * arc, plY: -16 * arc, pr: -46 * arc, prY: -16 * arc,
          hl: 26 * arc, hrr: 26 * arc, tr: -20 * arc, tt: 0 });
        rig.pose({ hx: headX * 0.5, hr: 0, hy: -10 * arc, el: -20, er: -20 });
        rig.tremble(0);
      }
      if (u >= 1) {
        setAct('land', 0.8);
        if (state) { state.add('fun', 5); state.care(); }
        if (fx && n.pet) { fx.burstAt(n.pet, 'star', 3); }
      }
    } else if (cat.act === 'land') {
      var q = clamp(1 - cat.t / cat.dur, 0, 1);
      if (rig) {
        rig.pose({ rx: 0, ry: 3 * q, sy: 1 - 0.06 * q, sx: 1 + 0.03 * q, lean: 0,
          pl: -8 * q, pr: 8 * q, plY: 0, prY: 0, hl: 0, hrr: 0, tr: 0 });
        rig.pose(head);
      }
      if (cat.t >= cat.dur) {
        setAct('idle', 0); cat.cool = rnd(0.8, 1.8);
        if (face) { face.setMood('idle'); }
        if (rig) { rig.pose({ ry: 0, sy: 1, sx: 1, pl: 0, pr: 0 }); }
      }
    }

    if (n.pet) {
      n.pet.style.left = (cat.x * 100) + '%';
      n.pet.style.transform = 'translateX(-50%)';
    }
  }

  function step(dt, now) {
    if (!inside) { return; }
    stepDrops(dt);
    for (var i = 0; i < flowers.length; i++) {
      var f = flowers[i];
      f.ph += dt * (0.7 + i * 0.05);
      var sway = reduced ? 0 : Math.sin(f.ph) * 2.4;
      f.el.style.transform = 'translate(-50%,-100%) rotate(' + sway.toFixed(2) + 'deg)';
    }
    if (bf.dodge > 0) { bf.dodge -= dt; }
    var speed = bf.dodge > 0 ? 0.9 : 0.33;
    bf.x = clamp(0.5 + Math.sin(now * speed) * 0.36 + Math.sin(now * 0.19) * 0.06, 0.08, 0.92);
    bf.y = clamp((bf.dodge > 0 ? 0.18 : 0.30) + Math.sin(now * 0.51 + 1) * 0.08, 0.10, 0.44);
    if (n.bfly) {
      n.bfly.style.left = (bf.x * 100) + '%';
      n.bfly.style.top = (bf.y * 100) + '%';
      n.bfly.firstChild.style.transform = 'scaleX(' + (0.4 + Math.abs(Math.cos(now * 11)) * 0.6).toFixed(2) + ')';
    }
    stepCat(dt, now);
    if (n.can) {
      n.can.style.left = (can.x * 100) + '%';
      n.can.style.top = (can.y * 100) + '%';
      n.can.style.transform = 'translate(-50%,-50%)';
    }
  }

  function bindCan() {
    var el = n.can;
    function move(e) {
      if (!can.held) { return; }
      var h = host.getBoundingClientRect();
      can.x = clamp((e.clientX - h.left) / h.width, 0.05, 0.95);
      can.y = clamp((e.clientY - h.top) / h.height, 0.16, 0.9);
      water(e.clientX, e.clientY + 26);
    }
    on(el, 'pointerdown', function (e) {
      e.stopPropagation(); can.held = true; el.classList.add('grab');
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      if (cat.act === 'idle' || cat.act === 'sit') { cat.cool = 0; }
      move(e);
    });
    on(el, 'pointermove', move);
    on(el, 'pointerup', function (e) { e.stopPropagation(); can.held = false; el.classList.remove('grab'); });
    on(el, 'pointercancel', function () { can.held = false; el.classList.remove('grab'); });
    on(el, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        var h = host.getBoundingClientRect();
        water(h.left + can.x * h.width, h.top + can.y * h.height + 26);
      }
    });
  }

  function enter() {
    var el = document.getElementById('scene');
    if (!el || inside) { return; }
    if (PD.roomKitchen) { PD.roomKitchen.destroy(); }
    host = el; css();
    host.className = 'pd-gd';
    host.innerHTML = markup();
    n = { fls: host.querySelector('#pdFls'), pet: host.querySelector('#pdGPet'), cat: host.querySelector('#pdGCat'),
          can: host.querySelector('#pdCan'), bub: host.querySelector('#pdGBub'), hint: host.querySelector('#pdGHint'),
          exit: host.querySelector('#pdGExit'), bfly: host.querySelector('#pdGB') };
    inside = true;
    cat.x = 0.5; cat.act = 'idle'; cat.cool = 0.7; cat.spd = 0; cat.target = null; cat.next = 'idle'; cat.stepAt = 0;
    headX = headY = earX = 0;
    can.x = 0.2; can.y = 0.58; drops = []; bf.dodge = 0;
    if (fx) { fx.attach(host); }
    if (rig) { rig.attach(n.cat, state ? state.get().pet : 'ryzhik'); rig.setMotion(reduced ? 0 : (quiet ? 0.4 : 1)); }
    seed(); bindCan();
    on(n.pet, 'pointerdown', function (e) {
      e.stopPropagation();
      if (face) { face.setMood('affection', 2); }
      say('Муррр… тут хорошо!', 2.2);
      if (fx) { fx.burstAt(n.pet, 'heart', 3); }
      if (state) { state.care(); }
      setAct('roll', rnd(1.6, 2.4));
    });
    on(n.exit, 'pointerdown', function (e) { e.stopPropagation(); leave(); });
    if (!frameId) { frameId = core.onFrame(step); }
    say(pick(SAY.hi), 2.6);
    core.emit('room:enter', { room: 'garden' });
  }

  function leave() {
    if (!inside) { return; }
    if (clock) { clock.cancel('say'); }
    if (frameId) { core.offFrame(frameId); frameId = 0; }
    offAll();
    for (var i = 0; i < drops.length; i++) { if (drops[i].el.parentNode) { drops[i].el.parentNode.removeChild(drops[i].el); } }
    drops = []; flowers = [];
    if (rig) { rig.detach(); }
    if (fx) { fx.destroy(); }
    inside = false;
    var el = host;
    host.className = 'scene';
    host.innerHTML = '';
    n = {}; host = null;
    if (PD.roomKitchen) { PD.roomKitchen.attach(el); }
    core.emit('room:enter', { room: 'kitchen' });
  }

  function placeGate(win, el) {
    var w = win.getBoundingClientRect(), h = el.getBoundingClientRect();
    if (!w.width) { return; }
    gate.style.left = (w.left - h.left) + 'px';
    gate.style.top = (w.top - h.top) + 'px';
    gate.style.width = w.width + 'px';
    gate.style.height = w.height + 'px';
  }

  function mountGate() {
    var el = document.getElementById('scene');
    if (!el || inside) { return; }
    if (!(PD.roomKitchen && PD.roomKitchen.isBuilt())) {
      if (gate && gate.parentNode) { gate.parentNode.removeChild(gate); }
      gate = null; return;
    }
    var win = el.querySelector('.pd-win');
    if (!win) { return; }
    if (gate && gate.parentNode === el) { placeGate(win, el); return; }
    css();
    gate = document.createElement('button');
    gate.type = 'button';
    gate.className = 'pd-winhit';
    gate.setAttribute('aria-label', 'Выйти на поляну');
    gate.addEventListener('pointerdown', function (e) { e.stopPropagation(); enter(); }, false);
    el.appendChild(gate);
    placeGate(win, el);
    if (!hinted && clock) {
      hinted = true;
      clock.after('garden:hint', function () {
        var b = document.getElementById('pdBub');
        if (b) {
          b.textContent = 'За окном поляна — нажми на окно!';
          b.classList.add('on');
          clock.after('say', function () { b.classList.remove('on'); }, 3600);
        }
      }, 5200);
    }
  }

  if (core) {
    core.ready(function () { if (clock) { clock.after('garden:gate', mountGate, 140); } });
    core.on('room:ready', function () { if (clock) { clock.after('garden:gate', mountGate, 140); } });
    core.on('room:enter', function () { if (clock) { clock.after('garden:gate', mountGate, 140); } });
    core.on('flowers', function () { if (inside) { seed(); } });
    core.on('destroyed', function () {
      if (inside) { leave(); }
      if (gate && gate.parentNode) { gate.parentNode.removeChild(gate); }
      gate = null;
      if (gateId) { core.offFrame(gateId); gateId = 0; }
      if (clock) { ['garden:gate', 'garden:hint'].forEach(clock.cancel); }
    });
    gateId = core.onFrame(function () {
      if (!inside && gate && gate.parentNode) {
        var el = document.getElementById('scene'), win = el && el.querySelector('.pd-win');
        if (win) { placeGate(win, el); }
      }
    });
  }

  PD.garden = {
    enter: enter, leave: leave,
    setQuiet: function (v) { quiet = !!v; },
    isInside: function () { return inside; },
    stats: function () {
      var b = 0;
      for (var i = 0; i < flowers.length; i++) { if (flowers[i].bloomed) { b++; } }
      return { inside: inside, flowers: flowers.length, bloomed: b, act: cat.act, x: +cat.x.toFixed(2) };
    }
  };
})();